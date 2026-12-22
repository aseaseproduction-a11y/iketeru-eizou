export interface StructureBeat {
  beat_index: number;
  label: string;
  narrative_role: string;
  start_pct: number;
  end_pct: number;
  ratio_pct: number;
  arousal: number;
  valence: number;
  curiosity_tension: number;
  info_density: number;
  cut_pace: string;
  audio_directive: string;
  visual_directive: string;
  copy_directive: string;
}

export interface StructureTurningPoint {
  at_pct: number;
  type: string;
  mechanism: string;
  viewer_shift: string;
}

export interface StructureTimestamp {
  sec: number;
  mmss: string;
  role: string;
  note: string;
}

export interface MeasuredBinHighlight {
  bin_index: number;
  pct_range: string;
  sec_range: string;
  value: number;
}

export interface StructureMeasuredHighlights {
  peak_audio_bin: MeasuredBinHighlight;
  lowest_mid_audio_bin: MeasuredBinHighlight;
  peak_cut_bin: MeasuredBinHighlight;
  edit_detection_mode:
    | "continuous_or_matchcut_dominant"
    | "moderate_cut_rhythm"
    | "rapid_cut_montage";
  edit_detection_note: string;
}

export type StructureDomain = "cm_promo" | "mv_oped" | "doc_corp_interview";

export interface StructureEvidenceVideo {
  video_id: string;
  title: string;
  url: string;
  calibration_status:
    | "calibrated_verified"
    | "calibrated_unverified_genre"
    | "legacy_uncalibrated";
  score_source: "calibrated" | "legacy_overall_100";
  calibrated_rank: string;
  calibrated_score: number;
  duration_sec: number;
  measured_cuts_per_10s: number;
  measured_dynamic_range_db: number;
  measured_breather_pct: number;
  measured_highlights: StructureMeasuredHighlights;
  why_it_fits: string;
  key_timestamps: StructureTimestamp[];
}

export interface StructureRecipe {
  id: string;
  domain: StructureDomain;
  name: string;
  english_name: string;
  status: string;
  archetype: string;
  summary: string;
  best_for: {
    purposes: string[];
    genres: string[];
    viewer_effects: string[];
  };
  avoid_when: string[];
  duration_fit: string[];
  beats: StructureBeat[];
  emotion_curve_10bin: {
    bins_pct: number[];
    arousal: number[];
    valence: number[];
    curiosity_tension: number[];
  };
  measured_physical_profile: {
    sample_count: number;
    avg_duration_sec: number;
    avg_cuts_per_10s: number;
    cut_density_10bin: number[];
    audio_energy_10bin: number[];
    breather_dip_pct: number;
  };
  turning_points: StructureTurningPoint[];
  planning_principles: string[];
  cross_domain_synergy: {
    motion_roles: string[];
    music_recipes: string[];
    design_recipes: string[];
  };
  evidence_videos: StructureEvidenceVideo[];
}

export interface StructureAntiPattern {
  id: string;
  domain: "all" | StructureDomain;
  slop_type?: "structure" | "ai_slop" | "amateur_slop";
  name: string;
  severity: "P0" | "P1" | "P2";
  symptom: string;
  why_it_fails: string;
  physical_red_flag: string;
  fix_recipe_ids: string[];
  detection_rule: string;
}

export interface StructureAuditReport {
  audited_at: string;
  status: "PASS" | "FAIL";
  recipes_checked: number;
  anti_patterns_checked: number;
  unique_evidence_videos_verified: number;
  timestamps_checked: number;
  recipes_sha256: string;
  telemetry_sha256: string;
  error_count: number;
  warning_count: number;
}

export interface StructureBundle {
  catalog: {
    schema_version: string;
    generated_at: string;
    pilot_scope: {
      name: string;
      target_buckets: string[];
      pilot_video_count: number;
      covered_in_recipes_count: number;
      duration_range_sec: [number, number];
      min_calibrated_score: number;
    };
    recipes: StructureRecipe[];
    anti_patterns: StructureAntiPattern[];
  };
  audit: StructureAuditReport;
}

export interface ScaledStructureBeat extends StructureBeat {
  start_sec: number;
  end_sec: number;
  duration_sec: number;
}

export function scaleBeatsToDuration(
  beats: StructureBeat[],
  durationSec: number,
): ScaledStructureBeat[] {
  const dur = Math.max(3, Number(durationSec) || 30);
  return beats.map((b) => {
    const startSec = Number(((b.start_pct / 100) * dur).toFixed(1));
    const endSec = Number(((b.end_pct / 100) * dur).toFixed(1));
    return {
      ...b,
      start_sec: startSec,
      end_sec: endSec,
      duration_sec: Number(Math.max(0.1, endSec - startSec).toFixed(1)),
    };
  });
}

export function filterStructureRecipes(
  recipes: StructureRecipe[],
  opts: { query?: string; domain?: string; durationFit?: string; purpose?: string },
): StructureRecipe[] {
  const q = (opts.query || "").trim().toLowerCase();
  const dom = (opts.domain || "").trim();
  const dur = (opts.durationFit || "").trim();
  const pur = (opts.purpose || "").trim();
  return recipes.filter((r) => {
    if (dom && dom !== "all" && r.domain !== dom) return false;
    if (dur && !r.duration_fit.includes(dur)) return false;
    if (pur && !r.best_for.purposes.includes(pur)) return false;
    if (q) {
      const hay = JSON.stringify(r).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function makeExternalTimestampUrl(url: string, sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  if (!url) return "#";
  if (url.includes("youtube.com") || url.includes("youtu.be")) {
    return `${url}${url.includes("?") ? "&" : "?"}t=${s}s`;
  }
  if (url.includes("vimeo.com")) {
    return `${url}#t=${s}s`;
  }
  return url;
}

export function buildStructureDirectorBrief(
  recipe: StructureRecipe,
  antiPatterns: StructureAntiPattern[],
  durationSec: number,
): string {
  const scaled = scaleBeatsToDuration(recipe.beats, durationSec);
  const mp = recipe.measured_physical_profile;
  const lines = [
    `【適用マクロ構成レシピ】${recipe.id}：${recipe.name}（${recipe.english_name}）`,
    `【想定尺】${durationSec}秒`,
    `【回避アンチパターン】${antiPatterns.map((a) => a.id).join(", ")}`,
    `【概要】${recipe.summary}`,
    `【タイムライン＆感情曲線設計（実測平均カット密度 ${mp.avg_cuts_per_10s}/10s・抜き比率 ${mp.breather_dip_pct}%）】`,
  ];
  for (const b of scaled) {
    lines.push(
      `- Beat ${b.beat_index} [${b.start_sec.toFixed(1)}s〜${b.end_sec.toFixed(1)}s / ${b.ratio_pct}%] ${b.label}（役割:${b.narrative_role} / 高揚:${b.arousal} 明暗:${b.valence} 疑問張力:${b.curiosity_tension} 密度:${b.info_density}/5）` +
        `\n  ・映像: ${b.visual_directive}` +
        `\n  ・音響: ${b.audio_directive}` +
        `\n  ・文字: ${b.copy_directive}`,
    );
  }
  lines.push(
    `【横断連携】モーション: ${recipe.cross_domain_synergy.motion_roles.join(" / ")} | 音楽: ${recipe.cross_domain_synergy.music_recipes.join(", ")} | デザイン: ${recipe.cross_domain_synergy.design_recipes.join(", ")}`,
  );
  return lines.join("\n");
}

// --- Layer 1: Concept & Hook Recipe Atlas (HK-001..008 / HK-AP-001..008) ---

export type HookPrimaryAction =
  | "quote_rt_buzz"
  | "bookmark_save"
  | "reply_discussion"
  | "share_empathy"
  | "purchase_or_cv";

export interface HookMarketingDesign {
  target_audience: string;
  target_emotion: string;
  emotion_before_after: string;
  primary_action: HookPrimaryAction;
  primary_action_label: string;
  desired_action_detail: string;
  x_sns_success_keys: string[];
}

export interface HookEvidenceVideo {
  video_id: string;
  title: string;
  url: string;
  calibration_status:
    | "calibrated_verified"
    | "calibrated_unverified_genre"
    | "legacy_uncalibrated";
  score_source: "calibrated" | "legacy_overall_100";
  calibrated_rank: string;
  calibrated_score: number;
  duration_sec: number | null;
  duration_source: "telemetry_mp4" | "db_metrics" | "db_scenes" | "unmeasured";
  hook_mechanism_note: string;
  db_pitch_excerpt: string;
}

export interface HookRecipe {
  id: string;
  name: string;
  english_name: string;
  tagline: string;
  summary: string;
  marketing_design: HookMarketingDesign;
  core_mechanism: string;
  premise_formula: string;
  opening_0_2s_rule: string;
  curiosity_gap_question: string;
  shareable_oneliner_pattern: string;
  anti_ai_cliche_guard: string;
  recommended_structure_ids: string[];
  best_for: {
    media_formats: string[];
    genres: string[];
    viewer_effects: string[];
  };
  avoid_when: string[];
  planning_principles: string[];
  evidence_videos: HookEvidenceVideo[];
}

export interface HookAntiPattern {
  id: string;
  name: string;
  severity: "P0" | "P1" | "P2";
  symptom: string;
  why_it_fails: string;
  ai_slop_example: string;
  executable_check_rule: string;
  fix_recipe_ids: string[];
}

export interface HookBundle {
  catalog: {
    schema_version: string;
    generated_at: string;
    layer: string;
    corpus_summary: {
      total_unique_evidence_videos: number;
      recipe_count: number;
      anti_pattern_count: number;
      calibration_breakdown: {
        calibrated_verified: number;
        calibrated_unverified_genre: number;
        legacy_uncalibrated: number;
      };
    };
    recipes: HookRecipe[];
    anti_patterns: HookAntiPattern[];
  };
  audit: {
    audited_at: string;
    status: "PASS" | "FAIL";
    recipes_checked: number;
    anti_patterns_checked: number;
    evidence_entries_checked: number;
    unique_evidence_videos_verified: number;
    hook_recipes_sha256: string;
    error_count: number;
    warning_count: number;
  };
}

export function filterHookRecipes(
  recipes: HookRecipe[],
  opts: { query?: string; primaryAction?: string },
): HookRecipe[] {
  const q = (opts.query || "").trim().toLowerCase();
  const act = (opts.primaryAction || "").trim();
  return recipes.filter((r) => {
    if (act && act !== "all" && r.marketing_design?.primary_action !== act) {
      return false;
    }
    if (q && !JSON.stringify(r).toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
}

export function buildHookDirectorBrief(
  recipe: HookRecipe,
  antiPatterns: HookAntiPattern[],
): string {
  const md = recipe.marketing_design;
  return [
    `【Layer 1 適用企画・マーケティングレシピ】${recipe.id}：${recipe.name}（${recipe.english_name}）`,
    `【回避アンチパターン（脱AIデモ臭＆マーケ欠落）】${antiPatterns.map((a) => a.id).join(", ")}`,
    `【誰に（ターゲット層）】${md.target_audience}`,
    `【どんな感情へ】${md.target_emotion}（${md.emotion_before_after}）`,
    `【起こしたい行動KPI】${md.primary_action_label} — ${md.desired_action_detail}`,
    `【企画公式】${recipe.premise_formula}`,
    `【0〜2秒無音自動再生フック】${recipe.opening_0_2s_rule}`,
    `【視聴者の問い（Curiosity Gap）】${recipe.curiosity_gap_question}`,
    `【引用RT・共有1行パターン】${recipe.shareable_oneliner_pattern}`,
    `【X/SNS実戦ポイント】${md.x_sns_success_keys.join(" / ")}`,
    `【脱AI/VFXデモ臭ガード】${recipe.anti_ai_cliche_guard}`,
    `【推奨Layer 2構成レシピ（ST-*）】${recipe.recommended_structure_ids.join(", ")}`,
  ].join("\n");
}

// --- Daily Viral SNS Radar Auto-Promoted A- Feed ---

export interface DailyViralPromotedItem {
  date: string;
  video_id: string;
  platform: string;
  region: "jp" | "global" | string;
  title: string;
  url: string;
  ai_rating: string;
  ai_score: number;
  calibration_status?: string;
  calibrated_rank?: string | null;
  calibrated_score?: number | null;
  matched_hook_id: string | null;
  matched_hook_name: string | null;
  primary_action: string | null;
  matched_structure_id: string | null;
  matched_structure_name: string | null;
  verified_observation_scope?: string;
  verified_pdrive_mp4?: boolean;
  measured_telemetry?: {
    ai_rating?: string;
    ai_score?: number;
    calibration_status?: string;
    calibrated_rank?: string | null;
    calibrated_score?: number | null;
    measured_duration_sec?: number;
    measured_cuts_per_10s?: number;
    audio?: {
      dynamic_range_db?: number;
      breather_ratio_pct?: number;
    };
  } | null;
  motion_hits_unverified?: Array<{
    technique_id: string;
    name_ja: string;
    matched_terms?: string[];
  }>;
  marketing_signal?: {
    region?: string;
    discovery_source?: string;
    primary_action?: string;
    target_audience?: string;
    target_emotion?: string;
    engagement_note?: string;
  };
}

export interface DailyViralPromotedBundle {
  schema_version: string;
  updated_at: string;
  reverified_against_live_tidb?: boolean;
  observation_verification_note?: string;
  total_promoted_a_minus_plus: number;
  rejected_at_promotion_count?: number;
  items: DailyViralPromotedItem[];
}

export function filterPromotedForRecipe(
  items: DailyViralPromotedItem[],
  opts: { hookId?: string; structureId?: string },
): DailyViralPromotedItem[] {
  return items.filter((it) => {
    if (opts.hookId && it.matched_hook_id !== opts.hookId) return false;
    if (opts.structureId && it.matched_structure_id !== opts.structureId) return false;
    return true;
  });
}
