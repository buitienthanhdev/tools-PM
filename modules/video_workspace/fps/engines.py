"""
Engine nội suy khung hình. Thêm model mới: viết lớp con của InterpolationEngine, đăng ký trong ENGINES theo "arch" của
catalog.py — phần giải mã, lịch khung, mã hoá và Video Workspace không phải đổi.
"""

import importlib
import math
from abc import ABC, abstractmethod

import torch
import torch.nn.functional as F


class InterpolationEngine(ABC):
    """Ảnh vào/ra: tensor RGB 1×3×H×W trong [0,1]. Model phải nhận alpha bất kỳ trong (0,1); model chỉ làm được điểm giữa
    phải tự chia đôi nhiều lần bên trong interpolate(), không được giả vờ nhận alpha."""

    def __init__(self, weights, width, height, device, dtype):
        self.device, self.dtype = device, dtype

    @abstractmethod
    def prepare(self, rgb):
        """Tính trước đặc trưng của một khung gốc (dùng lại cho cả cặp trước và cặp sau)."""

    @abstractmethod
    def interpolate(self, a, b, alpha):
        """Khung tại vị trí alpha giữa hai khung đã prepare()."""


class RIFEEngine(InterpolationEngine):
    def __init__(self, weights, width, height, device, dtype, net, modulo):
        super().__init__(weights, width, height, device, dtype)
        m = importlib.import_module("rife." + net)
        sd = torch.load(weights, map_location="cpu", weights_only=True)
        self.net = m.IFNet()
        missing, _ = self.net.load_state_dict({k.replace("module.", ""): v for k, v in sd.items()}, strict=False)
        if missing:
            raise RuntimeError(f"File model thiếu trọng số: {missing[:3]}")
        self.net.eval().to(device, dtype, memory_format=torch.channels_last)
        self.size = (height, width)
        ph, pw = (math.ceil(x / modulo) * modulo for x in self.size)
        self.pad = (0, pw - width, 0, ph - height)
        self.div = torch.tensor([(pw - 1) / 2, (ph - 1) / 2], device=device)
        gy, gx = torch.meshgrid(torch.linspace(-1, 1, ph, device=device), torch.linspace(-1, 1, pw, device=device), indexing="ij")
        self.grid = torch.stack((gx, gy))[None]

    def prepare(self, rgb):
        x = F.pad(rgb, self.pad, mode="replicate").to(self.dtype, memory_format=torch.channels_last)
        return (x, self.net.encode(x)) if hasattr(self.net, "encode") else (x,)

    def interpolate(self, a, b, alpha):
        t = torch.full_like(a[0][:, :1], alpha)
        out = self.net(a[0], b[0], t, self.div, self.grid, *a[1:], *b[1:])
        return out[..., : self.size[0], : self.size[1]]


# arch trong catalog.py → (lớp, tham số)
ENGINES = {
    "rife425": (RIFEEngine, {"net": "IFNet_HDv3_v4_26", "modulo": 64}),
    "rife46": (RIFEEngine, {"net": "IFNet_HDv3_v4_6", "modulo": 32}),
}


def pick_device(gpu_id=0):
    """GPU nếu thật sự dùng được, ngược lại CPU — và nói rõ đang dùng gì."""
    if torch.cuda.is_available():
        dev = torch.device("cuda", gpu_id)
        return dev, torch.half, torch.cuda.get_device_name(dev)
    return torch.device("cpu"), torch.float, "CPU"


def create(arch, weights, width, height, device, dtype):
    cls, kw = ENGINES[arch]
    return cls(weights, width, height, device, dtype, **kw)
