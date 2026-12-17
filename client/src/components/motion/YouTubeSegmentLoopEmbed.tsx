import React, { useEffect, useId, useRef } from "react";

interface YouTubeSegmentLoopEmbedProps {
  youtubeId: string;
  startSec: number;
  endSec: number;
  title: string;
  backgroundMode?: boolean;
  loopSegment?: boolean;
  onError?: () => void;
  className?: string;
}

/**
 * Official YouTube embed with strict [startSec .. endSec] segment looping via
 * YouTube's enablejsapi=1 postMessage protocol (listens to infoDelivery currentTime
 * & playerState=0 ENDED, with a fallback timer if infoDelivery is blocked).
 */
export default function YouTubeSegmentLoopEmbed({
  youtubeId,
  startSec,
  endSec,
  title,
  backgroundMode = false,
  loopSegment = true,
  onError,
  className = "w-full h-full border-0",
}: YouTubeSegmentLoopEmbedProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastSeekAtRef = useRef<number>(0);
  const gotDeliveryRef = useRef<boolean>(false);
  const widgetId = useId();

  const safeStart = Math.max(0, Number.isFinite(startSec) ? startSec : 0);
  const safeEnd = Math.max(safeStart + 2.5, Number.isFinite(endSec) ? endSec : safeStart + 4.5);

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
    sendCommand("seekTo", [safeStart, true]);
    sendCommand("playVideo");
  };

  useEffect(() => {
    gotDeliveryRef.current = false;
    lastSeekAtRef.current = 0;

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
          sendCommand("seekTo", [safeStart, true]);
          sendCommand("playVideo");
          return;
        }
        if (msg.event === "infoDelivery" && msg.info) {
          if (typeof msg.info.currentTime === "number") {
            gotDeliveryRef.current = true;
            if (loopSegment) {
              const ct = msg.info.currentTime;
              if (ct >= safeEnd - 0.15 || ct < safeStart - 0.9) {
                seekBackToStart();
              }
            }
          }
          if (loopSegment && msg.info.playerState === 0) {
            // 0 = ENDED (reached ?end= boundary)
            seekBackToStart();
          }
        }
      } catch {
        // non-JSON message
      }
    };

    window.addEventListener("message", handleMessage);

    // Fallback loop timer in case infoDelivery events are suppressed
    const spanMs = Math.max(2800, Math.round((safeEnd - safeStart + 0.4) * 1000));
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
      className={className}
    />
  );
}
