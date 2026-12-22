import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, ExternalLink, Film, ShieldAlert, Sparkles } from "lucide-react";
import VideoModal from "@/components/VideoModal";
import { useVideos } from "@/hooks/useVideos";
import type { Video } from "@/lib/types";
import {
  buildHookDirectorBrief,
  buildStructureDirectorBrief,
  filterHookRecipes,
  filterPromotedForRecipe,
  filterStructureRecipes,
  makeExternalTimestampUrl,
  scaleBeatsToDuration,
  type DailyViralPromotedBundle,
  type HookBundle,
  type StructureBundle,
  type StructureRecipe,
} from "@/lib/structurePortal";

const ROLE_COLORS: Record<string, string> = {
  掴み: "#be123c",
  世界観提示: "#1d4ed8",
  情報提示: "#0f766e",
  盛り上げ: "#c2410c",
  緩急の抜き: "#475569",
  転換: "#7e22ce",
  感情強調: "#db2777",
  ブランド回収: "#047857",
  締め: "#1e293b",
};

type LayerState = {
  arousal: boolean;
  valence: boolean;
  curiosity: boolean;
  audio: boolean;
  cuts: boolean;
};

function EmotionPhysicsChart({
  recipe,
  layers,
}: {
  recipe: StructureRecipe;
  layers: LayerState;
}) {
  const W = 780;
  const H = 250;
  const padL = 42;
  const padR = 18;
  const padT = 20;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const ec = recipe.emotion_curve_10bin;
  const mp = recipe.measured_physical_profile;
  const xFor = (pct: number) => padL + (pct / 100) * innerW;
  const yFor0100 = (v: number) =>
    padT + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;
  const yForValence = (v: number) =>
    padT + innerH - ((Math.max(-100, Math.min(100, v)) + 100) / 200) * innerH;
  const maxCuts = Math.max(10, ...mp.cut_density_10bin);
  const yForCuts = (v: number) =>
    padT + innerH - (Math.max(0, v) / maxCuts) * innerH;

  const poly = (vals: number[], yFn: (v: number) => number) =>
    vals.map((v, i) => `${xFor(ec.bins_pct[i]).toFixed(1)},${yFn(v).toFixed(1)}`).join(" ");

  const barW = innerW / 10 - 6;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block">
      {[0, 25, 50, 75, 100].map((g) => {
        const y = yFor0100(g);
        return (
          <g key={g}>
            <line
              x1={padL}
              y1={y}
              x2={W - padR}
              y2={y}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="3,3"
            />
            <text x={padL - 6} y={y + 4} textAnchor="end" fill="#64748b" fontSize={10}>
              {g}
            </text>
          </g>
        );
      })}
      {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((p) => (
        <text
          key={p}
          x={xFor(p)}
          y={H - 8}
          textAnchor="middle"
          fill="#64748b"
          fontSize={10}
        >
          {p}%
        </text>
      ))}

      {layers.cuts &&
        mp.cut_density_10bin.map((v, i) => {
          const x = padL + i * (innerW / 10) + 3;
          const y = yForCuts(v);
          const bh = padT + innerH - y;
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width={barW}
              height={Math.max(0, bh)}
              rx={3}
              fill="rgba(52,211,153,0.18)"
              stroke="rgba(52,211,153,0.45)"
            />
          );
        })}

      {recipe.turning_points.map((tp, i) => {
        const x = xFor(tp.at_pct);
        return (
          <g key={i}>
            <line
              x1={x}
              y1={padT}
              x2={x}
              y2={padT + innerH}
              stroke="#fbbf24"
              strokeWidth={1}
              strokeDasharray="4,3"
              opacity={0.75}
            />
            <circle cx={x} cy={padT + 4} r={3.5} fill="#fbbf24" />
          </g>
        );
      })}

      {layers.audio && (
        <polyline
          fill="none"
          stroke="#a78bfa"
          strokeWidth={2}
          strokeDasharray="5,3"
          points={poly(mp.audio_energy_10bin, yFor0100)}
        />
      )}
      {layers.curiosity && (
        <polyline
          fill="none"
          stroke="#f59e0b"
          strokeWidth={2.2}
          points={poly(ec.curiosity_tension, yFor0100)}
        />
      )}
      {layers.valence && (
        <polyline
          fill="none"
          stroke="#38bdf8"
          strokeWidth={2.2}
          points={poly(ec.valence, yForValence)}
        />
      )}
      {layers.arousal && (
        <polyline
          fill="none"
          stroke="#f43f5e"
          strokeWidth={2.8}
          points={poly(ec.arousal, yFor0100)}
        />
      )}
    </svg>
  );
}

export default function StructurePortalPage() {
  const { allVideos } = useVideos();
  const [bundle, setBundle] = useState<StructureBundle | null>(null);
  const [hookBundle, setHookBundle] = useState<HookBundle | null>(null);
  const [dailyPromoted, setDailyPromoted] = useState<DailyViralPromotedBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<"hooks" | "hook_ap" | "recipes" | "antipatterns">("recipes");
  const [hookQuery, setHookQuery] = useState("");
  const [hookAction, setHookAction] = useState<string>("all");
  const [apFilter, setApFilter] = useState<"all" | "ai_slop" | "amateur_slop" | "structure">("all");
  const [selectedHookId, setSelectedHookId] = useState("HK-001");
  const [domain, setDomain] = useState<
    "all" | "cm_promo" | "mv_oped" | "doc_corp_interview"
  >("all");
  const [query, setQuery] = useState("");
  const [durationFit, setDurationFit] = useState("");
  const [purpose, setPurpose] = useState("");
  const [selectedId, setSelectedId] = useState("ST-001");
  const [selectedBeatIdx, setSelectedBeatIdx] = useState(0);
  const [targetDurSec, setTargetDurSec] = useState(30);
  const [layers, setLayers] = useState<LayerState>({
    arousal: true,
    valence: true,
    curiosity: true,
    audio: true,
    cuts: true,
  });
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null);
  const [selectedStartTime, setSelectedStartTime] = useState<number | undefined>(
    undefined,
  );

  const videosById = useMemo(
    () => new Map<string, Video>(allVideos.map((v) => [v.id, v])),
    [allVideos],
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/structure-data/structure_bundle.json").then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      }),
      fetch("/structure-data/hook_bundle.json")
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch("/structure-data/daily_viral_promoted.json")
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(
        ([stJson, hkJson, promoJson]: [
          StructureBundle,
          HookBundle | null,
          DailyViralPromotedBundle | null,
        ]) => {
          if (!active) return;
          setBundle(stJson);
          if (stJson.catalog.recipes[0]) {
            setSelectedId(stJson.catalog.recipes[0].id);
          }
          if (hkJson) {
            setHookBundle(hkJson);
            if (hkJson.catalog.recipes[0]) {
              setSelectedHookId(hkJson.catalog.recipes[0].id);
            }
          }
          if (promoJson) {
            setDailyPromoted(promoJson);
          }
        },
      )
      .catch((err) => {
        if (active) setLoadError(String(err));
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredHooks = useMemo(() => {
    if (!hookBundle) return [];
    return filterHookRecipes(hookBundle.catalog.recipes, {
      query: hookQuery,
      primaryAction: hookAction,
    });
  }, [hookBundle, hookQuery, hookAction]);

  const activeHook = useMemo(() => {
    if (!hookBundle) return null;
    const inFiltered = filteredHooks.find((r) => r.id === selectedHookId);
    if (inFiltered) return inFiltered;
    return filteredHooks[0] || hookBundle.catalog.recipes[0] || null;
  }, [hookBundle, filteredHooks, selectedHookId]);

  const filteredRecipes = useMemo(() => {
    if (!bundle) return [];
    return filterStructureRecipes(bundle.catalog.recipes, {
      query,
      domain,
      durationFit,
      purpose,
    });
  }, [bundle, query, domain, durationFit, purpose]);

  const activeRecipe = useMemo(() => {
    if (!bundle) return null;
    const inFiltered = filteredRecipes.find((r) => r.id === selectedId);
    if (inFiltered) return inFiltered;
    return filteredRecipes[0] || bundle.catalog.recipes[0] || null;
  }, [bundle, filteredRecipes, selectedId]);

  const scaledBeats = useMemo(() => {
    if (!activeRecipe) return [];
    return scaleBeatsToDuration(activeRecipe.beats, targetDurSec);
  }, [activeRecipe, targetDurSec]);

  const promotedForActiveStructure = useMemo(() => {
    if (!dailyPromoted || !activeRecipe) return [];
    return filterPromotedForRecipe(dailyPromoted.items || [], {
      structureId: activeRecipe.id,
    });
  }, [dailyPromoted, activeRecipe]);

  const promotedForActiveHook = useMemo(() => {
    if (!dailyPromoted || !activeHook) return [];
    return filterPromotedForRecipe(dailyPromoted.items || [], {
      hookId: activeHook.id,
    });
  }, [dailyPromoted, activeHook]);

  const activeBeat = scaledBeats[selectedBeatIdx] || scaledBeats[0] || null;

  const copyText = (text: string, msg: string) => {
    navigator.clipboard.writeText(text).then(
      () => toast.success(msg),
      () => toast.error("クリップボードへのコピーに失敗しました"),
    );
  };

  return (
    <div className="min-h-screen bg-[#090a0c] text-foreground">
      <header className="sticky top-0 z-40 bg-[#0b0c0f]/95 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="ikBar">
          <span className="ikMark">IK</span>
          <nav className="ikNav" aria-label="サイト間の移動">
            <a href="/">イケてる映像</a>
            <a href="/motion">モーション図鑑</a>
            <a href="/structure" aria-current="page">
              <span className="sm:hidden">構成図鑑</span>
              <span className="hidden sm:inline">構成・感情曲線図鑑</span>
            </a>
            <a href="/design/">イケてるデザイン</a><a href="/design/pro/">プロ技法</a>
          </nav>
          <a href="/studio/" className="ikRoom">
            制作室 ↗
          </a>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                マクロ構成＆感情曲線図鑑
              </h1>
              {bundle && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  AUDIT {bundle.audit.status} · 実測{" "}
                  {bundle.audit.unique_evidence_videos_verified}本 /{" "}
                  {bundle.audit.timestamps_checked}時点検証済
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              S+〜A較正済名作のCh.6構成分析 × ffmpeg実動画物理実測（10ビン別カット密度＆音量推移）から抽出した、AI制作の土台となる全体設計レシピ（ST-*）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hookBundle && (
              <>
                <button
                  onClick={() => setTab("hooks")}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors ${
                    tab === "hooks"
                      ? "bg-amber-300 text-black border-amber-300"
                      : "bg-amber-500/10 text-amber-200 border-amber-500/30 hover:bg-amber-500/20"
                  }`}
                >
                  L1 企画・フック（HK-*）
                </button>
                <button
                  onClick={() => setTab("hook_ap")}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors ${
                    tab === "hook_ap"
                      ? "bg-amber-300 text-black border-amber-300"
                      : "bg-white/[0.04] text-muted-foreground border-white/10 hover:text-foreground"
                  }`}
                >
                  脱AIデモ臭AP（HK-AP-*）
                </button>
              </>
            )}
            <button
              onClick={() => setTab("recipes")}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors ${
                tab === "recipes"
                  ? "bg-white text-black border-white"
                  : "bg-white/[0.04] text-muted-foreground border-white/10 hover:text-foreground"
              }`}
            >
              L2 構成レシピ（ST-*）
            </button>
            <button
              onClick={() => setTab("antipatterns")}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors ${
                tab === "antipatterns"
                  ? "bg-white text-black border-white"
                  : "bg-white/[0.04] text-muted-foreground border-white/10 hover:text-foreground"
              }`}
            >
              構成AP（ST-AP-*）
            </button>
          </div>
        </div>

        {loadError && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
            データ読み込みに失敗しました: {loadError}
          </div>
        )}

        {!bundle && !loadError && (
          <div className="p-8 text-center text-muted-foreground text-sm">
            マクロ構成レシピ図鑑を読み込み中…
          </div>
        )}

        {bundle && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5">
                <div className="text-[11px] text-muted-foreground">
                  収録ドメイン
                </div>
                <div className="text-sm sm:text-base font-bold mt-1">
                  CM/プロモ ＋ MV/OPED ＋ 採用/事例・密着
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5">
                <div className="text-[11px] text-muted-foreground">
                  構成レシピ数
                </div>
                <div className="text-xl font-bold mt-0.5">
                  {bundle.catalog.recipes.length} 型{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (ST-001〜018)
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5">
                <div className="text-[11px] text-muted-foreground">
                  回避アンチパターン
                </div>
                <div className="text-xl font-bold mt-0.5">
                  {bundle.catalog.anti_patterns.length} 件{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (ST-AP-*)
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5">
                <div className="text-[11px] text-muted-foreground">
                  実動画物理実測カバレッジ
                </div>
                <div className="text-xl font-bold mt-0.5 text-emerald-300">
                  {bundle.audit.unique_evidence_videos_verified} /{" "}
                  {bundle.catalog.pilot_scope.pilot_video_count} 本
                </div>
              </div>
            </div>

            {tab === "recipes" && (
              <>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {(
                    [
                      ["all", `すべて (${bundle.catalog.recipes.length}型)`],
                      [
                        "cm_promo",
                        `CM・ブランド/プロダクト (${bundle.catalog.recipes.filter((r) => r.domain === "cm_promo").length}型)`,
                      ],
                      [
                        "mv_oped",
                        `MV・アニメOPED (${bundle.catalog.recipes.filter((r) => r.domain === "mv_oped").length}型)`,
                      ],
                      [
                        "doc_corp_interview",
                        `採用・事例・ドキュメンタリー (${bundle.catalog.recipes.filter((r) => r.domain === "doc_corp_interview").length}型)`,
                      ],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setDomain(val);
                        setSelectedBeatIdx(0);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        domain === val
                          ? "bg-emerald-400 text-black border-emerald-400"
                          : "bg-white/[0.03] text-muted-foreground border-white/10 hover:text-foreground"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] mb-5">
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="キーワード検索（例：抜き・遅延報酬・二面性・90秒OP・円環・ループ）"
                    className="flex-1 min-w-[220px] bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-emerald-400/60"
                  />
                  <select
                    value={durationFit}
                    onChange={(e) => setDurationFit(e.target.value)}
                    className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">すべての尺帯</option>
                    <option value="6s">6s</option>
                    <option value="15s">15s</option>
                    <option value="30s">30s</option>
                    <option value="60s">60s</option>
                    <option value="90s+">90s+</option>
                  </select>
                  <select
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">すべての目的</option>
                    <option value="ブランディングムービー">
                      ブランディングムービー
                    </option>
                    <option value="プロモーション">プロモーション</option>
                    <option value="事業・サービス紹介">
                      事業・サービス紹介
                    </option>
                    <option value="ティザー">ティザー</option>
                    <option value="MV">MV</option>
                    <option value="OPED">OPED</option>
                    <option value="採用・リクルーティング">
                      採用・リクルーティング
                    </option>
                    <option value="インタビュー">インタビュー</option>
                    <option value="企画系">企画系</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
                  <div className="flex flex-col gap-2.5">
                    {filteredRecipes.map((r) => {
                      const isSel = activeRecipe?.id === r.id;
                      const mp = r.measured_physical_profile;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setSelectedId(r.id);
                            setSelectedBeatIdx(0);
                          }}
                          className={`text-left rounded-xl p-3.5 border transition-all ${
                            isSel
                              ? "bg-emerald-500/10 border-emerald-400/60"
                              : "bg-white/[0.025] border-white/[0.08] hover:border-white/25"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-emerald-300">
                              {r.id}{" "}
                              <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300 ml-1">
                                {r.domain === "mv_oped"
                                  ? "MV/OPED"
                                  : r.domain === "doc_corp_interview"
                                    ? "採用/事例・密着"
                                    : "CM/プロモ"}
                              </span>
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              実例{mp.sample_count}本 · {mp.avg_cuts_per_10s}
                              cut/10s
                            </span>
                          </div>
                          <div className="text-sm font-bold mt-1 leading-snug">
                            {r.name}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {r.summary}
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {r.duration_fit.map((d) => (
                              <span
                                key={d}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300"
                              >
                                {d}
                              </span>
                            ))}
                            {r.best_for.viewer_effects.slice(0, 3).map((v) => (
                              <span
                                key={v}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.04] text-muted-foreground"
                              >
                                {v}
                              </span>
                            ))}
                          </div>
                        </button>
                      );
                    })}
                    {filteredRecipes.length === 0 && (
                      <div className="p-4 rounded-xl border border-white/10 text-sm text-muted-foreground">
                        条件に一致するレシピがありません。
                      </div>
                    )}
                  </div>

                  {activeRecipe && activeBeat && (
                    <section className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4 mb-4">
                        <div>
                          <div className="font-mono text-xs text-emerald-300 font-bold">
                            {activeRecipe.id} · {activeRecipe.status}
                          </div>
                          <h2 className="text-lg sm:text-xl font-bold mt-0.5">
                            {activeRecipe.name}
                          </h2>
                          <div className="font-mono text-xs text-muted-foreground">
                            {activeRecipe.english_name}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <label className="text-xs text-muted-foreground flex items-center gap-1.5">
                            尺換算:
                            <select
                              value={targetDurSec}
                              onChange={(e) =>
                                setTargetDurSec(Number(e.target.value))
                              }
                              className="bg-black/50 border border-white/15 rounded-md px-2 py-1.5 text-xs text-foreground"
                            >
                              {[15, 30, 45, 60, 90, 120, 180, 240].map((d) => (
                                <option key={d} value={d}>
                                  {d}秒
                                </option>
                              ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                buildStructureDirectorBrief(
                                  activeRecipe,
                                  bundle.catalog.anti_patterns,
                                  targetDurSec,
                                ),
                                `${activeRecipe.id}（${targetDurSec}秒版）のAI制作ブリーフをコピーしました`,
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-400 text-black font-bold text-xs hover:bg-emerald-300 transition-colors"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            AI制作ブリーフをコピー
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                JSON.stringify(activeRecipe, null, 2),
                                `${activeRecipe.id} のJSONをコピーしました`,
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-xs font-semibold hover:bg-white/[0.12]"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            JSON
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-slate-200 leading-relaxed mb-4">
                        {activeRecipe.summary}
                      </p>

                      {/* Multi-layer Chart */}
                      <div className="rounded-xl bg-black/40 border border-white/[0.08] p-4 mb-5">
                        <div className="flex flex-wrap gap-2 mb-3">
                          {(
                            [
                              ["arousal", "高揚・緊張 (Arousal)", "#f43f5e"],
                              ["valence", "感情明暗 (Valence)", "#38bdf8"],
                              ["curiosity", "疑問・期待 (Curiosity)", "#f59e0b"],
                              ["audio", "実測・音量推移 (ffmpeg)", "#a78bfa"],
                              [
                                "cuts",
                                `実測・カット密度棒 (avg ${activeRecipe.measured_physical_profile.avg_cuts_per_10s}/10s)`,
                                "#34d399",
                              ],
                            ] as const
                          ).map(([key, label, color]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() =>
                                setLayers((prev) => ({
                                  ...prev,
                                  [key]: !prev[key],
                                }))
                              }
                              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-white/10 bg-white/[0.04] transition-opacity ${
                                layers[key] ? "opacity-100" : "opacity-35"
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full inline-block"
                                style={{ backgroundColor: color }}
                              />
                              {label}
                            </button>
                          ))}
                        </div>
                        <EmotionPhysicsChart
                          recipe={activeRecipe}
                          layers={layers}
                        />
                        <div className="text-[11px] text-muted-foreground mt-2">
                          黄色の縦破線＝感情転換点（Turning Points）。実測平均尺{" "}
                          {activeRecipe.measured_physical_profile.avg_duration_sec}
                          s / 平均抜き・低音量比率{" "}
                          {activeRecipe.measured_physical_profile.breather_dip_pct}
                          %（対象{" "}
                          {activeRecipe.measured_physical_profile.sample_count}
                          本のMP4直接計測）。
                        </div>
                      </div>

                      {/* 0% -> 100% Phase Strip */}
                      <div className="text-xs font-bold text-slate-300 mb-2">
                        0% → 100% フェーズ設計（クリックでビート詳細表示 ·{" "}
                        {targetDurSec}秒換算）
                      </div>
                      <div className="flex w-full h-11 rounded-xl overflow-hidden border border-white/10 mb-3.5">
                        {scaledBeats.map((b, i) => (
                          <button
                            key={b.beat_index}
                            type="button"
                            onClick={() => setSelectedBeatIdx(i)}
                            style={{
                              width: `${b.ratio_pct}%`,
                              backgroundColor:
                                ROLE_COLORS[b.narrative_role] || "#334155",
                            }}
                            className={`flex flex-col items-center justify-center px-1 text-[11px] font-bold text-white border-r border-black/30 overflow-hidden transition-all ${
                              i === selectedBeatIdx
                                ? "ring-2 ring-inset ring-white brightness-110"
                                : "opacity-85 hover:opacity-100"
                            }`}
                          >
                            <span className="truncate max-w-full">
                              {b.narrative_role}
                            </span>
                            <span className="text-[10px] font-medium opacity-90">
                              {b.ratio_pct}%
                            </span>
                          </button>
                        ))}
                      </div>

                      {/* Beat Inspector */}
                      <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-4 mb-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="text-xs font-bold px-2 py-0.5 rounded text-white"
                              style={{
                                backgroundColor:
                                  ROLE_COLORS[activeBeat.narrative_role] ||
                                  "#334155",
                              }}
                            >
                              {activeBeat.narrative_role}
                            </span>
                            <span className="font-bold text-sm sm:text-base">
                              Beat {activeBeat.beat_index}: {activeBeat.label}
                            </span>
                          </div>
                          <span className="font-mono text-xs text-emerald-300">
                            {activeBeat.start_pct}%〜{activeBeat.end_pct}%（
                            {activeBeat.start_sec.toFixed(1)}s〜
                            {activeBeat.end_sec.toFixed(1)}s） · 高揚{" "}
                            {activeBeat.arousal} / 明暗{" "}
                            {activeBeat.valence >= 0 ? "+" : ""}
                            {activeBeat.valence} / 疑問{" "}
                            {activeBeat.curiosity_tension} / 密度{" "}
                            {activeBeat.info_density}/5
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div className="rounded-lg bg-black/40 border border-white/[0.07] p-3 text-xs leading-relaxed">
                            <div className="text-[11px] font-bold text-emerald-300 mb-1">
                              映像ディレクション ({activeBeat.cut_pace})
                            </div>
                            {activeBeat.visual_directive}
                          </div>
                          <div className="rounded-lg bg-black/40 border border-white/[0.07] p-3 text-xs leading-relaxed">
                            <div className="text-[11px] font-bold text-violet-300 mb-1">
                              音響・抜き差しディレクション
                            </div>
                            {activeBeat.audio_directive}
                          </div>
                          <div className="rounded-lg bg-black/40 border border-white/[0.07] p-3 text-xs leading-relaxed">
                            <div className="text-[11px] font-bold text-sky-300 mb-1">
                              コピー・テロップ指針
                            </div>
                            {activeBeat.copy_directive}
                          </div>
                        </div>
                      </div>

                      {/* Turning Points & Cross-domain */}
                      <div className="text-xs font-bold text-slate-300 mb-2">
                        感情転換点（Turning Points）＆ 横断レシピ連携
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mb-3">
                        {activeRecipe.turning_points.map((tp, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg bg-black/30 border border-white/[0.07] p-3 text-xs"
                          >
                            <div className="font-mono text-[11px] font-bold text-amber-300">
                              @ {tp.at_pct}% ({tp.type})
                            </div>
                            <div className="font-semibold mt-1">
                              {tp.mechanism}
                            </div>
                            <div className="text-muted-foreground mt-1">
                              {tp.viewer_shift}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="rounded-lg bg-black/30 border border-white/[0.07] p-3.5 mb-5 text-xs">
                        <ul className="list-disc pl-4 space-y-1 mb-2.5">
                          {activeRecipe.avoid_when.map((w, i) => (
                            <li key={i} className="text-rose-300">
                              回避条件: {w}
                            </li>
                          ))}
                          {activeRecipe.planning_principles.map((p, i) => (
                            <li key={i} className="text-slate-300">
                              {p}
                            </li>
                          ))}
                        </ul>
                        <div className="flex flex-wrap gap-1.5">
                          {activeRecipe.cross_domain_synergy.motion_roles.map(
                            (m) => (
                              <span
                                key={m}
                                className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                              >
                                Motion: {m}
                              </span>
                            ),
                          )}
                          {activeRecipe.cross_domain_synergy.music_recipes.map(
                            (m) => (
                              <span
                                key={m}
                                className="px-2 py-0.5 rounded bg-violet-500/10 text-violet-300 border border-violet-500/20"
                              >
                                Music: {m}
                              </span>
                            ),
                          )}
                          {activeRecipe.cross_domain_synergy.design_recipes.map(
                            (d) => (
                              <span
                                key={d}
                                className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20"
                              >
                                Design: {d}
                              </span>
                            ),
                          )}
                        </div>
                      </div>

                      {/* Evidence Videos */}
                      <div className="text-xs font-bold text-slate-300 mb-2">
                        実測根拠リファレンス作品（
                        タイムスタンプ再生対応）
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {activeRecipe.evidence_videos.map((ev) => {
                          const matchedVideo = videosById.get(ev.video_id);
                          return (
                            <div
                              key={ev.video_id}
                              className="rounded-xl bg-black/35 border border-white/[0.08] p-3.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  {matchedVideo ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedStartTime(0);
                                        setSelectedVideo(matchedVideo);
                                      }}
                                      className="text-left font-bold text-sm hover:text-emerald-300 transition-colors flex items-center gap-1.5"
                                    >
                                      <Film className="w-3.5 h-3.5 flex-shrink-0 text-emerald-300" />
                                      <span className="truncate">
                                        {ev.title}
                                      </span>
                                    </button>
                                  ) : (
                                    <a
                                      href={ev.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="font-bold text-sm hover:text-emerald-300 flex items-center gap-1"
                                    >
                                      <span>{ev.title}</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 whitespace-nowrap">
                                  {ev.calibrated_rank} ({ev.calibrated_score})
                                </span>
                              </div>

                              <div className="flex flex-wrap gap-1.5 my-2 text-[11px] text-muted-foreground">
                                <span className="px-1.5 py-0.5 rounded bg-white/[0.05]">
                                  尺 {ev.duration_sec}s
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-white/[0.05]">
                                  {ev.measured_cuts_per_10s} cut/10s
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-white/[0.05]">
                                  DR {ev.measured_dynamic_range_db}dB
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-white/[0.05]">
                                  抜き {ev.measured_breather_pct}%
                                </span>
                                {ev.calibration_status ===
                                  "calibrated_unverified_genre" && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                                    ジャンル未検証・較正済み
                                  </span>
                                )}
                                {ev.calibration_status === "calibrated_verified" && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                                    検証済み・較正済み
                                  </span>
                                )}
                                {ev.calibration_status ===
                                  "legacy_uncalibrated" && (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                                    視聴済・旧基準採点
                                  </span>
                                )}
                              </div>

                              {ev.measured_highlights && (
                                <div className="rounded-md bg-white/[0.025] border border-white/[0.06] px-2.5 py-1.5 mb-2 text-[11px] text-slate-300 space-y-0.5">
                                  <div>
                                    実測ビン自動算出: 音響ピーク{" "}
                                    <span className="font-mono text-violet-300">
                                      {ev.measured_highlights.peak_audio_bin.sec_range} (
                                      {ev.measured_highlights.peak_audio_bin.value})
                                    </span>{" "}
                                    ／ 中盤最低{" "}
                                    <span className="font-mono text-sky-300">
                                      {ev.measured_highlights.lowest_mid_audio_bin.sec_range} (
                                      {ev.measured_highlights.lowest_mid_audio_bin.value})
                                    </span>
                                  </div>
                                  {ev.measured_highlights.edit_detection_mode ===
                                    "continuous_or_matchcut_dominant" && (
                                    <div className="text-amber-300/90">
                                      ※ {ev.measured_highlights.edit_detection_note}
                                    </div>
                                  )}
                                </div>
                              )}

                              <p className="text-xs text-slate-300 leading-relaxed mb-2.5">
                                {ev.why_it_fits}
                              </p>

                              <div className="space-y-1">
                                {ev.key_timestamps.map((ts, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center justify-between gap-2 text-xs rounded-md bg-white/[0.03] hover:bg-emerald-500/10 px-2 py-1"
                                  >
                                    {matchedVideo ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedStartTime(ts.sec);
                                          setSelectedVideo(matchedVideo);
                                        }}
                                        className="flex items-center gap-2 text-left flex-1 min-w-0"
                                      >
                                        <span className="font-mono font-bold text-emerald-300 min-w-[38px]">
                                          {ts.mmss}
                                        </span>
                                        <span className="text-muted-foreground min-w-[58px]">
                                          [{ts.role}]
                                        </span>
                                        <span className="truncate text-slate-200">
                                          {ts.note}
                                        </span>
                                      </button>
                                    ) : (
                                      <a
                                        href={makeExternalTimestampUrl(
                                          ev.url,
                                          ts.sec,
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-2 flex-1 min-w-0"
                                      >
                                        <span className="font-mono font-bold text-emerald-300 min-w-[38px]">
                                          {ts.mmss}
                                        </span>
                                        <span className="text-muted-foreground min-w-[58px]">
                                          [{ts.role}]
                                        </span>
                                        <span className="truncate text-slate-200">
                                          {ts.note}
                                        </span>
                                      </a>
                                    )}
                                    <a
                                      href={makeExternalTimestampUrl(
                                        ev.url,
                                        ts.sec,
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="外部サイトで該当秒数を開く"
                                      className="text-muted-foreground hover:text-emerald-300 p-0.5"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {promotedForActiveStructure.length > 0 && (
                        <div className="mt-5 pt-4 border-t border-white/[0.08]">
                          <h4 className="text-xs sm:text-sm font-bold text-cyan-300 mb-3 flex items-center gap-2">
                            <Sparkles className="w-4 h-4" />
                            日次SNS話題作レーダー 自動昇格作（AI評点80点以上・AIの全尺視聴申告・入力ファイル・実測値を照合済 · {promotedForActiveStructure.length}本）
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {promotedForActiveStructure.map((item) => {
                              const matchedVideo = videosById.get(item.video_id);
                              const tel = item.measured_telemetry;
                              return (
                                <div
                                  key={item.video_id}
                                  className="rounded-xl bg-cyan-500/[0.07] border border-cyan-400/30 p-3.5"
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
                                      日次昇格 {item.date} · {item.platform} · {item.region === "global" ? "海外" : "国内"}
                                    </span>
                                    <span className="font-mono text-xs font-bold text-emerald-300">
                                      {item.calibrated_rank && item.calibrated_score != null
                                        ? `較正 ${item.calibrated_rank} (${item.calibrated_score})`
                                        : `AI評点 ${item.ai_rating} (${item.ai_score})`}
                                    </span>
                                  </div>
                                  <div className="text-sm font-bold text-foreground mb-1">
                                    {item.title}
                                  </div>
                                  {tel?.measured_duration_sec && (
                                    <div className="text-[11px] font-mono text-slate-300 mb-1.5">
                                      実測 {tel.measured_duration_sec}s · {tel.measured_cuts_per_10s ?? "-"} cuts/10s · DR {tel.audio?.dynamic_range_db ?? "-"}dB · 抜き {tel.audio?.breather_ratio_pct ?? "-"}%
                                    </div>
                                  )}
                                  {item.matched_hook_id && (
                                    <div className="text-[11px] text-amber-200 mb-2">
                                      企画フック: {item.matched_hook_id}（{item.matched_hook_name}）
                                    </div>
                                  )}
                                  <div className="flex items-center gap-3 pt-1.5 border-t border-white/[0.08]">
                                    {matchedVideo && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedStartTime(0);
                                          setSelectedVideo(matchedVideo);
                                        }}
                                        className="text-xs text-emerald-300 hover:underline font-semibold"
                                      >
                                        モーダルで再生
                                      </button>
                                    )}
                                    <a
                                      href={item.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs text-cyan-200 hover:underline inline-flex items-center gap-1 ml-auto"
                                    >
                                      元動画を開く <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </section>
                  )}
                </div>
              </>
            )}

            {tab === "hooks" && hookBundle && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <aside className="lg:col-span-4 space-y-2.5">
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3 text-xs text-amber-100 leading-relaxed">
                    <strong>Layer 1（企画・着想・マーケティング図鑑）</strong>：構成（ST-*）の前に「誰に・どんな感情で・何の行動を起こさせるか」を設計する最上位レイヤー（{hookBundle.catalog.recipes.length}型・AUDIT {hookBundle.audit.status}・根拠 {hookBundle.audit.unique_evidence_videos_verified}本検証済）。
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "all", label: `すべて (${hookBundle.catalog.recipes.length})` },
                      { id: "quote_rt_buzz", label: "引用RT拡散" },
                      { id: "bookmark_save", label: "保存・再視聴" },
                      { id: "reply_discussion", label: "リプ・考察" },
                      { id: "share_empathy", label: "共感シェア" },
                      { id: "purchase_or_cv", label: "購買・CV" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setHookAction(opt.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                          hookAction === opt.id
                            ? "bg-amber-300 text-black border-amber-300"
                            : "bg-white/[0.04] text-muted-foreground border-white/10 hover:text-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="search"
                    value={hookQuery}
                    onChange={(e) => setHookQuery(e.target.value)}
                    placeholder="企画・マーケ検索（あるある / 保存 / シズル / 謎 / ご当地…）"
                    className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-amber-400/60"
                  />
                  <div className="space-y-2 max-h-[760px] overflow-y-auto pr-1">
                    {filteredHooks.map((hk) => {
                      const isSel = activeHook?.id === hk.id;
                      return (
                        <button
                          key={hk.id}
                          type="button"
                          onClick={() => setSelectedHookId(hk.id)}
                          className={`w-full text-left rounded-xl p-3.5 border transition-colors ${
                            isSel
                              ? "bg-amber-500/15 border-amber-400/60"
                              : "bg-white/[0.025] border-white/[0.08] hover:border-white/25"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-mono text-xs font-bold text-amber-300">
                              {hk.id}
                            </span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.08] text-amber-200">
                              {hk.marketing_design.primary_action_label}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-foreground">
                            {hk.name}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {hk.tagline}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </aside>

                {activeHook && (
                  <section className="lg:col-span-8 space-y-4 min-w-0">
                    <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                              {activeHook.id}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {activeHook.english_name}
                            </span>
                          </div>
                          <h2 className="text-lg sm:text-xl font-bold mt-1.5">
                            {activeHook.name}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              buildHookDirectorBrief(
                                activeHook,
                                hookBundle.catalog.anti_patterns,
                              ),
                              `${activeHook.id} のAI向け企画フックブリーフをコピーしました`,
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-black text-xs font-bold hover:bg-amber-300 transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          AI向け企画ブリーフをコピー
                        </button>
                      </div>

                      <p className="text-sm text-slate-200 leading-relaxed mb-4">
                        {activeHook.summary}
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4 text-xs">
                        <div className="rounded-xl bg-sky-500/10 border border-sky-400/30 p-3">
                          <div className="font-bold text-sky-300 mb-1">
                            ① 誰に（ターゲット層）
                          </div>
                          <p className="text-slate-100 leading-relaxed">
                            {activeHook.marketing_design.target_audience}
                          </p>
                        </div>
                        <div className="rounded-xl bg-fuchsia-500/10 border border-fuchsia-400/30 p-3">
                          <div className="font-bold text-fuchsia-300 mb-1">
                            ② どんな感情へ（感情変化）
                          </div>
                          <p className="text-slate-100 font-semibold mb-1">
                            {activeHook.marketing_design.target_emotion}
                          </p>
                          <p className="text-slate-300 leading-relaxed">
                            {activeHook.marketing_design.emotion_before_after}
                          </p>
                        </div>
                        <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 p-3">
                          <div className="font-bold text-emerald-300 mb-1">
                            ③ どんな行動へ（Action KPI）
                          </div>
                          <p className="text-emerald-200 font-bold mb-1">
                            {activeHook.marketing_design.primary_action_label}
                          </p>
                          <p className="text-slate-200 leading-relaxed">
                            {activeHook.marketing_design.desired_action_detail}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 mb-4 text-xs">
                        <div className="font-bold text-amber-300 mb-1.5">
                          X / SNS で行動を発火させる実戦ポイント
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-slate-200">
                          {activeHook.marketing_design.x_sns_success_keys.map((k, idx) => (
                            <li key={idx}>{k}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3.5 mb-4">
                        <div className="text-[11px] font-bold text-amber-300 mb-1">
                          1行企画公式（Premise Formula）
                        </div>
                        <div className="text-sm font-semibold text-white">
                          {activeHook.premise_formula}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4 text-xs">
                        <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
                          <div className="font-bold text-emerald-300 mb-1">
                            0〜2秒 無音自動再生ルール
                          </div>
                          <p className="text-slate-200 leading-relaxed">
                            {activeHook.opening_0_2s_rule}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
                          <div className="font-bold text-sky-300 mb-1">
                            視聴者の問い（Curiosity Gap）
                          </div>
                          <p className="text-slate-200 leading-relaxed">
                            {activeHook.curiosity_gap_question}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
                          <div className="font-bold text-fuchsia-300 mb-1">
                            引用RT・口コミ 1行パターン
                          </div>
                          <p className="text-slate-200 leading-relaxed">
                            {activeHook.shareable_oneliner_pattern}
                          </p>
                        </div>
                        <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3">
                          <div className="font-bold text-rose-300 mb-1">
                            脱AI/VFXデモ臭 必須ガード
                          </div>
                          <p className="text-rose-100 leading-relaxed">
                            {activeHook.anti_ai_cliche_guard}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.08]">
                        <span className="text-xs font-semibold text-muted-foreground">
                          相性の良い Layer 2 構成レシピへ接続：
                        </span>
                        {activeHook.recommended_structure_ids.map((stId) => (
                          <button
                            key={stId}
                            type="button"
                            onClick={() => {
                              setSelectedId(stId);
                              setSelectedBeatIdx(0);
                              setDomain("all");
                              setTab("recipes");
                            }}
                            className="text-xs font-mono font-bold px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-400/40 hover:bg-emerald-500/25 transition-colors"
                          >
                            {stId} を開く →
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-5">
                      <h3 className="text-sm font-bold mb-3 flex items-center gap-2">
                        <Film className="w-4 h-4 text-amber-300" />
                        根拠リファレンス作品（DB原文抜粋照合済・{activeHook.evidence_videos.length}本）
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {activeHook.evidence_videos.map((ev) => {
                          const matchedVideo = videosById.get(ev.video_id);
                          const calBadge =
                            ev.calibration_status === "calibrated_verified"
                              ? {
                                  label: "検証済・較正済",
                                  cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
                                }
                              : ev.calibration_status === "calibrated_unverified_genre"
                                ? {
                                    label: "ジャンル未検証・較正済",
                                    cls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
                                  }
                                : {
                                    label: "視聴済・旧基準採点",
                                    cls: "bg-slate-500/20 text-slate-300 border-slate-500/30",
                                  };
                          return (
                            <div
                              key={ev.video_id}
                              className="rounded-xl bg-white/[0.025] border border-white/[0.08] p-3.5 flex flex-col justify-between gap-2"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${calBadge.cls}`}
                                  >
                                    {calBadge.label}
                                  </span>
                                  <span className="font-mono text-[11px] text-slate-300">
                                    {ev.calibrated_rank} ({ev.calibrated_score})
                                    {ev.duration_sec !== null ? ` · ${ev.duration_sec}s` : ""}
                                  </span>
                                </div>
                                <div className="text-sm font-bold text-foreground mb-1">
                                  {ev.title}
                                </div>
                                <p className="text-xs text-amber-100/90 leading-relaxed mb-1.5">
                                  {ev.hook_mechanism_note}
                                </p>
                                <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                                  DB抜粋：{ev.db_pitch_excerpt}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 pt-1.5 border-t border-white/[0.06]">
                                {matchedVideo && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedStartTime(0);
                                      setSelectedVideo(matchedVideo);
                                    }}
                                    className="text-xs text-emerald-300 hover:underline font-semibold"
                                  >
                                    モーダルで再生
                                  </button>
                                )}
                                <a
                                  href={ev.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 ml-auto"
                                >
                                  外部リンク <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {promotedForActiveHook.length > 0 && (
                        <div className="mt-5 pt-4 border-t border-white/[0.08]">
                          <h4 className="text-xs sm:text-sm font-bold text-cyan-300 mb-3 flex items-center gap-2">
                            <Sparkles className="w-4 h-4" />
                            日次SNS話題作レーダー 自動昇格作（AI評点80点以上・AIの全尺視聴申告・入力ファイル・実測値を照合済 · {promotedForActiveHook.length}本）
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {promotedForActiveHook.map((item) => {
                              const matchedVideo = videosById.get(item.video_id);
                              const tel = item.measured_telemetry;
                              return (
                                <div
                                  key={item.video_id}
                                  className="rounded-xl bg-cyan-500/[0.07] border border-cyan-400/30 p-3.5"
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
                                      日次昇格 {item.date} · {item.platform} · {item.region === "global" ? "海外" : "国内"}
                                    </span>
                                    <span className="font-mono text-xs font-bold text-emerald-300">
                                      {item.calibrated_rank && item.calibrated_score != null
                                        ? `較正 ${item.calibrated_rank} (${item.calibrated_score})`
                                        : `AI評点 ${item.ai_rating} (${item.ai_score})`}
                                    </span>
                                  </div>
                                  <div className="text-sm font-bold text-foreground mb-1">
                                    {item.title}
                                  </div>
                                  {item.marketing_signal?.engagement_note && (
                                    <div className="text-[11px] text-amber-200 mb-1">
                                      {item.marketing_signal.engagement_note}
                                    </div>
                                  )}
                                  {tel?.measured_duration_sec && (
                                    <div className="text-[11px] font-mono text-slate-300 mb-1">
                                      実測 {tel.measured_duration_sec}s · {tel.measured_cuts_per_10s ?? "-"} cuts/10s · DR {tel.audio?.dynamic_range_db ?? "-"}dB
                                    </div>
                                  )}
                                  {item.motion_hits_unverified && item.motion_hits_unverified.length > 0 && (
                                    <div className="text-[10px] text-muted-foreground mb-2">
                                      参考モーション候補（テキスト照合・未確定）：
                                      {item.motion_hits_unverified.slice(0, 2).map((m) => m.name_ja).join(" / ")}
                                    </div>
                                  )}
                                  <div className="flex items-center gap-3 pt-1.5 border-t border-white/[0.08]">
                                    {matchedVideo && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedStartTime(0);
                                          setSelectedVideo(matchedVideo);
                                        }}
                                        className="text-xs text-emerald-300 hover:underline font-semibold"
                                      >
                                        モーダルで再生
                                      </button>
                                    )}
                                    <a
                                      href={item.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs text-cyan-200 hover:underline inline-flex items-center gap-1 ml-auto"
                                    >
                                      元動画を開く <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </section>
                )}
              </div>
            )}

            {tab === "hook_ap" && hookBundle && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {hookBundle.catalog.anti_patterns.map((ap) => (
                  <div
                    key={ap.id}
                    className="rounded-xl bg-white/[0.025] border border-white/[0.08] p-4"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-xs font-bold text-amber-300 flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                        {ap.id}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                          ap.severity === "P0"
                            ? "bg-red-500/20 text-red-300"
                            : ap.severity === "P1"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-sky-500/20 text-sky-300"
                        }`}
                      >
                        {ap.severity}
                      </span>
                    </div>
                    <h3 className="text-base font-bold mb-2">{ap.name}</h3>
                    <p className="text-xs text-slate-200 mb-2">
                      <strong>症状：</strong>
                      {ap.symptom}
                    </p>
                    <p className="text-xs text-muted-foreground mb-2">
                      <strong>失敗理由：</strong>
                      {ap.why_it_fails}
                    </p>
                    <p className="text-xs text-rose-300 mb-2">
                      <strong>典型AIデモ失敗例：</strong>
                      {ap.ai_slop_example}
                    </p>
                    <p className="text-xs text-sky-300 mb-3">
                      <strong>自動検知ルール：</strong>
                      {ap.executable_check_rule}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {ap.fix_recipe_ids.map((fid) => (
                        <button
                          key={fid}
                          type="button"
                          onClick={() => {
                            setSelectedHookId(fid);
                            setTab("hooks");
                          }}
                          className="text-xs px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/10 hover:border-amber-400/60 hover:text-amber-300 transition-colors"
                        >
                          処方箋 → {fid}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === "antipatterns" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: "all", label: `すべて (${bundle.catalog.anti_patterns.length})` },
                    {
                      id: "ai_slop",
                      label: `AIっぽさ根絶 (${bundle.catalog.anti_patterns.filter((a) => a.slop_type === "ai_slop").length})`,
                    },
                    {
                      id: "amateur_slop",
                      label: `素人っぽさ根絶 (${bundle.catalog.anti_patterns.filter((a) => a.slop_type === "amateur_slop").length})`,
                    },
                    {
                      id: "structure",
                      label: `構成・ジャンル別 (${bundle.catalog.anti_patterns.filter((a) => !a.slop_type || a.slop_type === "structure").length})`,
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setApFilter(opt.id as "all" | "ai_slop" | "amateur_slop" | "structure")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        apFilter === opt.id
                          ? "bg-rose-400 text-black border-rose-400"
                          : "bg-white/[0.04] text-muted-foreground border-white/10 hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {bundle.catalog.anti_patterns
                    .filter((ap) => {
                      if (apFilter === "all") return true;
                      if (apFilter === "structure") return !ap.slop_type || ap.slop_type === "structure";
                      return ap.slop_type === apFilter;
                    })
                    .map((ap) => (
                      <div
                        key={ap.id}
                        className="rounded-xl bg-white/[0.025] border border-white/[0.08] p-4"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-mono text-xs font-bold text-emerald-300 flex items-center gap-1.5 flex-wrap">
                            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                            {ap.id}
                            {ap.slop_type === "ai_slop" && (
                              <span className="text-[10px] font-sans font-bold px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-400/40">
                                AIっぽさ根絶
                              </span>
                            )}
                            {ap.slop_type === "amateur_slop" && (
                              <span className="text-[10px] font-sans font-bold px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-200 border border-orange-400/40">
                                素人っぽさ根絶
                              </span>
                            )}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                              ap.severity === "P0"
                                ? "bg-red-500/20 text-red-300"
                                : ap.severity === "P1"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-sky-500/20 text-sky-300"
                            }`}
                          >
                            {ap.severity}
                          </span>
                        </div>
                        <h3 className="text-base font-bold mb-2">{ap.name}</h3>
                        <p className="text-xs text-slate-200 mb-2">
                          <strong>症状：</strong>
                          {ap.symptom}
                        </p>
                        <p className="text-xs text-muted-foreground mb-2">
                          <strong>失敗理由：</strong>
                          {ap.why_it_fails}
                        </p>
                        <p className="text-xs text-rose-300 mb-2">
                          <strong>実測赤信号：</strong>
                          {ap.physical_red_flag}
                        </p>
                        <p className="text-xs text-sky-300 mb-3">
                          <strong>機械検知ルール：</strong>
                          {ap.detection_rule}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {ap.fix_recipe_ids.map((fid) => (
                            <button
                              key={fid}
                              type="button"
                              onClick={() => {
                                setSelectedId(fid);
                                setSelectedBeatIdx(0);
                                setTab("recipes");
                              }}
                              className="text-xs px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/10 hover:border-emerald-400/60 hover:text-emerald-300 transition-colors"
                            >
                              処方箋 → {fid}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {selectedVideo && (
        <VideoModal
          video={selectedVideo}
          initialStartTime={selectedStartTime}
          onClose={() => {
            setSelectedVideo(null);
            setSelectedStartTime(undefined);
          }}
        />
      )}
    </div>
  );
}
