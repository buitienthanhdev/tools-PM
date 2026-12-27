"""Phụ đề: segments (start, end, text) ⇄ SRT / VTT. Thuần Python, không phụ thuộc Whisper."""

import re

_TS = re.compile(r"(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{1,3})")


def _fmt(t, sep):
    t = max(0.0, float(t))
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


def _clean(segments):
    out = []
    for s in segments or []:
        text = str(s.get("text", "")).strip()
        if text:
            start = float(s.get("start", 0))
            out.append({"start": start, "end": max(float(s.get("end", start)), start), "text": text})
    return out


def to_srt(segments) -> str:
    return "".join(f"{i}\n{_fmt(s['start'], ',')} --> {_fmt(s['end'], ',')}\n{s['text']}\n\n"
                   for i, s in enumerate(_clean(segments), 1))


def to_vtt(segments) -> str:
    return "WEBVTT\n\n" + "".join(f"{_fmt(s['start'], '.')} --> {_fmt(s['end'], '.')}\n{s['text']}\n\n"
                                   for s in _clean(segments))


def _secs(m):
    h, mi, s, ms = m.groups()
    return int(h or 0) * 3600 + int(mi) * 60 + int(s) + int(ms.ljust(3, "0")) / 1000


def parse(text: str):
    """Đọc SRT hoặc VTT thành segments."""
    segs = []
    for block in re.split(r"\n\s*\n", text.replace("\r\n", "\n").strip()):
        lines = [ln for ln in block.split("\n") if ln.strip()]
        for i, ln in enumerate(lines):
            if "-->" in ln:
                a, b = ln.split("-->", 1)
                ma, mb = _TS.search(a), _TS.search(b)
                if ma and mb:
                    segs.append({"start": _secs(ma), "end": _secs(mb), "text": "\n".join(lines[i + 1:]).strip()})
                break
    return segs


def convert(text: str, target: str) -> str:
    segs = parse(text)
    if not segs:
        raise ValueError("Không đọc được phụ đề (cần định dạng SRT hoặc VTT).")
    return to_vtt(segs) if target == "vtt" else to_srt(segs)


def shift(segments, seconds: float):
    return [{**s, "start": max(0.0, s["start"] + seconds), "end": max(0.0, s["end"] + seconds)} for s in segments]
