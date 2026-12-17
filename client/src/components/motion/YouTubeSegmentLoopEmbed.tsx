import React, { forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";

export interface YouTubeSegmentLoopHandle {
  play: () => void;
  pause: () => void;
  seekTo: (sec: number) => void;
  step: (deltaSec: number) => void;
  setPlaybackRate: (rate: number) => void;
}

interface YouTubeSegmentLoopEmbedProps {
  youtubeId: string;
  startSec: number;
  endSec: number;
  title: string;
  backgroundMode?: boolean;
  loopSegment?: boolean;
  playbackRate?: number;
  autoplayTimeoutMs?: number;
  onTimeUpdate?: (sec: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  onAutoplayTimeout?: () => void;
  onError?: () => void;
  className?: string;
}

/**
 * Official YouTube embed with:
 * - Stable iframe src per youtubeId (so changing padFrames / ±8f / ±15f seeks immediately without reloading!)
 * - Exact [startSec .. endSec] segment looping via enablejsapi=1 postMessage
 * - Re-sending playbackRate & seekTo once onReady / PLAYING fires
 * - Autoplay start timeout fallback (calls onAutoplayTimeout so UI cleanly reverts to thumbnail + links)
 */
const YouTubeSegmentLoopEmbed = forwardRef<YouTubeSegmentLoopHandle, YouTubeSegmentLoopEmbedProps>(
  function YouTubeSegmentLoopEmbed(
    {
      youtubeId,
      startSec,
      endSec,
      title,
      backgroundMode = false,
      loopSegment = true,
      playbackRate = 1,
      autoplayTimeoutMs = 7000,
      onTimeUpdate,
      onPlayingChange,
      onAutoplayTimeout,
      onError,
      className = "w-full h-full border-0",
    },
    ref
  ) {
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const lastSeekAtRef = useRef<number>(0);
    const gotDeliveryRef = useRef<boolean>(false);
    const hasStartedRef = useRef<boolean>(false);
    const baselineCtRef = useRef<number | null>(null);
    const currentTimeRef = useRef<number>(startSec);
    const playbackRateRef = useRef<number>(playbackRate);
    const boundsRef = useRef<{ start: number; end: number; loop: boolean }>({
      start: startSec,
      end: endSec,
      loop: loopSegment,
    });
    const [hasStartedPlaying, setHasStartedPlaying] = useState<boolean>(false);
    const widgetId = useId();

    const safeStart = Math.max(0, Number.isFinite(startSec) ? startSec : 0);
    const safeEnd = Math.max(safeStart + 0.5, Number.isFinite(endSec) ? endSec : safeStart + 4.5);

    boundsRef.current = { start: safeStart, end: safeEnd, loop: loopSegment };

    const sendCommand = (func: string, args: unknown[] = []) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      try {
        win.postMessage(
          JSON.stringify({ event: "command", func, args, id: widgetId }),
          "https://www.youtube.com"
        );
      } catch {
        // ignore cross-origin postMessage errors during unmount
      }
    };

    const applyCurrentSettings = () => {
      const { start } = boundsRef.current;
      baselineCtRef.current = null;
      sendCommand("mute");
      sendCommand("setPlaybackRate", [playbackRateRef.current]);
      sendCommand("seekTo", [start, true]);
      sendCommand("playVideo");
    };

    const sendListeningHandshake = () => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      try {
        win.postMessage(
          JSON.stringify({ event: "listening", id: widgetId, channel: "widget" }),
          "https://www.youtube.com"
        );
        sendCommand("addEventListener", ["onStateChange"]);
        applyCurrentSettings();
      } catch {
        // ignore
      }
    };

    const seekBackToStart = () => {
      const now = Date.now();
      if (now - lastSeekAtRef.current < 550) return;
      lastSeekAtRef.current = now;
      const { start } = boundsRef.current;
      currentTimeRef.current = start;
      sendCommand("setPlaybackRate", [playbackRateRef.current]);
      sendCommand("seekTo", [start, true]);
      sendCommand("playVideo");
    };

    useImperativeHandle(
      ref,
      () => ({
        play: () => {
          sendCommand("setPlaybackRate", [playbackRateRef.current]);
          sendCommand("playVideo");
        },
        pause: () => {
          sendCommand("pauseVideo");
        },
        seekTo: (sec: number) => {
          const target = Math.max(0, sec);
          currentTimeRef.current = target;
          sendCommand("seekTo", [target, true]);
          onTimeUpdate?.(target);
        },
        step: (deltaSec: number) => {
          sendCommand("pauseVideo");
          const target = Math.max(0, currentTimeRef.current + deltaSec);
          currentTimeRef.current = target;
          sendCommand("seekTo", [target, true]);
          onTimeUpdate?.(target);
          onPlayingChange?.(false);
        },
        setPlaybackRate: (rate: number) => {
          playbackRateRef.current = rate;
          sendCommand("setPlaybackRate", [rate]);
        },
      }),
      [onTimeUpdate, onPlayingChange]
    );

    // Push updated playbackRate immediately without reloading iframe
    useEffect(() => {
      playbackRateRef.current = playbackRate;
      sendCommand("setPlaybackRate", [playbackRate]);
    }, [playbackRate]);

    // When startSec/endSec bounds change (e.g. strict / ±8f / ±15f), seek immediately without reloading iframe!
    useEffect(() => {
      currentTimeRef.current = safeStart;
      baselineCtRef.current = null;
      sendCommand("setPlaybackRate", [playbackRateRef.current]);
      sendCommand("seekTo", [safeStart, true]);
      sendCommand("playVideo");
    }, [safeStart, safeEnd]);

    // Message listener + fallback timer + autoplay start timeout
    useEffect(() => {
      gotDeliveryRef.current = false;
      hasStartedRef.current = false;
      baselineCtRef.current = null;
      lastSeekAtRef.current = 0;
      setHasStartedPlaying(false);

      const handleMessage = (ev: MessageEvent) => {
        if (!iframeRef.current || ev.source !== iframeRef.current.contentWindow) return;
        if (typeof ev.data !== "string") return;
        try {
          const msg = JSON.parse(ev.data) as {
            event?: string;
            info?: { currentTime?: number; playerState?: number };
          };
          if (msg.event === "onReady") {
            applyCurrentSettings();
            return;
          }
          if (msg.event === "infoDelivery" && msg.info) {
            const { start, end, loop } = boundsRef.current;
            if (typeof msg.info.playerState === "number") {
              const st = msg.info.playerState;
              if (st === 1) {
                sendCommand("setPlaybackRate", [playbackRateRef.current]);
                onPlayingChange?.(true);
              } else if (st === 2 || st === 0) {
                onPlayingChange?.(false);
              }
              if (loop && st === 0) {
                seekBackToStart();
              }
            }
            if (typeof msg.info.currentTime === "number") {
              gotDeliveryRef.current = true;
              const ct = msg.info.currentTime;
              currentTimeRef.current = ct;
              onTimeUpdate?.(ct);
              // Only treat playback as genuinely started once currentTime advances continuously (>= 0.25s)
              // after seek, preventing a frozen seek echo (readyState=0) from suppressing timeout fallback.
              if (!hasStartedRef.current) {
                if (baselineCtRef.current === null || ct < baselineCtRef.current - 0.1) {
                  baselineCtRef.current = ct;
                } else if (ct - baselineCtRef.current >= 0.25) {
                  hasStartedRef.current = true;
                  setHasStartedPlaying(true);
                }
              }
              if (loop && (ct >= end - 0.1 || ct < start - 0.8)) {
                seekBackToStart();
              }
            }
          }
        } catch {
          // non-JSON message
        }
      };

      window.addEventListener("message", handleMessage);

      // Autoplay failure timeout -> cleanly revert to thumbnail overlay if playback never started
      const startTimeout =
        autoplayTimeoutMs > 0
          ? window.setTimeout(() => {
              if (!hasStartedRef.current) {
                onAutoplayTimeout?.();
              }
            }, autoplayTimeoutMs)
          : null;

      // Fallback loop interval scaled by playbackRate
      const timer = window.setInterval(() => {
        const { start, end, loop } = boundsRef.current;
        if (!loop || gotDeliveryRef.current) return;
        const rateSafe = Math.max(0.25, playbackRateRef.current || 1);
        const spanMs = Math.max(2200, Math.round(((end - start) / rateSafe + 0.4) * 1000));
        if (Date.now() - lastSeekAtRef.current >= spanMs) {
          seekBackToStart();
        }
      }, 900);

      return () => {
        window.removeEventListener("message", handleMessage);
        if (startTimeout !== null) window.clearTimeout(startTimeout);
        window.clearInterval(timer);
      };
    }, [youtubeId, autoplayTimeoutMs, widgetId]);

    // Stable src per youtubeId + backgroundMode (do NOT include dynamic start/end so padding changes never reload iframe!)
    const initialStartRef = useRef<number>(safeStart);
    const embedSrc = useMemo(() => {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const params = new URLSearchParams({
        autoplay: "1",
        mute: "1",
        controls: backgroundMode ? "0" : "1",
        start: String(Math.floor(initialStartRef.current)),
        modestbranding: "1",
        rel: "0",
        playsinline: "1",
        enablejsapi: "1",
      });
      if (origin) {
        params.set("origin", origin);
      }
      return `https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?${params.toString()}`;
    }, [youtubeId, backgroundMode]);

    // Stay visually hidden over thumbnail until real playback starts in backgroundMode
    const visibilityClass =
      backgroundMode && !hasStartedPlaying
        ? "opacity-0 transition-opacity duration-300"
        : "opacity-100 transition-opacity duration-300";

    return (
      <iframe
        ref={iframeRef}
        src={embedSrc}
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen={!backgroundMode}
        loading={backgroundMode ? "lazy" : "eager"}
        onLoad={() => {
          sendListeningHandshake();
          window.setTimeout(sendListeningHandshake, 700);
        }}
        onError={onError}
        className={`${className} ${visibilityClass}`}
      />
    );
  }
);

export default YouTubeSegmentLoopEmbed;
