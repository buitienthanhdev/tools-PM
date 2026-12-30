"""TinyASR (github.com/dkaraush/tinyasr, Apache 2.0): bóc băng bằng CPU, lựa chọn thứ hai bên cạnh Whisper.

Mỗi model chỉ nghe một nhóm ngôn ngữ, không dịch được. Thư viện là DLL gọi qua ctypes và chạy trong tiến trình con
(core/gpu_worker_main.py, dịch vụ `tinyasr`) nên lỗi của nó không làm sập web. Cài: scripts/setup_tinyasr.ps1."""

import ctypes as C
import json
import os
import subprocess
from pathlib import Path

LANGS = {"vi": "vi", "en": "en-ru-uk", "zh": "zh", "ja": "ja", "ko": "ko"}  # ngôn ngữ → file model
THREADS = 4
_CHUNK = 16000 * 4 * 30  # 30 giây float32
_MAX_SEGMENT = 12.0      # giây: câu dài hơn thì cắt để làm phụ đề
_END = tuple(".?!。？！…")

_lib = None
_models = {}
_lid = None


def _dir():
    return Path(os.environ.get("LOCALAPPDATA", "")) / "ZEROXAI" / "tinyasr"


def available():
    d = _dir()
    names = ["tinyasr.dll", "silero_vad.onnx", "tinylid.bin", "tinypar.tpar", *(f"{m}.tzf" for m in LANGS.values())]
    return all((d / n).is_file() for n in names)


def _load_lib():
    global _lib
    if _lib is None:
        lib = C.CDLL(str(_dir() / "tinyasr.dll"))
        p, s, z = C.c_void_p, C.c_char_p, C.c_size_t
        for name, res, args in (
            ("tinyasr_load_file", p, [s, s, s, z]),
            ("tinyasr_set_para_file", C.c_int, [p, s, s, z]),
            ("tinyasr_set_threads", None, [p, C.c_uint32]),
            ("tinyasr_file_new", p, [p, s, C.c_uint32, s, z]),
            ("tinyasr_file_push", None, [p, s, z]),
            ("tinyasr_file_finish", None, [p]),
            ("tinyasr_file_next", s, [p]),
            ("tinyasr_file_free", None, [p]),
            ("tinylid_load", p, [s, z]),
            ("tinylid_set_vad", C.c_int32, [p, s, z]),
            ("tinylid_detect", C.c_int32, [p, s, z, s, s, z, C.POINTER(C.c_float)]),
        ):
            f = getattr(lib, name)
            f.restype, f.argtypes = res, args
        _lib = lib
    return _lib


def _model(lang):
    lib, d, name = _load_lib(), _dir(), LANGS[lang]
    if name not in _models:
        err = C.create_string_buffer(512)
        m = lib.tinyasr_load_file(str(d / f"{name}.tzf").encode(), str(d / "silero_vad.onnx").encode(), err, 512)
        if not m or not lib.tinyasr_set_para_file(m, str(d / "tinypar.tpar").encode(), err, 512):
            raise RuntimeError(f"TinyASR không nạp được model {name}: {err.value.decode('utf-8', 'replace')}")
        lib.tinyasr_set_threads(m, THREADS)
        _models[name] = m
    return _models[name]


def _detect(pcm, candidates):
    """Ngôn ngữ đang nói (nghe tối đa 60 giây đầu); không nghe thấy tiếng nói thì lấy ngôn ngữ đầu danh sách."""
    global _lid
    lib = _load_lib()
    if _lid is None:
        data, vad = (_dir() / "tinylid.bin").read_bytes(), (_dir() / "silero_vad.onnx").read_bytes()
        _lid = lib.tinylid_load(data, len(data))
        if not _lid or lib.tinylid_set_vad(_lid, vad, len(vad)) != 0:
            _lid = None
            raise RuntimeError("TinyASR không nạp được bộ nhận diện ngôn ngữ")
    out, p = C.create_string_buffer(32), C.c_float()
    ok = lib.tinylid_detect(_lid, pcm, len(pcm) // 4, ",".join(candidates).encode(), out, 32, C.byref(p))
    return out.value.decode() if ok == 1 else candidates[0]


def segments(words):
    """Từ rời kèm mốc thời gian → từng câu [{id, start, end, text}]."""
    segs, cur = [], None
    for w in words:
        t = w["text"]
        if not t.strip():  # "\n" = hết đoạn
            cur = None
            continue
        if cur and (w["start"] - cur["end"] > 1.5 or w["end"] - cur["start"] > _MAX_SEGMENT):
            cur = None
        if cur is None:
            cur = {"id": len(segs), "start": w["start"], "end": w["end"], "text": t}
            segs.append(cur)
        else:
            cur["text"] += t if w.get("join") else " " + t
            cur["end"] = w["end"]
        if t.endswith(_END):
            cur = None
    return segs


def full_text(words):
    out = ""
    for w in words:
        out += w["text"] if w.get("join") or not out or out.endswith("\n") else " " + w["text"]
    return out.strip()


def transcribe(path, lang="auto", candidates=None):
    """Trả {text, language, segments} như Whisper."""
    lib = _load_lib()
    ff = subprocess.Popen(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                          stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    f = None
    try:
        buf = ff.stdout.read(_CHUNK * 2)
        if not buf:
            raise RuntimeError("Không đọc được âm thanh trong file này")
        if lang not in LANGS:
            lang = _detect(buf, candidates or list(LANGS))
        err = C.create_string_buffer(512)
        f = lib.tinyasr_file_new(_model(lang), lang.encode(), 0, err, 512)
        if not f:
            raise RuntimeError(f"TinyASR: {err.value.decode('utf-8', 'replace')}")
        words = []

        def drain():
            while (piece := lib.tinyasr_file_next(f)) is not None:
                words.extend(json.loads(piece))

        while buf:
            lib.tinyasr_file_push(f, buf, len(buf) // 4)
            drain()
            buf = ff.stdout.read(_CHUNK)
        lib.tinyasr_file_finish(f)
        drain()
    finally:
        if f:
            lib.tinyasr_file_free(f)
        ff.kill()
        ff.wait()
    return {"text": full_text(words), "language": lang, "segments": segments(words)}
