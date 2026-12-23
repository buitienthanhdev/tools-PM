import json

from core import module_manifest as mm


def test_builtin_manifests_have_valid_categories():
    cats = {c["id"] for c in mm.categories()}
    ms = mm.manifests()
    assert {"accounting", "video", "legal", "genreport"} <= {m["id"] for m in ms}
    assert all(m["category"] in cats for m in ms)


def test_unknown_category_falls_back_and_autoload(tmp_path, monkeypatch):
    d = tmp_path / "newtool"
    d.mkdir()
    (tmp_path / "categories.json").write_text(json.dumps([{"id": "other", "name": "Khác"}]), encoding="utf-8")
    (d / "module.json").write_text(json.dumps({"id": "nt", "name": "NT", "route": "/nt", "category": "zzz"}), encoding="utf-8")
    monkeypatch.setattr(mm, "MODULES_DIR", str(tmp_path))
    assert mm.manifests()[0]["category"] == "other"
