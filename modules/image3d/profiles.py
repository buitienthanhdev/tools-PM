"""Preset dựng 3D — dùng chung cho Hub (giao diện/kiểm tra) và service Pixal3D (chạy thật).

Mỗi preset khác nhau ở tham số chạy thật, không chỉ ở nhãn:
- pipeline:     độ phân giải lưới voxel của tầng shape (1024 hoặc 1536 cascade của Pixal3D/TRELLIS.2)
- steps:        số bước lấy mẫu flow-matching ở cả 3 tầng (cấu trúc thưa, shape, texture)
- max_num_tokens: trần token tầng HR (giới hạn VRAM)
- decimation_target: số mặt mục tiêu khi giản lược lưới lúc xuất GLB
- texture_size: cạnh texture PBR được bake (px)
- remesh:       dựng lại topology (o_voxel remesh) trước khi bake. Đo trên cùng input (preset Cân bằng): cạnh hở
                15 977 → 1, pháp tuyến nhất quán, IoU silhouette 0.92 → 0.93, bake 59 s → 12 s — nên bật mặc định
- candidates:   số seed được dựng; chọn bản có silhouette IoU trung bình 4 góc cao nhất (đo được)
- fallback_1024: preset 1536 hết VRAM thì tự chạy lại ở 1024 và ghi rõ vào báo cáo
"""

RENDER_PRESETS = {
    "preview": {
        "label": "Xem nhanh",
        "pipeline": "1024_cascade",
        "steps": 6,
        "max_num_tokens": 32768,
        "decimation_target": 150_000,
        "texture_size": 1024,
        "remesh": True,
        "candidates": 1,
    },
    "balanced": {
        "label": "Cân bằng",
        "pipeline": "1024_cascade",
        "steps": 8,
        "max_num_tokens": 49152,
        "decimation_target": 500_000,
        "texture_size": 2048,
        "remesh": True,
        "candidates": 1,
    },
    "high": {
        "label": "Chất lượng cao",
        "pipeline": "1024_cascade",
        "steps": 12,
        "max_num_tokens": 49152,
        "decimation_target": 1_000_000,
        "texture_size": 4096,
        "remesh": True,
        "candidates": 1,
    },
    "max": {
        "label": "Tối đa",
        "pipeline": "1536_cascade",
        "steps": 16,
        "max_num_tokens": 49152,
        "decimation_target": 1_000_000,
        "texture_size": 4096,
        "remesh": True,
        "candidates": 2,
        "fallback_1024": True,
    },
}

# Tên cũ (job trước bản nâng cấp) → preset mới
ALIASES = {"fast": "balanced", "quality": "high"}

# Giới hạn tuỳ chỉnh người dùng được phép ghi đè lên preset
TEXTURE_SIZES = (1024, 2048, 4096)
FACE_TARGETS = (150_000, 300_000, 500_000, 1_000_000)
MAX_CANDIDATES = 3


def resolve(preset, overrides=None):
    """preset + ghi đè hợp lệ → dict cấu hình chạy. ValueError nếu giá trị ngoài danh sách cho phép."""
    preset = ALIASES.get(preset, preset)
    if preset not in RENDER_PRESETS:
        raise ValueError(f"Preset không hợp lệ: {preset}")
    cfg = dict(RENDER_PRESETS[preset], preset=preset)
    o = overrides or {}
    if o.get("textureSize") not in (None, ""):
        if int(o["textureSize"]) not in TEXTURE_SIZES:
            raise ValueError("Kích thước texture phải là 1024, 2048 hoặc 4096")
        cfg["texture_size"] = int(o["textureSize"])
    if o.get("faceTarget") not in (None, ""):
        if int(o["faceTarget"]) not in FACE_TARGETS:
            raise ValueError("Số mặt mục tiêu không hợp lệ")
        cfg["decimation_target"] = int(o["faceTarget"])
    if o.get("geometry") not in (None, ""):
        if o["geometry"] not in ("1024_cascade", "1536_cascade"):
            raise ValueError("Độ phân giải hình học phải là 1024 hoặc 1536")
        cfg["pipeline"] = o["geometry"]
        cfg["fallback_1024"] = o["geometry"] == "1536_cascade"
    if o.get("remesh") not in (None, ""):
        cfg["remesh"] = bool(o["remesh"])
    if o.get("candidates") not in (None, ""):
        n = int(o["candidates"])
        if not 1 <= n <= MAX_CANDIDATES:
            raise ValueError(f"Số bản dựng thử phải từ 1 đến {MAX_CANDIDATES}")
        cfg["candidates"] = n
    seed = o.get("seed")
    cfg["seed"] = int(seed) if seed not in (None, "") else 42
    if not 0 <= cfg["seed"] < 2**31:
        raise ValueError("Seed phải từ 0 đến 2147483647")
    return cfg
