"""Cấu hình Trading AI: mặc định → khoá "trading" trong data/config.json → biến môi trường PM_TRADING / PM_MODEL_TRADING."""

import os

from core import config as hubcfg

DEFAULTS = {
    "enabled": False,  # tắt mặc định; deploy script bật sau khi kiểm tra
    "model": "",  # trống = dùng model của Pháp luật (models.legal)
    "num_ctx": 32768,
    "num_predict": 4096,
    "max_reference_chars": 40000,  # tổng ký tự tài liệu tham khảo của skill đưa vào ngữ cảnh
    "max_input_chars": 20000,  # dữ liệu người dùng dán vào (giá, danh mục, nhật ký lệnh...)
    "max_jobs_per_user": 0,  # 0 = không giới hạn cho AI / Bot / Người dùng
}


def get():
    cfg = dict(DEFAULTS)
    cfg.update(hubcfg.get().get("trading") or {})
    if os.environ.get("PM_TRADING"):
        cfg["enabled"] = os.environ["PM_TRADING"] == "1"
    if os.environ.get("PM_MODEL_TRADING"):
        cfg["model"] = os.environ["PM_MODEL_TRADING"]
    if not cfg["model"]:
        cfg["model"] = hubcfg.model("legal")
    return cfg
