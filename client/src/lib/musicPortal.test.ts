import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildProductionBriefOutput,
  buildYoutubeEmbedWithStart,
  parseAnalysisChapters,
} from "./musicPortal";

describe("Direct-link Music & Lyrics Portal helpers & isolation guards", () => {
  it("builds YouTube embed URL with start seconds and autoplay when seeking", () => {
    expect(buildYoutubeEmbedWithStart("https://www.youtube.com/embed/abc123", 0)).toBe(
      "https://www.youtube.com/embed/abc123?rel=0",
    );
    expect(buildYoutubeEmbedWithStart("https://www.youtube.com/embed/abc123", 74.8)).toBe(
      "https://www.youtube.com/embed/abc123?start=74&autoplay=1&rel=0",
    );
  });

  it("parses 11-chapter analysis markdown cleanly", () => {
    const md = "## 0. 総括\n意図判定: 【高密度レイヤー（足し算設計）】\n\n## 1. ジャンル\nファンク";
    const chs = parseAnalysisChapters(md);
    expect(chs).toHaveLength(2);
    expect(chs[0].heading).toBe("0. 総括");
    expect(chs[1].body).toBe("ファンク");
  });

  it("generates production brief, ACE seed prompt, and DAW skeleton JSON with recipe and anti-pattern IDs", () => {
    const out = buildProductionBriefOutput(
      [
        {
          id: "RC-BRK-001",
          domain: "music_rc",
          status: "verified_local",
          title: "空間維持ブレイクポケット",
          category: "break",
          plainSummary: "サビ前1拍の空間維持",
          whyItWorks: "デジタルゼロ切断を防ぐ",
          abstractBlueprint: "-48dBFS room tail",
          localChainSummary: "UADx Pure Plate",
          solvesAntiPatterns: ["AP-013"],
          promptSnippet: "サビ前1拍を-48dBFSで繋ぐ",
        },
      ],
      145,
      "F minor",
      "テスト方向性",
    );
    expect(out.chatgptBrief).toContain("RC-BRK-001");
    expect(out.chatgptBrief).toContain("AP-013");
    expect(out.aceSeedPrompt).toContain("145 BPM");
    const parsed = JSON.parse(out.dawSkeletonJson);
    expect(parsed.bpm).toBe(145);
    expect(parsed.applied_recipes).toEqual(["RC-BRK-001"]);
  });

  it("strictly preserves zero links from main iketeru-eizou pages (Home, MotionLibraryPage, Header, Sidebar, VideoModal) to /music or /lyrics", () => {
    const srcRoot = path.resolve(__dirname, "..");
    const guardedFiles = [
      path.join(srcRoot, "pages", "Home.tsx"),
      path.join(srcRoot, "pages", "MotionLibraryPage.tsx"),
      path.join(srcRoot, "components", "Header.tsx"),
      path.join(srcRoot, "components", "Sidebar.tsx"),
      path.join(srcRoot, "components", "VideoModal.tsx"),
    ];
    const forbiddenPatterns = [
      'href="/music"',
      'href="/music/',
      'href="/lyrics"',
      'href="/sections"',
      'setLocation("/music',
      "setLocation('/music",
      'setLocation("/lyrics',
      'setLocation("/sections',
    ];
    for (const file of guardedFiles) {
      const content = fs.readFileSync(file, "utf-8");
      for (const pat of forbiddenPatterns) {
        expect(content).not.toContain(pat);
      }
    }
  });

  it("validates exported portal_bundle.json (Fail-Closed Whisper quality gate & real Codex blind-evaluated tracks)", () => {
    const bundlePath = path.resolve(__dirname, "..", "..", "public", "music-data", "portal_bundle.json");
    expect(fs.existsSync(bundlePath)).toBe(true);
    const bundle = JSON.parse(fs.readFileSync(bundlePath, "utf-8"));
    expect(bundle.tracks.length).toBeGreaterThanOrEqual(10);
    expect(bundle.recipes.length).toBeGreaterThanOrEqual(25);

    let verifiedGroundTruthCount = 0;
    for (const tr of bundle.tracks) {
      expect(tr.scores.overallScore).toBeGreaterThanOrEqual(0);
      expect(tr.scores.overallScore).toBeLessThanOrEqual(100);
      expect(tr.sectionRows[0].startMmss).toBe("00:00");
      expect(tr.analysisMarkdown).not.toContain("`");
      expect(tr.groundTruthVerification).toBeDefined();
      if (
        tr.groundTruthVerification?.lyrics?.verified ||
        tr.groundTruthVerification?.chords?.verified
      ) {
        verifiedGroundTruthCount += 1;
      }
      if (
        !tr.groundTruthVerification?.lyrics?.verified &&
        tr.lyricsSourceType === "faster_whisper_auto"
      ) {
        expect(tr.analysisMarkdown).toContain("【自動聞き取り・要確認】");
        // 4項目品質ゲート: 8行以上・60モーラ以上必須
        expect(tr.prosodySummary.line_count).toBeGreaterThanOrEqual(8);
        expect(tr.prosodySummary.total_mora_count).toBeGreaterThanOrEqual(60);
      }
    }
    expect(verifiedGroundTruthCount).toBeGreaterThanOrEqual(5);
  });
});
