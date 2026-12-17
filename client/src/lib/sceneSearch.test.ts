import type { Video } from "./types";
import { describe, expect, it } from "vitest";
import { filterFallbackScenes, getSceneKeywordCategories, searchScenes, type SceneItem } from "./sceneSearch";

const sampleScenes: SceneItem[] = [
  {
    id: "v1-0",
    videoId: "v1",
    videoTitle: "Sample PV",
    platform: "youtube",
    startSeconds: 0,
    endSeconds: 10,
    timeRange: "00:00 - 00:10",
    visual: "人物のターンから風景へグラフィックマッチで繋がるマッチカット。",
    audio: "キックに合わせて音ハメ。",
    keywords: ["マッチカット", "音ハメ"],
    thumbnailUrl: "",
  },
  {
    id: "v2-0",
    videoId: "v2",
    videoTitle: "Sample CM",
    platform: "youtube",
    startSeconds: 10,
    endSeconds: 20,
    timeRange: "00:10 - 00:20",
    visual: "円形窓へのmatch cutトランジションとビートシンク編集。",
    audio: "シンセベース。",
    keywords: ["match cut", "トラッキング"],
    thumbnailUrl: "",
  },
  {
    id: "v3-0",
    videoId: "v3",
    videoTitle: "One Shot Film",
    platform: "youtube",
    startSeconds: 0,
    endSeconds: 30,
    timeRange: "00:00 - 00:30",
    visual: "ラックフォーカスのみで部屋を移動するカット。",
    audio: "環境音。",
    keywords: ["トラッキング"],
    thumbnailUrl: "",
  },
  {
    id: "v4-0",
    videoId: "v4",
    videoTitle: "Focus Shift",
    platform: "youtube",
    startSeconds: 5,
    endSeconds: 12,
    timeRange: "00:05 - 00:12",
    visual: "手前から奥へのフォーカス送りで人物へ視線誘導。",
    audio: "ピアノ単音。",
    keywords: ["被写界深度"],
    thumbnailUrl: "",
  },
];

describe("sceneSearch technique keywords & categories", () => {
  it("exposes the 演出技法・編集 category with strict >= 2 hit filtering including synonyms", () => {
    const categories = getSceneKeywordCategories(sampleScenes);
    const techniqueCat = categories.find((cat) => cat.id === "technique");

    expect(techniqueCat).toBeDefined();
    expect(techniqueCat?.name).toBe("演出技法・編集");
    expect(techniqueCat?.keywords.some((kw) => kw.text === "マッチカット" && kw.count === 2)).toBe(true);
    expect(techniqueCat?.keywords.some((kw) => kw.text === "フォーカス送り" && kw.count === 2)).toBe(true);
    expect(techniqueCat?.keywords.some((kw) => kw.text === "トラッキング" && kw.count === 2)).toBe(true);
    expect(techniqueCat?.keywords.every((kw) => kw.count >= 2)).toBe(true);
  });

  it("matches case-insensitive technique synonyms cleanly in searchScenes", async () => {
    const matchCutResults = await searchScenes("マッチカット", 20, sampleScenes);
    expect(matchCutResults.map((r) => r.scene.id)).toEqual(["v1-0", "v2-0"]);

    const focusResults = await searchScenes("フォーカス送り", 20, sampleScenes);
    expect(focusResults.map((r) => r.scene.id).sort()).toEqual(["v3-0", "v4-0"]);
  });

  it("filters fallback scenes strictly by calibratedScore and never mixes uncalibrated legacy scores into 78+/83+", () => {
    const richScenes: SceneItem[] = [
      { ...sampleScenes[0], analysisObservationScope: null, calibratedScore: 85, aiOverallScore: 80 },
      { ...sampleScenes[1], analysisObservationScope: null, calibratedScore: 79, aiOverallScore: 75 },
      { ...sampleScenes[2], analysisObservationScope: "triage_unverified_short", calibratedScore: null, aiOverallScore: 95 },
      { ...sampleScenes[3], analysisObservationScope: null, calibratedScore: null, aiOverallScore: 92 },
      { ...sampleScenes[0], id: "v5-0", videoId: "v5", analysisObservationScope: null, calibratedScore: 72, aiOverallScore: 88 },
    ];
    const watchedAll = filterFallbackScenes(richScenes, { excludeUnwatched: true, scoreFilter: "all" });
    const calibratedOnly = filterFallbackScenes(richScenes, { excludeUnwatched: true, scoreFilter: "calibrated_only" });
    const score78Plus = filterFallbackScenes(richScenes, { excludeUnwatched: true, scoreFilter: "score_78_plus" });
    const score83Plus = filterFallbackScenes(richScenes, { excludeUnwatched: true, scoreFilter: "score_83_plus" });
    const uncalibratedOnly = filterFallbackScenes(richScenes, { excludeUnwatched: true, scoreFilter: "uncalibrated_only" });

    expect(watchedAll.map((s) => s.id)).toEqual(["v1-0", "v2-0", "v4-0", "v5-0"]);
    expect(filterFallbackScenes(richScenes, { excludeUnwatched: false, scoreFilter: "all" }).map((s) => s.id)).toEqual([
      "v1-0", "v2-0", "v3-0", "v4-0", "v5-0",
    ]);
    expect(calibratedOnly.map((s) => s.id)).toEqual(["v1-0", "v2-0", "v5-0"]);
    // v4-0 has aiOverallScore=92 but calibratedScore=null -> MUST NOT leak into 78+ or 83+
    expect(score78Plus.map((s) => s.id)).toEqual(["v1-0", "v2-0"]);
    expect(score83Plus.map((s) => s.id)).toEqual(["v1-0"]);
    expect(uncalibratedOnly.map((s) => s.id)).toEqual(["v4-0"]);

    // Exact band sum reconciliation: calibrated_only + uncalibrated_only === all, and score78Plus <= calibratedOnly
    expect(calibratedOnly.length + uncalibratedOnly.length).toBe(watchedAll.length);
    const below78Count = calibratedOnly.filter((s) => (s.calibratedScore ?? 0) < 78).length;
    const band78To82Count = calibratedOnly.filter((s) => (s.calibratedScore ?? 0) >= 78 && (s.calibratedScore ?? 0) < 83).length;
    expect(score83Plus.length + band78To82Count + below78Count).toBe(calibratedOnly.length);
  });

  it("keeps explicit full_watched scenes when excludeUnwatched is true while excluding metadata_only_unwatched", () => {
    const scopedScenes: SceneItem[] = [
      { ...sampleScenes[0], analysisObservationScope: "full_watched" },
      { ...sampleScenes[1], analysisObservationScope: null },
      { ...sampleScenes[2], analysisObservationScope: "metadata_only_unwatched" },
      { ...sampleScenes[3], analysisObservationScope: "triage_unverified_short" },
    ];
    expect(filterFallbackScenes(scopedScenes, { excludeUnwatched: true }).map((s) => s.id)).toEqual([
      "v1-0",
      "v2-0",
    ]);
  });

  it("filters out legacy scenes when excludeLegacyAnalysis is true", () => {
    const versionedScenes: SceneItem[] = [
      { ...sampleScenes[0], analysisVersion: "v3", analysisGeneratedAt: "2026-11-26T05:29:37.000Z" },
      { ...sampleScenes[1], analysisVersion: "legacy", analysisGeneratedAt: null },
      { ...sampleScenes[2] }, // undefined defaults to legacy
    ];

    expect(filterFallbackScenes(versionedScenes, { excludeLegacyAnalysis: false }).map((s) => s.id)).toEqual([
      "v1-0", "v2-0", "v3-0",
    ]);
    expect(filterFallbackScenes(versionedScenes, { excludeLegacyAnalysis: true }).map((s) => s.id)).toEqual([
      "v1-0",
    ]);
  });
});

describe("parent observation state in scene search", () => {
  const scene = { ...sampleScenes[0], analysisObservationScope: "full_watched" };
  function pool(parent: Partial<Video>, excludeUnwatched = true, item = scene) {
    return filterFallbackScenes([item], {
      videosById: new Map([[item.videoId, { id: item.videoId, ...parent } as Video]]),
      excludeUnwatched,
    });
  }

  it("rejects stale watched scenes for unwatched or pending parents", () => {
    expect(pool({ analysisObservationScope: "metadata_only_unwatched" })).toEqual([]);
    const pending = {
      analysisObservationScope: "full_watched",
      aiScoreBreakdown: { source: "rubric" as const, evaluationStatus: "pending_review" },
    };
    expect(pool(pending)).toEqual([]);
    expect(pool(pending, false)).toHaveLength(1);
  });

  it("uses the current explicit watched scope over a stale scene", () => {
    const stale = { ...scene, analysisObservationScope: "triage_unverified_short" };
    expect(pool({ analysisObservationScope: "full_video_watched" }, true, stale)[0]
      ?.analysisObservationScope).toBe("full_video_watched");
    expect(pool({ analysisObservationScope: null }, true, stale)).toEqual([]);
  });

  it("excludes orphans only when a parent index is supplied and filtering is enabled", () => {
    expect(filterFallbackScenes([scene], { videosById: new Map() })).toEqual([]);
    expect(filterFallbackScenes([scene], { videosById: new Map(), excludeUnwatched: false })).toHaveLength(1);
    expect(filterFallbackScenes([scene], {})).toHaveLength(1);
  });

  it("excludes a summary with all six AI evaluation fields cleared even after calibration", () => {
    const cleared = {
      analysisObservationScope: "full_watched", calibratedScore: 90,
      aiOverallScore: null, aiDirectionScore: null, aiTechniqueScore: null,
      aiOverallRating: "", aiDirectionRating: "", aiTechniqueRating: "",
    };
    expect(pool(cleared)).toEqual([]);
    expect(pool({ ...cleared, aiOverallRating: "B" })).toHaveLength(1);
    expect(pool(cleared, false)).toHaveLength(1);
  });

  it("never refills an explicitly empty result set, with or without keywords", async () => {
    expect((await searchScenes("", 1, [])).length).toBe(0);
    expect((await searchScenes("人物", 1, [])).length).toBe(0);
  });
});
