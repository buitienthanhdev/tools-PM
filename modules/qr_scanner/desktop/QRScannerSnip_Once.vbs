' Chụp & quét QR 1 lần ngay lập tức như Snipping Tool rồi tự thoát.
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
root = fso.GetParentFolderName(fso.GetParentFolderName(fso.GetParentFolderName(here)))
py = root & "\.venv\Scripts\pythonw.exe"
If Not fso.FileExists(py) Then
  py = "pythonw.exe"
End If
CreateObject("WScript.Shell").Run """" & py & """ """ & here & "\zx_qr_snip.py"" --once", 0, False
