import { scoreToRating, type RatingGrade } from "@shared/ratingScale";

export type LyricsSourceType =
  | "manual_text"
  | "faster_whisper_auto"
  | "whisper_insufficient_excluded"
  | "instrumental_none";

export type SectionType =
  | "intro"
  | "verse"
  | "pre_chorus"
  | "break_pocket"
  | "chorus"
  | "post_chorus"
  | "interlude"
  | "bridge"
  | "drop"
  | "solo"
  | "outro";

export type LyricTechniqueType =
  | "end_rhyme"
  | "internal_rhyme"
  | "alliteration"
  | "consonant_percussion"
  | "enjambment_syncopation"
  | "vocabulary_gap"
  | "punchline_hook";

export interface CompositionAxes {
  hookAndMelody: number;
  harmonyAndVoiceLeading: number;
  grooveAndRhythm: number;
  structureAndDramaturgy: number;
  originalityAndConcept: number;
}

export interface ProductionAxes {
  timbreAndTexture: number;
  vocalOrLeadPerformance: number;
  frequencyAndSeparation: number;
  spatialAndDynamics: number;
  polishAndTransitions: number;
}

export interface LyricsAxes {
  conceptAndPerspective: number;
  imageryAndDiction: number;
  phoneticsAndRhyme: number;
  prosodyAndGroove: number;
  punchlineAndNarrative: number;
}

export interface TrackScores {
  compositionAxes: CompositionAxes;
  compositionScore: number;
  productionAxes: ProductionAxes;
  productionScore: number;
  lyricsAxes: LyricsAxes | null;
  lyricsScore: number | null;
  synergyAdjustment: number;
  synergyRationale: string;
  overallScore: number;
  overallRank: RatingGrade;
}

export interface TrackMeasurements {
  duration_sec?: number;
  duration_mmss?: string;
  sample_rate?: number;
  estimated_bpm?: number;
  estimated_key?: string;
  integrated_lufs?: number;
  short_term_lufs_max?: number;
  short_term_lufs_min?: number;
  short_term_lufs_delta?: number;
  true_peak_dbtp?: number;
  crest_factor_db?: number;
  stereo_correlation?: number;
  side_to_mid_db?: number;
  band_energy_pct?: {
    sub_20_90_pct?: number;
    low_90_250_pct?: number;
    low_mid_250_800_pct?: number;
    mid_800_2500_pct?: number;
    hi_mid_2500_8000_pct?: number;
    air_8000_20000_pct?: number;
  };
  digital_zero_dropout_count?: number;
}

export interface TrackProsodySummary {
  line_count?: number;
  total_mora_count?: number;
  concrete_noun_count?: number;
  verb_count?: number;
  cliche_hit_count?: number;
  percussive_consonant_ratio?: number;
  detected_end_rhymes_count?: number;
}

export interface TrackSectionRow {
  sectionIndex: number;
  startMmss: string;
  endMmss: string;
  startSec: number;
  endSec: number;
  sectionType: SectionType;
  sectionTitle: string;
  chordRomanSummary: string;
  arrangementAndGrooveNote: string;
  lyricFunctionNote: string;
  keywords: string[];
}

export interface TrackLyricPattern {
  patternIndex: number;
  timestampSec: number;
  techniqueType: LyricTechniqueType;
  matchedMoraCount: number;
  vowelSkeleton: string;
  beatLanding: string;
  vocabularyGapType: string;
  structuralExplanation: string;
}

export interface ExtractedRecipeCandidate {
  domain: "music_rc" | "lyric_lr";
  suggestedIdPrefix: string;
  title: string;
  evidenceStartSec: number;
  evidenceEndSec: number;
  whyItWorks: string;
  abstractBlueprint: string;
  localStudioChainHint: string;
  solvesAntiPatterns: string[];
  productionPromptSnippet: string;
}

export interface GroundTruthVerification {
  lyrics?: {
    status: string;
    badge?: string;
    verified?: boolean;
    source?: string;
    has_lrc_timestamps?: boolean;
    whisper_phonetic_overlap?: number | null;
  };
  chords?: {
    status: string;
    badge?: string;
    verified?: boolean;
    verified_sounding_key?: string;
    audio_cosine_similarity?: number | null;
    extension_7th_tension_ratio?: number;
    non_diatonic_spice_ratio?: number;
    secondary_dominant_count?: number;
    half_diminished_m7b5_count?: number;
    sus4_count?: number;
    slash_inversion_count?: number;
    opening_roman_progression?: string;
    mid_chorus_roman_progression?: string;
  };
}

export interface MusicTrackRecord {
  trackId: string;
  title: string;
  artist: string;
  categoryLabel: string;
  embedUrl: string;
  videoUrl?: string;
  thumbnail?: string;
  linkedVideoId?: string | null;
  linkedVideoRank?: string | null;
  stratum?: string;
  isInstrumental: boolean;
  lyricsSourceType: LyricsSourceType;
  groundTruthVerification?: GroundTruthVerification;
  measurements: TrackMeasurements;
  prosodySummary?: TrackProsodySummary;
  intentionJudgment: string;
  scores: TrackScores;
  analysisMarkdown: string;
  sectionRows: TrackSectionRow[];
  lyricPatterns: TrackLyricPattern[];
  recipeCandidates: ExtractedRecipeCandidate[];
  detectedAntiPatterns: string[];
  analysisPromptSha256?: string;
  calibratedRunId?: string;
}

export interface MusicRecipeCard {
  id: string;
  domain: "music_rc" | "lyric_lr";
  status: "verified_local" | "candidate";
  title: string;
  category: string;
  bpmRange?: string;
  plainSummary: string;
  whyItWorks: string;
  abstractBlueprint: string;
  localChainSummary: string;
  solvesAntiPatterns: string[];
  promptSnippet: string;
  sourceTrackId?: string;
  sourceTrackLabel?: string;
  evidenceSec?: number;
}

export interface AntiPatternCard {
  id: string;
  domain: "music_ap" | "lyric_lap";
  title: string;
  symptom: string;
  fixRule: string;
}

export const SECTION_TYPE_LABELS: Record<SectionType, string> = {
  intro: "Intro（導入）",
  verse: "Verse（Aメロ）",
  pre_chorus: "Pre-Chorus（Bメロ）",
  break_pocket: "Break / 無音キメ",
  chorus: "Chorus（サビ）",
  post_chorus: "Post-Chorus",
  interlude: "Interlude（間奏）",
  bridge: "Bridge（Cメロ・転換）",
  drop: "Drop（ドロップ）",
  solo: "Solo（ソロ）",
  outro: "Outro（終止・余韻）",
};

export const SECTION_TYPE_COLORS: Record<SectionType, string> = {
  intro: "bg-zinc-700/80 text-zinc-100 border-zinc-500/40",
  verse: "bg-sky-950/80 text-sky-200 border-sky-500/30",
  pre_chorus: "bg-amber-950/80 text-amber-200 border-amber-500/30",
  break_pocket: "bg-fuchsia-950/90 text-fuchsia-200 border-fuchsia-400/50",
  chorus: "bg-rose-950/90 text-rose-100 border-rose-500/50",
  post_chorus: "bg-orange-950/80 text-orange-200 border-orange-500/30",
  interlude: "bg-slate-800/80 text-slate-200 border-slate-500/30",
  bridge: "bg-indigo-950/80 text-indigo-200 border-indigo-400/40",
  drop: "bg-red-950/90 text-red-100 border-red-500/50",
  solo: "bg-emerald-950/80 text-emerald-200 border-emerald-500/30",
  outro: "bg-zinc-800/80 text-zinc-300 border-zinc-600/40",
};

export const LYRIC_TECHNIQUE_LABELS: Record<LyricTechniqueType, string> = {
  end_rhyme: "多音節脚韻（行末母音踏み）",
  internal_rhyme: "内部韻（行中強拍踏み）",
  alliteration: "頭韻（語頭音反復）",
  consonant_percussion: "破裂音・促音パーカッション",
  enjambment_syncopation: "句またがり・裏拍食い譜割り",
  vocabulary_gap: "異分野ガチ語彙×日常物ギャップ",
  punchline_hook: "パンチライン（決定的な1行）",
};

export const COMPOSITION_AXIS_LABELS: Record<keyof CompositionAxes, string> = {
  hookAndMelody: "旋律・リフの引力",
  harmonyAndVoiceLeading: "和声色彩・毒と声部連結",
  grooveAndRhythm: "グルーヴ・休符とリズム",
  structureAndDramaturgy: "構成展開・落差ドラマ",
  originalityAndConcept: "着想・編曲独自性",
};

export const PRODUCTION_AXIS_LABELS: Record<keyof ProductionAxes, string> = {
  timbreAndTexture: "音色質感・レイヤー密度",
  vocalOrLeadPerformance: "歌唱・主役リード表現",
  frequencyAndSeparation: "帯域バランス・ローの芯",
  spatialAndDynamics: "空間立体感・抑揚(Crest)",
  polishAndTransitions: "繋ぎ・ブレイク空間・余韻",
};

export const LYRICS_AXIS_LABELS: Record<keyof LyricsAxes, string> = {
  conceptAndPerspective: "切り口・視点の独自性",
  imageryAndDiction: "具体語彙・脱ポエム鮮度",
  phoneticsAndRhyme: "韻・母音と子音の快感",
  prosodyAndGroove: "譜割り・拍とアクセント同期",
  punchlineAndNarrative: "パンチライン・物語推進力",
};

export const LYRIC_ANTI_PATTERNS: AntiPatternCard[] = [
  {
    id: "LAP-001",
    domain: "lyric_lap",
    title: "AI抽象ポエム手垢語彙テンプレ病",
    symptom:
      "「午前二時のノイズ」「タイムライン」「光の彼方」「ミラーボール」「重力」等の手垢語彙が並び、誰の曲か記憶に残らない。",
    fixRule:
      "抽象名詞を禁止し、触れる具体物・生活用品・身体動作・異分野の専門用語へ置き換える。",
  },
  {
    id: "LAP-002",
    domain: "lyric_lap",
    title: "小節線4文字区切り標語・童謡化",
    symptom:
      "すべてのフレーズが1拍目頭から始まり小節線で綺麗に切れ、スウィングや推進力が死ぬ。",
    fixRule:
      "前小節の3.5拍（4拍目裏）からの食い入りや、単語途中で小節線をまたぐ句またがり（Enjambment）を入れる。",
  },
  {
    id: "LAP-003",
    domain: "lyric_lap",
    title: "文脈崩壊の無理矢理ダジャレ踏み",
    symptom:
      "母音を揃えることだけが目的化し、物語や感情の必然性が壊れて滑稽になる。",
    fixRule:
      "意味の飛躍（ギャップ）と主題への着地を先に決め、強拍（2・4拍目）に3〜5モーラ韻を自然に着地させる。",
  },
  {
    id: "LAP-004",
    domain: "lyric_lap",
    title: "促音「っ」・撥音「ん」・助詞の強拍誤配置",
    symptom:
      "「の」「を」「っ」がメロディ最高音や強拍頭に乗ることで日本語の自然なイントネーションが崩壊する。",
    fixRule:
      "自立語のアクセント核をメロディの跳躍頂点・強拍に一致させ、助詞・促音は弱拍または裏拍へ逃がす。",
  },
  {
    id: "LAP-005",
    domain: "lyric_lap",
    title: "1番・2番・ラスサビ同義反復の水増し",
    symptom:
      "言い回しを少し変えただけで1番から最後まで視点もスケールも一切進まない。",
    fixRule:
      "A1（微細な違和感）→ A2（仮説飛躍）→ B（加速・具体連打）→ Cメロ（視点反転）→ ラスサビ（意味更新）の段階変化を作る。",
  },
];

export function getRankBadgeClass(rank: string | null | undefined): string {
  const r = (rank || "").trim();
  if (r === "S+") {
    return "bg-gradient-to-r from-amber-500/25 via-rose-500/25 to-amber-400/25 text-amber-200 border-amber-400/60";
  }
  if (r === "S" || r === "S-") {
    return "bg-rose-500/20 text-rose-200 border-rose-400/50";
  }
  if (r === "A+" || r === "A" || r === "A-") {
    return "bg-emerald-500/15 text-emerald-200 border-emerald-400/40";
  }
  if (r === "B+" || r === "B" || r === "B-") {
    return "bg-sky-500/15 text-sky-200 border-sky-400/35";
  }
  return "bg-zinc-700/40 text-zinc-300 border-zinc-500/40";
}

export interface ParsedAnalysisChapter {
  heading: string;
  body: string;
}

export function parseAnalysisChapters(markdown: string): ParsedAnalysisChapter[] {
  const lines = (markdown || "").split(/\r?\n/);
  const chapters: ParsedAnalysisChapter[] = [];
  let currentHeading = "";
  let buffer: string[] = [];

  for (const line of lines) {
    if (line.startsWith("## ")) {
      if (currentHeading || buffer.length > 0) {
        chapters.push({
          heading: currentHeading || "概要",
          body: buffer.join("\n").trim(),
        });
      }
      currentHeading = line.replace(/^##\s+/, "").trim();
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  if (currentHeading || buffer.length > 0) {
    chapters.push({
      heading: currentHeading || "概要",
      body: buffer.join("\n").trim(),
    });
  }
  return chapters.filter((c) => c.heading || c.body);
}

export function buildYoutubeEmbedWithStart(embedUrl: string, startSec: number): string {
  const sec = Math.max(0, Math.floor(startSec));
  if (!embedUrl) return "";
  const sep = embedUrl.includes("?") ? "&" : "?";
  if (sec <= 0) {
    return `${embedUrl}${sep}rel=0`;
  }
  return `${embedUrl}${sep}start=${sec}&autoplay=1&rel=0`;
}

export function buildProductionBriefOutput(
  selectedRecipes: MusicRecipeCard[],
  bpm: number,
  keySignature: string,
  directionNote: string,
) {
  const rcIds = selectedRecipes.map((r) => r.id);
  const solvedAps = Array.from(
    new Set([
      "AP-001",
      "AP-004",
      "AP-009",
      "AP-010",
      "AP-013",
      "LAP-001",
      "LAP-002",
      ...selectedRecipes.flatMap((r) => r.solvesAntiPatterns),
    ]),
  );

  const chatgptBrief = [
    "【音楽・歌詞制作依頼（100%ローカル再現・Editable-First・自律ブラッシュアップ用）】",
    "- 参照憲法: CHATGPT_PRODUCTION_BRIEF.md（外部焼き込み音源禁止・MIDI+ステムWAV+beat_sheet.json必須）",
    `- 適用レシピID: ${rcIds.length > 0 ? rcIds.join(", ") : "RC-ARR-001, RC-MIX-001, RC-MST-001"}`,
    `- 回避アンチパターンID: ${solvedAps.join(", ")}`,
    `- 基本スペック: ${bpm} BPM / Key: ${keySignature}`,
    `- 企画・方向性メモ: ${directionNote || "キャッチーな主旋律と機能的な和声スパイス、明確なセクション落差を持つ楽曲"}`,
    "",
    "【採用レシピ実装要件】",
    ...selectedRecipes.map(
      (r, idx) =>
        `${idx + 1}. [${r.id}] ${r.title}\n   - 設計図: ${r.abstractBlueprint}\n   - ローカル音源チェーン: ${r.localChainSummary}\n   - 指示: ${r.promptSnippet}`,
    ),
  ].join("\n");

  const aceSeedPrompt = [
    `[ACE-Music-V1-Flash 15-20s Seed Prompt | ${bpm} BPM | ${keySignature}]`,
    `Style: tight groove, clear section contrast, organic + synth hybrid layering.`,
    ...selectedRecipes.map((r) => `- ${r.title}: ${r.abstractBlueprint}`),
    "Note: 完成マスターへのACE音声混入は禁止。選定後にUVR6+MIDI抽出で100%ローカル音源へ再構築すること。",
  ].join("\n");

  const dawSkeleton = {
    schema_version: "sc_av_project_skeleton_v1",
    bpm,
    key: keySignature,
    applied_recipes: rcIds,
    avoid_anti_patterns: solvedAps,
    quality_gates: {
      chorus_short_term_lufs_target: -9.5,
      chorus_crest_db_min: 8.5,
      true_peak_dbtp_max: -1.0,
      accompaniment_mean_midi_range: [54, 66],
      outro_ring_out_sec_min: 1.5,
      min_rubric_score_for_delivery: scoreToRating(80),
    },
    recipe_blueprints: selectedRecipes.map((r) => ({
      id: r.id,
      title: r.title,
      blueprint: r.abstractBlueprint,
      local_chain: r.localChainSummary,
    })),
  };

  return {
    chatgptBrief,
    aceSeedPrompt,
    dawSkeletonJson: JSON.stringify(dawSkeleton, null, 2),
  };
}
