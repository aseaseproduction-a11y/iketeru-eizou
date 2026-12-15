# イケ動自動分析 GAS デプロイ・自動ダウンロード連携ガイド（v2.0 / 2026-12-06）

## 1. 全体アーキテクチャ（G ドライブ正本・ローカル v3.2 分析前提）

1. **GAS（収集・DB登録・シート修復専用）**：旧 Gemini API 自動課金分析（`processBatchQueue` / `safetyBatchWatcherJob`）はオフのまま、収集系 5 トリガーだけを安全に稼働させます。
   - 毎日 03:00：`dailyDbSyncJob`（DB → シート差分同期）
   - 毎日 03:50：`runDailyCorporateRecruitCollector`（採用・企業サイト巡回＋DB自動登録）
   - 毎日 04:45：`repairSheetRows`（行フォーマット自動修復）
   - 毎日 06:00：`dailyCollectionOnlyJob`（32ソース：世界最高峰 RSS 4系統〔Motionographer / Stash Media / Directors Notes / Vimeo Staff Picks〕＋ 28 サイト巡回 ＋ 品質フィルタ強化トレンド収集）
   - 毎週月曜 06:30：`weeklyCreatorCollectionJob`（推し監督 7 名＋既存注目作家 3 名＝計 10 組ウォッチ）
2. **GitHub Actions（毎日 04:00 JST / `cron: '0 19 * * *'`）**：`.github/workflows/daily-recruit-crawler.yml` → GAS `doPost` Webhook（DB 自動登録込み）。
3. **自動ダウンロード連携（`G:\マイドライブ\iketeru_videos` 保存）**：
   - キュー同期：`node E:\iketeru-eizou\scripts\sync-auto-download-queue.mjs`
     - TiDB の未分析動画と `G:\マイドライブ\iketeru_videos\` を突合し、未保存分だけを `G:\マイドライブ\iketeru_multi_pc_progress\auto_download_queue\` へプラットフォーム別に自動出力。
   - **非 YouTube（公開 Vimeo 等）**：`E:\iketeru-eizou\scripts\auto-download-non-youtube.ps1`（`chibatmute` で毎朝 07:00 実行可・YouTube URL はハードガードで完全遮断）。
   - **YouTube（D-027 準拠・CHIBA-PC 専任）**：`E:\iketeru-eizou\scripts\chibapc_auto_download_youtube.ps1`（`CHIBA-PC` で毎朝 07:30 実行・専用 Cookie・日次上限・`bot_check`/429 即停止サーキットブレーカー付き）。

---

## 2. GAS エディタへの反映手順（A案：貼り付け＆トリガー再登録）

対象プロジェクト：`https://script.google.com/u/0/home/projects/1-W6JmhgUeC0R9ZnHpJaYdJHX49LG6huXvlwV1JVVUfDlJffe7HsXtnJV/edit`

1. 以下の 5 ファイルを、ローカル正本（`E:\iketeru-eizou\scripts\gas\`）の内容で GAS エディタ上の同名ファイルへ上書き貼り付けして保存（`Ctrl+S`）：
   - `TriggerSetup.gs`
   - `SiteCrawler.gs`
   - `TrendingCollector.gs`
   - `CreatorCollector.gs`
   - `corporate_recruit_collector.gs`
2. **スクリプトプロパティの確認**（左メニュー「プロジェクトの設定」→「スクリプト プロパティ」）：
   - `YOUTUBE_DATA_API_KEY` を登録（これまでコード内に直書きされていた YouTube Data API v3 キーをプロパティへ移行）。
   - **`IKETERU_ADMIN_API_KEY` を登録**（Vercel / TiDB の `ADMIN_API_KEY` と同じ値。`videos.create` は認証必須のため、これを入れることで収集と同時に TiDB へ即時登録されます。未設定でもシートへは `DB未同期` 備考付きで追記を継続します）。
   - 採用系の `CSE HTTP 403` を直す場合：GCP コンソールで `GOOGLE_CSE_API_KEY` に紐づくプロジェクトの **Custom Search JSON API 有効化・API キー制限** を確認（未修正でも 1 回で安全スキップし他の収集は止まりません）。
3. **トリガーの一括登録**：
   - `TriggerSetup.gs` を開き、上部プルダウンから **`setupCollectionOnlyTriggers`** を選択して「実行」を 1 回クリック。
   - 左メニュー「トリガー」に **5 件**（`dailyDbSyncJob` / `runDailyCorporateRecruitCollector` / `repairSheetRows` / `dailyCollectionOnlyJob` / `weeklyCreatorCollectionJob`）が登録され、旧 Gemini 分析トリガーが 0 件になっていれば完了です。
4. **Web アプリ再デプロイ（Playwright Webhook へ DB 自動登録を反映）**：
   - 右上「デプロイ」→「デプロイを管理」→ 鉛筆アイコン → バージョン「新バージョン」→「デプロイ」。

---

## 3. Windows タスクスケジューラ登録コマンド（自動ダウンロード）

### chibatmute（毎朝 07:00：キュー同期 ＋ 非 YouTube 自動DL）
```powershell
schtasks /Create /TN "IketeruAutoDownloadNonYT" /SC DAILY /ST 07:00 /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File E:\iketeru-eizou\scripts\auto-download-non-youtube.ps1" /F
```

### CHIBA-PC（毎朝 07:30：YouTube 自動DL・D-027 専任）
```powershell
# ※CHIBA-PC 側で git pull 後に実行してください
schtasks /Create /TN "IketeruAutoDownloadYouTube" /SC DAILY /ST 07:30 /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File E:\iketeru-eizou\scripts\chibapc_auto_download_youtube.ps1 -DailyLimit 50" /F
```
