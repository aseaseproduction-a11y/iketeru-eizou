import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const GAS_DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const COLLECTOR_PATH = path.join(GAS_DIR, 'corporate_recruit_collector.gs');
const MANAGER_PATH = path.join(GAS_DIR, 'ikedou_sheet_manager.gs');

function createMockGasEnv(options = {}) {
  const scriptProps = { ...(options.scriptProperties || {}) };
  const sheetsData = {};

  function ensureGrid(rows) {
    return rows.map((r) => [...r]);
  }

  function makeSheet(name, initialRows = []) {
    let data = ensureGrid(initialRows);
    return {
      getName: () => name,
      getLastRow: () => data.length,
      getLastColumn: () => data.reduce((m, r) => Math.max(m, r.length), 0),
      getData: () => data,
      appendRow: (row) => {
        data.push([...row]);
      },
      deleteRows: (startRow, numRows) => {
        data.splice(startRow - 1, numRows);
      },
      getRange: (row, col, numRows = 1, numCols = 1) => ({
        getValues: () => {
          const out = [];
          for (let r = 0; r < numRows; r++) {
            const srcRow = data[row - 1 + r] || [];
            const slice = [];
            for (let c = 0; c < numCols; c++) {
              const val = srcRow[col - 1 + c];
              slice.push(val === undefined ? '' : val);
            }
            out.push(slice);
          }
          return out;
        },
        setValues: (newValues) => {
          for (let r = 0; r < newValues.length; r++) {
            const targetIdx = row - 1 + r;
            while (data.length <= targetIdx) data.push([]);
            for (let c = 0; c < newValues[r].length; c++) {
              data[targetIdx][col - 1 + c] = newValues[r][c];
            }
          }
        },
      }),
    };
  }

  for (const [name, rows] of Object.entries(options.sheets || {})) {
    sheetsData[name] = makeSheet(name, rows);
  }
  if (!sheetsData['シート1']) {
    sheetsData['シート1'] = makeSheet('シート1', [
      [
        '動画ID', 'ステータス', 'タイトル', 'プラットフォーム', '動画URL', 'AI総合評価',
        '削除フラグ(承認用)', '低品質判定・削除推奨理由', '編集URL', '最終処理日時',
        '制作クレジット', '制作規模 (Scale)', 'キュレーション要約', 'AI分析文字数',
        '埋め込み状態', '取得元 (Source)', '投稿日', '再生数',
        'AI総合点(100)', 'キャリブレーション点', 'AI演出点(100)', 'AI技術点(100)',
        '分析Ver', 'クラフトレシピ',
      ],
    ]);
  }

  const uiAlerts = [];
  const menuItems = [];
  const registeredTriggers = [];
  const logs = [];
  const fetchHandler = options.fetchHandler || (() => ({
    getResponseCode: () => 404,
    getContentText: () => '',
  }));

  const spreadsheet = {
    getSheetByName: (name) => sheetsData[name] || null,
    getSheets: () => Object.values(sheetsData),
    insertSheet: (name) => {
      sheetsData[name] = makeSheet(name, []);
      return sheetsData[name];
    },
  };

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Number,
    String,
    Array,
    Object,
    RegExp,
    Set,
    Error,
    encodeURIComponent,
    decodeURIComponent,
    parseInt,
    Logger: {
      log: (msg) => logs.push(String(msg)),
    },
    Utilities: {
      sleep: () => {},
      formatDate: (d) => {
        const iso = d.toISOString();
        return iso.slice(0, 10).replace(/-/g, '/') + ' ' + iso.slice(11, 19);
      },
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => options.lockSucceeds !== false,
        waitLock: () => {
          if (options.lockSucceeds === false) throw new Error('Lock timeout');
        },
        releaseLock: () => {},
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k in scriptProps ? scriptProps[k] : null),
        setProperty: (k, v) => {
          scriptProps[k] = String(v);
        },
      }),
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (txt) => ({
        _text: txt,
        _mime: 'text/plain',
        setMimeType(m) {
          this._mime = m;
          return this;
        },
        getContent: () => txt,
      }),
    },
    UrlFetchApp: {
      fetch: (url, params) => fetchHandler(url, params),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => spreadsheet,
      getUi: () => ({
        alert: (msg) => uiAlerts.push(String(msg)),
        createMenu: (title) => {
          const builder = {
            _title: title,
            addItem: (label, fn) => {
              menuItems.push({ label, fn });
              return builder;
            },
            addSeparator: () => builder,
            addToUi: () => {},
          };
          return builder;
        },
      }),
    },
    ScriptApp: {
      getProjectTriggers: () => [...registeredTriggers],
      deleteTrigger: (t) => {
        const idx = registeredTriggers.indexOf(t);
        if (idx >= 0) registeredTriggers.splice(idx, 1);
      },
      newTrigger: (fnName) => {
        const builder = {
          timeBased: () => builder,
          everyDays: () => builder,
          atHour: () => builder,
          create: () => {
            const t = { getHandlerFunction: () => fnName };
            registeredTriggers.push(t);
            return t;
          },
        };
        return builder;
      },
    },
  };

  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(COLLECTOR_PATH, 'utf8'), sandbox, { filename: 'corporate_recruit_collector.gs' });
  vm.runInContext(fs.readFileSync(MANAGER_PATH, 'utf8'), sandbox, { filename: 'ikedou_sheet_manager.gs' });

  return { sandbox, sheetsData, uiAlerts, menuItems, registeredTriggers, logs };
}

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

test('Vimeo numeric ID normalization and dedup (no vimeo- prefix)', () => {
  const { sandbox, sheetsData } = createMockGasEnv({
    sheets: {
      'シート1': [
        new Array(24).fill(''),
        ['123456789', '完了', 'Existing Vimeo', 'vimeo', 'https://vimeo.com/123456789', '', false, '', 'https://iketeru-eizou.vercel.app/?video=123456789'],
        ['vimeo-987654321', '未分析', 'Legacy Prefix', 'vimeo', 'https://vimeo.com/987654321'],
      ],
    },
  });

  const parsed = sandbox.extractVideoIdFromUrl_('https://player.vimeo.com/video/555666777');
  assert.equal(parsed.id, '555666777');
  assert.equal(parsed.platform, 'vimeo');
  assert.equal(parsed.canonicalUrl, 'https://vimeo.com/555666777');

  const existingIds = sandbox.loadExistingVideoIds_(sheetsData['シート1']);
  assert.equal(existingIds.has('123456789'), true);
  assert.equal(existingIds.has('987654321'), true);
  assert.equal(existingIds.has('vimeo-987654321'), false);

  const html = `
    <html><head><title>Corp &amp; Recruit &#39;2026&#39;</title></head><body>
      <iframe src="https://player.vimeo.com/video/123456789"></iframe>
      <iframe src="https://player.vimeo.com/video/555666777"></iframe>
      <iframe src="https://www.youtube.com/embed/AbCdEf12345"></iframe>
    </body></html>
  `;
  const out = [];
  sandbox.extractVideosFromHtml_(html, 'TestSrc', out, existingIds);
  assert.equal(out.length, 2);
  assert.equal(out[0].videoId, 'AbCdEf12345');
  assert.equal(out[0].title, "Corp & Recruit '2026'");
  assert.equal(out[1].videoId, '555666777');
  assert.equal(out[1].platform, 'vimeo');
});

test('24-column row append alignment matches シート1 A..X schema', () => {
  const { sandbox, sheetsData } = createMockGasEnv();
  const added = sandbox.appendDiscoveredVideos_(sheetsData['シート1'], [
    {
      videoId: '777888999',
      platform: 'vimeo',
      url: 'https://vimeo.com/777888999',
      title: '採用ブランドムービー',
      source: '制作実績: Crevo',
    },
  ]);
  assert.equal(added, 1);
  const rows = sheetsData['シート1'].getData();
  assert.equal(rows.length, 2);
  const r = rows[1];
  assert.equal(r.length, 24);
  assert.equal(r[0], '777888999'); // A: 動画ID
  assert.equal(r[1], '未分析'); // B: ステータス
  assert.equal(r[2], '採用ブランドムービー'); // C: タイトル
  assert.equal(r[3], 'vimeo'); // D: プラットフォーム
  assert.equal(r[4], 'https://vimeo.com/777888999'); // E: 動画URL
  assert.equal(r[6], false); // G: 削除フラグ boolean false
  assert.equal(r[8], 'https://iketeru-eizou.vercel.app/?video=777888999'); // I: Vercel編集URL
  assert.equal(r[15], '制作実績: Crevo'); // P: 取得元
});

test('doGet healthcheck and doPost secret auth + dedup + oEmbed enrichment', () => {
  const { sandbox, sheetsData } = createMockGasEnv({
    scriptProperties: { GAS_WEBHOOK_SECRET: 'top-secret-xyz' },
    sheets: {
      'シート1': [
        new Array(24).fill(''),
        ['dupVid12345', '完了', 'Dup', 'youtube', 'https://www.youtube.com/watch?v=dupVid12345'],
      ],
    },
    fetchHandler: (url) => {
      if (url.includes('youtube.com/oembed')) {
        return {
          getResponseCode: () => 200,
          getContentText: () => JSON.stringify({ title: '株式会社サンプル 新卒採用2026' }),
        };
      }
      return { getResponseCode: () => 404, getContentText: () => '' };
    },
  });

  const getRes = JSON.parse(sandbox.doGet({}).getContent());
  assert.equal(getRes.ok, true);
  assert.equal(getRes.version, '2.0');

  const unauthRes = JSON.parse(
    sandbox.doPost({
      postData: { contents: JSON.stringify({ action: 'add_recruit_videos', videos: [] }) },
    }).getContent()
  );
  assert.equal(unauthRes.ok, false);
  assert.equal(unauthRes.error, 'Unauthorized');

  const okRes = JSON.parse(
    sandbox.doPost({
      headers: { 'x-webhook-secret': 'top-secret-xyz' },
      postData: {
        contents: JSON.stringify({
          action: 'add_recruit_videos',
          videos: [
            { url: 'https://www.youtube.com/watch?v=dupVid12345', title: 'Should Skip' },
            { url: 'https://www.youtube.com/watch?v=newVid67890', title: 'YouTube', source: 'Playwright' },
            { url: 'https://vimeo.com/222333444', title: '採用映像A', source: 'Playwright' },
          ],
        }),
      },
    }).getContent()
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.received, 3);
  assert.equal(okRes.added, 2);

  const rows = sheetsData['シート1'].getData();
  assert.equal(rows.length, 4);
  assert.equal(rows[2][0], 'newVid67890');
  assert.equal(rows[2][2], '株式会社サンプル 新卒採用2026'); // enriched from oEmbed
  assert.equal(rows[3][0], '222333444'); // numeric vimeo ID
  assert.equal(sheetsData['実行ログ'].getData().length, 2);
});

test('fetchWithRetry_ retries on 429 and 5xx', () => {
  let calls = 0;
  const { sandbox } = createMockGasEnv({
    fetchHandler: () => {
      calls++;
      if (calls === 1) return { getResponseCode: () => 429, getContentText: () => 'rate limit' };
      if (calls === 2) return { getResponseCode: () => 503, getContentText: () => 'unavailable' };
      return { getResponseCode: () => 200, getContentText: () => 'ok' };
    },
  });
  const res = sandbox.fetchWithRetry_('https://example.com', {});
  assert.equal(calls, 3);
  assert.equal(res.getResponseCode(), 200);
});

test('repairSheetRows fixes empty Col A/D/G/I, strips vimeo-, rescues Col J errors, preserves Col Q/R', () => {
  const row1 = new Array(24).fill('');
  row1[0] = ''; // empty A
  row1[1] = 'アクセス不可';
  row1[2] = 'Sample';
  row1[3] = ''; // empty D
  row1[4] = 'https://vimeo.com/444555666';
  row1[6] = ''; // empty G
  row1[7] = ''; // empty H
  row1[8] = 'https://iketeruvid-mzehlcez.manus.space/?video=444555666'; // stale manus
  row1[9] = 'YouTube側の権限/地域制限によりGeminiがアクセス不可(HTTP 403)'; // error string in J
  row1[16] = '2026-01-15'; // Q 投稿日
  row1[17] = 12345; // R 再生数

  const row2 = new Array(24).fill('');
  row2[0] = 'vimeo-999888777';
  row2[3] = 'vimeo';
  row2[4] = 'https://vimeo.com/999888777';
  row2[6] = true;
  row2[7] = '手動メモ維持';
  row2[8] = 'https://iketeru-eizou.vercel.app/?video=999888777';
  row2[9] = '2026/11/19 10:56:00';
  row2[16] = '2026-02-01';
  row2[17] = 999;

  const { sandbox, sheetsData } = createMockGasEnv({
    sheets: {
      'シート1': [new Array(24).fill('header'), row1, row2],
    },
  });

  const res = sandbox.repairSheetRows();
  assert.equal(res.ok, true);
  assert.equal(res.repaired, 2);
  assert.equal(res.rescuedColJ, 1);

  const data = sheetsData['シート1'].getData();
  assert.equal(data[1][0], '444555666');
  assert.equal(data[1][3], 'vimeo');
  assert.equal(data[1][6], false);
  assert.equal(data[1][7], 'YouTube側の権限/地域制限によりGeminiがアクセス不可(HTTP 403)');
  assert.equal(data[1][8], 'https://iketeru-eizou.vercel.app/?video=444555666');
  assert.equal(data[1][9], '');
  assert.equal(data[1][16], '2026-01-15'); // Q untouched
  assert.equal(data[1][17], 12345); // R untouched

  assert.equal(data[2][0], '999888777');
  assert.equal(data[2][6], true);
  assert.equal(data[2][7], '手動メモ維持');
  assert.equal(data[2][9], '2026/11/19 10:56:00');
});

test('scoreToRating100 exact 15-tier boundary values matching RATING_100PT_SPEC.md', () => {
  const { sandbox } = createMockGasEnv();
  const expected = [
    [100, 'S+'], [97, 'S+'],
    [96, 'S'],  [93, 'S'],
    [92, 'S-'], [90, 'S-'],
    [89, 'A+'], [86, 'A+'],
    [85, 'A'],  [82, 'A'],
    [81, 'A-'], [78, 'A-'],
    [77, 'B+'], [73, 'B+'],
    [72, 'B'],  [68, 'B'],
    [67, 'B-'], [63, 'B-'],
    [62, 'C+'], [57, 'C+'],
    [56, 'C'],  [51, 'C'],
    [50, 'C-'], [45, 'C-'],
    [44, 'D+'], [35, 'D+'],
    [34, 'D'],  [20, 'D'],
    [19, 'D-'], [0, 'D-'],
  ];
  for (const [score, grade] of expected) {
    assert.equal(sandbox.scoreToRating100(score), grade, `score=${score}`);
  }
  assert.equal(sandbox.scoreToRating100(''), '');
  assert.equal(sandbox.scoreToRating100(null), '');
});

test('auditDuplicateVideoIds and applyRatingFormulaToMissingRows', () => {
  const r1 = new Array(24).fill(''); r1[0] = 'abc12345678'; r1[4] = 'https://www.youtube.com/watch?v=abc12345678'; r1[18] = 84;
  const r2 = new Array(24).fill(''); r2[0] = ''; r2[4] = 'https://youtu.be/abc12345678'; r2[5] = 'A (84点)'; r2[18] = 84;
  const { sandbox, sheetsData } = createMockGasEnv({
    sheets: {
      'シート1': [new Array(24).fill('header'), r1, r2],
    },
  });

  const dup = sandbox.auditDuplicateVideoIds();
  assert.equal(dup.ok, true);
  assert.equal(dup.duplicateGroups.length, 1);
  assert.deepEqual([...dup.duplicateGroups[0].rows], [2, 3]);
  assert.equal(sheetsData['シート1'].getData().length, 3); // non-destructive

  const rated = sandbox.applyRatingFormulaToMissingRows();
  assert.equal(rated.updated, 1);
  assert.equal(sheetsData['シート1'].getData()[1][5], 'A (84点)');
});

test('実行ログ caps cleanly at 500 data rows and onOpen/triggers work', () => {
  const existingLog = [['実行日時', '処理名', '対象件数', '新規追加', '更新件数', 'エラー件数', '所要秒', '備考']];
  for (let i = 0; i < 502; i++) {
    existingLog.push(['2026/11/29 00:00:00', 'old', i, 0, 0, 0, 0, '']);
  }
  const { sandbox, sheetsData, menuItems, registeredTriggers } = createMockGasEnv({
    sheets: { '実行ログ': existingLog },
  });

  sandbox.writeExecutionLog_('capTest', 10, 1, 2, 0, 1.5, 'ok');
  const logRows = sheetsData['実行ログ'].getData();
  assert.equal(logRows.length, 501); // 1 header + 500 data rows
  assert.equal(logRows[logRows.length - 1][1], 'capTest');

  sandbox.onOpen();
  assert.ok(menuItems.some((m) => m.fn === 'repairSheetRows'));
  assert.ok(menuItems.some((m) => m.fn === 'runDailyCorporateRecruitCollector'));

  sandbox.installIkedouTriggers();
  assert.equal(registeredTriggers.length, 2);
  const removed = sandbox.removeIkedouTriggers();
  assert.equal(removed, 2);
  assert.equal(registeredTriggers.length, 0);
});

let passed = 0;
let failed = 0;
for (const t of tests) {
  try {
    t.fn();
    passed++;
    console.log(`PASS: ${t.name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL: ${t.name}`);
    console.error(err);
  }
}

console.log(`\nSummary: ${passed} passed, ${failed} failed (total ${tests.length})`);
if (failed > 0) process.exit(1);
