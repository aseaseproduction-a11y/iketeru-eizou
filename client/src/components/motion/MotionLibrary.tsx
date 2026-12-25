import {Shelf,related,normalizeTerm} from "./PhaseShelf";
import MotionAntiPatterns, { MOTION_ANTI_PATTERNS } from "./MotionAntiPatterns";
import { BATCH_STUDIES, BATCH_BY_TECH } from "./BatchStudyPanel";
import {Studies,findStudies} from "./Studies";
import { ImpactPreview } from "./MotionPreviewCanvas";
import LessonShelf, {searchLessons} from "./LessonShelf";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Sparkles,
  Plus,
  Check,
  Play,
  MousePointerClick,
  Cpu,
  Film,
  X,
  Columns2,
  Sun,
  Box,
  Layers,
  Wand2,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Volume2,
} from "lucide-react";
import {
  DAILY_SYNC_META,
  FEEL_VOCABULARY,
  MOTION_CARDS,
  MOTION_CARDS_BY_ID,
  MOTION_DOMAINS,
  NEW_TECHNIQUE_PROPOSALS,
  TRAY_PRESET_RECIPES,
  buildAutoplayEmbedUrl,
  buildVideoThumbnailFallback,
  extractYouTubeId,
  canExportCustomAeJsx,
  formatTimeSec,
  type DailyQueueCandidate,
  type MotionCardItem,
  type MotionDomainId,
  type PilotCandidateItem,
  type TrayEntry,
  type TrayRole,
} from "@/lib/motionDictionary";
import type { Video } from "@/lib/types";
import MotionPreviewCanvas from "./MotionPreviewCanvas";
import ExtendedDomainCanvas, { SpeedCurveMini } from "./ExtendedDomainCanvas";
import MotionDetailModal from "./MotionDetailModal";
import MotionRecipeTray from "./MotionRecipeTray";
import YouTubeSegmentLoopEmbed from "./YouTubeSegmentLoopEmbed";

interface MotionLibraryProps {
  videosById?: Map<string, Video>;
  onOpenVideoModal?: (video: Video, startSec?: number) => void;
  requestedTechniqueId?: string | null;
  onRequestedTechniqueHandled?: () => void;
}

const DOMAIN_ICONS: Record<MotionDomainId, React.ReactNode> = {
  "2d_motion": <Layers className="w-3.5 h-3.5" />,
  "3d_camera": <Box className="w-3.5 h-3.5" />,
  light_look: <Sun className="w-3.5 h-3.5" />,
  live_edit: <Clapperboard className="w-3.5 h-3.5" />,
  sound_mix: <Volume2 className="w-3.5 h-3.5" />,
  micro_fx: <Wand2 className="w-3.5 h-3.5" />,
};

const DOMAIN_BADGE_CLASS: Record<MotionDomainId, string> = {
  "2d_motion": "bg-cinematic-red/20 text-red-200 border-cinematic-red/40",
  "3d_camera": "bg-sky-500/20 text-sky-200 border-sky-400/40",
  light_look: "bg-amber-500/20 text-amber-200 border-amber-400/40",
  live_edit: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
  sound_mix: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40",
  micro_fx: "bg-violet-500/20 text-violet-200 border-violet-400/40",
};

function RealSampleCardPreview({
  sample,
  dailyFallback,
  matchedVideo,
  forceActive,
}: {
  sample?: PilotCandidateItem;
  dailyFallback?: DailyQueueCandidate;
  matchedVideo?: Video;
  forceActive?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [localFailed, setLocalFailed] = useState<boolean>(import.meta.env.PROD || !sample);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: "80px", threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const videoId = sample?.video_id ?? dailyFallback?.video_id ?? "";
  const title = matchedVideo?.title || sample?.video_title || dailyFallback?.video_title || videoId;
  const fps = sample?.source_fps || 30;
  const startSec = sample
    ? sample.occurrence?.review.span
      ? sample.occurrence.review.span.start_frame / fps
      : sample.clip_window_sec[0] ?? 0
    : dailyFallback?.start_sec ?? 0;
  const rawEndSec = sample
    ? sample.occurrence?.review.span
      ? Math.max(startSec + 2.8, sample.occurrence.review.span.end_frame_exclusive / fps + 0.8)
      : Math.min(sample.clip_window_sec[1] ?? startSec + 4.5, startSec + 4.5)
    : Math.min(dailyFallback?.end_sec ?? startSec + 4.5, startSec + 4.5);
  const loopStartSec = Math.max(0, startSec - 0.3);
  const loopEndSec = Math.max(loopStartSec + 2.8, Math.min(rawEndSec, loopStartSec + 4.8));
  const thumb = buildVideoThumbnailFallback(videoId, matchedVideo?.thumbnail);
  const youtubeId = extractYouTubeId(videoId, matchedVideo?.videoUrl);
  const embedUrl = buildAutoplayEmbedUrl(videoId, {
    startSec: loopStartSec,
    endSec: loopEndSec,
    dbEmbedUrl: matchedVideo?.embedUrl,
    dbVideoUrl: matchedVideo?.videoUrl,
    backgroundMode: true,
  });

  if (sample && !localFailed) {
    return (
      <div ref={containerRef} className="relative w-full aspect-video bg-black overflow-hidden">
        <video
          src={`${sample.media_base_url || "/api/local-motion-pilot"}/${sample.clip_rel_path}`}
          autoPlay
          muted
          loop
          playsInline
          onError={() => setLocalFailed(true)}
          className="block w-full h-full object-cover bg-black"
        />
      </div>
    );
  }

  const isVimeoEmbed = Boolean(!youtubeId && embedUrl && /vimeo\.com/i.test(embedUrl));
  // Auto-embed YouTube with strict [loopStartSec..loopEndSec] looping in viewport; keep Vimeo as clean thumbnail card in grid
  const shouldPlayYouTube = Boolean(youtubeId && (inView || forceActive));
  return (
    <div
      ref={containerRef}
      className="relative w-full aspect-video bg-black overflow-hidden flex items-center justify-center"
    >
      {thumb ? (
        <img
          src={thumb}
          alt={title}
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
      ) : (
        <span className="text-[11px] text-white/60 font-mono">{videoId}</span>
      )}
      {shouldPlayYouTube && youtubeId && (
        <YouTubeSegmentLoopEmbed
          youtubeId={youtubeId}
          startSec={loopStartSec}
          endSec={loopEndSec}
          title={title}
          backgroundMode
          loopSegment
          className="absolute inset-0 w-full h-full border-0 pointer-events-none scale-[1.06]"
        />
      )}
      <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-2 py-1 flex items-center justify-between text-[10px] pointer-events-none">
        <span className="text-white/95 truncate max-w-[66%] drop-shadow">{title}</span>
        <span className="font-mono text-amber-300 flex-shrink-0 drop-shadow">
          {isVimeoEmbed
            ? `Vimeo ${formatTimeSec(startSec)}〜`
            : `🔁 ${formatTimeSec(loopStartSec)}-${formatTimeSec(loopEndSec)}`}
        </span>
      </div>
    </div>
  );
}

export default function MotionLibrary({
  videosById,
  onOpenVideoModal,
  requestedTechniqueId = null,
  onRequestedTechniqueHandled,
}: MotionLibraryProps = {}) {
  const [selectedDomain, setSelectedDomain] = useState<MotionDomainId | "ALL">("ALL");
  const [selectedGroup, setSelectedGroup] = useState<string>("ALL");
  const [selectedFeel, setSelectedFeel] = useState<string>("ALL");
  const [query, setQuery] = useState<string>(()=>new URLSearchParams(window.location.search).get("example")??"");
  const [onlyTemplateReady, setOnlyTemplateReady] = useState<boolean>(false);
  const [onlyFirstTen, setOnlyFirstTen] = useState<boolean>(false);
  const [onlyProCraft, setOnlyProCraft] = useState<boolean>(false);
  const [onlyWithPilot, setOnlyWithPilot] = useState<boolean>(false);
  const [playbackMode, setPlaybackMode] = useState<"auto" | "hover">("auto");
  const [cardVisualMode, setCardVisualMode] = useState<"abstract" | "real">("abstract");
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<MotionCardItem | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showProposals, setShowProposals] = useState<boolean>(false);

  // Recipe Tray state
  const [targetName, setTargetName] = useState<string>("メインタイトル");
  const [trayEntries, setTrayEntries] = useState<TrayEntry[]>([]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("tech")?.trim();
    const targetId = requestedTechniqueId || fromQuery;
    if (!targetId) return;
    const found = MOTION_CARDS_BY_ID.get(targetId);
    if (found) {
      setActiveCard(found);
      if (onRequestedTechniqueHandled) onRequestedTechniqueHandled();
    }
  }, [requestedTechniqueId, onRequestedTechniqueHandled]);

  const availableGroups = useMemo(() => {
    const list = MOTION_CARDS.filter(
      (c) => selectedDomain === "ALL" || c.domain === selectedDomain
    );
    return Array.from(new Set(list.map((c) => c.group)));
  }, [selectedDomain]);

  const lessonHits = selectedGroup==="ALL" && selectedFeel==="ALL" && !onlyTemplateReady && !onlyFirstTen && !onlyProCraft && !onlyWithPilot
    ? searchLessons(query,selectedDomain) : [];
  const applied = selectedDomain==="ALL" && selectedGroup==="ALL" && selectedFeel==="ALL" && !onlyTemplateReady && !onlyFirstTen && !onlyProCraft && !onlyWithPilot ? findStudies(normalizeTerm(query)) : [];
  const filteredCards = useMemo(() => {
    const q = normalizeTerm(query);
    return MOTION_CARDS.filter((card) => {
      if (selectedDomain !== "ALL" && card.domain !== selectedDomain) return false;
      if (selectedGroup !== "ALL" && card.group !== selectedGroup) return false;
      if (selectedFeel !== "ALL" && !card.feel_tags.includes(selectedFeel)) return false;
      if (onlyTemplateReady && !card.presets.some((p) => p.status === "Verified" && canExportCustomAeJsx(p))) return false;
      if (onlyFirstTen && !card.first_ten) return false;
      if (onlyProCraft && card.procraft.functions.length === 0) return false;
      if (onlyWithPilot && card.pilotCandidates.length === 0 && card.dailyQueueCandidates.length === 0) {
        return false;
      }
      if (q) {
        const hay = [
          card.name_ja,
          card.id,
          card.group,
          card.effect.summary,
          ...card.effect.best_for,
          ...card.software,
          ...card.aliases,
          ...card.recognition.terms,
          ...card.feel_tags.map((f) => FEEL_VOCABULARY[f] ?? f),
          ...card.primitives.map((p) => p.name_ja),
        ]
          .join(" ")
          .toLowerCase();
        if (q.startsWith("tech.") && MOTION_CARDS_BY_ID.has(q) && card.id!==q) return false; if (!normalizeTerm(hay).includes(q) && !related(q,card.id) && !(["tech.light_noir_hard_shadow","tech.light_neon_cyber_bloom","tech.text_mask_slide","tech.stepped_motion","tech.card_cascade","tech.cam_dolly_push","tech.stripe_wipe","tech.number_count_up","tech.light_duotone_cross","tech.panel_expand","tech.overshoot_pop_in","tech.line_draw","tech.snap_slide","tech.iris_wipe","tech.zoom_match_cut","tech.line_boil","tech.glitch_hit","tech.char_stagger","tech.beat_pulse",...BATCH_STUDIES.map(b=>b.tech)].includes(card.id) && findStudies(q).some(g=>g.tech===card.id))) return false;
      }
      return true;
    });
  }, [
    selectedDomain,
    selectedGroup,
    selectedFeel,
    query,
    onlyTemplateReady,
    onlyFirstTen,
    onlyProCraft,
    onlyWithPilot,
  ]);

  const handleAddToTray = (card: MotionCardItem, role?: TrayRole) => {
    const resolvedRole = role ?? card.tray_roles[0] ?? "IN";
    setTrayEntries((prev) => [
      ...prev,
      {
        id: `${card.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        techniqueId: card.id,
        role: resolvedRole,
        target: targetName,
      },
    ]);
  };

  const handleLoadPreset = (presetId: string) => {
    const preset = TRAY_PRESET_RECIPES.find((p) => p.id === presetId);
    if (!preset) return;
    setTargetName(preset.target);
    setTrayEntries(
      preset.entries.map((e, idx) => ({
        id: `${preset.id}_${idx}_${Date.now()}`,
        techniqueId: e.techniqueId,
        role: e.role,
        target: preset.target,
      }))
    );
  };

  const toggleCompare = (techId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(techId)) return prev.filter((id) => id !== techId);
      if (prev.length >= 2) return [prev[1], techId];
      return [...prev, techId];
    });
  };

  const isInTray = (techId: string) => trayEntries.some((e) => e.techniqueId === techId);

  const verifiedOccTotal = useMemo(
    () =>
      MOTION_CARDS.reduce(
        (acc, c) =>
          acc +
          c.pilotCandidates.filter(
            (p) => p.occurrence?.review.verdict === "present" && Boolean(p.occurrence.review.span)
          ).length,
        0
      ),
    []
  );

  const verifiedPresetTotal = useMemo(
    () => MOTION_CARDS.reduce((acc, c) => acc + c.presets.filter((p) => p.status === "Verified").length, 0),
    []
  );

  const templateReadyTotal = useMemo(
    () =>
      MOTION_CARDS.filter((c) => c.presets.some((p) => p.status === "Verified" && canExportCustomAeJsx(p))).length,
    []
  );

  const compareCards = compareIds
    .map((id) => MOTION_CARDS_BY_ID.get(id))
    .filter((c): c is MotionCardItem => Boolean(c));

  return (
    <div className="px-4 sm:px-6 py-4 max-w-7xl mx-auto w-full pb-28">
      {/* Unified Header Panel — DT-PRO-008 + DT-PRO-164 + deslop-ui (no blur glow, cards above the fold) */}
      <div className="rounded-xl border border-white/[0.09] bg-[#111317] p-4 sm:p-5 mb-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-white/[0.08] pb-3">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                統合映像演出・技法図鑑
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                2D・3D・光/色・実写・音響の演出を「抽象デモ ⇄ プロ実映像」で比較し、そのままレシピ・AE出力へ。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11.5px] tabular-nums text-white/75">
              <span>全 <strong className="text-white">{MOTION_CARDS.length}</strong> 技法</span>
              <span className="text-white/25">/</span>
              <span>実機検証プリセット <strong className="text-emerald-300">{verifiedPresetTotal}</strong></span>
              <span className="text-white/25">/</span>
              <span>AEテンプレ対応 <strong className="text-emerald-300">{templateReadyTotal}</strong> 技法</span>
              <span className="text-white/25">/</span>
              <span>実映像 <strong className="text-white">{verifiedOccTotal}</strong></span>
            </div>
          </div>

          {/* Domain Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedDomain("ALL");
                setSelectedGroup("ALL");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                selectedDomain === "ALL"
                  ? "bg-white text-black border-white"
                  : "bg-white/[0.04] text-white/80 border-white/10 hover:bg-white/10"
              }`}
            >
              すべて ({MOTION_CARDS.length})
            </button>
            {MOTION_DOMAINS.map((dom) => {
              const cnt = MOTION_CARDS.filter((c) => c.domain === dom.id).length;
              const active = selectedDomain === dom.id;
              return (
                <button
                  key={dom.id}
                  type="button"
                  onClick={() => {
                    setSelectedDomain(dom.id);
                    setSelectedGroup("ALL");
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-all ${
                    active
                      ? "bg-white text-black border-white"
                      : "bg-white/[0.04] text-white/80 border-white/10 hover:bg-white/10"
                  }`}
                >
                  {DOMAIN_ICONS[dom.id]}
                  <span>{dom.name_ja}</span>
                  <span className="text-[11px] font-mono opacity-75">({cnt})</span>
                </button>
              );
            })}
            <button type="button" data-phase-jump="" className="ml-auto rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-white/80 hover:text-white hover:bg-white/[0.06]" onClick={()=>{setQuery("");requestAnimationFrame(()=>document.getElementById("phase-cards")?.scrollIntoView({block:"center"}))}}>実務設定・複合演出 ↓</button>
            <button type="button" data-map-jump="" className="rounded-lg border border-rose-400/35 bg-rose-500/[0.08] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-rose-200 hover:bg-rose-500/20" onClick={()=>{setQuery("");requestAnimationFrame(()=>document.getElementById("motion-anti-patterns")?.scrollIntoView({block:"start"}))}}>NG {MOTION_ANTI_PATTERNS.length}か条 ↓</button>
          </div>

          <details className="rounded-lg border border-white/[0.08] bg-black/25 px-3 py-1.5 text-xs" data-series="passage">
            <summary className="cursor-pointer select-none font-semibold text-white/75 hover:text-white flex items-center justify-between">
              <span>抽象デモ・ショートカット一覧（{29 + BATCH_STUDIES.length}件）</span>
              <span className="font-mono text-[11px] text-white/50">開く ▾</span>
            </summary>
            <div className="flex flex-wrap items-center gap-1.5 pt-2.5 pb-1">
              {["ウィップパン遮蔽転換","静物の回り込み","アクションつなぎ","トラッキング展開","文字のオフセット残像","インパクト・パンチ","ヒットシェイク","ラックフォーカス","スマッシュカット","多層パララックス","ハードシャドウ","ネオンブルーム","文字のマスクスライド","コマ落とし","カードの連鎖展開","ドリー・プッシュイン","ストライプ帯ワイプ","数値カウントアップ","補色クロスライト","UIパネル展開","オーバーシュート・ポップイン","線画の描き起こし","スナップスライド","円形アイリス転換","ズーム・マッチカット","手描きラインボイル","グリッチヒット","一文字ずつの連鎖出現","ビート同期パルス",...BATCH_STUDIES.map(b=>b.nameJa)].map((txt,i)=><button type="button" key={txt} className="rounded bg-white/[0.08] hover:bg-white/15 text-white px-2.5 py-1 text-[11px]" onClick={()=>{
                const id=["tech.live_whip_incamera_transition","tech.live_gimbal_orbit_follow","tech.live_action_match_cut","tech.tracking_spread","tech.text_echo","tech.impact_punch","tech.shake_hit","tech.cam_rack_focus_dof","tech.live_smash_cut_contrast","tech.layer_parallax","tech.light_noir_hard_shadow","tech.light_neon_cyber_bloom","tech.text_mask_slide","tech.stepped_motion","tech.card_cascade","tech.cam_dolly_push","tech.stripe_wipe","tech.number_count_up","tech.light_duotone_cross","tech.panel_expand","tech.overshoot_pop_in","tech.line_draw","tech.snap_slide","tech.iris_wipe","tech.zoom_match_cut","tech.line_boil","tech.glitch_hit","tech.char_stagger","tech.beat_pulse",...BATCH_STUDIES.map(b=>b.tech)][i];
                const c=MOTION_CARDS_BY_ID.get(id); if(c)setActiveCard(c)
              }}>{txt} ↗</button>)}
            </div>
          </details>
          {/* Search & quick filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="技法・制作事例・用途で検索（追走、波形、導電インク）"
                className="w-full bg-black/40 border border-white/10 rounded-lg pl-8 pr-8 py-2 text-xs text-white placeholder:text-muted-foreground/50 outline-none focus:border-cinematic-red/50"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setOnlyTemplateReady((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border transition-colors ${
                onlyTemplateReady
                  ? "bg-emerald-500/25 text-emerald-200 border-emerald-400/50"
                  : "bg-white/[0.04] text-muted-foreground border-white/10 hover:text-white"
              }`}
            >
              実機検証済AEプリセット ({verifiedPresetTotal})
            </button>
            <button
              type="button"
              onClick={() => setOnlyFirstTen((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                onlyFirstTen
                  ? "bg-amber-500/20 text-amber-200 border-amber-400/40"
                  : "bg-white/[0.04] text-muted-foreground border-white/10 hover:text-white"
              }`}
            >
              主要ピックアップ
            </button>
            <button
              type="button"
              onClick={() => setOnlyProCraft((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1 transition-colors ${
                onlyProCraft
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
                  : "bg-white/5 text-muted-foreground border-white/10 hover:text-white"
              }`}
            >
              <Cpu className="w-3.5 h-3.5" /> ProCraft対応
            </button>
            <button
              type="button"
              onClick={() => setOnlyWithPilot((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1 transition-colors ${
                onlyWithPilot
                  ? "bg-sky-500/20 text-sky-200 border-sky-400/40"
                  : "bg-white/5 text-muted-foreground border-white/10 hover:text-white"
              }`}
            >
              <Film className="w-3.5 h-3.5" /> 実例/候補あり
            </button>
          </div>

          <Studies hits={applied} query={query} openTech={id=>{const card=MOTION_CARDS_BY_ID.get(id);if(card)setActiveCard(card)}} />
          {query.trim() && <Shelf label={id=>MOTION_CARDS_BY_ID.get(id)?.name_ja??id} q={query} videosById={videosById} onOpenVideoModal={onOpenVideoModal} visualMode={cardVisualMode} open={id=>{const item=MOTION_CARDS_BY_ID.get(id);if(item)setActiveCard(item)}}/>}
          <LessonShelf hits={lessonHits} openTech={id=>{const card=MOTION_CARDS_BY_ID.get(id); if(card) setActiveCard(card)}} />
          {/* Sub-group pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground mr-1">カテゴリ:</span>
            <button
              type="button"
              onClick={() => setSelectedGroup("ALL")}
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
                selectedGroup === "ALL"
                  ? "bg-white text-black"
                  : "bg-white/5 text-muted-foreground hover:text-white"
              }`}
            >
              すべて
            </button>
            {availableGroups.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGroup(g)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
                  selectedGroup === g
                    ? "bg-white text-black"
                    : "bg-white/5 text-muted-foreground hover:text-white"
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {/* Onomatopoeia feel chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground mr-1">感触:</span>
            <button
              type="button"
              onClick={() => setSelectedFeel("ALL")}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                selectedFeel === "ALL"
                  ? "bg-cinematic-red text-white"
                  : "bg-white/5 text-muted-foreground hover:text-white"
              }`}
            >
              すべて
            </button>
            {Object.entries(FEEL_VOCABULARY).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedFeel((prev) => (prev === id ? "ALL" : id))}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                  selectedFeel === id
                    ? "bg-cinematic-red text-white shadow-sm"
                    : "bg-white/5 text-white/75 hover:bg-white/15"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Auto-Discovery New Technique Proposals Banner */}
      {NEW_TECHNIQUE_PROPOSALS.length > 0 && (
        <div className="mb-5 rounded-xl border border-amber-400/25 bg-amber-500/[0.06] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowProposals((v) => !v)}
            className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-amber-500/10 transition-colors"
          >
            <div className="flex items-center gap-2 text-xs">
              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black font-bold text-[10px]">
                AUTO DISCOVERY
              </span>
              <span className="font-bold text-amber-100">
                日次スキャン（{DAILY_SYNC_META.scannedCuts.toLocaleString()}カット）から新技法カード候補を {NEW_TECHNIQUE_PROPOSALS.length} 件自動発見
              </span>
            </div>
            {showProposals ? (
              <ChevronUp className="w-4 h-4 text-amber-300" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-300" />
            )}
          </button>
          {showProposals && (
            <div className="px-4 pb-3.5 pt-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 border-t border-amber-400/15">
              {NEW_TECHNIQUE_PROPOSALS.map((prop) => (
                <div
                  key={prop.proposed_id}
                  className="rounded-lg border border-white/10 bg-black/35 p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-white truncate">{prop.name_ja}</span>
                    <span className="px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-200 text-[10px] font-mono flex-shrink-0">
                      {prop.distinct_high_rated_videos}作品
                    </span>
                  </div>
                  <p className="text-[10px] font-mono text-muted-foreground">{prop.proposed_id}</p>
                  {prop.sample_cuts[0] && (
                    <p className="text-[10px] text-white/70 line-clamp-1">
                      例: {prop.sample_cuts[0].cut_title}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Side-by-Side 2-Technique Compare Panel */}
      {compareCards.length > 0 && (
        <div className="mb-5 rounded-2xl border border-sky-400/35 bg-[oklch(0.13_0.012_260)] p-4 space-y-3 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-200">
              <Columns2 className="w-4 h-4 text-sky-400" />
              <span>2 技法 横並び比較モード（{compareCards.length} / 2 選択中）</span>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs text-muted-foreground hover:text-white flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> 比較を閉じる
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {compareCards.map((cc) => (
              <div key={cc.id} className="rounded-xl border border-white/10 bg-black/30 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    #{String(cc.no).padStart(2, "0")} {cc.name_ja}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <SpeedCurveMini curve={cc.speedCurve} />
                    <button
                      type="button"
                      onClick={() => toggleCompare(cc.id)}
                      className="p-1 rounded hover:bg-white/10 text-muted-foreground hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {(cc.id==="tech.cam_rack_focus_dof" || cc.id==="tech.live_smash_cut_contrast" || cc.id==="tech.layer_parallax" || cc.id==="tech.light_noir_hard_shadow" || cc.id==="tech.light_neon_cyber_bloom" || cc.id==="tech.text_mask_slide" || cc.id==="tech.stepped_motion" || cc.id==="tech.card_cascade" || cc.id==="tech.cam_dolly_push" || cc.id==="tech.stripe_wipe" || cc.id==="tech.number_count_up" || cc.id==="tech.light_duotone_cross" || cc.id==="tech.panel_expand" || cc.id==="tech.overshoot_pop_in" || cc.id==="tech.line_draw" || cc.id==="tech.snap_slide" || cc.id==="tech.iris_wipe" || cc.id==="tech.zoom_match_cut" || cc.id==="tech.line_boil" || cc.id==="tech.glitch_hit" || cc.id==="tech.char_stagger" || cc.id==="tech.beat_pulse" || BATCH_BY_TECH.has(cc.id)) ? <ImpactPreview id={cc.id} playing={true} /> : cc.domain !== "2d_motion" && cc.domain !== "micro_fx" ? (
                  <ExtendedDomainCanvas
                    techniqueId={cc.id}
                    domain={cc.domain}
                    playing
                    labParams={cc.labDefaults}
                    backstageView={cc.domain === "3d_camera"}
                    showFrameHud
                  />
                ) : (cc.id==="tech.impact_punch" || cc.id==="tech.shake_hit") ? (
                  <ImpactPreview key={compareCards.map(v=>v.id).join("-")} id={cc.id} playing />
                ) : (
                  <MotionPreviewCanvas techniqueId={cc.id} playing showFrameHud />
                )}
                <p className="text-[11px] text-white/75">{cc.visualCheck?.look_for}</p>
              </div>
            ))}
            {compareCards.length === 1 && (
              <div className="rounded-xl border border-dashed border-sky-400/30 flex items-center justify-center p-6 text-xs text-sky-200/70">
                もう 1 枚のカードの「比較」ボタンを押すと 2 技法を同期並置できます
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sticky View-Mode Bar (stays pinned under top header while scrolling 75 cards) */}
      <div className="sticky top-14 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2.5 mb-4 bg-[oklch(0.11_0.007_285/0.92)] backdrop-blur-xl border-y border-white/10 shadow-lg shadow-black/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Abstract vs Real Video toggle */}
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/55 border border-white/15">
              <button
                type="button"
                onClick={() => setCardVisualMode("abstract")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  cardVisualMode === "abstract"
                    ? "bg-cinematic-red text-white shadow-sm"
                    : "text-muted-foreground hover:text-white"
                }`}
              >
                抽象デモ
              </button>
              <button
                type="button"
                onClick={() => setCardVisualMode("real")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors ${
                  cardVisualMode === "real"
                    ? "bg-emerald-500 text-black font-bold shadow-sm"
                    : "text-muted-foreground hover:text-white"
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                プロ実映像
              </button>
            </div>

            {/* Auto vs Hover */}
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/55 border border-white/15">
              <button
                type="button"
                onClick={() => setPlaybackMode("auto")}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  playbackMode === "auto"
                    ? "bg-white/15 text-white"
                    : "text-muted-foreground hover:text-white"
                }`}
              >
                <Play className="w-3 h-3 text-cinematic-red" />
                自動
              </button>
              <button
                type="button"
                onClick={() => setPlaybackMode("hover")}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  playbackMode === "hover"
                    ? "bg-white/15 text-white"
                    : "text-muted-foreground hover:text-white"
                }`}
              >
                <MousePointerClick className="w-3 h-3 text-amber-400" />
                ホバー
              </button>
            </div>

            {cardVisualMode === "real" && (
              <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300/90 bg-emerald-500/10 border border-emerald-400/25 px-2 py-0.5 rounded">
                🔁 YouTube は該当秒数区間を自動ループ再生
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>
              表示中: <strong className="text-white">{filteredCards.length}</strong> / {MOTION_CARDS.length}
            </span>
            {onlyTemplateReady && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold">
                AEテンプレあり
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Unified 75-Card Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredCards.map((card) => {
          const playing = activeCard?.id !== "tech.live_smash_cut_contrast" && activeCard?.id !== "tech.layer_parallax" && activeCard?.id !== "tech.light_noir_hard_shadow" && activeCard?.id !== "tech.light_neon_cyber_bloom" && activeCard?.id !== "tech.text_mask_slide" && activeCard?.id !== "tech.stepped_motion" && activeCard?.id !== "tech.card_cascade" && activeCard?.id !== "tech.cam_dolly_push" && activeCard?.id !== "tech.stripe_wipe" && activeCard?.id !== "tech.number_count_up" && activeCard?.id !== "tech.light_duotone_cross" && activeCard?.id !== "tech.panel_expand" && activeCard?.id !== "tech.overshoot_pop_in" && activeCard?.id !== "tech.line_draw" && activeCard?.id !== "tech.snap_slide" && activeCard?.id !== "tech.iris_wipe" && activeCard?.id !== "tech.zoom_match_cut" && activeCard?.id !== "tech.line_boil" && activeCard?.id !== "tech.glitch_hit" && activeCard?.id !== "tech.char_stagger" && activeCard?.id !== "tech.beat_pulse" && !(activeCard && BATCH_BY_TECH.has(activeCard.id)) && (playbackMode === "auto" || hoveredCardId === card.id);
          const added = isInTray(card.id);
          const inCompare = compareIds.includes(card.id);
          const verifiedSample =
            card.pilotCandidates.find(
              (p) => p.occurrence?.review.verdict === "present" && Boolean(p.occurrence.review.span)
            ) ?? card.pilotCandidates.find((p) => p.occurrence?.review.verdict === "present");
          const topDailyCandidate = card.dailyQueueCandidates[0];
          const realVideoId = verifiedSample?.video_id ?? topDailyCandidate?.video_id;
          const verifiedCount = card.pilotCandidates.filter(
            (p) => p.occurrence?.review.verdict === "present" && Boolean(p.occurrence.review.span)
          ).length;

          return (
            <div
              key={card.id}
              onMouseEnter={() => setHoveredCardId(card.id)}
              onMouseLeave={() => setHoveredCardId((cur) => (cur === card.id ? null : cur))}
              onClick={() => setActiveCard(card)}
              className="group rounded-xl border border-white/10 hover:border-cinematic-red/50 bg-[oklch(0.13_0.007_285)] hover:bg-[oklch(0.15_0.009_285)] overflow-hidden transition-all cursor-pointer flex flex-col shadow-md hover:shadow-xl hover:shadow-cinematic-red/10"
            >
              {/* Preview stage (Abstract 2D / 3D / Light OR Real Verified Video Clip) */}
              <div className="relative p-2 pb-0">
                <div className="relative rounded-lg overflow-hidden border border-white/10">
                  {cardVisualMode === "real" && (verifiedSample || topDailyCandidate) ? (
                    <RealSampleCardPreview
                      sample={verifiedSample}
                      dailyFallback={topDailyCandidate}
                      matchedVideo={realVideoId ? videosById?.get(realVideoId) : undefined}
                      forceActive={hoveredCardId === card.id}
                    />
                  ) : (card.id==="tech.cam_rack_focus_dof" || card.id==="tech.live_smash_cut_contrast" || card.id==="tech.layer_parallax" || card.id==="tech.light_noir_hard_shadow" || card.id==="tech.light_neon_cyber_bloom" || card.id==="tech.text_mask_slide" || card.id==="tech.stepped_motion" || card.id==="tech.card_cascade" || card.id==="tech.cam_dolly_push" || card.id==="tech.stripe_wipe" || card.id==="tech.number_count_up" || card.id==="tech.light_duotone_cross" || card.id==="tech.panel_expand" || card.id==="tech.overshoot_pop_in" || card.id==="tech.line_draw" || card.id==="tech.snap_slide" || card.id==="tech.iris_wipe" || card.id==="tech.zoom_match_cut" || card.id==="tech.line_boil" || card.id==="tech.glitch_hit" || card.id==="tech.char_stagger" || card.id==="tech.beat_pulse" || BATCH_BY_TECH.has(card.id)) ? <ImpactPreview id={card.id} playing={playing} /> : card.domain !== "2d_motion" && card.domain !== "micro_fx" ? (
                    <ExtendedDomainCanvas
                      techniqueId={card.id}
                      domain={card.domain}
                      playing={playing}
                      labParams={card.labDefaults}
                      showFrameHud={hoveredCardId === card.id}
                    />
                  ) : (card.id==="tech.impact_punch" || card.id==="tech.shake_hit") ? (
                    <ImpactPreview id={card.id} playing={playing} />
                  ) : (
                    <MotionPreviewCanvas
                      techniqueId={card.id}
                      playing={playing}
                      showFrameHud={hoveredCardId === card.id}
                    />
                  )}

                  {/* Top-left badges */}
                  <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-white/85">
                      {String(card.no).padStart(2, "0")}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-bold font-mono ${
                        DOMAIN_BADGE_CLASS[card.domain]
                      }`}
                    >
                      {card.domain === "2d_motion"
                        ? "2D"
                        : card.domain === "3d_camera"
                        ? "3D"
                        : card.domain === "light_look"
                        ? card.id.startsWith("tech.color_")
                          ? "COLOR"
                          : "LIGHT"
                        : card.domain === "live_edit"
                        ? "LIVE"
                        : card.domain === "sound_mix"
                        ? "AUDIO"
                        : "FX"}
                    </span>
                    {verifiedCount > 0 ? (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/90 text-black text-[9px] font-bold">
                        ✅ 実例 {verifiedCount}
                      </span>
                    ) : card.dailyQueueCandidates.length > 0 ? (
                      <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/20 text-white/80 text-[9px] font-mono">
                        候補 {card.dailyQueueCandidates.length}
                      </span>
                    ) : null}
                  </div>

                  {/* Top-right AE template / ProCraft badge */}
                  <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                    {card.presets.some((p) => p.status === "Verified" && canExportCustomAeJsx(p)) && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-400/90 text-black text-[9px] font-extrabold shadow">
                        AEテンプレ
                      </span>
                    )}
                    {card.procraft.functions.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/85 text-black text-[9px] font-bold">
                        ProCraft {card.procraft.fit === "core" ? "◎" : "○"}
                      </span>
                    )}
                  </div>

                  {/* Bottom-right speed curve mini graph */}
                  <div className="absolute bottom-1.5 right-1.5 pointer-events-none opacity-90">
                    <SpeedCurveMini curve={card.speedCurve} />
                  </div>
                </div>
              </div>

              {/* Card body */}
              <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-muted-foreground truncate">{card.group}</span>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {card.tray_roles.slice(0, 2).map((r) => (
                        <span
                          key={r}
                          className="px-1.5 py-0.2 rounded bg-white/5 text-[9px] font-mono text-white/70"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-0.5 group-hover:text-red-200 transition-colors">
                    {card.name_ja}
                  </h3>
                  <p className="text-[11px] text-white/75 line-clamp-2 leading-snug mt-1">
                    {card.effect.summary}
                  </p>
                  <p className="text-[10px] font-mono text-muted-foreground/65 truncate mt-1">
                    {card.shortId} · {card.software.join(" / ")}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/5">
                  <div className="flex flex-wrap gap-1 min-w-0">
                    {card.feel_tags.map((f) => (
                      <span
                        key={f}
                        className="px-1.5 py-0.5 rounded bg-cinematic-red/15 text-red-200 text-[10px] font-semibold"
                      >
                        {FEEL_VOCABULARY[f] ?? f}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleCompare(card.id);
                      }}
                      title="2技法を横並び比較"
                      className={`px-1.5 py-1 rounded-md text-[10px] font-bold transition-colors ${
                        inCompare
                          ? "bg-sky-500 text-black"
                          : "bg-white/5 hover:bg-white/15 text-white/70 hover:text-white"
                      }`}
                    >
                      比較
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddToTray(card);
                      }}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold flex items-center gap-1 transition-colors ${
                        added
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                          : "bg-white/10 hover:bg-cinematic-red text-white"
                      }`}
                    >
                      {added ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                      トレイ
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty state */}
      {filteredCards.length === 0 && !lessonHits.length && !applied.length && (
        <div className="rounded-2xl border border-dashed border-white/15 p-12 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-muted-foreground mx-auto" />
          <p className="text-sm text-white font-semibold">条件に一致する技法がありません</p>
          <button
            type="button"
            onClick={() => {
              setSelectedDomain("ALL");
              setSelectedGroup("ALL");
              setSelectedFeel("ALL");
              setQuery("");
              setOnlyTemplateReady(false);
              setOnlyFirstTen(false);
              setOnlyProCraft(false);
              setOnlyWithPilot(false);
            }}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white"
          >
            フィルタをリセット
          </button>
        </div>
      )}

      {!query.trim() && <div className="mt-8"><Shelf label={id=>MOTION_CARDS_BY_ID.get(id)?.name_ja??id} q={query} videosById={videosById} onOpenVideoModal={onOpenVideoModal} visualMode={cardVisualMode} open={id=>{const item=MOTION_CARDS_BY_ID.get(id);if(item)setActiveCard(item)}}/></div>}
      <MotionAntiPatterns query={query} openTech={id=>{const item=MOTION_CARDS_BY_ID.get(id);if(item)setActiveCard(item)}} techName={id=>MOTION_CARDS_BY_ID.get(id)?.name_ja??id} />

      {/* Detail modal */}
      <MotionDetailModal switchImpact={id=>{
          const item = MOTION_CARDS_BY_ID.get(id);
          if (!item) return;
          const url = new URL(window.location.href);
          if (url.searchParams.get("tech") !== id) {
            url.searchParams.set("tech", id);
            window.history.replaceState(window.history.state, "", url.href);
          }
          setActiveCard(item);
        }}
        key={activeCard && ["tech.impact_punch","tech.shake_hit"].includes(activeCard.id) ? "impact" : activeCard && ["tech.live_whip_incamera_transition","tech.live_gimbal_orbit_follow","tech.live_action_match_cut","tech.tracking_spread","tech.text_echo","tech.cam_rack_focus_dof","tech.live_smash_cut_contrast","tech.layer_parallax","tech.light_noir_hard_shadow","tech.light_neon_cyber_bloom","tech.text_mask_slide","tech.stepped_motion","tech.card_cascade","tech.cam_dolly_push","tech.stripe_wipe","tech.number_count_up","tech.light_duotone_cross","tech.panel_expand","tech.overshoot_pop_in","tech.line_draw","tech.snap_slide","tech.iris_wipe","tech.zoom_match_cut","tech.line_boil","tech.glitch_hit","tech.char_stagger","tech.beat_pulse",...BATCH_STUDIES.map(b=>b.tech)].includes(activeCard.id) ? activeCard.id : "default"}
        card={activeCard}
        onClose={() => setActiveCard(null)}
        onAddToTray={(card, role) => handleAddToTray(card, role)}
        isInTray={isInTray}
        videosById={videosById}
        onOpenVideoModal={onOpenVideoModal}
      />

      {/* Sticky Recipe Tray + Playground */}
      <MotionRecipeTray
        entries={trayEntries}
        targetName={targetName}
        onTargetNameChange={setTargetName}
        onRemove={(id) => setTrayEntries((prev) => prev.filter((e) => e.id !== id))}
        onChangeRole={(id, role) =>
          setTrayEntries((prev) => prev.map((e) => (e.id === id ? { ...e, role } : e)))
        }
        onClear={() => setTrayEntries([])}
        onLoadPreset={handleLoadPreset}
      />
    </div>
  );
}
