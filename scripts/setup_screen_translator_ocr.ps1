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
# Bản ONNX chính thức của 3 model nhận dạng (~38 MB, Apache 2.0), ghim phiên bản và kiểm mã băm: đọc nhanh hơn ~20 lần
$Onnx = Join-Path (Split-Path $Venv) "onnx"
$Models = @(
    @("PP-OCRv5_mobile_rec", "ed152b8b495f84de93cda5709d768548a9127622", "da72dc72ca4dc220df0dfde68c1dedc31c58d3e76a25871122e5056227d50092", "5dfeb2777f6d0db8177d8128a8acfcf6e6276dc4ac73ea3bf0dc06d6a5e85d8e"),
    @("latin_PP-OCRv5_mobile_rec", "89d3a50e2c27e2e7cceeab0e944c25c807d5db4f", "7888113072263cb471b93f66dd5e2ad70548dc526fa1ace760d0d973dd121498", "0bbe984570f597af3638e50bdf2e8276f3ab26a61966096538b3b0d1849f5c84"),
    @("korean_PP-OCRv5_mobile_rec", "5c6f574b8e2230adf4287b33e736d71b9fabd28e", "92f0b7785e64fc9090106a241cf4c1eb97472824558272751b88a2a4476d3a08", "f757fa1c40e99edcf27e9cce879b93eb2a51fa46f5ef39095689b8c37dd75998")
)
foreach ($m in $Models) {
    $dir = Join-Path $Onnx $m[0]
    New-Item -ItemType Directory -Force $dir | Out-Null
    foreach ($f in @(@("inference.onnx", $m[2]), @("inference.yml", $m[3]))) {
        $file = Join-Path $dir $f[0]
        if ((Test-Path $file) -and (Get-FileHash $file).Hash -eq $f[1]) { continue }
        Invoke-WebRequest "https://huggingface.co/PaddlePaddle/$($m[0])_onnx/resolve/$($m[1])/$($f[0])" -OutFile "$file.tmp"
        if ((Get-FileHash "$file.tmp").Hash -ne $f[1]) { Remove-Item "$file.tmp"; throw "Sai mã băm: $($m[0])/$($f[0])" }
        Move-Item -Force "$file.tmp" $file
    }
}
Write-Host "PaddleOCR sẵn sàng: $Py"
