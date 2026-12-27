# Cài PaddleOCR cho Screen Translator vào venv riêng (không đụng thư viện của ZEROXAI).
# Sau khi cài, engine tự dùng PaddleOCR (Trung/Nhật/Hàn/Latin) + EasyOCR (tiếng Việt); không có venv thì chỉ dùng EasyOCR.
param(
    [string]$Python = "py -3.12",
    [string]$Venv = (Join-Path $env:LOCALAPPDATA "ZEROXAI\st-ocr\venv")
)
$ErrorActionPreference = "Stop"
if (-not (Test-Path (Join-Path $Venv "Scripts\python.exe"))) {
    Write-Host "Tạo venv $Venv"
    New-Item -ItemType Directory -Force (Split-Path $Venv) | Out-Null
    Invoke-Expression "$Python -m venv `"$Venv`""
}
$Py = Join-Path $Venv "Scripts\python.exe"
& $Py -m pip install --upgrade pip
& $Py -m pip install "paddlepaddle==3.3.1" "paddleocr==3.8.0" opencv-python-headless
if ($LASTEXITCODE -ne 0) { throw "pip install thất bại" }
# Tải sẵn 4 model mobile (~60 MB) và kiểm tra tiến trình OCR trả lời được
$Worker = Join-Path $PSScriptRoot "..\modules\screen_translator\ocr_worker.py"
$env:PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK = "True"
$out = '{"id":1,"png_b64":"iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4//8/AwMDAwMDAwAkBgMBtqvKZgAAAABJRU5ErkJggg=="}' | & $Py -I $Worker 2>$null
if ($out -notmatch '"ready": true') { throw "ocr_worker không khởi động được" }
Write-Host "PaddleOCR sẵn sàng: $Py"
