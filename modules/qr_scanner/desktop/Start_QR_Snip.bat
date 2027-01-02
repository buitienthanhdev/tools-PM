@echo off
chcp 65001 >nul
set "HERE=%~dp0"
set "PY=%HERE%..\..\..\.venv\Scripts\pythonw.exe"
if not exist "%PY%" (
  where pythonw >nul 2>nul && set "PY=pythonw" || set "PY=python"
)
start "" "%PY%" "%HERE%zx_qr_snip.py" %*
