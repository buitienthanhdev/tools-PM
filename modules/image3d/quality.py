"""Đo chất lượng mô hình 3D (chạy TRONG container Pixal3D: cần torch, nvdiffrast, trimesh).

Mọi chỉ số ở đây là phép đo có định nghĩa rõ ràng, không có "điểm chất lượng tổng":

- render_views(): render lại mô hình từ đúng 4 camera của rig (Front/Right/Back/Left) bằng nvdiffrast.
- compare_views(): so ảnh render với ảnh tham chiếu đã chuẩn hoá:
    silhouette IoU  = |A∩B| / |A∪B| trên mặt nạ alpha (ngưỡng 0.5)
    bbox_aspect_err = |(w/h)_render − (w/h)_ref| / (w/h)_ref
    color_delta_e   = trung bình ΔE (CIE76, Lab) trên vùng giao nhau — so màu albedo với ảnh chụp,
                      nên ánh sáng/bóng trong ảnh gốc cũng làm tăng chỉ số này.
- mesh_stats(): đếm đỉnh/mặt, thành phần liên thông, cạnh biên, cạnh không đa tạp, mặt suy biến,
  độ nhất quán chiều pháp tuyến, kín nước, độ phủ UV (tỉ lệ texel được tam giác UV phủ), số cạnh seam UV.
"""

import math

import numpy as np

# Rig chính thức (camera_rig.json): fov 20°, khoảng cách 3.1192. Trong hệ GLB đầu ra (service.TO_GLTF):
# Y lên, mặt trước +Z, phía phải của người xem (camera "right") ở +X. Đã kiểm chứng thực nghiệm: render lại
# mô hình thật từ 4 hướng này khớp 4 ảnh vào (silhouette IoU ≈ 0.92 mỗi góc).
FOV_X = 0.3490658503988659
DISTANCE = 3.1192049980163574
VIEW_DIRS = {  # vị trí camera (đơn vị) trong hệ GLB; camera nhìn về gốc toạ độ, up = +Y
    "front": (0.0, 0.0, 1.0),
    "right": (1.0, 0.0, 0.0),
    "back": (0.0, 0.0, -1.0),
    "left": (-1.0, 0.0, 0.0),
    # góc chéo tuỳ chọn (camera giữa 2 góc chính), tên theo khoá nội bộ của camera
    "front_right": (0.7071068, 0.0, 0.7071068),
    "back_right": (0.7071068, 0.0, -0.7071068),
    "back_left": (-0.7071068, 0.0, -0.7071068),
    "front_left": (-0.7071068, 0.0, 0.7071068),
    "top": (0.0, 1.0, 1e-4),
    "bottom": (0.0, -1.0, 1e-4),
}


def _look_at(eye, target=(0.0, 0.0, 0.0), up=(0.0, 1.0, 0.0)):
    eye, target, up = (np.asarray(v, dtype=np.float64) for v in (eye, target, up))
    z = eye - target
    z /= np.linalg.norm(z)
    x = np.cross(up, z)
    if np.linalg.norm(x) < 1e-8:
        x = np.cross((0.0, 0.0, 1.0), z)
    x /= np.linalg.norm(x)
    y = np.cross(z, x)
    view = np.eye(4)
    view[0, :3], view[1, :3], view[2, :3] = x, y, z
    view[:3, 3] = -view[:3, :3] @ eye
    return view


def _perspective(fov_y, aspect=1.0, near=0.1, far=20.0):
    f = 1.0 / math.tan(fov_y / 2)
    return np.array([
        [f / aspect, 0, 0, 0],
        [0, f, 0, 0],
        [0, 0, (far + near) / (near - far), 2 * far * near / (near - far)],
        [0, 0, -1, 0],
    ])


def load_glb(path):
    """GLB → (vertices[N,3] float32, faces[M,3] int32, uv[N,2] | None, texture RGB uint8 | None)."""
    import trimesh

    scene = trimesh.load(path, force="scene", process=False)
    meshes = [g for g in scene.dump() if isinstance(g, trimesh.Trimesh)] if hasattr(scene, "dump") else [scene]
    if not meshes:
        raise ValueError("GLB không có lưới tam giác")
    mesh = meshes[0] if len(meshes) == 1 else trimesh.util.concatenate(meshes)
    uv = tex = None
    visual = getattr(mesh, "visual", None)
    if visual is not None and getattr(visual, "uv", None) is not None and len(visual.uv) == len(mesh.vertices):
        uv = np.asarray(visual.uv, dtype=np.float32)
        material = getattr(visual, "material", None)
        image = getattr(material, "baseColorTexture", None) or getattr(material, "image", None)
        if image is not None:
            tex = np.asarray(image.convert("RGB"), dtype=np.uint8)
    return np.asarray(mesh.vertices, np.float32), np.asarray(mesh.faces, np.int32), uv, tex


def render_views(vertices, faces, uv=None, texture=None, views=("front", "right", "back", "left"),
                 size=512, fov_x=FOV_X, distance=DISTANCE):
    """Render RGBA (uint8) từng góc. Màu = albedo texture (không chiếu sáng) hoặc xám nếu không có texture."""
    import nvdiffrast.torch as dr
    import torch

    device = "cuda"
    ctx = dr.RasterizeCudaContext(device=device)
    pos = torch.from_numpy(np.concatenate([vertices, np.ones((len(vertices), 1), np.float32)], 1)).to(device)
    tri = torch.from_numpy(faces.astype(np.int32)).to(device)
    uv_t = torch.from_numpy(uv).to(device) if uv is not None else None
    tex_t = torch.from_numpy(texture).float().div(255).to(device)[None] if texture is not None else None
    proj = _perspective(fov_x)  # ảnh vuông: fov dọc = fov ngang
    out = {}
    for name in views:
        eye = np.asarray(VIEW_DIRS[name]) / np.linalg.norm(VIEW_DIRS[name]) * distance
        mvp = torch.from_numpy((proj @ _look_at(eye)).astype(np.float32)).to(device)
        clip = (pos @ mvp.T)[None].contiguous()
        rast, _ = dr.rasterize(ctx, clip, tri, resolution=[size, size])
        mask = (rast[..., 3:] > 0).float()
        if uv_t is not None and tex_t is not None:
            # glTF: v=0 ở mép trên ảnh; dr.texture: v=0 ở hàng đầu tiên → lật v
            uvi, _ = dr.interpolate(torch.stack([uv_t[:, 0], 1 - uv_t[:, 1]], 1)[None].contiguous(), rast, tri)
            color = dr.texture(tex_t.contiguous(), uvi.contiguous(), filter_mode="linear")
        else:
            color = torch.full_like(rast[..., :3], 0.7)
        rgba = torch.cat([color * mask, mask], -1)[0].flip(0)  # nvdiffrast: hàng 0 ở dưới
        out[name] = (rgba.clamp(0, 1) * 255).byte().cpu().numpy()
        del rast, clip
    return out


def _rgb_to_lab(rgb):
    c = rgb.astype(np.float64) / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    xyz = c @ np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]).T
    xyz /= np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def _bbox_aspect(mask):
    ys, xs = np.nonzero(mask)
    if not len(xs):
        return None
    return (xs.max() - xs.min() + 1) / (ys.max() - ys.min() + 1)


def compare_views(rendered, references):
    """rendered/references: {view: RGBA uint8 cùng kích thước}. Trả chỉ số từng góc."""
    from PIL import Image

    result = {}
    for name, ref in references.items():
        if name not in rendered:
            continue
        ren = rendered[name]
        if ref.shape[:2] != ren.shape[:2]:
            ref = np.asarray(Image.fromarray(ref).resize(ren.shape[1::-1], Image.Resampling.LANCZOS))
        a, b = ren[..., 3] >= 128, ref[..., 3] >= 128
        union = np.logical_or(a, b).sum()
        inter = np.logical_and(a, b)
        iou = float(inter.sum() / union) if union else 0.0
        ar_r, ar_f = _bbox_aspect(a), _bbox_aspect(b)
        aspect_err = float(abs(ar_r - ar_f) / ar_f) if ar_r and ar_f else None
        delta_e = None
        if inter.sum() > 50:
            delta_e = float(np.linalg.norm(_rgb_to_lab(ren[..., :3][inter]) - _rgb_to_lab(ref[..., :3][inter]), axis=-1).mean())
        result[name] = {"silhouetteIoU": round(iou, 4),
                        "bboxAspectErr": round(aspect_err, 4) if aspect_err is not None else None,
                        "colorDeltaE": round(delta_e, 2) if delta_e is not None else None,
                        "renderCoverage": round(float(a.mean()), 4), "refCoverage": round(float(b.mean()), 4)}
    return result


def uv_coverage(uv, faces, size=1024):
    """Tỉ lệ texel nằm trong ít nhất một tam giác UV (raster bằng nvdiffrast)."""
    import nvdiffrast.torch as dr
    import torch

    ctx = dr.RasterizeCudaContext(device="cuda")
    pos = torch.from_numpy(np.concatenate([uv * 2 - 1, np.zeros((len(uv), 1)), np.ones((len(uv), 1))], 1).astype(np.float32)).cuda()
    rast, _ = dr.rasterize(ctx, pos[None].contiguous(), torch.from_numpy(faces.astype(np.int32)).cuda(), resolution=[size, size])
    return float((rast[..., 3] > 0).float().mean())


def mesh_stats(vertices, faces, uv=None, texture=None):
    """Thống kê lưới. Gộp đỉnh trùng vị trí trước khi đo topology (đỉnh bị tách ở seam UV)."""
    import trimesh

    stats = {"vertices": int(len(vertices)), "faces": int(len(faces))}
    merged = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    merged.merge_vertices(merge_tex=True, merge_norm=True)
    stats["uniqueVertices"] = int(len(merged.vertices))
    edges = np.sort(merged.edges, axis=1)
    _, counts = np.unique(edges, axis=0, return_counts=True)
    stats["boundaryEdges"] = int((counts == 1).sum())
    stats["nonManifoldEdges"] = int((counts > 2).sum())
    stats["edges"] = int(len(counts))
    areas = merged.area_faces
    stats["degenerateFaces"] = int((areas < 1e-12).sum())
    stats["surfaceArea"] = round(float(areas.sum()), 5)
    stats["watertight"] = bool(merged.is_watertight)
    stats["windingConsistent"] = bool(merged.is_winding_consistent)
    labels = trimesh.graph.connected_component_labels(merged.face_adjacency, node_count=len(merged.faces))
    comp_sizes = np.bincount(labels) if len(labels) else np.array([])
    stats["components"] = int(len(comp_sizes))
    stats["largestComponentShare"] = round(float(comp_sizes.max() / len(faces)), 4) if len(comp_sizes) else 0.0
    ext = merged.bounds[1] - merged.bounds[0]
    stats["bboxExtent"] = [round(float(v), 4) for v in ext]
    if stats["watertight"]:
        stats["volume"] = round(float(abs(merged.volume)), 5)
    if uv is not None:
        split = np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), axis=1)
        _, split_counts = np.unique(split, axis=0, return_counts=True)
        stats["uvSeamEdges"] = int(max(0, (split_counts == 1).sum() - stats["boundaryEdges"]))
        stats["uvCoverage"] = round(uv_coverage(uv, faces), 4)
    if texture is not None:
        stats["textureSize"] = [int(texture.shape[1]), int(texture.shape[0])]
    return stats


def observed_faces(vertices, faces, views=("front", "right", "back", "left"), size=1024,
                   fov_x=FOV_X, distance=DISTANCE):
    """Mặt nào nhìn thấy trực tiếp (≥1 pixel, có kiểm tra che khuất) từ ít nhất một camera của 4 ảnh vào.
    Phần còn lại (đỉnh, đáy, khe khuất) là hình học do mô hình SUY RA, không có ảnh đối chiếu."""
    import nvdiffrast.torch as dr
    import torch

    ctx = dr.RasterizeCudaContext(device="cuda")
    pos = torch.from_numpy(np.concatenate([vertices, np.ones((len(vertices), 1), np.float32)], 1)).cuda()
    tri = torch.from_numpy(faces.astype(np.int32)).cuda()
    seen = torch.zeros(len(faces) + 1, dtype=torch.bool, device="cuda")
    proj = _perspective(fov_x)
    for name in views:
        eye = np.asarray(VIEW_DIRS[name]) / np.linalg.norm(VIEW_DIRS[name]) * distance
        mvp = torch.from_numpy((proj @ _look_at(eye)).astype(np.float32)).cuda()
        rast, _ = dr.rasterize(ctx, (pos @ mvp.T)[None].contiguous(), tri, resolution=[size, size])
        seen[rast[..., 3].long().flatten()] = True
    return seen[1:].cpu().numpy()
