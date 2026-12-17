import React, { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from "react";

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
  onTimeUpdate?: (sec: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  onError?: () => void;
  className?: string;
}

/**
 * Official YouTube embed with strict [startSec .. endSec] segment looping,
 * playbackRate (0.25x/0.5x/1x), play/pause, and seek/step commands via
 * YouTube's enablejsapi=1 postMessage protocol.
 * In backgroundMode (grid cards), stays visually hidden until playback actually starts
 * so restricted/headless browsers keep showing the crisp underlying thumbnail.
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
      onTimeUpdate,
      onPlayingChange,
      onError,
      className = "w-full h-full border-0",
    },
    ref
  ) {
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const lastSeekAtRef = useRef<number>(0);
    const gotDeliveryRef = useRef<boolean>(false);
    const currentTimeRef = useRef<number>(startSec);
    const playbackRateRef = useRef<number>(playbackRate);
    const [hasStartedPlaying, setHasStartedPlaying] = useState<boolean>(false);
    const widgetId = useId();

    const safeStart = Math.max(0, Number.isFinite(startSec) ? startSec : 0);
    const safeEnd = Math.max(safeStart + 2.0, Number.isFinite(endSec) ? endSec : safeStart + 4.5);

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

    const sendListeningHandshake = () => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      try {
        win.postMessage(
          JSON.stringify({ event: "listening", id: widgetId, channel: "widget" }),
          "https://www.youtube.com"
        );
        sendCommand("addEventListener", ["onStateChange"]);
        sendCommand("mute");
        sendCommand("setPlaybackRate", [playbackRateRef.current]);
        sendCommand("seekTo", [safeStart, true]);
        sendCommand("playVideo");
      } catch {
        // ignore
      }
    };

    const seekBackToStart = () => {
      const now = Date.now();
      if (now - lastSeekAtRef.current < 650) return;
      lastSeekAtRef.current = now;
      currentTimeRef.current = safeStart;
      sendCommand("setPlaybackRate", [playbackRateRef.current]);
      sendCommand("seekTo", [safeStart, true]);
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

    useEffect(() => {
      playbackRateRef.current = playbackRate;
      sendCommand("setPlaybackRate", [playbackRate]);
    }, [playbackRate]);

    useEffect(() => {
      gotDeliveryRef.current = false;
      lastSeekAtRef.current = 0;
      currentTimeRef.current = safeStart;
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
            sendCommand("mute");
            sendCommand("setPlaybackRate", [playbackRateRef.current]);
            sendCommand("seekTo", [safeStart, true]);
            sendCommand("playVideo");
            return;
          }
          if (msg.event === "infoDelivery" && msg.info) {
            if (typeof msg.info.playerState === "number") {
              const st = msg.info.playerState;
              if (st === 1) {
                setHasStartedPlaying(true);
                onPlayingChange?.(true);
                sendCommand("setPlaybackRate", [playbackRateRef.current]);
              } else if (st === 2 || st === 0) {
                onPlayingChange?.(false);
              }
              if (loopSegment && st === 0) {
                seekBackToStart();
              }
            }
            if (typeof msg.info.currentTime === "number") {
              gotDeliveryRef.current = true;
              const ct = msg.info.currentTime;
              currentTimeRef.current = ct;
              onTimeUpdate?.(ct);
              if (ct > 0) setHasStartedPlaying(true);
              if (loopSegment && (ct >= safeEnd - 0.12 || ct < safeStart - 0.9)) {
                seekBackToStart();
              }
            }
          }
        } catch {
          // non-JSON message
        }
      };

      window.addEventListener("message", handleMessage);

      // Fallback loop timer scaled by playbackRate in case infoDelivery events are suppressed
      const rateSafe = Math.max(0.25, playbackRateRef.current || 1);
      const spanMs = Math.max(2800, Math.round(((safeEnd - safeStart) / rateSafe + 0.5) * 1000));
      const timer = window.setInterval(() => {
        if (!loopSegment) return;
        if (!gotDeliveryRef.current) {
          seekBackToStart();
        }
      }, spanMs);

      return () => {
        window.removeEventListener("message", handleMessage);
        window.clearInterval(timer);
      };
    }, [youtubeId, safeStart, safeEnd, loopSegment, widgetId]);

    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const params = new URLSearchParams({
      autoplay: "1",
      mute: "1",
      controls: backgroundMode ? "0" : "1",
      start: String(Math.floor(safeStart)),
      end: String(Math.ceil(safeEnd)),
      modestbranding: "1",
      rel: "0",
      playsinline: "1",
      enablejsapi: "1",
    });
    if (origin) {
      params.set("origin", origin);
    }
    const embedSrc = `https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?${params.toString()}`;

    const visibilityClass =
      backgroundMode && !hasStartedPlaying ? "opacity-0 transition-opacity duration-300" : "opacity-100 transition-opacity duration-300";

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
