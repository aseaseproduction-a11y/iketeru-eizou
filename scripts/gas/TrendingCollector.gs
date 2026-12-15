/**
 * トレンド・話題の高品質映像作品 自動抽出コレクター v6.0
 *
 * 刷新ポイント:
 * - YouTube 急上昇に「クラフト/制作クレジット必須ゲート」を追加しバラエティ系ノイズを排除
 * - HD画質（definition === 'hd'）フィルタ＆強化ネガティブワードで転載/リリック/ライブ系を除外
 * - 検索クエリを 5 系統に拡充（公式MV / 3DCG / モーショングラフィックス / 日本ブランド・採用ムービー / インディーズアニメMV）
 * - Vimeo 作品も「対象外」にせず「未分析（ローカルDL待ち）」でシート＆DBへ登録
 * - API キー直書きを廃止（ScriptProperties の YOUTUBE_DATA_API_KEY / TAVILY_API_KEY を参照）
 */

const TREND_CONFIG = {
  MAX_PER_SOURCE: 8,
  get YOUTUBE_API_KEY() {
    const props = PropertiesService.getScriptProperties();
    const k = props.getProperty('YOUTUBE_DATA_API_KEY');
    if (k && k.trim()) return k.trim();
    if (typeof EMBED_CONFIG !== 'undefined' && EMBED_CONFIG.YOUTUBE_DATA_API_KEY) {
      return EMBED_CONFIG.YOUTUBE_DATA_API_KEY;
    }
    return '';
  }
};

// ================= ネガティブ除外キーワードリスト =================
const EXCLUDE_KEYWORDS = [
  // インプレッション稼ぎ・切り抜き・まとめ
  '切り抜き', 'きりぬき', 'まとめ', '反応集', '2ch', '5ch', 'ゆっくり解説', 'ゆっくり',
  '総集編', 'ランキング', '雑学', 'あるある', '暴露', '炎上', '転載', 'reupload',
  // 配信・リアクション・実況・ライブ
  'reaction', 'リアクション', '初見', '生配信', '公式生放送', '生放送', 'アーカイブ', '配信',
  'ゲーム実況', '実況', 'プレイ動画', '歌枠', '雑談', '凸待ち', 'コラボ配信',
  'ライブ映像', 'live映像', '弾き語り', 'カラオケ', 'karaoke', '密着', 'vlog', 'ルーティン',
  // 二次創作・低コストコンテンツ・静止画系
  '歌ってみた', 'うたってみた', '弾いてみた', '踊ってみた', 'カバー', 'cover',
  'lyric video', 'リリックビデオ', '作業用', '作業用bgm', 'メドレー', '耐久', 'ループ', '1時間', 'asmr',
  // VTuber・バラエティ
  'vtuber', 'にじさんじ', 'ホロライブ', 'ぶいすぽ', 'hololive', 'nijisanji',
  // チュートリアル・講座（作品そのものではない）
  'tutorial', 'チュートリアル', '初心者', 'howto', 'how to', '作り方', '講座', '解説',
  'メイキング', 'making', 'behind the scene', 'bts', 'アセット', '配布',
  // 企業系ノイズ（説明会・セミナー・就活対策等）
  '説明会', '会社説明会', 'セミナー', 'ウェビナー', 'webinar', '座談会', '質問コーナー',
  '面接対策', 'es添削', '就活対策', '適性検査', 'エントリーシート', '自己分析', '株主総会',
  '決算説明', 'ir説明', '記者会見', 'プレゼンテーション', 'パワポ', 'スライド発表',
  // ショート動画
  '#shorts', '#short', 'shorts'
];

// ================= クラフト品質シグナル（急上昇などのノイズ除去用） =================
const CRAFT_SIGNAL_KEYWORDS = [
  'director', 'directed by', 'dir.', '監督', '映像監督', '映像制作', 'animation', 'アニメーション',
  'motion graphics', 'モーショングラフィックス', '3dcg', 'cgi', 'vfx', 'blender', 'cinema 4d', 'houdini',
  'short film', 'ショートフィルム', 'official music video', 'music video', 'brand movie', 'ブランドムービー',
  'コンセプトムービー', '企業cm', 'webcm', 'web cm', 'showreel', 'opening', 'ending', 'op映像', 'ed映像',
  'credit', 'クレジット', 'produced by', 'production'
];

function isExcludedVideo(title, description) {
  const combined = (String(title || '') + ' ' + String(description || '')).toLowerCase();
  for (const kw of EXCLUDE_KEYWORDS) {
    if (combined.includes(kw.toLowerCase())) return true;
  }
  return false;
}

function hasCraftSignal(title, description) {
  const combined = (String(title || '') + ' ' + String(description || '')).toLowerCase();
  for (const kw of CRAFT_SIGNAL_KEYWORDS) {
    if (combined.includes(kw.toLowerCase())) return true;
  }
  return false;
}

function parseISO8601DurationLocal_(durationStr) {
  if (typeof parseISO8601Duration === 'function') {
    return parseISO8601Duration(durationStr);
  }
  const m = String(durationStr || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return (parseInt(m[1] || '0', 10) * 3600) + (parseInt(m[2] || '0', 10) * 60) + parseInt(m[3] || '0', 10);
}

// ================= メイン実行関数 =================
function fetchAllTrendingVideos() {
  Logger.log("🚀 高品質トレンド＆企業系映像作品の抽出を開始します (v6.0)...");

  const discovered = [];

  // 1. YouTube (厳選急上昇 ＋ 高精度5系統検索)
  try {
    const ytVideos = fetchYouTubeTrendingAndBuzz();
    discovered.push(...ytVideos);
    Logger.log("✅ YouTubeから " + ytVideos.length + " 件の映像作品を取得");
  } catch (e) {
    Logger.log("⚠️ YouTube取得エラー: " + e.message);
  }

  // 2. Vimeo Staff Picks (RSS優先 + HTMLフォールバック)
  try {
    const vimeoStaffPicks = fetchVimeoStaffPicksDirect();
    discovered.push(...vimeoStaffPicks);
    Logger.log("✅ Vimeo Staff Picksから " + vimeoStaffPicks.length + " 件取得");
  } catch (e) {
    Logger.log("⚠️ Vimeo Staff Picks取得エラー: " + e.message);
  }

  // 3. はてなブックマーク
  try {
    const hatebuVideos = fetchHatebuTrendingVideos();
    discovered.push(...hatebuVideos);
    Logger.log("✅ はてなブックマークから " + hatebuVideos.length + " 件取得");
  } catch (e) {
    Logger.log("⚠️ はてなブックマーク取得エラー: " + e.message);
  }

  // 4. X（Tavily 検索経由）
  try {
    const xVideos = fetchTwitterTrendingVideosAdvanced();
    discovered.push(...xVideos);
    Logger.log("✅ Xから " + xVideos.length + " 件の話題映像を取得");
  } catch (e) {
    Logger.log("⚠️ X取得エラー: " + e.message);
  }

  if (discovered.length === 0) {
    Logger.log("取得できたトレンド映像作品はありませんでした。");
    return { ok: true, discovered: 0, added: 0 };
  }

  const added = registerNewTrendingVideos(discovered);
  return { ok: true, discovered: discovered.length, added: added };
}

// ---------------- 1. YouTube 映像作品特化抽出 ----------------
function fetchYouTubeTrendingAndBuzz() {
  const apiKey = TREND_CONFIG.YOUTUBE_API_KEY;
  if (!apiKey) {
    Logger.log("⚠️ YOUTUBE_DATA_API_KEY 未設定のため YouTube トレンド収集をスキップ");
    return [];
  }

  const videos = [];
  const seenIds = new Set();

  // ① 急上昇チャート（音楽・映画アニメ 各3件。クラフト品質ゲート必須）
  const categories = ['10', '1'];
  for (const catId of categories) {
    const url =
      "https://www.googleapis.com/youtube/v3/videos?part=snippet,status,contentDetails&chart=mostPopular" +
      "&regionCode=JP&videoCategoryId=" + catId + "&maxResults=12&key=" + encodeURIComponent(apiKey);
    try {
      const resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      if (resp.getResponseCode() === 200) {
        const data = JSON.parse(resp.getContentText());
        let catCount = 0;
        for (const item of (data.items || [])) {
          if (catCount >= 3) break;
          if (!item.status || !item.status.embeddable || seenIds.has(item.id)) continue;
          if (item.contentDetails && item.contentDetails.definition && item.contentDetails.definition !== 'hd') continue;

          const durationSec = parseISO8601DurationLocal_(item.contentDetails ? item.contentDetails.duration : '');
          if (durationSec < 30 || durationSec > 600) continue;

          const title = item.snippet ? item.snippet.title : '';
          const desc = item.snippet ? item.snippet.description : '';
          if (isExcludedVideo(title, desc)) continue;
          if (!hasCraftSignal(title, desc)) continue;

          seenIds.add(item.id);
          videos.push({
            id: item.id,
            title: title,
            platform: 'youtube',
            url: "https://www.youtube.com/watch?v=" + item.id,
            thumbnail: (item.snippet.thumbnails && item.snippet.thumbnails.high && item.snippet.thumbnails.high.url) ||
              ("https://img.youtube.com/vi/" + item.id + "/hqdefault.jpg"),
            channelTitle: item.snippet.channelTitle || '',
            source: 'トレンド: YouTube (厳選急上昇)',
            embedStatus: 'available'
          });
          catCount++;
        }
      }
    } catch (e) {
      Logger.log("急上昇取得エラー (カテゴリ " + catId + "): " + e.message);
    }
  }

  // ② 直近7〜14日以内の高品質作品検索（5系統）
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();

  const searchQueries = [
    {
      q: '"Official Music Video" ("Directed by" OR "Dir." OR "監督" OR "Staff") -reaction -リアクション -shorts',
      label: '公式MV',
      publishedAfter: sevenDaysAgo,
      minDuration: 45,
      maxDuration: 600
    },
    {
      q: '("Blender" OR "Cinema 4D" OR "Houdini") ("Short Film" OR "Cinematic" OR "Animation" OR "Original CGI") -tutorial -beginner -howto -tips -shorts',
      label: '3DCG/ShortFilm',
      publishedAfter: sevenDaysAgo,
      minDuration: 30,
      maxDuration: 900
    },
    {
      q: '("Motion Graphics" OR "Showreel" OR "Kinetic Typography") ("Director" OR "VFX" OR "Studio") -tutorial -template -shorts',
      label: 'モーショングラフィックス',
      publishedAfter: sevenDaysAgo,
      minDuration: 20,
      maxDuration: 480
    },
    {
      q: '("ブランドムービー" OR "コンセプトムービー" OR "採用動画" OR "企業CM") ("監督" OR "Director" OR "制作") -説明会 -セミナー -就活 -shorts',
      label: 'ブランド・採用ムービー',
      publishedAfter: fourteenDaysAgo,
      minDuration: 30,
      maxDuration: 480
    },
    {
      q: '("Music Video" OR "MV") ("アニメーション" OR "3DCG" OR "モーショングラフィックス") ("監督" OR "映像") -歌ってみた -切り抜き -shorts',
      label: 'アニメ・モーションMV',
      publishedAfter: fourteenDaysAgo,
      minDuration: 45,
      maxDuration: 600
    }
  ];

  for (const queryObj of searchQueries) {
    const searchUrl =
      "https://www.googleapis.com/youtube/v3/search?part=snippet&q=" + encodeURIComponent(queryObj.q) +
      "&type=video&videoEmbeddable=true&videoDefinition=high&publishedAfter=" + queryObj.publishedAfter +
      "&order=relevance&maxResults=6&key=" + encodeURIComponent(apiKey);
    try {
      const resp = UrlFetchApp.fetch(searchUrl, { muteHttpExceptions: true });
      if (resp.getResponseCode() !== 200) continue;

      const data = JSON.parse(resp.getContentText());
      const candidateIds = (data.items || [])
        .map(function (item) { return item && item.id ? item.id.videoId : null; })
        .filter(Boolean);

      if (candidateIds.length === 0) continue;

      const detailsUrl =
        "https://www.googleapis.com/youtube/v3/videos?part=snippet,status,contentDetails&id=" +
        candidateIds.join(",") + "&key=" + encodeURIComponent(apiKey);
      const detailsResp = UrlFetchApp.fetch(detailsUrl, { muteHttpExceptions: true });
      if (detailsResp.getResponseCode() !== 200) continue;

      const detailsData = JSON.parse(detailsResp.getContentText());
      for (const item of (detailsData.items || [])) {
        if (seenIds.has(item.id)) continue;
        if (!item.status || !item.status.embeddable) continue;
        if (item.contentDetails && item.contentDetails.definition && item.contentDetails.definition !== 'hd') continue;

        const durationSec = parseISO8601DurationLocal_(item.contentDetails ? item.contentDetails.duration : '');
        if (durationSec < (queryObj.minDuration || 30) || durationSec > (queryObj.maxDuration || 600)) continue;

        const title = item.snippet ? item.snippet.title : '';
        const desc = item.snippet ? item.snippet.description : '';
        if (isExcludedVideo(title, desc)) continue;

        seenIds.add(item.id);
        videos.push({
          id: item.id,
          title: title,
          platform: 'youtube',
          url: "https://www.youtube.com/watch?v=" + item.id,
          thumbnail: (item.snippet.thumbnails && item.snippet.thumbnails.high && item.snippet.thumbnails.high.url) ||
            ("https://img.youtube.com/vi/" + item.id + "/hqdefault.jpg"),
          channelTitle: item.snippet.channelTitle || '',
          source: "トレンド: YouTube (" + queryObj.label + ")",
          embedStatus: 'available'
        });
      }
    } catch (e) {
      Logger.log("検索エラー (" + queryObj.label + "): " + e.message);
    }
    Utilities.sleep(250);
  }

  return videos;
}

// ---------------- 2. Vimeo Staff Picks（RSS優先） ----------------
function fetchVimeoStaffPicksDirect() {
  const videos = [];
  const seenIds = new Set();

  try {
    const rssUrl = "https://vimeo.com/channels/staffpicks/videos/rss";
    const resp = UrlFetchApp.fetch(rssUrl, {
      muteHttpExceptions: true,
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    if (resp.getResponseCode() === 200) {
      const xml = resp.getContentText();
      const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
      let m;
      while ((m = itemRegex.exec(xml)) !== null && videos.length < TREND_CONFIG.MAX_PER_SOURCE) {
        const block = m[1];
        const linkM = block.match(/<link>https?:\/\/vimeo\.com\/(?:channels\/staffpicks\/)?(\d{6,12})<\/link>/i);
        if (!linkM) continue;
        const vid = linkM[1];
        if (seenIds.has(vid)) continue;
        seenIds.add(vid);

        const titleM = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
        const rawTitle = titleM ? titleM[1].replace(/<[^>]+>/g, '').trim() : ('Vimeo Staff Picks (' + vid + ')');
        if (isExcludedVideo(rawTitle, '')) continue;

        videos.push({
          id: vid,
          title: rawTitle,
          platform: 'vimeo',
          url: "https://vimeo.com/" + vid,
          thumbnail: resolveVideoThumbnail(vid, 'vimeo', ''),
          channelTitle: 'Vimeo Staff Picks',
          source: 'トレンド: Vimeo Staff Picks',
          embedStatus: 'available'
        });
      }
    }
  } catch (e) {
    Logger.log("Vimeo Staff Picks RSS 取得エラー: " + e.message);
  }

  return videos;
}

// ---------------- 3. はてなブックマーク映像ホットエントリ ----------------
function fetchHatebuTrendingVideos() {
  const videos = [];
  const seenIds = new Set();
  const rssUrls = [
    "https://b.hatena.ne.jp/hotentry/entertainment.rss",
    "https://b.hatena.ne.jp/search/tag?q=MV&mode=rss",
    "https://b.hatena.ne.jp/search/tag?q=%E6%98%A0%E5%83%8F&mode=rss"
  ];

  for (const rssUrl of rssUrls) {
    if (videos.length >= TREND_CONFIG.MAX_PER_SOURCE) break;
    try {
      const resp = UrlFetchApp.fetch(rssUrl, { muteHttpExceptions: true });
      if (resp.getResponseCode() !== 200) continue;
      const xml = resp.getContentText();
      const itemRegex = /<item[^>]*>([\s\S]*?)<\/item>/gi;
      let m;
      while ((m = itemRegex.exec(xml)) !== null && videos.length < TREND_CONFIG.MAX_PER_SOURCE) {
        const block = m[1];
        const linkM = block.match(/<link>([^<]+)<\/link>/i);
        const titleM = block.match(/<title>([^<]+)<\/title>/i);
        if (!linkM) continue;
        const link = linkM[1].trim();
        const title = titleM ? titleM[1].trim() : '';
        if (isExcludedVideo(title, '')) continue;

        const ytM = link.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (ytM && !seenIds.has(ytM[1])) {
          seenIds.add(ytM[1]);
          videos.push({
            id: ytM[1],
            title: title || ('YouTube (' + ytM[1] + ')'),
            platform: 'youtube',
            url: "https://www.youtube.com/watch?v=" + ytM[1],
            thumbnail: "https://img.youtube.com/vi/" + ytM[1] + "/hqdefault.jpg",
            channelTitle: 'はてなブックマーク',
            source: 'トレンド: はてブ (YouTube)',
            embedStatus: 'available'
          });
          continue;
        }

        const vmM = link.match(/vimeo\.com\/(\d{6,12})/);
        if (vmM && !seenIds.has(vmM[1])) {
          seenIds.add(vmM[1]);
          videos.push({
            id: vmM[1],
            title: title || ('Vimeo (' + vmM[1] + ')'),
            platform: 'vimeo',
            url: "https://vimeo.com/" + vmM[1],
            thumbnail: resolveVideoThumbnail(vmM[1], 'vimeo', ''),
            channelTitle: 'はてなブックマーク',
            source: 'トレンド: はてブ (Vimeo)',
            embedStatus: 'available'
          });
        }
      }
    } catch (e) {
      Logger.log("はてブ取得エラー: " + e.message);
    }
  }
  return videos;
}

// ---------------- 4. X（Tavily 検索経由） ----------------
function fetchTwitterTrendingVideosAdvanced() {
  const apiKey = PropertiesService.getScriptProperties().getProperty('TAVILY_API_KEY');
  if (!apiKey) return [];

  const videos = [];
  const seenIds = new Set();
  const queries = [
    'site:x.com ("MV" OR "映像監督" OR "モーショングラフィックス") ("youtu.be" OR "youtube.com/watch")',
    'site:x.com ("ブランドムービー" OR "自主制作アニメ" OR "3DCG") ("vimeo.com" OR "youtu.be")'
  ];

  for (const q of queries) {
    if (videos.length >= TREND_CONFIG.MAX_PER_SOURCE) break;
    try {
      const resp = UrlFetchApp.fetch("https://api.tavily.com/search", {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify({
          api_key: apiKey,
          query: q,
          search_depth: "basic",
          max_results: 8,
          days: 7
        }),
        muteHttpExceptions: true
      });
      if (resp.getResponseCode() !== 200) continue;
      const data = JSON.parse(resp.getContentText());
      for (const r of (data.results || [])) {
        const text = (r.title || '') + ' ' + (r.content || '') + ' ' + (r.url || '');
        if (isExcludedVideo(r.title || '', r.content || '')) continue;

        const ytM = text.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (ytM && !seenIds.has(ytM[1])) {
          seenIds.add(ytM[1]);
          videos.push({
            id: ytM[1],
            title: String(r.title || '').split('http')[0].trim() || ('X話題作 (' + ytM[1] + ')'),
            platform: 'youtube',
            url: "https://www.youtube.com/watch?v=" + ytM[1],
            thumbnail: "https://img.youtube.com/vi/" + ytM[1] + "/hqdefault.jpg",
            channelTitle: 'X話題のポスト',
            source: 'トレンド: X経由 (YouTube)',
            embedStatus: 'available'
          });
        }
        const vmM = text.match(/vimeo\.com\/(\d{6,12})/);
        if (vmM && !seenIds.has(vmM[1])) {
          seenIds.add(vmM[1]);
          videos.push({
            id: vmM[1],
            title: String(r.title || '').split('http')[0].trim() || ('X話題作 (' + vmM[1] + ')'),
            platform: 'vimeo',
            url: "https://vimeo.com/" + vmM[1],
            thumbnail: resolveVideoThumbnail(vmM[1], 'vimeo', ''),
            channelTitle: 'X話題のポスト',
            source: 'トレンド: X経由 (Vimeo)',
            embedStatus: 'available'
          });
        }
      }
    } catch (e) {
      Logger.log("X検索エラー: " + e.message);
    }
  }
  return videos;
}

// ================= 新規動画の一括DB登録 ＆ シート追記 =================
function registerNewTrendingVideos(videos) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('シート1') || ss.getActiveSheet();
  if (typeof setupSheetHeaders === 'function') setupSheetHeaders(sheet);

  const allData = sheet.getDataRange().getValues();
  const existingIds = new Set(
    allData.slice(1).map(function (r) { return String(r[0] || '').trim().replace(/^vimeo-/i, ''); }).filter(Boolean)
  );

  const newVideos = [];
  for (const v of videos) {
    const cleanId = String(v.id || '').trim().replace(/^vimeo-/i, '');
    if (!cleanId || existingIds.has(cleanId)) continue;
    existingIds.add(cleanId);
    v.id = cleanId;

    const dbOk = registerVideoToDB(v);
    v.dbSynced = (dbOk === true);
    newVideos.push(v);
  }

  if (newVideos.length === 0) {
    Logger.log("新規登録対象のトレンド動画はありませんでした。");
    return 0;
  }

  const baseUrl = (typeof CONFIG !== 'undefined' && CONFIG.BASE_URL)
    ? CONFIG.BASE_URL
    : "https://iketeru-eizou.vercel.app";

  // ★ YouTube も Vimeo も「未分析」で登録（ローカル自動DL連携の対象に乗せる）
  const newRows = newVideos.map(function (v) {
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
      v.source || 'manual'
    ];
  });

  sheet.insertRowsBefore(2, newRows.length);
  sheet.getRange(2, 1, newRows.length, newRows[0].length).setValues(newRows);
  SpreadsheetApp.flush();

  Logger.log("🎉 高品質トレンド＆企業系映像作品を新たに " + newRows.length + " 件登録しました！");
  return newRows.length;
}

/**
 * サムネイルURLを確実に解決する補完関数
 */
function resolveVideoThumbnail(videoId, platform, existingThumbnail) {
  if (existingThumbnail && String(existingThumbnail).startsWith('http')) {
    return existingThumbnail;
  }
  const p = String(platform || '').toLowerCase();
  const vid = String(videoId || '').trim().replace(/^vimeo-/i, '');
  if (!vid) return '';

  if (p === 'youtube') {
    return "https://img.youtube.com/vi/" + vid + "/hqdefault.jpg";
  }
  if (p === 'vimeo') {
    try {
      const resp = UrlFetchApp.fetch("https://vimeo.com/api/oembed.json?url=https://vimeo.com/" + vid, {
        muteHttpExceptions: true,
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      if (resp.getResponseCode() === 200) {
        const data = JSON.parse(resp.getContentText());
        if (data.thumbnail_url) return data.thumbnail_url;
      }
    } catch (e) {}
  }
  return '';
}

/**
 * DB新規登録関数（x-admin-api-key 認証付与・スキーマ上限トランケート・200/409ハンドリング）
 */
function registerVideoToDB(video) {
  const baseUrl = (typeof CONFIG !== 'undefined' && CONFIG.BASE_URL)
    ? CONFIG.BASE_URL
    : "https://iketeru-eizou.vercel.app";
  const createUrl = baseUrl + "/api/trpc/videos.create";
  const todayDateStr = Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd");
  const cleanId = String(video.id || '').trim().replace(/^vimeo-/i, '');
  const thumb = resolveVideoThumbnail(cleanId, video.platform, video.thumbnail || video.thumbnailUrl);

  const props = PropertiesService.getScriptProperties();
  const adminApiKey = String(
    props.getProperty('IKETERU_ADMIN_API_KEY') ||
    props.getProperty('ADMIN_API_KEY') ||
    ''
  ).trim();

  const payload = {
    id: cleanId.slice(0, 64),
    title: String(video.title || ("Video (" + cleanId + ")")).trim().slice(0, 500),
    platform: video.platform || 'youtube',
    videoUrl: String(video.url || video.videoUrl || ("https://www.youtube.com/watch?v=" + cleanId)).trim().slice(0, 1000),
    thumbnail: thumb,
    thumbnailUrl: thumb,
    channelTitle: String(video.channelTitle || '').trim().slice(0, 300),
    source: String(video.source || 'manual').trim().slice(0, 64),
    addedDate: video.addedDate || todayDateStr,
    embedStatus: video.embedStatus || 'available'
  };

  const headers = {};
  if (adminApiKey) {
    headers['x-admin-api-key'] = adminApiKey;
  } else {
    Logger.log("⚠️ IKETERU_ADMIN_API_KEY が未設定のため videos.create は 401 になります（シートへは追記継続）");
  }

  try {
    const resp = UrlFetchApp.fetch(createUrl, {
      method: "post",
      contentType: "application/json",
      headers: headers,
      payload: JSON.stringify({ json: payload }),
      muteHttpExceptions: true
    });
    const code = resp.getResponseCode();
    if (code === 200 || code === 409) {
      Logger.log("✅ DB登録OK [" + code + "]: " + payload.title + " (" + cleanId + ")");
      return true;
    }
    Logger.log("❌ DB新規登録失敗 [" + code + "]: " + resp.getContentText().slice(0, 200));
    return false;
  } catch (e) {
    Logger.log("⚠️ DB新規登録エラー (" + cleanId + "): " + e.message);
    return false;
  }
}
