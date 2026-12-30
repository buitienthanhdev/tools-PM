# Cài TinyASR (https://github.com/dkaraush/tinyasr, Apache 2.0): build DLL từ mã nguồn ghim phiên bản, tải model và kiểm mã băm.
# Cần git và Rust (cargo). Không cài thì web chỉ có Whisper.
param([string]$Dest = (Join-Path $env:LOCALAPPDATA "ZEROXAI\tinyasr"))
$ErrorActionPreference = "Stop"
$Commit = "c2e03f26442ab2e4b9e14c3919a85eede2f86d84"
$Files = [ordered]@{
    "vi.tzf"          = "3181dd5e2382c447fb09e204b90dd43f5cf93d44dab32ee20bb2b162cee139bb"
    "en-ru-uk.tzf"    = "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53"
    "zh.tzf"          = "5c381dab6ed388ac485c957835e3fe0d67edaebf00c98163b0666dabab478eea"
    "ja.tzf"          = "a45ae9ceefd835f445129186d305162ee40a2c7603b2c8bd762e4a51cbb303d7"
    "ko.tzf"          = "90628502ceb88b0d06f7d47a0d01f2a2c5be7ff5df940050c8a58837396a24f0"
    "silero_vad.onnx" = "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13"
    "tinylid.bin"     = "3c5a84e8ef21c8245f07a9fe1f3ea2c0bf1366b2a2db7ecc26668d491ecf8e79"
    "tinypar.tpar"    = "e8b35212b43fd673de7fd86ced813fe44a2b126132a52b1c394d227e04917f4c"
}
New-Item -ItemType Directory -Force $Dest | Out-Null
$Tmp = Join-Path ([IO.Path]::GetTempPath()) "tinyasr-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory $Tmp | Out-Null
try {
    foreach ($name in $Files.Keys) {
        $out = Join-Path $Dest $name
        if (Test-Path $out) { continue }
        $gz = Join-Path $Tmp "$name.gz"
        Invoke-WebRequest "https://raw.githubusercontent.com/dkaraush/tinyasr/$Commit/models/$name.gz" -OutFile $gz -UseBasicParsing
        if ((Get-FileHash $gz).Hash -ne $Files[$name]) { throw "Sai mã băm: $name" }
        $in = New-Object IO.Compression.GZipStream([IO.File]::OpenRead($gz), [IO.Compression.CompressionMode]::Decompress)
        $o = [IO.File]::Create("$out.tmp")
        try { $in.CopyTo($o) } finally { $o.Dispose(); $in.Dispose() }
        Move-Item -Force "$out.tmp" $out
    }
    $Dll = Join-Path $Dest "tinyasr.dll"
    if (-not (Test-Path $Dll)) {
        $Src = Join-Path $Tmp "src"
        git init -q $Src
        git -C $Src sparse-checkout set --no-cone "/Cargo.toml" "/LICENSE" "/README.md" "/src" "/include"
        git -C $Src fetch -q --depth 1 --filter=blob:none https://github.com/dkaraush/tinyasr $Commit
        git -C $Src checkout -q FETCH_HEAD
        if ($LASTEXITCODE -ne 0) { throw "Không tải được mã nguồn TinyASR" }
        Push-Location $Src
        try { cargo rustc --release --features c-api --crate-type cdylib } finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw "Build TinyASR thất bại" }
        Copy-Item (Join-Path $Src "target\release\tinyasr.dll") $Dll
        Copy-Item (Join-Path $Src "LICENSE") $Dest
    }
} finally { Remove-Item -Recurse -Force $Tmp }
Write-Host "TinyASR sẵn sàng: $Dest"
