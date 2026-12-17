import fs from "fs";
import path from "path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import {
  MOTION_CARDS,
  canExportCustomAeJsx,
  generateCustomAeJsx,
  resolveLocalPresetVideoUrl,
} from "./motionDictionary";
import MotionDetailModal from "../components/motion/MotionDetailModal";

const ALL_PRESETS = MOTION_CARDS.flatMap((c) => c.presets);
const PRESET_CARDS = MOTION_CARDS.filter((c) => c.presets.length > 0);

describe("Motion Dictionary 18/18 Verified Regression", () => {
  it("contains 75 cards and 18/18 Verified presets with production_verified at 18/18", () => {
    expect(MOTION_CARDS.length).toBe(75);
    expect(ALL_PRESETS.length).toBe(18);
    const verified = ALL_PRESETS.filter((p) => p.status === "Verified");
    expect(verified.length).toBe(18);
    const editVerified = verified.filter((p: any) => p.verification_axes?.editability_verified).length;
    const prodVerified = verified.filter((p: any) => p.verification_axes?.production_verified).length;
    expect(editVerified).toBe(18);
    expect(prodVerified).toBe(18);
  });

  it("exports valid Z-guarded AE .jsx for all 15 AE presets and rejects 3 non-AE presets", () => {
    let aeCount = 0;
    let nonAeCount = 0;
    for (const p of ALL_PRESETS) {
      const targets = (p.implementations ?? []).map((i) => i.target);
      const isAe = targets.includes("after_effects_jsx");
      if (isAe) {
        aeCount++;
        expect(canExportCustomAeJsx(p)).toBe(true);
        const jsx = generateCustomAeJsx(p, { text: "TEST LINE", accentHex: "#00c896" });
        expect(jsx).toBeTruthy();
        expect((jsx || "").length).toBeGreaterThan(400);
        expect(jsx).toContain("layer.threeDLayer && xyz.length === 3");
        expect(jsx).not.toMatch(/\.property\("ADBE Position"\)\.setValue\(/);
      } else {
        nonAeCount++;
        expect(canExportCustomAeJsx(p)).toBe(false);
        expect(generateCustomAeJsx(p, { text: "TEST", accentHex: "#00c896" })).toBeNull();
      }
    }
    expect(aeCount).toBe(15);
    expect(nonAeCount).toBe(3);
  });

  it("resolves all 18 preset MP4s to public /motion-presets/ files with zero local path leaks", () => {
    const root = process.cwd();
    for (const p of ALL_PRESETS) {
      expect(p.reproduced_mp4 || "").not.toMatch(/iketeru_local_cache|[A-Za-z]:[/\\]/);
      const url = resolveLocalPresetVideoUrl(p.reproduced_mp4);
      expect(url).toMatch(/^\/motion-presets\/.+\.mp4$/);
      const pubFile = path.join(root, "client", "public", url!.replace(/^\//, ""));
      const distFile = path.join(root, "dist", "public", url!.replace(/^\//, ""));
      expect(fs.existsSync(pubFile)).toBe(true);
      expect(fs.statSync(pubFile).size).toBeGreaterThan(10000);
      expect(fs.existsSync(distFile)).toBe(true);
      expect(fs.statSync(distFile).size).toBe(fs.statSync(pubFile).size);
    }
  });

  it("renders all 18 preset modals cleanly: AE 15 show JSX UI, non-AE 3 hide AE JSX UI and show target-tool badge + video", () => {
    let aeModalPresets = 0;
    let nonAeModalPresets = 0;

    for (const card of PRESET_CARDS) {
      const html = renderToStaticMarkup(
        React.createElement(MotionDetailModal, {
          card,
          onClose: () => {},
          onAddToTray: () => {},
          isInTray: () => false,
        })
      );
      expect(html).toContain("<video");
      expect(html).not.toMatch(/監査合格|実測合格/);

      const hasAe = card.presets.some((p) =>
        (p.implementations ?? []).some((i) => i.target === "after_effects_jsx")
      );
      if (hasAe) {
        aeModalPresets += card.presets.length;
        expect(html).toContain("AE .jsx テンプレート保存（素材差替版）");
        expect(html).toContain(".jsx コピー");
        expect(html).not.toContain('data-testid="non-ae-preset-info"');
      } else {
        nonAeModalPresets += card.presets.length;
        expect(html).toContain('data-testid="non-ae-preset-info"');
        expect(html).not.toContain("AE .jsx テンプレート保存");
        expect(html).not.toContain("カスタムJSX未対応");
        expect(html).not.toContain(".jsx コピー");
        expect(html).not.toContain("After Effects で自作素材へ差し替え可能");
      }

      for (const p of card.presets) {
        const expectedUrl = resolveLocalPresetVideoUrl(p.reproduced_mp4)!;
        expect(html).toContain(`src="${expectedUrl}"`);
      }
    }

    expect(aeModalPresets).toBe(15);
    expect(nonAeModalPresets).toBe(3);
  });

  it("produces clean production index.html with 0 unresolved analytics placeholders and 0 unload listeners", () => {
    const htmlPath = path.join(process.cwd(), "dist", "public", "index.html");
    expect(fs.existsSync(htmlPath)).toBe(true);
    const html = fs.readFileSync(htmlPath, "utf-8");
    expect(html).not.toContain("%VITE_ANALYTICS_ENDPOINT%");
    expect(html).not.toContain("%VITE_ANALYTICS_WEBSITE_ID%");
    expect(html).not.toMatch(/addEventListener\(\s*["']unload["']/);
    expect(html.length).toBeLessThan(20000);
  });
});
