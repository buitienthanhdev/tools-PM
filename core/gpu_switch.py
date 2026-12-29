"""Công tắc GPU của trang quản trị: chức năng nào còn chạy được khi admin tắt GPU, và chặn API của chức năng không chạy được.

Chạy được bằng CPU (chậm hơn): Whisper, OCR, các công cụ AI ảnh ONNX (tách nền, khử nhiễu, khuôn mặt…).
Bắt buộc GPU: VoxCPM, video, Real-ESRGAN, model Ollama (trừ khi có model cloud dự phòng trong Model Gateway)."""

import re

from flask import jsonify, request

from core import gateway, gpu

MODULE_NEEDS = {
    "voxcpm": "voxcpm", "video": "video",
    "chat": "llm", "studio": "llm", "legal": "llm", "reviewingcv": "llm", "trading": "llm", "worldview": "llm", "webdesigner": "llm",
}
# API bắt đầu công việc mới. Xem, tải, huỷ, xoá kết quả cũ không bị chặn.
_RULES = [(re.compile(p), need) for p, need in (
    (r"/api/voxcpm/generate|/api/voice/speak", "voxcpm"),
    (r"/api/video/(uploads(/[^/]+(/complete)?)?|jobs)", "video"),
    (r"/api/image/process", "esrgan"),
    (r"/api/legal/admin/(laws|reindex)", "embed"),
    (r"/api/legal/(chat|review-doc)|/api/cv/(review|evaluate)|/api/(trading|worldview)/ask|/api/speech/summarize", "llm"),
    (r"/api/webdesigner/jobs(/[^/]+/sections/\d+)?", "llm"),
    (r"/api/workspace/conversations/[^/]+/(messages|stream)|/api/ai/agent|/v1/chat/completions", "llm"),
)]


def features():
    on = gpu.enabled()
    return {"voxcpm": on, "video": on, "esrgan": on, "embed": on, "llm": on or gateway.backup(None) is not None}


def public():
    f = features()
    return {"enabled": gpu.enabled(), "off": [k for k, ok in f.items() if not ok],
            "off_modules": [m for m, need in MODULE_NEEDS.items() if not f[need]]}


def guard():
    if request.method not in ("POST", "PUT") or gpu.enabled():
        return None
    path = request.path.rstrip("/")
    for rx, need in _RULES:
        if rx.fullmatch(path) and not features()[need]:
            return jsonify({"error": gpu.OFF_MESSAGE, "code": "gpu_off"}), 503
    return None
