# Đóng gói ứng dụng Windows Screen Translator thành 1 file .exe.
# Mặc định: bản C# (WinForms, .NET 10) tự chứa runtime — người dùng không cần cài .NET hay Python.
# -Python: đóng gói bản Python/tkinter cũ bằng PyInstaller (giữ để đối chiếu).
# Kết quả: <Repo>\data\screen_translator\ZEROXAI-ScreenTranslator.exe, phục vụ tại /api/screen-translator/download/exe
param([string]$Repo = (Split-Path $PSScriptRoot -Parent), [switch]$Python)
$ErrorActionPreference = "Stop"
$out = Join-Path $Repo "data\screen_translator"
New-Item -ItemType Directory -Force $out | Out-Null

if (-not $Python) {
    # SDK .NET: dùng bản trên PATH nếu có SDK, không thì bản cài riêng cho người dùng (dotnet-install.ps1 -NoPath)
    $dotnet = Join-Path $env:LOCALAPPDATA "ZEROXAI\dotnet\dotnet.exe"
    $onPath = Get-Command dotnet -ErrorAction SilentlyContinue
    if ($onPath -and (& $onPath.Source --list-sdks 2>$null | Select-String '^10\.')) { $dotnet = $onPath.Source }
    if (-not (Test-Path $dotnet)) { throw "Chưa có .NET 10 SDK. Cài: dotnet-install.ps1 -Channel 10.0 -InstallDir `"$env:LOCALAPPDATA\ZEROXAI\dotnet`" -NoPath" }
    $proj = Join-Path $Repo "modules\screen_translator\desktop-cs\ScreenTranslator.csproj"
    & $dotnet publish $proj -c Release -nologo --self-contained true `
        -p:EnableCompressionInSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o $out
    if ($LASTEXITCODE -ne 0) { throw "dotnet publish lỗi ($LASTEXITCODE)" }
    Get-Item (Join-Path $out "ZEROXAI-ScreenTranslator.exe") | Select-Object FullName, Length
    return
}

$work = Join-Path $env:LOCALAPPDATA "ZEROXAI\st-build"
$venv = Join-Path $work "venv"
if (-not (Test-Path "$venv\Scripts\python.exe")) {
    py -3 -m venv $venv
    & "$venv\Scripts\python.exe" -m pip install -q pyinstaller requests pillow
}
$src = Join-Path $Repo "modules\screen_translator\desktop\zx_screen_translator.py"
& "$venv\Scripts\pyinstaller.exe" --noconfirm --onefile --windowed --name ZEROXAI-ScreenTranslator `
    --distpath $out --workpath (Join-Path $work "build") --specpath $work $src
if ($LASTEXITCODE -ne 0) { throw "PyInstaller lỗi ($LASTEXITCODE)" }
Get-Item (Join-Path $out "ZEROXAI-ScreenTranslator.exe") | Select-Object FullName, Length
