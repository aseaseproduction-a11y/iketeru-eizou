/**
 * 採用動画・中小企業ブランディングムービー自動収集モジュール (GAS版 v2.0 / 完全無料)
 *
 * 24列構成の「シート1」（A〜X列）に完全準拠し、以下を提供します:
 *   - 案1: 映像制作会社Works / 採用サイトギャラリーの定期巡回 (UrlFetchApp + 429/5xxリトライ)
 *   - 案2: Google Custom Search JSON API (無料枠1日100クエリ) による採用サイト探索
 *   - 案3連携: Webアプリ doPost(e) / doGet(e)（任意 GAS_WEBHOOK_SECRET 認証付き）
 *   - Vimeo ID 正規化（`vimeo-` プレフィックスを付けず純粋な数字IDで重複排除）
 *   - 汎用ページタイトル時の YouTube / Vimeo oEmbed タイトル自動補完
 *   - LockService 排他制御 + `実行ログ` シートへの自動テレメトリ記録
 *
 * スクリプトプロパティ設定:
 *   - GOOGLE_CSE_API_KEY : (任意) Google Cloud Custom Search API キー
 *   - GOOGLE_CSE_CX      : (任意) Programmable Search Engine ID
 *   - GAS_WEBHOOK_SECRET : (任意) doPost(e) Webhook 検証シークレット
 */

const CORP_COLLECTOR_CONFIG = {
  SHEET_NAME: 'シート1',
  LOG_SHEET_NAME: '実行ログ',
  TOTAL_COLUMNS: 24,

  // 実シート列番号（1始まり: A=1 .. X=24）
  ID_COLUMN_INDEX: 1,          // A: 動画ID
  STATUS_COLUMN_INDEX: 2,      // B: ステータス
  TITLE_COLUMN_INDEX: 3,       // C: タイトル
  PLATFORM_COLUMN_INDEX: 4,    // D: プラットフォーム
  URL_COLUMN_INDEX: 5,         // E: 動画URL
  DELETE_FLAG_COLUMN_INDEX: 7, // G: 削除フラグ(承認用)
  EDIT_URL_COLUMN_INDEX: 9,    // I: 編集URL
  SOURCE_COLUMN_INDEX: 16,     // P: 取得元 (Source)

  INITIAL_STATUS: '未分析',
  VERCEL_EDIT_BASE: 'https://iketeru-eizou.vercel.app/?video=',

  // 実行制限（GAS 6分制限対策）
  MAX_RUNTIME_MS: 270000,
  MAX_NEW_VIDEOS_PER_RUN: 40,
  MAX_DETAIL_PAGES_PER_SOURCE: 8,
  MAX_CSE_QUERIES_PER_RUN: 5,
  LOCK_WAIT_MS: 30000,
  HTTP_MAX_RETRIES: 2,
  MAX_LOG_ROWS: 500,
};

/**
 * 案1: 採用動画・中小企業ブランディング動画が集まりやすい制作会社Works・Webギャラリー
 */
const GALLERY_AND_WORKS_SOURCES = [
  {
    name: '制作実績: 採用/企業動画系ギャラリー (MUUUUU.ORG)',
    url: 'https://muuuuu.org/category/tag/recruit',
    followDetailLinks: true,
    detailLinkPattern: /https?:\/\/muuuuu\.org\/[a-z0-9_-]+\.html/gi,
  },
  {
    name: '制作実績: SANKOU! リクルート・採用サイト',
    url: 'https://sankoudesign.com/category/recruit/',
    followDetailLinks: true,
    detailLinkPattern: /https?:\/\/sankoudesign\.com\/web\/[a-z0-9_-]+\/?/gi,
  },
  {
    name: '制作実績: 動画幹事 採用動画事例まとめ',
    url: 'https://douga-kanji.com/posts/recruit-movie',
    followDetailLinks: false,
  },
  {
    name: '制作実績: 動画制作会社Crevo Works (採用・会社紹介)',
    url: 'https://crevo.jp/projects/?category=recruit',
    followDetailLinks: true,
    detailLinkPattern: /https?:\/\/crevo\.jp\/projects\/\d+\/?/gi,
  },
  {
    name: '制作実績: プルークス 採用動画実績',
    url: 'https://proox.co.jp/works/category/recruit/',
    followDetailLinks: true,
    detailLinkPattern: /https?:\/\/proox\.co\.jp\/works\/\d+\/?/gi,
  },
];

/**
 * 案2: Google Custom Search API 用クエリローテーション
 */
const CSE_RECRUIT_QUERIES = [
  'inurl:recruit ("youtube.com/embed" OR "youtu.be") "採用"',
  'inurl:saiyo ("youtube.com/embed" OR "youtu.be")',
  '"採用ムービー" OR "リクルートムービー" site:.co.jp ("youtube.com" OR "youtu.be")',
  '"会社紹介動画" OR "企業ブランドムービー" site:.co.jp ("youtube.com/embed" OR "youtu.be")',
  '"社員インタビュー" "採用" site:.co.jp ("youtube.com/embed" OR "youtu.be")',
  '"ブランドムービー" 中小企業 OR 製造業 OR 建設業 ("youtube.com" OR "vimeo.com")',
  '"コーポレートムービー" site:.co.jp ("youtube.com/embed" OR "vimeo.com")',
  'inurl:company ("youtube.com/embed" OR "youtu.be") "想い" OR "理念"',
];

/**
 * メインエントリポイント（毎日トリガーまたはメニューから実行）
 */
function runDailyCorporateRecruitCollector() {
  const startedAt = Date.now();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CORP_COLLECTOR_CONFIG.LOCK_WAIT_MS)) {
    Logger.log('他プロセス実行中のためロック取得失敗: スキップします');
    recordCollectorLog_('runDailyCorporateRecruitCollector', 0, 0, 0, 1, 0, 'Lock timeout');
    return { ok: false, error: 'Lock timeout', added: 0 };
  }

  let errorCount = 0;
  const zeroYieldSources = [];
  let added = 0;
  let scannedCount = 0;

  try {
    const sheet = getTargetSheet_();
    if (!sheet) {
      Logger.log('対象シートが見つかりません: ' + CORP_COLLECTOR_CONFIG.SHEET_NAME);
      recordCollectorLog_('runDailyCorporateRecruitCollector', 0, 0, 0, 1, 0, 'Target sheet not found');
      return { ok: false, error: 'Sheet not found', added: 0 };
    }

    const existingIds = loadExistingVideoIds_(sheet);
    const discovered = [];

    // 1. 案1: 制作会社Works・ギャラリー巡回
    for (let i = 0; i < GALLERY_AND_WORKS_SOURCES.length; i++) {
      if (isTimeOrCountLimitReached_(startedAt, discovered.length)) break;
      const src = GALLERY_AND_WORKS_SOURCES[i];
      try {
        const items = crawlStaticSource_(src, existingIds, startedAt);
        scannedCount += items.length;
        if (items.length === 0) {
          zeroYieldSources.push(src.name);
        }
        for (const item of items) {
          if (!existingIds.has(item.videoId)) {
            existingIds.add(item.videoId);
            discovered.push(item);
          }
        }
      } catch (e) {
        errorCount++;
        Logger.log('[案1エラー] ' + src.name + ': ' + e.message);
      }
    }

    // 2. 案2: Google Custom Search API による採用サイト探索
    if (!isTimeOrCountLimitReached_(startedAt, discovered.length)) {
      try {
        const cseItems = searchViaCustomSearchApi_(existingIds, startedAt);
        scannedCount += cseItems.length;
        for (const item of cseItems) {
          if (!existingIds.has(item.videoId)) {
            existingIds.add(item.videoId);
            discovered.push(item);
          }
        }
      } catch (e) {
        errorCount++;
        Logger.log('[案2エラー] Custom Search: ' + e.message);
      }
    }

    // 3. 汎用タイトルを oEmbed で補完
    for (const item of discovered) {
      if (isTimeOrCountLimitReached_(startedAt, 0)) break;
      if (isGenericPageTitle_(item.title, item.source)) {
        const oembedTitle = fetchOembedTitle_(item.videoId, item.platform);
        if (oembedTitle) {
          item.title = oembedTitle;
        }
      }
    }

    // 4. シートへ24列形式で追記
    added = appendDiscoveredVideos_(sheet, discovered);
    const elapsedSec = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
    const notes = zeroYieldSources.length > 0
      ? '0件ソース: ' + zeroYieldSources.slice(0, 3).join(', ')
      : '正常完了';

    recordCollectorLog_(
      'runDailyCorporateRecruitCollector',
      scannedCount,
      added,
      0,
      errorCount,
      elapsedSec,
      notes
    );
    Logger.log('完了: 新規追加 ' + added + ' 本 (所要時間 ' + elapsedSec + ' 秒)');
    return { ok: true, scanned: scannedCount, added: added, errors: errorCount, elapsedSec: elapsedSec };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Webアプリ GET エンドポイント（ヘルスチェック用）
 */
function doGet(e) {
  const payload = {
    ok: true,
    service: 'ikedou-corporate-recruit-collector',
    version: '2.0',
    sheetName: CORP_COLLECTOR_CONFIG.SHEET_NAME,
    timestamp: new Date().toISOString(),
  };
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Webアプリ POST エンドポイント（Playwright / 外部クローラ連携用）
 */
function doPost(e) {
  let data = {};
  try {
    const rawBody = e && e.postData && e.postData.contents ? String(e.postData.contents) : '{}';
    data = JSON.parse(rawBody);
  } catch (err) {
    return jsonResponse_({ ok: false, error: 'Invalid JSON payload' });
  }

  if (!verifyWebhookSecret_(e, data)) {
    return jsonResponse_({ ok: false, error: 'Unauthorized' });
  }

  const action = data && data.action ? String(data.action) : '';
  if (action === 'add_recruit_videos' || (!action && Array.isArray(data.videos))) {
    const result = handleRecruitWebhook_(data);
    return jsonResponse_(result);
  }

  return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
}

/**
 * 案3連携: GitHub Actions (Playwright) から POST された候補を追記する
 */
function handleRecruitWebhook_(payload) {
  const startedAt = Date.now();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CORP_COLLECTOR_CONFIG.LOCK_WAIT_MS)) {
    return { ok: false, error: 'Lock timeout' };
  }

  try {
    const sheet = getTargetSheet_();
    if (!sheet) return { ok: false, error: 'Sheet not found' };

    const existingIds = loadExistingVideoIds_(sheet);
    const candidates = Array.isArray(payload && payload.videos) ? payload.videos : [];
    const toAdd = [];

    for (const c of candidates) {
      if (!c) continue;
      const vid = extractVideoIdFromUrl_(c.url || '') || normalizeRawVideoId_(c.videoId || c.id || '', c.platform || '');
      if (!vid || existingIds.has(vid.id)) continue;
      existingIds.add(vid.id);

      let title = decodeHtmlEntities_(String(c.title || '')).trim();
      if (isGenericPageTitle_(title, c.source || '')) {
        const enriched = fetchOembedTitle_(vid.id, vid.platform);
        if (enriched) title = enriched;
      }
      if (!title) {
        title = '採用・企業動画 (' + vid.id + ')';
      }

      toAdd.push({
        videoId: vid.id,
        platform: vid.platform,
        url: vid.canonicalUrl,
        title: title,
        source: String(c.source || 'Playwright巡回(採用サイト)'),
      });
    }

    const added = appendDiscoveredVideos_(sheet, toAdd);
    const elapsedSec = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
    recordCollectorLog_(
      'handleRecruitWebhook',
      candidates.length,
      added,
      0,
      0,
      elapsedSec,
      'Webhook received=' + candidates.length
    );
    return { ok: true, received: candidates.length, added: added };
  } finally {
    lock.releaseLock();
  }
}

/* ==================== 内部ヘルパー ==================== */

function verifyWebhookSecret_(e, data) {
  const expected = PropertiesService.getScriptProperties().getProperty('GAS_WEBHOOK_SECRET');
  if (!expected) return true; // シークレット未設定時はオープン許可（互換維持）

  const paramSecret = e && e.parameter && e.parameter.secret ? String(e.parameter.secret) : '';
  const bodySecret = data && data.secret ? String(data.secret) : '';
  let headerSecret = '';
  if (e && e.headers) {
    headerSecret = String(
      e.headers['x-webhook-secret'] ||
      e.headers['X-Webhook-Secret'] ||
      e.headers['authorization'] ||
      e.headers['Authorization'] ||
      ''
    ).replace(/^Bearer\s+/i, '');
  }
  const provided = bodySecret || headerSecret || paramSecret;
  return provided === expected;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function crawlStaticSource_(src, existingIds, startedAt) {
  const results = [];
  const html = fetchHtmlSafe_(src.url);
  if (!html) return results;

  extractVideosFromHtml_(html, src.name, results, existingIds);

  if (src.followDetailLinks && src.detailLinkPattern) {
    const matches = html.match(src.detailLinkPattern) || [];
    const uniqueLinks = Array.from(new Set(matches)).slice(0, CORP_COLLECTOR_CONFIG.MAX_DETAIL_PAGES_PER_SOURCE);

    for (const link of uniqueLinks) {
      if (isTimeOrCountLimitReached_(startedAt, results.length)) break;
      Utilities.sleep(400);
      const detailHtml = fetchHtmlSafe_(link);
      if (!detailHtml) continue;
      extractVideosFromHtml_(detailHtml, src.name, results, existingIds);

      const externalUrl = extractExternalCompanySiteUrl_(detailHtml, link);
      if (externalUrl) {
        Utilities.sleep(400);
        const corpHtml = fetchHtmlSafe_(externalUrl);
        if (corpHtml) {
          extractVideosFromHtml_(corpHtml, '採用サイト巡回(' + externalUrl + ')', results, existingIds);
        }
      }
    }
  }
  return results;
}

function searchViaCustomSearchApi_(existingIds, startedAt) {
  const props = PropertiesService.getScriptProperties();
  const apiKey = props.getProperty('GOOGLE_CSE_API_KEY');
  const cx = props.getProperty('GOOGLE_CSE_CX');
  if (!apiKey || !cx) {
    Logger.log('GOOGLE_CSE_API_KEY / GOOGLE_CSE_CX 未設定のため案2をスキップします');
    return [];
  }

  const results = [];
  const dayIndex = Math.floor(Date.now() / 86400000);
  const queriesToRun = [];
  for (let i = 0; i < CORP_COLLECTOR_CONFIG.MAX_CSE_QUERIES_PER_RUN; i++) {
    queriesToRun.push(CSE_RECRUIT_QUERIES[(dayIndex + i) % CSE_RECRUIT_QUERIES.length]);
  }

  for (const q of queriesToRun) {
    if (isTimeOrCountLimitReached_(startedAt, results.length)) break;
    const endpoint =
      'https://www.googleapis.com/customsearch/v1?key=' + encodeURIComponent(apiKey) +
      '&cx=' + encodeURIComponent(cx) +
      '&num=10&q=' + encodeURIComponent(q);

    try {
      const res = fetchWithRetry_(endpoint, { muteHttpExceptions: true });
      if (!res || res.getResponseCode() !== 200) {
        const code = res ? res.getResponseCode() : 'ERR';
        Logger.log('CSE HTTP ' + code);
        if (code === 403) {
          Logger.log('CSE 403検知のため残りのCSEクエリを中断します（GCP Custom Search API権限/制限を確認してください）');
          break;
        }
        continue;
      }
      const data = JSON.parse(res.getContentText());
      const items = data.items || [];
      for (const item of items) {
        if (isTimeOrCountLimitReached_(startedAt, results.length)) break;
        if (!item.link) continue;
        Utilities.sleep(300);
        const pageHtml = fetchHtmlSafe_(item.link);
        if (pageHtml) {
          extractVideosFromHtml_(pageHtml, '企業サイト(' + (item.displayLink || item.link) + ')', results, existingIds);
        }
      }
    } catch (e) {
      Logger.log('CSE fetch error: ' + e.message);
    }
  }
  return results;
}

function extractVideosFromHtml_(html, sourceLabel, outList, existingIds) {
  const pageTitleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = pageTitleMatch
    ? pageTitleMatch[1].replace(/\s+/g, ' ').replace(/<[^>]+>/g, '').trim()
    : '';
  const decodedTitle = decodeHtmlEntities_(rawTitle).slice(0, 100) || sourceLabel;

  // YouTube (embed / watch / youtu.be / shorts / nocookie)
  const ytRegex = /(?:youtube\.com\/(?:embed\/|watch\?v=|shorts\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/gi;
  let m;
  while ((m = ytRegex.exec(html)) !== null) {
    const id = m[1];
    if (existingIds.has(id)) continue;
    if (outList.some(function (x) { return x.videoId === id; })) continue;
    outList.push({
      videoId: id,
      platform: 'youtube',
      url: 'https://www.youtube.com/watch?v=' + id,
      title: decodedTitle,
      source: sourceLabel,
    });
  }

  // Vimeo (player.vimeo.com/video/123456789 or vimeo.com/123456789)
  // NOTE: DB/シートと統一するため `vimeo-` プレフィックスは付けず純粋な数字IDを使う
  const vimeoRegex = /(?:player\.vimeo\.com\/video\/|vimeo\.com\/)(\d{7,11})/gi;
  while ((m = vimeoRegex.exec(html)) !== null) {
    const id = m[1];
    if (existingIds.has(id)) continue;
    if (outList.some(function (x) { return x.videoId === id; })) continue;
    outList.push({
      videoId: id,
      platform: 'vimeo',
      url: 'https://vimeo.com/' + id,
      title: decodedTitle,
      source: sourceLabel,
    });
  }
}

function extractExternalCompanySiteUrl_(html, currentPageUrl) {
  const hostMatch = currentPageUrl.match(/^https?:\/\/([^\/]+)/i);
  const currentHost = hostMatch ? hostMatch[1] : '';
  const aRegex = /<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = aRegex.exec(html)) !== null) {
    const href = m[1];
    const text = m[2].replace(/<[^>]+>/g, '').trim();
    if (!href || href.includes(currentHost)) continue;
    if (/twitter\.com|x\.com|facebook\.com|instagram\.com|youtube\.com|youtu\.be|google\.com/i.test(href)) continue;
    if (/visit|site|公式サイト|採用サイト|企業サイト|url/i.test(text) || /co\.jp/i.test(href)) {
      return href;
    }
  }
  return null;
}

function decodeHtmlEntities_(str) {
  if (!str) return '';
  const named = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
  };
  return String(str)
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/gi, function (m) {
      return named[m.toLowerCase()] || m;
    })
    .replace(/&#(\d+);/g, function (_, dec) {
      const code = parseInt(dec, 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, function (_, hex) {
      const code = parseInt(hex, 16);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    });
}

function isGenericPageTitle_(title, sourceLabel) {
  const t = String(title || '').trim();
  if (!t) return true;
  if (sourceLabel && t === String(sourceLabel).trim()) return true;
  const low = t.toLowerCase();
  if (low === 'youtube' || low === 'vimeo' || low === 'vimeo staff picks on vimeo') return true;
  if (t.indexOf('採用動画の事例と効果とは') !== -1) return true;
  if (/^(採用・企業動画|動画)\s*\(/.test(t)) return true;
  return false;
}

function fetchOembedTitle_(videoId, platform) {
  try {
    let endpoint = '';
    if (platform === 'youtube') {
      endpoint = 'https://www.youtube.com/oembed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + videoId) + '&format=json';
    } else if (platform === 'vimeo') {
      endpoint = 'https://vimeo.com/api/oembed.json?url=' + encodeURIComponent('https://vimeo.com/' + videoId);
    } else {
      return '';
    }
    const res = fetchWithRetry_(endpoint, { muteHttpExceptions: true });
    if (res && res.getResponseCode() === 200) {
      const json = JSON.parse(res.getContentText());
      return json && json.title ? decodeHtmlEntities_(String(json.title)).trim().slice(0, 120) : '';
    }
  } catch (e) {
    // oEmbed取得失敗時は元タイトルを維持
  }
  return '';
}

function fetchWithRetry_(url, options) {
  const maxRetries = CORP_COLLECTOR_CONFIG.HTTP_MAX_RETRIES;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = UrlFetchApp.fetch(url, options || { muteHttpExceptions: true });
      const code = res.getResponseCode();
      if (code === 429 || (code >= 500 && code < 600)) {
        if (attempt < maxRetries) {
          Utilities.sleep(500 * Math.pow(2, attempt));
          continue;
        }
      }
      return res;
    } catch (e) {
      if (attempt < maxRetries) {
        Utilities.sleep(500 * Math.pow(2, attempt));
        continue;
      }
      throw e;
    }
  }
  return null;
}

function fetchHtmlSafe_(url) {
  try {
    const res = fetchWithRetry_(url, {
      muteHttpExceptions: true,
      followRedirects: true,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    if (res && res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
      return res.getContentText('UTF-8');
    }
  } catch (e) {
    // タイムアウトやSSLエラーは静かにスキップ
  }
  return null;
}

function getTargetSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(CORP_COLLECTOR_CONFIG.SHEET_NAME) || ss.getSheets()[0];
}

function normalizeVideoId_(rawId) {
  return String(rawId || '').trim().replace(/^vimeo-/i, '');
}

function normalizeRawVideoId_(rawId, platformHint) {
  const id = normalizeVideoId_(rawId);
  if (!id) return null;
  if (/^\d{6,12}$/.test(id) && platformHint !== 'youtube') {
    return { id: id, platform: 'vimeo', canonicalUrl: 'https://vimeo.com/' + id };
  }
  if (/^[a-zA-Z0-9_-]{11}$/.test(id)) {
    return { id: id, platform: 'youtube', canonicalUrl: 'https://www.youtube.com/watch?v=' + id };
  }
  return null;
}

function loadExistingVideoIds_(sheet) {
  const ids = new Set();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return ids;

  // Col A (動画ID) と Col E (動画URL) の両方から既存IDを収集
  const maxCol = Math.max(CORP_COLLECTOR_CONFIG.ID_COLUMN_INDEX, CORP_COLLECTOR_CONFIG.URL_COLUMN_INDEX);
  const values = sheet.getRange(2, 1, lastRow - 1, maxCol).getValues();
  for (const row of values) {
    const rawId = normalizeVideoId_(row[CORP_COLLECTOR_CONFIG.ID_COLUMN_INDEX - 1]);
    if (rawId) ids.add(rawId);
    const urlStr = String(row[CORP_COLLECTOR_CONFIG.URL_COLUMN_INDEX - 1] || '');
    const vid = extractVideoIdFromUrl_(urlStr);
    if (vid) ids.add(vid.id);
  }
  return ids;
}

function extractVideoIdFromUrl_(url) {
  const u = String(url || '').trim();
  const yt = u.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  if (yt) {
    return { id: yt[1], platform: 'youtube', canonicalUrl: 'https://www.youtube.com/watch?v=' + yt[1] };
  }
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/);
  if (vm) {
    // 純粋な数字ID（`vimeo-` プレフィックスなし）
    return { id: vm[1], platform: 'vimeo', canonicalUrl: 'https://vimeo.com/' + vm[1] };
  }
  return null;
}

function appendDiscoveredVideos_(sheet, items) {
  if (!items || items.length === 0) return 0;
  const totalCols = CORP_COLLECTOR_CONFIG.TOTAL_COLUMNS;
  const rows = [];

  for (const item of items.slice(0, CORP_COLLECTOR_CONFIG.MAX_NEW_VIDEOS_PER_RUN)) {
    const cleanId = normalizeVideoId_(item.videoId);
    const row = new Array(totalCols).fill('');
    row[CORP_COLLECTOR_CONFIG.ID_COLUMN_INDEX - 1] = cleanId;
    row[CORP_COLLECTOR_CONFIG.STATUS_COLUMN_INDEX - 1] = CORP_COLLECTOR_CONFIG.INITIAL_STATUS;
    row[CORP_COLLECTOR_CONFIG.TITLE_COLUMN_INDEX - 1] = item.title || ('採用・企業動画 (' + cleanId + ')');
    row[CORP_COLLECTOR_CONFIG.PLATFORM_COLUMN_INDEX - 1] = item.platform;
    row[CORP_COLLECTOR_CONFIG.URL_COLUMN_INDEX - 1] = item.url;
    row[CORP_COLLECTOR_CONFIG.DELETE_FLAG_COLUMN_INDEX - 1] = false;
    row[CORP_COLLECTOR_CONFIG.EDIT_URL_COLUMN_INDEX - 1] = CORP_COLLECTOR_CONFIG.VERCEL_EDIT_BASE + cleanId;
    row[CORP_COLLECTOR_CONFIG.SOURCE_COLUMN_INDEX - 1] = item.source || '';
    if (typeof registerVideoToDB === 'function') {
      try {
        registerVideoToDB({
          id: cleanId,
          title: row[CORP_COLLECTOR_CONFIG.TITLE_COLUMN_INDEX - 1],
          platform: item.platform,
          url: item.url,
          source: item.source || '採用・企業動画コレクター',
          embedStatus: 'available',
        });
      } catch (e) {
        Logger.log('DB自動登録スキップ (' + cleanId + '): ' + e.message);
      }
    }
    rows.push(row);
  }

  if (rows.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, totalCols).setValues(rows);
  }
  return rows.length;
}

function recordCollectorLog_(processName, targetCount, addedCount, updatedCount, errorCount, elapsedSec, notes) {
  if (typeof writeExecutionLog_ === 'function') {
    writeExecutionLog_(processName, targetCount, addedCount, updatedCount, errorCount, elapsedSec, notes);
    return;
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let logSheet = ss.getSheetByName(CORP_COLLECTOR_CONFIG.LOG_SHEET_NAME);
    if (!logSheet) {
      logSheet = ss.insertSheet(CORP_COLLECTOR_CONFIG.LOG_SHEET_NAME);
      logSheet.getRange(1, 1, 1, 8).setValues([
        ['実行日時', '処理名', '対象件数', '新規追加', '更新件数', 'エラー件数', '所要秒', '備考'],
      ]);
    }
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss');
    logSheet.appendRow([nowStr, processName, targetCount, addedCount, updatedCount, errorCount, elapsedSec, notes || '']);
    const excess = logSheet.getLastRow() - (CORP_COLLECTOR_CONFIG.MAX_LOG_ROWS + 1);
    if (excess > 0) {
      logSheet.deleteRows(2, excess);
    }
  } catch (e) {
    Logger.log('実行ログ書き込みエラー: ' + e.message);
  }
}

function isTimeOrCountLimitReached_(startedAt, count) {
  if (Date.now() - startedAt >= CORP_COLLECTOR_CONFIG.MAX_RUNTIME_MS) return true;
  if (count >= CORP_COLLECTOR_CONFIG.MAX_NEW_VIDEOS_PER_RUN) return true;
  return false;
}
