"""Whisper (bóc băng) + VoxCPM (giọng nói AI)."""

import os
import threading
import time
import traceback
import uuid
from pathlib import Path

from flask import Blueprint, jsonify, request

from core import gpu, gpu_worker, tiny_asr
from core.jobs import UPLOAD_DIR, jobs, new_job
from core.jobs import gpu_wait_msg as _gpu_wait_msg

bp = Blueprint("speech", __name__)

AUDIO_EXTS = {
    ".mp3",
    ".mp4",
    ".mpeg",
    ".mpga",
    ".m4a",
    ".wav",
    ".webm",
    ".ogg",
    ".flac",
}

_wmodel = {}
_wlock = threading.Lock()
_vox_demo = None
_vox_lock = threading.Lock()


# ── Whisper Model Cache ───────────────────────────────────────
def get_whisper(name="turbo"):
    with _wlock:
        if name not in _wmodel:
            import whisper as wh

            print(f"[Whisper] Loading model: {name}")
            _wmodel[name] = wh.load_model(name, device=None if gpu.enabled() else "cpu")
            print(f"[Whisper] Model {name} ready")
        return _wmodel[name]


# ── VoxCPM Demo Cache ─────────────────────────────────────────
_vox_svc = gpu_worker.Service("voxcpm")


def get_voxcpm():
    global _vox_demo
    with _vox_lock:
        if _vox_demo is None:
            try:
                if gpu_worker.enabled("voxcpm"):
                    _vox_demo = gpu_worker.VoxProxy(_vox_svc)  # model nạp lười ở worker ở lượt đầu
                    return _vox_demo
                from core.voxengine import VoxEngine

                _vox_demo = VoxEngine(model_id="openbmb/VoxCPM2", device="auto")
                _vox_demo.load()
                print("[VoxCPM] VoxCPM2 loaded successfully")
            except Exception as e:
                print(f"[VoxCPM] Error loading model: {e}")
                raise RuntimeError(f"VoxCPM2 model failed to load: {e}") from e
        return _vox_demo


def _evict_whisper():
    with _wlock:
        _wmodel.clear()


def _evict_vox():
    global _vox_demo
    with _vox_lock:
        _vox_demo = None
    _vox_svc.stop()


gpu.register("whisper", _evict_whisper)
gpu.register("voxcpm", _evict_vox)


# ── Workers ───────────────────────────────────────────────────
def _worker_whisper_inner(job_id, audio_path, opts):
    jobs[job_id]["status"] = "processing"
    try:
        model_name = opts.get("model", "turbo")
        lang = opts.get("language", "auto")
        task = opts.get("task", "transcribe")

        jobs[job_id].update(
            {"progress": 10, "message": "[1/4] Đang chuẩn bị (CPU)..." if model_name == "tinyasr" else "[1/4] Đang xếp hàng & cấp phát GPU CUDA..."}
        )

        jobs[job_id].update(
            {
                "progress": 25,
                "message": f"[2/4] Nạp mô hình {'TinyASR' if model_name == 'tinyasr' else f'OpenAI Whisper ({model_name})'}...",
            }
        )
        jobs[job_id].update(
            {
                "progress": 45,
                "message": "[3/4] Đang trích xuất sóng âm thanh & chuẩn hóa resample 16kHz...",
            }
        )

        jobs[job_id].update(
            {
                "progress": 65,
                "message": "[3/4] Đang phân tích sóng âm thanh & bóc băng lời nói...",
            }
        )
        decode_opts = {
            "task": task,
            "condition_on_previous_text": False,
            "initial_prompt": "Đây là bài hát hoặc cuộc trò chuyện bằng Tiếng Việt.",
        }
        if lang and lang != "auto":
            decode_opts["language"] = lang

        t0 = time.time()
        if model_name == "tinyasr":
            result = gpu_worker.run("tinyasr", {"path": audio_path, "language": lang})
        else:
            result = gpu_worker.transcribe(audio_path, model_name, **decode_opts)
        elapsed = round(time.time() - t0, 2)

        jobs[job_id].update(
            {
                "progress": 88,
                "message": "[4/4] Đang căn chỉnh timeline phụ đề (SRT/VTT/TXT)...",
            }
        )
        segments = [
            {
                "id": s.get("id", i),
                "start": round(s["start"], 2),
                "end": round(s["end"], 2),
                "text": s["text"].strip(),
            }
            for i, s in enumerate(result.get("segments", []))
        ]

        full_txt = result.get("text", "").strip()
        jobs[job_id].update(
            {
                "status": "completed",
                "progress": 100,
                "message": "🎉 Hoàn thành bóc băng âm thanh thành công!",
                "result": {
                    "text": full_txt,
                    "language": result.get("language", "unknown"),
                    "segments": segments,
                    "duration": elapsed,
                    "model": model_name,
                    "task": task,
                },
            }
        )
        from core import context_bus

        if not opts.get("quiet"):  # lời nói ở chế độ giọng nói đã thành tin nhắn chat, không cần đẩy lên Context Bus
            context_bus.publish_standalone(
                tool="whisper.transcribe",
                module="whisper",
                summary=f"{'TinyASR' if model_name == 'tinyasr' else f'Whisper ({model_name})'} đã bóc băng âm thanh ({len(full_txt)} ký tự)",
                output_text=full_txt,
                owner_email=jobs[job_id].get("owner"),
                source_label="Whisper Speech AI",
            )
    except Exception as e:
        jobs[job_id].update(
            {
                "status": "failed",
                "progress": 0,
                "message": f"Lỗi: {e}",
                "error": traceback.format_exc(),
            }
        )
    finally:
        try:
            if os.path.exists(audio_path):
                os.remove(audio_path)
        except Exception:
            pass


_tiny_lock = threading.Lock()  # TinyASR chạy CPU nên không xếp hàng GPU, nhưng mỗi lúc chỉ bóc một file


def worker_whisper(job_id, audio_path, opts):
    if opts.get("model") == "tinyasr":
        with _tiny_lock:
            return _worker_whisper_inner(job_id, audio_path, opts)
    try:
        with gpu.task(f"whisper:{job_id}", "whisper", on_wait=_gpu_wait_msg(job_id)):
            _worker_whisper_inner(job_id, audio_path, opts)
    except (gpu.Aborted, gpu.QueueFull) as e:
        jobs[job_id].update(status="cancelled" if isinstance(e, gpu.Aborted) else "failed", message=str(e) or "Đã huỷ.")
        try:
            os.remove(audio_path)
        except OSError:
            pass


def detect_and_crop_first_vocal_segment(ref_path):
    """
    Intelligent VAD + Whisper Voice Segment Cropper:
    1. Uses Whisper to find the exact start/end timestamp of the FIRST spoken voice sentence.
    2. Crops a clean 6-12s voice audio segment starting from that exact voice timestamp using soundfile.
    3. Returns (clean_ref_wav_path, prompt_text_transcript).
    """
    if not ref_path or not os.path.exists(ref_path):
        return None, ""

    try:
        import numpy as np
        import soundfile as sf

        import whisper

        print(f"[VAD Crop] Scanning audio for first voice segment: {ref_path}")
        res = gpu_worker.transcribe(ref_path, "turbo", task="transcribe")
        segments = res.get("segments", [])

        start_sec = 0.0
        end_sec = 10.0
        vocal_text_parts = []

        if segments:
            first_seg = None
            for seg in segments:
                txt = seg.get("text", "").strip()
                if len(txt) >= 2:
                    first_seg = seg
                    break

            if first_seg:
                start_sec = max(0.0, float(first_seg["start"]))
                end_sec = float(first_seg["end"])
                vocal_text_parts.append(first_seg.get("text", "").strip())

                for seg in segments:
                    if (
                        seg["start"] > first_seg["start"]
                        and (seg["end"] - start_sec) <= 12.0
                    ):
                        txt = seg.get("text", "").strip()
                        if txt:
                            vocal_text_parts.append(txt)
                            end_sec = max(end_sec, float(seg["end"]))

        duration_sec = end_sec - start_sec
        if duration_sec < 5.0:
            end_sec = start_sec + 8.0

        prompt_text = " ".join(vocal_text_parts).strip()
        print(
            f"[VAD Crop] Found first vocal segment: {start_sec:.2f}s -> {end_sec:.2f}s | Length: {len(prompt_text)} chars"
        )

        # Load 16kHz audio array cleanly via Whisper
        audio_16k = whisper.load_audio(ref_path)
        sr = 16000

        start_frame = int(start_sec * sr)
        end_frame = int(end_sec * sr)
        cropped_wav = audio_16k[start_frame:end_frame]

        if len(cropped_wav) == 0:
            cropped_wav = audio_16k[: int(10 * sr)]

        max_v = np.max(np.abs(cropped_wav))
        if max_v > 0:
            cropped_wav = cropped_wav / max_v * 0.95

        clean_ref = str(UPLOAD_DIR / f"crop_voice_{uuid.uuid4()}.wav")
        sf.write(clean_ref, cropped_wav, sr)
        return clean_ref, prompt_text

    except Exception as e:
        print(f"[VAD Crop Warning] Smart crop failed ({e}), using fallback crop")
        try:
            import numpy as np
            import soundfile as sf

            import whisper

            audio_16k = whisper.load_audio(ref_path)
            sr = 16000
            cropped_wav = audio_16k[: int(10 * sr)]

            max_v = np.max(np.abs(cropped_wav))
            if max_v > 0:
                cropped_wav = cropped_wav / max_v * 0.95

            clean_ref = str(UPLOAD_DIR / f"crop_voice_{uuid.uuid4()}.wav")
            sf.write(clean_ref, cropped_wav, sr)
            return clean_ref, ""
        except Exception:
            return ref_path, ""


def split_text_chunks(text, limit=240):
    """Cắt văn bản dài thành các cụm ≤ limit ký tự, ưu tiên ngắt ở cuối câu."""
    import re as _re

    text = _re.sub(r"\s+", " ", text).strip()
    if len(text) <= limit:
        return [text]
    sentences = _re.split(r"(?<=[.!?…;:])\s+", text)
    chunks, cur = [], ""
    for sent in sentences:
        if len(sent) > limit and cur:  # giữ đúng thứ tự: đẩy cụm đang dở ra trước
            chunks.append(cur)
            cur = ""
        while len(sent) > limit:  # câu quá dài: ngắt ở dấu phẩy/khoảng trắng gần nhất
            cut = max(sent.rfind(",", 0, limit), sent.rfind(" ", 0, limit))
            cut = cut if cut > limit // 3 else limit
            chunks.append(sent[: cut + 1].strip())
            sent = sent[cut + 1 :].strip()
        if cur and len(cur) + 1 + len(sent) > limit:
            chunks.append(cur)
            cur = sent
        else:
            cur = f"{cur} {sent}".strip()
    if cur:
        chunks.append(cur)
    return [c for c in chunks if c]


def _worker_voxcpm_inner(job_id, text, control, ref_path, prompt_text, cfg, steps=10, quiet=False):
    processed_ref = None
    jobs[job_id].update(
        {
            "status": "processing",
            "progress": 10,
            "message": "[1/4] Đang nạp VoxCPM2 Engine & GPU CUDA...",
        }
    )
    try:
        demo = get_voxcpm()

        if ref_path and os.path.exists(ref_path):
            jobs[job_id].update(
                {
                    "progress": 25,
                    "message": "[2/4] Đang dùng AI dò tìm & cắt ngay đoạn giọng nói đầu tiên...",
                }
            )
            processed_ref, auto_prompt = detect_and_crop_first_vocal_segment(ref_path)

            if not prompt_text and auto_prompt and not control:
                prompt_text = auto_prompt
                print(
                    f"[VoxCPM] Auto set prompt_text from VAD ({len(prompt_text)} chars)"
                )

        jobs[job_id].update(
            {
                "progress": 60,
                "message": "[3/4] Đang tổng hợp giọng nói AI 48kHz high-fidelity...",
            }
        )
        t0 = time.time()

        # Văn bản dài: đọc từng cụm câu rồi ghép lại (giọng giữ nguyên nhờ cùng mô tả/audio tham chiếu)
        chunks = split_text_chunks(text)
        parts, sample_rate, seed = [], None, None
        for ci, chunk in enumerate(chunks, 1):
            if len(chunks) > 1:
                jobs[job_id].update(
                    progress=60 + int(25 * (ci - 1) / len(chunks)),
                    message=f"[3/4] Đang đọc đoạn {ci}/{len(chunks)}...",
                )
            sample_rate, part, seed = demo.generate_tts_audio(
                text_input=chunk,
                control_instruction=control,
                reference_wav_path_input=processed_ref,
                prompt_text=prompt_text,
                cfg_value_input=cfg,
                inference_timesteps=steps,
            )
            parts.append(part)
        if len(parts) == 1:
            wav = parts[0]
        else:
            import numpy as np

            gap = np.zeros(int(sample_rate * 0.25), dtype=np.asarray(parts[0]).dtype)
            wav = np.concatenate(
                [x for p_ in parts for x in (np.asarray(p_), gap)][:-1]
            )
        elapsed = round(time.time() - t0, 2)

        jobs[job_id].update(
            {
                "progress": 88,
                "message": "[4/4] Đang mã hóa & đóng gói file âm thanh WAV 48kHz...",
            }
        )
        import numpy as np
        import scipy.io.wavfile as wf

        if isinstance(wav, np.ndarray):
            if wav.dtype == np.float32 or wav.dtype == np.float64:
                max_val = np.max(np.abs(wav))
                if max_val > 0:
                    wav = wav / max_val * 0.95
                wav = (wav * 32767).astype(np.int16)

        fname = f"voxcpm_{job_id}.wav"
        wf.write(str(UPLOAD_DIR / fname), sample_rate, wav)

        audio_dur = round(len(wav) / sample_rate, 2) if sample_rate > 0 else elapsed

        jobs[job_id].update(
            {
                "status": "completed",
                "progress": 100,
                "message": "🎉 Sinh giọng nói VoxCPM2 thành công!",
                "result": {
                    "audio_url": f"/uploads/{fname}",
                    "duration": audio_dur,
                    "inference_time": elapsed,
                    "sample_rate": sample_rate,
                    "seed": seed,
                    "text": text,
                },
            }
        )
        from core import context_bus

        if not quiet:  # giọng đọc câu trả lời chat: không đẩy lên Context Bus
            context_bus.publish_standalone(
                tool="voxcpm.speak",
                module="voxcpm",
                summary=f"VoxCPM đã tạo giọng nói ({audio_dur}s)",
                output_text=text,
                owner_email=jobs[job_id].get("owner"),
                stored_filename=fname,
                orig_filename=fname,
                source_label="VoxCPM Voice AI",
            )
    except Exception as e:
        jobs[job_id].update(
            {
                "status": "failed",
                "progress": 0,
                "message": f"Lỗi: {e}",
                "error": traceback.format_exc(),
            }
        )
    finally:
        try:
            if ref_path and os.path.exists(ref_path):
                os.remove(ref_path)
            if processed_ref and os.path.exists(processed_ref):
                os.remove(processed_ref)
        except Exception:
            pass


def worker_voxcpm(job_id, text, control, ref_path, prompt_text, cfg, steps=10, quiet=False):
    try:
        with gpu.task(f"voxcpm:{job_id}", "voxcpm", on_wait=_gpu_wait_msg(job_id)):
            _worker_voxcpm_inner(job_id, text, control, ref_path, prompt_text, cfg, steps, quiet)
    except (gpu.Aborted, gpu.QueueFull) as e:
        jobs[job_id].update(status="cancelled" if isinstance(e, gpu.Aborted) else "failed", message=str(e) or "Đã huỷ.")


# ── API: Whisper Transcribe ───────────────────────────────────
@bp.route("/api/transcribe", methods=["POST"])
def api_transcribe():
    if "audio" not in request.files:
        return jsonify({"error": "Thiếu file âm thanh"}), 400
    f = request.files["audio"]
    ext = Path(f.filename).suffix.lower()
    if ext not in AUDIO_EXTS:
        return jsonify({"error": f"Định dạng không hỗ trợ: {ext}"}), 400

    job_id = new_job("Đã nhận, đang xếp hàng...")
    save_path = str(UPLOAD_DIR / f"{job_id}{ext}")
    f.save(save_path)

    opts = {
        "model": request.form.get("model", "turbo"),
        "language": request.form.get("language", "auto"),
        "task": request.form.get("task", "transcribe"),
    }
    if opts["model"] == "tinyasr":
        error = None
        if not tiny_asr.available():
            error = "TinyASR chưa được cài trên máy chủ, hãy chọn Whisper."
        elif opts["task"] != "transcribe":
            error = "TinyASR chỉ chép lời, không dịch được. Hãy chọn Whisper để dịch."
        elif opts["language"] not in (*tiny_asr.LANGS, "auto"):
            error = "TinyASR chưa hỗ trợ ngôn ngữ này, hãy chọn Whisper."
        if error:
            return jsonify({"error": error}), 400
    threading.Thread(
        target=worker_whisper, args=(job_id, save_path, opts), daemon=True
    ).start()
    return jsonify({"job_id": job_id, "status": "queued"})


# ── API: VoxCPM Generate ─────────────────────────────────────
@bp.route("/api/voxcpm/generate", methods=["POST"])
def api_voxcpm_generate():
    text = request.form.get("text", "").strip()
    if not text:
        return jsonify({"error": "Vui lòng nhập văn bản cần đọc"}), 400

    control = request.form.get("control", "")
    prompt_text = request.form.get("prompt_text", "")
    try:
        cfg = float(request.form.get("cfg", 3.0))
    except ValueError:
        cfg = 3.0
    try:
        steps = min(32, max(4, int(request.form.get("steps", 10))))
    except ValueError:
        steps = 10

    ref_path = ""
    if "ref_audio" in request.files and request.files["ref_audio"].filename:
        rf = request.files["ref_audio"]
        ext = Path(rf.filename).suffix.lower()
        if ext in AUDIO_EXTS:
            tmp = str(UPLOAD_DIR / f"ref_{uuid.uuid4()}{ext}")
            rf.save(tmp)
            if ext in (".webm", ".ogg", ".m4a", ".mp4"):
                import subprocess

                wav_tmp = str(UPLOAD_DIR / f"ref_{uuid.uuid4()}.wav")
                conv = subprocess.run(
                    ["ffmpeg", "-y", "-i", tmp, "-ac", "1", "-ar", "24000", wav_tmp],
                    capture_output=True,
                    timeout=30,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                )
                if conv.returncode == 0 and os.path.isfile(wav_tmp):
                    try:
                        os.remove(tmp)
                    except OSError:
                        pass
                    tmp = wav_tmp
            ref_path = tmp

    job_id = new_job("Khởi tạo tác vụ VoxCPM...")
    threading.Thread(
        target=worker_voxcpm,
        args=(job_id, text, control, ref_path, prompt_text, cfg, steps),
        daemon=True,
    ).start()
    return jsonify({"job_id": job_id, "status": "queued"})


# ── API: Trợ lý giọng nói trong chat (nghe bằng Whisper, đọc bằng VoxCPM) ──
VOICE_MAX_BYTES = 12 * 1024 * 1024
_VOICE_EXT = {"audio/webm": ".webm", "audio/ogg": ".ogg", "audio/mp4": ".m4a", "audio/mpeg": ".mp3", "audio/wav": ".wav", "audio/x-wav": ".wav"}


_stt_svc = gpu_worker.Service("whisper_cpu")
_stt_idle = {"timer": None}
STT_IDLE_SECONDS = 600  # 10 phút không ai nói → nhả RAM của Whisper CPU


_tiny_svc = gpu_worker.Service("tinyasr")


def _stop_stt():
    _stt_svc.stop()
    _tiny_svc.stop()


def worker_voice_stt(job_id, audio_path, lang, engine="whisper"):
    """Chép lời một câu nói: Whisper CPU (hoặc TinyASR nếu người dùng chọn) giữ sẵn trong RAM (nhanh, không đụng GPU);
    lỗi thì quay về Whisper GPU."""
    decode = {"task": "transcribe", "condition_on_previous_text": False,
              "initial_prompt": "Đây là cuộc trò chuyện bằng Tiếng Việt với trợ lý ZEROXAI."}
    if lang in ("vi", "en"):
        decode["language"] = lang
    jobs[job_id].update(status="processing", progress=40, message="Đang chép lời…")
    try:
        t = _stt_idle["timer"]
        if t:
            t.cancel()
        if engine == "tinyasr":
            res = _tiny_svc.call({"path": audio_path, "language": lang, "candidates": ["vi", "en"]}, timeout=120)
        else:
            res = _stt_svc.call({"path": audio_path, "model": "turbo", "decode": decode}, timeout=120)
        jobs[job_id].update(status="completed", progress=100, message="Xong",
                            result={"text": (res.get("text") or "").strip(), "language": res.get("language"), "engine": "tinyasr" if engine == "tinyasr" else "whisper-cpu"})
        try:
            os.remove(audio_path)
        except OSError:
            pass
    except Exception as e:
        print(f"[voice] {engine} (CPU) lỗi, dùng Whisper GPU: {e}")
        worker_whisper(job_id, audio_path, {"model": "turbo", "language": lang, "task": "transcribe", "quiet": True})
    finally:
        t = threading.Timer(STT_IDLE_SECONDS, _stop_stt)
        t.daemon = True
        _stt_idle["timer"] = t
        t.start()


@bp.route("/api/voice/listen", methods=["POST"])
def api_voice_listen():
    """Một câu nói (≤ ~60 giây) → tác vụ Whisper; trình duyệt hỏi /api/job/<id> lấy chữ."""
    f = request.files.get("audio")
    if not f:
        return jsonify({"error": "Thiếu đoạn ghi âm"}), 400
    data = f.read(VOICE_MAX_BYTES + 1)
    if len(data) > VOICE_MAX_BYTES:
        return jsonify({"error": "Đoạn ghi âm quá dài — nói ngắn hơn 1 phút mỗi lần."}), 413
    if len(data) < 800:
        return jsonify({"error": "Không nghe thấy gì."}), 400
    ext = Path(f.filename or "").suffix.lower()
    if ext not in AUDIO_EXTS:
        ext = _VOICE_EXT.get((f.mimetype or "").split(";")[0].strip().lower(), ".webm")
    lang = request.form.get("language", "auto")
    job_id = new_job("Đang nghe…")
    save_path = str(UPLOAD_DIR / f"voice_{job_id}{ext}")
    with open(save_path, "wb") as out:
        out.write(data)
    engine = "tinyasr" if request.form.get("engine") == "tinyasr" and tiny_asr.available() else "whisper"
    threading.Thread(target=worker_voice_stt, args=(job_id, save_path, lang if lang in ("vi", "en") else "auto", engine), daemon=True).start()
    return jsonify({"job_id": job_id, "status": "queued"})


@bp.route("/api/voice/speak", methods=["POST"])
def api_voice_speak():
    """Câu trả lời Markdown → lời đọc gọn → VoxCPM. part=0 là phần đầu ngắn (phát sớm), part=1 phần còn lại."""
    from core import voice

    d = request.get_json(silent=True) or {}
    parts = voice.split_parts(voice.speech_text(d.get("text")))
    try:
        part = int(d.get("part") or 0)
    except (TypeError, ValueError):
        part = 0
    if not parts or not 0 <= part < len(parts):
        return jsonify({"error": "Không có nội dung để đọc"}), 400
    job_id = new_job("Đang chuẩn bị giọng đọc…")
    threading.Thread(target=worker_voxcpm, args=(job_id, parts[part], voice.VOICE_CONTROL, "", "", 2.0, 8),
                     kwargs={"quiet": True}, daemon=True).start()
    return jsonify({"job_id": job_id, "text": parts[part], "part": part, "parts": len(parts)})


# ── API: VoxCPM Info ─────────────────────────────────────────
@bp.route("/api/voxcpm/info")
def api_voxcpm_info():
    return jsonify(
        {
            "name": "VoxCPM2 Voice AI",
            "status": "available",
            "models": [
                {
                    "id": "voxcpm2-2b",
                    "name": "VoxCPM2 (2B)",
                    "desc": "30-Language 48kHz TTS",
                },
                {
                    "id": "voxcpm1.5",
                    "name": "VoxCPM1.5",
                    "desc": "Expressive SFT Model",
                },
            ],
        }
    )


# ── API: Whisper AI Post-Processing (Meeting Summary / Action Items / Translation) ──
@bp.route("/api/speech/summarize", methods=["POST"])
def api_speech_summarize():
    from core import config as hubcfg
    from core import context_bus, llm

    data = request.get_json(silent=True) or {}
    text = str(data.get("text") or "").strip()
    if len(text) < 10:
        return jsonify({"error": "Nội dung văn bản bóc băng quá ngắn để tóm tắt."}), 400
    mode = str(data.get("mode") or "meeting_minutes").strip()
    prompts = {
        "meeting_minutes": (
            "Hãy phân tích bản bóc băng cuộc họp/ghi âm sau và trình bày Biên bản chuyên nghiệp bằng tiếng Việt gồm:\n"
            "1. **Tóm tắt điều hành** (3-5 dòng cốt lõi)\n"
            "2. **Các nội dung & quyết định chính**\n"
            "3. **Danh sách đầu việc cần làm (Action Items)**"
        ),
        "bullet_summary": "Tóm tắt súc tích các ý chính quan trọng nhất của đoạn bóc băng sau thành gạch đầu dòng rõ ràng bằng tiếng Việt.",
        "translate_vi": "Dịch chuẩn xác, tự nhiên toàn bộ nội dung bóc băng sau sang tiếng Việt.",
        "translate_en": "Translate the following transcript accurately and naturally into professional English.",
    }
    instruction = prompts.get(mode, prompts["meeting_minutes"])
    model = llm.resolve_model(hubcfg.model("legal"))
    try:
        summary = llm.chat(
            model,
            [
                {"role": "system", "content": "Bạn là chuyên gia biên tập và tổng hợp nội dung âm thanh của ZEROXAI. Chỉ dựa trên văn bản gốc, không bịa thông tin."},
                {"role": "user", "content": f"{instruction}\n\n=== VĂN BẢN BÓC BĂNG ===\n{text[:18000]}"},
            ],
            temperature=0.25,
            timeout=180,
            name="whisper-summarize",
        )
    except Exception as exc:
        return jsonify({"error": str(exc)}), 503

    context_bus.publish_standalone(
        tool="whisper.summarize",
        module="whisper",
        summary=f"AI tổng hợp bản bóc băng ({mode})",
        output_text=summary,
        source_label="Whisper AI Summary",
    )
    return jsonify({"ok": True, "mode": mode, "summary": summary})
