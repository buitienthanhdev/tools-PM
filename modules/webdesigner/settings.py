"""Cấu hình Web Designer: mặc định → khoá "webdesigner" trong data/config.json → biến môi trường
PM_WEBDESIGNER / PM_MODEL_WEBDESIGNER."""

import os

from core import config as hubcfg

DEFAULTS = {
    "enabled": False,  # tắt mặc định; deploy script bật sau khi kiểm tra
    "model": "",  # trống = model của Pháp luật (models.legal); BẮT BUỘC có khả năng đọc ảnh (vision)
    "num_ctx": 16384,
    "num_predict": 6144,  # mỗi phần trang là một đoạn HTML
    "max_sections": 12,  # số phần trang tối đa được dựng (phần thừa gộp vào phần cuối)
    "max_assets": 40,
    "asset_max_mb": 6,
    "assets_total_mb": 40,
    "max_page_px": 14000,  # chiều cao trang tối đa được chụp/dựng (px CSS)
    "page_timeout": 45,  # giây
    "max_jobs_per_user": 0,  # 0 = không giới hạn cho AI / Bot / Người dùng
    "retention_days": 14,
    "browser_channel": "chrome",  # "" = Chromium đi kèm Playwright
    "data_dir": "",  # trống = <PM_DATA_DIR>/webdesigner
}


def get():
    cfg = dict(DEFAULTS)
    cfg.update(hubcfg.get().get("webdesigner") or {})
    if os.environ.get("PM_WEBDESIGNER"):
        cfg["enabled"] = os.environ["PM_WEBDESIGNER"] == "1"
    if os.environ.get("PM_MODEL_WEBDESIGNER"):
        cfg["model"] = os.environ["PM_MODEL_WEBDESIGNER"]
    if not cfg["model"]:
        cfg["model"] = hubcfg.model("legal")
    if not cfg["data_dir"]:
        cfg["data_dir"] = os.path.join(hubcfg.DATA_DIR, "webdesigner")
    return cfg
