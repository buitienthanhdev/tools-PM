"""Gọi Ollama dùng chung cho GenReport, Pháp luật, Reviewing CV (qua điều phối GPU, báo lỗi rõ ràng)."""

import base64
import io
import json
import re
import threading
import time
from collections import Counter
from contextlib import contextmanager

import requests

from . import config, gateway, gpu, llm_usage


class LLMError(RuntimeError):
    """Lỗi AI local, thông điệp đã đủ rõ để hiển thị cho người dùng."""


# Card đồ hoạ dùng chung với dịch vụ phối màu goaoc.vn (~27 GB VRAM): mọi lệnh gọi model phải đi qua _post().
KEEP_ALIVE = "30s"
MIN_TIMEOUT = 240  # Ollama có thể bị tạm dừng trong lúc khách phối màu
COLOR_QUEUE_URL = "http://127.0.0.1:8191/queue"
COLOR_MAX_WAIT = 60
_using = Counter()  # model -> số lượt đang chạy hoặc chờ GPU
_using_lock = threading.Lock()
_last_tags = None


def _wait_color(cancel_event=None):
    """Dịch vụ phối màu đang có việc thì nhường, tối đa 60 giây. Dịch vụ không trả lời thì chạy tiếp."""
    end = time.monotonic() + COLOR_MAX_WAIT
    while not (cancel_event is not None and cancel_event.is_set()):
        try:
            q = requests.get(COLOR_QUEUE_URL, timeout=2).json()
            busy = bool(q.get("queue_running") or q.get("queue_pending"))
        except (requests.RequestException, ValueError, AttributeError):
            return
        if not busy or time.monotonic() + 3 > end:
            return
        time.sleep(3)


def _post(path, payload, timeout, stream=False, cancel_event=None):
    _wait_color(cancel_event)
    return requests.post(f"{config.get()['ollama_url']}{path}", json={**payload, "keep_alive": KEEP_ALIVE},
                         timeout=(15, max(timeout, MIN_TIMEOUT)), stream=stream)


@contextmanager
def _turn(model, name, on_wait=None):
    """Một lượt GPU cho `model`: cả Hub chỉ chạy một lệnh gọi model mỗi lúc."""
    with _using_lock:
        _using[model] += 1
    try:
        with gpu.task(name, "ollama", on_wait=on_wait):
            yield
    except gpu.GpuOff as e:
        raise LLMError(str(e)) from None
    finally:
        with _using_lock:
            _using[model] -= 1


def unload(model):
    """Xong một đợt chạy theo lô: nhả model ngay, không chờ 30 giây. Còn lượt khác cần model này thì để lượt đó dùng tiếp."""
    if not model or gateway.is_cloud(model):
        return
    with _using_lock:
        if _using[model] > 0:
            return
    try:
        requests.post(f"{config.get()['ollama_url']}/api/generate", json={"model": model, "keep_alive": 0}, timeout=(15, MIN_TIMEOUT))
    except requests.RequestException as e:
        print(f"[llm] chưa nhả được {model}: {e}")


def installed_models(timeout=4):
    """Return full model metadata dicts from Ollama /api/tags, or None if unreachable.
    Ollama đang bị tạm dừng (quá giờ, không phải mất kết nối) thì dùng danh sách lần trước."""
    global _last_tags
    try:
        r = requests.get(f"{config.get()['ollama_url']}/api/tags", timeout=timeout)
        r.raise_for_status()
        _last_tags = r.json().get("models", [])
        return _last_tags
    except requests.ReadTimeout:
        return _last_tags
    except requests.RequestException:
        return None


def installed(timeout=4):
    ms = installed_models(timeout)
    return [m["name"] for m in ms] if ms is not None else None


def pick_vision_model(preferred=None):
    """Pick a local Ollama model with native vision capability (prioritizing qwen4:35b-a3b)."""
    ms = installed_models()
    if not ms:
        return preferred or "qwen4:35b-a3b"
    vision_names = [
        m["name"] for m in ms
        if "vision" in (m.get("capabilities") or [])
        or any(k in m["name"].lower() for k in ("vl", "vision", "llava", "gemma4", "qwen4", "qwen3.8", "qwen2.5vl"))
    ]
    for best in ("qwen4:35b-a3b", "gemma4:31b"):
        if best in vision_names:
            return best
    if preferred and preferred in vision_names:
        return preferred
    return vision_names[0] if vision_names else preferred


def encode_image_b64(path, max_side=1600):
    """Read an image file, resize if huge, and return base64 string for Ollama multimodal chat."""
    from PIL import Image

    with Image.open(path) as im:
        im = im.convert("RGB")
        w, h = im.size
        if max(w, h) > max_side:
            ratio = max_side / float(max(w, h))
            im = im.resize((max(1, int(w * ratio)), max(1, int(h * ratio))), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=88)
        return base64.b64encode(buf.getvalue()).decode("ascii")


def resolve_model(preferred):
    """Pick `preferred` if installed in Ollama, otherwise fall back to the best installed chat model."""
    if gateway.is_cloud(preferred):
        if gateway.available(preferred)[0]:
            return preferred
        preferred = None
    names = installed()
    if not names:
        return preferred
    if preferred and (preferred in names or f"{preferred}:latest" in names):
        return preferred
    chat_models = [n for n in names if "embed" not in n.lower()]
    for candidate in ("qwen4:35b-a3b", "gemma4:31b", "qwen3.8:27b", "qwen2.5:14b", "llama3.1:8b"):
        if candidate in chat_models:
            return candidate
    return chat_models[0] if chat_models else preferred


LOCAL_NUM_CTX = 32768  # cỡ lớn nhất mọi nơi dùng


def _auto_num_ctx(messages, requested_ctx: int) -> int:
    """Một cỡ ngữ cảnh cố định cho mọi lượt gọi Ollama: đổi num_ctx là Ollama nạp lại cả model (~19 s với qwen 35B),
    nên một lượt chat (lập kế hoạch → trả lời → tự kiểm tra) từng phải nạp lại 2–3 lần. Chỉ đòi cỡ lớn hơn mới đổi."""
    return max(LOCAL_NUM_CTX, requested_ctx or 0)


def status(model, timeout=4):
    if gateway.is_cloud(model):
        return gateway.status(model)
    if not gpu.enabled():  # model local cần GPU; có model cloud dự phòng thì chat() tự chuyển sang
        alt = gateway.backup(model)
        return gateway.status(alt) if alt else {"ok": False, "model": model, "error": gpu.OFF_MESSAGE}
    names = installed(timeout)
    if names is None:
        return {
            "ok": False,
            "model": model,
            "error": "Ollama chưa chạy (localhost:11434)",
        }
    if model not in names and f"{model}:latest" not in names:
        return {
            "ok": False,
            "model": model,
            "error": f"Ollama chưa có model {model} (ollama pull {model})",
        }
    return {"ok": True, "model": model}


@llm_usage.tracked("embed")
def embed(model, texts, *, name="embed", batch=16, timeout=300):
    """Vector hoá danh sách văn bản bằng Ollama; trả về ndarray (n, dim) đã chuẩn hoá L2."""
    import numpy as np

    st = status(model, MIN_TIMEOUT)
    if not st["ok"]:
        raise LLMError(st["error"])
    out = []
    try:
        with _turn(model, name):
            for i in range(0, len(texts), batch):
                r = _post("/api/embed", {"model": model, "input": texts[i : i + batch]}, timeout)
                if r.status_code != 200:
                    raise LLMError(f"Ollama embed lỗi HTTP {r.status_code}: {r.text[:200]}")
                out.extend(r.json()["embeddings"])
    except requests.RequestException as e:
        raise LLMError(f"Không gọi được Ollama embed: {e}") from e
    m = np.asarray(out, dtype="float32")
    norms = np.linalg.norm(m, axis=1, keepdims=True)
    return m / np.maximum(norms, 1e-9)


def strip_think(text):
    return re.sub(r"<think>.*?</think>", "", text or "", flags=re.S).strip()


@llm_usage.tracked("chat")
def _chat_one(
    model,
    messages,
    *,
    fmt=None,
    num_ctx=16384,
    num_predict=4096,
    temperature=0.2,
    timeout=900,
    name="llm",
    on_wait=None,
    seed=None,
):
    """Trả về nội dung text của câu trả lời. Ném LLMError nếu không gọi được."""
    if gateway.is_cloud(model):
        try:
            return gateway.chat(model, messages, fmt=fmt, temperature=temperature, num_predict=num_predict, timeout=timeout)
        except gateway.GatewayError as e:
            raise LLMError(str(e)) from None
    st = status(model, MIN_TIMEOUT)
    if not st["ok"]:
        raise LLMError(st["error"])
    payload = {
        "model": model,
        "stream": False,
        "think": False,
        "messages": messages,
        "options": {
            "temperature": temperature,
            "num_ctx": _auto_num_ctx(messages, num_ctx),
            "num_predict": num_predict,
        },
    }
    if seed is not None:
        payload["options"]["seed"] = seed
    if fmt:
        payload["format"] = fmt
    timeout = max(timeout, MIN_TIMEOUT)
    try:
        with _turn(model, name, on_wait):
            r = _post("/api/chat", payload, timeout)
            if r.status_code == 400 and "think" in r.text.lower():
                payload.pop("think", None)
                r = _post("/api/chat", payload, timeout)
    except requests.ConnectionError:
        raise LLMError("Mất kết nối Ollama (localhost:11434)") from None
    except requests.Timeout:
        raise LLMError(f"Ollama trả lời quá {timeout}s") from None
    if r.status_code != 200:
        raise LLMError(f"Ollama lỗi HTTP {r.status_code}: {r.text[:200]}")
    data = r.json()
    llm_usage.note_tokens(data)
    text = strip_think((data.get("message") or {}).get("content", ""))
    if not text:
        raise LLMError("Model không trả về nội dung")
    if data.get("done_reason") == "length":
        raise LLMError("Câu trả lời bị cắt giữa chừng (quá dài)")
    return text


RAW_PARALLEL = 4


@llm_usage.tracked("chat")
def complete_raw(model, prompts, *, max_tokens, options, name="raw", timeout=120):
    """Hoàn thành nhiều prompt đã có sẵn khuôn hội thoại (model mà Ollama đọc sai khuôn), song song trong một lượt GPU.
    → danh sách chữ theo thứ tự; prompt lỗi hoặc bị cắt giữa chừng → None. Mất kết nối/GPU tắt → LLMError."""
    from concurrent.futures import ThreadPoolExecutor

    st = status(model, MIN_TIMEOUT)
    if not st["ok"]:
        raise LLMError(st["error"])

    def one(job):
        prompt, n = job
        r = _post("/api/generate", {"model": model, "raw": True, "stream": False, "prompt": prompt,
                                    "options": {**options, "num_predict": n}}, timeout)
        if r.status_code != 200:
            raise LLMError(f"Ollama lỗi HTTP {r.status_code}: {r.text[:200]}")
        return r.json()

    try:
        with _turn(model, name), ThreadPoolExecutor(RAW_PARALLEL) as ex:
            got = list(ex.map(one, zip(prompts, max_tokens)))
    except requests.RequestException as e:
        raise LLMError(f"Không gọi được Ollama: {e}") from None
    llm_usage.note_tokens({k: sum(int(d.get(k) or 0) for d in got) for k in ("prompt_eval_count", "eval_count")})
    return [None if d.get("done_reason") == "length" else (d.get("response") or "").strip() or None for d in got]


def _chat_stream(
    model,
    messages,
    *,
    num_ctx=16384,
    num_predict=4096,
    temperature=0.35,
    timeout=900,
    name="llm-stream",
    on_wait=None,
    on_token=None,
    cancel_event=None,
):
    """Stream tokens live from Ollama /api/chat (strips <think> blocks, supports cancel_event)."""
    if gateway.is_cloud(model):
        try:
            return gateway.chat(model, messages, temperature=temperature, num_predict=num_predict, timeout=timeout,
                                on_token=on_token or (lambda _p: None), cancel_event=cancel_event)
        except gateway.GatewayError as e:
            raise LLMError(str(e)) from None
    st = status(model, MIN_TIMEOUT)
    if not st["ok"]:
        raise LLMError(st["error"])
    payload = {
        "model": model,
        "stream": True,
        "think": False,
        "messages": messages,
        "options": {
            "temperature": temperature,
            "num_ctx": _auto_num_ctx(messages, num_ctx),
            "num_predict": num_predict,
        },
    }
    timeout = max(timeout, MIN_TIMEOUT)
    chunks = []
    in_think = False
    try:
        with _turn(model, name, on_wait):
            r = _post("/api/chat", payload, timeout, stream=True, cancel_event=cancel_event)
            if r.status_code == 400 and "think" in r.text.lower():
                r.close()
                payload.pop("think", None)
                r = _post("/api/chat", payload, timeout, stream=True, cancel_event=cancel_event)
            if r.status_code != 200:
                body = r.text[:200]
                r.close()
                raise LLMError(f"Ollama lỗi HTTP {r.status_code}: {body}")
            try:
                for raw_line in r.iter_lines(decode_unicode=True):
                    if cancel_event is not None and cancel_event.is_set():
                        break
                    if not raw_line:
                        continue
                    try:
                        obj = json.loads(raw_line)
                    except json.JSONDecodeError:
                        continue
                    piece = (obj.get("message") or {}).get("content") or ""
                    if piece:
                        # Filter out <think>...</think> if model still emits it
                        if "<think>" in piece:
                            in_think = True
                            piece = piece.split("<think>", 1)[0]
                        if in_think:
                            if "</think>" in piece:
                                in_think = False
                                piece = piece.split("</think>", 1)[1]
                            else:
                                piece = ""
                        if piece:
                            chunks.append(piece)
                            if on_token:
                                on_token(piece)
                    if obj.get("done"):
                        llm_usage.note_tokens(obj)
                        break
            finally:
                r.close()
    except requests.ConnectionError:
        raise LLMError("Mất kết nối Ollama (localhost:11434)") from None
    except requests.Timeout:
        raise LLMError(f"Ollama trả lời quá {timeout}s") from None

    text = strip_think("".join(chunks))
    if not text and not (cancel_event is not None and cancel_event.is_set()):
        raise LLMError("Model không trả về nội dung")
    return text


def parse_json_loose(text: str):
    """Robustly parse JSON returned by an LLM (strips markdown fences, trailing commas, or surrounding prose)."""
    if not text:
        raise ValueError("Empty JSON response")
    cleaned = strip_think(text).strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned, flags=re.I)
    if fence:
        cleaned = fence.group(1).strip()
    for candidate in (cleaned, re.sub(r",\s*([}\]])", r"\1", cleaned)):
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            pass
    for pattern in (r"\{[\s\S]*\}", r"\[[\s\S]*\]"):
        m = re.search(pattern, cleaned)
        if m:
            frag = re.sub(r",\s*([}\]])", r"\1", m.group(0))
            try:
                return json.loads(frag)
            except json.JSONDecodeError:
                pass
    raise ValueError(f"Invalid JSON: {cleaned[:200]}")


def _alternates(model, used):
    """Model dự phòng theo thứ tự: models.fallback trong config, rồi cloud (hybrid/cloud), rồi local tốt nhất (khi model cloud lỗi)."""
    alts = list(config.get().get("models", {}).get("fallback") or [])
    b = gateway.backup(used)
    if b:
        alts.append(b)
    if gateway.is_cloud(used):
        alts.insert(0, model if not gateway.is_cloud(model) else resolve_model(None))
    return [a for a in dict.fromkeys(alts) if a and a != used]


def chat(model, messages, *a, **kw):
    """Gọi model (qua Model Gateway: local/hybrid/cloud); model chính lỗi (không có/không nạp được/HTTP lỗi/rỗng) thì lần lượt
    thử model dự phòng. Không thử lại khi câu trả lời bị cắt (đổi model không giúp được); hết thời gian thì chỉ thử model khác loại."""
    used = gateway.route(model, messages)
    try:
        return _chat_one(used, messages, *a, **kw)
    except LLMError as first:
        msg = str(first)
        if "cắt giữa chừng" in msg:
            raise
        for alt in _alternates(model, used):
            if "quá" in msg and gateway.is_cloud(alt) == gateway.is_cloud(used):
                continue  # local quá giờ thì local khác cũng vậy
            try:
                print(f"[llm] {used} lỗi ({msg[:80]}); thử model dự phòng {alt}")
                return _chat_one(alt, messages, *a, **kw)
            except LLMError:
                continue
        raise first


_chat_stream_tracked = llm_usage.tracked("chat_stream")(_chat_stream)


def chat_stream(model, messages, *a, **kw):
    """Như chat() nhưng trả từng mẩu chữ qua on_token. Chỉ đổi model khi chưa có chữ nào được gửi đi."""
    used = gateway.route(model, messages)
    sent = []
    user_cb = kw.get("on_token")

    def cb(piece):
        sent.append(1)
        if user_cb:
            user_cb(piece)

    kw = {**kw, "on_token": cb}
    try:
        return _chat_stream_tracked(used, messages, *a, **kw)
    except LLMError as first:
        if sent or "cắt giữa chừng" in str(first):
            raise
        for alt in _alternates(model, used):
            if "quá" in str(first) and gateway.is_cloud(alt) == gateway.is_cloud(used):
                continue
            try:
                print(f"[llm] {used} lỗi ({str(first)[:80]}); stream bằng model dự phòng {alt}")
                return _chat_stream_tracked(alt, messages, *a, **kw)
            except LLMError:
                if sent:
                    raise
                continue
        raise first


def chat_json(model, messages, *, retries=1, **kw):
    """Gọi và ép ra JSON (dùng native format='json' + sửa lỗi tự động khi model trả kèm markdown)."""
    last = None
    msgs = list(messages)
    kw_call = dict(kw)
    kw_call.setdefault("fmt", "json")
    for attempt in range(retries + 1):
        text = chat(model, msgs, **kw_call)
        try:
            return parse_json_loose(text)
        except ValueError:
            last = text[:200]
            if attempt < retries:
                msgs = list(messages) + [
                    {"role": "assistant", "content": text[:600]},
                    {"role": "user", "content": "Phản hồi trên chưa phải JSON hợp lệ. Hãy chỉ trả về đúng 1 JSON object hợp lệ, không thêm chữ nào khác."},
                ]
    raise LLMError(f"Model trả về không phải JSON hợp lệ: {last}")
