"""ZEROXAI Unified Capability & Tool Registry.

Provides a standard schema + execution layer for all real SONXIT/ZEROXAI modules
and utility tools so the Multi-Step Agent Orchestrator can plan, invoke, and chain them.
"""

import ipaddress
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import urllib.parse
import uuid
from pathlib import Path

from core import auth, gpu, project_rag
from core.jobs import UPLOAD_DIR


def _resolve_file_from_ctx(ctx: dict, file_id=None, kind=None):
    """Resolve a workspace file record by file_id, '$last_artifact', message attachments, or project files."""
    if file_id == "$last_artifact" and ctx.get("last_artifact"):
        return ctx["last_artifact"]
    all_files = ctx.get("all_files") or []
    by_id = {f["id"]: f for f in all_files if f.get("id")}
    if file_id and file_id in by_id:
        return by_id[file_id]
    if ctx.get("last_artifact") and (not kind or ctx["last_artifact"].get("kind") == kind):
        return ctx["last_artifact"]

    # Search attachments -> history -> project files
    by_url = {f["url"]: f for f in all_files if f.get("url")}

    def pick(att):
        if att.get("id") and att["id"] in by_id:
            return by_id[att["id"]]
        if att.get("url") and att["url"] in by_url:
            return by_url[att["url"]]
        if att.get("stored_name"):
            return att
        return None

    for att in ctx.get("attachments") or []:
        f = pick(att)
        if f and (not kind or f.get("kind") == kind or (kind == "audio" and f.get("kind") == "video")):
            return f
    for m in reversed(ctx.get("history") or []):
        for att in m.get("attachments") or []:
            f = pick(att)
            if f and (not kind or f.get("kind") == kind or (kind == "audio" and f.get("kind") == "video")):
                return f
    pid = ctx.get("project_id")
    if pid:
        for f in all_files:
            if f.get("project_id") == pid and (not kind or f.get("kind") == kind or (kind == "audio" and f.get("kind") == "video")):
                return f
    return None


# ── Tool 1: Image AI (Upscale / Background / Denoise / Deblur / Colorize / Face Restore) ──
def _tool_image_process(args: dict, ctx: dict):
    from PIL import Image
    from routes import image as img_route

    op = str(args.get("operation") or "upscale").lower().strip()
    scale = "2x" if str(args.get("scale") or "4x").lower().strip() in ("2", "2x", "x2") else "4x"
    img_file = _resolve_file_from_ctx(ctx, args.get("file_id"), kind="image")
    if not img_file:
        return {"ok": False, "error": "Không tìm thấy tệp ảnh để xử lý. Vui lòng đính kèm ảnh vào khung chat hoặc thư mục dự án."}

    src_path = Path(UPLOAD_DIR) / img_file["stored_name"]
    if not src_path.is_file():
        return {"ok": False, "error": f"Tệp ảnh `{img_file['name']}` không còn tồn tại trên máy chủ."}

    fid = uuid.uuid4().hex[:10]
    out_stored = f"ws_out_{fid}.png"
    out_path = Path(UPLOAD_DIR) / out_stored
    stem = Path(img_file["name"]).stem

    with Image.open(src_path) as im:
        ow, oh = im.size

    if op in ("upscale", "enhance_4x"):
        exe, models_dir = img_route._esrgan_exe()
        if not exe:
            return {"ok": False, "error": "Chưa cài Real-ESRGAN (thiếu realesrgan-ncnn-vulkan.exe)."}
        factor = 4 if scale == "4x" else 2
        if ow * oh * 16 > img_route.MAX_OUTPUT_MP * 1_000_000:
            factor, scale = 2, "2x"
        tmp_out = Path(UPLOAD_DIR) / f"ws_tmp_{fid}.png"
        cmd = [str(exe), "-i", str(src_path), "-o", str(tmp_out), "-n", "realesrgan-x4plus", "-s", "4", "-f", "png", "-m", str(models_dir)]
        with gpu.task(f"image:zeroxai:{fid}", "esrgan"):
            proc = subprocess.run(cmd, cwd=str(exe.parent), capture_output=True, text=True, timeout=600,
                                  creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        if proc.returncode != 0 or not tmp_out.is_file():
            return {"ok": False, "error": f"Real-ESRGAN lỗi: {(proc.stderr or proc.stdout or '')[:220]}"}
        with Image.open(tmp_out) as big:
            target = (ow * factor, oh * factor)
            if big.size != target:
                big = big.resize(target, Image.Resampling.LANCZOS)
            big.save(str(out_path), format="PNG")
            nw, nh = big.size
        tmp_out.unlink(missing_ok=True)
        out_name = f"{stem}_upscale_{scale}.png"
        label = f"Phóng to & làm nét (Real-ESRGAN {scale})"
    else:
        with img_route.IMAGE_AI_LOCK, gpu.task(f"imageai:zeroxai:{fid}", "imageai"):
            if op in ("background", "remove_background"):
                from modules.image_ai import bg_remove

                nw, nh = bg_remove.remove_background(src_path, out_path, background="transparent")
                label = "Tách nền (BiRefNet)"
            elif op in ("denoise", "deblur"):
                from modules.image_ai import restore_engine

                nw, nh = restore_engine.clean_image(op, src_path, out_path)
                label = "Khử nhiễu (SCUNet)" if op == "denoise" else "Khử mờ (NAFNet)"
            elif op == "colorize":
                from modules.image_ai import restore_engine

                nw, nh = restore_engine.colorize_image(src_path, out_path)
                label = "Tô màu ảnh cũ (DDColor)"
            elif op == "face_restore":
                import cv2
                import numpy as np
                from modules.image_ai import face_restore

                with Image.open(src_path) as s_im:
                    bgr = cv2.cvtColor(np.asarray(s_im.convert("RGB")), cv2.COLOR_RGB2BGR)
                res = face_restore.restore_faces(bgr)
                cv2.imwrite(str(out_path), res)
                nh, nw = res.shape[:2]
                label = "Phục hồi khuôn mặt (GFPGAN)"
            else:
                from modules.image_ai import ai_engine

                nw, nh = ai_engine.enhance_image(src_path, out_path)
                label = "Tăng nét ảnh (AI Enhance)"
        out_name = f"{stem}_{op}.png"

    art = ctx["register_artifact"](
        out_name,
        out_stored,
        source="Image Workspace (ZEROXAI)",
        extra={"width": nw, "height": nh, "before_url": img_file.get("url")},
    )
    return {
        "ok": True,
        "summary": f"{label}: {img_file['name']} ({ow}×{oh} → {nw}×{nh} px)",
        "output_text": f"Đã xử lý xong {label} cho `{img_file['name']}` ({ow}×{oh} → {nw}×{nh} px). Tệp mới: `{out_name}`.",
        "artifacts": [art],
        "suggested_tool": {"id": "image", "name": "Image Workspace", "route": "/Image"},
    }


# ── Tool 2: Whisper Speech-to-Text ────────────────────────────
def _tool_whisper_transcribe(args: dict, ctx: dict):
    from routes import speech as speech_route

    audio_file = _resolve_file_from_ctx(ctx, args.get("file_id"), kind="audio")
    if not audio_file:
        return {"ok": False, "error": "Không tìm thấy tệp âm thanh/video để bóc băng."}
    src_path = Path(UPLOAD_DIR) / audio_file["stored_name"]
    if not src_path.is_file():
        return {"ok": False, "error": f"Tệp `{audio_file['name']}` không còn tồn tại trên máy chủ."}

    lang = args.get("language") or "vi"
    fid = uuid.uuid4().hex[:10]
    with gpu.task(f"whisper:zeroxai:{fid}", "whisper"):
        model = speech_route.get_whisper("turbo")
        res = model.transcribe(str(src_path), language=None if lang == "auto" else lang, task="transcribe")
    text = (res.get("text") or "").strip()
    out_stored = f"ws_out_{fid}.txt"
    (Path(UPLOAD_DIR) / out_stored).write_text(text, encoding="utf-8")
    out_name = f"{Path(audio_file['name']).stem}_transcript.txt"
    art = ctx["register_artifact"](out_name, out_stored, source="Whisper Speech AI (ZEROXAI)")
    return {
        "ok": True,
        "summary": f"Đã bóc băng {audio_file['name']} ({len(text)} ký tự)",
        "output_text": text,
        "artifacts": [art],
        "suggested_tool": {"id": "whisper", "name": "Whisper Speech AI", "route": "/Whisper"},
    }


# ── Tool 3: Video Workspace GPU Enhance / FPS Interpolation ───
def _tool_video_enhance(args: dict, ctx: dict):
    import shutil
    from modules.video_workspace import db as vdb, models as vmodels, pipeline as vpipe, probe as vprobe, settings as vsettings, worker as vworker

    fid_arg = str(args.get("file_id") or "").strip()
    if fid_arg and not fid_arg.startswith("$") and fid_arg not in {f.get("id") for f in (ctx.get("all_files") or [])}:
        # file_id sai: báo rõ, không lấy nhầm tệp khác và không lẫn với "chưa đính kèm"
        return {"ok": False, "error": f"Không tìm thấy tệp có file_id `{fid_arg}` (tệp đã bị xoá hoặc id sai)."}
    vid_file = _resolve_file_from_ctx(ctx, args.get("file_id"), kind="video")
    if not vid_file:
        att_names = [a.get("name", "") for a in (ctx.get("attachments") or [])]
        if att_names:
            return {"ok": False, "error": f"Tệp `{att_names[0]}` không phải là tệp video (.mp4, .mov, .mkv, .webm), không thể xử lý khung hình/video."}
        return {"ok": False, "error": "Bạn chưa đính kèm tệp video (.mp4, .mov, .mkv, .webm) để xử lý."}

    src_path = Path(UPLOAD_DIR) / vid_file["stored_name"]
    if not src_path.is_file():
        return {"ok": False, "error": f"Không tìm thấy tệp video `{vid_file['name']}`."}

    caps = vmodels.capabilities()
    probs = vmodels.env_problems()
    if probs or (caps is not None and not caps.get("ok")):
        return {"ok": False, "error": "Máy xử lý video chưa sẵn sàng: " + "; ".join(probs or [(caps or {}).get("error") or "không nhận diện được GPU"])}

    cfg = vsettings.get()
    vid = vdb.new_id()
    final = os.path.join(vsettings.data_dir("videos"), vid)
    shutil.copy2(str(src_path), final)
    try:
        info = vprobe.probe(final)
    except Exception as exc:
        try:
            os.remove(final)
        except OSError:
            pass
        return {"ok": False, "error": f"Tệp `{vid_file['name']}` không phải video hợp lệ ({exc})."}

    from modules.video_workspace import catalog as vcatalog

    # Video Workspace nhận id model + fps trong danh mục, không nhận cờ True/False
    # (trước đây conf {"interpolate": True} → JobError "bad_model" không ai bắt → 500).
    allowed = vcatalog.allowed(cfg)

    def _pick(*ids):
        return next((i for i in ids if i in allowed), None)

    target_fps = args.get("target_fps")
    try:
        scale = int(args.get("scale") or 1)
        target_fps = int(target_fps) if target_fps not in (None, "") else None
    except (TypeError, ValueError):
        os.remove(final)
        return {"ok": False, "error": "`scale` và `target_fps` phải là số nguyên."}
    if not target_fps and scale <= 1:
        target_fps = 60
    conf = {"preview": False}
    if target_fps:
        conf["interpolate"] = _pick("rife-4.26", "rife-4.6")
        conf["target_fps"] = next((f for f in vcatalog.TARGET_FPS if f >= target_fps), max(vcatalog.TARGET_FPS))
    if scale > 1:
        conf["upscale"] = _pick("openproteus-2x", "realesr-general-4x") if scale == 2 else _pick("realesr-general-4x")

    try:
        plan = vpipe.plan(info, conf)
    except vpipe.JobError as exc:
        os.remove(final)
        return {"ok": False, "error": str(exc), "code": exc.code}

    owner = ctx["user"]["email"]
    info["playable"] = True
    info["proxy"] = None
    vdb.run(
        "INSERT INTO videos (id, owner, name, size, path, info_json, created_at, expires_at) VALUES (?,?,?,?,?,?,?,?)",
        (vid, owner, vid_file["name"], os.path.getsize(final), final, vdb.dumps(info), vdb.now(), vdb.now() + cfg["retention_hours"] * 3600),
    )

    jid = vdb.new_id()
    vdb.run(
        """INSERT INTO jobs (id, owner, video_id, config_json, models_json, preview, status, stage, message, created_at, plan_json)
           VALUES (?,?,?,?,?,?, 'queued', 'queued', 'Đang chờ GPU xử lý', ?, ?)""",
        (jid, owner, vid, vdb.dumps(conf), vdb.dumps(plan["models"]), 0, vdb.now(), vdb.dumps(plan)),
    )
    vworker.wake()

    label = f"Nâng khung hình lên {conf['target_fps']}fps" if target_fps else f"Nâng cấp video {scale}x"
    return {
        "ok": True,
        "summary": f"Đã khởi chạy {label} trên Video Workspace (Job #{jid[:8]})",
        "output_text": f"Đã đưa video `{vid_file['name']}` vào **Video Workspace** để thực hiện **{label}**. Theo dõi thanh tiến trình `%` trực tiếp bên dưới.",
        "live_job": {
            "type": "video",
            "id": jid,
            "poll_url": f"/api/video/jobs/{jid}",
            "result_url": f"/api/video/jobs/{jid}/result",
            "module_id": "video",
            "module_name": "Video Workspace",
            "route": "/video",
            "filename": f"{Path(vid_file['name']).stem}_enhanced.mp4",
        },
        "suggested_tool": {"id": "video", "name": "Video Workspace", "route": "/video"},
    }


# ── Tool 4: Legal RAG AI ──────────────────────────────────────
def _tool_legal_ask(args: dict, ctx: dict):
    from modules.legal_rag import engine as legal_engine

    question = str(args.get("question") or ctx.get("prompt") or "").strip()[:2000]
    res = legal_engine.answer(question, [])
    ans = (res.get("answer") or "").strip()
    sources = res.get("sources") or []
    if not ans:
        return {"ok": False, "error": "Kho Legal RAG không trả về câu trả lời."}
    return {
        "ok": True,
        "summary": f"Tra cứu Legal RAG ({len(sources)} nguồn điều luật)",
        "output_text": ans,
        "suggested_tool": {"id": "legal", "name": "AI Tư vấn pháp luật", "route": "/legal"},
    }


# ── Tool 5: Create Formatted Word Document (.docx) ────────────
def _tool_create_word(args: dict, ctx: dict):
    import docx

    title = str(args.get("title") or "Báo cáo ZEROXAI").strip()[:120]
    body = str(args.get("content") or ctx.get("last_output_text") or "").strip()
    if not body:
        return {"ok": False, "error": "Không có nội dung để xuất file Word."}

    doc = docx.Document()
    doc.add_heading(title, level=0)
    for raw_line in body.replace("\r\n", "\n").split("\n"):
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith("### "):
            doc.add_heading(line[4:].strip(), level=3)
        elif line.startswith("## "):
            doc.add_heading(line[3:].strip(), level=2)
        elif line.startswith("# "):
            doc.add_heading(line[2:].strip(), level=1)
        elif line.startswith(("- ", "* ", "• ")):
            doc.add_paragraph(line[2:].strip().replace("**", ""), style="List Bullet")
        else:
            doc.add_paragraph(line.replace("**", ""))

    fid = uuid.uuid4().hex[:10]
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", title)[:40].strip("_") or "report"
    out_stored = f"ws_out_{fid}.docx"
    out_name = f"{slug}.docx"
    doc.save(str(Path(UPLOAD_DIR) / out_stored))
    art = ctx["register_artifact"](out_name, out_stored, source="Document Studio (ZEROXAI)")
    return {
        "ok": True,
        "summary": f"Đã tạo tài liệu Word: {out_name}",
        "output_text": f"Đã xuất tệp Word **{out_name}** thành công.",
        "artifacts": [art],
        "suggested_tool": {"id": "genreport", "name": "Báo Cáo Tiến Độ (GenReport)", "route": "/genreport"},
    }


# ── Tool 6: Create Formatted Excel Workbook (.xlsx) ───────────
def _tool_create_excel(args: dict, ctx: dict):
    import openpyxl
    from openpyxl.styles import Font, PatternFill

    title = str(args.get("title") or "Bang_du_lieu").strip()[:80]
    headers = args.get("headers") or []
    rows = args.get("rows") or []
    if not headers and not rows:
        return {"ok": False, "error": "Thiếu dữ liệu cột/dòng để tạo bảng tính Excel."}

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = re.sub(r"[\[\]:*?/\\]", "", title)[:30] or "Sheet1"

    header_fill = PatternFill(start_color="2463EB", end_color="2463EB", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")

    if headers:
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font

    for r in rows:
        if isinstance(r, list):
            ws.append(r)
        elif isinstance(r, dict) and headers:
            ws.append([r.get(h, "") for h in headers])

    for col in ws.columns:
        max_len = max((len(str(c.value or "")) for c in col), default=10)
        ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 12), 48)

    fid = uuid.uuid4().hex[:10]
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", title)[:40].strip("_") or "spreadsheet"
    out_stored = f"ws_out_{fid}.xlsx"
    out_name = f"{slug}.xlsx"
    wb.save(str(Path(UPLOAD_DIR) / out_stored))
    art = ctx["register_artifact"](out_name, out_stored, source="Excel Studio (ZEROXAI)")
    return {
        "ok": True,
        "summary": f"Đã xuất bảng tính Excel: {out_name} ({len(rows)} dòng)",
        "output_text": f"Đã tạo bảng tính Excel **{out_name}** ({len(rows)} dòng).",
        "artifacts": [art],
    }


# ── Tool 7: Safe Python Data & Math Sandbox ───────────────────
def _tool_python_analysis(args: dict, ctx: dict):
    code = str(args.get("code") or "").strip()
    if not code:
        return {"ok": False, "error": "Thiếu mã Python để chạy phân tích."}
    # Block clearly unsafe modules/operations in sandbox
    forbidden = ("subprocess", "shutil.rmtree", "os.system", "os.remove", "socket", "urllib", "requests", "eval(", "exec(", "__import__")
    low = code.lower()
    if any(tok in low for tok in forbidden):
        return {"ok": False, "error": "Mã phân tích chứa lệnh không được phép trong Python Sandbox."}

    with tempfile.TemporaryDirectory(prefix="zx_py_") as tmpdir:
        script = Path(tmpdir) / "run.py"
        script.write_text(code, encoding="utf-8")
        try:
            proc = subprocess.run(
                [sys.executable, "-I", str(script)],
                cwd=tmpdir,
                capture_output=True,
                text=True,
                timeout=12,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
        except subprocess.TimeoutExpired:
            return {"ok": False, "error": "Python Sandbox quá thời gian giới hạn (12 giây)."}

        stdout = (proc.stdout or "").strip()[:4000]
        stderr = (proc.stderr or "").strip()[:1000]
        if proc.returncode != 0:
            return {"ok": False, "error": f"Lỗi khi chạy Python Sandbox: {stderr or stdout}"}

        # Collect any output files created in tmpdir (e.g. .csv, .xlsx, .png, .txt)
        artifacts = []
        for f in Path(tmpdir).iterdir():
            if f.name == "run.py" or not f.is_file():
                continue
            if f.suffix.lower() in (".csv", ".xlsx", ".png", ".txt", ".json"):
                fid = uuid.uuid4().hex[:10]
                stored = f"ws_out_{fid}{f.suffix.lower()}"
                (Path(UPLOAD_DIR) / stored).write_bytes(f.read_bytes())
                artifacts.append(ctx["register_artifact"](f.name, stored, source="Python Sandbox (ZEROXAI)"))

        return {
            "ok": True,
            "summary": f"Chạy Python Sandbox thành công ({len(artifacts)} tệp xuất ra)",
            "output_text": stdout or "(Chạy xong, không có output văn bản)",
            "artifacts": artifacts,
        }


# ── Tool 8: Web Research (Safe Public URL Reader) ─────────────
def _is_safe_public_url(url: str) -> bool:
    try:
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme not in ("http", "https") or not parsed.hostname:
            return False
        host = parsed.hostname.lower()
        if host in ("localhost", "127.0.0.1", "::1", "0.0.0.0"):
            return False
        ip = ipaddress.ip_address(socket.gethostbyname(host))
        return not (ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast)
    except Exception:
        return False


def _tool_web_fetch(args: dict, ctx: dict):
    import requests

    url = str(args.get("url") or "").strip()
    if not _is_safe_public_url(url):
        return {"ok": False, "error": "URL không hợp lệ hoặc thuộc mạng nội bộ không được phép truy cập."}
    try:
        r = requests.get(url, timeout=12, headers={"User-Agent": "ZEROXAI-Research/1.0"})
        r.raise_for_status()
        html = r.text[:150000]
        # Strip scripts/styles and HTML tags cleanly
        clean = re.sub(r"<(script|style|noscript)[^>]*>.*?</\1>", " ", html, flags=re.S | re.I)
        clean = re.sub(r"<[^>]+>", " ", clean)
        clean = re.sub(r"\s+", " ", clean).strip()[:5000]
        return {
            "ok": True,
            "summary": f"Đã đọc nội dung web: {url[:60]}",
            "output_text": clean,
        }
    except Exception as exc:
        return {"ok": False, "error": f"Không thể đọc trang web `{url}`: {exc}"}


# ── Tool 9: Project Knowledge Base Vector Search ──────────────
def _tool_project_search(args: dict, ctx: dict):
    query = str(args.get("query") or ctx.get("prompt") or "").strip()
    pid = ctx.get("project_id")
    if not pid:
        return {"ok": False, "error": "Cuộc trò chuyện hiện không thuộc dự án nào."}
    pfiles = [f for f in (ctx.get("all_files") or []) if f.get("project_id") == pid]
    if not pfiles:
        return {"ok": False, "error": "Thư mục tệp dự án hiện chưa có tệp nào."}
    hits = project_rag.search_project(ctx.get("user_dir"), pid, pfiles, query, top_k=5)
    formatted = "\n\n".join(f"[{h['file_name']} · đoạn {h['chunk_idx'] + 1}]\n{h['text']}" for h in hits)
    return {
        "ok": True,
        "summary": f"Tìm thấy {len(hits)} đoạn tài liệu liên quan trong kho tri thức dự án",
        "output_text": formatted,
    }


# ── Tool 10: Open UI Module ───────────────────────────────────
def _tool_open_module(args: dict, ctx: dict):
    route = str(args.get("route") or "/").strip()
    name = str(args.get("name") or route).strip()
    return {
        "ok": True,
        "summary": f"Mở giao diện {name} ({route})",
        "output_text": f"**ZEROXAI** đang mở **{name}** cho bạn.",
        "action": {"type": "navigate", "route": route, "name": name},
    }


# ── Tool 11: Vision AI — Inspect / OCR / Read Image ───────────
def _tool_image_inspect(args: dict, ctx: dict):
    from core import llm

    img_file = _resolve_file_from_ctx(ctx, args.get("file_id"), kind="image")
    if not img_file:
        return {"ok": False, "error": "Không tìm thấy tệp ảnh để đọc/phân tích. Vui lòng đính kèm ảnh."}
    src_path = Path(UPLOAD_DIR) / img_file["stored_name"]
    if not src_path.is_file():
        return {"ok": False, "error": f"Tệp ảnh `{img_file['name']}` không còn tồn tại trên máy chủ."}

    vmodel = llm.pick_vision_model(ctx.get("model"))
    if not vmodel:
        return {"ok": False, "error": "Ollama chưa có model hỗ trợ Vision (như qwen4:35b-a3b hoặc gemma4:31b)."}

    question = str(args.get("question") or ctx.get("prompt") or "Mô tả chi tiết và trích xuất toàn bộ chữ/số liệu trong ảnh này.").strip()
    try:
        b64 = llm.encode_image_b64(str(src_path))
        answer = llm.chat(
            vmodel,
            [
                {
                    "role": "system",
                    "content": "Bạn là Vision AI của ZEROXAI. Hãy quan sát thật kỹ hình ảnh, đọc chính xác mọi chữ viết, bảng số liệu, hóa đơn, ký hiệu và trả lời rõ ràng bằng tiếng Việt.",
                },
                {"role": "user", "content": question, "images": [b64]},
            ],
            temperature=0.15,
            timeout=180,
            name="zeroxai-vision",
        )
    except Exception as exc:
        return {"ok": False, "error": f"Vision AI gặp lỗi: {exc}"}

    return {
        "ok": True,
        "summary": f"Vision AI ({vmodel}) đã phân tích ảnh `{img_file['name']}`",
        "output_text": answer,
        "suggested_tool": {"id": "image", "name": "Image Workspace", "route": "/Image"},
    }


# ── Tool 12: Real Web Search (DuckDuckGo HTML) ────────────────
def _search_cfg():
    from core import config as _cfg
    c = dict(_cfg.get().get("search") or {})
    c["provider"] = str(os.environ.get("PM_SEARCH_PROVIDER") or c.get("provider") or "").strip().lower()
    c["api_key"] = str(os.environ.get("PM_SEARCH_API_KEY") or c.get("api_key") or "").strip()
    return c


def _web_search_api(query, max_results):
    """Brave Search API hoặc Tavily. Trả [] nếu chưa cấu hình hoặc lỗi (khi đó dùng DuckDuckGo)."""
    import requests

    c = _search_cfg()
    if not c["provider"] or not c["api_key"]:
        return []
    try:
        if c["provider"] == "brave":
            r = requests.get(
                "https://api.search.brave.com/res/v1/web/search",
                params={"q": query, "count": max_results, "search_lang": "vi", "country": "VN"},
                headers={"Accept": "application/json", "X-Subscription-Token": c["api_key"]},
                timeout=12,
            )
            r.raise_for_status()
            items = (r.json().get("web") or {}).get("results") or []
            return [{"title": it.get("title", ""), "url": it.get("url", ""),
                     "snippet": re.sub(r"<[^>]+>", "", it.get("description") or "")} for it in items[:max_results]]
        if c["provider"] == "tavily":
            r = requests.post(
                "https://api.tavily.com/search",
                json={"query": query, "max_results": max_results, "search_depth": "basic"},
                headers={"Authorization": f"Bearer {c['api_key']}"},
                timeout=15,
            )
            r.raise_for_status()
            return [{"title": it.get("title", ""), "url": it.get("url", ""), "snippet": it.get("content") or ""}
                    for it in (r.json().get("results") or [])[:max_results]]
    except Exception as exc:
        print(f"[web_search] {c['provider']} lỗi: {exc}")
    return []


def _tool_web_search(args: dict, ctx: dict):
    import html as _html
    import requests

    query = str(args.get("query") or ctx.get("prompt") or "").strip()
    if not query:
        return {"ok": False, "error": "Thiếu từ khóa tìm kiếm web."}
    max_results = max(1, min(8, int(args.get("max_results") or 5)))

    results = _web_search_api(query, max_results)  # API chính thức (Brave/Tavily) nếu đã cấu hình key
    if results:
        return _web_search_result(query, results)

    try:
        r = requests.post(
            "https://html.duckduckgo.com/html/",
            data={"q": query, "kl": "vn-vi"},
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36"},
            timeout=12,
        )
        r.raise_for_status()
        body = r.text
    except Exception as exc:
        return {"ok": False, "error": f"Không thể tìm kiếm web lúc này: {exc}"}

    titles = re.findall(r'class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', body, flags=re.S)
    snippets = re.findall(r'class="result__snippet"[^>]*>(.*?)</(?:a|div|span)>', body, flags=re.S)

    results = []
    for i, (raw_href, raw_title) in enumerate(titles[:max_results]):
        title = _html.unescape(re.sub(r"<[^>]+>", "", raw_title)).strip()
        href = _html.unescape(raw_href)
        m_uddg = re.search(r"uddg=([^&]+)", href)
        if m_uddg:
            href = urllib.parse.unquote(m_uddg.group(1))
        snip = ""
        if i < len(snippets):
            snip = _html.unescape(re.sub(r"<[^>]+>", "", snippets[i])).strip()
        if title and href:
            results.append({"title": title, "url": href, "snippet": snip})

    if not results:
        hint = "" if _search_cfg()["provider"] else " (DuckDuckGo đang chặn máy chủ; đặt `search.provider` + `search.api_key` trong data/config.json để dùng Brave/Tavily)"
        return {"ok": False, "error": f"Không tìm thấy kết quả web phù hợp cho `{query}`.{hint}"}
    return _web_search_result(query, results)


def _web_search_result(query, results):
    formatted = "\n\n".join(
        f"{idx}. **{it['title']}**\n   - Nguồn: {it['url']}\n   - Tóm tắt: {it['snippet']}"
        for idx, it in enumerate(results, 1)
    )
    return {
        "ok": True,
        "summary": f"Đã tìm kiếm web `{query}` ({len(results)} nguồn trích dẫn)",
        "output_text": formatted,
        "suggested_tool": {"id": "worldview", "name": "5 phút chuyện thế giới", "route": "/5-phut-chuyen-the-gioi"},
    }


# ── Tool 13: VoxCPM Voice AI (Text-to-Speech) ─────────────────
def _tool_voxcpm_speak(args: dict, ctx: dict):
    import numpy as np
    import soundfile as sf
    from routes import speech as speech_route

    text = str(args.get("text") or ctx.get("last_output_text") or "").strip()
    if not text:
        return {"ok": False, "error": "Thiếu nội dung văn bản cần đọc thành giọng nói."}
    control = str(args.get("control") or "giọng đọc truyền cảm, rõ ràng, tự nhiên").strip()

    fid = uuid.uuid4().hex[:10]
    out_stored = f"ws_voice_{fid}.wav"
    out_path = Path(UPLOAD_DIR) / out_stored
    try:
        with gpu.task(f"voxcpm:zeroxai:{fid}", "voxcpm"):
            demo = speech_route.get_voxcpm()
            chunks = speech_route.split_text_chunks(text[:1200])
            parts, sr = [], 48000
            for ch in chunks:
                sr, part, _ = demo.generate_tts_audio(
                    text_input=ch,
                    control_instruction=control,
                    reference_wav_path_input=None,
                    prompt_text="",
                    cfg_value_input=2.0,
                    inference_timesteps=10,
                )
                parts.append(part)
            wav = parts[0] if len(parts) == 1 else np.concatenate(parts, axis=0)
            sf.write(str(out_path), wav, sr)
    except Exception as exc:
        return {"ok": False, "error": f"VoxCPM Voice AI gặp lỗi: {exc}"}

    out_name = f"zeroxai_voice_{fid}.wav"
    art = ctx["register_artifact"](out_name, out_stored, source="VoxCPM Voice AI (ZEROXAI)")
    return {
        "ok": True,
        "summary": f"Đã tạo giọng đọc AI ({out_name})",
        "output_text": f"Đã tổng hợp giọng đọc AI từ văn bản ({len(text[:1200])} ký tự). Tệp âm thanh: `{out_name}`.",
        "artifacts": [art],
        "suggested_tool": {"id": "voxcpm", "name": "VoxCPM Voice AI", "route": "/VoxCPM"},
    }


# ── Tool 14: Reviewing CV (Resume Evaluation) ─────────────────
def _tool_cv_review(args: dict, ctx: dict):
    from core import llm

    cv_file = _resolve_file_from_ctx(ctx, args.get("file_id"), kind=None)
    if not cv_file:
        return {"ok": False, "error": "Vui lòng đính kèm tệp CV (PDF, DOCX hoặc TXT) để chấm điểm."}
    src_path = Path(UPLOAD_DIR) / cv_file["stored_name"]
    if not src_path.is_file():
        return {"ok": False, "error": f"Không tìm thấy tệp `{cv_file['name']}` trên máy chủ."}

    cv_text = project_rag.extract_full_text(str(src_path))
    if not cv_text.strip():
        return {"ok": False, "error": f"Không trích xuất được nội dung văn bản từ `{cv_file['name']}`."}

    role_req = str(args.get("position") or ctx.get("prompt") or "Đánh giá tổng quan CV ứng viên").strip()
    model = ctx.get("model")
    if not model:
        return {"ok": False, "error": "Ollama chưa sẵn sàng để chấm CV."}

    prompt_eval = (
        f"Hãy đóng vai chuyên gia tuyển dụng cấp cao (Reviewing CV của ZEROXAI) và chấm điểm CV sau cho yêu cầu: {role_req}\n"
        "Trả lời có cấu trúc rõ ràng:\n"
        "1. **Điểm tổng quan (/100)** & Mức độ phù hợp\n"
        "2. **Điểm mạnh nổi bật**\n"
        "3. **Điểm thiếu / Rủi ro cần hỏi kỹ khi phỏng vấn**\n"
        "4. **3 câu hỏi phỏng vấn gợi ý**\n\n"
        f"=== NỘI DUNG CV ({cv_file['name']}) ===\n{cv_text[:8000]}"
    )
    ans = llm.chat(model, [{"role": "user", "content": prompt_eval}], temperature=0.2, timeout=600, name="zeroxai-cv")
    return {
        "ok": True,
        "summary": f"Reviewing CV đã chấm điểm `{cv_file['name']}`",
        "output_text": ans,
        "suggested_tool": {"id": "reviewingcv", "name": "Reviewing CV", "route": "/reviewingCV"},
    }


# ── Tool 15: Accounting AI (Invoice / Receipt Extraction) ─────
def _tool_accounting_extract(args: dict, ctx: dict):
    from core import llm

    doc_file = _resolve_file_from_ctx(ctx, args.get("file_id"), kind=None)
    if not doc_file:
        return {"ok": False, "error": "Vui lòng đính kèm ảnh chụp hoặc PDF hóa đơn/chứng từ để Kế toán AI bóc tách."}
    src_path = Path(UPLOAD_DIR) / doc_file["stored_name"]
    if not src_path.is_file():
        return {"ok": False, "error": f"Không tìm thấy tệp `{doc_file['name']}`."}

    if doc_file.get("kind") == "image":
        vmodel = llm.pick_vision_model(ctx.get("model"))
        if not vmodel:
            return {"ok": False, "error": "Chưa có model Vision để đọc ảnh hóa đơn."}
        b64 = llm.encode_image_b64(str(src_path))
        ans = llm.chat(
            vmodel,
            [
                {
                    "role": "system",
                    "content": "Bạn là Kế toán AI của ZEROXAI. Hãy bóc tách chính xác mọi thông tin trên hóa đơn/chứng từ: Nhà cung cấp, MST, Ngày lập, Số hóa đơn, Bảng chi tiết hàng hóa (STT | Tên hàng | SL | Đơn giá | Thành tiền), Thuế VAT, Tổng cộng thanh toán.",
                },
                {"role": "user", "content": "Bóc tách đầy đủ bảng số liệu và thông tin hóa đơn trong ảnh này.", "images": [b64]},
            ],
            temperature=0.1,
            timeout=180,
            name="zeroxai-accounting-vision",
        )
    else:
        txt = project_rag.extract_full_text(str(src_path))
        if not txt.strip():
            return {"ok": False, "error": f"Không đọc được nội dung từ `{doc_file['name']}`."}
        ans = llm.chat(
            ctx.get("model"),
            [{"role": "user", "content": f"Bóc tách thông tin kế toán/hóa đơn thành bảng rõ ràng:\n\n{txt[:8000]}"}],
            temperature=0.1,
            timeout=180,
            name="zeroxai-accounting",
        )
    return {
        "ok": True,
        "summary": f"Kế toán AI đã bóc tách chứng từ `{doc_file['name']}`",
        "output_text": ans,
        "suggested_tool": {"id": "accounting", "name": "Kế toán AI", "route": "/accounting"},
    }


# ── Tool 16: Document Reader (PDF / DOCX / XLSX / TXT / Scanned PDF) ──
def _tool_doc_read(args: dict, ctx: dict):
    from core import llm

    doc_file = None
    # Prefer an explicit non-image document attachment first
    for att in ctx.get("attachments") or []:
        f = _resolve_file_from_ctx(ctx, att.get("id"), kind=None)
        if f and f.get("kind") != "image":
            doc_file = f
            break
    if not doc_file:
        doc_file = _resolve_file_from_ctx(ctx, args.get("file_id"), kind=None)
    if not doc_file:
        return {"ok": False, "error": "Không tìm thấy tệp tài liệu (PDF, DOCX, XLSX, TXT...) để đọc."}

    src_path = Path(UPLOAD_DIR) / doc_file["stored_name"]
    if not src_path.is_file():
        return {"ok": False, "error": f"Tệp `{doc_file['name']}` không còn tồn tại trên máy chủ."}

    text = project_rag.extract_full_text(str(src_path)) or ""

    # Fallback for scanned PDFs (no embedded text): render first 4 pages with PyMuPDF and read via Vision AI
    if len(text.strip()) < 40 and doc_file["name"].lower().endswith(".pdf"):
        try:
            import fitz

            vmodel = llm.pick_vision_model(ctx.get("model"))
            if vmodel:
                doc = fitz.open(str(src_path))
                page_texts = []
                for pi in range(min(4, len(doc))):
                    pix = doc[pi].get_pixmap(dpi=150)
                    tmp_img = Path(UPLOAD_DIR) / f"pdf_pg_{uuid.uuid4().hex[:8]}.png"
                    pix.save(str(tmp_img))
                    try:
                        b64 = llm.encode_image_b64(str(tmp_img))
                        pt = llm.chat(
                            vmodel,
                            [{"role": "user", "content": f"Đọc và trích xuất toàn bộ chữ/nội dung chính trên trang {pi + 1} của tài liệu PDF này.", "images": [b64]}],
                            temperature=0.1,
                            timeout=120,
                            name="zeroxai-pdf-ocr",
                        )
                        page_texts.append(f"[Trang {pi + 1}]\n{pt}")
                    finally:
                        tmp_img.unlink(missing_ok=True)
                doc.close()
                text = "\n\n".join(page_texts)
        except Exception:
            pass

    if not text.strip():
        return {"ok": False, "error": f"Không trích xuất được nội dung văn bản từ `{doc_file['name']}`."}

    max_chars = 24000
    snippet = text[:max_chars]
    truncated = len(text) > max_chars
    return {
        "ok": True,
        "summary": f"Đã đọc tài liệu `{doc_file['name']}` ({len(text):,} ký tự" + (" — trích 24,000 ký tự đầu)" if truncated else ")"),
        "output_text": snippet,
    }


TOOLS = {
    "image.process": {
        "module_id": "image",
        "permission": "image",
        "description": "Xử lý ảnh bằng AI: upscale (2x/4x), background (tách nền), denoise, deblur, colorize, face_restore, enhance.",
        "params": {"operation": "upscale|background|denoise|deblur|colorize|face_restore|enhance", "scale": "2x|4x", "file_id": "optional id or '$last_artifact'"},
        "handler": _tool_image_process,
    },
    "image.inspect": {
        "module_id": "image",
        "permission": None,
        "description": "Vision AI: nhìn hiểu nội dung ảnh chụp, OCR đọc chữ, bảng số liệu, sơ đồ, lỗi màn hình từ ảnh đính kèm.",
        "params": {"question": "câu hỏi cần đọc/phân tích trong ảnh", "file_id": "optional id"},
        "handler": _tool_image_inspect,
    },
    "whisper.transcribe": {
        "module_id": "whisper",
        "permission": "whisper",
        "description": "Bóc băng tệp âm thanh hoặc video thành văn bản tiếng Việt/Anh bằng OpenAI Whisper GPU.",
        "params": {"file_id": "optional id", "language": "vi|en|auto"},
        "handler": _tool_whisper_transcribe,
    },
    "voxcpm.speak": {
        "module_id": "voxcpm",
        "permission": "voxcpm",
        "description": "Chuyển văn bản thành tệp giọng nói AI tiếng Việt/Anh (.wav) chất lượng cao bằng VoxCPM.",
        "params": {"text": "nội dung cần đọc", "control": "phong cách giọng đọc (tùy chọn)"},
        "handler": _tool_voxcpm_speak,
    },
    "video.enhance": {
        "module_id": "video",
        "permission": "video",
        "description": "Nâng khung hình (60/90/120fps) hoặc upscale video thật trên GPU bằng Video Workspace.",
        "params": {"file_id": "optional id", "target_fps": "30|50|60|120 (giá trị khác làm tròn lên)", "scale": "1|2|4"},
        "handler": _tool_video_enhance,
    },
    "legal.ask": {
        "module_id": "legal",
        "permission": "legal",
        "description": "Tra cứu luật Việt Nam qua Legal RAG (có trích dẫn điều luật, nghị định, thông tư).",
        "params": {"question": "câu hỏi pháp luật"},
        "handler": _tool_legal_ask,
    },
    "cv.review": {
        "module_id": "reviewingcv",
        "permission": "reviewingcv",
        "description": "Chấm điểm & đánh giá CV ứng viên (PDF/DOCX/TXT) kèm điểm mạnh, rủi ro và câu hỏi phỏng vấn.",
        "params": {"position": "vị trí tuyển dụng hoặc tiêu chí", "file_id": "optional id"},
        "handler": _tool_cv_review,
    },
    "accounting.extract": {
        "module_id": "accounting",
        "permission": "accounting",
        "description": "Bóc tách thông tin & bảng số liệu từ ảnh chụp hoặc PDF hóa đơn, chứng từ kế toán.",
        "params": {"file_id": "optional id"},
        "handler": _tool_accounting_extract,
    },
    "doc.read": {
        "module_id": "genreport",
        "permission": None,
        "description": "Đọc và trích xuất toàn bộ nội dung văn bản từ tệp tài liệu đính kèm (PDF, DOCX, XLSX, CSV, TXT, code; tự động OCR nếu là PDF scan).",
        "params": {"file_id": "optional id"},
        "handler": _tool_doc_read,
    },
    "doc.create_word": {
        "module_id": "genreport",
        "permission": None,
        "description": "Tạo và xuất tệp Word (.docx) chuẩn định dạng từ tiêu đề và nội dung markdown.",
        "params": {"title": "tiêu đề tài liệu", "content": "nội dung markdown (bỏ trống sẽ dùng kết quả bước trước)"},
        "handler": _tool_create_word,
    },
    "doc.create_excel": {
        "module_id": "accounting",
        "permission": None,
        "description": "Tạo và xuất bảng tính Excel (.xlsx) có định dạng tiêu đề cột và dữ liệu dòng.",
        "params": {"title": "tên bảng tính", "headers": ["Cột 1", "Cột 2"], "rows": [["gt1", "gt2"]]},
        "handler": _tool_create_excel,
    },
    "python.run_analysis": {
        "module_id": "chat",
        "permission": None,
        "description": "Chạy mã Python trong hộp cát an toàn để tính toán số liệu, thống kê, xử lý CSV/JSON.",
        "params": {"code": "mã Python thuần"},
        "handler": _tool_python_analysis,
    },
    "web.search": {
        "module_id": "worldview",
        "permission": None,
        "description": "Tìm kiếm thông tin mới nhất trên Internet (giá cả, tin tức, tài liệu, luật mới) kèm nguồn trích dẫn.",
        "params": {"query": "từ khóa tìm kiếm", "max_results": "int 1..8"},
        "handler": _tool_web_search,
    },
    "web.fetch_page": {
        "module_id": "worldview",
        "permission": None,
        "description": "Đọc nội dung văn bản sạch từ một đường link URL công khai (http/https).",
        "params": {"url": "https://..."},
        "handler": _tool_web_fetch,
    },
    "project.search_knowledge": {
        "module_id": "chat",
        "permission": None,
        "description": "Tìm kiếm ngữ nghĩa (Vector RAG) trong toàn bộ tệp của dự án đang mở.",
        "params": {"query": "từ khóa hoặc câu hỏi tìm kiếm"},
        "handler": _tool_project_search,
    },
    "ui.open_module": {
        "module_id": "chat",
        "permission": None,
        "description": "Tự động mở một module/trang giao diện trên ZEROXAI.",
        "params": {"route": "/Image|/Whisper|/video|...", "name": "tên hiển thị"},
        "handler": _tool_open_module,
    },
}


def catalog_for_llm(user: dict) -> list:
    """Return tool schemas allowed for `user` so the LLM Planner can choose & chain them."""
    out = []
    for name, spec in TOOLS.items():
        perm = spec.get("permission")
        if perm and not auth.can(user, perm):
            continue
        out.append({"name": name, "description": spec["description"], "params": spec["params"]})
    return out


def execute_tool(name: str, args: dict, ctx: dict) -> dict:
    spec = TOOLS.get(name)
    if not spec:
        return {"ok": False, "error": f"Không tìm thấy công cụ `{name}`."}
    perm = spec.get("permission")
    if perm and not auth.can(ctx.get("user"), perm):
        return {"ok": False, "error": f"Tài khoản của bạn chưa được cấp quyền dùng module `{perm}`."}
    try:
        return spec["handler"](args or {}, ctx)
    except Exception as exc:  # lỗi bên trong công cụ: trả {ok:false} có lý do, không văng ra thành 500 "Lỗi máy chủ"
        import traceback

        traceback.print_exc()
        from core import llm as _llm

        if isinstance(exc, _llm.LLMError):
            return {"ok": False, "error": f"AI cục bộ chưa trả lời được: {exc}. GPU có thể đang bận (video/ảnh), thử lại sau ít phút."}
        return {"ok": False, "error": f"Công cụ `{name}` gặp lỗi: {type(exc).__name__}: {exc}"}
