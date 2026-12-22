import {BATCH_BY_TECH, BatchStudyPanel} from "./BatchStudyPanel";
import {countStudy, countDeck, CountPanel} from "./CountPanel";
import {levelStudy, levelDeck, LevelPanel} from "./LevelPanel";
import {relayStudy, relayDeck, RelayPanel} from "./RelayPanel";
import {mimiStudy, mimiDeck, MimiPanel} from "./MimiPanel";
import {playersStudy, playersDeck, PlayersPanel} from "./PlayersPanel";
import {lumaStudy, lumaDeck, LumaPanel} from "./LumaPanel";
import {queueStudy, queueDeck, QueuePanel} from "./QueuePanel";
import {formStudy, formDeck, FormPanel} from "./FormPanel";
import {inoutStudy, inoutDeck, InOutPanel} from "./InOutPanel";
import {threadStudy, threadDeck, ThreadPanel} from "./ThreadPanel";
import {flipStudy, flipDeck, FlipSidePanel} from "./FlipSidePanel";
import {doneStudy, doneDeck, DonePanel} from "./DonePanel";
import {transit, transitDeck, TransitPanel} from "./TransitPanel";
import {echo, echoDeck, EchoPanel} from "./EchoPanel";
import {converge, convergeDeck, ConvergePanel} from "./ConvergePanel";
import {Proposal} from "./PhaseShelf";
import {dart, dartDeck, DartPanel} from "./DartPanel";
import {press, pressDeck, PressPanel} from "./PressPanel";
import {drift, driftDeck, DriftPanel} from "./DriftPanel";
import {silk, silkDeck, SilkPanel} from "./SilkPanel";
import {orchard, orchardDeck, OrchardPanel} from "./OrchardPanel";
import {deck, vault, VaultPanel} from "./VaultPanel";
import { useImpactReady } from "./MotionPreviewCanvas";
import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  AlertTriangle,
  Sparkles,
  Film,
  Layers,
  Cpu,
  Eye,
  ExternalLink,
  Tv,
  Sliders,
  Compass,
  Video as VideoIcon,
  Download,
  Copy,
  Upload,
} from "lucide-react";
import {
  FEEL_VOCABULARY,
  TRAY_ROLES,
  buildAutoplayEmbedUrl,
  buildExternalVideoUrl,
  buildVideoThumbnailFallback,
  canExportCustomAeJsx,
  getCustomAeJsxCapabilities,
  extractYouTubeId,
  formatTimeSec,
  generateCustomAeJsx,
  resolveLocalPresetVideoUrl,
  type MotionCardItem,
  type MotionLabParams,
  type MotionPresetItem,
  type PilotCandidateItem,
  type TrayRole,
} from "@/lib/motionDictionary";
import type { Video } from "@/lib/types";
import MotionPreviewCanvas, {
  PREVIEW_FPS,
  PREVIEW_TOTAL_FRAMES,
} from "./MotionPreviewCanvas";
import ExtendedDomainCanvas from "./ExtendedDomainCanvas";
import OverheadSchematicCanvas from "./OverheadSchematicCanvas";
import YouTubeSegmentLoopEmbed, {
  type YouTubeSegmentLoopHandle,
} from "./YouTubeSegmentLoopEmbed";

interface MotionDetailModalProps {
  switchImpact?: (id: string) => void;
  card: MotionCardItem | null;
  onClose: () => void;
  onAddToTray: (card: MotionCardItem, role: TrayRole) => void;
  isInTray: (techniqueId: string) => boolean;
  videosById?: Map<string, Video>;
  onOpenVideoModal?: (video: Video, startSec?: number) => void;
}

const SPEEDS = [1, 0.5, 0.25] as const;
const PAD_FRAMES_OPTIONS = [0, 8, 15] as const;

function PilotClipPlayer({
  item,
  matchedVideo,
  onOpenVideoModal,
}: {
  item: PilotCandidateItem;
  matchedVideo?: Video;
  onOpenVideoModal?: (video: Video, startSec?: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ytRef = useRef<YouTubeSegmentLoopHandle | null>(null);
  const [speed, setSpeed] = useState<number>(0.5);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [curSec, setCurSec] = useState<number>(0);
  // In production builds, go straight to official autoplay embed (no local cache API)
  const [videoError, setVideoError] = useState<boolean>(import.meta.env.PROD);
  const [embedFallback, setEmbedFallback] = useState<boolean>(false);
  const [forceVimeoEmbed, setForceVimeoEmbed] = useState<boolean>(false);
  const [embedLoopStrict, setEmbedLoopStrict] = useState<boolean>(true);
  const [showContactSheet, setShowContactSheet] = useState<boolean>(false);

  const occ = item.occurrence ?? null;
  const rev = occ?.review ?? null;
  const hasVerifiedSpan = Boolean(rev?.verdict === "present" && rev.span);
  const spanFrameLen = rev?.span ? rev.span.end_frame_exclusive - rev.span.start_frame : 0;
  const [loopSpanOnly, setLoopSpanOnly] = useState<boolean>(hasVerifiedSpan);
  // Auto-enable ±8f context padding for ultra-fast transitions (e.g. 3f stripe wipe)
  const [padFrames, setPadFrames] = useState<number>(hasVerifiedSpan && spanFrameLen <= 8 ? 8 : 0);

  const mediaBase = item.media_base_url || "/api/local-motion-pilot";
  const clipUrl = `${mediaBase}/${item.clip_rel_path}`;
  const sheetUrl = `${mediaBase}/${item.boundary_rel_path}`;
  const fps = item.source_fps || 30;
  const youtubeId = extractYouTubeId(item.video_id, matchedVideo?.videoUrl);
  const usingYouTube = Boolean(videoError && youtubeId && !embedFallback);

  const ytSegStart = rev?.span
    ? Math.max(0, (rev.span.start_frame - padFrames) / fps)
    : Math.max(0, item.clip_window_sec[0] ?? 0);
  const ytSegRawEnd = rev?.span
    ? Math.max(ytSegStart + 0.5, (rev.span.end_frame_exclusive + padFrames) / fps)
    : Math.min(item.clip_window_sec[1] ?? ytSegStart + 5, ytSegStart + 5);
  const ytSegEnd = Math.max(ytSegStart + 0.5, Math.min(ytSegRawEnd, ytSegStart + 8));

  const approxSrcFrame = usingYouTube
    ? Math.round(curSec * fps)
    : item.source_frame_range[0] + Math.round(curSec * fps);

  const clipDurSec = Math.max(0.1, (item.source_frame_range[1] - item.source_frame_range[0]) / fps);
  const spanStartSec =
    rev?.span ? Math.max(0, (rev.span.start_frame - padFrames - item.source_frame_range[0]) / fps) : 0;
  const spanEndSec =
    rev?.span
      ? Math.min(
          clipDurSec,
          Math.max(spanStartSec + 0.1, (rev.span.end_frame_exclusive + padFrames - item.source_frame_range[0]) / fps)
        )
      : clipDurSec;

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    if (ytRef.current) {
      ytRef.current.setPlaybackRate(speed);
    }
  }, [speed]);

  const handleTimeUpdate = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.currentTarget;
    if (loopSpanOnly && hasVerifiedSpan) {
      if (v.currentTime < spanStartSec - 0.02 || v.currentTime >= spanEndSec) {
        v.currentTime = spanStartSec;
      }
    }
    setCurSec(v.currentTime);
  };

  const togglePlay = () => {
    if (usingYouTube && ytRef.current) {
      if (isPlaying) {
        ytRef.current.pause();
        setIsPlaying(false);
      } else {
        ytRef.current.setPlaybackRate(speed);
        ytRef.current.play();
        setIsPlaying(true);
      }
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      if (loopSpanOnly && hasVerifiedSpan && (v.currentTime < spanStartSec || v.currentTime >= spanEndSec)) {
        v.currentTime = spanStartSec;
      }
      v.playbackRate = speed;
      void v.play();
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const stepFrame = (delta: number) => {
    if (usingYouTube && ytRef.current) {
      // YouTube seekTo granularity is ~0.08-0.1s; step visibly while paused
      ytRef.current.step(delta * Math.max(1 / fps, 0.1));
      setIsPlaying(false);
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    setIsPlaying(false);
    const next = Math.max(0, Math.min(v.duration || 999, v.currentTime + delta / fps));
    v.currentTime = next;
    setCurSec(next);
  };

  const jumpToSpanStart = () => {
    if (usingYouTube && ytRef.current) {
      ytRef.current.seekTo(ytSegStart);
      ytRef.current.play();
      setIsPlaying(true);
      return;
    }
    const v = videoRef.current;
    if (!v || !hasVerifiedSpan) return;
    v.currentTime = spanStartSec;
    setCurSec(spanStartSec);
  };

  const controlsDisabled = videoError && !usingYouTube;

  return (
    <div
      className={`rounded-xl border overflow-hidden ${
        rev?.verdict === "present"
          ? "border-emerald-400/35 bg-[oklch(0.11_0.008_285)]"
          : rev?.verdict === "absent"
          ? "border-red-400/25 bg-[oklch(0.10_0.005_285)] opacity-75"
          : "border-white/10 bg-[oklch(0.11_0.006_285)]"
      }`}
    >
      <div className="relative bg-black">
        {!videoError ? (
          <video
            ref={videoRef}
            src={clipUrl}
            loop
            playsInline
            onLoadedMetadata={() => {
              if (hasVerifiedSpan && videoRef.current) {
                videoRef.current.currentTime = spanStartSec;
                setCurSec(spanStartSec);
              }
            }}
            onTimeUpdate={handleTimeUpdate}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onError={() => setVideoError(true)}
            className="w-full aspect-video object-contain bg-black"
          />
        ) : (() => {
          const thumb = buildVideoThumbnailFallback(item.video_id, matchedVideo?.thumbnail);
          const jumpSec = rev?.span ? rev.span.start_frame / fps : item.clip_window_sec[0] ?? 0;
          const segStart = ytSegStart;
          const segEnd = ytSegEnd;
          const embedUrl = buildAutoplayEmbedUrl(item.video_id, {
            startSec: segStart,
            endSec: segEnd,
            dbEmbedUrl: matchedVideo?.embedUrl,
            dbVideoUrl: matchedVideo?.videoUrl,
            backgroundMode: false,
          });
          const extUrl = buildExternalVideoUrl(item.video_id, jumpSec, matchedVideo?.videoUrl);
          const isVimeo = Boolean(!youtubeId && embedUrl && /vimeo\.com/i.test(embedUrl));
          const showEmbed = Boolean((youtubeId || embedUrl) && !embedFallback && (!isVimeo || forceVimeoEmbed));
          if (showEmbed && (youtubeId || embedUrl)) {
            return (
              <div className="relative w-full aspect-video bg-black overflow-hidden">
                {thumb && (
                  <img
                    src={thumb}
                    alt={matchedVideo?.title || item.video_id}
                    className="absolute inset-0 w-full h-full object-cover opacity-30"
                  />
                )}
                {youtubeId ? (
                  <YouTubeSegmentLoopEmbed
                    ref={ytRef}
                    youtubeId={youtubeId}
                    startSec={segStart}
                    endSec={segEnd}
                    title={matchedVideo?.title || item.video_id}
                    backgroundMode={false}
                    loopSegment={embedLoopStrict && (!hasVerifiedSpan || loopSpanOnly)}
                    playbackRate={speed}
                    autoplayTimeoutMs={7000}
                    onTimeUpdate={(sec) => setCurSec(sec)}
                    onPlayingChange={(pl) => setIsPlaying(pl)}
                    onAutoplayTimeout={() => setEmbedFallback(true)}
                    onError={() => setEmbedFallback(true)}
                    className="relative z-10 w-full h-full border-0"
                  />
                ) : (
                  <iframe
                    src={embedUrl || ""}
                    title={matchedVideo?.title || item.video_id}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    onError={() => setEmbedFallback(true)}
                    className="relative z-10 w-full h-full border-0"
                  />
                )}
                <div className="absolute top-2 right-2 z-20 flex items-center gap-1">
                  {youtubeId && (
                    <button
                      type="button"
                      onClick={() => setEmbedLoopStrict((v) => !v)}
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                        embedLoopStrict
                          ? "bg-emerald-500/85 border-emerald-300 text-black"
                          : "bg-black/75 border-white/20 text-white/80 hover:text-white"
                      }`}
                      title="該当秒数区間を自動リピート再生します"
                    >
                      {embedLoopStrict
                        ? `🔁 区間ループ ${formatTimeSec(segStart)}-${formatTimeSec(segEnd)}`
                        : "通常再生中"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEmbedFallback(true)}
                    className="px-2 py-0.5 rounded bg-black/75 hover:bg-black/90 border border-white/20 text-[10px] text-white/80 hover:text-white"
                    title="埋め込みが再生できない場合はサムネイルと元動画リンクへ切り替え"
                  >
                    リンク表示
                  </button>
                </div>
              </div>
            );
          }
          return (
            <div className="relative w-full aspect-video flex flex-col items-center justify-center p-4 text-center bg-black/85 overflow-hidden">
              {thumb && (
                <img
                  src={thumb}
                  alt={matchedVideo?.title || item.video_id}
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              )}
              <div className="relative z-10 flex flex-col items-center gap-2 max-w-[90%]">
                <span className="px-2 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-mono text-amber-300">
                  {isVimeo ? "Vimeo · " : ""}該当箇所 {formatTimeSec(jumpSec)}
                  {hasVerifiedSpan ? ` · 確定 ${spanFrameLen}f` : ""}
                </span>
                <p className="text-xs font-semibold text-white line-clamp-2 drop-shadow">
                  {matchedVideo?.title || item.video_title || item.video_id}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
                  {matchedVideo && onOpenVideoModal && (
                    <button
                      type="button"
                      onClick={() => onOpenVideoModal(matchedVideo, jumpSec)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cinematic-red hover:bg-cinematic-red/90 text-white text-[11px] font-bold shadow"
                    >
                      <Tv className="w-3 h-3" /> イケ動で開く
                    </button>
                  )}
                  <a
                    href={extUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold border border-white/20 backdrop-blur-sm"
                  >
                    <ExternalLink className="w-3 h-3" /> 元動画 ({formatTimeSec(jumpSec)})
                  </a>
                  {embedUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmbedFallback(false);
                        setForceVimeoEmbed(true);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/70 hover:bg-black/90 text-white/80 hover:text-white text-[10px] border border-white/20"
                    >
                      <Play className="w-3 h-3" /> 埋め込み再生を試す
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
        <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1.5">
          <span className="px-1.5 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-mono text-white">
            {item.review_id}
          </span>
          {item.technique_rating && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold text-amber-300">
              {item.technique_rating}
            </span>
          )}
          {rev?.verdict === "present" ? (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-[10px] font-bold text-emerald-200">
              🟢 present ({rev.prominence === "primary" ? "主役" : rev.prominence === "secondary" ? "補助" : "?"})
            </span>
          ) : rev?.verdict === "absent" ? (
            <span className="px-1.5 py-0.5 rounded bg-red-500/25 border border-red-400/50 text-[10px] font-bold text-red-200">
              🔴 absent（除外推奨）
            </span>
          ) : rev?.verdict === "unclear" ? (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/50 text-[10px] font-bold text-amber-200">
              🟡 unclear（要再確認）
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-[10px] text-sky-300">
              Stage 2 検品待ち
            </span>
          )}
        </div>
      </div>

      {/* Controls: play, 1x/0.5x/0.25x, ±1 frame / step, span loop */}
      <div className="px-3 py-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 bg-white/[0.02]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={togglePlay}
            disabled={controlsDisabled}
            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-xs text-white flex items-center gap-1 disabled:opacity-40"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {isPlaying ? "停止" : "再生"}
          </button>
          <button
            type="button"
            onClick={() => stepFrame(-1)}
            disabled={controlsDisabled}
            title={usingYouTube ? "少し戻る (-0.1s)" : "1フレーム戻る"}
            className="p-1 rounded bg-white/10 hover:bg-white/20 text-white disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepFrame(1)}
            disabled={controlsDisabled}
            title={usingYouTube ? "少し進む (+0.1s)" : "1フレーム進む"}
            className="p-1 rounded bg-white/10 hover:bg-white/20 text-white disabled:opacity-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <span className="ml-1 text-[10px] font-mono text-amber-300 tabular-nums">
            {usingYouTube
              ? `ct:${curSec.toFixed(2)}s | loop:[${ytSegStart.toFixed(2)}..${ytSegEnd.toFixed(2)}s] | ${speed}x`
              : `src_f:${approxSrcFrame} (${fps.toFixed(1)}fps)`}
          </span>
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          {hasVerifiedSpan && (
            <>
              <button
                type="button"
                onClick={() => {
                  setLoopSpanOnly((v) => !v);
                  jumpToSpanStart();
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors border ${
                  loopSpanOnly
                    ? "bg-emerald-500/25 text-emerald-200 border-emerald-400/50"
                    : "bg-white/5 text-muted-foreground border-white/10 hover:text-white"
                }`}
              >
                🎯 区間ループ ({spanFrameLen}f)
              </button>
              {loopSpanOnly && (
                <div className="flex items-center gap-0.5 bg-white/5 rounded p-0.5 border border-white/10">
                  {PAD_FRAMES_OPTIONS.map((pf) => (
                    <button
                      key={pf}
                      type="button"
                      onClick={() => setPadFrames(pf)}
                      className={`px-1.5 py-0.2 rounded text-[9px] font-mono transition-colors ${
                        padFrames === pf
                          ? "bg-amber-400 text-black font-bold"
                          : "text-muted-foreground hover:text-white"
                      }`}
                      title={pf === 0 ? "厳密区間のみ" : `前後 ${pf} フレームの余白を含めて再生`}
                    >
                      {pf === 0 ? "厳密" : `±${pf}f`}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors ${
                speed === s
                  ? "bg-cinematic-red text-white font-bold"
                  : "bg-white/5 text-muted-foreground hover:text-white"
              }`}
            >
              {s}x
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowContactSheet((v) => !v)}
            className="ml-1 px-2 py-0.5 rounded text-[10px] bg-white/5 hover:bg-white/15 text-white/80 border border-white/10"
          >
            {showContactSheet ? "シート隠す" : "連番シート"}
          </button>
        </div>
      </div>

      {showContactSheet && (
        <div className="p-2 border-t border-white/10 bg-black/60">
          <img
            src={sheetUrl}
            alt={`${item.review_id} boundary frames`}
            className="w-full rounded border border-white/10"
          />
        </div>
      )}

      <div className="p-3 space-y-2 text-xs">
        <div className="space-y-1">
          <p className="font-semibold text-white leading-snug">{item.cut_title}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <p className="text-[11px] text-white/80 font-medium line-clamp-1 min-w-0 flex-1" title={matchedVideo?.title || item.video_title}>
              元動画: {matchedVideo?.title || item.video_title}
            </p>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {(() => {
                const targetStartSec = rev?.span
                  ? rev.span.start_frame / fps
                  : item.clip_window_sec[0] ?? 0;
                const extUrl = buildExternalVideoUrl(
                  item.video_id,
                  targetStartSec,
                  matchedVideo?.videoUrl
                );
                return (
                  <>
                    {matchedVideo && onOpenVideoModal && (
                      <button
                        type="button"
                        onClick={() => onOpenVideoModal(matchedVideo, Math.floor(targetStartSec))}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cinematic-red/20 hover:bg-cinematic-red/35 border border-cinematic-red/40 text-[10px] font-bold text-red-100 transition-colors"
                        title="イケてる映像の動画詳細ポップアップを開く"
                      >
                        <Tv className="w-3 h-3" />
                        イケ動で開く
                      </button>
                    )}
                    <a
                      href={extUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-semibold text-white/90 transition-colors"
                      title={`元動画を ${formatTimeSec(targetStartSec)} から開く`}
                    >
                      <ExternalLink className="w-3 h-3" />
                      元動画 ({formatTimeSec(targetStartSec)})
                    </a>
                  </>
                );
              })()}
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground">
            ID: <code className="font-mono text-white/60">{item.video_id}</code> / 窓: {item.clip_window_sec[0]}s–{item.clip_window_sec[1]}s
            {rev?.span && (
              <span className="ml-1.5 text-emerald-300 font-mono">
                [確定区間: {rev.span.start_frame}–{rev.span.end_frame_exclusive - 1}f / {spanFrameLen}f]
              </span>
            )}
          </p>
        </div>
        {rev && (
          <div
            className={`mt-1.5 p-2 rounded-lg border text-[11px] space-y-1 ${
              rev.verdict === "present"
                ? "bg-emerald-500/10 border-emerald-400/25"
                : "bg-red-500/10 border-red-400/25"
            }`}
          >
            {rev.motion && <p className="text-white/95 font-medium">感触観察: {rev.motion}</p>}
            <p className="text-white/75 leading-relaxed">検品根拠: {rev.evidence}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-1 pt-0.5">
          {item.stage1_matched.slice(0, 5).map((m) => (
            <span
              key={m}
              className="px-1.5 py-0.5 rounded bg-white/5 text-[10px] font-mono text-white/70"
            >
              {m}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MotionDetailModal({
  switchImpact,
  card,
  onClose,
  onAddToTray,
  isInTray,
  videosById,
  onOpenVideoModal,
}: MotionDetailModalProps) {
  const [playing, setPlaying] = useState(true);
  const [bits, changeBits] = useState(0);
  const [legacyMode, showLegacy] = useState(false);
  const letter = card?.id === "tech.tracking_spread" ? "forma" : card?.id === "tech.text_echo" ? "rush" : undefined;
  const harbor=card?.id==="tech.cam_rack_focus_dof";
  const isVault=card?.id===vault.tech;
  const isOrchard=card?.id===orchard.tech;
  const isSilk=card?.id===silk.tech; const isDrift=card?.id===drift.tech; const isPress=card?.id===press.tech; const isDart=card?.id===dart.tech; const batchMeta=card?BATCH_BY_TECH.get(card.id):undefined;const isCount=card?.id===countStudy.tech;const isLevel=card?.id===levelStudy.tech;const isRelay=card?.id===relayStudy.tech;const isMimi=card?.id===mimiStudy.tech;const isPlayers=card?.id===playersStudy.tech;const isLuma=card?.id===lumaStudy.tech;const isQueue=card?.id===queueStudy.tech;const isForm=card?.id===formStudy.tech;const isInOut=card?.id===inoutStudy.tech;const isThread=card?.id===threadStudy.tech;const isFlip=card?.id===flipStudy.tech;const isDone=card?.id===doneStudy.tech;const isTransit=card?.id===transit.tech;const isEcho=card?.id===echo.tech;const isConverge=card?.id===converge.tech;const customDeck=Boolean(batchMeta) || isCount || isLevel || isRelay || isMimi || isPlayers || isLuma || isQueue || isForm || isInOut || isThread || isFlip || isDone || isTransit || isEcho || isConverge || isVault || isOrchard || isSilk || isDrift || isPress || isDart;
  const activeDeck=batchMeta?batchMeta.deck:isCount?countDeck:isLevel?levelDeck:isRelay?relayDeck:isMimi?mimiDeck:isPlayers?playersDeck:isLuma?lumaDeck:isQueue?queueDeck:isForm?formDeck:isInOut?inoutDeck:isThread?threadDeck:isFlip?flipDeck:isDone?doneDeck:isTransit?transitDeck:isEcho?echoDeck:isConverge?convergeDeck:isDart?dartDeck:isPress?pressDeck:isDrift?driftDeck:isSilk?silkDeck:isOrchard?orchardDeck:deck;
  const useDeck=customDeck && !legacyMode;
  const rate=useDeck?activeDeck.fps:PREVIEW_FPS;
  const count=useDeck?activeDeck.count:PREVIEW_TOTAL_FRAMES;
  const last=count-1;
  const hit = batchMeta ? batchMeta.primary : isCount ? "H545" : isLevel ? "F223" : isRelay ? "J345" : isMimi ? "R320" : isPlayers ? "E590" : isLuma ? "A338" : isQueue ? "V945" : isForm ? "X729" : isInOut ? "T520" : isThread ? "C517" : isFlip ? "C575" : isDone ? "M676" : isTransit ? "F794" : isEcho ? "Z514" : isConverge ? "B934" : isDart ? "B430" : isPress ? "D766" : isDrift ? "A757" : isSilk ? "Y278" : isOrchard ? "S423" : isVault ? "T204" : harbor ? "harbor" : card?.id === "tech.impact_punch" ? "punch" : card?.id === "tech.shake_hit" ? "shake" : undefined;
  const isForma = letter === "forma";
  const initial = isForma ? 18.5 : 3;
  const [adjust, tune] = useState<number | null>(null);
  const isPassage = !!card && ["tech.live_whip_incamera_transition","tech.live_gimbal_orbit_follow","tech.live_action_match_cut"].includes(card.id);
  const [speed, setSpeed] = useState<number>(1);
  const [manualFrame, setManualFrame] = useState<number | null>(null);
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [selectedRole, setSelectedRole] = useState<TrayRole>("IN");
  const [activeTab, setActiveTab] = useState<"recipe" | "samples">("recipe");
  const [showRejectedSamples, setShowRejectedSamples] = useState<boolean>(false);
  const [labParams, setLabParams] = useState<MotionLabParams>({
    intensity: 100,
    kelvin: 5600,
    roughness: 30,
    fovDeg: 40,
  });
  const [backstageView, setBackstageView] = useState<boolean>(false);
  const [stageLayout, setStageLayout] = useState<"dual" | "camera" | "overhead">("dual");
  const [backstageOrbit, setBackstageOrbit] = useState<{ yaw: number; pitch: number }>({
    yaw: 0,
    pitch: 0,
  });
  const [customText, setCustomText] = useState<string>("MOTION");
  const [customAccent, setCustomAccent] = useState<string>("#e53935");
  const [customLogoImg, setCustomLogoImg] = useState<HTMLImageElement | null>(null);
  const [customLogoName, setCustomLogoName] = useState<string>("");
  const [copiedPresetId, setCopiedPresetId] = useState<string | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const handleUploadLogo = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setCustomLogoImg(img);
        setCustomLogoName(file.name);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadJsx = (preset: MotionPresetItem) => {
    const jsx = generateCustomAeJsx(preset, {
      text: customText,
      accentHex: customAccent,
      bgHex: "#0c0f17",
    });
    if (!jsx) return;
    const blob = new Blob([jsx], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${preset.ae_comp_name}.jsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyJsx = async (preset: MotionPresetItem) => {
    const jsx = generateCustomAeJsx(preset, {
      text: customText,
      accentHex: customAccent,
      bgHex: "#0c0f17",
    });
    if (!jsx) return;
    try {
      await navigator.clipboard.writeText(jsx);
      setCopiedPresetId(preset.preset_id);
      setTimeout(() => setCopiedPresetId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  useEffect(() => {
    if (!card) return;
    setSelectedRole(card.tray_roles[0] ?? "IN");
    if (!hit) {
      setPlaying(true);
      setManualFrame(null);
      setSpeed(1);changeBits(0);showLegacy(false);
    }
    setActiveTab("recipe");
    setShowRejectedSamples(false);
    setLabParams(card.labDefaults);
    setBackstageView(false);
    setBackstageOrbit({ yaw: 0, pitch: 0 });
  }, [card]);

  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (hit && e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") {
        setPlaying(false);
        setManualFrame((prev) => hit ? Math.min(last,(prev ?? currentFrame)+1) : ((prev ?? currentFrame) + 1) % PREVIEW_TOTAL_FRAMES);
      }
      if (e.key === "ArrowLeft") {
        setPlaying(false);
        setManualFrame((prev) => hit ? Math.max(0,(prev ?? currentFrame)-1) : ((prev ?? currentFrame) - 1 + PREVIEW_TOTAL_FRAMES) % PREVIEW_TOTAL_FRAMES);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, currentFrame, onClose, last, hit]);

  // Manual frame drives both renderers. A new replay begins only after an explicit action.
  const inPair = !!hit;
  const status = useImpactReady(inPair,harbor,isVault,isOrchard,isSilk,isDrift,isPress,isDart,isConverge,isEcho,isTransit,isDone,isFlip,isThread,isInOut,isForm,isQueue,isLuma,isPlayers,isMimi,isRelay,isLevel,isCount,batchMeta?.primary);
  const [restart, bump] = useState(0);
  useEffect(() => {
    if (status!=="ready" || !inPair || !playing || manualFrame !== null) return;
    const origin = performance.now();
    const first = currentFrame;
    let token = 0;
    function advance(now: number) {
      const f = first + Math.floor(Math.max(0,now-origin)*rate*speed/1000);
      setCurrentFrame(Math.min(f,last));
      if (f >= count) {setPlaying(false);setManualFrame(last);return;}
      token=requestAnimationFrame(advance);
    }
    token=requestAnimationFrame(advance);
    return () => cancelAnimationFrame(token);
  }, [inPair, playing, manualFrame, speed, restart, status, count, rate, last]);
  if (!card) return null;

  const displayFrame = manualFrame ?? currentFrame;
  const freezeAt = (n: number) => { setPlaying(false); setManualFrame(n); };
  const playOnce = (fromStart=false) => {
    if (hit) {setCurrentFrame(fromStart || displayFrame===last ? 0 : displayFrame);bump(i=>i+1);}
    setManualFrame(null);setPlaying(true);
  };
  const value = adjust ?? initial;
  const points = isForma ? [[3, "密"], [34, "開"]] as const : [[16, "追従"], [34, "収束"], [43, "退場"]] as const;
  const added = isInTray(card.id);

  const stepAbstractFrame = (delta: number) => {
    if (hit) return freezeAt(Math.max(0,Math.min(last, displayFrame+delta)));
    setPlaying(false);
    setManualFrame(
      (((manualFrame ?? currentFrame) + delta) % PREVIEW_TOTAL_FRAMES + PREVIEW_TOTAL_FRAMES) %
        PREVIEW_TOTAL_FRAMES
    );
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto ${customDeck ? "bg-[#050508]" : "bg-black/80 backdrop-blur-sm"}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-2xl border border-white/15 bg-[oklch(0.13_0.008_285)] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="shrink-0 px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/10 text-white/80">
                #{String(card.no).padStart(2, "0")}
              </span>
              <span className="text-[11px] font-mono text-amber-300">{card.id}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-muted-foreground">
                {card.group}
              </span>
              {card.first_ten && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 font-semibold">
                  ⭐ 先行10技法
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white mt-1 truncate">
              {card.name_ja}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="min-h-0 overflow-y-auto p-5 space-y-5 flex-1"><a className="block text-sm" style={{color:"#ffbe72"}} href={"/studio/?m="+encodeURIComponent(card.id)}>この動きの参考映像とデザイン ↗</a>
          {/* Interactive abstract preview stage + synced Overhead Schematic + speed/frame scrub */}
          {(() => {
            const hasOverhead = (!harbor && !customDeck || legacyMode) && (
              card.domain === "light_look" ||
              card.domain === "3d_camera" ||
              card.domain === "live_edit");
            const showDual = hasOverhead && stageLayout === "dual";
            const showOverheadOnly = hasOverhead && stageLayout === "overhead";
            return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className={`${hasOverhead ? "lg:col-span-8" : "lg:col-span-7"} space-y-2`}>
              {hasOverhead && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white/5 border border-white/10 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setStageLayout("dual")}
                      className={`px-2 py-1 rounded font-bold transition-colors ${
                        stageLayout === "dual"
                          ? "bg-sky-400 text-black"
                          : "text-white/75 hover:text-white"
                      }`}
                    >
                      📐 2画面同時（仕上がり＋俯瞰図）
                    </button>
                    <button
                      type="button"
                      onClick={() => setStageLayout("camera")}
                      className={`px-2 py-1 rounded font-bold transition-colors ${
                        stageLayout === "camera"
                          ? "bg-cinematic-red text-white"
                          : "text-white/75 hover:text-white"
                      }`}
                    >
                      🎬 仕上がり視点
                    </button>
                    <button
                      type="button"
                      onClick={() => setStageLayout("overhead")}
                      className={`px-2 py-1 rounded font-bold transition-colors ${
                        stageLayout === "overhead"
                          ? "bg-amber-400 text-black"
                          : "text-white/75 hover:text-white"
                      }`}
                    >
                      🗺️ 全体俯瞰図のみ
                    </button>
                  </div>
                  <span className="text-[10px] text-sky-300/80 font-mono">
                    {isPassage && !legacyMode ? "俯瞰は旧版の参考図" : "TOP VIEW 同期中"} (f:{String(isPassage ? displayFrame : currentFrame).padStart(2, "0")})
                  </span>
                </div>
              )}

              <div className={showDual ? "grid grid-cols-1 sm:grid-cols-2 gap-2.5" : ""}>
              <div
                className={`relative rounded-xl overflow-hidden border border-white/15 bg-[#0c0f17] ${
                  showOverheadOnly ? "hidden" : ""
                } ${
                  card.domain === "3d_camera" && backstageView ? "cursor-grab active:cursor-grabbing" : ""
                }`}
                onMouseDown={(e) => {
                  if (card.domain === "3d_camera" && backstageView) {
                    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
                  }
                }}
                onMouseMove={(e) => {
                  if (!dragRef.current.active) return;
                  const dx = e.clientX - dragRef.current.x;
                  const dy = e.clientY - dragRef.current.y;
                  dragRef.current = { active: true, x: e.clientX, y: e.clientY };
                  setBackstageOrbit((prev) => ({
                    yaw: prev.yaw + dx * 0.012,
                    pitch: Math.max(-0.3, Math.min(0.65, prev.pitch + dy * 0.008)),
                  }));
                }}
                onMouseUp={() => {
                  dragRef.current.active = false;
                }}
                onMouseLeave={() => {
                  dragRef.current.active = false;
                }}
              >
                {(harbor || customDeck) && !legacyMode ? <MotionPreviewCanvas key={status} techniqueId={card.id} letter={batchMeta?batchMeta.primary:isCount?"H545":isLevel?"F223":isRelay?"J345":isMimi?"R320":isPlayers?"E590":isLuma?"A338":isQueue?"V945":isForm?"X729":isInOut?"T520":isThread?"C517":isFlip?"C575":isDone?"M676":isTransit?"F794":isEcho?"Z514":isConverge?"B934":isDart?"B430":isPress?"D766":isDrift?"A757":isSilk?"Y278":isOrchard?"S423":isVault?"T204":"harbor"} playing={false} manualFrame={displayFrame}/> : card.domain !== "2d_motion" && card.domain !== "micro_fx" ? (
                  <ExtendedDomainCanvas key={card.id}
                    legacy={legacyMode} displayBits={bits}
                    techniqueId={card.id}
                    domain={card.domain}
                    playing={!harbor && !customDeck && playing && manualFrame === null}
                    playbackRate={speed}
                    manualFrame={harbor || customDeck ? displayFrame : manualFrame}
                    onFrameChange={setCurrentFrame}
                    labParams={labParams}
                    backstageView={backstageView}
                    backstageYaw={backstageOrbit.yaw}
                    backstagePitch={backstageOrbit.pitch}
                    showFrameHud
                  />
                ) : (
                  <MotionPreviewCanvas
                    letter={letter ?? hit} adjustment={value} original={legacyMode}
                    techniqueId={card.id}
                    playing={!harbor && !customDeck && playing && manualFrame === null}
                    playbackRate={speed}
                    manualFrame={hit ? displayFrame : manualFrame}
                    onFrameChange={setCurrentFrame}
                    customAsset={(letter || hit) && !legacyMode ? undefined : {
                      text: customText,
                      image: customLogoImg,
                      accentHex: customAccent,
                    }}
                    showFrameHud
                  />
                )}

                {card.domain === "3d_camera" && (!harbor && !customDeck || legacyMode) && (
                  <div className="absolute top-2 right-2 flex items-center gap-1 p-0.5 rounded-lg bg-black/75 border border-white/15">
                    <button
                      type="button"
                      onClick={() => setBackstageView(false)}
                      className={`px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                        !backstageView ? "bg-cinematic-red text-white" : "text-white/70 hover:text-white"
                      }`}
                    >
                      <VideoIcon className="w-3 h-3" /> カメラ視点
                    </button>
                    <button
                      type="button"
                      onClick={() => setBackstageView(true)}
                      className={`px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                        backstageView ? "bg-amber-400 text-black" : "text-white/70 hover:text-white"
                      }`}
                    >
                      <Compass className="w-3 h-3" /> 3D舞台裏
                    </button>
                  </div>
                )}
              </div>

              {hasOverhead && (showDual || showOverheadOnly) && (
                <div className="relative">
                  <OverheadSchematicCanvas
                    techniqueId={card.id}
                    domain={card.domain}
                    frame={manualFrame ?? currentFrame}
                    labParams={labParams}
                  />
                </div>
              )}
              </div>

              {batchMeta && <BatchStudyPanel meta={batchMeta} close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isCount && <CountPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isLevel && <LevelPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isRelay && <RelayPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isMimi && <MimiPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isPlayers && <PlayersPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isLuma && <LumaPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isQueue && <QueuePanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isForm && <FormPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isInOut && <InOutPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isThread && <ThreadPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isFlip && <FlipSidePanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isDone && <DonePanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isTransit && <TransitPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isEcho && <EchoPanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isConverge && <ConvergePanel close={onClose} legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,PREVIEW_TOTAL_FRAMES-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isDart && <DartPanel legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,dartDeck.count-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isPress && <PressPanel legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,pressDeck.count-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isDrift && <DriftPanel legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,driftDeck.count-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isSilk && <SilkPanel legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,silkDeck.count-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isOrchard && <OrchardPanel legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,orchardDeck.count-1));showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {isVault && <VaultPanel legacy={legacyMode} at={displayFrame} ready={status} seek={freezeAt}
                swap={()=>{freezeAt(Math.min(displayFrame,deck.count-1));setStageLayout("camera");showLegacy(!legacyMode)}}
                replay={()=>{setSpeed(1);playOnce(true)}}/>}
              {harbor && <section data-harbor="" className="rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
<div className="flex items-center justify-between gap-2 flex-wrap">
<strong>{legacyMode?"旧版　青い板":"HARBOR　先行合焦"} ・ F{displayFrame}</strong>
<span role="status" className="text-amber-300">{status!=="ready"?(status==="failed"?"画像を読み込めません":"準備中"):displayFrame===last?"F59 終了　次の再生は先頭から":"単発再生 ・ 2秒 / 30fps"}</span></div>
<div className="flex flex-wrap gap-2">
<button type="button" data-again="" className="rounded bg-white text-black px-3 py-2" onClick={()=>{setSpeed(1);playOnce(true)}}>先頭から1回再生</button>
<button type="button" data-old="" aria-pressed={legacyMode} className="rounded bg-white/10 px-3 py-2" onClick={()=>{freezeAt(displayFrame);setStageLayout("camera");setBackstageView(false);showLegacy(!legacyMode)}}>同じコマで{legacyMode?"新版":"旧版"}へ</button>
</div>
<div className="flex flex-wrap gap-1">{[28,32,36,40,44].map((n,j)=><button key={n} type="button" data-stop={n} aria-pressed={displayFrame===n} className={displayFrame===n?"rounded bg-amber-300 text-black p-2":"rounded bg-white/10 p-2"} onClick={()=>freezeAt(n)}>F{n} {["中央始動","中央停止","手前合焦","手前始動","手前停止"][j]}</button>)}</div>
{legacyMode?<p>観察点は新版の時刻です。旧版は透明度で奥行きを示します。</p>:<p>中央の針が止まったら右下の刻印へ。手前の針が回る4コマ前にピントが合います。</p>}
<p data-optics="" className="text-white/80 leading-relaxed">新版の再現設定　水平35° / F1.6 / 奥・中央・手前 1.35・1.03・0.78m。焦点送り F29→36（7f）、逆距離ベジェ (0.31, 0, 0.86, 1)。図鑑の既定値28fは別設定です。</p>
</section>}

              <Proposal id={card.id}/>
              {/* Interactive Parameter Lab for 3D, Light/Color, Live-Action & Audio domains */}
              {(!harbor && !customDeck || legacyMode) && card.domain !== "2d_motion" && card.domain !== "micro_fx" && (
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-amber-300 font-bold">
                    <span className="flex items-center gap-1">
                      <Sliders className="w-3 h-3" /> {isPassage && !legacyMode ? "強度・画角は旧版と参考図に適用" : "パラメータ・ラボ（リアルタイム調整）"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLabParams(card.labDefaults)}
                      className="text-muted-foreground hover:text-white font-normal"
                    >
                      リセット
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[10px]">
                    <label className="space-y-0.5">
                      <div className="flex justify-between text-white/80">
                        <span>強度</span>
                        <span className="font-mono">{labParams.intensity}%</span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={180}
                        value={labParams.intensity}
                        onChange={(e) => setLabParams((p) => ({ ...p, intensity: Number(e.target.value) }))}
                        className="w-full accent-amber-400"
                      />
                    </label>
                    {card.domain === "light_look" ? (
                      <>
                        <label className="space-y-0.5">
                          <div className="flex justify-between text-white/80">
                            <span>色温度</span>
                            <span className="font-mono">{labParams.kelvin}K</span>
                          </div>
                          <input
                            type="range"
                            min={2500}
                            max={9500}
                            step={100}
                            value={labParams.kelvin}
                            onChange={(e) => setLabParams((p) => ({ ...p, kelvin: Number(e.target.value) }))}
                            className="w-full accent-amber-400"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <div className="flex justify-between text-white/80">
                            <span>ラフネス</span>
                            <span className="font-mono">{labParams.roughness}%</span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={90}
                            value={labParams.roughness}
                            onChange={(e) => setLabParams((p) => ({ ...p, roughness: Number(e.target.value) }))}
                            className="w-full accent-amber-400"
                          />
                        </label>
                      </>
                    ) : (
                      <label className="space-y-0.5 sm:col-span-2">
                        <div className="flex justify-between text-white/80">
                          <span>画角（FOV）</span>
                          <span className="font-mono">{labParams.fovDeg}°</span>
                        </div>
                        <input
                          type="range"
                          min={22}
                          max={75}
                          value={labParams.fovDeg}
                          onChange={(e) => setLabParams((p) => ({ ...p, fovDeg: Number(e.target.value) }))}
                          className="w-full accent-amber-400"
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}

              {/* BYO Asset Studio (Try with user's own text/logo/color & export AE .jsx) */}
              {(!(letter || hit) || legacyMode) && (card.domain === "2d_motion" ||
                card.domain === "micro_fx" ||
                card.presets.some((p) => canExportCustomAeJsx(p))) && (() => {
                const capList = card.presets
                  .map((p) => getCustomAeJsxCapabilities(p))
                  .filter((c): c is NonNullable<typeof c> => Boolean(c));
                const jsxLogoSupported = capList.length === 0 ? true : capList.some((c) => c.logo);
                const jsxMultilineSupported = capList.length === 0 ? true : capList.some((c) => c.multiline);
                return (
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 flex flex-wrap items-center gap-2 text-[10px]">
                  <span className="font-bold text-amber-300 flex-shrink-0">🎨 自分の素材で試す:</span>
                  <textarea
                    rows={1}
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder={jsxMultilineSupported ? "任意テキスト（改行可・日本語可）" : "任意テキスト（1行専用・日本語可）"}
                    maxLength={80}
                    className="w-44 min-h-[26px] max-h-16 bg-black/50 border border-white/15 rounded px-2 py-1 text-[11px] text-white outline-none focus:border-cinematic-red resize-y leading-tight"
                  />
                  <label className="inline-flex items-center gap-1 cursor-pointer text-white/80">
                    <span>色</span>
                    <input
                      type="color"
                      value={customAccent}
                      onChange={(e) => setCustomAccent(e.target.value)}
                      className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                  <div className="inline-flex items-center gap-1">
                    {["#e53935", "#ffffff", "#000000", "#00ff88", "#222632"].map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        onClick={() => setCustomAccent(sw)}
                        title={`ブランドカラー ${sw}`}
                        className={`w-4 h-4 rounded-sm border ${
                          customAccent.toLowerCase() === sw ? "border-amber-300 scale-110" : "border-white/30"
                        }`}
                        style={{ backgroundColor: sw }}
                      />
                    ))}
                  </div>
                  <label
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                      jsxLogoSupported
                        ? "bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                        : "bg-white/5 text-white/35 cursor-not-allowed"
                    }`}
                    title={jsxLogoSupported ? "PNG/SVG ロゴ画像を選択" : "この技法のAE .jsxはテキスト専用のためロゴ差替非対応です"}
                  >
                    <Upload className="w-3 h-3" />
                    <span>
                      {!jsxLogoSupported
                        ? "ロゴ非対応（テキスト専用）"
                        : customLogoName
                        ? `ロゴ: ${customLogoName.slice(0, 14)}`
                        : "ロゴ画像(PNG/SVG)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.svg"
                      disabled={!jsxLogoSupported}
                      className="hidden"
                      onChange={(e) => handleUploadLogo(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {customLogoImg && jsxLogoSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomLogoImg(null);
                        setCustomLogoName("");
                      }}
                      className="text-muted-foreground hover:text-white"
                    >
                      クリア
                    </button>
                  )}
                </div>
                );
              })()}

              {hit && !harbor && !customDeck && (
                <div data-impact={hit} className="space-y-2 rounded-lg border border-white/10 px-3 py-2 text-xs">
                  {status!=="ready" && <span role="status">{status==="failed"?"読み込みに失敗しました。再度開いてください。":"比較映像を準備中"}</span>}
                  <div className="flex flex-wrap items-center gap-2">
                    {(["punch","shake"] as const).map(k=>
                      <button type="button" key={k} data-compare={k} disabled={status!=="ready"} aria-pressed={hit===k}
                        className={hit===k ? "rounded bg-white px-2 py-1 text-black" : "rounded bg-white/10 px-2 py-1"}
                        onClick={()=>{freezeAt(displayFrame);switchImpact?.(k==="punch"?"tech.impact_punch":"tech.shake_hit")}}>
                        {k==="punch"?"パンチ":"シェイク"}</button>)}
                    <button type="button" data-old="" aria-pressed={legacyMode} className="rounded bg-white/10 px-2 py-1"
                      onClick={()=>{freezeAt(displayFrame);showLegacy(!legacyMode)}}>{legacyMode?"同じコマで新版へ":"同じコマで旧版へ"}</button>
                    <button type="button" data-again="" className="rounded bg-white/10 px-2 py-1"
                      onClick={()=>{setSpeed(1);playOnce(true)}}>先頭から等速で1回</button>
                  </div>
                  <p className="text-white/85">{legacyMode ? "旧版を表示中。素材の調整は旧版に適用されます。" : "左右の白いつまみに注目。間隔が広がるか、同じ向きに動くかを同じコマで比較できます。"}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    {[14,16,17,19,21].map(n=><button type="button" key={n} data-stop={n} aria-pressed={displayFrame===n}
                      className={displayFrame===n ? "rounded bg-white px-2 py-1 text-black" : "rounded bg-white/10 px-2 py-1"}
                      onClick={()=>freezeAt(n)}>F{n}</button>)}
                    <span className="text-white/70">{!playing && displayFrame===last ? "終了 ・ 次の再生は先頭から" : "単発再生 ・ 切替で一時停止"}</span>
                  </div>
                </div>
              )}
              {letter && (
                <div data-letter={letter} className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 text-xs space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {points.map(([n, label]) => <button key={n} type="button" data-cue={n}
                      onClick={() => freezeAt(n)} aria-pressed={displayFrame===n}
                      className={displayFrame===n ? "rounded px-2 py-1 bg-white text-black" : "rounded px-2 py-1 bg-white/10"}>
                      F{n} {label}
                    </button>)}
                    <button type="button" data-toggle="" aria-pressed={legacyMode} className="rounded px-2 py-1 bg-white/10"
                      onClick={() => {freezeAt(displayFrame);showLegacy(!legacyMode);}}>
                      {legacyMode ? "同じコマで新版へ" : "同じコマで旧版へ"}
                    </button>
                  </div>
                  {!legacyMode && <>
                    <div className="flex items-center gap-2 flex-wrap">
                      <label className="flex items-center gap-2">
                        {isForma ? "字間の増分" : "各層の遅延"}
                        <input type="range" data-adjust="" min={0} max={isForma ? 24 : 3} step={isForma ? .5 : 1}
                          value={value} onChange={e=>tune(Number(e.target.value))} className="w-28 accent-red-500"/>
                        <output>{value}{isForma ? " px" : " f"}</output>
                      </label>
                      <button type="button" data-reset="" className="rounded px-2 py-1 bg-white/10"
                        onClick={()=>{freezeAt(displayFrame);tune(null);}}>同じコマで既定値へ</button>
                    </div>
                    <p className="text-white/80">{isForma ? "F3 と F34 を往復。赤い R と字形の大きさは固定し、両端の F と A が字間の分だけ動きます。" : "F16 で白い語に続く色の順を追い、F34 で一語に。F43 は勢いを見せるため色が交差します。"}</p>
                  </>}
                  <p className="text-white/60">{legacyMode ? "旧版の表示中。素材の変更は旧版用です。" : "調整は試写用です。自分の素材で試す場合は旧版へ。"}</p>
                </div>
              )}
              {isPassage && <div data-study="passage" className="flex items-center gap-2 flex-wrap text-xs">
                <button type="button" aria-pressed={legacyMode} className="rounded bg-white/10 px-2 py-1" onClick={()=>showLegacy(!legacyMode)}>{legacyMode?"新版へ戻る":"同じコマで旧版を見る"}</button>
                {!legacyMode && ["技法名","矢印","三分割線"].map((v,i)=><button type="button" key={v} aria-pressed={!!(bits & (1<<i))} className={"rounded px-2 py-1 "+(bits & (1<<i)?"bg-white text-black":"bg-white/10")} onClick={()=>changeBits(n=>n^(1<<i))}>{v}</button>)}
                <button type="button" className="rounded px-2 py-1 bg-white/10" onClick={()=>{setManualFrame(0); setPlaying(false);setSpeed(1);changeBits(0);showLegacy(false)}}>先頭へ</button>
                <span className="text-white/85">{legacyMode ? "旧版を表示中" : <>
                 {card.id === "tech.live_gimbal_orbit_follow" && "静物を中央に保ちながら側面を見せる例。移動被写体への追従は検証外。"}
                 {card.id === "tech.live_whip_incamera_transition" && "柱が画面を覆う間に場面を切り替える。"}
                 {card.id === "tech.live_action_match_cut" && "輪の白印を目で追い、切替前後の時計回りの回転を見比べる。"}
                 暗転して再開。固定映像（30fps）
                </>}</span>
              </div>}
              {/* Scrubber & speed controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-white/[0.03] border border-white/10">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (playing && manualFrame === null) {
                        setPlaying(false);
                        setManualFrame(currentFrame);
                      } else {
                        playOnce();
                      }
                    }}
                    className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1"
                  >
                    {playing && manualFrame === null ? (
                      <>
                        <Pause className="w-3.5 h-3.5" /> 停止
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" /> 再生
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => stepAbstractFrame(-1)}
                    className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white"
                    title="1フレーム戻る (←)"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepAbstractFrame(1)}
                    className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white"
                    title="1フレーム進む (→)"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono text-white/75 tabular-nums ml-1">
                    {String(displayFrame).padStart(2, "0")}f / {count}f ({useDeck?rate.toFixed(3):rate}fps)
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {SPEEDS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSpeed(s);
                        playOnce();
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                        speed === s
                          ? "bg-cinematic-red text-white font-bold"
                          : "bg-white/5 text-muted-foreground hover:text-white"
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={last}
                value={displayFrame}
                  onPointerDown={isPassage || letter || hit ? (e) => {
                    setPlaying(false);
                    setManualFrame(Number(e.currentTarget.value));
                  } : undefined}
                  onInput={isPassage || letter || hit ? (e) => {
                    setPlaying(false);
                    setManualFrame(Number(e.currentTarget.value));
                  } : undefined}
                onChange={(e) => {
                  setPlaying(false);
                  setManualFrame(Number(e.target.value));
                }}
                className="w-full accent-red-500 cursor-pointer"
                aria-label="フレームスクラブ"
              />
            </div>

            {/* Right summary & add-to-tray box */}
            <div className={`${hasOverhead ? "lg:col-span-4" : "lg:col-span-5"} flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4`}>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-muted-foreground mb-1">感触（オノマトペ）</p>
                  <div className="flex flex-wrap gap-1.5">
                    {card.feel_tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-cinematic-red/20 text-red-200 border border-cinematic-red/40"
                      >
                        {FEEL_VOCABULARY[tag] ?? tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] text-muted-foreground mb-1">構成 Primitive（基本要素）</p>
                  <div className="flex flex-wrap gap-1.5">
                    {card.primitives.map((p) => (
                      <span
                        key={p.id}
                        className="px-2 py-0.5 rounded bg-white/10 text-xs text-white font-medium"
                        title={p.id}
                      >
                        {p.name_ja}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 演出効果・使いどころ・注意点 */}
                <div className="rounded-lg border border-amber-400/25 bg-amber-500/[0.06] p-3 space-y-2">
                  <div>
                    <p className="text-[11px] font-bold text-amber-300 mb-0.5">✨ 演出効果（視聴者への効き方）</p>
                    <p className="text-xs text-white/95 leading-relaxed">{card.effect.summary}</p>
                  </div>
                  {card.effect.best_for.length > 0 && (
                    <div>
                      <p className="text-[10px] text-white/60 mb-1">向いている場面</p>
                      <div className="flex flex-wrap gap-1">
                        {card.effect.best_for.map((use) => (
                          <span
                            key={use}
                            className="px-2 py-0.5 rounded bg-white/10 text-[11px] text-white/90 font-medium"
                          >
                            {use}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {card.effect.avoid_when && (
                    <p className="text-[11px] text-amber-200/80 leading-snug pt-1 border-t border-white/10">
                      <span className="font-bold text-amber-300">やりすぎ注意：</span>
                      {card.effect.avoid_when}
                    </p>
                  )}
                </div>

                {card.procraft.functions.length > 0 && (
                  <div>
                    <p className="text-[11px] text-muted-foreground mb-1 flex items-center gap-1">
                      <Cpu className="w-3 h-3 text-emerald-400" />
                      ProCraft v3.0 対応部品（{card.procraft.fit === "core" ? "◎ 核" : "○ 部分"}）
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {card.procraft.functions.map((fn) => (
                        <code
                          key={fn}
                          className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30"
                        >
                          {fn}()
                        </code>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Add to recipe tray */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted-foreground">適用ロールを選択:</span>
                  <div className="flex flex-wrap gap-1">
                    {TRAY_ROLES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setSelectedRole(r)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                          selectedRole === r
                            ? "bg-amber-400 text-black"
                            : card.tray_roles.includes(r)
                            ? "bg-white/10 text-white hover:bg-white/20"
                            : "bg-white/5 text-muted-foreground/60 hover:text-white"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAddToTray(card, selectedRole)}
                  className="w-full py-2.5 rounded-lg bg-cinematic-red hover:bg-red-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-lg shadow-cinematic-red/20"
                >
                  {added ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {added
                    ? `レシピトレイへもう1件追加（[${selectedRole}]）`
                    : `レシピトレイに追加（[${selectedRole}]）`}
                </button>
              </div>
            </div>
          </div>
            );
          })()}

          {/* Detail Tabs */}
          <div className="border-b border-white/10 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("recipe")}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === "recipe"
                  ? "border-cinematic-red text-white"
                  : "border-transparent text-muted-foreground hover:text-white"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              作り方・映像判定基準
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("samples")}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === "samples"
                  ? "border-amber-400 text-white"
                  : "border-transparent text-muted-foreground hover:text-white"
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              実映像サンプル（パイロット）
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-white/10">
                {card.pilotCandidates.length}
              </span>
            </button>
          </div>

          {activeTab === "recipe" ? (
            <div className="space-y-4 text-xs">
              {card.presets.length > 0 && (
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/[0.06] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-emerald-200 flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-emerald-400" />
                      再現テンプレート ＆ サンプル映像
                    </h3>
                    <span className="text-[10px] font-mono text-emerald-300/80">
                      {card.presets.length} バリエーション
                    </span>
                  </div>
                    {card.id === "tech.impact_punch" && (
                      <p data-punch-settings="" className="text-xs text-amber-200">
                        別設定の作例（デモは約127%寄り／テンプレは118%・−3.5°・10f）
                      </p>
                    )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {card.presets.map((p) => (
                      <div
                        key={p.preset_id}
                        className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">{p.name_ja}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-white/10 text-white/75">
                            v{p.preset_rev}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-amber-300/90">
                          {p.render_fps}fps / {p.duration_frames}f ({p.reference_duration_ms}ms) · <code>{p.preset_id}</code>
                        </p>
                        {Array.isArray(p.timing_landmarks) && p.timing_landmarks.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {p.timing_landmarks.map((lm) => (
                              <span
                                key={lm.frame}
                                className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-white/90"
                                title={lm.note}
                              >
                                +{lm.frame}f: {lm.scale_pct}%
                              </span>
                            ))}
                          </div>
                        )}
                        {p.notes && (() => {
                          const cleanNote = p.notes
                            .replace(/^(?:Verified|Reproduced|Curated|Extracted)\s+v\d+(?:\s*限定承認)?\s*\([^)]*\)\s*[:：]\s*/i, "")
                            .replace(/（[^）]*(?:独立再レンダー|独立検品|検証|承認)[^）]*）/g, "")
                            .replace(/・[^・。]*(?:監査合格|実測合格)[^・。]*/g, "")
                            .split("。")
                            .filter((s) => s.trim() && !/Verified|Reproduced|Extracted|独立検品|独立再レンダー|承認|監査合格|実測合格/i.test(s))
                            .join("。")
                            .trim();
                          return cleanNote ? (
                            <p className="text-[11px] text-white/75 leading-relaxed">{cleanNote}。</p>
                          ) : null;
                        })()}
                        {p.status === "Verified" && (() => {
                          const targets = (p.implementations ?? []).map((imp) => imp.target);
                          const isAePreset = targets.includes("after_effects_jsx");
                          if (!isAePreset) {
                            const primaryTarget = targets[0] ?? "";
                            const toolBadge =
                              primaryTarget === "davinci_resolve_py" || primaryTarget === "resolve_nodes"
                                ? "DaVinci Resolve Studio 21.1 · 直列8ノード DRX + 3D LUT"
                                : primaryTarget === "premiere_xmeml"
                                ? "Adobe Premiere Pro 2027 · ネイティブ XML v4（タイムリマップ対応）"
                                : primaryTarget === "local_wav_dsp"
                                ? "ローカル 48kHz Stereo · 3ステム分離（VO / BGM / SE）"
                                : "編集ソフト対応テンプレート";
                            const toolNote =
                              primaryTarget === "davinci_resolve_py" || primaryTarget === "resolve_nodes"
                                ? "※ 直列8ノード DRX テンプレートと 3D LUT（Rec.709）で後から各ノードを手動調整できます。"
                                : primaryTarget === "premiere_xmeml"
                                ? "※ FCP7 XML v4 を読み込み後、タイムリマップの速度キーフレームをタイムライン上で自由に再編集できます。"
                                : primaryTarget === "local_wav_dsp"
                                ? "※ 48kHz Stereo の3ステム分離と -14.0 LUFS / True Peak 基準で後から音量バランスを手動調整できます。"
                                : "※ 対象編集ソフト上で非破壊・手動調整可能な形式で再現できます。";
                            return (
                              <div
                                className="space-y-1.5 pt-1"
                                data-testid="non-ae-preset-info"
                                data-target={primaryTarget}
                              >
                                <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono">
                                  <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/30">
                                    {toolBadge}
                                  </span>
                                </div>
                                <p className="text-[10px] text-white/60 leading-relaxed">
                                  {toolNote}
                                </p>
                              </div>
                            );
                          }
                          const exportable = canExportCustomAeJsx(p);
                          const caps = getCustomAeJsxCapabilities(p);
                          return (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={!exportable}
                                onClick={() => handleDownloadJsx(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-white/40 disabled:cursor-not-allowed text-black font-bold text-[10px] transition-colors"
                              >
                                <Download className="w-3 h-3" />
                                {exportable ? "AE .jsx テンプレート保存（素材差替版）" : "カスタムJSX未対応"}
                              </button>
                              <button
                                type="button"
                                disabled={!exportable}
                                onClick={() => void handleCopyJsx(p)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-[10px] transition-colors"
                              >
                                {copiedPresetId === p.preset_id ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-300" /> コピー済
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" /> .jsx コピー
                                  </>
                                )}
                              </button>
                            </div>
                            {caps && (
                              <div className="flex flex-wrap items-center gap-1 text-[9px] font-mono">
                                <span className="px-1.5 py-0.5 rounded bg-white/10 text-emerald-200">
                                  文字:{caps.multiline ? "複数行OK" : "1行専用"}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded ${caps.logo ? "bg-emerald-500/20 text-emerald-200" : "bg-white/5 text-white/45"}`}>
                                  ロゴ:{caps.logo ? "PNG/SVG対応" : "非対応"}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-white/10 text-emerald-200">
                                  配色:OK
                                </span>
                              </div>
                            )}
                            <p className="text-[10px] text-white/55">
                              {caps?.note_ja
                                ? `※ ${caps.note_ja}`
                                : "※ 保存される .jsx は After Effects で自作素材へ差し替え可能なテンプレートです。"}
                            </p>
                          </div>
                          );
                        })()}
                        {(() => {
                          const presetVideoUrl = resolveLocalPresetVideoUrl(p.reproduced_mp4);
                          if (!presetVideoUrl) return null;
                          return (
                            <div className="pt-1">
                              <video
                                src={presetVideoUrl}
                                autoPlay
                                muted
                                loop
                                playsInline
                                controls
                                className="w-full aspect-video rounded-md border border-emerald-400/25 bg-black object-contain"
                              />
                            </div>
                          );
                        })()}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Visual check criteria */}
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-2.5">
                <h3 className="font-bold text-white flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-sky-400" />
                  映像上の成立条件・誤検出防止
                </h3>
                {card.visualCheck && (
                  <>
                    <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-400/20">
                      <p className="text-[10px] font-semibold text-sky-300 mb-0.5">映像で確認する決め手</p>
                      <p className="text-white/90 leading-relaxed">{card.visualCheck.look_for}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/20">
                      <p className="text-[10px] font-semibold text-amber-300 mb-0.5 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> 混同・誤検出の注意
                      </p>
                      <p className="text-white/85 leading-relaxed">{card.visualCheck.caution}</p>
                    </div>
                  </>
                )}
              </div>

              {/* Recognition rules & aliases */}
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-2.5">
                <h3 className="font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  辞書マッピング条件・別名
                </h3>
                <div>
                  <p className="text-[10px] text-muted-foreground mb-1">含める条件（Include）</p>
                  <ul className="list-disc list-inside space-y-0.5 text-white/85">
                    {card.recognition.include.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground mb-1">除外条件（Exclude）</p>
                  <ul className="list-disc list-inside space-y-0.5 text-white/70">
                    {card.recognition.exclude.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground mb-1">検索・認識キーワード</p>
                  <div className="flex flex-wrap gap-1">
                    {[...card.aliases, ...card.recognition.terms].map((t) => (
                      <span key={t} className="px-1.5 py-0.5 rounded bg-white/5 text-[10px] text-white/75">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              </div>
            </div>
          ) : card.pilotCandidates.length > 0 ? (() => {
            const presentItems = card.pilotCandidates.filter(
              (c) => c.occurrence?.review.verdict === "present"
            );
            const pendingItems = card.pilotCandidates.filter((c) => !c.occurrence);
            const rejectedItems = card.pilotCandidates.filter(
              (c) =>
                c.occurrence?.review.verdict === "absent" ||
                c.occurrence?.review.verdict === "unclear"
            );
            const primaryList = [...presentItems, ...pendingItems];
            return (
              <div className="space-y-4">
                {primaryList.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {primaryList.map((item) => (
                      <PilotClipPlayer
                        key={item.review_id}
                        item={item}
                        matchedVideo={videosById?.get(item.video_id)}
                        onOpenVideoModal={onOpenVideoModal}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-4 text-xs text-amber-200">
                    この技法のパイロット候補 {rejectedItems.length} 件は、Stage 2 映像検品によりすべて誤検出（absent / unclear）として除外されました。抽出条件を改善して次点候補を追加予定です。
                  </div>
                )}

                {rejectedItems.length > 0 && (
                  <div className="pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setShowRejectedSamples((v) => !v)}
                      className="text-xs text-muted-foreground hover:text-white flex items-center gap-1.5"
                    >
                      <span>
                        {showRejectedSamples ? "▼" : "▶"} 映像検品で除外・保留になった候補（{rejectedItems.length}件）を
                        {showRejectedSamples ? "隠す" : "確認する"}
                      </span>
                    </button>
                    {showRejectedSamples && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                        {rejectedItems.map((item) => (
                          <PilotClipPlayer
                            key={item.review_id}
                            item={item}
                            matchedVideo={videosById?.get(item.video_id)}
                            onOpenVideoModal={onOpenVideoModal}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })() : (
            <div className="space-y-4">
              {card.dailyQueueCandidates.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-200">
                      🤖 日次自動拡張キュー（Stage 1 候補・Stage 2 映像検品待ち）
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {card.dailyQueueCandidates.length} 件ヒット
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {card.dailyQueueCandidates.map((dq, idx) => {
                      const mv = videosById?.get(dq.video_id);
                      const extUrl = buildExternalVideoUrl(dq.video_id, dq.start_sec ?? 0, mv?.videoUrl);
                      const dqStart = Math.max(0, dq.start_sec ?? 0);
                      const dqEnd = Math.max(dqStart + 3, Math.min(dq.end_sec ?? dqStart + 5, dqStart + 6));
                      const dqYtId = idx < 4 ? extractYouTubeId(dq.video_id, mv?.videoUrl) : null;
                      return (
                        <div
                          key={`${dq.video_id}_${dq.cut_index}`}
                          className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden text-xs"
                        >
                          {dqYtId && (
                            <div className="relative w-full aspect-video bg-black">
                              <YouTubeSegmentLoopEmbed
                                youtubeId={dqYtId}
                                startSec={dqStart}
                                endSec={dqEnd}
                                title={mv?.title || dq.video_title || dq.video_id}
                                backgroundMode={false}
                                loopSegment
                                className="w-full h-full border-0"
                              />
                              <span className="absolute top-2 right-2 z-20 px-1.5 py-0.5 rounded bg-emerald-500/85 text-black font-mono font-bold text-[10px] pointer-events-none">
                                🔁 {formatTimeSec(dqStart)}-{formatTimeSec(dqEnd)}
                              </span>
                            </div>
                          )}
                          <div className="p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-bold">
                              {dq.technique_rating || "A"} · score {dq.score}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {mv && onOpenVideoModal && (
                                <button
                                  type="button"
                                  onClick={() => onOpenVideoModal(mv, Math.floor(dq.start_sec ?? 0))}
                                  className="px-2 py-0.5 rounded bg-cinematic-red/20 hover:bg-cinematic-red/35 border border-cinematic-red/40 text-[10px] font-bold text-red-100"
                                >
                                  イケ動で開く
                                </button>
                              )}
                              <a
                                href={extUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] text-white"
                              >
                                元動画 ({formatTimeSec(dq.start_sec ?? 0)})
                              </a>
                            </div>
                          </div>
                          <p className="font-semibold text-white line-clamp-1">{dq.cut_title}</p>
                          <p className="text-[11px] text-muted-foreground line-clamp-1">
                            {mv?.title || dq.video_title}
                          </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-xs text-muted-foreground">
                  この技法の実映像サンプルは日次スキャンで順次自動収集されます。
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
