"""TinyASR: lựa chọn chép lời thứ hai bên cạnh Whisper."""

import io
import shutil
import subprocess

import pytest

from core import gpu_worker, tiny_asr
from routes import speech


def _w(text, start, end, **kw):
    return {"text": text, "start": start, "end": end, **kw}


def test_words_become_sentences_with_times():
    words = [_w("Xin", 0, .2), _w("chào.", .2, .5), _w("Hôm", .6, .8), _w("nay", .8, 1), _w("\n\n", 1, 1, join=True),
             _w("Trời", 1.1, 1.3), _w("mưa", 4, 4.2), _w("你", 5, 5.1), _w("好", 5.1, 5.2, join=True)]
    s = tiny_asr.segments(words)
    assert [x["text"] for x in s] == ["Xin chào.", "Hôm nay", "Trời", "mưa 你好"]
    assert [x["id"] for x in s] == [0, 1, 2, 3] and (s[1]["start"], s[1]["end"]) == (.6, 1)
    assert tiny_asr.full_text(words) == "Xin chào. Hôm nay\n\nTrời mưa 你好"


def _post(c, **form):
    return c.post("/api/transcribe", data={"audio": (io.BytesIO(b"x"), "a.wav"), "model": "tinyasr", **form}, content_type="multipart/form-data")


def test_api_refuses_what_tinyasr_cannot_do(monkeypatch):
    from flask import Flask

    app = Flask(__name__)
    app.register_blueprint(speech.bp)
    c = app.test_client()
    seen = []
    monkeypatch.setattr(speech, "worker_whisper", lambda j, path, opts: seen.append(opts))
    monkeypatch.setattr(tiny_asr, "available", lambda: False)
    assert _post(c, language="vi").status_code == 400
    monkeypatch.setattr(tiny_asr, "available", lambda: True)
    assert _post(c, language="vi", task="translate").status_code == 400
    assert _post(c, language="fr").status_code == 400
    assert not seen
    assert _post(c, language="vi").status_code == 200


def test_tinyasr_job_does_not_take_the_gpu(monkeypatch, tmp_path):
    fp = tmp_path / "a.wav"
    fp.write_bytes(b"x")
    monkeypatch.setattr(speech.gpu, "task", lambda *a, **k: pytest.fail("không được xếp hàng GPU"))
    monkeypatch.setattr(gpu_worker, "run", lambda kind, p: {"text": "Xin chào", "language": "vi", "segments": [_w("Xin chào", 0, 1)]})
    speech.jobs["t1"] = {"id": "t1", "status": "queued"}
    speech.worker_whisper("t1", str(fp), {"model": "tinyasr", "language": "vi", "quiet": True})
    job = speech.jobs.pop("t1")
    assert job["status"] == "completed" and job["result"]["model"] == "tinyasr" and not fp.exists()


def test_voice_uses_tinyasr_when_chosen(monkeypatch, tmp_path):
    fp = tmp_path / "a.webm"
    fp.write_bytes(b"x")
    monkeypatch.setattr(speech, "STT_IDLE_SECONDS", 3600)
    monkeypatch.setattr(speech._tiny_svc, "call", lambda p, timeout=0: {"text": "Xin chào", "language": "vi"})
    speech.jobs["t2"] = {"id": "t2", "status": "queued"}
    speech.worker_voice_stt("t2", str(fp), "auto", "tinyasr")
    speech._stt_idle["timer"].cancel()
    assert speech.jobs.pop("t2")["result"]["engine"] == "tinyasr"


@pytest.mark.skipif(not tiny_asr.available() or not shutil.which("ffmpeg"), reason="cần TinyASR và ffmpeg")
def test_real_worker(tmp_path):
    wav, txt = str(tmp_path / "t.wav"), tmp_path / "t.txt"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", wav], check=True)
    r = gpu_worker.run("tinyasr", {"path": wav, "language": "vi"}, timeout=60)
    assert set(r) == {"text", "language", "segments"}
    txt.write_text("not audio")
    with pytest.raises(gpu_worker.WorkerError, match="Không đọc được"):
        gpu_worker.run("tinyasr", {"path": str(txt), "language": "vi"}, timeout=60)


def test_assistant_tool_uses_tinyasr_for_vietnamese_then_whisper(monkeypatch, tmp_path):
    from contextlib import nullcontext

    from core import tool_registry as tr

    (tmp_path / "a.wav").write_bytes(b"x")
    monkeypatch.setattr(tr, "UPLOAD_DIR", tmp_path)
    monkeypatch.setattr(tr, "_resolve_file_from_ctx", lambda *a, **k: {"name": "a.wav", "stored_name": "a.wav"})
    monkeypatch.setattr(tr.gpu, "task", lambda *a, **k: nullcontext())
    monkeypatch.setattr(tiny_asr, "available", lambda: True)
    monkeypatch.setattr(gpu_worker, "run", lambda kind, p: {"text": "tiny", "segments": []})
    monkeypatch.setattr(gpu_worker, "transcribe", lambda *a, **k: {"text": "whisper", "segments": []})
    ctx = {"register_artifact": lambda *a, **k: {}}
    assert tr._tool_whisper_transcribe({}, ctx)["output_text"] == "tiny"
    assert tr._tool_whisper_transcribe({"language": "en"}, ctx)["output_text"] == "whisper"

    def boom(*a):
        raise gpu_worker.WorkerError("hỏng")

    monkeypatch.setattr(gpu_worker, "run", boom)
    assert tr._tool_whisper_transcribe({}, ctx)["output_text"] == "whisper"
