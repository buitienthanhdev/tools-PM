"""API Bộ não ZEROXAI: xem/sửa bài học, xem kinh nghiệm, chấm 👍/👎."""

from flask import Blueprint, jsonify, request

from core import auth, brain

bp = Blueprint("brain", __name__, url_prefix="/api/brain")


def _user():
    return auth.current_user()


def _need_login():
    return jsonify({"ok": False, "error": "Cần đăng nhập để dùng Bộ não."}), 401


@bp.route("/stats", methods=["GET"])
def stats():
    u = _user()
    if not u:
        return _need_login()
    return jsonify({"ok": True, **brain.stats(u)})


@bp.route("/lessons", methods=["GET", "POST"])
def lessons():
    u = _user()
    if not u:
        return _need_login()
    if request.method == "GET":
        return jsonify({"ok": True, "lessons": brain.list_lessons(u)})
    d = request.get_json(silent=True) or {}
    text = str(d.get("text") or "").strip()
    if not text:
        return jsonify({"ok": False, "error": "Nhập nội dung bài học."}), 400
    owner = "global" if d.get("global") and u.get("role") == "admin" else brain._owner(u)
    lid = brain.add_lesson(owner, text, tool=str(d.get("tool") or ""), source="manual")
    return jsonify({"ok": True, "id": lid})


@bp.route("/lessons/<lid>", methods=["PATCH", "DELETE"])
def lesson(lid):
    u = _user()
    if not u:
        return _need_login()
    if request.method == "DELETE":
        if not brain.delete_lesson(lid, u):
            return jsonify({"ok": False, "error": "Không tìm thấy bài học."}), 404
        return jsonify({"ok": True})
    d = request.get_json(silent=True) or {}
    row = brain.update_lesson(lid, u, **{k: d[k] for k in ("text", "active", "tool") if k in d})
    if not row:
        return jsonify({"ok": False, "error": "Không tìm thấy bài học."}), 404
    row.pop("vec", None)
    return jsonify({"ok": True, "lesson": row})


@bp.route("/experiences", methods=["GET"])
def experiences():
    u = _user()
    if not u:
        return _need_login()
    limit = max(1, min(500, int(request.args.get("limit") or 100)))
    failed = request.args.get("failed") == "1"
    return jsonify({"ok": True, "experiences": brain.list_experiences(u, limit=limit, only_failed=failed)})


@bp.route("/feedback", methods=["POST"])
def feedback():
    """{experience_id, rating: 1|-1, note}. Mở cho cả API cho AI (bot chấm kết quả công cụ nó vừa gọi)."""
    d = request.get_json(silent=True) or {}
    exp_id = str(d.get("experience_id") or "").strip()
    try:
        rating = int(d.get("rating"))
    except (TypeError, ValueError):
        rating = 0
    if not exp_id or rating == 0:
        return jsonify({"ok": False, "error": "Cần `experience_id` và `rating` (1 = tốt, -1 = chưa tốt)."}), 400
    u = _user()
    row = brain.feedback(exp_id, rating, d.get("note") or "", user=u)
    if not row:
        return jsonify({"ok": False, "error": "Không tìm thấy lần chạy này (hoặc không thuộc về bạn)."}), 404
    return jsonify({"ok": True, "rating": row["rating"], "learning": row["rating"] < 0})
