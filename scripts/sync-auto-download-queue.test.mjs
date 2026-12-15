import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import {
  buildCanonicalUrl,
  classifyQueueItems,
  detectPlatform,
  normalizeVideoId,
} from "./sync-auto-download-queue.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAS_DIR = path.join(__dirname, "gas");

test("sync-auto-download-queue: classifies YouTube, public Vimeo, cached, skip, restricted, analyzed", () => {
  const rows = [
    { id: "abc12345678", platform: "youtube", videoUrl: "https://www.youtube.com/watch?v=abc12345678", title: "YT New", embedStatus: "available", addedDate: "2026-12-06", aiAnalysis: "" },
    { id: "vimeo-987654321", platform: "vimeo", videoUrl: "https://vimeo.com/987654321", title: "Vimeo New", embedStatus: "available", addedDate: "2026-12-05", aiAnalysis: "" },
    { id: "111222333", platform: "vimeo", videoUrl: "https://vimeo.com/111222333", title: "Vimeo Restricted", embedStatus: "restricted", addedDate: "2026-12-06", aiAnalysis: "" },
    { id: "cached12345", platform: "youtube", videoUrl: "https://www.youtube.com/watch?v=cached12345", title: "Cached YT", embedStatus: "available", addedDate: "2026-12-06", aiAnalysis: "" },
    { id: "permSkip001", platform: "youtube", videoUrl: "https://www.youtube.com/watch?v=permSkip001", title: "Skip", embedStatus: "available", addedDate: "2026-12-06", aiAnalysis: "" },
    { id: "unavail0001", platform: "youtube", videoUrl: "https://www.youtube.com/watch?v=unavail0001", title: "Dead", embedStatus: "unavailable", addedDate: "2026-12-06", aiAnalysis: "" },
    { id: "analyzed001", platform: "youtube", videoUrl: "https://www.youtube.com/watch?v=analyzed001", title: "Done", embedStatus: "available", addedDate: "2026-12-06", aiAnalysis: "0. 概要：すでに分析済みの長いレポート本文..." },
  ];

  const { nonYoutube, youtube, stats } = classifyQueueItems(rows, {
    cachedIds: new Set(["cached12345"]),
    permanentSkipIds: new Set(["permSkip001"]),
    onlyUnanalyzed: true,
    includeRestricted: false,
  });

  assert.equal(youtube.length, 1);
  assert.equal(youtube[0].id, "abc12345678");
  assert.equal(nonYoutube.length, 1);
  assert.equal(nonYoutube[0].id, "987654321");
  assert.equal(nonYoutube[0].url, "https://vimeo.com/987654321");
  assert.equal(stats.already_cached, 1);
  assert.equal(stats.skipped_permanent, 1);
  assert.equal(stats.skipped_unavailable, 1);
  assert.equal(stats.skipped_restricted_non_yt, 1);
  assert.equal(stats.skipped_analyzed, 1);
});

test("sync-auto-download-queue: helper normalizations", () => {
  assert.equal(normalizeVideoId("vimeo-12345678"), "12345678");
  assert.equal(detectPlatform({ videoUrl: "https://youtu.be/dQw4w9WgXcQ" }), "youtube");
  assert.equal(buildCanonicalUrl("vimeo-12345678", "vimeo", ""), "https://vimeo.com/12345678");
});

test("GAS TriggerSetup.gs: setupCollectionOnlyTriggers removes legacy Gemini triggers and installs 5 collection triggers", () => {
  const triggers = [
    { getHandlerFunction: () => "safetyBatchWatcherJob" },
    { getHandlerFunction: () => "dailyQuotaResetJob" },
    { getHandlerFunction: () => "runDailyCorporateRecruitCollector" },
  ];
  const created = [];
  let processBatchCalled = false;

  const sandbox = {
    Logger: { log: () => {} },
    ScriptApp: {
      WeekDay: { MONDAY: "MONDAY" },
      getProjectTriggers: () => [...triggers],
      deleteTrigger: (t) => {
        const idx = triggers.indexOf(t);
        if (idx >= 0) triggers.splice(idx, 1);
      },
      newTrigger: (fnName) => {
        const builder = {
          timeBased: () => builder,
          atHour: () => builder,
          nearMinute: () => builder,
          everyDays: () => builder,
          onWeekDay: () => builder,
          inTimezone: () => builder,
          create: () => {
            created.push(fnName);
            triggers.push({ getHandlerFunction: () => fnName });
          },
        };
        return builder;
      },
    },
    processBatchQueue: () => {
      processBatchCalled = true;
    },
    runDailySiteCrawl: () => ({ ok: true, added: 2 }),
    fetchAllTrendingVideos: () => ({ ok: true, added: 3 }),
    syncLatestVideosFromDB: () => {},
    writeExecutionLog_: () => {},
  };

  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(GAS_DIR, "TriggerSetup.gs"), "utf8"), sandbox);

  const res = sandbox.setupCollectionOnlyTriggers();
  assert.equal(res.ok, true);
  assert.equal(res.removed, 3);
  assert.equal(res.installed, 5);
  assert.deepEqual(created, [
    "dailyDbSyncJob",
    "runDailyCorporateRecruitCollector",
    "repairSheetRows",
    "dailyCollectionOnlyJob",
    "weeklyCreatorCollectionJob",
  ]);
  assert.equal(triggers.some((t) => t.getHandlerFunction() === "safetyBatchWatcherJob"), false);

  const runRes = sandbox.dailyCollectionOnlyJob();
  assert.equal(runRes.added, 5);
  assert.equal(processBatchCalled, false);
});

test("GAS TrendingCollector.gs & SiteCrawler.gs & CreatorCollector.gs: quality filters, RSS feeds, favorite directors, Vimeo 未分析", () => {
  const insertedRows = [];
  const mockSheet = {
    getDataRange: () => ({ getValues: () => [["id", "status"]] }),
    insertRowsBefore: () => {},
    getRange: () => ({
      setValues: (rows) => insertedRows.push(...rows),
    }),
  };

  const sandbox = {
    Logger: { log: () => {} },
    Utilities: {
      sleep: () => {},
      formatDate: () => "2026-12-06",
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: () => "",
      }),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: () => mockSheet,
        getActiveSheet: () => mockSheet,
      }),
      flush: () => {},
    },
    UrlFetchApp: {
      fetch: () => ({
        getResponseCode: () => 200,
        getContentText: () => JSON.stringify({ ok: true, thumbnail_url: "https://example.com/thumb.jpg" }),
      }),
    },
    CONFIG: { BASE_URL: "https://iketeru-eizou.vercel.app" },
  };

  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(GAS_DIR, "TrendingCollector.gs"), "utf8"), sandbox);
  vm.runInContext(fs.readFileSync(path.join(GAS_DIR, "SiteCrawler.gs"), "utf8"), sandbox);
  vm.runInContext(fs.readFileSync(path.join(GAS_DIR, "CreatorCollector.gs"), "utf8"), sandbox);

  // Quality gates
  assert.equal(sandbox.isExcludedVideo("【切り抜き】神回まとめ", ""), true);
  assert.equal(sandbox.isExcludedVideo("Song (Lyric Video)", ""), true);
  assert.equal(sandbox.isExcludedVideo("Artist - Track (Official Music Video)", "Directed by Yuma Saito"), false);
  assert.equal(sandbox.hasCraftSignal("Artist - Track (Official Music Video)", "Directed by Yuma Saito"), true);
  assert.equal(sandbox.hasCraftSignal("今日の雑談", "ただの日常です"), false);

  // Vimeo registered as 未分析 (not 対象外)
  const addedCount = sandbox.registerNewTrendingVideos([
    { id: "vimeo-123456789", title: "Craft Short", platform: "vimeo", url: "https://vimeo.com/123456789", source: "トレンド: Vimeo Staff Picks" },
  ]);
  assert.equal(addedCount, 1);
  assert.equal(insertedRows[0][0], "123456789");
  assert.equal(insertedRows[0][1], "未分析");

  // SiteCrawler RSS targets & HTML/XML extraction
  const rssNames = vm.runInContext("CRAWL_TARGETS.filter(t => t.type === 'rss').map(t => t.name)", sandbox);
  assert.equal(rssNames.includes("Motionographer"), true);
  assert.equal(rssNames.includes("Stash Media"), true);
  assert.equal(rssNames.includes("Directors Notes"), true);
  assert.equal(rssNames.includes("Vimeo Staff Picks RSS"), true);

  const extracted = [];
  sandbox.siteCrawlerExtractVideosFromHtml_('<item><link>https://vimeo.com/765432109</link><p>https://youtu.be/abcdefghijk</p></item>', extracted);
  assert.equal(extracted.length, 2);

  // CreatorCollector includes favorite directors from user-visual-taste.md
  const creatorLabels = vm.runInContext("TARGET_CREATORS.map(c => c.label)", sandbox);
  for (const name of ["Yuma Saito", "エジエレキ", "島猛", "擬態するメタ", "山口駿", "karekitsune", "yonayona graphics"]) {
    assert.equal(creatorLabels.includes(name), true, `missing creator ${name}`);
  }
});

test("GAS all 6 files loaded together in BOTH orders: zero symbol collisions, x-admin-api-key header, 64-char source cap, 401 fallback", () => {
  const gsFiles = [
    "TriggerSetup.gs",
    "SiteCrawler.gs",
    "TrendingCollector.gs",
    "CreatorCollector.gs",
    "corporate_recruit_collector.gs",
    "ikedou_sheet_manager.gs",
  ];

  for (const order of [gsFiles, [...gsFiles].reverse()]) {
    const fetchCalls = [];
    const insertedRows = [];
    const mockSheet = {
      getDataRange: () => ({ getValues: () => [["id", "status"]] }),
      getLastRow: () => 1,
      insertRowsBefore: () => {},
      getRange: () => ({
        getValues: () => [[]],
        setValues: (rows) => insertedRows.push(...rows),
      }),
    };

    let mockStatus = 200;
    const sandbox = {
      Logger: { log: () => {} },
      Utilities: {
        sleep: () => {},
        formatDate: () => "2026-12-06",
      },
      PropertiesService: {
        getScriptProperties: () => ({
          getProperty: (k) => (k === "IKETERU_ADMIN_API_KEY" ? "test-admin-secret" : ""),
        }),
      },
      SpreadsheetApp: {
        getActiveSpreadsheet: () => ({
          getSheetByName: () => mockSheet,
          getActiveSheet: () => mockSheet,
          getSheets: () => [mockSheet],
        }),
        flush: () => {},
      },
      UrlFetchApp: {
        fetch: (url, opts) => {
          fetchCalls.push({ url, opts });
          return {
            getResponseCode: () => mockStatus,
            getContentText: () => JSON.stringify({ ok: mockStatus === 200 }),
          };
        },
      },
      CONFIG: { BASE_URL: "https://iketeru-eizou.vercel.app" },
    };

    vm.createContext(sandbox);
    for (const file of order) {
      vm.runInContext(fs.readFileSync(path.join(GAS_DIR, file), "utf8"), sandbox, { filename: file });
    }

    // Both extractors work independently without colliding
    const scOut = [];
    sandbox.siteCrawlerExtractVideosFromHtml_('<a href="https://youtu.be/abcdefghijk">x</a>', scOut);
    assert.equal(scOut.length, 1);

    const corpOut = [];
    sandbox.extractVideosFromHtml_('<title>Recruit</title><a href="https://vimeo.com/987654321">v</a>', "src", corpOut, new Set());
    assert.equal(corpOut.length, 1);

    // registerVideoToDB sends x-admin-api-key and truncates source to <= 64 chars
    const longSource = "採用サイト巡回(https://example.co.jp/very/long/path/that/definitely/exceeds/sixty/four/characters)";
    const ok200 = sandbox.registerVideoToDB({
      id: "abcdefghijk",
      platform: "youtube",
      url: "https://www.youtube.com/watch?v=abcdefghijk",
      title: "Test Video",
      source: longSource,
    });
    assert.equal(ok200, true);
    const lastCall = fetchCalls[fetchCalls.length - 1];
    assert.equal(lastCall.opts.headers["x-admin-api-key"], "test-admin-secret");
    const sentJson = JSON.parse(lastCall.opts.payload).json;
    assert.equal(sentJson.source.length <= 64, true);

    // 401 DB failure still appends to Sheet with DB未同期 note instead of dropping video
    mockStatus = 401;
    const addedOn401 = sandbox.registerNewTrendingVideos([
      { id: "vimeo-555666777", platform: "vimeo", url: "https://vimeo.com/555666777", title: "Fallback Video", source: "Vimeo" },
    ]);
    assert.equal(addedOn401, 1);
    assert.match(insertedRows[insertedRows.length - 1][7], /DB未同期/);
  }
});
