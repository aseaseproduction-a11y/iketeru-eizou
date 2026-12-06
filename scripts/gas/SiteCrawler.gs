/**
 * 28サイト＋世界最高峰RSSキュレーション 自動巡回コレクター v3.0
 *
 * 刷新ポイント:
 * - Motionographer / Stash Media / Directors Notes / Vimeo Staff Picks の RSS 4系統を追加（計32ソース）
 * - Vimeo 作品も「対象外」にせず「未分析（ローカルDL待ち）」でシート＆DBへ登録
 * - 重複定義されていた関数を整理し、4.5分ランタイム上限ガードを追加（6分タイムアウト防止）
 * - 他 .gs ファイルとのグローバル関数名衝突を防ぐため接頭辞 `siteCrawler..._` を使用
 */

const SITE_CRAWLER_CONFIG = {
  MAX_RUNTIME_MS: 270000, // 4.5分で安全終了
  MAX_NEW_PER_RUN: 40,
  MAX_DETAIL_LINKS_PER_SITE: 5
};

// ================= 設定: 巡回対象（RSS 4系統 ＋ 28サイト） =================
const CRAWL_TARGETS = [
  // ★ 世界最高峰キュレーション RSS（HTML崩れに強く、Vimeo/YouTube直リンクが高確率で取れる）
  { name: "Motionographer", url: "https://motionographer.com/feed/", type: "rss" },
  { name: "Stash Media", url: "https://www.stashmedia.tv/feed/", type: "rss" },
  { name: "Directors Notes", url: "https://directorsnotes.com/feed/", type: "rss" },
  { name: "Vimeo Staff Picks RSS", url: "https://vimeo.com/channels/staffpicks/videos/rss", type: "rss" },

  // ニュース・まとめ・ブログ
  { name: "BB-NAVI", url: "https://www.bb-navi.com/cm-douga/index-news.html", type: "html" },
  { name: "動画NOW!!", url: "https://douganow.jp/", type: "html" },
  { name: "Vook イケてる映像", url: "https://site.vook.vc/iketeru-eizou", type: "html" },
  { name: "ALINCOLONY よかった映像", url: "https://alincolony.com/blog/2023-07-21-good-movies/", type: "html" },
  { name: "Sora Osakimura JOURNAL", url: "https://soraosakimura.info/journal", type: "html" },

  // Notion公開ギャラリー
  { name: "FAVVID", pageId: "773335a7959c4a26b6bd933ea4f40249", type: "notion" },
  { name: "omgNotes", pageId: "c5ad8e9cd48148aab23a0b604e6cd309", type: "notion" },

  // 映像制作会社・スタジオ・監督ポートフォリオ
  { name: "P.I.C.S.", url: "https://www.pics.tokyo/", type: "html" },
  { name: "BABEL LABEL", url: "https://babel-pro.com/works/", type: "html" },
  { name: "AOI Pro.", url: "https://www.aoi-pro.com/jp/work/", type: "html" },
  { name: "LIGHT THE WAY", url: "https://light-the-way.jp/works/", type: "html" },
  { name: "Oddfellows", url: "https://oddfellows.tv/", type: "html" },
  { name: "naname", url: "https://nanameinc.jp/", type: "html" },
  { name: "LIKI", url: "https://www.likiinc.com/", type: "html" },
  { name: "TYO", url: "https://tyo.co.jp/work/", type: "html" },
  { name: "GEEK PICTURES", url: "https://geekpictures.co.jp/jp/work/", type: "html" },
  { name: "高橋貴士", url: "https://takashiohashi.com/", type: "html" },
  { name: "Eisuke Shirota", url: "https://shirotaeisuke.com/", type: "html" },
  { name: "竹留", url: "https://takerushima.com/", type: "html" },
  { name: "佐倉", url: "https://www.sgasakura.com/", type: "html" },
  { name: "maxilla", url: "https://maxilla.jp/works/", type: "html" },
  { name: "ワチャジャック", url: "https://wachajack.com/", type: "html" },
  { name: "SIGNIF", url: "https://signif.jp/", type: "html" },
  { name: "フラッパー3", url: "https://www.flapper3.co.jp/", type: "html" },
  { name: "太陽企画", url: "https://www.taiyokikaku.com/work/", type: "html" },
  { name: "ピラミッドフィルム", url: "https://www.pyramidfilm.co.jp/works/", type: "html" },
  { name: "Stink Studios", url: "https://www.stinkstudios.com/", type: "html" },
  { name: "D-Walker", url: "https://www.d-walker.com/", type: "html" }
];

// ================= メイン巡回処理（登録のみ・分析はローカル v3.2 へ委ねる） =================
function runDailySiteCrawl() {
  const startedAt = Date.now();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('シート1') || ss.getActiveSheet();
  if (typeof setupSheetHeaders === 'function') setupSheetHeaders(sheet);

  const data = sheet.getDataRange().getValues();
  const existingIds = new Set(
    data.slice(1).map(function (r) { return String(r[0] || '').trim().replace(/^vimeo-/i, ''); }).filter(Boolean)
  );

  Logger.log("🚀 サイト巡回開始（登録済み動画: " + existingIds.size + " 件 / 対象: " + CRAWL_TARGETS.length + " ソース）");

  const discoveredVideos = [];
  const newlyFoundIdSet = new Set();

  for (const target of CRAWL_TARGETS) {
    if (Date.now() - startedAt >= SITE_CRAWLER_CONFIG.MAX_RUNTIME_MS) {
      Logger.log("⏱️ ランタイム安全上限に達したため巡回を途中終了します");
      break;
    }
    if (discoveredVideos.length >= SITE_CRAWLER_CONFIG.MAX_NEW_PER_RUN) break;

    try {
      let videos = [];
      if (target.type === "rss") {
        videos = crawlRssFeed_(target.url);
      } else if (target.type === "notion") {
        videos = crawlNotionPage_(target.pageId);
      } else {
        videos = crawlHtmlSite_(target.url);
      }

      for (const v of videos) {
        const cleanId = String(v.id || '').trim().replace(/^vimeo-/i, '');
        if (!cleanId || existingIds.has(cleanId) || newlyFoundIdSet.has(cleanId)) continue;
        newlyFoundIdSet.add(cleanId);
        v.id = cleanId;
        v.siteName = target.name;
        discoveredVideos.push(v);
        if (discoveredVideos.length >= SITE_CRAWLER_CONFIG.MAX_NEW_PER_RUN) break;
      }
      Utilities.sleep(400);
    } catch (e) {
      Logger.log("⚠️ " + target.name + " 巡回エラー: " + e.message);
    }
  }

  Logger.log("✨ 巡回完了：新規発見 " + discoveredVideos.length + " 件");
  if (discoveredVideos.length === 0) {
    return { ok: true, discovered: 0, added: 0 };
  }

  const registeredVideos = [];
  for (const v of discoveredVideos) {
    if (Date.now() - startedAt >= SITE_CRAWLER_CONFIG.MAX_RUNTIME_MS) break;
    const meta = fetchVideoMetaFixed_(v.id, v.platform);
    if (!meta || meta.embedStatus === 'unavailable') continue;

    if (typeof isExcludedVideo === 'function' && isExcludedVideo(meta.title, '')) continue;

    const item = {
      id: v.id,
      platform: v.platform,
      url: v.url,
      title: meta.title || v.title || ("Video (" + v.id + ")"),
      thumbnail: meta.thumbnail || '',
      thumbnailUrl: meta.thumbnail || '',
      channelTitle: meta.channelTitle || '',
      embedStatus: meta.embedStatus || 'available',
      source: "サイト巡回: " + (v.siteName || 'unknown')
    };

    const dbResult = (typeof registerVideoToDB === 'function')
      ? registerVideoToDB(item)
      : { ok: false, skipped: true };
    const dbOk = (dbResult === true) || (dbResult && dbResult.ok === true);
    item.dbSynced = dbOk;
    registeredVideos.push(item);
    Utilities.sleep(150);
  }

  if (registeredVideos.length === 0) {
    return { ok: true, discovered: discoveredVideos.length, added: 0 };
  }

  const baseUrl = (typeof CONFIG !== 'undefined' && CONFIG.BASE_URL)
    ? CONFIG.BASE_URL
    : "https://iketeru-eizou.vercel.app";

  // ★ YouTube・Vimeo ともに「未分析」で登録（自動DLキューの対象に含める）
  const newRows = registeredVideos.map(function (v) {
    const isYouTube = v.platform === 'youtube';
    const noteParts = [];
    if (!isYouTube) noteParts.push('ローカルDL待ち(Vimeo)');
    if (!v.dbSynced) noteParts.push('DB未同期(要IKETERU_ADMIN_API_KEY確認)');
    return [
      v.id,
      '未分析',
      v.title,
      v.platform,
      v.url,
      '',
      false,
      noteParts.join(' / '),
      baseUrl + "/manage?video=" + v.id,
      '',
      '',
      '',
      '',
      '',
      v.embedStatus || 'available',
      v.source
    ];
  });

  sheet.insertRowsBefore(2, newRows.length);
  sheet.getRange(2, 1, newRows.length, newRows[0].length).setValues(newRows);
  SpreadsheetApp.flush();

  Logger.log("🎉 " + registeredVideos.length + " 件の動画をDBおよびシート最上部に登録完了しました。");
  return { ok: true, discovered: discoveredVideos.length, added: registeredVideos.length };
}

// ================= RSS フィード巡回（Motionographer / Stash / Directors Notes / Vimeo） =================
function crawlRssFeed_(rssUrl) {
  const results = [];
  const resp = UrlFetchApp.fetch(rssUrl, {
    muteHttpExceptions: true,
    followRedirects: true,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  if (resp.getResponseCode() !== 200) return results;

  const xml = resp.getContentText();
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let m;
  let count = 0;
  while ((m = itemRegex.exec(xml)) !== null && count < 12) {
    count++;
    const block = m[1];
    const beforeLen = results.length;
    siteCrawlerExtractVideosFromHtml_(block, results);

    // 記事本文に埋め込みがない場合は記事リンクを1階層だけ見に行く（最大4件）
    if (results.length === beforeLen && count <= 4) {
      const linkM = block.match(/<link>([^<]+)<\/link>/i);
      if (linkM && /^https?:\/\//i.test(linkM[1].trim())) {
        try {
          const articleResp = UrlFetchApp.fetch(linkM[1].trim(), {
            muteHttpExceptions: true,
            followRedirects: true,
            headers: { "User-Agent": "Mozilla/5.0" }
          });
          if (articleResp.getResponseCode() === 200) {
            siteCrawlerExtractVideosFromHtml_(articleResp.getContentText(), results);
          }
        } catch (e) {}
      }
    }
  }
  return results;
}

// ================= HTML サイト巡回 =================
function crawlHtmlSite_(siteUrl) {
  const results = [];
  const resp = UrlFetchApp.fetch(siteUrl, {
    muteHttpExceptions: true,
    followRedirects: true,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  if (resp.getResponseCode() !== 200) return results;

  const html = resp.getContentText();
  siteCrawlerExtractVideosFromHtml_(html, results);

  const detailLinks = extractDetailLinks_(html, siteUrl).slice(0, SITE_CRAWLER_CONFIG.MAX_DETAIL_LINKS_PER_SITE);
  for (const link of detailLinks) {
    try {
      const subResp = UrlFetchApp.fetch(link, {
        muteHttpExceptions: true,
        followRedirects: true,
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      if (subResp.getResponseCode() === 200) {
        siteCrawlerExtractVideosFromHtml_(subResp.getContentText(), results);
      }
      Utilities.sleep(200);
    } catch (e) {}
  }
  return results;
}

function siteCrawlerExtractVideosFromHtml_(html, results) {
  const seen = new Set(results.map(function (r) { return r.id; }));

  const ytRegex = /(?:youtube\.com\/(?:embed\/|watch\?v=|shorts\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/gi;
  let m;
  while ((m = ytRegex.exec(html)) !== null) {
    const vid = m[1];
    if (seen.has(vid)) continue;
    seen.add(vid);
    results.push({ id: vid, platform: 'youtube', url: "https://www.youtube.com/watch?v=" + vid });
  }

  const vmRegex = /(?:player\.vimeo\.com\/video\/|vimeo\.com\/(?:channels\/staffpicks\/)?)(\d{7,11})/gi;
  while ((m = vmRegex.exec(html)) !== null) {
    const vid = m[1];
    if (seen.has(vid)) continue;
    seen.add(vid);
    results.push({ id: vid, platform: 'vimeo', url: "https://vimeo.com/" + vid });
  }
}

function extractDetailLinks_(html, baseUrl) {
  const hostM = baseUrl.match(/^(https?:\/\/[^\/]+)/i);
  const origin = hostM ? hostM[1] : '';
  const links = [];
  const seen = new Set();
  const aRe = /<a[^>]+href=["']([^"']+)["']/gi;
  let m;
  while ((m = aRe.exec(html)) !== null) {
    let href = m[1].trim();
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('javascript:')) continue;
    if (href.startsWith('/')) href = origin + href;
    if (!href.startsWith(origin)) continue;
    if (href === baseUrl || seen.has(href)) continue;
    if (/\/(work|works|project|projects|movie|movies|video|journal|blog|archives|post)\//i.test(href)) {
      seen.add(href);
      links.push(href);
    }
  }
  return links;
}

function crawlNotionPage_(pageId) {
  const results = [];
  try {
    const resp = UrlFetchApp.fetch("https://www.notion.so/api/v3/loadPageChunk", {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        pageId: pageId.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5"),
        limit: 100,
        cursor: { stack: [] },
        chunkNumber: 0,
        verticalColumns: false
      }),
      muteHttpExceptions: true
    });
    if (resp.getResponseCode() === 200) {
      siteCrawlerExtractVideosFromHtml_(resp.getContentText(), results);
    }
  } catch (e) {
    Logger.log("Notion巡回エラー (" + pageId + "): " + e.message);
  }
  return results;
}

function fetchVideoMetaFixed_(videoId, platform) {
  try {
    if (platform === 'youtube') {
      const oembedUrl = "https://www.youtube.com/oembed?url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + videoId) + "&format=json";
      const resp = UrlFetchApp.fetch(oembedUrl, { muteHttpExceptions: true });
      if (resp.getResponseCode() === 200) {
        const d = JSON.parse(resp.getContentText());
        return {
          title: d.title || '',
          channelTitle: d.author_name || '',
          thumbnail: d.thumbnail_url || ("https://img.youtube.com/vi/" + videoId + "/hqdefault.jpg"),
          embedStatus: 'available'
        };
      }
      if (resp.getResponseCode() === 401 || resp.getResponseCode() === 403) {
        return { title: '', channelTitle: '', thumbnail: '', embedStatus: 'restricted' };
      }
      return { title: '', channelTitle: '', thumbnail: '', embedStatus: 'unavailable' };
    }
    if (platform === 'vimeo') {
      const oembedUrl = "https://vimeo.com/api/oembed.json?url=" + encodeURIComponent("https://vimeo.com/" + videoId);
      const resp = UrlFetchApp.fetch(oembedUrl, { muteHttpExceptions: true, headers: { "User-Agent": "Mozilla/5.0" } });
      if (resp.getResponseCode() === 200) {
        const d = JSON.parse(resp.getContentText());
        return {
          title: d.title || '',
          channelTitle: d.author_name || '',
          thumbnail: d.thumbnail_url || '',
          embedStatus: 'available'
        };
      }
      if (resp.getResponseCode() === 403) {
        return { title: '', channelTitle: '', thumbnail: '', embedStatus: 'restricted' };
      }
      return { title: '', channelTitle: '', thumbnail: '', embedStatus: 'unavailable' };
    }
  } catch (e) {}
  return { title: '', channelTitle: '', thumbnail: '', embedStatus: 'available' };
}
