import catalogRaw from "@shared/motionDictionary/catalog.json";
import cardsRaw from "@shared/motionDictionary/cards.json";
import visualChecksRaw from "@shared/motionDictionary/visual-checks.json";
import extendedRaw from "@shared/motionDictionary/extended_domains.json";
import pilotRaw from "@shared/motionDictionary/pilot_15_candidates.json";
import batchV2Raw from "@shared/motionDictionary/batch_v2_candidates.json";
import occurrencesRaw from "@shared/motionDictionary/occurrences.json";
import presetsRaw from "@shared/motionDictionary/presets.json";
import dailyQueueRaw from "@shared/motionDictionary/daily_candidate_queue.json";
import proposalsRaw from "@shared/motionDictionary/new_technique_proposals.json";
import techniqueEffectsRaw from "@shared/motionDictionary/technique_effects.json";
import motionAntiPatternsRaw from "../components/motion/motion_anti_patterns.json";

export type MotionDomainId =
  | "2d_motion"
  | "3d_camera"
  | "light_look"
  | "live_edit"
  | "sound_mix"
  | "micro_fx";
export type TrayRole = "IN" | "HOLD" | "OUT" | "補助" | "質感";

export interface MotionDomainMeta {
  id: MotionDomainId;
  name_ja: string;
  badge: string;
  description: string;
}

export interface PrimitiveDef {
  id: string;
  rev: number;
  name_ja: string;
  kind: string;
  operation: string;
}

export interface TechniqueRecognition {
  include: string[];
  exclude: string[];
  terms: string[];
}

export interface VisualCheckDef {
  technique_id: string;
  definition_rev: number;
  look_for: string;
  caution: string;
  extra_evidence: string | null;
}

export interface OccurrenceReview {
  review_id: string;
  verdict: "present" | "absent" | "unclear";
  span: {
    start_frame: number;
    end_frame_exclusive: number;
    timebase_ref: string;
  } | null;
  prominence: "primary" | "secondary" | "unknown";
  motion: string | null;
  evidence: string;
}

export interface OccurrenceRecord {
  occurrence_id: string;
  video_id: string;
  technique_id: string;
  definition_rev: number;
  mode: "event" | "sample";
  decision: "candidate" | "accepted" | "rejected";
  decided_by: string;
  locked: boolean;
  review: OccurrenceReview;
}

export interface PilotCandidateItem {
  review_id: string;
  occurrence_id: string;
  technique_id: string;
  technique_name_ja: string;
  mode: "event" | "sample";
  stage1_score: number;
  stage1_matched: string[];
  video_id: string;
  video_title: string;
  technique_rating: string;
  cut_index: number;
  cut_title: string;
  category: string;
  recipe_span_sec: [number, number];
  clip_window_sec: [number, number];
  source_fps: number;
  source_frame_range: [number, number];
  window_truncated_from_long_cut: boolean;
  clip_rel_path: string;
  boundary_rel_path: string;
  timebase_rel_path: string;
  beats_rel_path: string | null;
  review_status: string;
  source_batch?: "pilot_15" | "batch_v2";
  media_base_url?: string;
  occurrence?: OccurrenceRecord | null;
}

export interface DailyQueueCandidate {
  score: number;
  video_id: string;
  video_title: string;
  technique_rating: string;
  cut_index: number;
  cut_title: string;
  start_sec: number | null;
  end_sec: number | null;
  matched: string[];
}

export interface NewTechniqueProposal {
  proposed_id: string;
  domain: MotionDomainId;
  name_ja: string;
  distinct_high_rated_videos: number;
  total_cut_hits: number;
  status: string;
  sample_cuts: Array<{
    video_id: string;
    video_title: string;
    rating: string;
    cut_index: number;
    cut_title: string;
    matched_patterns: string[];
  }>;
}

export interface MotionPresetLandmark {
  frame: number;
  scale_pct?: number;
  note?: string;
}

export interface MotionPresetImplementation {
  target:
    | "after_effects_jsx"
    | "blender_py"
    | "resolve_nodes"
    | "davinci_resolve_py"
    | "premiere_xmeml"
    | "local_wav_dsp";
  status: "Extracted" | "Curated" | "Reproduced" | "Verified";
  verified_at?: string;
  script_path?: string;
  reproduced_mp4?: string;
  requires_plugins?: string[];
}

export interface MotionPresetItem {
  preset_id: string;
  preset_rev: number;
  technique_id: string;
  name_ja: string;
  source_occurrence_id: string;
  source_review_id: string;
  status: "Extracted" | "Curated" | "Reproduced" | "Verified";
  verified_at?: string;
  verification_summary?: string;
  reproduced_mp4?: string;
  reference_fps: number;
  reference_duration_ms: number;
  render_fps: number;
  duration_frames: number;
  ae_comp_name: string;
  implementations?: MotionPresetImplementation[];
  timing_landmarks: MotionPresetLandmark[] | Record<string, unknown>;
  feel_tags: string[];
  notes: string;
}

export interface MotionLabParams {
  intensity: number; // 50..180 (%)
  kelvin: number;    // 2500..9500 (K, Light domain)
  roughness: number; // 5..90 (%, Light domain)
  fovDeg: number;    // 25..75 (deg, 3D domain)
}

export interface TechniqueEffectInfo {
  summary: string;
  best_for: string[];
  avoid_when: string;
}

export interface MotionCardItem {
  no: number;
  id: string;
  shortId: string;
  domain: MotionDomainId;
  definition_rev: number;
  name_ja: string;
  aliases: string[];
  group: string;
  first_ten: boolean;
  software: string[];
  use_cases: string[];
  targets: string[];
  tray_roles: TrayRole[];
  feel_tags: string[];
  effect: TechniqueEffectInfo;
  primitives: PrimitiveDef[];
  speedCurve: [number, number, number, number];
  labDefaults: MotionLabParams;
  procraft: {
    fit: "core" | "partial" | "unmapped";
    functions: string[];
  };
  preview: {
    renderer: "SVG" | "Canvas" | "3D" | "Light" | "Live" | "Audio";
    scene: string;
  };
  recognition: TechniqueRecognition;
  visualCheck: VisualCheckDef | null;
  pilotCandidates: PilotCandidateItem[];
  dailyQueueCandidates: DailyQueueCandidate[];
  presets: MotionPresetItem[];
  presetStatus: "Extracted" | "Curated" | "Reproduced" | "Verified";
}

export interface TrayEntry {
  id: string;
  techniqueId: string;
  role: TrayRole;
  target: string;
  note?: string;
}

export const MOTION_DOMAINS: MotionDomainMeta[] = (
  extendedRaw as unknown as { domains: MotionDomainMeta[] }
).domains;

export const FEEL_VOCABULARY: Record<string, string> = catalogRaw.feel_vocabulary;

export const MOTION_GROUPS = [
  "図形・UI",
  "文字・数値",
  "場面転換",
  "強調・奥行き",
  "揺れ・光・質感",
  "3D カメラワーク",
  "3D 空間転換",
  "3D 空間演出",
  "ライティング基本",
  "ライティング演出",
  "大気・光柱",
  "自然光・時間帯",
  "人工光・発光",
  "材質・光学",
  "レンズ光学",
  "フィルム・グレーディング",
  "影と遮蔽",
] as const;

export const TRAY_ROLES: TrayRole[] = ["IN", "HOLD", "OUT", "補助", "質感"];

const MICRO_FX_IDS = new Set([
  "tech.shake_hit",
  "tech.light_sweep",
  "tech.glitch_hit",
  "tech.line_boil",
  "tech.stepped_motion",
]);

const DEFAULT_2D_SPEED_CURVES: Record<string, [number, number, number, number]> = {
  "tech.overshoot_pop_in": [0.18, 1.35, 0.35, 1.0],
  "tech.snap_slide": [0.08, 1.0, 0.16, 1.0],
  "tech.panel_expand": [0.16, 1.0, 0.3, 1.0],
  "tech.card_cascade": [0.2, 1.15, 0.32, 1.0],
  "tech.line_draw": [0.45, 0.0, 0.25, 1.0],
  "tech.text_mask_slide": [0.12, 1.0, 0.22, 1.0],
  "tech.char_stagger": [0.18, 1.18, 0.3, 1.0],
  "tech.tracking_spread": [0.22, 1.0, 0.36, 1.0],
  "tech.number_count_up": [0.16, 1.0, 0.24, 1.0],
  "tech.text_echo": [0.14, 1.0, 0.25, 1.0],
  "tech.stripe_wipe": [0.65, 0.0, 0.18, 1.0],
  "tech.whip_pan": [0.76, 0.0, 0.14, 1.0],
  "tech.wedge_wipe": [0.15, 1.0, 0.22, 1.0],
  "tech.iris_wipe": [0.62, 0.0, 0.24, 1.0],
  "tech.zoom_match_cut": [0.72, 0.0, 0.16, 1.0],
  "tech.beat_pulse": [0.05, 1.25, 0.2, 1.0],
  "tech.impact_punch": [0.04, 1.3, 0.18, 1.0],
  "tech.radial_burst": [0.12, 1.0, 0.28, 1.0],
  "tech.vortex_ring": [0.16, 1.0, 0.3, 1.0],
  "tech.layer_parallax": [0.0, 0.0, 1.0, 1.0],
  "tech.shake_hit": [0.04, 1.3, 0.25, 0.9],
  "tech.light_sweep": [0.4, 0.0, 0.2, 1.0],
  "tech.glitch_hit": [0.0, 1.0, 0.05, 1.0],
  "tech.line_boil": [0.5, 0.0, 0.5, 1.0],
  "tech.stepped_motion": [0.0, 0.0, 1.0, 1.0],
};

const primitivesById = new Map<string, PrimitiveDef>(
  (catalogRaw.primitives as PrimitiveDef[]).map((p) => [p.id, p])
);

const checksById = new Map<string, VisualCheckDef>(
  (visualChecksRaw as VisualCheckDef[]).map((v) => [v.technique_id, v])
);

const techById = new Map<string, (typeof catalogRaw.techniques)[number]>(
  catalogRaw.techniques.map((t) => [t.id, t])
);

const occurrencesByReviewId = new Map<string, OccurrenceRecord>(
  (((occurrencesRaw as unknown as { occurrences?: OccurrenceRecord[] }).occurrences ?? [])).map(
    (occ) => [occ.review.review_id, occ]
  )
);

const pilotByTechId = new Map<string, PilotCandidateItem[]>();
const pilotItems = ((pilotRaw as unknown as { items?: PilotCandidateItem[] }).items ?? []);
const batchV2Items = ((batchV2Raw as unknown as { items?: PilotCandidateItem[] }).items ?? []);

const allBatchedCandidates: Array<{
  item: PilotCandidateItem;
  source_batch: "pilot_15" | "batch_v2";
  media_base_url: string;
}> = [
  ...pilotItems.map((item) => ({
    item,
    source_batch: "pilot_15" as const,
    media_base_url: "/api/local-motion-pilot",
  })),
  ...batchV2Items.map((item) => ({
    item,
    source_batch: "batch_v2" as const,
    media_base_url: "/api/local-motion-batch-v2",
  })),
];

for (const { item, source_batch, media_base_url } of allBatchedCandidates) {
  const enriched: PilotCandidateItem = {
    ...item,
    source_batch,
    media_base_url,
    occurrence: occurrencesByReviewId.get(item.review_id) ?? null,
  };
  const list = pilotByTechId.get(item.technique_id) ?? [];
  list.push(enriched);
  pilotByTechId.set(item.technique_id, list);
}

const dailyQueueMap =
  ((dailyQueueRaw as unknown as { queue_by_technique?: Record<string, DailyQueueCandidate[]> })
    .queue_by_technique ?? {});

export const DAILY_SYNC_META = {
  generatedAt: (dailyQueueRaw as unknown as { generated_at?: string }).generated_at ?? "",
  scannedCuts: (dailyQueueRaw as unknown as { scanned_cuts_with_video?: number }).scanned_cuts_with_video ?? 0,
  totalQueued: (dailyQueueRaw as unknown as { total_queued_candidates?: number }).total_queued_candidates ?? 0,
};

export const NEW_TECHNIQUE_PROPOSALS: NewTechniqueProposal[] =
  ((proposalsRaw as unknown as { proposals?: NewTechniqueProposal[] }).proposals ?? []);

const techniqueEffectsMap: Record<string, { effect: string; best_for: string[]; avoid_when: string }> =
  ((techniqueEffectsRaw as unknown as {
    effects?: Record<string, { effect: string; best_for: string[]; avoid_when: string }>;
  }).effects ?? {});

function resolveTechniqueEffect(id: string, fallbackLookFor?: string): TechniqueEffectInfo {
  const entry = techniqueEffectsMap[id];
  if (entry) {
    return {
      summary: entry.effect,
      best_for: entry.best_for ?? [],
      avoid_when: entry.avoid_when ?? "",
    };
  }
  return {
    summary: fallbackLookFor || "",
    best_for: [],
    avoid_when: "",
  };
}

const presetsByTechId = new Map<string, MotionPresetItem[]>();
const rawPresetItems = ((presetsRaw as unknown as { presets?: MotionPresetItem[] }).presets ?? []);
for (const p of rawPresetItems) {
  const list = presetsByTechId.get(p.technique_id) ?? [];
  list.push(p);
  presetsByTechId.set(p.technique_id, list);
}

const STATUS_RANK: Record<MotionCardItem["presetStatus"], number> = {
  Extracted: 0,
  Curated: 1,
  Reproduced: 2,
  Verified: 3,
};

const CORE_25_CARDS: MotionCardItem[] = (cardsRaw.cards as Array<{
  no: number;
  technique_id: string;
  group: string;
  first_ten: boolean;
  primitives: string[];
  procraft: { fit: "core" | "partial" | "unmapped"; functions: string[] };
  preview: { renderer: "SVG" | "Canvas"; scene: string };
}>).map((card) => {
  const tech = techById.get(card.technique_id);
  const resolvedPrimitives = card.primitives
    .map((pid) => primitivesById.get(pid))
    .filter((p): p is PrimitiveDef => Boolean(p));
  const domain: MotionDomainId = MICRO_FX_IDS.has(card.technique_id) ? "micro_fx" : "2d_motion";

  return {
    no: card.no,
    id: card.technique_id,
    shortId: card.technique_id.replace(/^tech\./, ""),
    domain,
    definition_rev: tech?.definition_rev ?? 1,
    name_ja: tech?.name_ja ?? card.technique_id,
    aliases: tech?.aliases ?? [],
    group: card.group,
    first_ten: card.first_ten,
    software: ["After Effects"],
    use_cases: tech?.use_cases ?? [],
    targets: tech?.targets ?? [],
    tray_roles: (tech?.tray_roles ?? ["IN"]) as TrayRole[],
    feel_tags: tech?.feel_tags ?? [],
    effect: resolveTechniqueEffect(card.technique_id, checksById.get(card.technique_id)?.look_for),
    primitives: resolvedPrimitives,
    speedCurve: DEFAULT_2D_SPEED_CURVES[card.technique_id] ?? [0.2, 0.9, 0.2, 1.0],
    labDefaults: { intensity: 100, kelvin: 5600, roughness: 30, fovDeg: 40 },
    procraft: card.procraft,
    preview: card.preview,
    recognition: tech?.recognition ?? { include: [], exclude: [], terms: [] },
    visualCheck: checksById.get(card.technique_id) ?? null,
    pilotCandidates: pilotByTechId.get(card.technique_id) ?? [],
    dailyQueueCandidates: dailyQueueMap[card.technique_id] ?? [],
    presets: presetsByTechId.get(card.technique_id) ?? [],
    presetStatus: (() => {
      const ps = presetsByTechId.get(card.technique_id) ?? [];
      if (ps.length > 0) {
        return ps.reduce<MotionCardItem["presetStatus"]>(
          (best, cur) => (STATUS_RANK[cur.status] > STATUS_RANK[best] ? cur.status : best),
          "Extracted"
        );
      }
      return card.procraft.fit === "core" ? "Curated" : "Extracted";
    })(),
  };
});

const EXTENDED_24_CARDS: MotionCardItem[] = (
  (extendedRaw as unknown as {
    techniques: Array<{
      no: number;
      id: string;
      domain: MotionDomainId;
      group: string;
      name_ja: string;
      aliases: string[];
      feel_tags: string[];
      tray_roles: TrayRole[];
      first_ten: boolean;
      software: string[];
      primitives: string[];
      speed_curve: [number, number, number, number];
      lab_defaults: { intensity?: number; kelvin?: number; roughness?: number; fov_deg?: number };
      look_for: string;
      caution: string;
      terms: string[];
    }>;
  }).techniques ?? []
).map((t) => ({
  no: t.no,
  id: t.id,
  shortId: t.id.replace(/^tech\./, ""),
  domain: t.domain,
  definition_rev: 1,
  name_ja: t.name_ja,
  aliases: t.aliases,
  group: t.group,
  first_ten: t.first_ten,
  software: t.software,
  use_cases: [t.domain],
  targets: [t.domain === "3d_camera" ? "camera_3d" : "lighting_scene"],
  tray_roles: t.tray_roles,
  feel_tags: t.feel_tags,
  primitives: t.primitives.map((pid) => ({
    id: pid,
    rev: 1,
    name_ja: pid.replace(/^prim\./, "").replace(/_/g, " "),
    kind: t.domain,
    operation: pid,
  })),
  speedCurve: t.speed_curve,
  labDefaults: {
    intensity: t.lab_defaults.intensity ?? 100,
    kelvin: t.lab_defaults.kelvin ?? 5600,
    roughness: t.lab_defaults.roughness ?? 30,
    fovDeg: t.lab_defaults.fov_deg ?? 40,
  },
  procraft: { fit: "unmapped", functions: [] },
  preview: {
    renderer:
      t.domain === "3d_camera"
        ? "3D"
        : t.domain === "live_edit"
        ? "Live"
        : t.domain === "sound_mix"
        ? "Audio"
        : "Light",
    scene: t.look_for,
  },
  recognition: {
    include: [t.look_for],
    exclude: [t.caution],
    terms: t.terms,
  },
  visualCheck: {
    technique_id: t.id,
    definition_rev: 1,
    look_for: t.look_for,
    caution: t.caution,
    extra_evidence: null,
  },
  effect: resolveTechniqueEffect(t.id, t.look_for),
  pilotCandidates: pilotByTechId.get(t.id) ?? [],
  dailyQueueCandidates: dailyQueueMap[t.id] ?? [],
  presets: presetsByTechId.get(t.id) ?? [],
  presetStatus: (presetsByTechId.get(t.id) ?? []).some((p) => p.status === "Verified")
    ? "Verified"
    : (presetsByTechId.get(t.id) ?? []).some((p) => p.status === "Reproduced")
    ? "Reproduced"
    : (presetsByTechId.get(t.id) ?? []).some((p) => p.status === "Curated")
    ? "Curated"
    : "Extracted",
}));

export const MOTION_CARDS: MotionCardItem[] = [...CORE_25_CARDS, ...EXTENDED_24_CARDS];

export const MOTION_CARDS_BY_ID = new Map<string, MotionCardItem>(
  MOTION_CARDS.map((c) => [c.id, c])
);

const PUBLIC_BUNDLED_PRESET_MP4S = new Set([
  "Preset_01_PopIn_Standard_v2.mp4",
  "Preset_02_PopIn_Extreme_v2.mp4",
  "Preset_03_StripeWipe_RotatingShutter_v4.mp4",
  "Preset_3D_DollyPush_v1.mp4",
  "Preset_04_CharStagger_AccelDecel_v1.mp4",
  "Preset_05_TextMaskSlide_FixedMatte_v1.mp4",
  "Preset_06_TrackingSpread_Center_v1.mp4",
  "Preset_07_SnapSlide_v1.mp4",
  "Preset_08_ImpactPunch_v1.mp4",
  "Preset_09_LineDraw_Trim_v1.mp4",
  "Preset_10_BeatPulse_120BPM_v1.mp4",
  "Preset_10_BeatPulse_120BPM_AudioSync_v2.mp4",
  "Preset_11_PanelExpand_v1.mp4",
  "Preset_12_CardCascade_v1.mp4",
  "Preset_13_WhipPan_v1.mp4",
  "Preset_14_RadialBurst_v1.mp4",
  "Preset_Color_TealOrange_Resolve_8Node_v4.mp4",
  "Preset_Live_SpeedRamp_Premiere_BeforeEdit_v4.mp4",
  "case_e_benchmark_15s_v2.mp4",
]);

export function resolveLocalPresetVideoUrl(reproducedMp4?: string): string | null {
  if (!reproducedMp4) return null;
  const norm = reproducedMp4.replace(/\\/g, "/");
  const fname = norm.split("/").pop() || "";
  if (PUBLIC_BUNDLED_PRESET_MP4S.has(fname)) {
    return `/motion-presets/${fname}`;
  }
  const m2 = norm.match(/motion_presets_verify_v2\/(.+)$/i);
  if (m2) return `/api/local-motion-presets-v2/${m2[1]}`;
  const m3 = norm.match(/motion_presets_verify_v3\/(.+)$/i);
  if (m3) return `/api/local-motion-presets-v3/${m3[1]}`;
  const m4 = norm.match(/motion_presets_verify_v4\/(.+)$/i);
  if (m4) return `/api/local-motion-presets-v4/${m4[1]}`;
  return null;
}

export function buildVideoThumbnailFallback(videoId: string, dbThumb?: string | null): string | null {
  const clean = (dbThumb || "").trim();
  if (clean) return clean;
  const id = (videoId || "").trim();
  if (!id || /^\d{6,12}$/.test(id)) return null;
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
}

export function extractYouTubeId(videoId: string, dbVideoUrl?: string | null): string | null {
  const id = (videoId || "").trim();
  if (!id) return null;
  if (/^\d{6,12}$/.test(id) || /vimeo\.com/i.test(dbVideoUrl || "")) return null;
  if (dbVideoUrl) {
    const m = dbVideoUrl.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
  }
  return /^[A-Za-z0-9_-]{8,16}$/.test(id) ? id : null;
}

/** Build an official muted autoplay-loop embed URL for YouTube or Vimeo at a specific time span. */
export function buildAutoplayEmbedUrl(
  videoId: string,
  opts: {
    startSec?: number | null;
    endSec?: number | null;
    dbEmbedUrl?: string | null;
    dbVideoUrl?: string | null;
    backgroundMode?: boolean;
  } = {}
): string | null {
  const id = (videoId || "").trim();
  if (!id) return null;
  const start = Math.max(0, Math.floor(opts.startSec ?? 0));
  const rawEnd = typeof opts.endSec === "number" && opts.endSec > start ? Math.ceil(opts.endSec) : start + 5;
  const end = Math.max(start + 3, rawEnd);
  const bg = opts.backgroundMode ?? false;

  const isVimeo =
    /^\d{6,12}$/.test(id) ||
    /vimeo\.com/i.test(opts.dbEmbedUrl || "") ||
    /vimeo\.com/i.test(opts.dbVideoUrl || "");

  if (isVimeo) {
    // Preserve optional Vimeo privacy hash (?h=...) from dbEmbedUrl if present
    let base = `https://player.vimeo.com/video/${encodeURIComponent(id)}`;
    let hashParam = "";
    if (opts.dbEmbedUrl && /player\.vimeo\.com\/video\//i.test(opts.dbEmbedUrl)) {
      const [cleanBase, qs] = opts.dbEmbedUrl.split("#")[0].split("?");
      base = cleanBase;
      if (qs) {
        const sp = new URLSearchParams(qs);
        const h = sp.get("h");
        if (h) hashParam = `h=${encodeURIComponent(h)}&`;
      }
    }
    const modeParams = bg
      ? "autoplay=1&muted=1&loop=1&autopause=0&background=1&dnt=1"
      : "autoplay=1&muted=1&loop=1&autopause=0&title=0&byline=0&portrait=0&dnt=1";
    return `${base}?${hashParam}${modeParams}#t=${start}s`;
  }

  // Extract YouTube 11-char ID if dbVideoUrl or raw id is YouTube
  let ytId = id;
  if (opts.dbVideoUrl) {
    const m = opts.dbVideoUrl.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
    if (m) ytId = m[1];
  }
  if (!/^[A-Za-z0-9_-]{8,16}$/.test(ytId)) return null;
  const controls = bg ? "0" : "1";
  return `https://www.youtube.com/embed/${encodeURIComponent(ytId)}?autoplay=1&mute=1&controls=${controls}&loop=1&playlist=${encodeURIComponent(ytId)}&start=${start}&end=${end}&modestbranding=1&rel=0&playsinline=1`;
}

function parseHexRgb01(hex: string): [number, number, number] {
  const clean = (hex || "").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0");
  const r = Math.max(0, Math.min(255, parseInt(full.slice(0, 2), 16) || 0)) / 255;
  const g = Math.max(0, Math.min(255, parseInt(full.slice(2, 4), 16) || 0)) / 255;
  const b = Math.max(0, Math.min(255, parseInt(full.slice(4, 6), 16) || 0)) / 255;
  return [r, g, b];
}

function rgbTupleToAe(rgb: [number, number, number]): string {
  return `[${rgb[0].toFixed(3)}, ${rgb[1].toFixed(3)}, ${rgb[2].toFixed(3)}]`;
}

function relativeLuminance(rgb: [number, number, number]): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function escapeEs3String(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r\n/g, "\\r")
    .replace(/\n/g, "\\r")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t");
}

export interface CustomAeJsxCapabilities {
  text: boolean;
  multiline: boolean;
  logo: boolean;
  accent_color: boolean;
  background_color: boolean;
  ae_render_verified: boolean;
  note_ja?: string;
}

export const CUSTOM_JSX_CAPABILITIES: Record<string, CustomAeJsxCapabilities> = {
  "preset.overshoot_pop_in.standard_127": {
    text: true,
    multiline: true,
    logo: true,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
  },
  "preset.overshoot_pop_in.extreme_168": {
    text: true,
    multiline: true,
    logo: true,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
  },
  "preset.stripe_wipe.rotating_shutter": {
    text: true,
    multiline: true,
    logo: true,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
  },
  "preset.cam_dolly_push.ae3d_35mm": {
    text: true,
    multiline: true,
    logo: true,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
  },
  "preset.char_stagger.accel_decel_18f": {
    text: true,
    multiline: false,
    logo: false,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
    note_ja: "1行テキスト専用（改行は空白へ整形し1文字ずつ展開・ロゴ非対応）",
  },
  "preset.text_mask_slide.fixed_matte_7f": {
    text: true,
    multiline: true,
    logo: false,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
    note_ja: "テキスト専用（最大高96pxフィット・固定下端マットY=414・ロゴ非対応）",
  },
  "preset.tracking_spread.center_contract_54f": {
    text: true,
    multiline: true,
    logo: false,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
    note_ja: "テキスト専用（字形幅不変トラッキング収縮・ロゴ非対応）",
  },
  "preset.snap_slide.easeout_12f": {
    text: true,
    multiline: true,
    logo: true,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
  },
  "preset.impact_punch.scale_rot_10f": {
    text: true,
    multiline: true,
    logo: true,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
  },
  "preset.line_draw.trim_18f": {
    text: true,
    multiline: true,
    logo: false,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
    note_ja: "枠線＋ラベルテキスト専用（ロゴ非対応）",
  },
  "preset.beat_pulse.bpm120_4beat": {
    text: true,
    multiline: true,
    logo: true,
    accent_color: true,
    background_color: true,
    ae_render_verified: true,
    note_ja: "無音視覚パルス生成（120 BPM音声トラックはAE側で配置）",
  },
  "preset.panel_expand.ui_card_16f": {
    text: true,
    multiline: true,
    logo: false,
    accent_color: true,
    background_color: true,
    ae_render_verified: false,
    note_ja: "UIカード＋タイトルテキスト展開（ロゴ非対応）",
  },
  "preset.card_cascade.stagger4f_3cards": {
    text: true,
    multiline: true,
    logo: false,
    accent_color: true,
    background_color: true,
    ae_render_verified: false,
    note_ja: "3枚カード連鎖展開（改行で最大3枚のカード見出しを個別指定可・ロゴ非対応）",
  },
  "preset.whip_pan.horizontal_blur_10f": {
    text: true,
    multiline: true,
    logo: true,
    accent_color: true,
    background_color: true,
    ae_render_verified: false,
    note_ja: "Scene A→B 水平方向ブラー転換（ロゴまたはテキスト対応）",
  },
  "preset.radial_burst.trim8ray_14f": {
    text: true,
    multiline: true,
    logo: true,
    accent_color: true,
    background_color: true,
    ae_render_verified: false,
    note_ja: "8本放射バースト＋中央ロゴ/テキスト対応",
  },
};

export function getCustomAeJsxCapabilities(preset: MotionPresetItem): CustomAeJsxCapabilities | null {
  if (CUSTOM_JSX_CAPABILITIES[preset.preset_id]) {
    return CUSTOM_JSX_CAPABILITIES[preset.preset_id];
  }
  if (preset.status === "Verified") {
    return {
      text: true,
      multiline: true,
      logo: true,
      accent_color: true,
      background_color: true,
      ae_render_verified: true,
      note_ja: "CBR 16bpc実機検証済プリセット（テキスト/ロゴ・アクセント色・背景色の非破壊差し替え対応）",
    };
  }
  return null;
}

export function canExportCustomAeJsx(preset: MotionPresetItem): boolean {
  return Boolean(getCustomAeJsxCapabilities(preset));
}

/** Generate ready-to-run ES3 After Effects JSX template from a Verified Preset (returns null if unsupported; never silently falls back). */
export function generateCustomAeJsx(
  preset: MotionPresetItem,
  opts: { text: string; accentHex: string; bgHex: string; logoPath?: string }
): string | null {
  if (!canExportCustomAeJsx(preset)) {
    return null;
  }

  const rawText = opts.text && opts.text.length > 0 ? opts.text : "MOTION";
  const safeText = escapeEs3String(rawText);
  const accentTuple = parseHexRgb01(opts.accentHex || "#e53935");
  const accentLum = relativeLuminance(accentTuple);
  const accentRgb = rgbTupleToAe(accentTuple);
  // Alternating opaque stripe color for Rotating Shutter: darken normally, or lift slightly if pure black/very dark
  const accentAltTuple: [number, number, number] =
    accentLum < 0.14
      ? [
          Math.min(1, accentTuple[0] + 0.14),
          Math.min(1, accentTuple[1] + 0.15),
          Math.min(1, accentTuple[2] + 0.18),
        ]
      : [accentTuple[0] * 0.84, accentTuple[1] * 0.84, accentTuple[2] * 0.84];
  const accentAltRgb = rgbTupleToAe(accentAltTuple);
  const bgRgb = rgbTupleToAe(parseHexRgb01(opts.bgHex || "#0c0f17"));
  // 3D Dolly monolith card flips dark when user picks pure white / very bright text so brand color stays legible
  const dollyCardRgb = accentLum > 0.78 ? "[0.100, 0.120, 0.170]" : "[0.950, 0.960, 0.980]";

  const logoLine = opts.logoPath
    ? `  var LOGO_PATH = "${escapeEs3String(opts.logoPath.replace(/\\/g, "/"))}";`
    : `  var LOGO_PATH = ""; // Optional: set absolute PNG/SVG path to animate your logo instead of text`;

  const commonHelpers = `  function setPos(layer, xyz) {
    var t = layer.property("ADBE Transform Group");
    var p = t.property("ADBE Position");
    if (p.dimensionsSeparated) {
      t.property("ADBE Position_0").setValue(xyz[0]);
      t.property("ADBE Position_1").setValue(xyz[1]);
      if (layer.threeDLayer && xyz.length === 3) {
        t.property("ADBE Position_2").setValue(xyz[2]);
      }
    } else {
      p.setValue((!layer.threeDLayer && xyz.length === 3) ? [xyz[0], xyz[1]] : xyz);
    }
  }
  function getUnseparatedPos(layer) {
    var t = layer.property("ADBE Transform Group");
    var p = t.property("ADBE Position");
    if (p.dimensionsSeparated) {
      try { p.dimensionsSeparated = false; } catch (e) {}
    }
    return p;
  }
  function setPosKeys2D(layer, keys, fps, easePairs, linearAll) {
    var p = getUnseparatedPos(layer);
    var k;
    if (p.dimensionsSeparated) {
      var t = layer.property("ADBE Transform Group");
      var px = t.property("ADBE Position_0");
      var py = t.property("ADBE Position_1");
      for (k = 0; k < keys.length; k++) {
        px.setValueAtTime(keys[k][0] / fps, keys[k][1]);
        py.setValueAtTime(keys[k][0] / fps, keys[k][2]);
      }
      if (linearAll) {
        for (k = 1; k <= keys.length; k++) {
          px.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
          py.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
        }
      } else if (easePairs) {
        for (k = 0; k < easePairs.length; k++) {
          var e = new KeyframeEase(0, easePairs[k][1]);
          px.setTemporalEaseAtKey(easePairs[k][0], [e], [e]);
          py.setTemporalEaseAtKey(easePairs[k][0], [e], [e]);
        }
      }
    } else {
      for (k = 0; k < keys.length; k++) {
        p.setValueAtTime(keys[k][0] / fps, [keys[k][1], keys[k][2]]);
      }
      if (linearAll) {
        for (k = 1; k <= keys.length; k++) {
          p.setSpatialTangentsAtKey(k, [0, 0, 0], [0, 0, 0]);
          p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
        }
      } else if (easePairs) {
        for (k = 0; k < easePairs.length; k++) {
          var ep = new KeyframeEase(0, easePairs[k][1]);
          p.setTemporalEaseAtKey(easePairs[k][0], [ep], [ep]);
        }
      }
    }
  }
  function centerAndFit(layer, maxW, maxH, sampleTime) {
    var w = 0, h = 0;
    try {
      var rect = layer.sourceRectAtTime(sampleTime, false);
      if (rect && rect.width > 0 && rect.height > 0) {
        w = rect.width;
        h = rect.height;
        layer.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([rect.left + w / 2, rect.top + h / 2]);
      }
    } catch (e) {}
    if ((w <= 0 || h <= 0) && layer.width > 0 && layer.height > 0) {
      w = layer.width;
      h = layer.height;
      layer.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([w / 2, h / 2]);
    }
    if (w <= 0 || h <= 0) return 100;
    var ratio = Math.min(maxW / w, maxH / h);
    if (ratio < 1.0) return ratio * 100;
    return 100;
  }
  function tryImportLogo(proj, comp, logoPath) {
    if (!logoPath) return null;
    var f = new File(logoPath);
    if (!f.exists) return null;
    try {
      var io = new ImportOptions(f);
      if (io.canImportAs(ImportAsType.FOOTAGE)) {
        io.importAs = ImportAsType.FOOTAGE;
      }
      var item = proj.importFile(io);
      return comp.layers.add(item);
    } catch (e) {
      return null;
    }
  }`;

  if (preset.preset_id === "preset.cam_dolly_push.ae3d_35mm") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 60f, Base Render: Verified)
// Template Status: Custom text/logo/color variant (unrendered template; base 1280x720 geometry preserved)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 2.0; // 60 frames
${logoLine}
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);

  // 2D dark backdrop
  comp.layers.addSolid(${bgRgb}, "BG_Space", 1280, 720, 1.0, dur);

  // 3D Far backdrop frame (Z = +700)
  var farWall = comp.layers.addShape();
  farWall.name = "Depth_Far_Frame";
  farWall.threeDLayer = true;
  var fg = farWall.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  fg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([1400, 780]);
  var fstr = fg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
  fstr.property("ADBE Vector Stroke Color").setValue([0.22, 0.74, 0.97]);
  fstr.property("ADBE Vector Stroke Width").setValue(8);
  fstr.property("ADBE Vector Stroke Opacity").setValue(45);
  setPos(farWall, [640, 360, 700]);

  // 3D Mid Hero Monolith (Z = 0)
  var hero = comp.layers.addShape();
  hero.name = "Depth_Mid_Hero";
  hero.threeDLayer = true;
  var hg = hero.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  hg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([260, 180]);
  hg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(${dollyCardRgb});
  setPos(hero, [640, 360, 0]);

  var heroSubject = tryImportLogo(proj, comp, LOGO_PATH);
  if (heroSubject) {
    heroSubject.name = "Hero_Target";
    heroSubject.threeDLayer = true;
    var logoFit = centerAndFit(heroSubject, 220, 140, 0.5);
    heroSubject.property("ADBE Transform Group").property("ADBE Scale").setValue([logoFit, logoFit, logoFit]);
    setPos(heroSubject, [640, 360, -10]);
  } else {
    heroSubject = comp.layers.addText("${safeText}");
    heroSubject.name = "Hero_Target";
    heroSubject.threeDLayer = true;
    var td = heroSubject.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = 42;
    td.autoLeading = false;
    td.leading = 53;
    td.fillColor = ${accentRgb};
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    heroSubject.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    var txtFit = centerAndFit(heroSubject, 232, 152, 0.5);
    heroSubject.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
      'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
    var hSc = heroSubject.property("ADBE Transform Group").property("ADBE Scale");
    hSc.setValue([txtFit, txtFit, txtFit]);
    hSc.expression =
      'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(232 / r.width, 152 / r.height) * 100) : 100; [s, s, s];';
    setPos(heroSubject, [640, 360, -10]);
  }

  // 4 Foreground Parallax Pillars (Z = -420)
  var corners = [
    [210, 180, -420],
    [1070, 180, -420],
    [210, 540, -420],
    [1070, 540, -420]
  ];
  var i;
  for (i = 0; i < corners.length; i++) {
    var pil = comp.layers.addShape();
    pil.name = "Depth_FG_Pillar_0" + (i + 1);
    pil.threeDLayer = true;
    var pg = pil.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
    pg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([90, 180]);
    pg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue([0.96, 0.62, 0.04]);
    setPos(pil, corners[i]);
  }

  // Two-Node 3D Camera dollying Z: -1350 -> -650 -> -610
  var cam = comp.layers.addCamera("Main_3D_Camera", [640, 360]);
  cam.property("ADBE Camera Options Group").property("ADBE Camera Zoom").setValue(1100);
  cam.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([640, 360, 0]);
  var camPos = getUnseparatedPos(cam);
  if (camPos.dimensionsSeparated) {
    var ct = cam.property("ADBE Transform Group");
    var cx = ct.property("ADBE Position_0"), cy = ct.property("ADBE Position_1"), cz = ct.property("ADBE Position_2");
    cx.setValue(640); cy.setValue(360);
    cz.setValueAtTime(0 / fps, -1350);
    cz.setValueAtTime(45 / fps, -650);
    cz.setValueAtTime(59 / fps, -610);
    var inEs = new KeyframeEase(0, 78), outEs = new KeyframeEase(0, 22);
    cz.setTemporalEaseAtKey(1, [outEs], [outEs]);
    cz.setTemporalEaseAtKey(2, [inEs], [outEs]);
  } else {
    camPos.setValueAtTime(0 / fps, [640, 360, -1350]);
    camPos.setValueAtTime(45 / fps, [640, 360, -650]);
    camPos.setValueAtTime(59 / fps, [640, 360, -610]);
    var inE = new KeyframeEase(0, 78);
    var outE = new KeyframeEase(0, 22);
    camPos.setTemporalEaseAtKey(1, [outE], [outE]);
    camPos.setTemporalEaseAtKey(2, [inE], [outE]);
  }

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.stripe_wipe.rotating_shutter") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 53f, Base Render: Verified)
// Template Status: Custom text/logo/color variant (unrendered template; all 4 bands 100% opaque)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
${logoLine}
  var comp = proj.items.addComp("Custom_StripeWipe_RotatingShutter", 1920, 1080, 1.0, 2.5, fps);
  var sx = 1.5; // 1920/1280 scale factor

  comp.layers.addSolid(${bgRgb}, "Scene_A_Placeholder", 1920, 1080, 1.0, 2.5);
  var tA = tryImportLogo(proj, comp, LOGO_PATH);
  if (tA) {
    tA.name = "Hero_Target";
    var shLogoFit = centerAndFit(tA, 1100, 620, 0.5);
    tA.property("ADBE Transform Group").property("ADBE Scale").setValue([shLogoFit, shLogoFit]);
    setPos(tA, [960, 540]);
  } else {
    tA = comp.layers.addText("${safeText}");
    tA.name = "Hero_Target";
    var tdA = tA.property("ADBE Text Properties").property("ADBE Text Document").value;
    tdA.fontSize = 110; tdA.autoLeading = false; tdA.leading = 138;
    tdA.fillColor = [0.95, 0.96, 0.98]; tdA.justification = ParagraphJustification.CENTER_JUSTIFY;
    tA.property("ADBE Text Properties").property("ADBE Text Document").setValue(tdA);
    var shTxtFit = centerAndFit(tA, 1560, 720, 0.5);
    tA.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
      'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
    var shSc = tA.property("ADBE Transform Group").property("ADBE Scale");
    shSc.setValue([shTxtFit, shTxtFit]);
    shSc.expression =
      'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(1560 / r.width, 720 / r.height) * 100) : 100; [s, s];';
    setPos(tA, [960, 540]);
  }

  var sceneB = comp.layers.addSolid([0.95, 0.96, 0.95], "Scene_B_Placeholder", 1920, 1080, 1.0, 2.5);
  sceneB.inPoint = 36 / fps;

  var rig = comp.layers.addNull();
  rig.name = "Shutter_Rig_Null";
  setPos(rig, [960, 540]);
  var rot = rig.property("ADBE Transform Group").property("ADBE Rotate Z");
  var rKeys = [[0,0,33,55],[22,76,60,45],[31,90,45,45],[43,105,45,55],[52,128,70,33]];
  var i;
  for (i = 0; i < rKeys.length; i++) rot.setValueAtTime((10 + rKeys[i][0]) / fps, rKeys[i][1]);
  for (i = 1; i <= rKeys.length; i++) rot.setTemporalEaseAtKey(i, [new KeyframeEase(0, rKeys[i - 1][2])], [new KeyframeEase(0, rKeys[i - 1][3])]);

  var initX = [-828, -716, 716, 828];
  var preClose31 = [-530, -238, 238, 530];
  var closedX = [-440, -148, 148, 440];
  var open53 = [-520, -228, 228, 520];
  var open54 = [-545, -246, 246, 545];
  var open55 = [-635, -345, 345, 635];
  var preExit61 = [-1220, -850, 850, 1220];
  var exitX = [-1420, -1060, 1060, 1420];
  for (i = 0; i < 4; i++) {
    var band = comp.layers.addShape();
    band.name = "Stripe_Band_0" + (i + 1);
    var grp = band.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
    grp.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([440 * sx, 1900 * sx]);
    var fill = grp.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
    fill.property("ADBE Vector Fill Color").setValue((i % 2 === 0) ? ${accentAltRgb} : ${accentRgb});
    band.property("ADBE Transform Group").property("ADBE Opacity").setValue(100);
    band.parent = rig;
    var pos = getUnseparatedPos(band);
    var kf = [[10,initX[i]],[31,preClose31[i]],[32,closedX[i]],[52,closedX[i]],[53,open53[i]],[54,open54[i]],[55,open55[i]],[61,preExit61[i]],[62,exitX[i]]];
    var k;
    if (pos.dimensionsSeparated) {
      var bt = band.property("ADBE Transform Group");
      var bx = bt.property("ADBE Position_0"), by = bt.property("ADBE Position_1");
      by.setValue(0);
      for (k = 0; k < kf.length; k++) bx.setValueAtTime(kf[k][0] / fps, kf[k][1] * sx);
      for (k = 1; k <= kf.length; k++) bx.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
      bx.setInterpolationTypeAtKey(3, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.HOLD);
    } else {
      for (k = 0; k < kf.length; k++) pos.setValueAtTime(kf[k][0] / fps, [kf[k][1] * sx, 0]);
      for (k = 1; k <= kf.length; k++) {
        pos.setSpatialTangentsAtKey(k, [0,0,0], [0,0,0]);
        pos.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
      }
      pos.setInterpolationTypeAtKey(3, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.HOLD);
    }
  }
  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (
    preset.preset_id === "preset.overshoot_pop_in.standard_127" ||
    preset.preset_id === "preset.overshoot_pop_in.extreme_168"
  ) {
    if (!Array.isArray(preset.timing_landmarks) || preset.timing_landmarks.length === 0) {
      return null;
    }
    const keyLines = preset.timing_landmarks
      .map((lm) => `    [${lm.frame}, ${lm.scale_pct ?? 100}]`)
      .join(",\n");

    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (${preset.render_fps}fps / ${preset.duration_frames}f = ${preset.reference_duration_ms}ms, Base Render: Verified)
// Template Status: Custom text/logo/color variant (unrendered template; aspect-fit preserves overshoot ratio)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = ${preset.render_fps};
${logoLine}
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1920, 1080, 1.0, 2.0, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1920, 1080, 1.0, 2.0);

  var hero = tryImportLogo(proj, comp, LOGO_PATH);
  var baseScale = 100;
  var isTextHero = false;
  if (hero) {
    hero.name = "Hero_Target";
    // Safe fit box (max 920x520 @100% so even 168% overshoot never clips 1920x1080)
    baseScale = centerAndFit(hero, 920, 520, 0.5);
  } else {
    isTextHero = true;
    hero = comp.layers.addText("${safeText}");
    hero.name = "Hero_Target";
    var td = hero.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = 140;
    td.autoLeading = false;
    td.leading = 175;
    td.fillColor = ${accentRgb};
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    hero.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    centerAndFit(hero, 1040, 520, 0.5);
    hero.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
      'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
  }
  setPos(hero, [960, 540]);
  hero.inPoint = 6 / fps;

  var sc = hero.property("ADBE Transform Group").property("ADBE Scale");
  var keys = [
${keyLines}
  ];
  var i;
  for (i = 0; i < keys.length; i++) {
    var pct = isTextHero ? keys[i][1] : baseScale * (keys[i][1] / 100);
    sc.setValueAtTime((6 + keys[i][0]) / fps, [pct, pct]);
  }
  for (i = 1; i <= keys.length; i++) {
    sc.setInterpolationTypeAtKey(i, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
  }
  if (isTextHero) {
    // Dynamic auto-fit keeps exact overshoot ratios even after swapping text to long/multiline copy
    sc.expression =
      'var r = sourceRectAtTime(time, false); var fit = (r.width > 0 && r.height > 0) ? Math.min(1, Math.min(1040 / r.width, 520 / r.height)) : 1; [value[0] * fit, value[1] * fit];';
  }
  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.char_stagger.accel_decel_18f") {
    const singleLine = rawText.replace(/[\r\n]+/g, " ").trim() || "MOTION";
    const chars = Array.from(singleLine).slice(0, 16);
    const baseOnsets = [0, 1, 2, 4, 6, 9];
    const onsets = chars.map((_, idx) => {
      if (idx < baseOnsets.length) return baseOnsets[idx];
      return Math.round(9 + (idx - 5) * 2.5);
    });
    const charLiterals = chars.map((c) => `"${escapeEs3String(c)}"`).join(", ");
    const onsetLiterals = onsets.join(", ");
    const settleF = 6 + onsets[onsets.length - 1] + 8;
    const durSec = Math.max(2.0, Number(((settleF + 30) / 30).toFixed(2)));
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 18f base, Base Render: Verified)
// Template Status: Custom text/color variant (unrendered template; decelerating char stagger preserved)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = ${durSec};
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var lineNull = comp.layers.addNull();
  lineNull.name = "Line_Drift_Null";
  setPosKeys2D(lineNull, [[6, 640, 336], [${settleF}, 640, 360]], fps, [[1, 18], [2, 82]], false);

  var chars = [${charLiterals}];
  var onsets = [${onsetLiterals}];
  var spacing = Math.min(104, Math.floor(1040 / Math.max(1, chars.length)));
  var fontSize = Math.min(112, Math.max(44, Math.round(spacing * 1.05)));
  var startX = -((chars.length - 1) * spacing) / 2;
  var i;
  for (i = 0; i < chars.length; i++) {
    var ch = comp.layers.addText(chars[i]);
    ch.name = "Char_" + (i + 1);
    var td = ch.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = fontSize;
    td.autoLeading = false;
    td.leading = Math.round(fontSize * 1.25);
    td.fillColor = ${accentRgb};
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    ch.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    centerAndFit(ch, spacing * 1.15, 220, 0.5);
    ch.parent = lineNull;
    var startF = 6 + onsets[i];
    ch.inPoint = startF / fps;
    var cx = startX + i * spacing;
    setPosKeys2D(ch, [[startF, cx, -26], [startF + 6, cx, 0]], fps, [[1, 15], [2, 80]], false);
    var op = ch.property("ADBE Transform Group").property("ADBE Opacity");
    op.setValueAtTime(startF / fps, 15);
    op.setValueAtTime((startF + 3) / fps, 100);
  }
  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.text_mask_slide.fixed_matte_7f") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (25fps / 7f = 280ms, Base Render: Verified)
// Template Status: Custom text/color variant (unrendered template; fixed bottom matte Y=414 preserved)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 25;
  var dur = 2.0;
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var guide = comp.layers.addShape();
  guide.name = "Baseline_Guide";
  var gg = guide.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  gg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([640, 2]);
  gg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(${accentRgb});
  guide.property("ADBE Transform Group").property("ADBE Opacity").setValue(55);
  setPos(guide, [640, 416]);

  var txt = comp.layers.addText("${safeText}");
  txt.name = "Hero_Target";
  var td = txt.property("ADBE Text Properties").property("ADBE Text Document").value;
  td.fontSize = 110;
  td.autoLeading = false;
  td.leading = 138;
  td.fillColor = ${accentRgb};
  td.justification = ParagraphJustification.CENTER_JUSTIFY;
  txt.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
  var fit = centerAndFit(txt, 1020, 96, 1.0);
  txt.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
    'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
  var sc = txt.property("ADBE Transform Group").property("ADBE Scale");
  sc.setValue([fit, fit]);
  sc.expression =
    'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(1020 / r.width, 96 / r.height) * 100) : 100; [s, s];';

  var matte = comp.layers.addShape();
  matte.name = "Fixed_Reveal_Matte";
  var mg = matte.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  mg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([1140, 174]);
  mg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue([1, 1, 1]);
  setPos(matte, [640, 327]);

  if (typeof txt.setTrackMatte === "function") {
    txt.setTrackMatte(matte, TrackMatteType.ALPHA);
    matte.enabled = false;
  } else {
    matte.moveBefore(txt);
    txt.trackMatteType = TrackMatteType.ALPHA;
  }

  var yKeys = [
    [5, 640, 485],
    [6, 640, 444],
    [7, 640, 404],
    [8, 640, 380],
    [9, 640, 369],
    [10, 640, 363],
    [11, 640, 361],
    [12, 640, 360]
  ];
  setPosKeys2D(txt, yKeys, fps, null, true);

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.tracking_spread.center_contract_54f") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 54f = 1800ms, Base Render: Verified)
// Template Status: Custom text/color variant (unrendered template; constant glyph width via Text Animator)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 3.0;
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var txt = comp.layers.addText("${safeText}");
  txt.name = "Hero_Target";
  var td = txt.property("ADBE Text Properties").property("ADBE Text Document").value;
  td.fontSize = 62;
  td.autoLeading = false;
  td.leading = 78;
  td.fillColor = ${accentRgb};
  td.justification = ParagraphJustification.CENTER_JUSTIFY;
  txt.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);

  var anim = txt.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
  var trk = anim.property("ADBE Text Animator Properties").addProperty("ADBE Text Tracking Amount");
  trk.setValueAtTime(6 / fps, 52);
  trk.setValueAtTime(59 / fps, 0);
  trk.setTemporalEaseAtKey(1, [new KeyframeEase(0, 14)], [new KeyframeEase(0, 14)]);
  trk.setTemporalEaseAtKey(2, [new KeyframeEase(0, 86)], [new KeyframeEase(0, 86)]);

  var fit = centerAndFit(txt, 1140, 420, 6 / fps);
  txt.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
    'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
  var sc = txt.property("ADBE Transform Group").property("ADBE Scale");
  sc.setValue([fit, fit]);
  sc.expression =
    'var r = sourceRectAtTime(6 / 30, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(1140 / r.width, 420 / r.height) * 100) : 100; [s, s];';
  setPos(txt, [640, 360]);

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.snap_slide.easeout_12f") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 12f = 400ms, Base Render: Verified)
// Template Status: Custom text/logo/color variant (unrendered template; sharp brake slide-in with motion blur)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 2.0;
${logoLine}
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.motionBlur = true;
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var rig = comp.layers.addNull();
  rig.name = "Snap_Slide_Rig";
  setPosKeys2D(rig, [[5, -320, 360], [6, -260, 360], [18, 640, 360]], fps, [[2, 12], [3, 92]], false);
  var rigLocalCenter = rig.property("ADBE Transform Group").property("ADBE Anchor Point").value;

  var hero = tryImportLogo(proj, comp, LOGO_PATH);
  if (hero) {
    hero.name = "Hero_Target";
    var logoFit = centerAndFit(hero, 540, 320, 0.8);
    hero.property("ADBE Transform Group").property("ADBE Scale").setValue([logoFit, logoFit]);
    hero.motionBlur = true;
    hero.parent = rig;
    setPos(hero, rigLocalCenter);
  } else {
    var card = comp.layers.addShape();
    card.name = "Hero_Snap_Card";
    var cg = card.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
    var cr = cg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
    cr.property("ADBE Vector Rect Size").setValue([520, 220]);
    cr.property("ADBE Vector Rect Roundness").setValue(24);
    cg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(${accentRgb});
    card.motionBlur = true;
    card.parent = rig;
    setPos(card, rigLocalCenter);

    var txt = comp.layers.addText("${safeText}");
    txt.name = "Hero_Target";
    var td = txt.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = 86;
    td.autoLeading = false;
    td.leading = 108;
    td.fillColor = ${accentLum > 0.65 ? "[0.060, 0.075, 0.110]" : "[0.960, 0.970, 0.990]"};
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    txt.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    var tFit = centerAndFit(txt, 460, 170, 0.8);
    txt.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
      'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
    var sc = txt.property("ADBE Transform Group").property("ADBE Scale");
    sc.setValue([tFit, tFit]);
    sc.expression =
      'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(460 / r.width, 170 / r.height) * 100) : 100; [s, s];';
    txt.motionBlur = true;
    txt.parent = rig;
    setPos(txt, rigLocalCenter);
  }

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.impact_punch.scale_rot_10f") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 10f = 333ms, Scale 118% / -3.5deg, Base Render: Verified)
// Template Status: Custom text/logo/color variant (unrendered template; exact framing return preserved)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 2.0;
${logoLine}
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var rig = comp.layers.addNull();
  rig.name = "Impact_Rig_Null";
  setPos(rig, [640, 360]);

  var frame = comp.layers.addShape();
  frame.name = "Hero_Grid_Frame";
  var fg = frame.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  fg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([560, 320]);
  var fs = fg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
  fs.property("ADBE Vector Stroke Color").setValue(${accentRgb});
  fs.property("ADBE Vector Stroke Width").setValue(10);
  setPos(frame, [640, 360]);
  frame.parent = rig;

  var hero = tryImportLogo(proj, comp, LOGO_PATH);
  if (hero) {
    hero.name = "Hero_Target";
    var logoFit = centerAndFit(hero, 480, 250, 0.5);
    hero.property("ADBE Transform Group").property("ADBE Scale").setValue([logoFit, logoFit]);
    setPos(hero, [640, 360]);
    hero.parent = rig;
  } else {
    hero = comp.layers.addText("${safeText}");
    hero.name = "Hero_Target";
    var td = hero.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = 96;
    td.autoLeading = false;
    td.leading = 120;
    td.fillColor = [0.95, 0.96, 0.98];
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    hero.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    var tFit = centerAndFit(hero, 480, 240, 0.5);
    hero.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
      'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
    var hSc = hero.property("ADBE Transform Group").property("ADBE Scale");
    hSc.setValue([tFit, tFit]);
    hSc.expression =
      'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(480 / r.width, 240 / r.height) * 100) : 100; [s, s];';
    setPos(hero, [640, 360]);
    hero.parent = rig;
  }

  var sc = rig.property("ADBE Transform Group").property("ADBE Scale");
  var rot = rig.property("ADBE Transform Group").property("ADBE Rotate Z");
  var punchKeys = [
    [10, 100.0, 0.0],
    [11, 118.0, -3.5],
    [13, 109.0, -1.2],
    [16, 102.5, 0.4],
    [20, 100.0, 0.0]
  ];
  var i;
  for (i = 0; i < punchKeys.length; i++) {
    sc.setValueAtTime(punchKeys[i][0] / fps, [punchKeys[i][1], punchKeys[i][1]]);
    rot.setValueAtTime(punchKeys[i][0] / fps, punchKeys[i][2]);
  }
  for (i = 1; i <= punchKeys.length; i++) {
    sc.setInterpolationTypeAtKey(i, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
    rot.setInterpolationTypeAtKey(i, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
  }

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.line_draw.trim_18f") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 18f = 600ms, Trim Paths 0->100%, Base Render: Verified)
// Template Status: Custom text/color variant (unrendered template; monotonic Trim Paths stroke draw)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 2.0;
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var line = comp.layers.addShape();
  line.name = "Hero_Line_Draw";
  var g = line.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  var pathProp = g.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape");
  var sh = new Shape();
  sh.vertices = [[-260, -140], [260, -140], [260, 140], [-260, 140], [-260, -140]];
  sh.closed = false;
  pathProp.setValue(sh);
  var st = g.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
  st.property("ADBE Vector Stroke Color").setValue(${accentRgb});
  st.property("ADBE Vector Stroke Width").setValue(14);
  st.property("ADBE Vector Stroke Line Cap").setValue(2);
  st.property("ADBE Vector Stroke Line Join").setValue(2);
  var trim = g.property("ADBE Vectors Group").addProperty("ADBE Vector Filter - Trim");
  var endP = trim.property("ADBE Vector Trim End");
  endP.setValueAtTime(5 / fps, 0);
  endP.setValueAtTime(6 / fps, 0);
  endP.setValueAtTime(24 / fps, 100);
  endP.setTemporalEaseAtKey(2, [new KeyframeEase(0, 25)], [new KeyframeEase(0, 25)]);
  endP.setTemporalEaseAtKey(3, [new KeyframeEase(0, 82)], [new KeyframeEase(0, 82)]);
  setPos(line, [640, 360]);

  var txt = comp.layers.addText("${safeText}");
  txt.name = "Hero_Target";
  var td = txt.property("ADBE Text Properties").property("ADBE Text Document").value;
  td.fontSize = 72;
  td.autoLeading = false;
  td.leading = 90;
  td.fillColor = [0.95, 0.96, 0.98];
  td.justification = ParagraphJustification.CENTER_JUSTIFY;
  txt.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
  var tFit = centerAndFit(txt, 460, 220, 1.0);
  txt.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
    'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
  var sc = txt.property("ADBE Transform Group").property("ADBE Scale");
  sc.setValue([tFit, tFit]);
  sc.expression =
    'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(460 / r.width, 220 / r.height) * 100) : 100; [s, s];';
  setPos(txt, [640, 360]);
  var op = txt.property("ADBE Transform Group").property("ADBE Opacity");
  op.setValueAtTime(14 / fps, 0);
  op.setValueAtTime(22 / fps, 100);

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.beat_pulse.bpm120_4beat") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 120 BPM = 15f interval x 4 beats, Scale 116%, Base Render: Verified Visual-Only)
// Template Status: Custom text/logo/color variant (unrendered silent visual pulse template; align to 120 BPM audio track in edit)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 2.5;
${logoLine}
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var rig = comp.layers.addNull();
  rig.name = "Beat_Pulse_Rig";
  setPos(rig, [640, 360]);

  var hero = tryImportLogo(proj, comp, LOGO_PATH);
  if (hero) {
    hero.name = "Hero_Target";
    var logoFit = centerAndFit(hero, 420, 300, 0.5);
    hero.property("ADBE Transform Group").property("ADBE Scale").setValue([logoFit, logoFit]);
    setPos(hero, [640, 360]);
    hero.parent = rig;
  } else {
    var orb = comp.layers.addShape();
    orb.name = "Hero_Beat_Orb";
    var og = orb.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
    og.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([280, 280]);
    og.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(${accentRgb});
    setPos(orb, [640, 360]);
    orb.parent = rig;

    var txt = comp.layers.addText("${safeText}");
    txt.name = "Hero_Target";
    var td = txt.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = 64;
    td.autoLeading = false;
    td.leading = 80;
    td.fillColor = ${accentLum > 0.65 ? "[0.060, 0.075, 0.110]" : "[0.960, 0.970, 0.990]"};
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    txt.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    var tFit = centerAndFit(txt, 220, 160, 0.5);
    txt.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
      'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
    var tSc = txt.property("ADBE Transform Group").property("ADBE Scale");
    tSc.setValue([tFit, tFit]);
    tSc.expression =
      'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(220 / r.width, 160 / r.height) * 100) : 100; [s, s];';
    setPos(txt, [640, 360]);
    txt.parent = rig;
  }

  var sc = rig.property("ADBE Transform Group").property("ADBE Scale");
  var beats = [6, 21, 36, 51];
  var i;
  sc.setValueAtTime(0 / fps, [100, 100]);
  for (i = 0; i < beats.length; i++) {
    var bf = beats[i];
    sc.setValueAtTime((bf - 1) / fps, [100, 100]);
    sc.setValueAtTime(bf / fps, [116, 116]);
    sc.setValueAtTime((bf + 2) / fps, [108, 108]);
    sc.setValueAtTime((bf + 6) / fps, [100, 100]);
  }
  for (i = 1; i <= sc.numKeys; i++) {
    sc.setInterpolationTypeAtKey(i, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
  }

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.panel_expand.ui_card_16f") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 16f = 533ms, Base Render: Verified)
// Template Status: Custom text/color variant (compact tab -> UI card expansion)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 2.0;
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var panel = comp.layers.addShape();
  panel.name = "UI_Panel_Bg";
  var pg = panel.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  var pr = pg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
  pr.property("ADBE Vector Rect Roundness").setValue(22);
  pg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue([0.13, 0.17, 0.25]);
  var pStr = pg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
  pStr.property("ADBE Vector Stroke Color").setValue(${accentRgb});
  pStr.property("ADBE Vector Stroke Width").setValue(4);
  setPos(panel, [640, 360]);

  var pSize = panel.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group").property(1).property("ADBE Vector Rect Size");
  pSize.setValueAtTime(5 / fps, [180, 72]);
  pSize.setValueAtTime(6 / fps, [180, 72]);
  pSize.setValueAtTime(22 / fps, [680, 320]);
  var pe1 = new KeyframeEase(0, 18);
  var pe2 = new KeyframeEase(0, 86);
  pSize.setTemporalEaseAtKey(2, [pe1, pe1], [pe1, pe1]);
  pSize.setTemporalEaseAtKey(3, [pe2, pe2], [pe2, pe2]);

  var bar1 = comp.layers.addShape();
  bar1.name = "UI_Content_Header";
  var b1g = bar1.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  var b1r = b1g.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
  b1r.property("ADBE Vector Rect Size").setValue([440, 26]);
  b1r.property("ADBE Vector Rect Roundness").setValue(8);
  b1g.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(${accentRgb});
  setPos(bar1, [580, 274]);
  var op1 = bar1.property("ADBE Transform Group").property("ADBE Opacity");
  op1.setValueAtTime(12 / fps, 0);
  op1.setValueAtTime(20 / fps, 100);

  var txt = comp.layers.addText("${safeText}");
  txt.name = "Hero_Target";
  var td = txt.property("ADBE Text Properties").property("ADBE Text Document").value;
  td.fontSize = 68;
  td.autoLeading = false;
  td.leading = 85;
  td.fillColor = [0.95, 0.96, 0.98];
  td.justification = ParagraphJustification.CENTER_JUSTIFY;
  txt.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
  var tFit = centerAndFit(txt, 580, 160, 1.0);
  txt.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
    'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
  var tSc = txt.property("ADBE Transform Group").property("ADBE Scale");
  tSc.setValue([tFit, tFit]);
  tSc.expression =
    'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(580 / r.width, 160 / r.height) * 100) : 100; [s, s];';
  setPos(txt, [640, 396]);
  var op2 = txt.property("ADBE Transform Group").property("ADBE Opacity");
  op2.setValueAtTime(15 / fps, 0);
  op2.setValueAtTime(22 / fps, 100);

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.card_cascade.stagger4f_3cards") {
    const rawLines = rawText
      .split(/\r\n|\n|\r/)
      .map((s) => s.trim())
      .filter(Boolean);
    const labels = [
      escapeEs3String(rawLines[0] || "STEP 01"),
      escapeEs3String(rawLines[1] || (rawLines[0] ? `${rawLines[0]} 02` : "STEP 02")),
      escapeEs3String(rawLines[2] || (rawLines[0] ? `${rawLines[0]} 03` : "STEP 03")),
    ];
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 20f = 667ms, 4f stagger x 3 cards, Base Render: Verified)
// Template Status: Custom text/color variant (3 cards cascade upward with exact 4f stagger)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 2.0;
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var cardXs = [330, 640, 950];
  var cardOnsets = [6, 10, 14];
  var cardLabels = ["${labels[0]}", "${labels[1]}", "${labels[2]}"];
  var cardColors = [${accentRgb}, ${accentAltRgb}, ${accentRgb}];
  var textCol = ${accentLum > 0.65 ? "[0.060, 0.075, 0.110]" : "[0.960, 0.970, 0.990]"};
  var i;
  for (i = 0; i < 3; i++) {
    var stF = cardOnsets[i];
    var rig = comp.layers.addNull();
    rig.name = "Cascade_Card_Rig_0" + (i + 1);
    setPosKeys2D(rig, [[stF, cardXs[i], 480], [stF + 12, cardXs[i], 360]], fps, [[1, 15], [2, 85]], false);
    var rigCenter = rig.property("ADBE Transform Group").property("ADBE Anchor Point").value;

    var card = comp.layers.addShape();
    card.name = "Cascade_Card_0" + (i + 1);
    var cg = card.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
    var cr = cg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
    cr.property("ADBE Vector Rect Size").setValue([250, 320]);
    cr.property("ADBE Vector Rect Roundness").setValue(20);
    cg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(cardColors[i]);
    card.inPoint = stF / fps;
    card.parent = rig;
    setPos(card, rigCenter);
    var cop = card.property("ADBE Transform Group").property("ADBE Opacity");
    cop.setValueAtTime(stF / fps, 0);
    cop.setValueAtTime((stF + 6) / fps, 100);

    var lbl = comp.layers.addText(cardLabels[i]);
    lbl.name = "Hero_Target_0" + (i + 1);
    var td = lbl.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = 44;
    td.autoLeading = false;
    td.leading = 55;
    td.fillColor = textCol;
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    lbl.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    var lFit = centerAndFit(lbl, 210, 260, 1.0);
    lbl.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
      'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
    var lSc = lbl.property("ADBE Transform Group").property("ADBE Scale");
    lSc.setValue([lFit, lFit]);
    lSc.expression =
      'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(210 / r.width, 260 / r.height) * 100) : 100; [s, s];';
    lbl.inPoint = stF / fps;
    lbl.parent = rig;
    setPos(lbl, rigCenter);
    var lop = lbl.property("ADBE Transform Group").property("ADBE Opacity");
    lop.setValueAtTime(stF / fps, 0);
    lop.setValueAtTime((stF + 6) / fps, 100);
  }

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.whip_pan.horizontal_blur_10f") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 10f = 333ms, Horizontal Directional Blur 110px, Base Render: Verified)
// Template Status: Custom text/logo/color variant (Scene A -> Scene B directional whip-pan)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 2.0;
${logoLine}
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Fallback", 1280, 720, 1.0, dur);

  var panRig = comp.layers.addNull();
  panRig.name = "Whip_Pan_Rig";
  setPosKeys2D(panRig, [[10, 640, 360], [15, 0, 360], [20, -640, 360]], fps, [[1, 68], [2, 10], [3, 82]], false);
  var rigCenter = panRig.property("ADBE Transform Group").property("ADBE Anchor Point").value;

  var bgA = comp.layers.addSolid(${bgRgb}, "Scene_A_BG", 1280, 720, 1.0, dur);
  bgA.parent = panRig;
  setPos(bgA, rigCenter);

  var cardA = comp.layers.addShape();
  cardA.name = "Scene_A_Subject";
  var caG = cardA.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  var caR = caG.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
  caR.property("ADBE Vector Rect Size").setValue([460, 240]);
  caR.property("ADBE Vector Rect Roundness").setValue(24);
  caG.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue([0.14, 0.72, 0.94]);
  cardA.parent = panRig;
  setPos(cardA, rigCenter);

  var bgB = comp.layers.addSolid([0.96, 0.93, 0.87], "Scene_B_BG", 1280, 720, 1.0, dur);
  bgB.parent = panRig;
  setPos(bgB, [rigCenter[0] + 1280, rigCenter[1]]);

  var heroB = tryImportLogo(proj, comp, LOGO_PATH);
  if (heroB) {
    heroB.name = "Hero_Target";
    var lFit = centerAndFit(heroB, 520, 280, 1.0);
    heroB.property("ADBE Transform Group").property("ADBE Scale").setValue([lFit, lFit]);
    heroB.parent = panRig;
    setPos(heroB, [rigCenter[0] + 1280, rigCenter[1]]);
  } else {
    var cardB = comp.layers.addShape();
    cardB.name = "Scene_B_Subject";
    var cbG = cardB.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
    var cbR = cbG.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
    cbR.property("ADBE Vector Rect Size").setValue([520, 240]);
    cbR.property("ADBE Vector Rect Roundness").setValue(24);
    cbG.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(${accentRgb});
    cardB.parent = panRig;
    setPos(cardB, [rigCenter[0] + 1280, rigCenter[1]]);

    var txtB = comp.layers.addText("${safeText}");
    txtB.name = "Hero_Target";
    var td = txtB.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = 80;
    td.autoLeading = false;
    td.leading = 100;
    td.fillColor = ${accentLum > 0.65 ? "[0.060, 0.075, 0.110]" : "[0.960, 0.970, 0.990]"};
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    txtB.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    var tFit = centerAndFit(txtB, 460, 180, 1.0);
    txtB.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
      'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
    var tSc = txtB.property("ADBE Transform Group").property("ADBE Scale");
    tSc.setValue([tFit, tFit]);
    tSc.expression =
      'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(460 / r.width, 180 / r.height) * 100) : 100; [s, s];';
    txtB.parent = panRig;
    setPos(txtB, [rigCenter[0] + 1280, rigCenter[1]]);
  }

  var adj = comp.layers.addSolid([1, 1, 1], "Whip_Directional_Blur", 1280, 720, 1.0, dur);
  adj.adjustmentLayer = true;
  var dBlur = adj.property("ADBE Effect Parade").addProperty("ADBE Motion Blur");
  if (dBlur) {
    dBlur.property("ADBE Motion Blur-0001").setValue(90);
    var blLen = dBlur.property("ADBE Motion Blur-0002");
    blLen.setValueAtTime(9 / fps, 0);
    blLen.setValueAtTime(10 / fps, 0);
    blLen.setValueAtTime(15 / fps, 110);
    blLen.setValueAtTime(20 / fps, 0);
    blLen.setValueAtTime(21 / fps, 0);
  }

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.preset_id === "preset.radial_burst.trim8ray_14f") {
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / 14f = 467ms, 8 symmetrical Trim Paths rays, Base Render: Verified)
// Template Status: Custom text/logo/color variant (8-ray radial burst around center target)
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  var fps = 30;
  var dur = 2.0;
${logoLine}
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.layers.addSolid(${bgRgb}, "BG_Solid", 1280, 720, 1.0, dur);

  var burst = comp.layers.addShape();
  burst.name = "Hero_Radial_Burst";
  setPos(burst, [640, 360]);

  var rayCount = 8;
  var rIn = 110;
  var rOut = 290;
  var i;
  for (i = 0; i < rayCount; i++) {
    var ang = (i * 360 / rayCount) * Math.PI / 180.0;
    var rg = burst.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
    rg.name = "Ray_0" + (i + 1);
    var rp = rg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape");
    var rsh = new Shape();
    rsh.vertices = [[Math.cos(ang) * rIn, Math.sin(ang) * rIn], [Math.cos(ang) * rOut, Math.sin(ang) * rOut]];
    rsh.closed = false;
    rp.setValue(rsh);
    var rst = rg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
    rst.property("ADBE Vector Stroke Color").setValue((i % 2 === 0) ? ${accentRgb} : ${accentAltRgb});
    rst.property("ADBE Vector Stroke Width").setValue(14);
    rst.property("ADBE Vector Stroke Line Cap").setValue(2);
    var rTrim = rg.property("ADBE Vectors Group").addProperty("ADBE Vector Filter - Trim");
    var rStart = rTrim.property("ADBE Vector Trim Start");
    var rEnd = rTrim.property("ADBE Vector Trim End");
    rEnd.setValueAtTime(5 / fps, 0);
    rEnd.setValueAtTime(6 / fps, 0);
    rEnd.setValueAtTime(14 / fps, 100);
    rEnd.setTemporalEaseAtKey(2, [new KeyframeEase(0, 15)], [new KeyframeEase(0, 15)]);
    rEnd.setTemporalEaseAtKey(3, [new KeyframeEase(0, 82)], [new KeyframeEase(0, 82)]);
    rStart.setValueAtTime(5 / fps, 0);
    rStart.setValueAtTime(9 / fps, 0);
    rStart.setValueAtTime(20 / fps, 100);
    rStart.setTemporalEaseAtKey(2, [new KeyframeEase(0, 15)], [new KeyframeEase(0, 15)]);
    rStart.setTemporalEaseAtKey(3, [new KeyframeEase(0, 85)], [new KeyframeEase(0, 85)]);
  }

  var hero = tryImportLogo(proj, comp, LOGO_PATH);
  if (hero) {
    hero.name = "Hero_Target";
    var lFit = centerAndFit(hero, 200, 160, 0.5);
    hero.property("ADBE Transform Group").property("ADBE Scale").setValue([lFit, lFit]);
    setPos(hero, [640, 360]);
  } else {
    hero = comp.layers.addText("${safeText}");
    hero.name = "Hero_Target";
    var td = hero.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = 68;
    td.autoLeading = false;
    td.leading = 85;
    td.fillColor = [0.95, 0.96, 0.98];
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    hero.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    var tFit = centerAndFit(hero, 240, 140, 0.5);
    hero.property("ADBE Transform Group").property("ADBE Anchor Point").expression =
      'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];';
    var hSc = hero.property("ADBE Transform Group").property("ADBE Scale");
    hSc.setValue([tFit, tFit]);
    hSc.expression =
      'var r = sourceRectAtTime(time, false); var s = (r.width > 0 && r.height > 0) ? Math.min(100, Math.min(240 / r.width, 140 / r.height) * 100) : 100; [s, s];';
    setPos(hero, [640, 360]);
  }

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  if (preset.status === "Verified") {
    const durFrames = Math.max(8, Number(preset.duration_frames || 24));
    const stF = Math.max(0, Number((preset as unknown as { comp_start_frame?: number }).comp_start_frame ?? 6));
    const durSec = Math.max(2.0, Number(((stF + durFrames + 24) / 30).toFixed(2)));
    const is3D = preset.technique_id.includes("cam_") || preset.technique_id.includes("3d") || preset.technique_id.includes("parallax") || preset.technique_id.includes("isometric") || preset.technique_id.includes("diorama");
    const isLight = preset.technique_id.includes("light_") || preset.technique_id.includes("halation") || preset.technique_id.includes("flare");
    return `// iketeru-eizou Custom AE JSX Template (ES3-safe / 100% matchName-safe / 16bpc)
// Base Preset: ${preset.preset_id} v${preset.preset_rev} (30fps / ${durFrames}f = ${preset.reference_duration_ms}ms, Base Render: Verified)
// Technique: ${preset.technique_id} (${escapeEs3String(preset.name_ja)})
// Requested Accent: ${opts.accentHex || "#e53935"} (${accentRgb}) | BG: ${opts.bgHex || "#0c0f17"} (${bgRgb})
(function () {
  app.beginUndoGroup("Apply ${preset.preset_id}");
${commonHelpers}
  var proj = app.project || app.newProject();
  proj.bitsPerChannel = 16;
  var fps = 30;
  var dur = ${durSec};
${logoLine}
  var comp = proj.items.addComp("Custom_${preset.ae_comp_name}", 1280, 720, 1.0, dur, fps);
  comp.motionBlur = true;
  comp.layers.addSolid(${bgRgb}, "BG_Stage", 1280, 720, 1.0, dur);

  var rig = comp.layers.addNull();
  rig.name = "Preset_Motion_Rig_Null";
  rig.threeDLayer = ${is3D ? "true" : "false"};
  setPos(rig, ${is3D ? "[640, 360, 0]" : "[640, 360]"});

  var plate = comp.layers.addShape();
  plate.name = "Accent_Structure_Plate";
  plate.threeDLayer = ${is3D ? "true" : "false"};
  var pg = plate.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  var pr = pg.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
  pr.property("ADBE Vector Rect Size").setValue([540, 240]);
  pr.property("ADBE Vector Rect Roundness").setValue(0);
  var pst = pg.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
  pst.property("ADBE Vector Stroke Color").setValue(${accentRgb});
  pst.property("ADBE Vector Stroke Width").setValue(3);
  setPos(plate, ${is3D ? "[640, 360, 80]" : "[640, 360]"});
  plate.parent = rig;

  var hero = tryImportLogo(proj, comp, LOGO_PATH);
  if (hero) {
    hero.name = "Hero_Target";
    hero.threeDLayer = ${is3D ? "true" : "false"};
    var lFit = centerAndFit(hero, 460, 200, 0.5);
    hero.property("ADBE Transform Group").property("ADBE Scale").setValue(${is3D ? "[lFit, lFit, lFit]" : "[lFit, lFit]"});
    setPos(hero, ${is3D ? "[640, 360, 0]" : "[640, 360]"});
    hero.parent = rig;
  } else {
    hero = comp.layers.addText("${safeText}");
    hero.name = "Hero_Target";
    hero.threeDLayer = ${is3D ? "true" : "false"};
    var td = hero.property("ADBE Text Properties").property("ADBE Text Document").value;
    td.fontSize = 76;
    td.autoLeading = false;
    td.leading = 94;
    td.fillColor = ${accentRgb};
    td.justification = ParagraphJustification.CENTER_JUSTIFY;
    hero.property("ADBE Text Properties").property("ADBE Text Document").setValue(td);
    centerAndFit(hero, 920, 220, 0.5);
    setPos(hero, ${is3D ? "[640, 360, 0]" : "[640, 360]"});
    hero.parent = rig;
  }

  var rTf = rig.property("ADBE Transform Group");
  var rSc = rTf.property("ADBE Scale");
  rSc.setValueAtTime(${stF} / fps, ${is3D ? "[86, 86, 86]" : "[86, 86]"});
  rSc.setValueAtTime((${stF} + Math.max(3, Math.round(${durFrames} * 0.28))) / fps, ${is3D ? "[106, 106, 106]" : "[106, 106]"});
  rSc.setValueAtTime((${stF} + ${durFrames}) / fps, ${is3D ? "[100, 100, 100]" : "[100, 100]"});
  var eFast = new KeyframeEase(0, 14), eSettle = new KeyframeEase(0, 88);
  rSc.setTemporalEaseAtKey(1, ${is3D ? "[eFast, eFast, eFast], [eFast, eFast, eFast]" : "[eFast, eFast], [eFast, eFast]"});
  rSc.setTemporalEaseAtKey(3, ${is3D ? "[eSettle, eSettle, eSettle], [eSettle, eSettle, eSettle]" : "[eSettle, eSettle], [eSettle, eSettle]"});

  if (${is3D ? "true" : "false"}) {
    var camNull = comp.layers.addNull();
    camNull.name = "CAM_CTRL_3D_Null";
    camNull.threeDLayer = true;
    camNull.property("ADBE Transform Group").property("ADBE Position").setValue([640, 360, 0]);
    var cRot = camNull.property("ADBE Transform Group").property("ADBE Rotate Y");
    cRot.setValueAtTime(${stF} / fps, -18);
    cRot.setValueAtTime((${stF} + ${durFrames}) / fps, 18);
    cRot.setTemporalEaseAtKey(1, [eFast], [eFast]);
    cRot.setTemporalEaseAtKey(2, [eSettle], [eSettle]);
    var cam = comp.layers.addCamera("CAM_35mm", [640, 360]);
    cam.property("ADBE Camera Options Group").property("ADBE Camera Zoom").setValue(1100);
    cam.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([640, 360, 0]);
    cam.property("ADBE Transform Group").property("ADBE Position").setValue([640, 360, -1100]);
    cam.parent = camNull;
  }

  if (${isLight ? "true" : "false"}) {
    var adj = comp.layers.addSolid([1, 1, 1], "LOOK_Dual_Halation_Adj", 1280, 720, 1.0, dur);
    adj.adjustmentLayer = true;
    var g1 = adj.property("ADBE Effect Parade").addProperty("ADBE Glo2");
    if (g1) { g1.property(2).setValue(140); g1.property(3).setValue(18); g1.property(4).setValue(0.48); }
    var g2 = adj.property("ADBE Effect Parade").addProperty("ADBE Glo2");
    if (g2) { g2.property(2).setValue(120); g2.property(3).setValue(96); g2.property(4).setValue(0.34); }
  }

  comp.openInViewer();
  app.endUndoGroup();
})();`;
  }

  return null;
}

export interface VideoMotionLinkItem {
  techniqueId: string;
  techniqueNo: number;
  techniqueNameJa: string;
  feelLabels: string[];
  verdict: "present" | "pending";
  prominence: "primary" | "secondary" | "unknown";
  startSec: number;
  spanFrames: number | null;
  motionNote: string | null;
  reviewId: string;
}

export function formatTimeSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function buildExternalVideoUrl(
  videoId: string,
  startSec?: number,
  dbVideoUrl?: string
): string {
  const sec = typeof startSec === "number" && startSec > 0 ? Math.floor(startSec) : 0;
  const raw = (dbVideoUrl || "").trim();
  if (raw) {
    if (sec > 0 && /youtu(\.be|be\.com)/i.test(raw)) {
      const sep = raw.includes("?") ? "&" : "?";
      return raw.includes("t=") ? raw : `${raw}${sep}t=${sec}s`;
    }
    if (sec > 0 && /vimeo\.com/i.test(raw) && !raw.includes("#t=")) {
      return `${raw}#t=${sec}s`;
    }
    return raw;
  }
  if (/^\d{6,12}$/.test(videoId)) {
    return sec > 0 ? `https://vimeo.com/${videoId}#t=${sec}s` : `https://vimeo.com/${videoId}`;
  }
  return sec > 0
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&t=${sec}s`
    : `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

export function getMotionLinksForVideo(videoId: string): VideoMotionLinkItem[] {
  const idClean = (videoId || "").trim();
  if (!idClean) return [];
  const results: VideoMotionLinkItem[] = [];
  const seen = new Set<string>();

  for (const card of MOTION_CARDS) {
    for (const p of card.pilotCandidates) {
      if (p.video_id !== idClean) continue;
      const rev = p.occurrence?.review ?? null;
      if (rev && (rev.verdict === "absent" || rev.verdict === "unclear")) continue;
      if (seen.has(card.id)) continue;
      seen.add(card.id);

      const fps = p.source_fps || 30;
      const startSec = rev?.span ? rev.span.start_frame / fps : p.clip_window_sec[0] ?? 0;
      const spanFrames = rev?.span ? rev.span.end_frame_exclusive - rev.span.start_frame : null;

      results.push({
        techniqueId: card.id,
        techniqueNo: card.no,
        techniqueNameJa: card.name_ja,
        feelLabels: card.feel_tags.map((f) => FEEL_VOCABULARY[f] ?? f),
        verdict: rev?.verdict === "present" ? "present" : "pending",
        prominence: rev?.prominence ?? "unknown",
        startSec,
        spanFrames,
        motionNote: rev?.motion ?? null,
        reviewId: p.review_id,
      });
    }
  }

  return results.sort((a, b) => {
    if (a.verdict !== b.verdict) return a.verdict === "present" ? -1 : 1;
    return a.techniqueNo - b.techniqueNo;
  });
}

export const TRAY_PRESET_RECIPES: Array<{
  id: string;
  label: string;
  target: string;
  entries: Array<{ techniqueId: string; role: TrayRole }>;
}> = [
  {
    id: "corp_vp",
    label: "ケースA：企業VP",
    target: "メインタイトル",
    entries: [
      { techniqueId: "tech.text_mask_slide", role: "IN" },
      { techniqueId: "tech.char_stagger", role: "補助" },
      { techniqueId: "tech.tracking_spread", role: "HOLD" },
      { techniqueId: "tech.stripe_wipe", role: "OUT" },
    ],
  },
  {
    id: "reel_impact",
    label: "ケースB：REEL衝撃",
    target: "キービジュアル＋見出し",
    entries: [
      { techniqueId: "tech.overshoot_pop_in", role: "IN" },
      { techniqueId: "tech.radial_burst", role: "補助" },
      { techniqueId: "tech.beat_pulse", role: "HOLD" },
      { techniqueId: "tech.impact_punch", role: "補助" },
      { techniqueId: "tech.whip_pan", role: "OUT" },
    ],
  },
  {
    id: "cross_domain_cinema",
    label: "ケースD：3D×光×2D",
    target: "MVサビ導入カット",
    entries: [
      { techniqueId: "tech.cam_dolly_push", role: "HOLD" },
      { techniqueId: "tech.light_volumetric_godrays", role: "質感" },
      { techniqueId: "tech.light_cinematic_rim", role: "質感" },
      { techniqueId: "tech.text_mask_slide", role: "IN" },
      { techniqueId: "tech.cam_whip_z_pass", role: "OUT" },
    ],
  },
  {
    id: "live_cm_full",
    label: "ケースE：実写CM（撮×編×色×音）",
    target: "実写ブランドCM 15秒",
    entries: [
      { techniqueId: "tech.live_gimbal_orbit_follow", role: "IN" },
      { techniqueId: "tech.live_speed_ramp", role: "HOLD" },
      { techniqueId: "tech.color_teal_orange_cinema", role: "質感" },
      { techniqueId: "tech.audio_bgm_ducking_voice", role: "質感" },
      { techniqueId: "tech.audio_whoosh_impact_sync", role: "OUT" },
    ],
  },
];

interface MotionAntiPatternGuardEntry {
  id: string;
  category: "ai_slop" | "amateur";
  severity: "P0" | "P1";
  title: string;
  threshold: string;
  pro_fix: string;
  related_techs: string[];
}

function getApplicableAntiPatterns(techIds: string[]): MotionAntiPatternGuardEntry[] {
  const all = ((motionAntiPatternsRaw as { items?: MotionAntiPatternGuardEntry[] }).items ?? []);
  const p0 = all.filter((item) => item.severity === "P0");
  const p1 = all.filter((item) => item.severity !== "P0" && item.related_techs.some((t) => techIds.includes(t)));
  return [...p0, ...p1];
}

export function buildTrayJsonExport(targetName: string, entries: TrayEntry[]): string {
  const techIds = entries.map((e) => e.techniqueId);
  const guards = getApplicableAntiPatterns(techIds);
  const payload = {
    schema: "iketeru.motion_recipe_tray.v0.3",
    target: targetName || "メインビジュアル",
    fps_reference: 30,
    transition_rule: "OUT/IN 転換技法はカット境界に1回のみ適用（二重適用禁止）",
    anti_pattern_guard: {
      schema: "iketeru.motion_anti_patterns.v1.0",
      banned_ids: guards.map((g) => g.id),
      rules: guards.map((g) => ({ id: g.id, severity: g.severity, category: g.category, title: g.title, ban: g.threshold, fix: g.pro_fix })),
    },
    stack: entries.map((e, idx) => {
      const card = MOTION_CARDS_BY_ID.get(e.techniqueId);
      return {
        order: idx + 1,
        role: e.role,
        domain: card?.domain ?? "2d_motion",
        technique_id: e.techniqueId,
        definition_rev: card?.definition_rev ?? 1,
        name_ja: card?.name_ja ?? e.techniqueId,
        software: card?.software ?? ["After Effects"],
        feel_tags: card?.feel_tags ?? [],
        primitives: card?.primitives.map((p) => p.id) ?? [],
        procraft_candidates: card?.procraft.functions ?? [],
        preset_status: card?.presetStatus ?? "Extracted",
        verified_presets: (card?.presets ?? [])
          .filter((p) => p.status === "Verified")
          .map((p) => ({
            preset_id: p.preset_id,
            preset_rev: p.preset_rev,
            fps: p.render_fps,
            duration_frames: p.duration_frames,
            duration_ms: p.reference_duration_ms,
            timing_landmarks: p.timing_landmarks,
          })),
        visual_look_for: card?.visualCheck?.look_for ?? null,
      };
    }),
  };
  return JSON.stringify(payload, null, 2);
}

export function buildTrayAiPromptExport(targetName: string, entries: TrayEntry[]): string {
  const lines = [
    `## 統合演出指定（iketeru-eizou Motion / 3D / Light Dictionary v0.3）`,
    `- **適用対象**: ${targetName || "メインビジュアル"}`,
    `- **注意**: 転換系技法（OUT/IN）はカット境界に 1 インスタンスのみ適用し、3Dカメラ・ライティング・2Dタイポはレイヤー/コンポ階層を明確に分離すること。`,
    "",
    "### 指定技法スタック",
  ];
  for (const e of entries) {
    const card = MOTION_CARDS_BY_ID.get(e.techniqueId);
    if (!card) continue;
    const feels = card.feel_tags.map((f) => FEEL_VOCABULARY[f] ?? f).join("・");
    const prims = card.primitives.map((p) => p.name_ja).join(" + ");
    const pc = card.procraft.functions.length
      ? ` / ProCraft候補: ${card.procraft.functions.join(", ")}`
      : "";
    lines.push(
      `- **[${e.role}][${card.domain}] ${card.name_ja}** (\`${card.id}\` rev.${card.definition_rev})` +
        ` — ツール: ${card.software.join("/")} / 感触: ${feels} / 構成: ${prims}${pc}`
    );
    if (card.visualCheck?.look_for) {
      lines.push(`  - 成立条件: ${card.visualCheck.look_for}`);
    }
    const verifiedPresets = card.presets.filter((p) => p.status === "Verified");
    for (const vp of verifiedPresets) {
      const lm = Array.isArray(vp.timing_landmarks)
        ? vp.timing_landmarks.map((k) => `+${k.frame}f:${k.scale_pct}%`).join(" → ")
        : "";
      lines.push(
        `  - 🟢 Verified Preset: \`${vp.preset_id}\` v${vp.preset_rev} (${vp.render_fps}fps / ${vp.duration_frames}f = ${vp.reference_duration_ms}ms)${lm ? ` | ${lm}` : ""}`
      );
    }
  }
  const guards = getApplicableAntiPatterns(entries.map((e) => e.techniqueId));
  const allMapItems = ((motionAntiPatternsRaw as { items?: MotionAntiPatternGuardEntry[] }).items ?? []);
  const lastMapId = allMapItems[allMapItems.length - 1]?.id ?? "MAP-045";
  if (guards.length > 0) {
    lines.push("", `### 絶対禁止アンチパターン（AI臭・素人NG 自動ガード：MAP-001〜${lastMapId}）`);
    for (const g of guards) {
      const cat = g.category === "ai_slop" ? "AI臭NG" : "素人NG";
      lines.push(`- **[${g.id}][${g.severity}/${cat}] ${g.title}** — 禁止: ${g.threshold} ／ 正解: ${g.pro_fix}`);
    }
  }
  return lines.join("\n");
}
