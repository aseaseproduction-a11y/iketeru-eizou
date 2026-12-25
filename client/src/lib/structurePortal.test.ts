import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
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
} from "./structurePortal";

const DAILY_PROMOTED_PATH = path.resolve(
  __dirname,
  "..",
  "..",
  "public",
  "structure-data",
  "daily_viral_promoted.json",
);

const BUNDLE_PATH = path.resolve(
  __dirname,
  "..",
  "..",
  "public",
  "structure-data",
  "structure_bundle.json",
);

const HOOK_BUNDLE_PATH = path.resolve(
  __dirname,
  "..",
  "..",
  "public",
  "structure-data",
  "hook_bundle.json",
);

describe("Macro Structure & Emotional Arc Portal bundle & helpers", () => {
  const bundle: StructureBundle = JSON.parse(fs.readFileSync(BUNDLE_PATH, "utf-8"));

  it("loads Fail-Closed PASS bundle with >=50 ST-* recipes, >=24 ST-AP-* anti-patterns (incl. AI/Amateur slop), and >=460 unique verified videos", () => {
    expect(bundle.audit.status).toBe("PASS");
    expect(bundle.audit.error_count).toBe(0);
    expect(bundle.catalog.recipes.length).toBeGreaterThanOrEqual(50);
    expect(bundle.catalog.anti_patterns.length).toBeGreaterThanOrEqual(24);
    expect(bundle.catalog.anti_patterns.filter((a) => a.slop_type === "ai_slop").length).toBeGreaterThanOrEqual(4);
    expect(bundle.catalog.anti_patterns.filter((a) => a.slop_type === "amateur_slop").length).toBeGreaterThanOrEqual(4);
    expect(bundle.audit.unique_evidence_videos_verified).toBeGreaterThanOrEqual(460);

    for (const r of bundle.catalog.recipes) {
      const sum = r.beats.reduce((acc, b) => acc + b.ratio_pct, 0);
      expect(sum).toBe(100);
      expect(r.emotion_curve_10bin.arousal).toHaveLength(10);
      expect(r.measured_physical_profile.cut_density_10bin).toHaveLength(10);
      expect(r.measured_physical_profile.audio_energy_10bin).toHaveLength(10);
      for (const ev of r.evidence_videos) {
        expect(ev.measured_highlights.peak_audio_bin.sec_range).toBeTruthy();
        expect(ev.measured_highlights.edit_detection_note).toBeTruthy();
        expect(ev.score_source).toBeTruthy();
      }
    }
  });

  it("scales normalized 0-100% beats accurately to arbitrary durations", () => {
    const st002 = bundle.catalog.recipes.find((r) => r.id === "ST-002")!;
    const scaled = scaleBeatsToDuration(st002.beats, 30);
    expect(scaled[0].start_sec).toBe(0);
    expect(scaled[scaled.length - 1].end_sec).toBe(30);
    const totalDur = scaled.reduce((acc, b) => acc + b.duration_sec, 0);
    expect(totalDur).toBeCloseTo(30, 1);
  });

  it("filters recipes by domain, query, duration_fit, and purpose", () => {
    const byKeyword = filterStructureRecipes(bundle.catalog.recipes, { query: "遅延報酬" });
    expect(byKeyword.map((r) => r.id)).toContain("ST-003");
    const byMv = filterStructureRecipes(bundle.catalog.recipes, { domain: "mv_oped" });
    expect(byMv.length).toBeGreaterThanOrEqual(6);
    expect(byMv.map((r) => r.id)).toContain("ST-010");
    const byDoc = filterStructureRecipes(bundle.catalog.recipes, { domain: "doc_corp_interview" });
    expect(byDoc.length).toBeGreaterThanOrEqual(4);
    expect(byDoc.map((r) => r.id)).toContain("ST-015");
    expect(byDoc.map((r) => r.id)).toContain("ST-016");
    const byShort = filterStructureRecipes(bundle.catalog.recipes, { durationFit: "15s" });
    expect(byShort.length).toBeGreaterThanOrEqual(3);
  });

  it("builds timestamp deep links and AI Director brief with recipe & anti-pattern IDs", () => {
    expect(makeExternalTimestampUrl("https://www.youtube.com/watch?v=_ve4M4UsJQo", 105)).toBe(
      "https://www.youtube.com/watch?v=_ve4M4UsJQo&t=105s",
    );
    expect(makeExternalTimestampUrl("https://vimeo.com/260493809", 38)).toBe(
      "https://vimeo.com/260493809#t=38s",
    );
    const brief = buildStructureDirectorBrief(
      bundle.catalog.recipes[0],
      bundle.catalog.anti_patterns,
      60,
    );
    expect(brief).toContain("ST-001");
    expect(brief).toContain("ST-AP-001");
    expect(brief).toContain("60秒");
  });

  it("loads Fail-Closed PASS Layer 1 Marketing & Hook Bundle with >=48 HK-* recipes, >=10 HK-AP-* anti-patterns, action filters, and director brief", () => {
    const hkBundle: HookBundle = JSON.parse(fs.readFileSync(HOOK_BUNDLE_PATH, "utf-8"));
    expect(hkBundle.audit.status).toBe("PASS");
    expect(hkBundle.audit.error_count).toBe(0);
    expect(hkBundle.catalog.recipes.length).toBeGreaterThanOrEqual(48);
    expect(hkBundle.catalog.anti_patterns.length).toBeGreaterThanOrEqual(10);
    expect(hkBundle.audit.unique_evidence_videos_verified).toBeGreaterThanOrEqual(460);

    const matched = filterHookRecipes(hkBundle.catalog.recipes, { query: "日常" });
    expect(matched.map((r) => r.id)).toContain("HK-001");

    const bySave = filterHookRecipes(hkBundle.catalog.recipes, { primaryAction: "bookmark_save" });
    expect(bySave.length).toBeGreaterThanOrEqual(5);
    expect(bySave.map((r) => r.id)).toContain("HK-014");

    const byCv = filterHookRecipes(hkBundle.catalog.recipes, { primaryAction: "purchase_or_cv" });
    expect(byCv.length).toBeGreaterThanOrEqual(3);
    expect(byCv.map((r) => r.id)).toContain("HK-012");

    const hkBrief = buildHookDirectorBrief(
      hkBundle.catalog.recipes[0],
      hkBundle.catalog.anti_patterns,
    );
    expect(hkBrief).toContain("HK-001");
    expect(hkBrief).toContain("HK-AP-010");
    expect(hkBrief).toContain("【誰に（ターゲット層）】");
    expect(hkBrief).toContain("【起こしたい行動KPI】");
    expect(hkBrief).toContain("ST-002");
  });

  it("loads reverified daily_viral_promoted.json with A- (>=78) works only, separates AI vs calibrated scores, and links them to HK-* / ST-* recipes", () => {
    const promo: DailyViralPromotedBundle = JSON.parse(fs.readFileSync(DAILY_PROMOTED_PATH, "utf-8"));
    expect(promo.reverified_against_live_tidb).toBe(true);
    expect(promo.items.length).toBeGreaterThanOrEqual(2);
    for (const item of promo.items) {
      expect(item.ai_score).toBeGreaterThanOrEqual(78);
      expect(item.verified_pdrive_mp4).toBe(true);
      const isCalibrated =
        item.calibration_status === "calibrated_verified" ||
        item.calibration_status === "calibrated_unverified_genre";
      if (!isCalibrated) {
        expect(item.calibrated_score ?? null).toBeNull();
        expect(item.calibrated_rank ?? null).toBeNull();
        expect(item.measured_telemetry?.calibrated_score ?? null).toBeNull();
        expect(item.measured_telemetry?.calibrated_rank ?? null).toBeNull();
      }
    }
    expect(filterPromotedForRecipe(promo.items, { hookId: "HK-001" }).length).toBeGreaterThanOrEqual(1);
    expect(filterPromotedForRecipe(promo.items, { structureId: "ST-011" }).length).toBeGreaterThanOrEqual(1);
    const pageSrc = fs.readFileSync(
      path.resolve(__dirname, "..", "pages", "StructurePortalPage.tsx"),
      "utf-8",
    );
    expect(pageSrc).not.toContain("本編フル視聴再検証済");
  });
});
