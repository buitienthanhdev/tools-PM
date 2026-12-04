"""Cấu hình Image 3D: mặc định → khoá "image3d" trong data/config.json → biến môi trường PM_IMAGE3D."""

import os

from core import config as hubcfg

_TOOLS = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))  # thư mục chứa venvs/

DEFAULTS = {
    "enabled": False,  # tắt mặc định; deploy script bật sau khi kiểm tra
    # venv có torch CUDA (dùng chung với Video Workspace: torch cu130 chạy được RTX 50xx)
    "python": os.path.join(_TOOLS, "venvs", "video", "Scripts", "python.exe"),
    # facebook/VGGT-1B (CHỈ phi thương mại). Bản thương mại: facebook/VGGT-1B-Commercial (cần xin quyền trên Hugging Face)
    "weights": os.path.join(_TOOLS, "venvs", "image3d-models", "VGGT-1B.pt"),
    "max_images": 32,
    "max_image_mb": 25,
    "conf_pct": 50,  # bỏ % điểm có độ tin cậy thấp nhất
    "timeout": 900,  # giây
    "max_jobs_per_user": 1,
    "retention_days": 14,
    "data_dir": "",  # trống = <PM_DATA_DIR>/image3d
}


def get():
    cfg = dict(DEFAULTS)
    cfg.update(hubcfg.get().get("image3d") or {})
    if os.environ.get("PM_IMAGE3D"):
        cfg["enabled"] = os.environ["PM_IMAGE3D"] == "1"
    if not cfg["data_dir"]:
        cfg["data_dir"] = os.path.join(hubcfg.DATA_DIR, "image3d")
    return cfg
