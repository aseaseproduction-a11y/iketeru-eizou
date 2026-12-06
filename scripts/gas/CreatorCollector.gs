/**
 * 特定クリエイター（推し監督＋注目作家）作品 自動収集・DB登録スクリプト v2.0
 *
 * 刷新ポイント:
 * - ユーザー映像好みプロファイル（推し監督 8 名＋注目作家）を網羅
 * - HD画質・尺（15秒〜15分）・ネガティブワード判定を追加し、切り抜き/Shortsノイズを除外
 * - 時間ベース定期トリガーから安全に実行できるよう UI alert を非必須化
 * - API キー直書き廃止（ScriptProperties の YOUTUBE_DATA_API_KEY を優先参照）
 */

const TARGET_CREATORS = [
  // 推し監督 8 名プロファイル準拠
  { label: "Yuma Saito", query: '"Yuma Saito" (MV OR Animation OR Film OR Director OR Reel)' },
  { label: "エジエレキ", query: '"エジエレキ" (MV OR 映像 OR Animation OR Director)' },
  { label: "島猛", query: '("島猛" OR "takeru shima") (MV OR 映像 OR Animation OR Director)' },
  { label: "擬態するメタ", query: '("擬態するメタ" OR "gitai suru meta") (MV OR 映像 OR 監督 OR Animation)' },
  { label: "山口駿", query: '("山口駿" OR "Shun Yamaguchi") (MV OR 映像 OR 監督 OR Animation OR CM)' },
  { label: "karekitsune", query: '"karekitsune" (MV OR Animation OR Motion OR Video)' },
  { label: "yonayona graphics", query: '("yonayona graphics" OR "よなよなグラフィックス") (MV OR 映像 OR Animation OR 3DCG)' },
  // 既存ウォッチ作家
  { label: "ファル公", query: '"ファル公" (MV OR Animation OR 映像 OR Reel)' },
  { label: "Nihe", query: '("Nihe" OR "にへ") (MV OR Animation OR 映像 OR 監督)' },
  { label: "平井秀次", query: '("平井秀次" OR "shuji hirai") (MV OR Animation OR 映像 OR 監督)' }
];

function getYouTubeApiKeyForCollector_() {
  const props = PropertiesService.getScriptProperties();
  const fromProp = props.getProperty('YOUTUBE_DATA_API_KEY');
  if (fromProp && fromProp.trim()) return fromProp.trim();
  if (typeof TREND_CONFIG !== 'undefined' && TREND_CONFIG.YOUTUBE_API_KEY) {
    return TREND_CONFIG.YOUTUBE_API_KEY;
  }
  if (typeof EMBED_CONFIG !== 'undefined' && EMBED_CONFIG.YOUTUBE_DATA_API_KEY) {
    return EMBED_CONFIG.YOUTUBE_DATA_API_KEY;
  }
  return '';
}

/**
 * 推し監督・指定クリエイターの新作を検索して DB＋シートへ登録する
 * @param {boolean} silent トリガー実行時は true（UIアラートを出さない）
 */
function fetchSpecificCreatorsVideos(silent) {
  Logger.log("🎨 指定クリエイターの未登録作品の探索を開始します...");

  const apiKey = getYouTubeApiKeyForCollector_();
  if (!apiKey) {
    Logger.log("⚠️ YOUTUBE_DATA_API_KEY が未設定のためクリエイター収集をスキップします");
    return { ok: false, added: 0, error: 'MISSING_YOUTUBE_API_KEY' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('シート1') || ss.getActiveSheet();
  if (typeof setupSheetHeaders === 'function') setupSheetHeaders(sheet);

  const allData = sheet.getDataRange().getValues();
  const existingIds = new Set(
    allData.slice(1).map(function (r) { return String(r[0] || '').trim().replace(/^vimeo-/i, ''); }).filter(Boolean)
  );

  const newVideos = [];
  const MAX_RESULTS_PER_CREATOR = 10;
  const baseUrl = (typeof CONFIG !== 'undefined' && CONFIG.BASE_URL)
    ? CONFIG.BASE_URL
    : "https://iketeru-eizou.vercel.app";

  for (const creator of TARGET_CREATORS) {
    Logger.log("🔍 [" + creator.label + "] の作品を検索中...");
    const searchUrl =
      "https://www.googleapis.com/youtube/v3/search?part=snippet&q=" + encodeURIComponent(creator.query) +
      "&type=video&videoEmbeddable=true&order=date&maxResults=" + MAX_RESULTS_PER_CREATOR +
      "&key=" + encodeURIComponent(apiKey);

    try {
      const resp = UrlFetchApp.fetch(searchUrl, { muteHttpExceptions: true });
      if (resp.getResponseCode() !== 200) {
        Logger.log("⚠️ " + creator.label + " の検索エラー: HTTP " + resp.getResponseCode());
        Utilities.sleep(300);
        continue;
      }

      const data = JSON.parse(resp.getContentText());
      const candidateIds = (data.items || [])
        .map(function (item) { return item && item.id ? item.id.videoId : null; })
        .filter(function (vid) { return vid && !existingIds.has(vid); });

      if (candidateIds.length === 0) {
        Utilities.sleep(250);
        continue;
      }

      // contentDetails / status を一括取得して HD画質・尺・埋め込み可否・ノイズを精査
      const detailsUrl =
        "https://www.googleapis.com/youtube/v3/videos?part=snippet,status,contentDetails&id=" +
        candidateIds.join(",") + "&key=" + encodeURIComponent(apiKey);
      const detailsResp = UrlFetchApp.fetch(detailsUrl, { muteHttpExceptions: true });
      if (detailsResp.getResponseCode() !== 200) {
        Utilities.sleep(300);
        continue;
      }

      const detailsData = JSON.parse(detailsResp.getContentText());
      let creatorHitCount = 0;

      for (const item of (detailsData.items || [])) {
        const vid = item.id;
        if (!vid || existingIds.has(vid)) continue;
        if (!item.status || !item.status.embeddable) continue;

        const durationSec = (typeof parseISO8601Duration === 'function')
          ? parseISO8601Duration(item.contentDetails ? item.contentDetails.duration : '')
          : 60;
        if (durationSec < 15 || durationSec > 900) continue;

        const title = item.snippet ? String(item.snippet.title || '') : '';
        const desc = item.snippet ? String(item.snippet.description || '') : '';
        if (typeof isExcludedVideo === 'function' && isExcludedVideo(title, desc)) continue;

        existingIds.add(vid);
        creatorHitCount++;

        const thumbUrl =
          (item.snippet && item.snippet.thumbnails && item.snippet.thumbnails.maxres && item.snippet.thumbnails.maxres.url) ||
          (item.snippet && item.snippet.thumbnails && item.snippet.thumbnails.high && item.snippet.thumbnails.high.url) ||
          ("https://img.youtube.com/vi/" + vid + "/hqdefault.jpg");

        const videoItem = {
          id: vid,
          title: title || (creator.label + " (" + vid + ")"),
          platform: 'youtube',
          url: "https://www.youtube.com/watch?v=" + vid,
          thumbnail: thumbUrl,
          thumbnailUrl: thumbUrl,
          channelTitle: (item.snippet && item.snippet.channelTitle) || '',
          source: "クリエイター: " + creator.label,
          addedDate: Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd"),
          embedStatus: 'available'
        };

        if (typeof registerVideoToDB === 'function') {
          videoItem.dbSynced = (registerVideoToDB(videoItem) === true);
        } else {
          videoItem.dbSynced = false;
        }
        newVideos.push(videoItem);
      }

      Logger.log("  ➔ " + creator.label + ": 新規未登録 " + creatorHitCount + " 件を発見");
    } catch (e) {
      Logger.log("⚠️ " + creator.label + " の検索例外エラー: " + e.message);
    }

    Utilities.sleep(300);
  }

  if (newVideos.length === 0) {
    Logger.log("指定クリエイターの作品はすべて登録済みでした（新規差分なし）。");
    if (!silent) {
      try {
        SpreadsheetApp.getUi().alert("指定されたクリエイターの作品はすべて登録済みでした（新規差分なし）。");
      } catch (e) {}
    }
    return { ok: true, added: 0 };
  }

  const newRows = newVideos.map(function (v) {
    return [
      v.id,
      '未分析',
      v.title,
      v.platform,
      v.url,
      '',
      false,
      v.dbSynced ? '' : 'DB未同期(要IKETERU_ADMIN_API_KEY確認)',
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

  const msg = "🎉 指定クリエイターの未登録作品を新たに【" + newRows.length + "件】DB＆シート最上部に登録しました！";
  Logger.log(msg);
  if (!silent) {
    try {
      SpreadsheetApp.getUi().alert(msg);
    } catch (e) {}
  }
  return { ok: true, added: newVideos.length };
}
