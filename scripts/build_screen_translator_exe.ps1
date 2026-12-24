# Đóng gói ứng dụng Windows Screen Translator thành 1 file .exe (không cần cài Python).
# Kết quả: <Repo>\data\screen_translator\ZEROXAI-ScreenTranslator.exe, phục vụ tại /api/screen-translator/download/exe
param([string]$Repo = (Split-Path $PSScriptRoot -Parent))
$ErrorActionPreference = "Stop"
$work = Join-Path $env:LOCALAPPDATA "ZEROXAI\st-build"
$venv = Join-Path $work "venv"
if (-not (Test-Path "$venv\Scripts\python.exe")) {
    py -3 -m venv $venv
    & "$venv\Scripts\python.exe" -m pip install -q pyinstaller requests pillow
}
$src = Join-Path $Repo "modules\screen_translator\desktop\zx_screen_translator.py"
$out = Join-Path $Repo "data\screen_translator"
New-Item -ItemType Directory -Force $out | Out-Null
& "$venv\Scripts\pyinstaller.exe" --noconfirm --onefile --windowed --name ZEROXAI-ScreenTranslator `
    --distpath $out --workpath (Join-Path $work "build") --specpath $work $src
if ($LASTEXITCODE -ne 0) { throw "PyInstaller lỗi ($LASTEXITCODE)" }
Get-Item (Join-Path $out "ZEROXAI-ScreenTranslator.exe") | Select-Object FullName, Length
