"""Cấu hình "5 phút chuyện thế giới": mặc định → khoá "worldview" trong data/config.json → biến môi trường
PM_WORLDVIEW / PM_MODEL_WORLDVIEW."""

import os

from core import config as hubcfg

DEFAULTS = {
    "enabled": False,  # tắt mặc định; deploy script bật sau khi kiểm tra
    "model": "",  # trống = dùng model của Pháp luật (models.legal)
    "num_ctx": 16384,  # ~26k ký tự bằng chứng + câu trả lời ~4k token
    "num_predict": 4096,
    "max_input_chars": 3000,  # câu hỏi / vấn đề người dùng nhập
    "max_evidence_chars": 26000,  # tổng bằng chứng (last30days + tin tức + Lemmy) đưa vào ngữ cảnh AI
    "max_jobs_per_user": 0,  # 0 = không giới hạn cho AI / Bot / Người dùng
    # Nguồn của engine last30days. Không cần khoá API: reddit (máy chủ có thể bị Reddit chặn IP → tự bỏ qua),
    # hackernews, polymarket, github. Thêm nguồn có khoá (x, youtube...) cần cấu hình riêng cho engine.
    "sources": "reddit,hackernews,polymarket",
    "depth": "",  # "" = mặc định, "quick" = nhanh hơn/ít kết quả hơn, "deep" = kỹ hơn/chậm hơn
    "engine_timeout": 240,  # giây
    "news": True,  # Google News RSS (tiếng Anh + tiếng Việt), 30 ngày
    "lemmy": True,  # thảo luận cộng đồng kiểu Reddit trên lemmy.world
    "data_dir": "",  # trống = <PM_DATA_DIR>/worldview (HOME riêng cho engine: cache, cấu hình)
}


def get():
    cfg = dict(DEFAULTS)
    cfg.update(hubcfg.get().get("worldview") or {})
    if os.environ.get("PM_WORLDVIEW"):
        cfg["enabled"] = os.environ["PM_WORLDVIEW"] == "1"
    if os.environ.get("PM_MODEL_WORLDVIEW"):
        cfg["model"] = os.environ["PM_MODEL_WORLDVIEW"]
    if not cfg["model"]:
        cfg["model"] = hubcfg.model("legal")
    if not cfg["data_dir"]:
        cfg["data_dir"] = os.path.join(hubcfg.DATA_DIR, "worldview")
    return cfg
