<#
.SYNOPSIS
  非YouTube動画（公開Vimeo等）の自動ダウンロードランナー（D-014/D-016準拠）
  - 最初に sync-auto-download-queue.mjs で TiDB と G:\マイドライブ\iketeru_videos を突合
  - YouTube URL は安全ガードで完全ブロック（YouTube は CHIBA-PC 専任スクリプトのみ）
  - ログイン必須・パスワード保護動画はスキップしてログ記録（Cookie不要・回避なし）
#>
param(
    [string]$CacheDir = "G:\マイドライブ\iketeru_videos",
    [string]$QueueDir = "G:\マイドライブ\iketeru_multi_pc_progress\auto_download_queue",
    [int]$Limit = 30,
    [int]$DelayMinSec = 5,
    [int]$DelayMaxSec = 10,
    [switch]$SkipSync,
    [switch]$DryRun
)

$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$RepoRoot = "E:\iketeru-eizou"
$SyncScript = Join-Path $RepoRoot "scripts\sync-auto-download-queue.mjs"
$QueuePath = Join-Path $QueueDir "queue_non_youtube.json"
$ReportPath = Join-Path $QueueDir "last_run_non_youtube.json"
$TempDir = Join-Path $env:TEMP "iketeru_auto_dl_non_yt"

function Find-Exe([string]$Name, [string[]]$Extras) {
    $cmd = Get-Command $Name -ErrorAction SilentlyContinue
    if ($cmd -and $cmd.Source -and (Test-Path $cmd.Source)) { return $cmd.Source }
    foreach ($p in $Extras) {
        if ($p -and (Test-Path $p)) { return $p }
    }
    return $null
}

$YtDlpExe = Find-Exe "yt-dlp" @(
    "I:\antigravity\download_162_batch\yt-dlp.exe",
    "$env:LOCALAPPDATA\Microsoft\WinGet\Links\yt-dlp.exe",
    "$env:LOCALAPPDATA\Packages\PythonSoftwareFoundation.Python.3.13_qbz5n2kfra8p0\LocalCache\local-packages\Python313\Scripts\yt-dlp.exe"
)
$FfmpegExe = Find-Exe "ffmpeg" @(
    "I:\antigravity\download_162_batch\ffmpeg.exe",
    "$env:LOCALAPPDATA\Microsoft\WinGet\Links\ffmpeg.exe"
)

if (-not $SkipSync) {
    Write-Host "[1/2] TiDB x $CacheDir の自動DLキューを同期中..." -ForegroundColor Cyan
    $syncArgs = @($SyncScript, "--cache-dir", $CacheDir, "--out-dir", $QueueDir)
    if ($DryRun) { $syncArgs += "--dry-run" }
    & node @syncArgs
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] キュー同期に失敗しました (exit=$LASTEXITCODE)" -ForegroundColor Red
        exit 1
    }
}

if ($DryRun) {
    Write-Host "[DRY-RUN] ダウンロードは実行せず終了します。" -ForegroundColor Yellow
    exit 0
}

if (-not (Test-Path $QueuePath)) {
    Write-Host "[INFO] キューファイルが見つかりません: $QueuePath"
    exit 0
}

if (-not $YtDlpExe) {
    Write-Host "[ERROR] yt-dlp が見つかりません。" -ForegroundColor Red
    exit 1
}

$queueObj = Get-Content -Path $QueuePath -Raw -Encoding UTF8 | ConvertFrom-Json
$items = @($queueObj.items)
Write-Host "[2/2] 非YouTube自動DL対象: $($items.Count) 本 (今回上限: $Limit 本)" -ForegroundColor Cyan

New-Item -ItemType Directory -Path $CacheDir -Force | Out-Null
New-Item -ItemType Directory -Path $TempDir -Force | Out-Null

$downloaded = 0
$skipped = 0
$failed = 0
$details = @()

foreach ($it in $items) {
    if ($downloaded -ge $Limit) { break }
    $id = [string]$it.id
    $url = [string]$it.url
    $platform = ([string]$it.platform).ToLower()

    # D-014/D-016/D-027 ハードガード：YouTube は絶対に通さない
    if ($platform -eq "youtube" -or $url -match "youtube\.com|youtube-nocookie\.com|youtu\.be") {
        Write-Host "[SKIP-GUARD] YouTube URL はこのスクリプトでは対象外: $id" -ForegroundColor Yellow
        $skipped++
        continue
    }

    $dest = Join-Path $CacheDir ("$id.mp4")
    if ((Test-Path $dest) -and ((Get-Item $dest).Length -ge 10240)) {
        $skipped++
        continue
    }

    Write-Host "DL [$($downloaded + 1)/$Limit] $platform : $id ($($it.title))"
    $tmpOut = Join-Path $TempDir ("$id.%(ext)s")
    Get-ChildItem -Path $TempDir -Filter ("$id.*") -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue

    $ytArgs = @(
        "--no-playlist",
        "--no-warnings",
        "--retries", "2",
        "-f", "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/b[height<=1080]/best",
        "--merge-output-format", "mp4",
        "-o", $tmpOut,
        $url
    )
    if ($FfmpegExe) {
        $ytArgs = @("--ffmpeg-location", (Split-Path -Parent $FfmpegExe)) + $ytArgs
    }

    $outText = (& $YtDlpExe @ytArgs 2>&1 | Out-String)
    $code = $LASTEXITCODE
    $tmpMp4 = Join-Path $TempDir ("$id.mp4")

    if ($code -eq 0 -and (Test-Path $tmpMp4) -and ((Get-Item $tmpMp4).Length -ge 10240)) {
        Move-Item -Path $tmpMp4 -Destination $dest -Force
        $sizeMB = [math]::Round(((Get-Item $dest).Length / 1MB), 2)
        Write-Host "  -> OK ($sizeMB MB): $dest" -ForegroundColor Green
        $downloaded++
        $details += [pscustomobject]@{ id = $id; platform = $platform; status = "downloaded"; size_mb = $sizeMB }
    } else {
        $errLine = ($outText -split "`r?`n" | Where-Object { $_ -match "ERROR:" } | Select-Object -First 1)
        if (-not $errLine) { $errLine = "exit=$code" }
        Write-Host "  -> SKIP/FAIL: $errLine" -ForegroundColor Yellow
        $failed++
        $details += [pscustomobject]@{ id = $id; platform = $platform; status = "failed"; error = $errLine.Trim() }
    }

    $sleepSec = Get-Random -Minimum $DelayMinSec -Maximum ($DelayMaxSec + 1)
    Start-Sleep -Seconds $sleepSec
}

$report = [pscustomobject]@{
    finished_at = (Get-Date).ToString("o")
    pc_name = $env:COMPUTERNAME
    cache_dir = $CacheDir
    downloaded = $downloaded
    skipped = $skipped
    failed = $failed
    details = $details
}
$report | ConvertTo-Json -Depth 4 | Set-Content -Path $ReportPath -Encoding UTF8
Write-Host "完了: downloaded=$downloaded / skipped=$skipped / failed=$failed (レポート: $ReportPath)" -ForegroundColor Cyan
