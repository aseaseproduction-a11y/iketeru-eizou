import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useRoute } from "wouter";
import VideoModal from "@/components/VideoModal";
import { useVideos } from "@/hooks/useVideos";
import type { Video } from "@/lib/types";
import {
  buildProductionBriefOutput,
  buildYoutubeEmbedWithStart,
  COMPOSITION_AXIS_LABELS,
  getRankBadgeClass,
  LYRIC_ANTI_PATTERNS,
  LYRIC_TECHNIQUE_LABELS,
  LYRICS_AXIS_LABELS,
  parseAnalysisChapters,
  PRODUCTION_AXIS_LABELS,
  SECTION_TYPE_COLORS,
  SECTION_TYPE_LABELS,
  type AntiPatternCard,
  type CompositionAxes,
  type LyricTechniqueType,
  type LyricsAxes,
  type MusicRecipeCard,
  type MusicTrackRecord,
  type ProductionAxes,
  type SectionType,
} from "@/lib/musicPortal";

interface PublicMusicBundle {
  generatedAt: string;
  policyNote: string;
  tracks: MusicTrackRecord[];
  recipes: MusicRecipeCard[];
  musicAntiPatterns: AntiPatternCard[];
}

const EMPTY_BUNDLE: PublicMusicBundle = {
  generatedAt: "",
  policyNote: "",
  tracks: [],
  recipes: [],
  musicAntiPatterns: [],
};

function VowelPills({ skeleton }: { skeleton: string }) {
  const tokens = (skeleton || "")
    .split("-")
    .map((s) => s.trim())
    .filter(Boolean);
  if (tokens.length === 0) {
    return <span className="text-xs text-zinc-500">—</span>;
  }
  const colorMap: Record<string, string> = {
    a: "bg-rose-500/20 text-rose-200 border-rose-400/40",
    i: "bg-sky-500/20 text-sky-200 border-sky-400/40",
    u: "bg-indigo-500/20 text-indigo-200 border-indigo-400/40",
    e: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
    o: "bg-amber-500/20 text-amber-200 border-amber-400/40",
    N: "bg-zinc-600/30 text-zinc-200 border-zinc-400/40",
    Q: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40",
  };
  return (
    <div className="flex flex-wrap gap-1">
      {tokens.map((tok, i) => (
        <span
          key={`${tok}-${i}`}
          className={`inline-flex items-center justify-center min-w-[22px] px-1.5 py-0.5 text-[11px] font-mono rounded border ${
            colorMap[tok] || "bg-zinc-700/40 text-zinc-200 border-zinc-500/30"
          }`}
        >
          {tok}
        </span>
      ))}
    </div>
  );
}

function ScoreMiniBar({
  label,
  score,
  max = 100,
}: {
  label: string;
  score: number | null;
  max?: number;
}) {
  const pct = score === null ? 0 : Math.max(0, Math.min(100, (score / max) * 100));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-zinc-300">
        <span>{label}</span>
        <span className="font-mono text-zinc-100">
          {score === null ? "INST" : `${score}/${max}`}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
        {score !== null && (
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500/80 to-amber-400/85"
            style={{ width: `${pct}%` }}
          />
        )}
      </div>
    </div>
  );
}

export default function MusicPortalPage() {
  const [location, setLocation] = useLocation();
  const [isTrackDetail, detailParams] = useRoute("/music/:trackId");
  const { allVideos } = useVideos();

  const [bundle, setBundle] = useState<PublicMusicBundle>(EMPTY_BUNDLE);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters for /music
  const [query, setQuery] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [rankBandFilter, setRankBandFilter] = useState<string>("ALL");
  const [vocalFilter, setVocalFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<string>("overall");

  // Filters for /sections
  const [sectionTypeFilter, setSectionTypeFilter] = useState<string>("ALL");
  const [sectionQuery, setSectionQuery] = useState<string>("");
  const [sectionOnlyHighRank, setSectionOnlyHighRank] = useState<boolean>(false);

  // Filters for /lyrics
  const [lyricTechFilter, setLyricTechFilter] = useState<string>("ALL");
  const [minMoraFilter, setMinMoraFilter] = useState<number>(0);
  const [lyricQuery, setLyricQuery] = useState<string>("");

  // Filters & mixer state for /music/recipes
  const [recipeStatusFilter, setRecipeStatusFilter] = useState<string>("ALL");
  const [recipeDomainFilter, setRecipeDomainFilter] = useState<string>("ALL");
  const [selectedRecipeIds, setSelectedRecipeIds] = useState<string[]>([
    "RC-ARR-001",
    "RC-BRK-001",
    "RC-MIX-001",
  ]);
  const [builderBpm, setBuilderBpm] = useState<number>(142);
  const [builderKey, setBuilderKey] = useState<string>("F minor");
  const [builderNote, setBuilderNote] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Active seek time for detail / inline preview
  const [activeSeekSec, setActiveSeekSec] = useState<number>(0);
  const [inlinePreview, setInlinePreview] = useState<{
    track: MusicTrackRecord;
    startSec: number;
    caption: string;
  } | null>(null);

  // One-way MV modal (Music -> VideoModal only; zero reverse links on main site)
  const [mvModalVideo, setMvModalVideo] = useState<Video | null>(null);
  const [mvModalStartSec, setMvModalStartSec] = useState<number | undefined>(undefined);

  // Inject <meta name="robots" content="noindex, nofollow"> while on direct-link music portal
  useEffect(() => {
    const prevTitle = document.title;
    document.title = "イケてる音楽・歌詞 分析データベース（直リンク専用）";
    let meta = document.querySelector('meta[data-ik-music-noindex="1"]') as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      meta.content = "noindex, nofollow";
      meta.setAttribute("data-ik-music-noindex", "1");
      document.head.appendChild(meta);
    }
    return () => {
      document.title = prevTitle;
      meta?.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/music-data/portal_bundle.json")
      .then((r) => (r.ok ? r.json() : EMPTY_BUNDLE))
      .then((data: PublicMusicBundle) => {
        if (active) {
          setBundle({
            generatedAt: data.generatedAt || "",
            policyNote: data.policyNote || "",
            tracks: Array.isArray(data.tracks) ? data.tracks : [],
            recipes: Array.isArray(data.recipes) ? data.recipes : [],
            musicAntiPatterns: Array.isArray(data.musicAntiPatterns)
              ? data.musicAntiPatterns
              : [],
          });
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setActiveSeekSec(0);
  }, [detailParams?.trackId]);

  const videosById = useMemo(
    () => new Map<string, Video>(allVideos.map((v) => [v.id, v])),
    [allVideos],
  );

  const openOneWayMvAnalysis = (linkedVideoId?: string | null, startSec?: number) => {
    if (!linkedVideoId) return;
    const found = videosById.get(linkedVideoId);
    if (found) {
      setMvModalStartSec(startSec);
      setMvModalVideo(found);
    } else {
      window.open(`/?q=${encodeURIComponent(linkedVideoId)}`, "_blank", "noopener,noreferrer");
    }
  };

  // Determine active sub-view
  const activeTab: "music" | "detail" | "sections" | "lyrics" | "recipes" = useMemo(() => {
    if (location.startsWith("/music/recipes")) return "recipes";
    if (location.startsWith("/sections")) return "sections";
    if (location.startsWith("/lyrics")) return "lyrics";
    if (isTrackDetail && detailParams?.trackId && detailParams.trackId !== "recipes") {
      return "detail";
    }
    return "music";
  }, [location, isTrackDetail, detailParams]);

  const categories = useMemo(() => {
    const s = new Set<string>();
    bundle.tracks.forEach((t) => {
      if (t.categoryLabel) s.add(t.categoryLabel);
    });
    return Array.from(s).sort();
  }, [bundle.tracks]);

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bundle.tracks
      .filter((t) => {
        if (categoryFilter !== "ALL" && t.categoryLabel !== categoryFilter) return false;
        const sc = t.scores.overallScore;
        if (rankBandFilter === "S" && sc < 90) return false;
        if (rankBandFilter === "A" && (sc < 78 || sc >= 90)) return false;
        if (rankBandFilter === "A_PLUS_ALL" && sc < 78) return false;
        if (rankBandFilter === "B" && (sc < 63 || sc >= 78)) return false;
        if (rankBandFilter === "C_LOW" && sc >= 63) return false;
        if (vocalFilter === "VOCAL" && t.isInstrumental) return false;
        if (vocalFilter === "INST" && !t.isInstrumental) return false;
        if (!q) return true;
        const hay = [
          t.title,
          t.artist,
          t.categoryLabel,
          t.intentionJudgment,
          t.measurements?.estimated_key || "",
          t.groundTruthVerification?.chords?.verified_sounding_key || "",
          t.groundTruthVerification?.chords?.opening_roman_progression || "",
          t.groundTruthVerification?.chords?.mid_chorus_roman_progression || "",
          t.analysisMarkdown,
          ...t.sectionRows.map((s) => `${s.chordRomanSummary} ${s.arrangementAndGrooveNote}`),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (sortBy === "composition") return b.scores.compositionScore - a.scores.compositionScore;
        if (sortBy === "production") return b.scores.productionScore - a.scores.productionScore;
        if (sortBy === "lyrics") return (b.scores.lyricsScore ?? -1) - (a.scores.lyricsScore ?? -1);
        if (sortBy === "bpm") {
          return (b.measurements?.estimated_bpm ?? 0) - (a.measurements?.estimated_bpm ?? 0);
        }
        return b.scores.overallScore - a.scores.overallScore;
      });
  }, [bundle.tracks, query, categoryFilter, rankBandFilter, vocalFilter, sortBy]);

  const allSectionItems = useMemo(() => {
    const q = sectionQuery.trim().toLowerCase();
    const out: Array<{ track: MusicTrackRecord; sec: MusicTrackRecord["sectionRows"][number] }> = [];
    for (const track of bundle.tracks) {
      if (sectionOnlyHighRank && track.scores.overallScore < 78) continue;
      for (const sec of track.sectionRows) {
        if (sectionTypeFilter !== "ALL" && sec.sectionType !== sectionTypeFilter) continue;
        if (q) {
          const hay = [
            track.title,
            track.artist,
            sec.sectionTitle,
            sec.chordRomanSummary,
            sec.arrangementAndGrooveNote,
            sec.lyricFunctionNote,
            ...(sec.keywords || []),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }
        out.push({ track, sec });
      }
    }
    return out.sort((a, b) => b.track.scores.overallScore - a.track.scores.overallScore);
  }, [bundle.tracks, sectionTypeFilter, sectionQuery, sectionOnlyHighRank]);

  const allLyricItems = useMemo(() => {
    const q = lyricQuery.trim().toLowerCase();
    const out: Array<{ track: MusicTrackRecord; pat: MusicTrackRecord["lyricPatterns"][number] }> = [];
    for (const track of bundle.tracks) {
      for (const pat of track.lyricPatterns || []) {
        if (lyricTechFilter !== "ALL" && pat.techniqueType !== lyricTechFilter) continue;
        if (pat.matchedMoraCount < minMoraFilter) continue;
        if (q) {
          const hay = [
            track.title,
            track.artist,
            pat.vowelSkeleton,
            pat.beatLanding,
            pat.vocabularyGapType,
            pat.structuralExplanation,
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }
        out.push({ track, pat });
      }
    }
    return out.sort(
      (a, b) =>
        b.pat.matchedMoraCount - a.pat.matchedMoraCount ||
        b.track.scores.overallScore - a.track.scores.overallScore,
    );
  }, [bundle.tracks, lyricTechFilter, minMoraFilter, lyricQuery]);

  const filteredRecipes = useMemo(() => {
    return bundle.recipes.filter((r) => {
      if (recipeStatusFilter !== "ALL" && r.status !== recipeStatusFilter) return false;
      if (recipeDomainFilter !== "ALL" && r.domain !== recipeDomainFilter) return false;
      return true;
    });
  }, [bundle.recipes, recipeStatusFilter, recipeDomainFilter]);

  const selectedRecipeCards = useMemo(
    () => bundle.recipes.filter((r) => selectedRecipeIds.includes(r.id)),
    [bundle.recipes, selectedRecipeIds],
  );

  const briefOutputs = useMemo(
    () =>
      buildProductionBriefOutput(
        selectedRecipeCards,
        builderBpm,
        builderKey,
        builderNote,
      ),
    [selectedRecipeCards, builderBpm, builderKey, builderNote],
  );

  const detailTrack = useMemo(() => {
    if (activeTab !== "detail" || !detailParams?.trackId) return null;
    const decoded = decodeURIComponent(detailParams.trackId);
    return bundle.tracks.find((t) => t.trackId === decoded) || null;
  }, [activeTab, detailParams, bundle.tracks]);

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const toggleRecipeInBuilder = (id: string) => {
    setSelectedRecipeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const highRankCount = useMemo(
    () => bundle.tracks.filter((t) => t.scores.overallScore >= 78).length,
    [bundle.tracks],
  );
  const avgScore = useMemo(() => {
    if (bundle.tracks.length === 0) return 0;
    const sum = bundle.tracks.reduce((acc, t) => acc + t.scores.overallScore, 0);
    return Math.round((sum / bundle.tracks.length) * 10) / 10;
  }, [bundle.tracks]);

  return (
    <div className="min-h-screen bg-[oklch(0.10_0.005_285)] text-zinc-100">
      {/* 直リンク専用ヘッダー（既存のイケてる映像・モーション・デザイン側にはリンクを一切露出しない） */}
      <header className="sticky top-0 z-40 bg-[oklch(0.10_0.005_285/0.95)] backdrop-blur-xl border-b border-white/[0.08]">
        <div className="ikBar">
          <span className="ikMark" title="Iketeru Music & Lyrics (Direct-Link Portal)">
            IM
          </span>
          <nav className="ikNav" aria-label="音楽・歌詞サブポータル移動">
            <a
              href="/music"
              aria-current={activeTab === "music" || activeTab === "detail" ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                setLocation("/music");
              }}
            >
              イケてる音楽
            </a>
            <a
              href="/sections"
              aria-current={activeTab === "sections" ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                setLocation("/sections");
              }}
            >
              セクション検索
            </a>
            <a
              href="/lyrics"
              aria-current={activeTab === "lyrics" ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                setLocation("/lyrics");
              }}
            >
              イケてる歌詞
            </a>
            <a
              href="/music/recipes"
              aria-current={activeTab === "recipes" ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                setLocation("/music/recipes");
              }}
            >
              レシピ＆制作調合 ({selectedRecipeIds.length})
            </a>
          </nav>
          <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded text-[11px] font-medium bg-white/[0.06] text-zinc-400 border border-white/[0.08]">
            直リンク専用・生歌詞非掲載
          </span>
        </div>
      </header>

      <main className="container py-6 space-y-6">
        {loading ? (
          <div className="py-20 text-center text-sm text-zinc-400">
            音楽・歌詞の分析データを読み込み中...
          </div>
        ) : (
          <>
            {/* ==================== 1. /music 一覧・相対ランキング ==================== */}
            {activeTab === "music" && (
              <div className="space-y-6">
                {/* KPI サマリーバー (DT-001: 余白と細線による階層分離) */}
                <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-5 border-b border-white/[0.08]">
                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                    <div className="text-xs text-zinc-400">収録・実測解剖曲数</div>
                    <div className="mt-1 text-2xl font-bold tracking-tight text-zinc-100">
                      {bundle.tracks.length}
                      <span className="ml-1 text-xs font-normal text-zinc-400">曲</span>
                    </div>
                  </div>
                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                    <div className="text-xs text-zinc-400">優良リファレンス（A- / 78点以上）</div>
                    <div className="mt-1 text-2xl font-bold tracking-tight text-emerald-300">
                      {highRankCount}
                      <span className="ml-1 text-xs font-normal text-zinc-400">曲</span>
                    </div>
                  </div>
                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                    <div className="text-xs text-zinc-400">全体平均クラフト点（商業中央=75）</div>
                    <div className="mt-1 text-2xl font-bold tracking-tight text-zinc-100">
                      {avgScore}
                      <span className="ml-1 text-xs font-normal text-zinc-400">/ 100</span>
                    </div>
                  </div>
                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                    <div className="text-xs text-zinc-400">利用可能レシピ（確定＋候補）</div>
                    <div className="mt-1 text-2xl font-bold tracking-tight text-amber-300">
                      {bundle.recipes.length}
                      <span className="ml-1 text-xs font-normal text-zinc-400">件</span>
                    </div>
                  </div>
                </section>

                {/* 検索＆多軸フィルタ */}
                <section className="space-y-3 p-4 rounded-xl bg-white/[0.025] border border-white/[0.08]">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-5">
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="曲名・アーティスト・コード度数(IVmaj7)・技法キーワードで検索..."
                        className="w-full px-3.5 py-2 text-sm rounded-lg bg-black/40 border border-white/[0.12] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-rose-400/70"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <select
                        value={rankBandFilter}
                        onChange={(e) => setRankBandFilter(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-black/40 border border-white/[0.12] text-zinc-200"
                      >
                        <option value="ALL">全ランク帯</option>
                        <option value="S">S帯のみ (90–100点)</option>
                        <option value="A_PLUS_ALL">A-以上すべて (78点+)</option>
                        <option value="A">A帯のみ (78–89点)</option>
                        <option value="B">B帯 (63–77点)</option>
                        <option value="C_LOW">C帯以下 (62点以下)</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <select
                        value={vocalFilter}
                        onChange={(e) => setVocalFilter(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-black/40 border border-white/[0.12] text-zinc-200"
                      >
                        <option value="ALL">歌もの＋インスト</option>
                        <option value="VOCAL">歌もの（歌詞あり）</option>
                        <option value="INST">インストのみ</option>
                      </select>
                    </div>
                    <div className="md:col-span-3">
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-black/40 border border-white/[0.12] text-zinc-200"
                      >
                        <option value="overall">並び順: 客観総合スコア</option>
                        <option value="composition">並び順: ①作曲・編曲点</option>
                        <option value="production">並び順: ②サウンド技術点</option>
                        <option value="lyrics">並び順: ③歌詞クラフト点</option>
                        <option value="bpm">並び順: 実測BPM（高速順）</option>
                      </select>
                    </div>
                  </div>

                  {/* カテゴリピル */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter("ALL")}
                      className={`px-2.5 py-1 text-xs rounded-md border transition ${
                        categoryFilter === "ALL"
                          ? "bg-rose-500/20 text-rose-200 border-rose-400/50"
                          : "bg-white/[0.03] text-zinc-400 border-white/[0.08] hover:text-zinc-200"
                      }`}
                    >
                      すべて ({bundle.tracks.length})
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-2.5 py-1 text-xs rounded-md border transition ${
                          categoryFilter === cat
                            ? "bg-rose-500/20 text-rose-200 border-rose-400/50"
                            : "bg-white/[0.03] text-zinc-400 border-white/[0.08] hover:text-zinc-200"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </section>

                {/* 楽曲カードグリッド */}
                <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredTracks.map((track) => (
                    <article
                      key={track.trackId}
                      className="flex flex-col rounded-xl bg-[oklch(0.14_0.005_285)] border border-white/[0.08] overflow-hidden hover:border-white/[0.18] transition"
                    >
                      {/* サムネイル + DT-003 視認性グラデーションスクリム */}
                      <div
                        className="relative aspect-video bg-black/60 cursor-pointer group"
                        onClick={() =>
                          setLocation(`/music/${encodeURIComponent(track.trackId)}`)
                        }
                      >
                        {track.thumbnail ? (
                          <img
                            src={track.thumbnail}
                            alt={track.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                            NO THUMBNAIL
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/15" />

                        {/* 左上: 客観15段階ランク + 100点スコア */}
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <span
                            className={`px-2.5 py-0.5 text-sm font-extrabold rounded border backdrop-blur-md ${getRankBadgeClass(
                              track.scores.overallRank,
                            )}`}
                          >
                            {track.scores.overallRank}
                          </span>
                          <span className="px-2 py-0.5 text-xs font-mono font-semibold rounded bg-black/75 text-zinc-100 border border-white/15">
                            {track.scores.overallScore}点
                          </span>
                        </div>

                        {/* 右上: 実測尺 + BPM + Key */}
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 text-[11px] font-mono">
                          {track.measurements?.estimated_bpm && (
                            <span className="px-1.5 py-0.5 rounded bg-black/75 text-zinc-200 border border-white/10">
                              {Math.round(track.measurements.estimated_bpm)} BPM
                            </span>
                          )}
                          {track.measurements?.duration_mmss && (
                            <span className="px-1.5 py-0.5 rounded bg-black/75 text-zinc-300 border border-white/10">
                              {track.measurements.duration_mmss}
                            </span>
                          )}
                        </div>

                        {/* 下部スクリム上タイトル */}
                        <div className="absolute bottom-2.5 left-3 right-3">
                          <div className="text-[11px] text-zinc-300 truncate">
                            {track.artist}
                          </div>
                          <h2 className="text-base font-bold text-white leading-snug line-clamp-1">
                            {track.title}
                          </h2>
                        </div>
                      </div>

                      {/* カード本文 */}
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3.5">
                        <div className="space-y-3">
                          {/* タグ・注意バッジ列 */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {track.categoryLabel && (
                              <span className="px-2 py-0.5 rounded bg-white/[0.06] text-zinc-200 border border-white/[0.08]">
                                {track.categoryLabel}
                              </span>
                            )}
                            {track.measurements?.estimated_key && (
                              <span className="px-2 py-0.5 rounded font-mono bg-white/[0.04] text-zinc-300 border border-white/[0.07]">
                                {track.measurements.estimated_key}
                              </span>
                            )}
                            {track.measurements?.integrated_lufs !== undefined && (
                              <span className="px-2 py-0.5 rounded font-mono bg-white/[0.04] text-zinc-300 border border-white/[0.07]">
                                {track.measurements.integrated_lufs} LUFS
                              </span>
                            )}
                            {track.isInstrumental ? (
                              <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/35">
                                インスト楽曲
                              </span>
                            ) : track.groundTruthVerification?.lyrics?.verified ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-400/40">
                                ✓ 正本歌詞検索×音声照合済
                              </span>
                            ) : track.lyricsSourceType === "faster_whisper_auto" ? (
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/40">
                                【自動聞き取り・要確認】
                              </span>
                            ) : track.lyricsSourceType === "whisper_insufficient_excluded" ? (
                              <span className="px-2 py-0.5 rounded bg-zinc-700/60 text-zinc-300 border border-zinc-500/40">
                                【歌詞聞き取り除外・音響のみ評価】
                              </span>
                            ) : null}
                            {track.groundTruthVerification?.chords?.verified && (
                              <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-200 border border-indigo-400/40">
                                ✓ コード譜×実音照合済
                                {track.groundTruthVerification.chords.audio_cosine_similarity
                                  ? ` (${Math.round(
                                      track.groundTruthVerification.chords.audio_cosine_similarity *
                                        100,
                                    )}%)`
                                  : ""}
                              </span>
                            )}
                          </div>

                          {/* 3部門スコアバー */}
                          <div className="space-y-2 pt-1">
                            <ScoreMiniBar
                              label="① 作曲・編曲クラフト"
                              score={track.scores.compositionScore}
                            />
                            <ScoreMiniBar
                              label="② サウンド・ミックス技術"
                              score={track.scores.productionScore}
                            />
                            <ScoreMiniBar
                              label="③ 歌詞・韻律クラフト"
                              score={track.scores.lyricsScore}
                            />
                          </div>
                        </div>

                        {/* アクションフッター（音楽側からMVへの片方向リンクのみ） */}
                        <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setLocation(`/music/${encodeURIComponent(track.trackId)}`)
                            }
                            className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500/20 text-rose-100 border border-rose-400/40 hover:bg-rose-500/30 transition text-center"
                          >
                            11章解剖・試聴を開く →
                          </button>
                          {track.linkedVideoId && (
                            <button
                              type="button"
                              onClick={() => openOneWayMvAnalysis(track.linkedVideoId, 0)}
                              className="px-2.5 py-1.5 text-xs rounded-lg bg-white/[0.05] text-zinc-300 border border-white/[0.10] hover:bg-white/[0.10] transition whitespace-nowrap"
                              title="対応するイケてる映像のMV分析を片方向参照で開く"
                            >
                              🎬 MV分析
                              {track.linkedVideoRank ? ` (${track.linkedVideoRank})` : ""}
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </section>
              </div>
            )}

            {/* ==================== 2. /music/:trackId 詳細11章解剖 ==================== */}
            {activeTab === "detail" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setLocation("/music")}
                    className="px-3 py-1.5 text-xs rounded-lg bg-white/[0.05] text-zinc-300 border border-white/[0.10] hover:text-white"
                  >
                    ← 楽曲ランキング一覧へ戻る
                  </button>
                  {detailTrack?.linkedVideoId && (
                    <button
                      type="button"
                      onClick={() =>
                        openOneWayMvAnalysis(detailTrack.linkedVideoId, activeSeekSec)
                      }
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/[0.06] text-amber-200 border border-amber-400/35 hover:bg-white/[0.12]"
                    >
                      🎬 この曲のMV映像解剖を開く（現在秒数を引き継ぎ）
                    </button>
                  )}
                </div>

                {!detailTrack ? (
                  <div className="p-12 text-center rounded-xl bg-white/[0.03] border border-white/[0.08] text-sm text-zinc-400">
                    該当する楽曲IDが見つかりませんでした。
                  </div>
                ) : (
                  <>
                    {/* 上段2カラム: 公式埋め込みプレイヤー + スコア＆音響テレメトリ */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* 左: プレイヤー & セクションタイムライン */}
                      <div className="lg:col-span-7 space-y-4">
                        <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-white/[0.10]">
                          <iframe
                            key={`${detailTrack.trackId}-${activeSeekSec}`}
                            src={buildYoutubeEmbedWithStart(
                              detailTrack.embedUrl,
                              activeSeekSec,
                            )}
                            title={detailTrack.title}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>

                        {/* セクション1クリックジャンプバー */}
                        <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
                          <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>セクション構造バー（クリックで該当秒数から再生）</span>
                            <span className="font-mono">
                              現在シーク: {Math.floor(activeSeekSec / 60)}:
                              {String(Math.floor(activeSeekSec % 60)).padStart(2, "0")}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {detailTrack.sectionRows.map((sec) => (
                              <button
                                key={sec.sectionIndex}
                                type="button"
                                onClick={() => setActiveSeekSec(sec.startSec)}
                                className={`px-2.5 py-1.5 text-xs rounded-lg border transition text-left ${
                                  SECTION_TYPE_COLORS[sec.sectionType] ||
                                  "bg-zinc-800 text-zinc-200 border-zinc-600"
                                }`}
                              >
                                <div className="font-mono text-[10px] opacity-85">
                                  #{String(sec.sectionIndex).padStart(2, "0")} {sec.startMmss}–
                                  {sec.endMmss}
                                </div>
                                <div className="font-semibold">{sec.sectionTitle}</div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* 右: タイトル・総合評価・15観点内訳・実測音響 */}
                      <div className="lg:col-span-5 space-y-4">
                        <div className="p-5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-xs text-zinc-400">{detailTrack.artist}</div>
                              <h1 className="text-xl font-bold text-white leading-snug">
                                {detailTrack.title}
                              </h1>
                            </div>
                            <div className="text-right shrink-0">
                              <span
                                className={`inline-block px-3 py-1 text-lg font-black rounded-lg border ${getRankBadgeClass(
                                  detailTrack.scores.overallRank,
                                )}`}
                              >
                                {detailTrack.scores.overallRank}
                              </span>
                              <div className="mt-1 font-mono text-sm font-bold text-zinc-100">
                                {detailTrack.scores.overallScore} / 100点
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 text-xs">
                            <span className="px-2.5 py-1 rounded bg-white/[0.06] text-zinc-200 border border-white/[0.10]">
                              意図判定: {detailTrack.intentionJudgment}
                            </span>
                            {detailTrack.scores.synergyAdjustment !== 0 && (
                              <span className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-200 border border-rose-400/35">
                                シナジー補正:{" "}
                                {detailTrack.scores.synergyAdjustment > 0 ? "+" : ""}
                                {detailTrack.scores.synergyAdjustment}（
                                {detailTrack.scores.synergyRationale}）
                              </span>
                            )}
                          </div>

                          {detailTrack.groundTruthVerification && (
                            <div className="p-3.5 rounded-lg bg-black/40 border border-white/[0.10] space-y-2.5 text-xs">
                              <div className="font-semibold text-zinc-200">
                                外部正本検索 × 実音声クロス照合ステータス
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {detailTrack.groundTruthVerification.lyrics && (
                                  <span
                                    className={`px-2 py-0.5 rounded border ${
                                      detailTrack.groundTruthVerification.lyrics.verified
                                        ? "bg-emerald-500/15 text-emerald-200 border-emerald-400/40"
                                        : "bg-amber-500/15 text-amber-200 border-amber-400/40"
                                    }`}
                                  >
                                    歌詞:{" "}
                                    {detailTrack.groundTruthVerification.lyrics.badge ||
                                      detailTrack.groundTruthVerification.lyrics.status}
                                  </span>
                                )}
                                {detailTrack.groundTruthVerification.chords && (
                                  <span
                                    className={`px-2 py-0.5 rounded border ${
                                      detailTrack.groundTruthVerification.chords.verified
                                        ? "bg-indigo-500/15 text-indigo-200 border-indigo-400/40"
                                        : "bg-zinc-700/50 text-zinc-300 border-zinc-500/40"
                                    }`}
                                  >
                                    コード:{" "}
                                    {detailTrack.groundTruthVerification.chords.badge ||
                                      detailTrack.groundTruthVerification.chords.status}
                                  </span>
                                )}
                              </div>

                              {detailTrack.groundTruthVerification.chords?.verified && (
                                <div className="pt-1.5 border-t border-white/[0.07] space-y-1.5">
                                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-300 font-mono">
                                    <span>
                                      7th/テンション率:{" "}
                                      {Math.round(
                                        (detailTrack.groundTruthVerification.chords
                                          .extension_7th_tension_ratio ?? 0) * 100,
                                      )}
                                      %
                                    </span>
                                    <span>
                                      ノンダイアトニック率:{" "}
                                      {Math.round(
                                        (detailTrack.groundTruthVerification.chords
                                          .non_diatonic_spice_ratio ?? 0) * 100,
                                      )}
                                      %
                                    </span>
                                    <span>
                                      セカンダリードミナント:{" "}
                                      {detailTrack.groundTruthVerification.chords
                                        .secondary_dominant_count ?? 0}
                                      回
                                    </span>
                                    <span>
                                      m7(b5):{" "}
                                      {detailTrack.groundTruthVerification.chords
                                        .half_diminished_m7b5_count ?? 0}
                                      回
                                    </span>
                                    <span>
                                      分数コード:{" "}
                                      {detailTrack.groundTruthVerification.chords
                                        .slash_inversion_count ?? 0}
                                      回
                                    </span>
                                  </div>
                                  {detailTrack.groundTruthVerification.chords
                                    .opening_roman_progression && (
                                    <div className="text-[11px] font-mono text-amber-200/95">
                                      <span className="text-zinc-400">実音照合・冒頭度数進行: </span>
                                      {
                                        detailTrack.groundTruthVerification.chords
                                          .opening_roman_progression
                                      }
                                    </div>
                                  )}
                                  {detailTrack.groundTruthVerification.chords
                                    .mid_chorus_roman_progression && (
                                    <div className="text-[11px] font-mono text-rose-200/95">
                                      <span className="text-zinc-400">実音照合・中盤/サビ進行: </span>
                                      {
                                        detailTrack.groundTruthVerification.chords
                                          .mid_chorus_roman_progression
                                      }
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {!detailTrack.groundTruthVerification?.lyrics?.verified &&
                            detailTrack.lyricsSourceType === "faster_whisper_auto" && (
                              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-400/40 text-xs text-amber-200">
                                <strong>【自動聞き取り・要確認】</strong>{" "}
                                本曲は外部歌詞DB未収録のため、ローカル faster-whisper（4項目品質ゲート通過済）自動文字起こしに基づいています。公開画面には生歌詞を一切表示せず、聞き取り不確かな箇所の断定採点は除外しています。
                              </div>
                            )}
                          {!detailTrack.groundTruthVerification?.lyrics?.verified &&
                            detailTrack.lyricsSourceType === "whisper_insufficient_excluded" && (
                              <div className="p-3 rounded-lg bg-zinc-800/80 border border-zinc-500/40 text-xs text-zinc-200">
                                <strong>【歌詞自動聞き取り精度不足・音響のみ評価】</strong>{" "}
                                外部歌詞DB未収録かつ自動文字起こしが品質基準（行数・信頼度・音韻数・文字化けゼロ）に未達のため、誤認採点を防ぐ Fail-Closed ルールにより歌詞スコアおよび LR-* レシピ抽出を除外し、音響2部門のみで客観評価しています。
                              </div>
                            )}

                          {/* 物理音響テレメトリ */}
                          <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                            <div className="text-xs font-semibold text-zinc-300">
                              Python物理音響・ラウドネス実測値（幻覚防止アンカー）
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div className="p-2 rounded bg-black/35 border border-white/[0.06]">
                                <div className="text-[10px] text-zinc-400">BPM / 推定Key</div>
                                <div className="font-mono text-zinc-100">
                                  {detailTrack.measurements?.estimated_bpm ?? "—"} /{" "}
                                  {detailTrack.measurements?.estimated_key ?? "—"}
                                </div>
                              </div>
                              <div className="p-2 rounded bg-black/35 border border-white/[0.06]">
                                <div className="text-[10px] text-zinc-400">
                                  全体音圧 / 区間差
                                </div>
                                <div className="font-mono text-zinc-100">
                                  {detailTrack.measurements?.integrated_lufs ?? "—"} LUFS (Δ
                                  {detailTrack.measurements?.short_term_lufs_delta ?? "—"})
                                </div>
                              </div>
                              <div className="p-2 rounded bg-black/35 border border-white/[0.06]">
                                <div className="text-[10px] text-zinc-400">
                                  Crest(抑揚) / 相関
                                </div>
                                <div className="font-mono text-zinc-100">
                                  {detailTrack.measurements?.crest_factor_db ?? "—"}dB /{" "}
                                  {detailTrack.measurements?.stereo_correlation ?? "—"}
                                </div>
                              </div>
                            </div>

                            {/* 6帯域エネルギー分布 */}
                            {detailTrack.measurements?.band_energy_pct && (
                              <div className="grid grid-cols-6 gap-1 pt-1 text-[10px] font-mono text-center">
                                {[
                                  [
                                    "Sub",
                                    detailTrack.measurements.band_energy_pct.sub_20_90_pct,
                                  ],
                                  [
                                    "Low",
                                    detailTrack.measurements.band_energy_pct.low_90_250_pct,
                                  ],
                                  [
                                    "LMid",
                                    detailTrack.measurements.band_energy_pct
                                      .low_mid_250_800_pct,
                                  ],
                                  [
                                    "Mid",
                                    detailTrack.measurements.band_energy_pct
                                      .mid_800_2500_pct,
                                  ],
                                  [
                                    "HMid",
                                    detailTrack.measurements.band_energy_pct
                                      .hi_mid_2500_8000_pct,
                                  ],
                                  [
                                    "Air",
                                    detailTrack.measurements.band_energy_pct
                                      .air_8000_20000_pct,
                                  ],
                                ].map(([lbl, val]) => (
                                  <div
                                    key={String(lbl)}
                                    className="p-1.5 rounded bg-black/30 border border-white/[0.06]"
                                  >
                                    <div className="text-zinc-400">{lbl}</div>
                                    <div className="text-zinc-100">{val ?? 0}%</div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 3部門 x 5観点ルーブリック内訳 */}
                        <div className="p-5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-4">
                          <h2 className="text-sm font-bold text-zinc-100">
                            客観ルーブリック 15観点内訳（各20点満点）
                          </h2>
                          <div className="space-y-3">
                            <div className="text-xs font-semibold text-rose-300">
                              ① 作曲・編曲 ({detailTrack.scores.compositionScore}/100)
                            </div>
                            {(
                              Object.keys(
                                COMPOSITION_AXIS_LABELS,
                              ) as Array<keyof CompositionAxes>
                            ).map((k) => (
                              <ScoreMiniBar
                                key={k}
                                label={COMPOSITION_AXIS_LABELS[k]}
                                score={detailTrack.scores.compositionAxes[k]}
                                max={20}
                              />
                            ))}

                            <div className="pt-2 text-xs font-semibold text-sky-300">
                              ② サウンド技術 ({detailTrack.scores.productionScore}/100)
                            </div>
                            {(
                              Object.keys(
                                PRODUCTION_AXIS_LABELS,
                              ) as Array<keyof ProductionAxes>
                            ).map((k) => (
                              <ScoreMiniBar
                                key={k}
                                label={PRODUCTION_AXIS_LABELS[k]}
                                score={detailTrack.scores.productionAxes[k]}
                                max={20}
                              />
                            ))}

                            {detailTrack.scores.lyricsAxes && (
                              <>
                                <div className="pt-2 text-xs font-semibold text-emerald-300">
                                  ③ 歌詞・韻律クラフト ({detailTrack.scores.lyricsScore}/100)
                                </div>
                                {(
                                  Object.keys(LYRICS_AXIS_LABELS) as Array<keyof LyricsAxes>
                                ).map((k) => (
                                  <ScoreMiniBar
                                    key={k}
                                    label={LYRICS_AXIS_LABELS[k]}
                                    score={detailTrack.scores.lyricsAxes![k]}
                                    max={20}
                                  />
                                ))}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 時系列セクション＆機能度数テーブル */}
                    <section className="p-5 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-3">
                      <h2 className="text-base font-bold text-white">
                        時系列セクション・コード機能・歌詞役割テーブル（クリックで頭出し再生）
                      </h2>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-white/[0.10] text-zinc-400">
                              <th className="py-2 pr-3">時刻</th>
                              <th className="py-2 pr-3">区分</th>
                              <th className="py-2 pr-3">機能コード度数</th>
                              <th className="py-2 pr-3">編曲・グルーヴ設計</th>
                              <th className="py-2">歌詞・物語上の役割</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {detailTrack.sectionRows.map((sec) => (
                              <tr
                                key={sec.sectionIndex}
                                onClick={() => setActiveSeekSec(sec.startSec)}
                                className="hover:bg-white/[0.04] cursor-pointer transition"
                              >
                                <td className="py-2.5 pr-3 font-mono text-rose-300 whitespace-nowrap">
                                  ▶ {sec.startMmss}–{sec.endMmss}
                                </td>
                                <td className="py-2.5 pr-3 whitespace-nowrap">
                                  <span
                                    className={`px-2 py-0.5 rounded border text-[11px] ${
                                      SECTION_TYPE_COLORS[sec.sectionType] || ""
                                    }`}
                                  >
                                    {sec.sectionTitle}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-3 font-mono text-amber-200">
                                  {sec.chordRomanSummary}
                                </td>
                                <td className="py-2.5 pr-3 text-zinc-200">
                                  {sec.arrangementAndGrooveNote}
                                </td>
                                <td className="py-2.5 text-zinc-300">
                                  {sec.lyricFunctionNote}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>

                    {/* 韻律・母音骨格パターン & 抽出クラフトレシピ */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <section className="p-5 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-3">
                        <h2 className="text-base font-bold text-white">
                          歌詞ライム・母音骨格・譜割り解析（生歌詞非掲載）
                        </h2>
                        {detailTrack.lyricPatterns.length === 0 ? (
                          <p className="text-xs text-zinc-400">
                            インスト曲、または特筆すべきライム構造レコードなし。
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {detailTrack.lyricPatterns.map((pat) => (
                              <div
                                key={pat.patternIndex}
                                className="p-3.5 rounded-lg bg-black/35 border border-white/[0.07] space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-emerald-500/15 text-emerald-200 border border-emerald-400/35">
                                    {LYRIC_TECHNIQUE_LABELS[pat.techniqueType] ||
                                      pat.techniqueType}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setActiveSeekSec(pat.timestampSec)}
                                    className="text-xs font-mono text-rose-300 hover:underline"
                                  >
                                    ▶ {Math.floor(pat.timestampSec / 60)}:
                                    {String(Math.floor(pat.timestampSec % 60)).padStart(
                                      2,
                                      "0",
                                    )}{" "}
                                    ({pat.matchedMoraCount}モーラ一致)
                                  </button>
                                </div>
                                <VowelPills skeleton={pat.vowelSkeleton} />
                                <div className="text-[11px] text-zinc-400">
                                  着地拍: <span className="text-zinc-200">{pat.beatLanding}</span>{" "}
                                  ／ 語彙構造:{" "}
                                  <span className="text-zinc-200">
                                    {pat.vocabularyGapType}
                                  </span>
                                </div>
                                <p className="text-xs text-zinc-200 leading-relaxed">
                                  {pat.structuralExplanation}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>

                      <section className="p-5 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-3">
                        <h2 className="text-base font-bold text-white">
                          この曲から抽出された制作レシピ候補（RC-* / LR-*）
                        </h2>
                        {detailTrack.recipeCandidates.length === 0 ? (
                          <p className="text-xs text-zinc-400">
                            レシピ昇格基準（A- / 78点以上）未満のためレシピ抽出対象外。
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {detailTrack.recipeCandidates.map((rc, i) => (
                              <div
                                key={`${rc.suggestedIdPrefix}-${i}`}
                                className="p-3.5 rounded-lg bg-black/35 border border-white/[0.07] space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="px-2 py-0.5 text-[11px] font-mono font-bold rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                                    {rc.suggestedIdPrefix}（候補知見）
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setActiveSeekSec(rc.evidenceStartSec)}
                                    className="text-xs font-mono text-rose-300 hover:underline"
                                  >
                                    ▶ 根拠区間 {Math.floor(rc.evidenceStartSec)}s–
                                    {Math.floor(rc.evidenceEndSec)}s
                                  </button>
                                </div>
                                <div className="text-sm font-bold text-zinc-100">
                                  {rc.title}
                                </div>
                                <p className="text-xs text-zinc-300">{rc.whyItWorks}</p>
                                <div className="p-2 rounded bg-white/[0.03] text-[11px] text-zinc-200 font-mono">
                                  設計図: {rc.abstractBlueprint}
                                </div>
                                <div className="text-[11px] text-zinc-400">
                                  ローカル再現チェーン:{" "}
                                  <span className="text-zinc-200">
                                    {rc.localStudioChainHint}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    </div>

                    {/* 11章ディープ解剖本文 */}
                    <section className="space-y-3">
                      <h2 className="text-lg font-bold text-white">
                        11章ディープ解剖レポート全文
                      </h2>
                      <div className="grid grid-cols-1 gap-3">
                        {parseAnalysisChapters(detailTrack.analysisMarkdown).map((ch, idx) => (
                          <div
                            key={idx}
                            className="p-4 rounded-xl bg-white/[0.025] border border-white/[0.07] space-y-2"
                          >
                            <h3 className="text-sm font-bold text-rose-200">
                              {ch.heading}
                            </h3>
                            <div className="text-xs sm:text-sm text-zinc-200 whitespace-pre-line leading-relaxed">
                              {ch.body}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  </>
                )}
              </div>
            )}

            {/* ==================== 3. /sections セクション＆瞬間ギミック横断検索 ==================== */}
            {activeTab === "sections" && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h1 className="text-lg font-bold text-white">
                        セクション＆瞬間ギミック横断検索（{allSectionItems.length} 区間）
                      </h1>
                      <p className="text-xs text-zinc-400">
                        サビ前無音キメ、Bメロ転調、ドロップ1拍目着弾、コード度数進行を全曲から秒数指定で横断試聴できます。
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
                      <input
                        type="checkbox"
                        checked={sectionOnlyHighRank}
                        onChange={(e) => setSectionOnlyHighRank(e.target.checked)}
                      />
                      優良基準（A- / 78点以上）の楽曲のみ表示
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-7">
                      <input
                        type="text"
                        value={sectionQuery}
                        onChange={(e) => setSectionQuery(e.target.value)}
                        placeholder="例: 無音, 転調, シンコペ, IVmaj7, III7, ドロップ, ベース..."
                        className="w-full px-3.5 py-2 text-sm rounded-lg bg-black/40 border border-white/[0.12] text-zinc-100"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <select
                        value={sectionTypeFilter}
                        onChange={(e) => setSectionTypeFilter(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-black/40 border border-white/[0.12] text-zinc-200"
                      >
                        <option value="ALL">すべてのセクション種別</option>
                        {(Object.keys(SECTION_TYPE_LABELS) as SectionType[]).map((st) => (
                          <option key={st} value={st}>
                            {SECTION_TYPE_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {allSectionItems.map(({ track, sec }) => (
                    <div
                      key={`${track.trackId}-${sec.sectionIndex}`}
                      className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-2 py-0.5 text-xs font-bold rounded border ${getRankBadgeClass(
                              track.scores.overallRank,
                            )}`}
                          >
                            {track.scores.overallRank} {track.scores.overallScore}
                          </span>
                          <span className="text-xs font-semibold text-zinc-100 truncate">
                            {track.artist} — {track.title}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[11px] rounded border shrink-0 ${
                            SECTION_TYPE_COLORS[sec.sectionType] || ""
                          }`}
                        >
                          {sec.sectionTitle}
                        </span>
                      </div>

                      <div className="text-xs font-mono text-amber-200">
                        度数進行: {sec.chordRomanSummary}
                      </div>
                      <p className="text-xs text-zinc-200">{sec.arrangementAndGrooveNote}</p>
                      <p className="text-[11px] text-zinc-400">
                        歌詞役割: {sec.lyricFunctionNote}
                      </p>

                      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() =>
                            setInlinePreview({
                              track,
                              startSec: sec.startSec,
                              caption: `${track.title} [${sec.startMmss}–${sec.endMmss}] ${sec.sectionTitle}`,
                            })
                          }
                          className="px-2.5 py-1 text-xs font-mono font-semibold rounded bg-rose-500/20 text-rose-200 border border-rose-400/40 hover:bg-rose-500/30"
                        >
                          ▶ {sec.startMmss}–{sec.endMmss} をその場で試聴
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setLocation(`/music/${encodeURIComponent(track.trackId)}`)
                          }
                          className="text-xs text-zinc-400 hover:text-zinc-100"
                        >
                          全11章を見る →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== 4. /lyrics イケてる歌詞・ライム＆世界観図鑑 ==================== */}
            {activeTab === "lyrics" && (
              <div className="space-y-6">
                <div className="p-4 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-3">
                  <div>
                    <h1 className="text-lg font-bold text-white">
                      イケてる歌詞・多音節ライム＆譜割り構造図鑑（{allLyricItems.length} 件）
                    </h1>
                    <p className="text-xs text-zinc-400">
                      著作権保護のため生歌詞全文は一切保持・表示せず、母音配列（a/i/u/e/o/N/Q）・一致モーラ数・強拍/裏拍着地・語彙ギャップ構造のみを図鑑化しています。
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={lyricQuery}
                        onChange={(e) => setLyricQuery(e.target.value)}
                        placeholder="母音配列 (o-a-u) や語彙ギャップ解説・曲名で検索..."
                        className="w-full px-3.5 py-2 text-sm rounded-lg bg-black/40 border border-white/[0.12] text-zinc-100"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <select
                        value={lyricTechFilter}
                        onChange={(e) => setLyricTechFilter(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-black/40 border border-white/[0.12] text-zinc-200"
                      >
                        <option value="ALL">すべての作詞・韻律技法</option>
                        {(Object.keys(LYRIC_TECHNIQUE_LABELS) as LyricTechniqueType[]).map(
                          (lt) => (
                            <option key={lt} value={lt}>
                              {LYRIC_TECHNIQUE_LABELS[lt]}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        value={minMoraFilter}
                        onChange={(e) => setMinMoraFilter(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-black/40 border border-white/[0.12] text-zinc-200"
                      >
                        <option value={0}>一致モーラ数: 指定なし</option>
                        <option value={3}>3モーラ以上一致</option>
                        <option value={4}>4モーラ以上一致（硬い韻）</option>
                        <option value={5}>5モーラ以上一致（超多音節韻）</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* ライム・構造カード一覧 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {allLyricItems.map(({ track, pat }, idx) => (
                    <div
                      key={`${track.trackId}-lp-${idx}`}
                      className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 text-xs font-semibold rounded bg-emerald-500/15 text-emerald-200 border border-emerald-400/35">
                          {LYRIC_TECHNIQUE_LABELS[pat.techniqueType] || pat.techniqueType}
                        </span>
                        <span className="text-xs font-mono text-amber-200">
                          {pat.matchedMoraCount > 0
                            ? `${pat.matchedMoraCount}モーラ母音一致`
                            : "構造・語彙技法"}
                        </span>
                      </div>

                      <VowelPills skeleton={pat.vowelSkeleton} />

                      <div className="text-xs text-zinc-300">
                        <span className="text-zinc-400">着地拍・譜割り:</span>{" "}
                        {pat.beatLanding} ／{" "}
                        <span className="text-zinc-400">語彙設計:</span>{" "}
                        {pat.vocabularyGapType}
                      </div>
                      <p className="text-xs text-zinc-100 leading-relaxed">
                        {pat.structuralExplanation}
                      </p>

                      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs">
                        <span className="text-zinc-400 truncate">
                          {track.artist} — {track.title} (歌詞点:{" "}
                          {track.scores.lyricsScore ?? "—"})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setInlinePreview({
                              track,
                              startSec: pat.timestampSec,
                              caption: `${track.title} (${Math.floor(pat.timestampSec)}s〜 ライム着地確認)`,
                            })
                          }
                          className="px-2.5 py-1 font-mono rounded bg-rose-500/20 text-rose-200 border border-rose-400/40 shrink-0"
                        >
                          ▶ 該当箇所を試聴
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 歌詞アンチパターン辞典 (LAP-001〜005) */}
                <section className="p-5 rounded-xl bg-white/[0.02] border border-white/[0.08] space-y-3">
                  <h2 className="text-base font-bold text-rose-200">
                    回避すべき歌詞アンチパターン基準（LAP-001〜LAP-005）
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {LYRIC_ANTI_PATTERNS.map((lap) => (
                      <div
                        key={lap.id}
                        className="p-3.5 rounded-lg bg-black/35 border border-rose-500/20 space-y-1.5"
                      >
                        <div className="text-xs font-mono font-bold text-rose-300">
                          {lap.id}: {lap.title}
                        </div>
                        <p className="text-xs text-zinc-300">症状: {lap.symptom}</p>
                        <p className="text-xs text-emerald-200">対策: {lap.fixRule}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* ==================== 5. /music/recipes レシピ図鑑＆自制作・AI制作調合デッキ ==================== */}
            {activeTab === "recipes" && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* 左7列: レシピ一覧（確定レシピと候補知見を明確分離） */}
                <div className="xl:col-span-7 space-y-4">
                  <div className="p-4 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-3">
                    <h1 className="text-lg font-bold text-white">
                      音楽＆歌詞クラフトレシピ図鑑（{filteredRecipes.length} 件）
                    </h1>
                    <p className="text-xs text-zinc-400">
                      ローカル検証済みの確定レシピ（RC-*）と、A-（78点）以上楽曲から自動抽出された候補知見（candidate）を区別して選択・調合できます。
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={recipeStatusFilter}
                        onChange={(e) => setRecipeStatusFilter(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-lg bg-black/40 border border-white/[0.12] text-zinc-200"
                      >
                        <option value="ALL">すべて（確定レシピ＋抽出候補知見）</option>
                        <option value="verified_local">確定レシピのみ (verified_local)</option>
                        <option value="candidate">楽曲抽出の候補知見のみ (candidate)</option>
                      </select>
                      <select
                        value={recipeDomainFilter}
                        onChange={(e) => setRecipeDomainFilter(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-lg bg-black/40 border border-white/[0.12] text-zinc-200"
                      >
                        <option value="ALL">音楽レシピ(RC)＋歌詞レシピ(LR)</option>
                        <option value="music_rc">音楽・編曲・音響レシピ (RC-*)</option>
                        <option value="lyric_lr">歌詞・ライム・譜割りレシピ (LR-*)</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {filteredRecipes.map((rc) => {
                      const checked = selectedRecipeIds.includes(rc.id);
                      return (
                        <div
                          key={rc.id}
                          className={`p-4 rounded-xl border transition space-y-2 ${
                            checked
                              ? "bg-rose-950/25 border-rose-400/50"
                              : "bg-white/[0.03] border-white/[0.08]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 text-xs font-mono font-bold rounded bg-white/[0.08] text-zinc-100">
                                {rc.id}
                              </span>
                              {rc.status === "verified_local" ? (
                                <span className="px-2 py-0.5 text-[11px] rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                                  確定レシピ（100%ローカル検証済）
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 text-[11px] rounded bg-amber-500/15 text-amber-200 border border-amber-400/35">
                                  実験知見（高評価曲からの抽出候補）
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleRecipeInBuilder(rc.id)}
                              className={`px-3 py-1 text-xs font-semibold rounded-lg border ${
                                checked
                                  ? "bg-rose-500/30 text-white border-rose-300"
                                  : "bg-white/[0.05] text-zinc-200 border-white/[0.12] hover:bg-white/[0.10]"
                              }`}
                            >
                              {checked ? "✓ 調合中" : "＋ 調合に追加"}
                            </button>
                          </div>

                          <h3 className="text-sm font-bold text-white">{rc.title}</h3>
                          <p className="text-xs text-zinc-300 leading-relaxed">
                            {rc.plainSummary}
                          </p>
                          <div className="p-2.5 rounded bg-black/35 text-[11px] font-mono text-zinc-200">
                            設計骨格: {rc.abstractBlueprint}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            ローカル再現チェーン:{" "}
                            <span className="text-zinc-200">{rc.localChainSummary}</span>
                          </div>
                          {rc.sourceTrackLabel && (
                            <div className="text-[11px] text-rose-300">
                              抽出元リファレンス: {rc.sourceTrackLabel}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 右5列: 自制作・AI制作レシピ調合デッキ */}
                <div className="xl:col-span-5 space-y-4">
                  <div className="sticky top-20 p-5 rounded-xl bg-[oklch(0.14_0.005_285)] border border-white/[0.12] space-y-4">
                    <div>
                      <h2 className="text-base font-bold text-white">
                        自制作・AI制作 レシピ調合デッキ
                      </h2>
                      <p className="text-xs text-zinc-400">
                        選択したレシピ（{selectedRecipeCards.length}
                        件）から、Codex/ChatGPT制作ブリーフ・ACE種生成指示・自作DAW骨格JSONを同時生成します。
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="text-zinc-400">目標 BPM</span>
                        <input
                          type="number"
                          value={builderBpm}
                          onChange={(e) => setBuilderBpm(Number(e.target.value) || 128)}
                          className="w-full px-3 py-1.5 rounded bg-black/45 border border-white/[0.12] text-zinc-100 font-mono"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-zinc-400">目標 Key</span>
                        <input
                          type="text"
                          value={builderKey}
                          onChange={(e) => setBuilderKey(e.target.value)}
                          className="w-full px-3 py-1.5 rounded bg-black/45 border border-white/[0.12] text-zinc-100 font-mono"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1 text-xs">
                      <span className="text-zinc-400">曲のテーマ・方向性メモ（任意）</span>
                      <input
                        type="text"
                        value={builderNote}
                        onChange={(e) => setBuilderNote(e.target.value)}
                        placeholder="例: 深夜のコインランドリーを法廷語彙で歌う高速2-Stepファンク"
                        className="w-full px-3 py-1.5 rounded bg-black/45 border border-white/[0.12] text-zinc-100"
                      />
                    </label>

                    {/* 出力1: Codex/ChatGPT 制作依頼プロンプト */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-rose-200">
                          ① Codex / ChatGPT 制作依頼ブリーフ
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText("brief", briefOutputs.chatgptBrief)}
                          className="px-2.5 py-1 rounded bg-rose-500/25 text-rose-100 border border-rose-400/40"
                        >
                          {copiedKey === "brief" ? "✓ コピー完了" : "コピー"}
                        </button>
                      </div>
                      <textarea
                        readOnly
                        rows={7}
                        value={briefOutputs.chatgptBrief}
                        className="w-full p-2.5 text-[11px] font-mono rounded bg-black/55 border border-white/[0.10] text-zinc-200"
                      />
                    </div>

                    {/* 出力2: ACE-Music-V1-Flash ラフ種プロンプト */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-amber-200">
                          ② ローカル ACE-Music-V1-Flash 種生成指示
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText("ace", briefOutputs.aceSeedPrompt)}
                          className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-100 border border-amber-400/40"
                        >
                          {copiedKey === "ace" ? "✓ コピー完了" : "コピー"}
                        </button>
                      </div>
                      <textarea
                        readOnly
                        rows={4}
                        value={briefOutputs.aceSeedPrompt}
                        className="w-full p-2.5 text-[11px] font-mono rounded bg-black/55 border border-white/[0.10] text-zinc-200"
                      />
                    </div>

                    {/* 出力3: sc-av-studio project_skeleton.json */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-200">
                          ③ sc-av-studio / 自作DAW project_skeleton.json
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText("daw", briefOutputs.dawSkeletonJson)}
                          className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-100 border border-emerald-400/40"
                        >
                          {copiedKey === "daw" ? "✓ コピー完了" : "JSONコピー"}
                        </button>
                      </div>
                      <textarea
                        readOnly
                        rows={5}
                        value={briefOutputs.dawSkeletonJson}
                        className="w-full p-2.5 text-[11px] font-mono rounded bg-black/55 border border-white/[0.10] text-zinc-200"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* セクション/歌詞画面用のインライン秒数ジャンプ試聴ドロワー */}
      {inlinePreview && (
        <div className="fixed bottom-4 right-4 z-50 w-[min(420px,calc(100vw-2rem))] rounded-xl bg-[oklch(0.14_0.005_285)] border border-white/[0.18] shadow-2xl overflow-hidden">
          <div className="px-3.5 py-2 flex items-center justify-between bg-black/60 border-b border-white/[0.08] text-xs">
            <span className="font-semibold text-zinc-100 truncate">
              {inlinePreview.caption}
            </span>
            <button
              type="button"
              onClick={() => setInlinePreview(null)}
              className="px-2 py-0.5 text-zinc-400 hover:text-white"
            >
              ✕
            </button>
          </div>
          <div className="aspect-video w-full bg-black">
            <iframe
              key={`${inlinePreview.track.trackId}-${inlinePreview.startSec}`}
              src={buildYoutubeEmbedWithStart(
                inlinePreview.track.embedUrl,
                inlinePreview.startSec,
              )}
              title={inlinePreview.caption}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* 片方向MV参照用 VideoModal（音楽側からMV映像を見る片方向のみ） */}
      {mvModalVideo && (
        <VideoModal
          video={mvModalVideo}
          initialStartTime={mvModalStartSec}
          onClose={() => {
            setMvModalVideo(null);
            setMvModalStartSec(undefined);
          }}
          onSelectRelated={(v) => {
            setMvModalStartSec(undefined);
            setMvModalVideo(v);
          }}
        />
      )}
    </div>
  );
}
