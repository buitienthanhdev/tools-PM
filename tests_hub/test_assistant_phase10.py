"""Nâng cấp AI Assistant giai đoạn 10: tiến trình hiện trực tiếp (SSE không bị gom), phân tích dữ liệu Excel/CSV, làm trọn việc."""

import datetime
import json
import os

import pytest

from core import data_analyst, llm, py_container, py_sandbox

ME = {"email": "an@example.com", "name": "An", "role": "user", "account": True}


def _sheet(fp, rows=None, total=True, extra_rev=0):
    import openpyxl

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Doanh so"
    ws.append(["BÁO CÁO DOANH SỐ"])
    ws.append(["Đơn vị: đồng"])
    ws.append([])
    ws.append(["Ngày", "Vùng", "Doanh thu"])
    rows = rows or [("Bắc", 1_000_000), ("Nam", "2.500.000"), ("Bắc", 500_000), ("Trung", "1.250.000,5")]
    s = 0
    for i, (v, r) in enumerate(rows):
        ws.append([datetime.date(2026, 1 + i, 1), v, r])
        s += float(str(r).replace(".", "").replace(",", ".")) if isinstance(r, str) else r
    if extra_rev:
        ws.append([datetime.date(2026, 12, 1), "Nam", extra_rev])
    if total:
        ws.append(["Tổng cộng", None, s])
    wb.save(fp)


@pytest.fixture
def env(tmp_path, monkeypatch):
    up, udir = tmp_path / "up", tmp_path / "ws"
    up.mkdir()
    udir.mkdir()
    monkeypatch.setattr(data_analyst, "UPLOAD_DIR", up)
    monkeypatch.setattr(py_container, "available", lambda: False)  # hộp cát tiến trình: nhanh, không cần Docker
    files, events = [], []

    def add(name, **kw):
        stored = f"ws_{len(files)}_{name}"
        _sheet(str(up / stored), **kw)
        files.insert(0, {"id": f"f{len(files)}", "name": name, "stored_name": stored})
        return files[0]

    def register(orig, stored, source="", extra=None):
        return {"id": stored[:12], "name": orig, "stored_name": stored, "url": f"/uploads/{stored}", "kind": "image" if orig.endswith(".png") else "document"}

    add.up, add.udir, add.files, add.events, add.register = up, str(udir), files, events, register
    add.ctx = lambda prompt, att=None: {"prompt": prompt, "attachments": att or [], "all_files": files, "user_dir": str(udir),
                                        "model": "m", "register_artifact": register, "emit": lambda ev, d: events.append((ev, d))}
    return add


# ── 1. Tiến trình hiện trực tiếp ──
def test_analytics_does_not_buffer_streamed_responses():
    """after_request đo dung lượng phản hồi từng biến luồng SSE thành list → mọi bước dồn tới cuối mới hiện."""
    from flask import Response

    import app as app_mod

    def gen():
        yield "event: step\ndata: {}\n\n"

    with app_mod.app.test_request_context("/api/workspace/conversations/x/stream", method="POST"):
        resp = app_mod.app.process_response(Response(gen(), mimetype="text/event-stream"))
        assert resp.is_streamed and not resp.is_sequence


def test_ollama_context_size_is_fixed_so_model_is_not_reloaded():
    small = [{"role": "user", "content": "chào"}]
    big = [{"role": "user", "content": "x" * 40000}]
    assert llm._auto_num_ctx(small, 4096) == llm._auto_num_ctx(small, 16384) == llm._auto_num_ctx(big, 16384) == llm.LOCAL_NUM_CTX
    assert llm._auto_num_ctx(small, 65536) == 65536


def test_progress_tracker_and_endpoint(tmp_path, monkeypatch):
    import app as app_mod
    from core import auth
    from routes import workspace as ws

    key = ("u", "c1")
    ws._PROGRESS[key] = {"events": [], "text": "", "started": 1.0}
    for ev, d in [("step", {"label": "A"}), ("token", {"t": "Xin "}), ("token", {"t": "chào"}), ("window_open", {}),
                  ("step_detail", {"kind": "code", "text": "print(1)"}), ("replace", {"text": "Chào bạn"})]:
        ws._track_progress(key, ev, d)
    pr = ws._PROGRESS.pop(key)
    assert [e[0] for e in pr["events"]] == ["step", "step_detail"] and pr["text"] == "Chào bạn"
    ws._track_progress(("u", "gone"), "step", {})  # lượt đã xong: bỏ qua, không lỗi

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path / "ws"))
    monkeypatch.setattr(auth, "current_user", lambda: ME)
    c = app_mod.app.test_client()
    with app_mod.app.test_request_context():
        udir = ws._user_dir()
    ws._PROGRESS[(udir, "c2")] = {"events": [["step", {"label": "Đọc dữ liệu"}, 5.0]], "text": "abc", "started": 4.0}
    try:
        d = c.get("/api/workspace/conversations/c2/progress").get_json()
        assert d["running"] and d["events"][0][1]["label"] == "Đọc dữ liệu" and d["text"] == "abc"
    finally:
        ws._PROGRESS.pop((udir, "c2"), None)
    assert c.get("/api/workspace/conversations/c3/progress").get_json()["running"] is False


# ── 2. Hộp cát chạy được pandas/matplotlib, in tiếng Việt ──
def test_sandbox_runs_pandas_and_prints_vietnamese(tmp_path, monkeypatch):
    monkeypatch.setattr(py_container, "available", lambda: False)
    (tmp_path / "run.py").write_text("import pandas as pd\nimport matplotlib\nprint('Bắc', pd.Series([1, 2]).sum())\n", encoding="utf-8")
    cp = py_sandbox.run_script(str(tmp_path / "run.py"), str(tmp_path), timeout=60)
    assert cp.returncode == 0, cp.stderr
    assert cp.stdout.strip() == "Bắc 3"
    (tmp_path / "bad.py").write_text(f"import pandas\nopen(r'{os.path.abspath(__file__)}').read()\n", encoding="utf-8")
    cp = py_sandbox.run_script(str(tmp_path / "bad.py"), str(tmp_path), timeout=60)
    assert cp.returncode != 0 and "Sandbox" in cp.stderr  # nạp sẵn thư viện không nới lỏng khoá cho mã người dùng


# ── 3. Đọc bảng: dò tiêu đề, số kiểu VN, bỏ dòng tổng ──
def test_profile_reads_messy_vietnamese_sheet(env, tmp_path):
    f = env("doanh_so.xlsx")
    prof, loads, short, tables = data_analyst.profile([f], str(tmp_path))
    df = tables[0]["df"]
    assert list(df.columns) == ["Ngày", "Vùng", "Doanh thu"] and len(df) == 4
    assert df["Doanh thu"].sum() == pytest.approx(5_250_000.5)  # "2.500.000" và "1.250.000,5" thành số, dòng tổng bị bỏ
    assert str(df["Ngày"].dtype).startswith("datetime")
    assert "tiêu đề cột ở dòng 4" in prof and "đã bỏ 1 dòng tổng cộng" in prof and "tổng 5.250.000,5" in prof
    assert loads == "df = _zx_load('doanh_so.xlsx', 'Doanh so')" and short.startswith("doanh_so.xlsx · sheet Doanh so: 4 dòng")


def test_vn_number_parsing():
    ns = data_analyst._loader_ns()
    num, fmt = ns["_zx_num"], ns["fmt"]
    assert num("1.234.567") == 1234567 and num("1,5") == 1.5 and num("12%") == 0.12 and num("(1.000)") == -1000
    assert num("5.000 đ") == 5000 and num("1,234,567.5") == 1234567.5 and num("abc") != num("abc")  # NaN
    assert fmt(1234567) == "1.234.567" and fmt(12.5) == "12,5" and fmt(0.25) == "0,25"


# ── 4. Phân tích trọn vẹn: viết mã → lỗi → tự sửa → số đúng + biểu đồ + Excel, lưu lại ──
GOOD = ('g = df.groupby("Vùng")["Doanh thu"].sum()\nprint("Tổng:", fmt(df["Doanh thu"].sum()))\nprint(g.to_string())\n'
        'plt.figure(); g.plot(kind="bar"); plt.savefig("bieu_do_1.png"); plt.close()\n'
        'with pd.ExcelWriter("ket_qua.xlsx") as w: g.to_frame().to_excel(w, sheet_name="Ket qua")')


def test_analyze_self_heals_and_saves(env, monkeypatch):
    f = env("doanh_so.xlsx")
    calls = []

    def fake_json(model, msgs, **kw):
        calls.append(msgs)
        if len(calls) == 1:
            return {"tieu_de": "Doanh thu theo vùng", "code": 'df = pd.read_excel("doanh_so.xlsx")\nprint(df["Doanh so"].sum())'}
        return {"tieu_de": "Doanh thu theo vùng", "code": "```python\n" + GOOD + "\n```"}

    monkeypatch.setattr(llm, "chat_json", fake_json)
    monkeypatch.setattr(llm, "resolve_model", lambda m: "m")
    ctx = env.ctx("doanh thu theo vùng, vẽ biểu đồ", [{"id": f["id"], "name": f["name"]}])
    res = data_analyst.analyze(ctx, ctx["prompt"])
    assert res["ok"], res
    assert "Tổng: 5.250.000,5" in res["output_text"] and "Nam" in res["output_text"]
    assert sorted(a["name"] for a in res["artifacts"]) == ["doanh_so_bieu_do_1.png", "doanh_so_ket_qua.xlsx"]
    assert len(calls) == 2 and "KeyError" in calls[1][-1]["content"]  # traceback được gửi lại cho AI sửa
    assert "pd.read_excel" not in res["analysis"]["code"]  # dòng tự đọc lại tệp bị bỏ (dữ liệu đã nạp sẵn)
    labels = [d.get("label", "") for ev, d in env.events if ev in ("step", "step_done")]
    assert any("Đã đọc doanh_so.xlsx" in x for x in labels) and any("tự sửa (1/2)" in x for x in labels)
    assert [d["kind"] for ev, d in env.events if ev == "step_detail"] == ["code", "code", "output"]
    saved = data_analyst.load(env.udir)
    assert saved[0]["title"] == "Doanh thu theo vùng" and saved[0]["runs"][0]["stdout"].startswith("Tổng:")

    # có số liệu mới (tải tệp cùng tên) → chạy lại đúng mã cũ, không gọi AI
    env("doanh_so.xlsx", extra_rev=1_000_000)
    n = len(calls)
    rr = data_analyst.rerun(env.udir, saved[0]["id"], env.files, env.register)
    assert rr["ok"] and "Tổng: 6.250.000,5" in rr["run"]["stdout"] and len(calls) == n
    assert len(data_analyst.load(env.udir)[0]["runs"]) == 2
    assert data_analyst.delete(env.udir, saved[0]["id"]) and not data_analyst.load(env.udir)


def test_analyze_refuses_unsafe_code_and_gives_up_after_fixes(env, monkeypatch):
    f = env("doanh_so.xlsx")
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: {"tieu_de": "x", "code": "import os\nos.system('whoami')"})
    monkeypatch.setattr(llm, "resolve_model", lambda m: "m")
    res = data_analyst.analyze(env.ctx("tổng doanh thu", [{"id": f["id"]}]), "tổng doanh thu")
    assert not res["ok"] and "sau 2 lần tự sửa" in res["error"]
    assert not any(ev == "step" and "Chạy mã" in d.get("label", "") for ev, d in env.events)  # không bao giờ chạy mã bị cấm


def test_analyze_without_data_file(env):
    res = data_analyst.analyze(env.ctx("phân tích giúp tôi"), "phân tích giúp tôi")
    assert not res["ok"] and "Excel/CSV" in res["error"]


# ── 5. Định tuyến & làm trọn việc ──
def test_fast_path_routes_spreadsheets_to_data_analyze(env, monkeypatch):
    import app as app_mod
    from core import agent_orchestrator as ao

    f = env("ban_hang_2026.xlsx")
    att = [{"id": f["id"], "name": f["name"], "kind": "document"}]
    with app_mod.app.app_context():
        plan = ao._detect_fast_plan("tháng nào doanh thu cao nhất? xuất file excel", att, env.ctx("", att))
        assert [s["tool"] for s in plan] == ["data.analyze"]  # không thêm doc.create_excel (đã có Excel kết quả)
        plan = ao._detect_fast_plan("tóm tắt hoá đơn này", att, env.ctx("", att))
        assert plan[0]["tool"] == "accounting.extract"
        q = "phân tích ban_hang_2026 theo vùng rồi xuất word"
        plan = ao._detect_fast_plan(q, [], env.ctx(q))
        assert [s["tool"] for s in plan] == ["data.analyze", "doc.create_word"]
        q = "phân tích giúp tôi xu hướng thị trường sơn"
        assert ao._detect_fast_plan(q, [], env.ctx(q)) != [{"tool": "data.analyze", "args": {"question": q}}]


def test_missing_deliverables_are_completed(env):
    from core import agent_orchestrator as ao

    ctx = env.ctx("tóm tắt rồi xuất file word và vẽ biểu đồ")
    ctx["last_output_text"] = "nội dung"
    miss = ao._missing_deliverables(ctx["prompt"], [], ctx)
    assert [lb for lb, _ in miss] == ["tệp Word"]  # biểu đồ: không có tệp dữ liệu nên không bù được
    assert ao._missing_deliverables(ctx["prompt"], [{"name": "bao_cao.docx"}], ctx) == []
    rec = [("web.search", {}, {"ok": True})]
    steps = ao._compute_followup_steps(prompt=ctx["prompt"], executed_records=rec, ctx=ctx, model=None, round_idx=1, artifacts=[])
    assert [s["tool"] for s in steps] == ["doc.create_word"]
    assert any("còn thiếu tệp Word" in d.get("label", "") for ev, d in env.events)
    rec.append(("doc.create_word", {}, {"ok": False}))  # đã thử mà lỗi: không lặp lại mãi
    assert ao._compute_followup_steps(prompt=ctx["prompt"], executed_records=rec, ctx=ctx, model=None, round_idx=2, artifacts=[]) == []
    f = env("so_lieu.xlsx")
    ctx2 = env.ctx("vẽ biểu đồ doanh thu", [{"id": f["id"]}])
    assert [st["tool"] for _, st in ao._missing_deliverables(ctx2["prompt"], [], ctx2)] == ["data.analyze"]


def test_analyses_api(env, tmp_path, monkeypatch):
    import app as app_mod
    from core import auth
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path / "wsroot"))
    monkeypatch.setattr(ws, "UPLOAD_DIR", str(env.up))
    monkeypatch.setattr(auth, "current_user", lambda: ME)
    c = app_mod.app.test_client()
    with app_mod.app.test_request_context():
        udir = ws._user_dir()
    f = env("doanh_so.xlsx")
    with open(f"{udir}/files.json", "w", encoding="utf-8") as fh:
        json.dump(env.files, fh)
    rec = data_analyst.save(udir, {"title": "T", "question": "q", "code": GOOD, "loads": "df = _zx_load('doanh_so.xlsx', 'Doanh so')",
                                   "files": [{"id": f["id"], "name": f["name"]}], "run": {"ts": 1, "stdout": "cũ", "artifacts": []}})
    lst = c.get("/api/workspace/analyses").get_json()["analyses"]
    assert lst[0]["id"] == rec["id"] and lst[0]["code"] == GOOD
    r = c.post(f"/api/workspace/analyses/{rec['id']}/run")
    assert r.status_code == 200, r.get_json()
    run = r.get_json()["run"]
    assert "Tổng: 5.250.000,5" in run["stdout"] and {a["name"] for a in run["artifacts"]} == {"doanh_so_bieu_do_1.png", "doanh_so_ket_qua.xlsx"}
    assert "sig=" in run["artifacts"][0]["url"]  # link tệp được ký như mọi phản hồi khác
    assert c.post("/api/workspace/analyses/nope/run").status_code == 404
    assert c.delete(f"/api/workspace/analyses/{rec['id']}").status_code == 200
    assert c.delete(f"/api/workspace/analyses/{rec['id']}").status_code == 404


def test_tool_registered_and_open_to_everyone():
    from core import tool_registry

    spec = tool_registry.TOOLS["data.analyze"]
    assert spec["permission"] is None and not spec.get("admin_only")  # mã chỉ chạy trong hộp cát
    assert "data.analyze" in {t["name"] for t in tool_registry.catalog_for_llm(None)}
