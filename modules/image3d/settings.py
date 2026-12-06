"""Cấu hình Image 3D và Pixal3D standalone service."""

import os

from core import config as hubcfg

DEFAULTS = {
    "enabled": False,
    "service_url": os.environ.get("PM_IMAGE3D_SERVICE_URL", "http://127.0.0.1:8191"),
    "min_images": 1,
    "max_images": 1,
    "max_image_mb": 25,
    "timeout": 3600,
    "max_jobs_per_user": 1,
    "retention_days": 14,
    "data_dir": "",
}


def get():
    cfg = dict(DEFAULTS)
    cfg.update({k: v for k, v in (hubcfg.get().get("image3d") or {}).items() if v is not None})
    cfg["min_images"] = 1
    cfg["max_images"] = 1
    if os.environ.get("PM_IMAGE3D"):
        cfg["enabled"] = os.environ["PM_IMAGE3D"] == "1"
    if not cfg["data_dir"]:
        cfg["data_dir"] = os.path.join(hubcfg.DATA_DIR, "image3d")
    return cfg
