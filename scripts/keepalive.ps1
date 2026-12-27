# ZEROXAI / PM Tools Hub — 24/7 KeepAlive Health Checker
# Runs every 5 minutes via Windows Task Scheduler ("PM Tools Hub KeepAlive").
# If localhost:5000 or https://sonxit.io.vn is unreachable, revives "PM Tools Hub Watchdog".

$ErrorActionPreference = "SilentlyContinue"
$logFile = "D:\tools PM\tools PM\logs\keepalive.log"

function Check-Url($url, $timeoutSec = 6) {
    try {
        $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec $timeoutSec
        return ($r.StatusCode -eq 200)
    } catch {
        return $false
    }
}

$localOk = Check-Url "http://127.0.0.1:5000/api/ping" 5
$liveOk  = Check-Url "https://sonxit.io.vn/api/ping" 8

if ($localOk -and $liveOk) {
    exit 0
}

# Retry once after 5s to avoid false positive during brief model load or network blip
Start-Sleep -Seconds 5
$localOk = Check-Url "http://127.0.0.1:5000/api/ping" 5
$liveOk  = Check-Url "https://sonxit.io.vn/api/ping" 8

if (-not ($localOk -and $liveOk)) {
    $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Add-Content -Path $logFile -Value "[$ts] Health check failed (local=$localOk, live=$liveOk) -> reviving PM Tools Hub Watchdog"
    schtasks /Run /TN "PM Tools Hub Watchdog" | Out-Null
}
