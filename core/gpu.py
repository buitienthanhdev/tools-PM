"""
Điều phối GPU dùng chung (16 GB không đủ cho Whisper + VoxCPM + Ollama + Real-ESRGAN cùng lúc).

- Mỗi lúc chỉ một tác vụ nặng chạy, tác vụ khác xếp hàng.
- Khi đổi "họ" model (whisper / voxcpm / ollama / esrgan / imageai / easyocr / video),
  giải phóng VRAM của các họ khác → công cụ đang chạy dùng trọn GPU.
- GPU rảnh quá `gpu_idle_release_seconds` (mặc định 30 giây) → nhả mọi model, VRAM về gần 0.
  Lần dùng sau nạp lại model (chậm hơn vài giây ở lượt đầu).
- Admin tắt GPU (`gpu_enabled` = false): họ trong CPU_FAMILIES chạy bằng CPU, họ khác bị từ chối (GpuOff).
  Bật lại không nạp gì trước; model chỉ được nạp khi có lượt dùng.
"""

import threading
import time
from contextlib import contextmanager

import requests

from . import config

_lock = threading.Lock()
_meta = threading.Lock()
_state = {"owner": None, "family": None, "since": None, "waiting": [], "idle_since": None, "released_at": None, "history": [], "on": None}
_evictors = {}  # family -> callable
is_cancelled = None  # core.jobs gán: name -> True nếu tác vụ đã bị huỷ


def register(family, evict_fn):
    _evictors[family] = evict_fn


def _free_cuda():
    try:
        import gc

        import torch

        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
    except Exception:
        pass


def evict_ollama():
    """Bảo Ollama nhả model đang nằm trong VRAM (keep_alive = 0)."""
    base = config.get()["ollama_url"]
    try:
        r = requests.get(f"{base}/api/ps", timeout=3)
        for m in r.json().get("models", []):
            requests.post(
                f"{base}/api/generate",
                json={"model": m["name"], "keep_alive": 0},
                timeout=240,  # Ollama có thể đang bị tạm dừng trong lúc khách phối màu
            )
    except Exception:
        pass


register("ollama", evict_ollama)


class QueueFull(Exception):
    """Hàng đợi GPU đã quá dài — từ chối thay vì để yêu cầu chờ vô hạn."""


class Aborted(Exception):
    """Tác vụ bị huỷ khi còn đang xếp hàng chờ GPU."""


class GpuOff(QueueFull):
    """Admin đã tắt GPU và tác vụ này không chạy được bằng CPU (nơi nào xử lý QueueFull thì xử lý luôn lỗi này)."""

    def __init__(self):
        super().__init__(OFF_MESSAGE)


OFF_MESSAGE = "Quản trị viên đã tắt GPU nên chức năng này tạm ngưng."
CPU_FAMILIES = {"whisper", "easyocr", "imageai"}


def enabled():
    return config.get().get("gpu_enabled", True) is not False


def _refused(family):
    return family not in CPU_FAMILIES and not enabled()


def _sync_mode():
    """Gọi khi đang giữ _lock: công tắc vừa đổi thì bỏ model nạp ở chế độ cũ (GPU ↔ CPU)."""
    on = enabled()
    with _meta:
        changed = _state["on"] not in (None, on)
        _state["on"] = on
    if changed:
        _evict_all(keep="ollama" if on else None)  # bật lại thì Ollama không giữ gì của Hub, không cần đụng


def set_enabled(on):
    """Bật/tắt GPU cho mọi dịch vụ. Tắt: tác vụ đang chạy làm nốt rồi nhả hết VRAM; bật: không nạp gì."""
    with _meta:
        if _state["on"] is None:
            _state["on"] = enabled()
    config.save("gpu_enabled", bool(on))

    def work():
        with _lock:
            _sync_mode()

    threading.Thread(target=work, name="gpu-switch", daemon=True).start()


def _evict_all(keep=None):
    for fam, fn in list(_evictors.items()):
        if fam != keep:
            try:
                fn()
            except Exception as e:
                print(f"[gpu] evict {fam} lỗi: {e}")
    _free_cuda()


def release(reason="manual"):
    """Nhả mọi model khỏi VRAM ngay nếu GPU đang rảnh. Trả False nếu đang có tác vụ chạy."""
    if not _lock.acquire(blocking=False):
        return False
    try:
        with _meta:
            fam = _state["family"]
        _evict_all()
        with _meta:
            _state.update(family=None, idle_since=None, released_at=time.time())
        print(f"[gpu] đã nhả VRAM ({reason}; họ trước: {fam or 'không'})")
        return True
    finally:
        _lock.release()


def _idle_seconds():
    try:
        return int(config.get().get("gpu_idle_release_seconds", 30))
    except Exception:
        return 300


def _reaper():
    while True:
        time.sleep(5)
        limit = _idle_seconds()
        with _meta:
            idle_since, fam = _state["idle_since"], _state["family"]
        if limit > 0 and fam and idle_since and time.time() - idle_since >= limit:
            release(f"rảnh {limit}s")


_reaper_started = threading.Event()


def _ensure_reaper():
    if not _reaper_started.is_set():
        with _meta:
            if _reaper_started.is_set():
                return
            _reaper_started.set()
        threading.Thread(target=_reaper, name="gpu-idle-reaper", daemon=True).start()


@contextmanager
def task(name, family, on_wait=None, should_abort=None):
    """with gpu.task("whisper:abc", "whisper"): ... — xếp hàng rồi chạy độc quyền.
    should_abort(): trả True để rời hàng đợi (raise Aborted) — kiểm tra mỗi giây trong lúc chờ."""
    if _refused(family):
        raise GpuOff()
    _ensure_reaper()
    with _meta:
        try:
            cap = int(config.get().get("gpu_max_waiting", 20))
        except Exception:
            cap = 20
        if cap > 0 and len(_state["waiting"]) >= cap:
            raise QueueFull(f"Hàng đợi GPU đang đầy ({len(_state['waiting'])} tác vụ chờ). Thử lại sau ít phút.")
        _state["waiting"].append(name)
        pos = len(_state["waiting"])
    if on_wait and (_lock.locked() or pos > 1):
        try:
            on_wait(pos - 1 + (1 if _lock.locked() else 0))
        except Exception:
            pass

    def leave():
        with _meta:
            if name in _state["waiting"]:
                _state["waiting"].remove(name)

    while not _lock.acquire(timeout=1):
        if _refused(family):
            leave()
            raise GpuOff()
        if (should_abort and should_abort()) or (is_cancelled and is_cancelled(name)):
            leave()
            raise Aborted(name)
    if _refused(family):
        _lock.release()
        leave()
        raise GpuOff()
    try:
        _sync_mode()
        with _meta:
            if name in _state["waiting"]:
                _state["waiting"].remove(name)
            prev = _state["family"]
            _state.update(owner=name, family=family, since=time.time(), idle_since=None)
        if prev and prev != family:
            _evict_all(keep=family)
        yield
    finally:
        with _meta:
            ended = time.time()
            started = _state.get("since") or ended
            _state["history"] = ([{
                "owner": name,
                "family": family,
                "started_at": started,
                "ended_at": ended,
                "duration_s": round(max(0.0, ended - started), 1),
            }] + _state.get("history", []))[:20]
            _state.update(owner=None, since=None, idle_since=ended)
        _free_cuda()
        _lock.release()


def status():
    with _meta:
        busy = _state["owner"] is not None
        return {
            "enabled": enabled(),
            "busy": busy,
            "owner": _state["owner"],
            "family": _state["family"],
            "running_seconds": round(time.time() - _state["since"], 1) if busy else 0,
            "waiting": len(_state["waiting"]),
            "waiting_list": list(_state["waiting"]),
            "history": list(_state.get("history", [])),
            "idle_release_seconds": _idle_seconds(),
            "release_in": (max(0, round(_idle_seconds() - (time.time() - _state["idle_since"])))
                           if not busy and _state["family"] and _state["idle_since"] and _idle_seconds() > 0 else None),
        }
