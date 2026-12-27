"""Sổ đăng ký công cụ theo hạng mục: đọc modules/categories.json và modules/*/module.json.

Thêm công cụ mới = thả một thư mục vào modules/<tên>/ kèm module.json (xem modules/README.md). Công cụ có
"autoload": true được app.py tự nạp backend (api.py: `bp` hoặc `init_app(app)`) và giao diện tự nạp từ "frontend"."""

import json
import os

from core import config

MODULES_DIR = os.path.join(config.BASE_DIR, "modules")
_FALLBACK = "other"


def _load_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return None
    except (OSError, ValueError) as e:
        print(f"[modules] bỏ qua {path}: {e}")
        return None


def categories():
    data = _load_json(os.path.join(MODULES_DIR, "categories.json"))
    return data if isinstance(data, list) and data else [{"id": _FALLBACK, "name": "Khác", "description": ""}]


def manifests():
    """Danh sách manifest hợp lệ (có id, name, route); category lạ → 'other'. Mỗi mục có thêm 'dir' (tên thư mục)."""
    cat_ids = {c["id"] for c in categories()}
    out, seen = [], set()
    try:
        names = sorted(os.listdir(MODULES_DIR))
    except OSError:
        return out
    for d in names:
        m = _load_json(os.path.join(MODULES_DIR, d, "module.json")) if os.path.isdir(os.path.join(MODULES_DIR, d)) else None
        if not isinstance(m, dict) or not all(isinstance(m.get(k), str) and m[k] for k in ("id", "name", "route")):
            if m is not None:
                print(f"[modules] {d}/module.json thiếu id/name/route")
            continue
        if m["id"] in seen:
            print(f"[modules] trùng id {m['id']} ở {d}, bỏ qua")
            continue
        seen.add(m["id"])
        if m.get("category") not in cat_ids:
            m["category"] = _FALLBACK
        m["dir"] = d
        out.append(m)
    return out


def tool_category(name, module_id=None):
    """Hạng mục của một công cụ AI (tool): modules/tool_categories.json → hạng mục của module sở hữu → 'other'.
    Tool mới chỉ cần thêm một dòng vào tool_categories.json (hoặc thuộc về module đã có manifest)."""
    cat_ids = {c["id"] for c in categories()}
    explicit = (_load_json(os.path.join(MODULES_DIR, "tool_categories.json")) or {}).get(name)
    if explicit in cat_ids:
        return explicit
    for m in manifests():
        if m["id"] == module_id:
            return m["category"]
    return _FALLBACK


def load_backends(app):
    """Nạp backend của các công cụ autoload. Lỗi một công cụ không làm sập server."""
    import importlib

    for m in manifests():
        if not m.get("autoload") or m.get("enabled") is False:
            continue
        try:
            api = importlib.import_module(f"modules.{m['dir']}.{(m.get('backend') or {}).get('module', 'api')}")
            if hasattr(api, "init_app"):
                api.init_app(app)
            elif hasattr(api, "bp"):
                app.register_blueprint(api.bp)
            else:
                print(f"[modules] {m['id']}: api không có init_app/bp")
        except Exception as e:
            print(f"[modules] không nạp được {m['id']}: {e}")
