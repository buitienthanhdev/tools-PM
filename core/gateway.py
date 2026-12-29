"""Model Gateway: một cửa gọi model cho AI local (Ollama) và model cloud (OpenAI-compatible hoặc Anthropic).

Model cloud mang tên "cloud:<nhà cung cấp>/<tên model>" và đi qua đúng các hàm của core/llm.py, nên mọi tính năng
(chat, lập kế hoạch, pháp luật, CV…) dùng được cloud mà không phải sửa. Cấu hình ở data/config.json → "gateway"
(trang Quản trị › AI & Gateway):

  mode: "local"  — chỉ dùng Ollama (mặc định, chưa có API key)
        "hybrid" — Ollama trước; câu quá dài, GPU đang có hàng chờ hoặc local lỗi thì sang cloud
        "cloud"  — cloud trước; cloud lỗi hoặc hết hạn mức thì quay về Ollama
  providers: {"<id>": {"kind": "openai" | "anthropic", "base_url": "...", "api_key": "...", "label": "..."}}
  cloud_model: "cloud:<id>/<model>"
  daily_token_limit: trần token cloud mỗi ngày (vượt thì tự quay về local), 0 = không giới hạn

"openai" dùng được cho mọi API kiểu OpenAI: OpenAI, OpenRouter, Groq, DeepSeek, Together, Gemini
(https://generativelanguage.googleapis.com/v1beta/openai)…
"""

import json
import os
import time
from datetime import datetime

import requests

from . import config, llm_usage

PREFIX = "cloud:"
KINDS = ("openai", "anthropic")
BASE_URLS = {"openai": "https://api.openai.com/v1", "anthropic": "https://api.anthropic.com"}
MODES = ("local", "hybrid", "cloud")
DEFAULTS = {"mode": "local", "providers": {}, "cloud_model": "", "daily_token_limit": 2_000_000,
            "heavy_chars": 24000, "busy_waiting": 2}
ANTHROPIC_VERSION = "2023-06-01"


class GatewayError(RuntimeError):
    """Lỗi gọi model cloud, thông điệp hiển thị được cho người dùng."""


def settings() -> dict:
    g = dict(DEFAULTS)
    g.update(config.get().get("gateway") or {})
    if g.get("mode") not in MODES:
        g["mode"] = "local"
    provs = {}
    for pid, p in (g.get("providers") or {}).items():
        if isinstance(p, dict) and p.get("kind") in KINDS:
            provs[str(pid)] = {**p, "base_url": (p.get("base_url") or BASE_URLS[p["kind"]]).rstrip("/")}
    g["providers"] = provs
    return g


def is_cloud(model) -> bool:
    return isinstance(model, str) and model.startswith(PREFIX)


def split(model):
    """'cloud:openai/gpt-4.1-mini' → ('openai', 'gpt-4.1-mini')."""
    pid, _, name = model[len(PREFIX):].partition("/")
    return pid, name


def tokens_today() -> int:
    midnight = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
    return llm_usage.tokens_since(midnight, PREFIX + "%")


def available(model=None):
    """(True, "") nếu gọi được model cloud này (mặc định: cloud_model trong cấu hình), ngược lại (False, lý do)."""
    g = settings()
    model = model or g.get("cloud_model") or ""
    if not is_cloud(model):
        return False, "Chưa chọn model cloud."
    pid, name = split(model)
    p = g["providers"].get(pid)
    if not p or not name:
        return False, f"Chưa cấu hình nhà cung cấp `{pid}`."
    if not str(p.get("api_key") or "").strip():
        return False, f"Nhà cung cấp `{pid}` chưa có API key."
    limit = int(g.get("daily_token_limit") or 0)
    if limit and tokens_today() >= limit:
        return False, f"Đã dùng hết hạn mức {limit:,} token cloud hôm nay."
    return True, ""


def cloud_model():
    """Model cloud đang dùng được (đủ cấu hình, còn hạn mức), hoặc None."""
    g = settings()
    ok, _ = available(g.get("cloud_model"))
    return g["cloud_model"] if ok else None


def status(model) -> dict:
    ok, why = available(model)
    return {"ok": ok, "model": model, **({} if ok else {"error": why})}


def route(model, messages):
    """Model thực sự gọi cho lượt này theo chế độ của gateway (không đổi gì khi mode = local)."""
    g = settings()
    if is_cloud(model):
        return model
    if g["mode"] == "local":
        return model
    cm = cloud_model()
    if not cm:
        return model
    if g["mode"] == "cloud":
        return cm
    chars = sum(len(str(m.get("content") or "")) for m in messages or [] if isinstance(m, dict))
    if chars > int(g.get("heavy_chars") or 0) > 0:
        return cm
    try:
        from . import gpu

        if len(gpu._state["waiting"]) >= int(g.get("busy_waiting") or 0) > 0:
            return cm
    except Exception:
        pass
    return model


def backup(model):
    """Model dự phòng khi `model` lỗi: local lỗi → cloud (hybrid/cloud); cloud lỗi → None (llm tự chọn local)."""
    if is_cloud(model):
        return None
    return cloud_model() if settings()["mode"] != "local" else None


# ── Chuyển định dạng tin nhắn (Ollama → nhà cung cấp) ─────────────
def _openai_messages(messages):
    out = []
    for m in messages:
        imgs = m.get("images") or []
        if imgs:
            parts = [{"type": "text", "text": str(m.get("content") or "")}]
            parts += [{"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b}"}} for b in imgs]
            out.append({"role": m["role"], "content": parts})
        else:
            out.append({"role": m["role"], "content": str(m.get("content") or "")})
    return out


def _anthropic_messages(messages):
    system, out = [], []
    for m in messages:
        if m.get("role") == "system":
            system.append(str(m.get("content") or ""))
            continue
        role = "assistant" if m.get("role") == "assistant" else "user"
        parts = [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": b}} for b in m.get("images") or []]
        text = str(m.get("content") or "")
        if text or not parts:
            parts.append({"type": "text", "text": text or "(trống)"})
        if out and out[-1]["role"] == role:  # API cần user/assistant xen kẽ: gộp tin liền nhau cùng vai
            out[-1]["content"].extend(parts)
        else:
            out.append({"role": role, "content": parts})
    if not out or out[0]["role"] != "user":
        out.insert(0, {"role": "user", "content": [{"type": "text", "text": "(tiếp tục)"}]})
    return "\n\n".join(system), out


def _request(p, model_name, messages, *, fmt, temperature, num_predict, stream):
    if p["kind"] == "anthropic":
        system, msgs = _anthropic_messages(messages)
        body = {"model": model_name, "messages": msgs, "max_tokens": num_predict, "temperature": temperature, "stream": stream}
        if system:
            body["system"] = system
        headers = {"x-api-key": p["api_key"], "anthropic-version": ANTHROPIC_VERSION, "content-type": "application/json"}
        return f"{p['base_url']}/v1/messages", headers, body
    body = {"model": model_name, "messages": _openai_messages(messages), "max_tokens": num_predict,
            "temperature": temperature, "stream": stream}
    if fmt:
        body["response_format"] = {"type": "json_object"}
    if stream:
        body["stream_options"] = {"include_usage": True}
    headers = {"Authorization": f"Bearer {p['api_key']}", "Content-Type": "application/json"}
    return f"{p['base_url']}/chat/completions", headers, body


def _post(url, headers, body, timeout, stream):
    try:
        r = requests.post(url, headers=headers, json=body, timeout=(15, timeout), stream=stream)
        if r.status_code == 400 and ("response_format" in body or "stream_options" in body):
            r.close()  # API kiểu OpenAI không hỗ trợ tham số phụ: gọi lại không có
            body = {k: v for k, v in body.items() if k not in ("response_format", "stream_options")}
            r = requests.post(url, headers=headers, json=body, timeout=(15, timeout), stream=stream)
    except requests.Timeout:
        raise GatewayError(f"Model cloud trả lời quá {timeout}s") from None
    except requests.RequestException as e:
        raise GatewayError(f"Không gọi được model cloud: {type(e).__name__}") from None
    if r.status_code != 200:
        detail = r.text[:200]
        r.close()
        if r.status_code in (401, 403):
            raise GatewayError(f"API key cloud bị từ chối (HTTP {r.status_code}).")
        if r.status_code == 429:
            raise GatewayError("Model cloud đang giới hạn tốc độ hoặc hết hạn mức tài khoản (HTTP 429).")
        raise GatewayError(f"Model cloud lỗi HTTP {r.status_code}: {detail}")
    return r


def chat(model, messages, *, fmt=None, temperature=0.2, num_predict=4096, timeout=300,
         on_token=None, cancel_event=None, **_ignored) -> str:
    """Gọi model cloud. on_token: nhận từng mẩu chữ (stream). Ghi số token vào llm_usage như cuộc gọi Ollama."""
    ok, why = available(model)
    if not ok:
        raise GatewayError(why)
    pid, name = split(model)
    p = settings()["providers"][pid]
    stream = on_token is not None
    url, headers, body = _request(p, name, messages, fmt=fmt, temperature=temperature,
                                  num_predict=min(int(num_predict or 4096), 16384), stream=stream)
    r = _post(url, headers, body, timeout, stream)
    if not stream:
        data = r.json()
        if p["kind"] == "anthropic":
            text = "".join(b.get("text", "") for b in data.get("content") or [] if b.get("type") == "text")
            u, cut = data.get("usage") or {}, data.get("stop_reason") == "max_tokens"
            pt, ct = u.get("input_tokens"), u.get("output_tokens")
        else:
            ch = (data.get("choices") or [{}])[0]
            text = (ch.get("message") or {}).get("content") or ""
            u, cut = data.get("usage") or {}, ch.get("finish_reason") == "length"
            pt, ct = u.get("prompt_tokens"), u.get("completion_tokens")
        llm_usage.note_tokens({"prompt_eval_count": pt or 0, "eval_count": ct or 0})
        if not text.strip():
            raise GatewayError("Model cloud không trả về nội dung")
        if cut:
            raise GatewayError("Câu trả lời bị cắt giữa chừng (quá dài)")
        return text.strip()

    chunks, pt, ct = [], 0, 0
    try:
        for line in r.iter_lines(decode_unicode=True):
            if cancel_event is not None and cancel_event.is_set():
                break
            if not line or not line.startswith("data:"):
                continue
            raw = line[5:].strip()
            if raw == "[DONE]":
                break
            try:
                ev = json.loads(raw)
            except json.JSONDecodeError:
                continue
            piece = ""
            if p["kind"] == "anthropic":
                t = ev.get("type")
                if t == "content_block_delta":
                    piece = (ev.get("delta") or {}).get("text") or ""
                elif t == "message_start":
                    pt = ((ev.get("message") or {}).get("usage") or {}).get("input_tokens") or pt
                elif t == "message_delta":
                    ct = (ev.get("usage") or {}).get("output_tokens") or ct
            else:
                if ev.get("usage"):
                    pt, ct = ev["usage"].get("prompt_tokens") or pt, ev["usage"].get("completion_tokens") or ct
                ch = (ev.get("choices") or [{}])[0] if ev.get("choices") else {}
                piece = (ch.get("delta") or {}).get("content") or ""
            if piece:
                chunks.append(piece)
                on_token(piece)
    finally:
        r.close()
    llm_usage.note_tokens({"prompt_eval_count": pt, "eval_count": ct})
    text = "".join(chunks).strip()
    if not text and not (cancel_event is not None and cancel_event.is_set()):
        raise GatewayError("Model cloud không trả về nội dung")
    return text


# ── Quản trị ─────────────────────────────────────────────────────
def mask(key: str) -> str:
    key = str(key or "")
    return "" if not key else ("•" * 8 + key[-4:] if len(key) > 8 else "•" * len(key))


def public() -> dict:
    """Cấu hình cho trang quản trị: không bao giờ trả API key thật."""
    g = settings()
    return {"mode": g["mode"], "cloud_model": g["cloud_model"], "daily_token_limit": g["daily_token_limit"],
            "heavy_chars": g["heavy_chars"], "busy_waiting": g["busy_waiting"],
            "providers": {pid: {"kind": p["kind"], "base_url": p["base_url"], "label": p.get("label") or pid,
                                "api_key": mask(p.get("api_key"))} for pid, p in g["providers"].items()},
            "tokens_today": tokens_today(), "active": cloud_model(), "why": available()[1]}


def save(data: dict) -> dict:
    """Lưu cấu hình từ trang quản trị vào data/config.json. API key để trống hoặc còn dạng ••• thì giữ key cũ."""
    old = settings()["providers"]
    provs = {}
    for pid, p in (data.get("providers") or {}).items():
        pid = "".join(ch for ch in str(pid).lower() if ch.isalnum() or ch in "-_")[:30]
        if not pid or not isinstance(p, dict) or p.get("kind") not in KINDS:
            continue
        key = str(p.get("api_key") or "").strip()
        if not key or "•" in key:
            key = (old.get(pid) or {}).get("api_key", "")
        base = str(p.get("base_url") or "").strip().rstrip("/")
        if base and not base.startswith("https://") and not base.startswith("http://127.0.0.1") and not base.startswith("http://localhost"):
            raise ValueError("Địa chỉ API phải là https:// (hoặc http://localhost cho máy chủ nội bộ).")
        provs[pid] = {"kind": p["kind"], "base_url": base or BASE_URLS[p["kind"]], "api_key": key,
                      "label": str(p.get("label") or pid)[:40]}
    mode = data.get("mode") if data.get("mode") in MODES else "local"
    cm = str(data.get("cloud_model") or "").strip()
    if cm and not is_cloud(cm):
        cm = PREFIX + cm
    if cm and split(cm)[0] not in provs:
        raise ValueError("Model cloud phải thuộc một nhà cung cấp đã khai báo (dạng nhà-cung-cấp/tên-model).")
    g = {"mode": mode, "providers": provs, "cloud_model": cm,
         "daily_token_limit": max(0, int(data.get("daily_token_limit") or 0)),
         "heavy_chars": max(0, int(data.get("heavy_chars") or 0)), "busy_waiting": max(0, int(data.get("busy_waiting") or 0))}
    try:
        with open(config.CONFIG_PATH, encoding="utf-8") as f:
            cfg = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        cfg = {}
    cfg["gateway"] = g
    tmp = config.CONFIG_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    os.replace(tmp, config.CONFIG_PATH)
    config.reload()
    return public()


def test(model=None) -> dict:
    """Gọi thử model cloud một câu ngắn; trả {ok, model, ms, reply|error}. Model local chỉ hỏi phiên bản Ollama, không nạp lên GPU."""
    model = model or settings().get("cloud_model")
    from . import llm

    t0 = time.time()
    if model and not is_cloud(model):
        try:
            r = requests.get(f"{config.get()['ollama_url']}/api/version", timeout=4)
            r.raise_for_status()
            return {"ok": True, "model": model, "ms": int((time.time() - t0) * 1000), "reply": f"Ollama {r.json().get('version', '')}"}
        except (requests.RequestException, ValueError) as e:
            return {"ok": False, "model": model, "error": f"Ollama không trả lời: {e}"}
    try:
        reply = llm._chat_one(model, [{"role": "user", "content": "Trả lời đúng một từ: OK"}], num_predict=16, timeout=60,
                              name="gateway-test")
        return {"ok": True, "model": model, "ms": int((time.time() - t0) * 1000), "reply": reply[:60]}
    except (GatewayError, llm.LLMError) as e:
        return {"ok": False, "model": model, "error": str(e)}
