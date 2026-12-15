/**
 * TiDB の未分析・新規収集動画と G:\マイドライブ\iketeru_videos を突合し、
 * 未キャッシュ動画だけをプラットフォーム別の自動DLキュー JSON へ振り分けるスクリプト。
 *
 * - queue_non_youtube.json   : Vimeo(公開) 等の非YouTube動画（chibatmute / CHIBA-PC どちらも実行可）
 * - queue_youtube_chibapc.json : YouTube動画（D-027準拠・CHIBA-PC 専任）
 * - queue_summary.json       : 件数サマリ
 *
 * 使い方:
 *   node scripts/sync-auto-download-queue.mjs [--dry-run] [--only-unanalyzed] [--include-all-missing]
 *     [--cache-dir "G:\マイドライブ\iketeru_videos"]
 *     [--out-dir "G:\マイドライブ\iketeru_multi_pc_progress\auto_download_queue"]
 */

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const DEFAULT_CACHE_DIR = process.env.IKETERU_VIDEO_CACHE_DIR || "G:\\マイドライブ\\iketeru_videos";
const DEFAULT_OUT_DIR = "G:\\マイドライブ\\iketeru_multi_pc_progress\\auto_download_queue";
const SKIP_LIST_PATH = path.join(REPO_ROOT, "analysis", "claims", "_skip_list.json");
const VALID_MEDIA_EXTS = [".mp4", ".mov", ".mkv", ".webm", ".m4v"];
const MIN_VALID_BYTES = 10 * 1024;

export function normalizeVideoId(rawId) {
  return String(rawId || "").trim().replace(/^vimeo-/i, "");
}

export function detectPlatform(row) {
  const p = String(row?.platform || "").trim().toLowerCase();
  if (p === "youtube" || p === "vimeo") return p;
  const url = String(row?.videoUrl || row?.url || "").toLowerCase();
  if (url.includes("youtube.com") || url.includes("youtu.be")) return "youtube";
  if (url.includes("vimeo.com")) return "vimeo";
  return p || "other";
}

export function buildCanonicalUrl(id, platform, rawUrl) {
  const cleanId = normalizeVideoId(id);
  if (platform === "youtube") return `https://www.youtube.com/watch?v=${cleanId}`;
  if (platform === "vimeo") return `https://vimeo.com/${cleanId}`;
  return String(rawUrl || "").trim();
}

export function loadCachedVideoIds(cacheDir) {
  const cached = new Set();
  if (!cacheDir || !fs.existsSync(cacheDir)) return cached;
  const entries = fs.readdirSync(cacheDir, { withFileTypes: true });
  for (const ent of entries) {
    if (!ent.isFile()) continue;
    const ext = path.extname(ent.name).toLowerCase();
    if (!VALID_MEDIA_EXTS.includes(ext)) continue;
    const full = path.join(cacheDir, ent.name);
    try {
      const st = fs.statSync(full);
      if (st.size >= MIN_VALID_BYTES) {
        const stem = path.basename(ent.name, ext);
        cached.add(normalizeVideoId(stem));
      }
    } catch {
      // ignore stat errors
    }
  }
  return cached;
}

export function loadPermanentSkipIds(skipListPath = SKIP_LIST_PATH) {
  const skip = new Set();
  if (!skipListPath || !fs.existsSync(skipListPath)) return skip;
  try {
    const raw = JSON.parse(fs.readFileSync(skipListPath, "utf8"));
    for (const e of raw.entries || []) {
      if (e && e.retry_policy === "permanent" && e.video_id) {
        skip.add(normalizeVideoId(e.video_id));
      }
    }
  } catch {
    // ignore malformed skip list
  }
  return skip;
}

/**
 * 動画レコード群をキャッシュ・除外リスト・プラットフォームで分類する純粋関数
 */
export function classifyQueueItems(rows, { cachedIds, permanentSkipIds, onlyUnanalyzed = true, includeRestricted = false } = {}) {
  const cached = cachedIds || new Set();
  const skip = permanentSkipIds || new Set();
  const seen = new Set();

  const nonYoutube = [];
  const youtube = [];
  const stats = {
    total_input: rows.length,
    already_cached: 0,
    skipped_permanent: 0,
    skipped_unavailable: 0,
    skipped_restricted_non_yt: 0,
    skipped_analyzed: 0,
    queued_non_youtube: 0,
    queued_youtube: 0,
  };

  for (const row of rows) {
    const id = normalizeVideoId(row?.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);

    if (skip.has(id)) {
      stats.skipped_permanent++;
      continue;
    }

    const embedStatus = String(row?.embedStatus || "available").trim().toLowerCase();
    if (embedStatus === "unavailable") {
      stats.skipped_unavailable++;
      continue;
    }

    const hasAnalysis = Boolean(row?.aiAnalysis && String(row.aiAnalysis).trim().length > 20);
    if (onlyUnanalyzed && hasAnalysis) {
      stats.skipped_analyzed++;
      continue;
    }

    if (cached.has(id)) {
      stats.already_cached++;
      continue;
    }

    const platform = detectPlatform(row);
    const url = buildCanonicalUrl(id, platform, row?.videoUrl || row?.url);
    if (!url) continue;

    if (platform !== "youtube" && embedStatus === "restricted" && !includeRestricted) {
      stats.skipped_restricted_non_yt++;
      continue;
    }

    const item = {
      id,
      platform,
      url,
      title: String(row?.title || "").trim(),
      source: String(row?.source || "").trim(),
      embedStatus,
      addedDate: row?.addedDate ? String(row.addedDate).slice(0, 10) : "",
      hasAnalysis,
    };

    if (platform === "youtube") {
      youtube.push(item);
      stats.queued_youtube++;
    } else {
      nonYoutube.push(item);
      stats.queued_non_youtube++;
    }
  }

  // 新しい追加日順（新しい収集物を最優先）
  const sortNewestFirst = (a, b) => String(b.addedDate || "").localeCompare(String(a.addedDate || ""));
  nonYoutube.sort(sortNewestFirst);
  youtube.sort(sortNewestFirst);

  return { nonYoutube, youtube, stats };
}

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    onlyUnanalyzed: true,
    includeRestricted: false,
    cacheDir: DEFAULT_CACHE_DIR,
    outDir: DEFAULT_OUT_DIR,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--include-all-missing") opts.onlyUnanalyzed = false;
    else if (a === "--only-unanalyzed") opts.onlyUnanalyzed = true;
    else if (a === "--include-restricted") opts.includeRestricted = true;
    else if (a === "--cache-dir" && argv[i + 1]) opts.cacheDir = argv[++i];
    else if (a === "--out-dir" && argv[i + 1]) opts.outDir = argv[++i];
  }
  return opts;
}

async function fetchVideosFromTiDB(onlyUnanalyzed) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL が .env に設定されていません");
  const conn = await mysql.createConnection({ uri: url, ssl: { rejectUnauthorized: true } });
  try {
    const whereClause = onlyUnanalyzed
      ? "WHERE (aiAnalysis IS NULL OR TRIM(aiAnalysis) = '')"
      : "";
    const [rows] = await conn.query(
      `SELECT id, title, platform, videoUrl, embedStatus, source, addedDate,
              CASE WHEN aiAnalysis IS NOT NULL AND CHAR_LENGTH(TRIM(aiAnalysis)) > 20 THEN '1' ELSE '' END AS aiAnalysis
       FROM videos ${whereClause}
       ORDER BY addedDate DESC, id DESC`
    );
    return rows;
  } finally {
    await conn.end();
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const cachedIds = loadCachedVideoIds(opts.cacheDir);
  const permanentSkipIds = loadPermanentSkipIds(SKIP_LIST_PATH);
  const rows = await fetchVideosFromTiDB(opts.onlyUnanalyzed);

  const { nonYoutube, youtube, stats } = classifyQueueItems(rows, {
    cachedIds,
    permanentSkipIds,
    onlyUnanalyzed: opts.onlyUnanalyzed,
    includeRestricted: opts.includeRestricted,
  });

  const nowIso = new Date().toISOString();
  const summary = {
    generated_at: nowIso,
    mode: opts.onlyUnanalyzed ? "only_unanalyzed" : "all_missing",
    cache_dir: opts.cacheDir,
    cached_files_count: cachedIds.size,
    out_dir: opts.outDir,
    stats,
    sample_non_youtube: nonYoutube.slice(0, 5).map((x) => ({ id: x.id, platform: x.platform, title: x.title })),
    sample_youtube: youtube.slice(0, 5).map((x) => ({ id: x.id, addedDate: x.addedDate, title: x.title })),
  };

  if (opts.dryRun) {
    console.log(JSON.stringify({ dryRun: true, summary }, null, 2));
    return;
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  fs.writeFileSync(
    path.join(opts.outDir, "queue_non_youtube.json"),
    JSON.stringify({ generated_at: nowIso, count: nonYoutube.length, items: nonYoutube }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(opts.outDir, "queue_youtube_chibapc.json"),
    JSON.stringify({ generated_at: nowIso, count: youtube.length, items: youtube }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(opts.outDir, "queue_summary.json"),
    JSON.stringify(summary, null, 2) + "\n",
    "utf8"
  );

  console.log(JSON.stringify({ ok: true, summary }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error("[sync-auto-download-queue] ERROR:", err.message);
    process.exit(1);
  });
}
