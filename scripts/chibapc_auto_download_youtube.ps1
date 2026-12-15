<#
.SYNOPSIS
  CHIBA-PC 専任 YouTube 自動ダウンロード連携ランナー（D-027 完全準拠）
  - PC名ガード：CHIBA-PC 以外では誤実行を防止して即終了
  - Google ドライブ共有キュー（queue_youtube_chibapc.json）を読み込み、
    G:\マイドライブ\iketeru_videos\<id>.mp4 へ日次上限付きで保存
  - bot_check / Sign in to confirm / HTTP 429 を 1 回でも検知したら即停止（サーキットブレーカー）
#>
param(
    [string]$CacheDir = "G:\マイドライブ\iketeru_videos",
    [string]$QueueDir = "G:\マイドライブ\iketeru_multi_pc_progress\auto_download_queue",
    [string]$CookiesPath = "E:\iketeru_downloader\cookies.txt",
    [int]$DailyLimit = 50,
    [int]$DelayMinSec = 12,
    [int]$DelayMaxSec = 25,
    [switch]$DryRun
)

$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

# D-027 ハードガード：CHIBA-PC 以外での YouTube 自動DL実行を禁止
if ($env:COMPUTERNAME -ne "CHIBA-PC") {
    Write-Host "[BLOCKED: D-027] このスクリプトは CHIBA-PC 専任です（現在のPC: $env:COMPUTERNAME）。chibatmute/CHIBA-PC2 からの YouTube 直接DLは禁止されています。" -ForegroundColor Red
    exit 2
}

if ($DailyLimit -gt 150) {
    Write-Host "[WARN] D-027 安全上限により DailyLimit を 150 本へ丸めます。" -ForegroundColor Yellow
    $DailyLimit = 150
}

$QueuePath = Join-Path $QueueDir "queue_youtube_chibapc.json"
$ReportPath = Join-Path $QueueDir "last_run_CHIBA-PC.json"
$TempDir = Join-Path $env:TEMP "iketeru_chibapc_yt_dl"

if (-not (Test-Path $QueuePath)) {
    Write-Host "[INFO] YouTubeキューがまだありません: $QueuePath"
    exit 0
}

$queueObj = Get-Content -Path $QueuePath -Raw -Encoding UTF8 | ConvertFrom-Json
$items = @($queueObj.items)
Write-Host "CHIBA-PC YouTube自動DL: キュー総数=$($items.Count) 本 / 本日上限=$DailyLimit 本 / 保存先=$CacheDir" -ForegroundColor Cyan

if ($DryRun) {
    $preview = $items | Select-Object -First ([Math]::Min(10, $DailyLimit))
    Write-Host "[DRY-RUN] 先頭 $($preview.Count) 件の予定:" -ForegroundColor Yellow
    foreach ($p in $preview) {
        Write-Host "  - $($p.id) | $($p.addedDate) | $($p.title)"
    }
    exit 0
}

$YtDlpExe = (Get-Command "yt-dlp" -ErrorAction SilentlyContinue).Source
if (-not $YtDlpExe -and (Test-Path "E:\iketeru_downloader\yt-dlp.exe")) {
    $YtDlpExe = "E:\iketeru_downloader\yt-dlp.exe"
}
if (-not $YtDlpExe) {
    Write-Host "[ERROR] yt-dlp が見つかりません。" -ForegroundColor Red
    exit 1
}

New-Item -ItemType Directory -Path $CacheDir -Force | Out-Null
New-Item -ItemType Directory -Path $TempDir -Force | Out-Null

$downloaded = 0
$skipped = 0
$failed = 0
$stoppedReason = ""
$details = @()

foreach ($it in $items) {
    if ($downloaded -ge $DailyLimit) { break }
    $id = [string]$it.id
    $url = "https://www.youtube.com/watch?v=$id"
    $dest = Join-Path $CacheDir ("$id.mp4")

    if ((Test-Path $dest) -and ((Get-Item $dest).Length -ge 10240)) {
        $skipped++
        continue
    }

    Write-Host "YT-DL [$($downloaded + 1)/$DailyLimit] $id ($($it.title))"
    $tmpOut = Join-Path $TempDir ("$id.%(ext)s")
    Get-ChildItem -Path $TempDir -Filter ("$id.*") -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue

    $ytArgs = @(
        "--no-playlist",
        "--no-warnings",
        "--retries", "1",
        "-f", "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/best[height<=1080]",
        "--merge-output-format", "mp4",
        "-o", $tmpOut
    )
    if ($CookiesPath -and (Test-Path $CookiesPath)) {
        $ytArgs += @("--cookies", $CookiesPath)
    }
    $ytArgs += $url

    $outText = (& $YtDlpExe @ytArgs 2>&1 | Out-String)
    $code = $LASTEXITCODE
    $tmpMp4 = Join-Path $TempDir ("$id.mp4")

    # D-027 サーキットブレーカー：bot_check / 429 / ログイン要求を検知したら即座に全体停止
    if ($outText -match "Sign in to confirm|not a bot|HTTP Error 429|Too Many Requests") {
        $stoppedReason = "CIRCUIT_BREAKER_BOT_CHECK_OR_429"
        Write-Host "[STOP] bot_check / 429 を検知したため安全停止します: $id" -ForegroundColor Red
        $failed++
        $details += [pscustomobject]@{ id = $id; status = "stopped_bot_check" }
        break
    }

    if ($code -eq 0 -and (Test-Path $tmpMp4) -and ((Get-Item $tmpMp4).Length -ge 10240)) {
        Move-Item -Path $tmpMp4 -Destination $dest -Force
        $sizeMB = [math]::Round(((Get-Item $dest).Length / 1MB), 2)
        Write-Host "  -> OK ($sizeMB MB)" -ForegroundColor Green
        $downloaded++
        $details += [pscustomobject]@{ id = $id; status = "downloaded"; size_mb = $sizeMB }
    } else {
        $errLine = ($outText -split "`r?`n" | Where-Object { $_ -match "ERROR:" } | Select-Object -First 1)
        if (-not $errLine) { $errLine = "exit=$code" }
        Write-Host "  -> FAIL: $errLine" -ForegroundColor Yellow
        $failed++
        $details += [pscustomobject]@{ id = $id; status = "failed"; error = $errLine.Trim() }
    }

    $sleepSec = Get-Random -Minimum $DelayMinSec -Maximum ($DelayMaxSec + 1)
    Start-Sleep -Seconds $sleepSec
}

$report = [pscustomobject]@{
    finished_at = (Get-Date).ToString("o")
    pc_name = $env:COMPUTERNAME
    cache_dir = $CacheDir
    daily_limit = $DailyLimit
    downloaded = $downloaded
    skipped = $skipped
    failed = $failed
    stopped_reason = $stoppedReason
    details = $details
}
$report | ConvertTo-Json -Depth 4 | Set-Content -Path $ReportPath -Encoding UTF8
Write-Host "CHIBA-PC 完了: downloaded=$downloaded / skipped=$skipped / failed=$failed / stop=$stoppedReason" -ForegroundColor Cyan
if ($stoppedReason) { exit 3 }
