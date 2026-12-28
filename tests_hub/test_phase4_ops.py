"""Idempotency, huỷ job, model fallback, usage theo owner, chống DNS rebinding, khoá ký ngoài data/, metrics, backup, loadtest."""

import os
import threading

import pytest

from core import idempotency


def test_idempotency_replay_and_isolation():
    calls = []

    def fn():
        calls.append(1)
        return {"ok": True, "n": len(calls)}, 200

    a, _ = idempotency.run("u@x", "k1", "t", {"a": 1}, fn)
    b, _ = idempotency.run("u@x", "k1", "t", {"a": 1}, fn)
    assert len(calls) == 1 and b["idempotent_replay"] and b["n"] == a["n"]
    idempotency.run("u@x", "k1", "t", {"a": 2}, fn)       # tham số khác → chạy lại
    idempotency.run("other@x", "k1", "t", {"a": 1}, fn)   # người khác → không dùng chung
    idempotency.run("u@x", "", "t", {"a": 1}, fn)         # không key → luôn chạy
    assert len(calls) == 4


def test_idempotency_failures_not_cached():
    n = []
    def f():
        return (n.append(1) or {"ok": False}, 400)
    idempotency.run("u", "kf", "t", {}, f)
    idempotency.run("u", "kf", "t", {}, f)
    assert len(n) == 2


def test_idempotency_concurrent_runs_once():
    calls, out = [], []

    def fn():
        calls.append(1)
        import time
        time.sleep(0.3)
        return {"ok": True}, 200

    ts = [threading.Thread(target=lambda: out.append(idempotency.run("u", "kc", "t", {}, fn))) for _ in range(4)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert len(calls) == 1 and len(out) == 4


def test_job_cancel_leaves_gpu_queue():
    from core import gpu, jobs
    jid = jobs.new_job("x")
    started, stop = threading.Event(), threading.Event()
    res = {}

    def hold():
        with gpu.task("holder:z", "x"):
            started.set()
            stop.wait(10)

    def wait():
        try:
            with gpu.task(f"whisper:{jid}", "whisper"):
                res["ran"] = True
        except gpu.Aborted:
            res["aborted"] = True

    h = threading.Thread(target=hold)
    h.start()
    started.wait(5)
    w = threading.Thread(target=wait)
    w.start()
    import time
    time.sleep(0.3)
    assert jobs.cancel(jid) is True and jobs.jobs[jid]["status"] == "cancelled"
    w.join(5)
    stop.set()
    h.join()
    assert res == {"aborted": True}
    assert jobs.cancel(jid) is False


def test_llm_fallback(monkeypatch):
    from core import config, llm
    seen = []

    def one(model, messages, *a, **kw):
        seen.append(model)
        if model == "main":
            raise llm.LLMError("Ollama lỗi HTTP 500")
        return "ok-" + model

    monkeypatch.setattr(llm, "_chat_one", one)
    monkeypatch.setattr(config, "get", lambda: {"models": {"fallback": ["main", "backup"]}})
    assert llm.chat("main", []) == "ok-backup" and seen == ["main", "backup"]
    seen.clear()

    def timeout(model, *a, **kw):
        seen.append(model)
        raise llm.LLMError("Ollama trả lời quá 5s")
    monkeypatch.setattr(llm, "_chat_one", timeout)
    with pytest.raises(llm.LLMError):
        llm.chat("main", [])
    assert seen == ["main"]  # timeout: không đổi model


def test_usage_by_owner(tmp_path, monkeypatch):
    from core import llm_usage
    monkeypatch.setattr(llm_usage, "DB_PATH", str(tmp_path / "u.db"))
    llm_usage.set_owner("a@x.vn")
    llm_usage.note_tokens({"prompt_eval_count": 5, "eval_count": 7})
    import time
    llm_usage.record("chat", "t", "m", time.time(), True)
    llm_usage.set_owner(None)
    r = llm_usage.summary_by_owner()
    assert r[0]["owner"] == "a@x.vn" and r[0]["prompt_tokens"] == 5 and r[0]["eval_tokens"] == 7


def test_dns_rebinding_blocked(monkeypatch):
    import socket

    from core import netguard
    real = socket.getaddrinfo
    state = {"n": 0}

    def fake(host, port, *a, **kw):  # lần đầu (kiểm tra) trả IP công khai, lần sau (lúc nối) trả loopback
        if host == "rebind.example":
            state["n"] += 1
            ip = "93.184.216.34" if state["n"] == 1 else "127.0.0.1"
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, port or 80))]
        return real(host, port, *a, **kw)

    monkeypatch.setattr(socket, "getaddrinfo", fake)
    with pytest.raises(netguard.Blocked, match="rebinding"):
        netguard.fetch("http://rebind.example/", timeout=3)


def test_secret_key_moves_out_of_data(tmp_path, monkeypatch):
    from core import auth
    legacy = tmp_path / "data" / "secret.key"
    legacy.parent.mkdir()
    legacy.write_text("old-key")
    new = tmp_path / "out" / "secret.key"
    monkeypatch.setattr(auth, "_LEGACY_SECRET", str(legacy))
    monkeypatch.setattr(auth, "SECRET_PATH", str(new))
    k = auth.secret_key()
    assert k != "old-key" and new.read_text() == k and not legacy.exists()
    assert auth.secret_key() == k  # ổn định ở các lần sau


def test_metrics_admin_only_and_loadtest():
    import app as hub
    r = hub.app.test_client().get("/api/admin/metrics")
    assert r.status_code == 403
    from importlib import util
    spec = util.spec_from_file_location("lt", os.path.join(os.path.dirname(__file__), "..", "scripts", "loadtest.py"))
    lt = util.module_from_spec(spec)
    spec.loader.exec_module(lt)
    assert callable(lt.run)


def test_backup_includes_dbs(tmp_path, monkeypatch):
    import importlib.util
    import sqlite3
    import zipfile
    spec = importlib.util.spec_from_file_location("maint", os.path.join(os.path.dirname(__file__), "..", "scripts", "maintenance.py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    d = tmp_path / "data"
    d.mkdir()
    c = sqlite3.connect(d / "x.db")
    c.execute("create table t(a)")
    c.execute("insert into t values(1)")
    c.commit()
    c.close()
    monkeypatch.setattr(m, "DATA", str(d))
    monkeypatch.setattr(m, "BACKUPS", str(tmp_path / "bk"))
    m.backup()
    z = zipfile.ZipFile(next((tmp_path / "bk").iterdir()))
    assert "x.db" in z.namelist()


def _docker_ready():
    from core import py_container
    return py_container.available()


@pytest.mark.skipif(not _docker_ready(), reason="cần Docker + image zeroxai-pysandbox")
def test_container_sandbox_isolation(tmp_path):
    from core import py_container
    (tmp_path / "ok.py").write_text("import numpy as np\nprint(float(np.mean([1,2,3,4])))\nopen('out.txt','w').write('x')\n")
    r = py_container.run(str(tmp_path / "ok.py"), str(tmp_path))
    assert r.returncode == 0 and "2.5" in r.stdout and (tmp_path / "out.txt").exists()
    (tmp_path / "net.py").write_text("import socket\n")  # socket bị audit hook/AST chặn; kiểm tra mạng thật bằng lệnh khác
    (tmp_path / "net2.py").write_text("import urllib.request as u\nu.urlopen('http://1.1.1.1', timeout=3)\n")
    r = py_container.run(str(tmp_path / "net2.py"), str(tmp_path))
    assert r.returncode != 0
    (tmp_path / "rd.py").write_text("print(open('/etc/passwd').read()[:5])\n")
    r = py_container.run(str(tmp_path / "rd.py"), str(tmp_path))
    assert r.returncode != 0 or "root" not in r.stdout
    (tmp_path / "slow.py").write_text("while True: pass\n")
    import subprocess
    with pytest.raises(subprocess.TimeoutExpired):
        py_container.run(str(tmp_path / "slow.py"), str(tmp_path), timeout=3)


def test_worker_retries_crash_once(tmp_path, monkeypatch):
    from core import gpu_worker
    flag = tmp_path / "flag"
    script = tmp_path / "w.py"
    script.write_text(
        "import os,sys,json\nf=%r\n"
        "if not os.path.exists(f):\n    open(f,'w').write('1'); os._exit(3)\n"
        "print('\\n@@RESULT@@ '+json.dumps({'ok':True,'result':{'v':1}}))\n" % str(flag))
    monkeypatch.setattr(gpu_worker, "_MAIN", str(script))
    assert gpu_worker.run("x", {}, timeout=30) == {"v": 1}


def test_linksign_rewrites_and_enforces(tmp_path, monkeypatch):
    import base64

    import app as hub
    from core import jobs, linksign
    from routes import workspace
    monkeypatch.setattr(workspace, "UPLOAD_DIR", jobs.UPLOAD_DIR)
    t = linksign.sign_text('{"u":"/uploads/a_1.png","f":"http://h.vn/uploads/b.pdf","s":"/uploads/c.txt?exp=1&sig=x","m":"![x](/uploads/d.png)"}')
    assert t.count("sig=") == 4 and "/uploads/c.txt?exp=1&sig=x" in t and "d.png?exp=" in t and "http://h.vn/uploads/b.pdf?exp=" in t
    c = hub.app.test_client()
    up = c.post("/api/ai/upload", json={"file_base64": base64.b64encode(b"hello").decode(), "filename": "h.txt"}).get_json()
    f = up.get("file") or up
    assert "sig=" in f["url"]                              # API trả link đã ký
    assert c.get(f["url"]).status_code == 200              # link ký tải được
    assert c.get("/uploads/" + f["stored_name"]).status_code == 403   # link thô bị chặn
    assert c.get(f["url"].replace("sig=", "sig=0")).status_code == 403  # sai chữ ký
