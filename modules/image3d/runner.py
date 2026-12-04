"""Chạy VGGT (facebookresearch/vggt) cho một job Image 3D — chạy trong venv GPU riêng (mặc định venvs/video, torch cu130),
KHÔNG import từ Hub. Gọi: python -I runner.py <job_dir> <weights.pt> <vendor_dir> <conf_pct> <mode>

Đọc <job_dir>/images/*, ghi:
  scene.ply      — đám mây điểm màu (binary PLY), mở được bằng MeshLab / CloudCompare / Blender
  preview.bin    — tối đa PREVIEW điểm cho trình xem web: float32 xyz * n rồi uint8 rgb * n
  depth/NN.jpg   — bản đồ độ sâu tô màu cho từng ảnh
  cameras.json   — extrinsic (OpenCV, world→cam) + intrinsic từng ảnh
  result.json    — tóm tắt
Tiến độ in ra stdout dạng "@@ <stage> <thông điệp>".
"""

import glob
import json
import os
import sys
import time
import types

PREVIEW = 400_000
MAX_PLY = 3_000_000


def say(stage, msg):
    print(f"@@ {stage} {msg}", flush=True)


def write_ply(path, xyz, rgb):
    import numpy as np

    n = len(xyz)
    rec = np.empty(n, dtype=[("x", "<f4"), ("y", "<f4"), ("z", "<f4"), ("r", "u1"), ("g", "u1"), ("b", "u1")])
    rec["x"], rec["y"], rec["z"] = xyz[:, 0], xyz[:, 1], xyz[:, 2]
    rec["r"], rec["g"], rec["b"] = rgb[:, 0], rgb[:, 1], rgb[:, 2]
    head = ("ply\nformat binary_little_endian 1.0\ncomment PM Tools Image 3D (VGGT)\n"
            f"element vertex {n}\nproperty float x\nproperty float y\nproperty float z\n"
            "property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n")
    with open(path, "wb") as f:
        f.write(head.encode("ascii"))
        f.write(rec.tobytes())


def main():
    job, weights, vendor, conf_pct, mode = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), sys.argv[5]
    # VGGT chỉ dùng huggingface_hub cho from_pretrained; ta nạp trọng số trực tiếp nên thay bằng lớp rỗng
    hub = types.ModuleType("huggingface_hub")
    hub.PyTorchModelHubMixin = type("PyTorchModelHubMixin", (), {"__init_subclass__": classmethod(lambda cls, **kw: None)})
    sys.modules.setdefault("huggingface_hub", hub)
    sys.path.insert(0, vendor)

    import numpy as np
    import torch
    from PIL import Image
    from vggt.models.vggt import VGGT
    from vggt.utils.geometry import unproject_depth_map_to_point_map
    from vggt.utils.load_fn import load_and_preprocess_images
    from vggt.utils.pose_enc import pose_encoding_to_extri_intri

    t0 = time.time()
    paths = sorted(glob.glob(os.path.join(job, "images", "*")))
    if not paths:
        raise SystemExit("Không có ảnh")
    if not torch.cuda.is_available():
        raise SystemExit("Không thấy GPU CUDA")
    dev = "cuda"
    dtype = torch.bfloat16 if torch.cuda.get_device_capability()[0] >= 8 else torch.float16

    say("load", "Nạp model VGGT-1B lên GPU")
    model = VGGT()
    model.load_state_dict(torch.load(weights, map_location="cpu", weights_only=True))
    model.eval().to(dev)
    t_load = time.time() - t0

    say("infer", f"Dựng 3D từ {len(paths)} ảnh")
    images = load_and_preprocess_images(paths, mode=mode).to(dev)
    with torch.no_grad(), torch.autocast(device_type="cuda", dtype=dtype):
        pred = model(images)
    extrinsic, intrinsic = pose_encoding_to_extri_intri(pred["pose_enc"], images.shape[-2:])
    depth = pred["depth"][0].float().cpu().numpy()  # S,H,W,1
    conf = pred["depth_conf"][0].float().cpu().numpy()  # S,H,W
    extr = extrinsic[0].float().cpu().numpy()
    intr = intrinsic[0].float().cpu().numpy()
    imgs = images.float().cpu().numpy().transpose(0, 2, 3, 1)  # S,H,W,3 trong [0,1]
    peak = torch.cuda.max_memory_allocated() / 2**30
    del pred, model
    torch.cuda.empty_cache()
    t_inf = time.time() - t0 - t_load

    say("export", "Xuất đám mây điểm")
    pts = unproject_depth_map_to_point_map(depth, extr, intr)  # S,H,W,3
    cflat = conf.reshape(-1)
    thr = max(np.percentile(cflat, conf_pct) if conf_pct > 0 else 0.0, 1e-5)
    keep = (cflat >= thr) & np.isfinite(pts.reshape(-1, 3)).all(1)
    xyz = pts.reshape(-1, 3)[keep].astype(np.float32)
    rgb = (imgs.reshape(-1, 3)[keep] * 255).clip(0, 255).astype(np.uint8)
    rng = np.random.default_rng(0)
    if len(xyz) > MAX_PLY:
        sel = rng.choice(len(xyz), MAX_PLY, replace=False)
        xyz, rgb = xyz[sel], rgb[sel]
    write_ply(os.path.join(job, "scene.ply"), xyz, rgb)
    sel = rng.choice(len(xyz), min(PREVIEW, len(xyz)), replace=False) if len(xyz) else np.zeros(0, int)
    with open(os.path.join(job, "preview.bin"), "wb") as f:
        f.write(xyz[sel].tobytes())
        f.write(rgb[sel].tobytes())

    os.makedirs(os.path.join(job, "depth"), exist_ok=True)
    stops = np.array([[13, 8, 135], [126, 3, 168], [204, 71, 120], [248, 149, 64], [240, 249, 33]], np.float32)  # plasma
    for i in range(len(depth)):
        d = depth[i, ..., 0]
        lo, hi = np.percentile(d, 2), np.percentile(d, 98)
        t = 1 - np.clip((d - lo) / max(hi - lo, 1e-6), 0, 1)  # gần = sáng
        x = t * (len(stops) - 1)
        k = np.minimum(x.astype(int), len(stops) - 2)
        f = (x - k)[..., None]
        col = stops[k] * (1 - f) + stops[k + 1] * f
        Image.fromarray(col.astype(np.uint8)).save(os.path.join(job, "depth", f"{i + 1:02d}.jpg"), quality=85)

    cams = [{"name": os.path.basename(p), "extrinsic": extr[i].round(6).tolist(), "intrinsic": intr[i].round(4).tolist()}
            for i, p in enumerate(paths)]
    with open(os.path.join(job, "cameras.json"), "w", encoding="utf-8") as f:
        json.dump({"convention": "OpenCV, extrinsic = world-to-camera [R|t], ảnh đã resize theo VGGT",
                   "size": [int(images.shape[-1]), int(images.shape[-2])], "cameras": cams}, f, ensure_ascii=False)
    res = {"images": len(paths), "points": int(len(xyz)), "preview": int(len(sel)), "size": [int(images.shape[-1]), int(images.shape[-2])],
           "loadSec": round(t_load, 1), "inferSec": round(t_inf, 1), "totalSec": round(time.time() - t0, 1),
           "peakGB": round(peak, 1), "dtype": str(dtype).replace("torch.", ""), "confPct": conf_pct,
           "camCenters": [(-extr[i][:, :3].T @ extr[i][:, 3]).round(5).tolist() for i in range(len(paths))]}
    with open(os.path.join(job, "result.json"), "w", encoding="utf-8") as f:
        json.dump(res, f)
    say("done", f"{res['points']} điểm trong {res['totalSec']}s")


if __name__ == "__main__":
    main()
