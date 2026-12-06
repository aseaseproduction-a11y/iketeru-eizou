/**
 * イケ動自動分析 シート管理・保守モジュール (GAS版 v1.0)
 *
 * 24列構成（A〜X列）の「シート1」と「実行ログ」を管理するコンパニオンスクリプト:
 *   - onOpen(): カスタムメニュー「🎬 イケ動管理」を追加
 *   - repairSheetRows(): 空のCol A(動画ID) / Col D(プラットフォーム) / Col G(FALSE) / Col I(Vercel URL)を修復し、
 *                        Col J(最終処理日時)に誤格納されたエラー文言をCol Hへ救出
 *   - auditDuplicateVideoIds(): Col A / Col E の重複チェック＆レポート（非破壊）
 *   - applyRatingFormulaToMissingRows(): Col S(AI総合点100)からCol F(AI総合評価)を補完
 *   - scoreToRating100(score): docs/RATING_100PT_SPEC.md 準拠の15段階ランク変換
 *   - installIkedouTriggers() / removeIkedouTriggers(): 日次/保守トリガー管理
 *   - writeExecutionLog_(): 共通実行ログ記録（最大500行保持）
 */

const IKEDOU_MANAGER_CONFIG = {
  SHEET_NAME: 'シート1',
  LOG_SHEET_NAME: '実行ログ',
  VERCEL_EDIT_BASE: 'https://iketeru-eizou.vercel.app/?video=',
  MAX_LOG_ROWS: 500,

  // 1始まり列インデックス
  COL_ID: 1,          // A: 動画ID
  COL_STATUS: 2,      // B: ステータス
  COL_TITLE: 3,       // C: タイトル
  COL_PLATFORM: 4,    // D: プラットフォーム
  COL_URL: 5,         // E: 動画URL
  COL_RATING: 6,      // F: AI総合評価
  COL_DELETE_FLAG: 7, // G: 削除フラグ(承認用)
  COL_REASON: 8,      // H: 低品質判定・削除推奨理由
  COL_EDIT_URL: 9,    // I: 編集URL
  COL_PROCESSED: 10,  // J: 最終処理日時
  COL_SCORE_100: 19,  // S: AI総合点(100)
};

/**
 * docs/RATING_100PT_SPEC.md / shared/ratingScale.ts と完全一致する15段階テーブル
 */
const IKEDOU_RATING_BANDS = [
  { grade: 'S+', min: 97, max: 100 },
  { grade: 'S',  min: 93, max: 96 },
  { grade: 'S-', min: 90, max: 92 },
  { grade: 'A+', min: 86, max: 89 },
  { grade: 'A',  min: 82, max: 85 },
  { grade: 'A-', min: 78, max: 81 },
  { grade: 'B+', min: 73, max: 77 },
  { grade: 'B',  min: 68, max: 72 },
  { grade: 'B-', min: 63, max: 67 },
  { grade: 'C+', min: 57, max: 62 },
  { grade: 'C',  min: 51, max: 56 },
  { grade: 'C-', min: 45, max: 50 },
  { grade: 'D+', min: 35, max: 44 },
  { grade: 'D',  min: 20, max: 34 },
  { grade: 'D-', min: 0,  max: 19 },
];

/**
 * スプレッドシート開封時にカスタムメニューを構築
 */
function onOpen() {
  try {
    const ui = SpreadsheetApp.getUi();
    ui.createMenu('🎬 イケ動管理')
      .addItem('採用・企業動画を手動収集', 'runDailyCorporateRecruitCollector')
      .addItem('シート行の自動修復（ID・プラットフォーム・URL補完）', 'repairSheetRows')
      .addItem('重複URLチェック＆レポート', 'auditDuplicateVideoIds')
      .addItem('100点評価ランク数式チェック', 'applyRatingFormulaToMissingRows')
      .addSeparator()
      .addItem('トリガー自動設定', 'installIkedouTriggers')
      .addItem('トリガー全解除', 'removeIkedouTriggers')
      .addToUi();
  } catch (e) {
    Logger.log('onOpen UI skip: ' + e.message);
  }
}

/**
 * 100点満点スコアを15段階ランク (S+..D-) に変換（Single Source of Truth）
 */
function scoreToRating100(score) {
  if (score === null || score === undefined || score === '') return '';
  const num = Number(score);
  if (!Number.isFinite(num)) return '';
  const clamped = Math.max(0, Math.min(100, Math.round(num)));
  for (let i = 0; i < IKEDOU_RATING_BANDS.length; i++) {
    const band = IKEDOU_RATING_BANDS[i];
    if (clamped >= band.min && clamped <= band.max) {
      return band.grade;
    }
  }
  return 'D-';
}

/**
 * シート行の自動修復（ID・プラットフォーム・FALSE・Vercel編集URL・Col Jエラー文言救出）
 * Col Q(投稿日) と Col R(再生数) には一切触れない。
 */
function repairSheetRows() {
  const startedAt = Date.now();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return { ok: false, error: 'Lock timeout' };
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(IKEDOU_MANAGER_CONFIG.SHEET_NAME) || ss.getSheets()[0];
    if (!sheet) return { ok: false, error: 'Sheet not found' };

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return { ok: true, checked: 0, repaired: 0, rescuedColJ: 0 };

    const numRows = lastRow - 1;
    // A..P (16列) のみを読み書きし、Q(投稿日)・R(再生数) は完全保全する
    const rangeAP = sheet.getRange(2, 1, numRows, 16);
    const values = rangeAP.getValues();

    let repaired = 0;
    let rescuedColJ = 0;

    for (let r = 0; r < values.length; r++) {
      const row = values[r];
      let changed = false;

      let vid = String(row[IKEDOU_MANAGER_CONFIG.COL_ID - 1] || '').trim();
      let plat = String(row[IKEDOU_MANAGER_CONFIG.COL_PLATFORM - 1] || '').trim();
      let url = String(row[IKEDOU_MANAGER_CONFIG.COL_URL - 1] || '').trim();
      const delFlag = row[IKEDOU_MANAGER_CONFIG.COL_DELETE_FLAG - 1];
      let reason = String(row[IKEDOU_MANAGER_CONFIG.COL_REASON - 1] || '').trim();
      let editUrl = String(row[IKEDOU_MANAGER_CONFIG.COL_EDIT_URL - 1] || '').trim();
      const processedRaw = row[IKEDOU_MANAGER_CONFIG.COL_PROCESSED - 1];

      // vimeo- プレフィックスの正規化
      if (vid.indexOf('vimeo-') === 0) {
        vid = vid.slice(6);
        row[IKEDOU_MANAGER_CONFIG.COL_ID - 1] = vid;
        changed = true;
      }

      const parsed = parseVideoFromUrlManager_(url);

      // Col A 修復
      if (!vid && parsed) {
        vid = parsed.id;
        row[IKEDOU_MANAGER_CONFIG.COL_ID - 1] = vid;
        changed = true;
      }

      // Col D 修復
      if (!plat) {
        if (parsed) {
          plat = parsed.platform;
        } else if (/^\d{6,12}$/.test(vid)) {
          plat = 'vimeo';
        } else if (/^[a-zA-Z0-9_-]{11}$/.test(vid)) {
          plat = 'youtube';
        }
        if (plat) {
          row[IKEDOU_MANAGER_CONFIG.COL_PLATFORM - 1] = plat;
          changed = true;
        }
      }

      // Col E 補完（空のみ）
      if (!url && vid && plat) {
        url = plat === 'vimeo' ? 'https://vimeo.com/' + vid : 'https://www.youtube.com/watch?v=' + vid;
        row[IKEDOU_MANAGER_CONFIG.COL_URL - 1] = url;
        changed = true;
      }

      // Col G 空なら FALSE
      if (delFlag === '' || delFlag === null || delFlag === undefined) {
        row[IKEDOU_MANAGER_CONFIG.COL_DELETE_FLAG - 1] = false;
        changed = true;
      }

      // Col I 旧 manus.space や空を Vercel URL へ置換
      if (vid && (!editUrl || editUrl.indexOf('manus.space') !== -1)) {
        editUrl = IKEDOU_MANAGER_CONFIG.VERCEL_EDIT_BASE + vid;
        row[IKEDOU_MANAGER_CONFIG.COL_EDIT_URL - 1] = editUrl;
        changed = true;
      }

      // Col J に誤って入ったエラー文字列を Col H へ救出
      if (processedRaw && !(processedRaw instanceof Date)) {
        const procStr = String(processedRaw).trim();
        if (procStr && !/^\d{4}\/\d{1,2}\/\d{1,2}/.test(procStr)) {
          if (!reason) {
            row[IKEDOU_MANAGER_CONFIG.COL_REASON - 1] = procStr;
          }
          row[IKEDOU_MANAGER_CONFIG.COL_PROCESSED - 1] = '';
          rescuedColJ++;
          changed = true;
        }
      }

      if (changed) repaired++;
    }

    if (repaired > 0) {
      rangeAP.setValues(values);
    }

    const elapsedSec = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
    writeExecutionLog_(
      'repairSheetRows',
      numRows,
      0,
      repaired,
      0,
      elapsedSec,
      'ColJ救出=' + rescuedColJ
    );
    showAlertSafe_('シート行修復完了: 対象 ' + numRows + ' 行 / 修復 ' + repaired + ' 行 (Col Jエラー救出 ' + rescuedColJ + ' 件)');
    return { ok: true, checked: numRows, repaired: repaired, rescuedColJ: rescuedColJ };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 重複する動画ID・URLを監査してレポートする（行の削除は行わない）
 */
function auditDuplicateVideoIds() {
  const startedAt = Date.now();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(IKEDOU_MANAGER_CONFIG.SHEET_NAME) || ss.getSheets()[0];
  if (!sheet) return { ok: false, error: 'Sheet not found' };

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { ok: true, totalRows: 0, uniqueIds: 0, duplicateGroups: [] };

  const values = sheet.getRange(2, 1, lastRow - 1, IKEDOU_MANAGER_CONFIG.COL_URL).getValues();
  const rowsByKey = {};

  for (let i = 0; i < values.length; i++) {
    const rowNum = i + 2;
    let vid = String(values[i][IKEDOU_MANAGER_CONFIG.COL_ID - 1] || '').trim().replace(/^vimeo-/i, '');
    const url = String(values[i][IKEDOU_MANAGER_CONFIG.COL_URL - 1] || '').trim();
    if (!vid && url) {
      const parsed = parseVideoFromUrlManager_(url);
      if (parsed) vid = parsed.id;
    }
    const key = vid || url;
    if (!key) continue;
    if (!rowsByKey[key]) rowsByKey[key] = [];
    rowsByKey[key].push(rowNum);
  }

  const duplicateGroups = [];
  const keys = Object.keys(rowsByKey);
  for (let i = 0; i < keys.length; i++) {
    if (rowsByKey[keys[i]].length > 1) {
      duplicateGroups.push({ key: keys[i], rows: rowsByKey[keys[i]] });
    }
  }

  const elapsedSec = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
  writeExecutionLog_(
    'auditDuplicateVideoIds',
    values.length,
    0,
    0,
    duplicateGroups.length,
    elapsedSec,
    '重複グループ=' + duplicateGroups.length
  );

  const preview = duplicateGroups
    .slice(0, 10)
    .map(function (g) { return g.key + ' (行: ' + g.rows.join(', ') + ')'; })
    .join('\n');
  showAlertSafe_(
    '重複監査完了: 総行数 ' + values.length + ' / 重複グループ ' + duplicateGroups.length + ' 件' +
    (preview ? '\n\n例:\n' + preview : '')
  );

  return {
    ok: true,
    totalRows: values.length,
    uniqueIds: keys.length,
    duplicateGroups: duplicateGroups,
  };
}

/**
 * Col S (AI総合点100) に値があり Col F (AI総合評価) が空の行を補完する
 */
function applyRatingFormulaToMissingRows() {
  const startedAt = Date.now();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(IKEDOU_MANAGER_CONFIG.SHEET_NAME) || ss.getSheets()[0];
  if (!sheet) return { ok: false, error: 'Sheet not found' };

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { ok: true, checked: 0, updated: 0 };

  const numRows = lastRow - 1;
  const ratingRange = sheet.getRange(2, IKEDOU_MANAGER_CONFIG.COL_RATING, numRows, 1);
  const scoreRange = sheet.getRange(2, IKEDOU_MANAGER_CONFIG.COL_SCORE_100, numRows, 1);
  const ratings = ratingRange.getValues();
  const scores = scoreRange.getValues();

  let updated = 0;
  for (let i = 0; i < numRows; i++) {
    const currRating = String(ratings[i][0] || '').trim();
    const rawScore = scores[i][0];
    if (!currRating && rawScore !== '' && rawScore !== null && rawScore !== undefined) {
      const rank = scoreToRating100(rawScore);
      if (rank) {
        const num = Number(rawScore);
        const formattedScore = Number.isInteger(num) ? String(num) : String(Math.round(num * 10) / 10);
        ratings[i][0] = rank + ' (' + formattedScore + '点)';
        updated++;
      }
    }
  }

  if (updated > 0) {
    ratingRange.setValues(ratings);
  }

  const elapsedSec = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
  writeExecutionLog_('applyRatingFormulaToMissingRows', numRows, 0, updated, 0, elapsedSec, 'Col F補完=' + updated);
  showAlertSafe_('100点評価ランク補完完了: 対象 ' + numRows + ' 行 / 更新 ' + updated + ' 行');
  return { ok: true, checked: numRows, updated: updated };
}

/**
 * トリガー自動設定（毎日 3時: 自動収集, 毎日 4時: 行自動修復）
 */
function installIkedouTriggers() {
  removeIkedouTriggers();
  ScriptApp.newTrigger('runDailyCorporateRecruitCollector')
    .timeBased()
    .everyDays(1)
    .atHour(3)
    .create();
  ScriptApp.newTrigger('repairSheetRows')
    .timeBased()
    .everyDays(1)
    .atHour(4)
    .create();
  writeExecutionLog_('installIkedouTriggers', 2, 2, 0, 0, 0, '毎日03時収集・04時修復を登録');
  showAlertSafe_('トリガーを設定しました（毎日 03時: 自動収集 / 04時: 行自動修復）');
}

/**
 * 本プロジェクトのイケ動関連トリガーを全解除
 */
function removeIkedouTriggers() {
  const targets = {
    runDailyCorporateRecruitCollector: true,
    repairSheetRows: true,
  };
  const triggers = ScriptApp.getProjectTriggers();
  let removed = 0;
  for (let i = 0; i < triggers.length; i++) {
    const fn = triggers[i].getHandlerFunction();
    if (targets[fn]) {
      ScriptApp.deleteTrigger(triggers[i]);
      removed++;
    }
  }
  return removed;
}

/**
 * 共通実行ログ記録（最大500行に自動キャップ）
 */
function writeExecutionLog_(processName, targetCount, addedCount, updatedCount, errorCount, elapsedSec, notes) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let logSheet = ss.getSheetByName(IKEDOU_MANAGER_CONFIG.LOG_SHEET_NAME);
    if (!logSheet) {
      logSheet = ss.insertSheet(IKEDOU_MANAGER_CONFIG.LOG_SHEET_NAME);
      logSheet.getRange(1, 1, 1, 8).setValues([
        ['実行日時', '処理名', '対象件数', '新規追加', '更新件数', 'エラー件数', '所要秒', '備考'],
      ]);
    }
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss');
    logSheet.appendRow([
      nowStr,
      String(processName || ''),
      Number(targetCount || 0),
      Number(addedCount || 0),
      Number(updatedCount || 0),
      Number(errorCount || 0),
      Number(elapsedSec || 0),
      String(notes || ''),
    ]);
    const excess = logSheet.getLastRow() - (IKEDOU_MANAGER_CONFIG.MAX_LOG_ROWS + 1);
    if (excess > 0) {
      logSheet.deleteRows(2, excess);
    }
  } catch (e) {
    Logger.log('writeExecutionLog_ error: ' + e.message);
  }
}

/* ==================== 内部ヘルパー ==================== */

function parseVideoFromUrlManager_(url) {
  const u = String(url || '').trim();
  const yt = u.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  if (yt) return { id: yt[1], platform: 'youtube' };
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/);
  if (vm) return { id: vm[1], platform: 'vimeo' };
  return null;
}

function showAlertSafe_(msg) {
  try {
    SpreadsheetApp.getUi().alert(msg);
  } catch (e) {
    Logger.log(msg);
  }
}
