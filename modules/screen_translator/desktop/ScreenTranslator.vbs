' Chạy ZEROXAI Screen Translator (không hiện cửa sổ dòng lệnh) bằng Python của ZEROXAI.
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
root = fso.GetParentFolderName(fso.GetParentFolderName(fso.GetParentFolderName(here)))
py = root & "\.venv\Scripts\pythonw.exe"
If Not fso.FileExists(py) Then
  MsgBox "Không tìm thấy Python của ZEROXAI: " & py, 16, "Screen Translator"
  WScript.Quit 1
End If
CreateObject("WScript.Shell").Run """" & py & """ """ & here & "\zx_screen_translator.py""", 0, False
