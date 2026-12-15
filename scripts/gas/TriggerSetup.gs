/**
 * =========================================================================
 * 全自動パイプライン・収集専用トリガーセットアップマネージャー v2.0
 *
 * 方針（2026-12-06 刷新）:
 * - 動画収集・DB登録・シート修復のみを GAS で自動実行する。
 * - 旧 Gemini API 自動分析（processBatchQueue / safetyBatchWatcherJob /
 *   dailyQuotaResetJob）は自動起動しない（ローカル実動画 v3.2 分析へ移行済み）。
 * - ダウンロードはローカル PC 連携（G:\マイドライブ\iketeru_videos）で自動処理する。
 * =========================================================================
 */

function setupCollectionOnlyTriggers() {
  Logger.log("⚙️ 収集専用パイプラインのトリガーを一括セットアップします...");

  // 1. 既存の関連トリガー（旧 Gemini 分析系を含む）をすべてクリーンアップ
  const removed = removeAllPipelineTriggers(false);

  // 2. [毎日 03:00] DB → シート差分同期
  ScriptApp.newTrigger('dailyDbSyncJob')
    .timeBased()
    .atHour(3)
    .everyDays(1)
    .inTimezone("Asia/Tokyo")
    .create();

  // 3. [毎日 03:50〜04:00] 採用・企業動画コレクター
  ScriptApp.newTrigger('runDailyCorporateRecruitCollector')
    .timeBased()
    .atHour(3)
    .nearMinute(50)
    .everyDays(1)
    .inTimezone("Asia/Tokyo")
    .create();

  // 4. [毎日 04:45〜05:00] シート行自動修復
  ScriptApp.newTrigger('repairSheetRows')
    .timeBased()
    .atHour(4)
    .nearMinute(45)
    .everyDays(1)
    .inTimezone("Asia/Tokyo")
    .create();

  // 5. [毎日 06:00] サイト巡回（32ソース: RSS4＋28サイト）＆ 高品質トレンド収集（※分析は呼ばない）
  ScriptApp.newTrigger('dailyCollectionOnlyJob')
    .timeBased()
    .atHour(6)
    .everyDays(1)
    .inTimezone("Asia/Tokyo")
    .create();

  // 6. [毎週月曜 06:30] 推し監督・指定クリエイターの新作チェック（API クォータ節約のため週1回）
  ScriptApp.newTrigger('weeklyCreatorCollectionJob')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(6)
    .nearMinute(30)
    .inTimezone("Asia/Tokyo")
    .create();

  const summary =
    "収集専用トリガーを設定しました（削除=" + removed + "件 / 新規=5件）:\n" +
    "1. 毎日 03:00 : dailyDbSyncJob（DB→シート差分同期）\n" +
    "2. 毎日 03:50 : runDailyCorporateRecruitCollector（採用・企業動画）\n" +
    "3. 毎日 04:45 : repairSheetRows（シート行自動修復）\n" +
    "4. 毎日 06:00 : dailyCollectionOnlyJob（32ソース巡回＋高品質トレンド収集）\n" +
    "5. 毎週月曜 06:30 : weeklyCreatorCollectionJob（推し監督・注目作家10組ウォッチ）\n\n" +
    "※旧 Gemini API 自動分析（processBatchQueue 等）はオフのままです。";

  Logger.log(summary);
  if (typeof writeExecutionLog_ === 'function') {
    writeExecutionLog_('setupCollectionOnlyTriggers', 5, 5, 0, 0, 0, '旧トリガー削除=' + removed + ' / 収集専用5件登録');
  }
  return { ok: true, removed: removed, installed: 5 };
}

/**
 * 旧メニュー名との互換エイリアス（誤って Gemini 課金分析を再開しないよう収集専用版へ誘導）
 */
function setupAllPipelineTriggers() {
  return setupCollectionOnlyTriggers();
}

/**
 * 毎日 03:00：DB の最新動画をシートへ差分同期
 */
function dailyDbSyncJob() {
  const startedAt = Date.now();
  Logger.log("📥 [深夜DB同期ジョブ] DBの最新動画をシートへ同期中...");
  let errorCount = 0;
  let note = 'OK';
  if (typeof syncLatestVideosFromDB === 'function') {
    try {
      syncLatestVideosFromDB();
    } catch (e) {
      errorCount++;
      note = 'エラー: ' + e.message;
      Logger.log("⚠️ DB差分同期エラー: " + e.message);
    }
  } else {
    note = 'syncLatestVideosFromDB 未定義';
  }
  const elapsedSec = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
  if (typeof writeExecutionLog_ === 'function') {
    writeExecutionLog_('dailyDbSyncJob', 0, 0, 0, errorCount, elapsedSec, note);
  }
}

/**
 * 毎日 06:00：新着動画の収集＆DB/シート登録（旧 Gemini 自動分析は起動しない）
 */
function dailyCollectionOnlyJob() {
  const startedAt = Date.now();
  Logger.log("🌅 [日次収集ジョブ] サイト巡回＋RSS＋高品質トレンド収集を開始");
  const notes = [];
  let errorCount = 0;
  let totalAdded = 0;

  if (typeof syncLatestVideosFromDB === 'function') {
    try {
      syncLatestVideosFromDB();
      notes.push('DB同期OK');
    } catch (e) {
      errorCount++;
      notes.push('DB同期ERR:' + e.message);
      Logger.log("⚠️ DB差分同期エラー: " + e.message);
    }
  }

  if (typeof runDailySiteCrawl === 'function') {
    try {
      const res = runDailySiteCrawl();
      const added = (res && typeof res.added === 'number') ? res.added : 0;
      totalAdded += added;
      notes.push('SiteCrawl=+' + added);
    } catch (e) {
      errorCount++;
      notes.push('SiteCrawlERR:' + e.message);
      Logger.log("⚠️ サイト巡回エラー: " + e.message);
    }
  }

  if (typeof fetchAllTrendingVideos === 'function') {
    try {
      const res = fetchAllTrendingVideos();
      const added = (res && typeof res.added === 'number') ? res.added : 0;
      totalAdded += added;
      notes.push('Trending=+' + added);
    } catch (e) {
      errorCount++;
      notes.push('TrendingERR:' + e.message);
      Logger.log("⚠️ トレンド収集エラー: " + e.message);
    }
  }

  const elapsedSec = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
  if (typeof writeExecutionLog_ === 'function') {
    writeExecutionLog_('dailyCollectionOnlyJob', 0, totalAdded, 0, errorCount, elapsedSec, notes.join(' / '));
  }
  Logger.log("✅ [日次収集ジョブ完了] 新規合計=" + totalAdded + " (" + elapsedSec + "秒)");
  return { ok: errorCount === 0, added: totalAdded, errors: errorCount, notes: notes };
}

/**
 * 旧関数名互換（processBatchQueue は呼ばない）
 */
function dailyRegistrationJob() {
  return dailyCollectionOnlyJob();
}

/**
 * 毎週月曜 06:30：推し監督・指定クリエイターの新作チェック
 */
function weeklyCreatorCollectionJob() {
  const startedAt = Date.now();
  let added = 0;
  let errorCount = 0;
  let note = '';
  if (typeof fetchSpecificCreatorsVideos === 'function') {
    try {
      const res = fetchSpecificCreatorsVideos(true);
      added = (res && typeof res.added === 'number') ? res.added : 0;
      note = 'クリエイター新作=+' + added;
    } catch (e) {
      errorCount++;
      note = 'ERR: ' + e.message;
      Logger.log("⚠️ クリエイター収集エラー: " + e.message);
    }
  } else {
    note = 'fetchSpecificCreatorsVideos 未定義';
  }
  const elapsedSec = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
  if (typeof writeExecutionLog_ === 'function') {
    writeExecutionLog_('weeklyCreatorCollectionJob', 0, added, 0, errorCount, elapsedSec, note);
  }
  return { ok: errorCount === 0, added: added, errors: errorCount };
}

/**
 * 関連トリガーの一括削除（旧 Gemini 分析系も含めて重複を根絶）
 */
function removeAllPipelineTriggers(showAlert) {
  const targetFunctions = [
    'dailyDbSyncJob',
    'syncLatestVideosFromDB',
    'dailyRegistrationJob',
    'dailyCollectionOnlyJob',
    'weeklyCreatorCollectionJob',
    'dailyQuotaResetJob',
    'safetyBatchWatcherJob',
    'processBatchQueue',
    'runDailySiteCrawl',
    'fetchAllTrendingVideos',
    'runDailyCorporateRecruitCollector',
    'repairSheetRows',
    'runEmbedStatusCheckNew'
  ];

  const triggers = ScriptApp.getProjectTriggers();
  let deletedCount = 0;
  for (const trigger of triggers) {
    const fnName = trigger.getHandlerFunction();
    if (targetFunctions.includes(fnName)) {
      ScriptApp.deleteTrigger(trigger);
      deletedCount++;
    }
  }

  Logger.log("🧹 関連トリガーを " + deletedCount + " 件削除しました。");
  if (showAlert === true) {
    try {
      SpreadsheetApp.getUi().alert("既存のパイプライン自動トリガー（" + deletedCount + "件）をすべて削除しました。");
    } catch (e) {}
  }
  return deletedCount;
}

/**
 * 旧 Gemini API 自動分析を翌月以降まで休止する安全関数（必要時用）
 */
function pauseGeminiUntilNextMonth() {
  const now = new Date();
  const y = parseInt(Utilities.formatDate(now, "Asia/Tokyo", "yyyy"), 10);
  const m = parseInt(Utilities.formatDate(now, "Asia/Tokyo", "MM"), 10);
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  const nextMonthStr = nextY + "-" + String(nextM).padStart(2, '0');
  PropertiesService.getScriptProperties().setProperty("GEMINI_RESUME_MONTH", nextMonthStr);
  if (typeof clearBatchTriggers === 'function') clearBatchTriggers();
  Logger.log("⏸️ Gemini API自動分析を " + nextMonthStr + " まで一時停止設定しました。");
  return nextMonthStr;
}
