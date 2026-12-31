"""ZEROXAI Unified Capability & Tool Registry.

Provides a standard schema + execution layer for all real SONXIT/ZEROXAI modules
and utility tools so the Multi-Step Agent Orchestrator can plan, invoke, and chain them.
"""

import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import uuid
from pathlib import Path

from core import auth, context_bus, gpu, project_rag
from core.jobs import UPLOAD_DIR


def _resolve_text_from_ctx(ctx: dict, explicit_val=None) -> str:
    """Resolve explicit text, '$last_output', current run's `last_output_text`, or recent Context Bus output."""
    s = str(explicit_val or "").strip()
    if s and s not in ("$last_output", "$last_text", "$prev_output"):
        return s
    if ctx.get("last_output_text"):
        return str(ctx["last_output_text"]).strip()
    return context_bus.latest_output_text(ctx.get("user_dir") or "")


def _resolve_file_from_ctx(ctx: dict, file_id=None, kind=None):
    """Resolve a workspace file record by file_id, '$last_artifact', message attachments, project files, or Context Bus."""
    alias_kind = {
        "$last_image": "image",
        "$last_audio": "audio",
        "$last_video": "video",
        "$last_document": "document",
    }.get(str(file_id or "").strip())
    if alias_kind:
        kind = kind or alias_kind
        file_id = "$last_artifact"

    if file_id == "$last_artifact" and ctx.get("last_artifact"):
        if not kind or ctx["last_artifact"].get("kind") == kind:
            return ctx["last_artifact"]
    all_files = ctx.get("all_files") or []
    by_id = {f["id"]: f for f in all_files if f.get("id")}
    if file_id and file_id != "$last_artifact" and file_id in by_id:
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
    # Cross-turn / Cross-module Context Bus fallback
    bus_art = context_bus.latest_artifact(ctx.get("user_dir") or "", kind=kind)
    if bus_art:
        if bus_art.get("id") and bus_art["id"] in by_id:
            return by_id[bus_art["id"]]
        if bus_art.get("stored_name"):
            return bus_art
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
            proc = subprocess.run(cmd, cwd=str(exe.parent), capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=600,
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
    audio_file = _resolve_file_from_ctx(ctx, args.get("file_id"), kind="audio")
    if not audio_file:
        return {"ok": False, "error": "Không tìm thấy tệp âm thanh/video để bóc băng."}
    src_path = Path(UPLOAD_DIR) / audio_file["stored_name"]
    if not src_path.is_file():
        return {"ok": False, "error": f"Tệp `{audio_file['name']}` không còn tồn tại trên máy chủ."}

    lang = args.get("language") or "vi"
    fid = uuid.uuid4().hex[:10]
    from core import gpu_worker, tiny_asr

    res = None
    if lang == "vi" and tiny_asr.available():  # tiếng Việt: TinyASR chép đúng hơn và không cần GPU
        try:
            res = gpu_worker.run("tinyasr", {"path": str(src_path), "language": "vi"})
        except gpu_worker.WorkerError as e:
            print(f"[whisper.transcribe] TinyASR lỗi, dùng Whisper: {e}")
    if res is None:
        with gpu.task(f"whisper:zeroxai:{fid}", "whisper"):
            res = gpu_worker.transcribe(str(src_path), "turbo", language=None if lang == "auto" else lang, task="transcribe")
    text = (res.get("text") or "").strip()
    out_stored = f"ws_out_{fid}.txt"
    (Path(UPLOAD_DIR) / out_stored).write_text(text, encoding="utf-8")
    out_name = f"{Path(audio_file['name']).stem}_transcript.txt"
    art = ctx["register_artifact"](out_name, out_stored, source="Whisper Speech AI (ZEROXAI)")
    arts = [art]
    from core import subtitles

    segs = [{"start": s.get("start", 0), "end": s.get("end", 0), "text": s.get("text", "")} for s in (res.get("segments") or [])]
    for fmt, conv in (("srt", subtitles.to_srt), ("vtt", subtitles.to_vtt)):
        if segs:
            st = f"ws_out_{fid}.{fmt}"
            (Path(UPLOAD_DIR) / st).write_text(conv(segs), encoding="utf-8")
            arts.append(ctx["register_artifact"](f"{Path(audio_file['name']).stem}.{fmt}", st, source="Whisper Speech AI (ZEROXAI)"))
    return {
        "ok": True,
        "summary": f"Đã bóc băng {audio_file['name']} ({len(text)} ký tự)",
        "output_text": text,
        "artifacts": arts,
        "suggested_tool": {"id": "whisper", "name": "Whisper Speech AI", "route": "/Whisper"},
    }


# ── Tool 3: Video Workspace GPU Enhance / FPS Interpolation ───
def _tool_video_enhance(args: dict, ctx: dict):
    import shutil

    from modules.video_workspace import db as vdb
    from modules.video_workspace import models as vmodels
    from modules.video_workspace import pipeline as vpipe
    from modules.video_workspace import probe as vprobe
    from modules.video_workspace import settings as vsettings
    from modules.video_workspace import worker as vworker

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
        target_fps = 120  # chính sách mặc định của Video Workspace: tối thiểu 120 fps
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
    prior_doc = (ctx.get("last_output_text") or "").strip()
    if prior_doc and ("điều" in prior_doc.lower() or "hợp đồng" in prior_doc.lower() or len(prior_doc) > 120):
        # Enrich legal retrieval query when chained right after doc.read / image.inspect
        question = f"{question}\nNgữ cảnh tài liệu cần đối chiếu: {prior_doc[:900]}"[:2000]
    hist = [
        {"role": m["role"], "content": str(m.get("content") or "")[:1200]}
        for m in (ctx.get("history") or [])[-6:]
        if isinstance(m, dict) and m.get("role") in ("user", "assistant") and m.get("content")
    ]
    res = legal_engine.answer(question, hist)
    ans = (res.get("answer") or "").strip()
    sources = res.get("sources") or []
    if not ans:
        return {"ok": False, "error": "Kho Legal RAG không trả về câu trả lời."}
    return {
        "ok": True,
        "summary": f"Tra cứu Legal RAG ({len(sources)} nguồn điều luật)",
        "output_text": ans,
        "sources": sources,
        "no_grounding": len(sources) == 0,
        "suggested_tool": {"id": "legal", "name": "AI Tư vấn pháp luật", "route": "/legal"},
    }


from core.office_create import _tool_create_excel, _tool_create_word  # noqa: E402,F401  (tách file)


# ── Tool 7: Safe Python Data & Math Sandbox (with Workspace File Staging & Self-Healing) ──
def _stage_workspace_data_files(tmpdir: str, ctx: dict, explicit_file_id=None) -> set[str]:
    """Copy attached / project / recent workspace data files (.csv, .xlsx, .xls, .json, .txt, .tsv, .md) into sandbox tmpdir."""
    staged = set()
    allowed_exts = (".csv", ".xlsx", ".xls", ".json", ".txt", ".tsv", ".md")
    candidates = []
    if explicit_file_id:
        f = _resolve_file_from_ctx(ctx, explicit_file_id, kind=None)
        if f:
            candidates.append(f)
    for att in ctx.get("attachments") or []:
        f = _resolve_file_from_ctx(ctx, att.get("id"), kind=None)
        if f:
            candidates.append(f)
    if ctx.get("last_artifact"):
        candidates.append(ctx["last_artifact"])
    pid = ctx.get("project_id")
    if pid:
        for f in ctx.get("all_files") or []:
            if f.get("project_id") == pid:
                candidates.append(f)
    for f in (ctx.get("all_files") or [])[:8]:
        candidates.append(f)

    for f in candidates[:12]:
        name = os.path.basename(str(f.get("name") or ""))
        stored = f.get("stored_name")
        if not name or not stored or not name.lower().endswith(allowed_exts):
            continue
        src = Path(UPLOAD_DIR) / stored
        if src.is_file() and src.stat().st_size <= 25 * 1024 * 1024:
            dst = Path(tmpdir) / name
            if not dst.exists():
                shutil.copy2(str(src), str(dst))
                staged.add(name)

    prev_txt = _resolve_text_from_ctx(ctx, None)
    if prev_txt:
        (Path(tmpdir) / "_prev_output.txt").write_text(prev_txt, encoding="utf-8")
        staged.add("_prev_output.txt")
    return staged


from core import py_sandbox  # noqa: E402
from core.py_sandbox import _PY_RUNNER, _is_python_code_safe, _sandbox_env  # noqa: E402,F401


def _tool_python_analysis(args: dict, ctx: dict):
    code = str(args.get("code") or "").strip()
    if code.startswith("```"):
        code = re.sub(r"^```(?:python|py)?\s*|\s*```$", "", code, flags=re.I).strip()
    if not code:
        return {"ok": False, "error": "Thiếu mã Python để chạy phân tích."}
    if not _is_python_code_safe(code):
        return {"ok": False, "error": "Mã phân tích chứa lệnh không được phép trong Python Sandbox."}

    with tempfile.TemporaryDirectory(prefix="zx_py_") as tmpdir:
        staged_names = _stage_workspace_data_files(tmpdir, ctx, args.get("file_id"))
        script = Path(tmpdir) / "run.py"

        def _exec_script(py_src: str):
            script.write_text(py_src, encoding="utf-8")
            return py_sandbox.run_script(str(script), tmpdir, timeout=15)

        try:
            proc = _exec_script(code)
        except TimeoutError:
            return {"ok": False, "error": "Python Sandbox quá thời gian giới hạn (15 giây)."}

        healed = False
        if proc.returncode != 0 and ctx.get("model") and args.get("auto_fix", True):
            # Automatic Self-Healing: ask Local LLM once to repair the Python traceback
            try:
                from core import llm

                err_trace = ((proc.stderr or proc.stdout or "")[-1200:]).strip()
                files_hint = f"Các tệp có sẵn trong thư mục hiện tại: {sorted(staged_names)}" if staged_names else ""
                fix_resp = llm.chat_json(
                    llm.resolve_model(ctx["model"]),
                    [
                        {
                            "role": "system",
                            "content": (
                                "Bạn là chuyên gia sửa lỗi Python của ZEROXAI. Dựa vào mã bị lỗi và traceback, "
                                'hãy sửa lại mã Python thuần (không dùng subprocess/requests/socket) và trả về JSON: {"code": "..."}.\n'
                                + files_hint
                            ),
                        },
                        {"role": "user", "content": f"Mã gốc:\n```python\n{code}\n```\n\nLỗi:\n{err_trace}"},
                    ],
                    temperature=0.1,
                    timeout=60,
                    name="zeroxai-py-heal",
                )
                fixed_code = str((fix_resp or {}).get("code") or "").strip()
                if fixed_code and _is_python_code_safe(fixed_code):
                    proc2 = _exec_script(fixed_code)
                    if proc2.returncode == 0:
                        proc = proc2
                        healed = True
            except Exception:
                pass

        stdout = (proc.stdout or "").strip()[:6000]
        stderr = (proc.stderr or "").strip()[:1000]
        if proc.returncode != 0:
            return {"ok": False, "error": f"Lỗi khi chạy Python Sandbox: {stderr or stdout}"}

        # Collect any newly created output files in tmpdir (excluding pre-staged input files)
        artifacts = []
        for f in Path(tmpdir).iterdir():
            if f.name == "run.py" or f.name in staged_names or not f.is_file():
                continue
            if f.suffix.lower() in (".csv", ".xlsx", ".png", ".txt", ".json"):
                fid = uuid.uuid4().hex[:10]
                stored = f"ws_out_{fid}{f.suffix.lower()}"
                (Path(UPLOAD_DIR) / stored).write_bytes(f.read_bytes())
                artifacts.append(ctx["register_artifact"](f.name, stored, source="Python Sandbox (ZEROXAI)"))

        heal_tag = " (đã tự động phát hiện & sửa lỗi mã)" if healed else ""
        return {
            "ok": True,
            "summary": f"Chạy Python Sandbox thành công{heal_tag} ({len(artifacts)} tệp xuất ra)",
            "output_text": stdout or "(Chạy xong, không có output văn bản)",
            "self_healed": healed,
            "artifacts": artifacts,
        }


from core.web_tools import _is_safe_public_url, _tool_web_fetch, _tool_web_search  # noqa: E402,F401  (tách file)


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


# ── Tool 13: VoxCPM Voice AI (Text-to-Speech) ─────────────────
def _tool_voxcpm_speak(args: dict, ctx: dict):
    import numpy as np
    import soundfile as sf

    from routes import speech as speech_route

    raw_speech = _resolve_text_from_ctx(ctx, args.get("text"))
    text = re.sub(r"[#*`_>|]+", " ", raw_speech)
    text = re.sub(r"\s+", " ", text).strip()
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
            try:
                import pymupdf as fitz
            except ImportError:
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


# ── Tool 17: GenReport (Technical Progress Report .docx) ───────
def _tool_genreport_generate(args: dict, ctx: dict):
    import genreport_service

    raw_text = _resolve_text_from_ctx(ctx, args.get("raw_text") or args.get("notes")) or str(ctx.get("prompt") or "").strip()
    if not raw_text:
        return {"ok": False, "error": "Thiếu ghi chú công việc (`raw_text`) để tạo báo cáo tiến độ."}
    payload = {
        "raw_text": raw_text,
        "full_name": str(args.get("full_name") or "AI Agent / Kỹ sư dự án").strip(),
        "department": str(args.get("department") or "Phòng Kỹ thuật & Phát triển").strip(),
        "position": str(args.get("position") or "Chuyên viên").strip(),
        "report_date": str(args.get("report_date") or "").strip(),
    }
    try:
        res = genreport_service.generate_word_report(payload)
    except Exception as exc:
        return {"ok": False, "error": f"GenReport gặp lỗi: {exc}"}

    art = None
    if res.get("filename") and ctx.get("register_artifact"):
        try:
            art = ctx["register_artifact"](res["filename"], res["filename"], source="GenReport AI")
        except Exception:
            art = {"name": res["filename"], "stored_name": res["filename"], "url": res.get("download_url")}
    return {
        "ok": True,
        "summary": f"Đã sinh báo cáo tiến độ Word (`{res.get('filename')}`)",
        "output_text": res.get("general_summary") or "Đã tạo báo cáo tiến độ thành công.",
        "report": res,
        "artifacts": [art] if art else [],
        "suggested_tool": {"id": "genreport", "name": "GenReport", "route": "/genreport"},
    }


# ── Tool 18: Trading AI (74 Claude Trading Skills) ─────────────
def _tool_trading_analyze(args: dict, ctx: dict):
    from modules.trading import engine as trading_engine

    skills = trading_engine.catalog()
    if not skills:
        return {"ok": False, "error": "Bộ kỹ năng Trading AI chưa sẵn sàng."}
    sid = str(args.get("skill_id") or "").strip()
    if not sid or not trading_engine.get_skill(sid):
        sid = skills[0]["id"]
    question = str(args.get("question") or ctx.get("prompt") or "").strip()
    if len(question) < 3:
        return {"ok": False, "error": "Vui lòng nhập câu hỏi hoặc yêu cầu phân tích giao dịch (`question`)."}
    data = str(args.get("data") or "").strip()
    try:
        ans = trading_engine.ask(sid, question, data=data)
    except Exception as exc:
        return {"ok": False, "error": f"Trading AI gặp lỗi: {exc}"}
    return {
        "ok": True,
        "summary": f"Trading AI (`{sid}`) đã hoàn tất phân tích",
        "skill_id": sid,
        "output_text": ans,
        "suggested_tool": {"id": "trading", "name": "Trading AI", "route": "/trading"},
    }


# ── Tool 19: Direct Local LLM Chat (GPU Ollama) ────────────────
def _tool_chat_ask(args: dict, ctx: dict):
    from core import llm

    prompt = str(args.get("prompt") or args.get("question") or ctx.get("prompt") or "").strip()
    if not prompt:
        return {"ok": False, "error": "Thiếu nội dung câu hỏi (`prompt`)."}
    system_prompt = str(args.get("system") or "Bạn là trợ lý AI trên nền tảng mở ZEROXAI / PM Tools Hub. Trả lời chính xác, rõ ràng.").strip()
    model = llm.resolve_model(ctx.get("model"))
    if not model:
        return {"ok": False, "error": "Local LLM (Ollama) hiện chưa sẵn sàng."}
    try:
        ans = llm.chat(
            model,
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": prompt}],
            temperature=float(args.get("temperature") or 0.3),
            timeout=180,
            name="zeroxai-open-chat",
        )
    except Exception as exc:
        return {"ok": False, "error": f"LLM gặp lỗi: {exc}"}
    return {
        "ok": True,
        "summary": f"Local LLM (`{model}`) đã trả lời",
        "model": model,
        "output_text": ans,
    }


# ── Tool 20: Project & Task Graph Management (PM Core) ─────────
def _tool_project_manage(args: dict, ctx: dict):
    import time as _time

    udir = ctx.get("user_dir")
    if not udir:
        return {"ok": False, "error": "Không xác định được thư mục workspace để quản lý dự án."}
    fp = os.path.join(udir, "projects.json")
    op = str(args.get("operation") or "list").lower().strip()

    try:
        with open(fp, encoding="utf-8") as f:
            projects = json.load(f)
            if not isinstance(projects, list):
                projects = []
    except (FileNotFoundError, json.JSONDecodeError):
        projects = []

    def _save(plist):
        os.makedirs(udir, exist_ok=True)
        tmp = fp + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(plist[:100], f, ensure_ascii=False, indent=1)
        os.replace(tmp, fp)

    if op == "list":
        if not projects:
            return {"ok": True, "summary": "Chưa có dự án nào trong workspace", "output_text": "Hiện chưa có dự án nào.", "projects": []}
        lines = []
        for p in projects[:20]:
            ts = p.get("tasks") or []
            done_n = sum(1 for t in ts if t.get("done"))
            lines.append(f"- **{p.get('name')}** (`id={p.get('id')}`) — {done_n}/{len(ts)} đầu việc hoàn thành")
        return {
            "ok": True,
            "summary": f"Danh sách {len(projects)} dự án trong workspace",
            "output_text": "\n".join(lines),
            "projects": projects[:20],
        }

    now_ms = int(_time.time() * 1000)
    raw_tasks = args.get("tasks") or []
    if isinstance(raw_tasks, str):
        raw_tasks = [x.strip() for x in re.split(r"[\n;]+", raw_tasks) if x.strip()]

    if op in ("create", "create_project"):
        name = str(args.get("name") or args.get("title") or "").strip()[:100]
        if not name:
            return {"ok": False, "error": "Cần tên dự án (`name`) khi tạo dự án mới."}
        task_objs = [{"id": uuid.uuid4().hex[:8], "title": str(t)[:200], "done": False} for t in raw_tasks if str(t).strip()]
        proj = {
            "id": uuid.uuid4().hex[:10],
            "name": name,
            "description": str(args.get("description") or "").strip()[:400],
            "status": "active",
            "modules": [],
            "tasks": task_objs,
            "created_at": now_ms,
            "updated_at": now_ms,
        }
        projects.insert(0, proj)
        _save(projects)
        return {
            "ok": True,
            "summary": f"Đã tạo dự án `{name}` ({len(task_objs)} đầu việc)",
            "output_text": f"Đã tạo dự án **{name}** (`id={proj['id']}`) với {len(task_objs)} đầu việc khởi tạo.",
            "project": proj,
            "suggested_tool": {"id": "projects", "name": "Projects", "route": "/projects"},
        }

    target_pid = args.get("project_id") or ctx.get("project_id")
    proj = next((p for p in projects if p.get("id") == target_pid), None) if target_pid else (projects[0] if projects else None)
    if not proj:
        return {"ok": False, "error": "Không tìm thấy dự án để cập nhật đầu việc. Hãy tạo dự án trước."}

    if op in ("add_tasks", "add_task"):
        single = str(args.get("task_title") or "").strip()
        if single and single not in raw_tasks:
            raw_tasks.append(single)
        if not raw_tasks:
            return {"ok": False, "error": "Cần danh sách `tasks` hoặc `task_title` để thêm đầu việc."}
        existing_titles = {str(t.get("title") or "").lower() for t in (proj.get("tasks") or [])}
        added = 0
        proj.setdefault("tasks", [])
        for t in raw_tasks:
            clean_t = str(t).strip()[:200]
            if clean_t and clean_t.lower() not in existing_titles:
                proj["tasks"].append({"id": uuid.uuid4().hex[:8], "title": clean_t, "done": False})
                existing_titles.add(clean_t.lower())
                added += 1
        proj["updated_at"] = now_ms
        _save(projects)
        return {
            "ok": True,
            "summary": f"Đã thêm {added} đầu việc vào dự án `{proj['name']}`",
            "output_text": f"Đã bổ sung **{added} đầu việc** vào dự án **{proj['name']}** (tổng {len(proj['tasks'])} đầu việc).",
            "project": proj,
        }

    if op in ("complete_task", "done"):
        kw = str(args.get("task_title") or args.get("task_id") or "").strip().lower()
        if not kw:
            return {"ok": False, "error": "Cần `task_title` hoặc `task_id` để đánh dấu hoàn thành."}
        matched = 0
        for t in proj.get("tasks") or []:
            if kw == str(t.get("id") or "").lower() or kw in str(t.get("title") or "").lower():
                t["done"] = True
                matched += 1
        proj["updated_at"] = now_ms
        _save(projects)
        return {
            "ok": True,
            "summary": f"Đã đánh dấu hoàn thành {matched} đầu việc trong `{proj['name']}`",
            "output_text": f"Đã cập nhật hoàn thành **{matched}** đầu việc trong dự án **{proj['name']}**.",
            "project": proj,
        }

    return {"ok": False, "error": f"Operation `{op}` không hợp lệ (hỗ trợ: list, create, add_tasks, complete_task)."}


# ── Tool 21: Persistent Long-Term Memory Management ────────────
def _tool_memory_manage(args: dict, ctx: dict):
    from core import memory_store

    udir = ctx.get("user_dir")
    if not udir:
        return {"ok": False, "error": "Không có thư mục workspace để lưu bộ nhớ."}
    op = str(args.get("operation") or "search").lower().strip()
    if op in ("remember", "add", "save"):
        txt = _resolve_text_from_ctx(ctx, args.get("text"))
        if not txt:
            return {"ok": False, "error": "Cần nội dung `text` để ghi nhớ."}
        item = memory_store.add_memory(udir, txt[:400], category=str(args.get("category") or "agent"), source="tool")
        return {
            "ok": True,
            "summary": f"Đã ghi nhớ: {item['text'][:80]}",
            "output_text": f"Đã lưu vào bộ nhớ dài hạn: `{item['text']}`",
            "memory": item,
        }
    q = str(args.get("query") or args.get("text") or ctx.get("prompt") or "").strip()
    if op in ("forget", "delete", "remove"):
        hit = memory_store.search_memories(udir, query=q, limit=1) if q else []
        if not hit or not (memory_store._tokens(q) & memory_store._tokens(hit[0].get("text", ""))):
            return {"ok": False, "error": "Không tìm thấy ký ức nào khớp để xoá."}
        memory_store.delete_memory(udir, hit[0]["id"])
        return {"ok": True, "summary": "Đã quên 1 ký ức", "output_text": f"Đã xoá khỏi bộ nhớ dài hạn: `{hit[0]['text']}`"}
    items = memory_store.search_memories(udir, query=q, limit=15) if op == "search" else memory_store.list_memories(udir)[:20]
    out = "\n".join(f"- [{m.get('category', 'note')}] {m.get('text')}" for m in items) or "Chưa có mục ghi nhớ nào."
    return {
        "ok": True,
        "summary": f"Truy xuất {len(items)} mục từ Bộ nhớ dài hạn",
        "output_text": out,
        "memories": items,
    }


# ── Tool 21b: Nhớ lại hội thoại cũ (giai đoạn 2) ─────────────────
def _tool_memory_recall_chats(args: dict, ctx: dict):
    from core import memory_store

    udir = ctx.get("user_dir")
    if not udir or not memory_store.is_personal(ctx.get("user")):
        return {"ok": False, "error": "Cần đăng nhập để ZEROXAI lục lại các cuộc trò chuyện cũ của bạn."}
    q = str(args.get("query") or ctx.get("prompt") or "").strip()
    hits = memory_store.search_conversations(udir, q, limit=int(args.get("limit") or 4), skip_texts=[ctx.get("prompt")])
    if not hits:
        return {"ok": True, "summary": "Không thấy hội thoại cũ nào liên quan",
                "output_text": "Không tìm thấy cuộc trò chuyện cũ nào khớp với nội dung này."}
    blocks = []
    for h in hits:
        when = time.strftime("%d/%m/%Y %H:%M", time.localtime((h["created_at"] or 0) / 1000)) if h["created_at"] else ""
        blocks.append(f"### {h['title']} ({when})\nNgười dùng hỏi: {h['question']}\nZEROXAI đã trả lời: {h['answer']}")
    return {"ok": True, "summary": f"Tìm thấy {len(hits)} đoạn hội thoại cũ liên quan",
            "output_text": "\n\n".join(blocks), "matches": hits}


# ── Tool 21c: Hẹn lịch tác vụ tự động từ khung chat (giai đoạn 2) ──
def _tool_automation_schedule(args: dict, ctx: dict):
    from core import automation_runner

    udir, user = ctx.get("user_dir"), ctx.get("user") or {}
    if not udir or not auth.is_account(user):  # khách/bot ẩn danh không được giữ GPU chạy định kỳ
        return {"ok": False, "error": "Cần đăng nhập để hẹn lịch tác vụ tự động (lịch chạy bằng tài khoản của bạn)."}
    op = str(args.get("operation") or "create").lower().strip()
    items = automation_runner.list_automations(udir)
    if op == "list":
        lines = [f"- {a['name']}: {automation_runner.schedule_label(a)}" + ("" if a.get("enabled") else " (đang tắt)") for a in items]
        return {"ok": True, "summary": f"{len(items)} tác vụ tự động", "output_text": "\n".join(lines) or "Chưa có tác vụ tự động nào."}
    if sum(1 for a in items if a.get("enabled")) >= 20:
        return {"ok": False, "error": "Đã có 20 tác vụ tự động đang bật; hãy tắt/xoá bớt trong mục Tự động hoá."}
    parsed = automation_runner.parse_schedule(str(args.get("request") or ctx.get("prompt") or ""))
    task = str(args.get("task") or "").strip() or parsed.get("task") or ""
    if args.get("time_hhmm") and re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", str(args["time_hhmm"])):
        parsed = {**parsed, "time_hhmm": str(args["time_hhmm"])}
        if parsed.get("schedule_type") in (None, "interval"):
            parsed["schedule_type"] = "daily"
    elif args.get("interval_minutes"):
        parsed = {**parsed, "schedule_type": "interval", "interval_minutes": max(15, min(1440, int(args["interval_minutes"])))}
    if parsed.get("error") and not parsed.get("schedule_type"):
        return {"ok": False, "error": parsed["error"]}
    if len(task) < 4:
        return {"ok": False, "error": "Chưa rõ cần làm gì theo lịch."}
    item = automation_runner.create_automation(
        udir, name=str(args.get("name") or task)[:60], prompt=task,
        schedule_type=parsed["schedule_type"], time_hhmm=parsed.get("time_hhmm", "08:00"),
        interval_minutes=parsed.get("interval_minutes", 60), project_id=ctx.get("project_id"), user_email=user.get("email", ""),
        weekdays=parsed.get("weekdays"), day_of_month=parsed.get("day_of_month"),
    )
    when = automation_runner.schedule_label(item)
    return {"ok": True, "summary": f"Đã hẹn lịch: {when}", "automation": item,
            "output_text": f"Đã tạo tác vụ tự động **{item['name']}**, chạy {when} (giờ máy chủ). "
                           "Mỗi lần chạy, kết quả được lưu thành một cuộc trò chuyện mới tên '[Auto] …' và báo ở chuông thông báo. "
                           "Có thể tắt/sửa/xoá trong mục Tự động hoá."}


# ── Tool 22: Worldview Multi-Angle Briefing (5 phút chuyện thế giới) ──
def _tool_worldview_briefing(args: dict, ctx: dict):
    from core import llm

    topic = str(args.get("topic") or args.get("question") or ctx.get("prompt") or "").strip()
    if len(topic) < 4:
        return {"ok": False, "error": "Vui lòng nhập chủ đề hoặc vấn đề cần phân tích đa chiều (`topic`)."}
    web_res = _tool_web_search({"query": topic, "max_results": 6}, ctx)
    evidence = web_res.get("output_text") or ""
    model = llm.resolve_model(ctx.get("model"))
    if not model:
        return {
            "ok": bool(evidence),
            "summary": f"Tổng hợp nguồn web cho `{topic[:60]}`",
            "output_text": evidence or "Chưa kết nối được Local LLM để tổng hợp bài đọc.",
        }
    prompt_wv = (
        f"Chủ đề / Vấn đề: {topic}\n\n"
        f"Dữ kiện & thảo luận thu thập mới nhất:\n{evidence}\n\n"
        "Hãy viết một bài đọc '5 phút chuyện thế giới' sắc sảo bằng tiếng Việt gồm 3 phần rõ ràng:\n"
        "1. **Thế giới đang nói gì?** (tóm tắt dữ kiện thực tế & các con số/nguồn)\n"
        "2. **Các góc nhìn đối lập** (phân tích công bằng lập luận của các phe)\n"
        "3. **Góc nhìn mở & Hành động thực tế** (gợi mở tư duy tiến bộ, ứng dụng được ngay)"
    )
    ans = llm.chat(model, [{"role": "user", "content": prompt_wv}], temperature=0.35, timeout=180, name="zeroxai-worldview")
    return {
        "ok": True,
        "summary": f"Đã tổng hợp bài đọc đa chiều: {topic[:70]}",
        "output_text": ans,
        "suggested_tool": {"id": "worldview", "name": "5 phút chuyện thế giới", "route": "/5-phut-chuyen-the-gioi"},
    }


# ── Tool 23: Web Designer Structural & Design Token Inspector ──
def _tool_webdesigner_inspect_url(args: dict, ctx: dict):
    url = str(args.get("url") or "").strip()
    if not _is_safe_public_url(url):
        return {"ok": False, "error": "URL không hợp lệ hoặc thuộc mạng nội bộ không được phép truy cập."}
    try:
        from core import (
            netguard,  # theo dõi redirect + chặn DNS rebinding (requests.get thẳng sẽ đi theo redirect vào mạng nội bộ)
        )

        body, _ctype, _final = netguard.fetch(url, timeout=15, max_bytes=5 * 1024 * 1024,
                                              headers={"User-Agent": "Mozilla/5.0 (ZEROXAI WebDesigner Inspector/2.0)"})
        html = body.decode("utf-8", errors="replace")[:250000]
    except Exception as exc:
        return {"ok": False, "error": f"Không tải được `{url}`: {exc}"}

    title_m = re.search(r"<title[^>]*>(.*?)</title>", html, flags=re.I | re.S)
    title = re.sub(r"\s+", " ", title_m.group(1)).strip() if title_m else ""
    desc_m = re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']+)["\']', html, flags=re.I)
    desc = desc_m.group(1).strip() if desc_m else ""
    headings = [
        f"{tag.upper()}: {re.sub(r'<[^>]+>|\\s+', ' ', txt).strip()}"
        for tag, txt in re.findall(r"<(h[1-3])[^>]*>(.*?)</\1>", html, flags=re.I | re.S)[:20]
        if re.sub(r"<[^>]+>|\s+", " ", txt).strip()
    ]
    colors = sorted(set(c.upper() for c in re.findall(r"#[0-9a-fA-F]{6}\b", html)))[:16]
    sections_count = len(re.findall(r"<(section|header|footer|nav|main|article)\b", html, flags=re.I))
    buttons_count = len(re.findall(r"<button\b", html, flags=re.I))

    blueprint = {
        "url": url,
        "title": title,
        "description": desc,
        "semantic_sections": sections_count,
        "buttons": buttons_count,
        "color_palette": colors,
        "headings": headings,
    }
    md_out = (
        f"### Bản thiết kế cấu trúc Web: {title or url}\n"
        f"- **URL**: {url}\n"
        f"- **Mô tả**: {desc or '(không có)'}\n"
        f"- **Cấu trúc ngữ nghĩa**: {sections_count} khối (`section/header/nav/main/footer`), {buttons_count} nút tương tác\n"
        f"- **Bảng mã màu phát hiện**: {', '.join(colors) if colors else '(CSS ngoài)'}\n"
        "- **Phân cấp tiêu đề chính**:\n" + ("\n".join(f"  - {h}" for h in headings[:12]) or "  - (trống)")
    )
    return {
        "ok": True,
        "summary": f"Đã phân tích cấu trúc UI/UX trang `{title[:50] or url[:50]}`",
        "output_text": md_out,
        "blueprint": blueprint,
        "suggested_tool": {"id": "webdesigner", "name": "Web Designer", "route": "/web-designer"},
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
        "description": "Nâng khung hình bằng AI (mặc định tối thiểu 120fps, nguồn cao hơn giữ nguyên) hoặc upscale video thật trên GPU bằng Video Workspace.",
        "params": {"file_id": "optional id", "target_fps": "30|50|60|120 (mặc định 120; giá trị khác làm tròn lên)", "scale": "1|2|4"},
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
    "genreport.generate": {
        "module_id": "genreport",
        "permission": None,
        "description": "Tự động mở rộng ghi chú công việc ngắn thành báo cáo tiến độ kỹ thuật chuyên sâu và xuất tệp Word (.docx).",
        "params": {
            "raw_text": "ghi chú công việc thô",
            "full_name": "tên người lập (tùy chọn)",
            "department": "phòng ban (tùy chọn)",
            "position": "chức vụ (tùy chọn)",
            "report_date": "ngày báo cáo (tùy chọn)",
        },
        "handler": _tool_genreport_generate,
    },
    "trading.analyze": {
        "module_id": "trading",
        "permission": None,
        "description": "Phân tích thị trường, danh mục, kế hoạch lệnh và quản trị rủi ro bằng 74 kỹ năng Trading AI.",
        "params": {"question": "yêu cầu phân tích", "skill_id": "mã skill (tùy chọn)", "data": "dữ liệu giá/lệnh (tùy chọn)"},
        "handler": _tool_trading_analyze,
    },
    "chat.ask": {
        "module_id": "chat",
        "permission": None,
        "description": "Gọi trực tiếp mô hình ngôn ngữ lớn (Local LLM trên GPU) để suy luận, viết mã, dịch thuật hoặc tóm tắt.",
        "params": {"prompt": "nội dung yêu cầu", "system": "chỉ dẫn hệ thống (tùy chọn)"},
        "handler": _tool_chat_ask,
    },
    "project.manage": {
        "module_id": "chat",
        "permission": None,
        "description": "Quản lý dự án & đầu việc PM (liệt kê dự án, tạo dự án mới, thêm danh sách task, đánh dấu hoàn thành task).",
        "params": {
            "operation": "list|create|add_tasks|complete_task",
            "name": "tên dự án (khi create)",
            "tasks": ["Đầu việc 1", "Đầu việc 2"],
            "task_title": "tên đầu việc (khi add_tasks / complete_task)",
            "project_id": "id dự án (tùy chọn)",
        },
        "handler": _tool_project_manage,
    },
    "memory.manage": {
        "module_id": "chat",
        "permission": None,
        "description": "Ghi nhớ thông tin/quy tắc vào Bộ nhớ dài hạn hoặc tìm kiếm lại ký ức theo ngữ cảnh.",
        "params": {"operation": "remember|search|list|forget", "text": "nội dung cần nhớ", "query": "từ khóa tìm kiếm / ký ức cần quên"},
        "handler": _tool_memory_manage,
    },
    "memory.recall_chats": {
        "module_id": "chat",
        "permission": None,
        "description": "Lục lại các cuộc trò chuyện CŨ của người dùng (khi họ nhắc 'lần trước', 'hôm qua mình hỏi…', 'nhắc lại…').",
        "params": {"query": "chủ đề cần nhớ lại"},
        "handler": _tool_memory_recall_chats,
    },
    "automation.schedule": {
        "module_id": "chat",
        "permission": None,
        "description": "Hẹn lịch cho ZEROXAI tự làm một việc định kỳ (hằng ngày, hằng tuần theo thứ, hằng tháng theo ngày, hoặc mỗi N phút), vd 'mỗi sáng 8h tóm tắt giá vàng', 'thứ 2 hằng tuần 9h lập kế hoạch'.",
        "params": {"operation": "create|list", "request": "câu hẹn lịch nguyên văn", "task": "việc cần làm mỗi lần chạy",
                   "time_hhmm": "HH:MM (hằng ngày)", "interval_minutes": "số phút (lặp)"},
        "handler": _tool_automation_schedule,
    },
    "worldview.briefing": {
        "module_id": "worldview",
        "permission": None,
        "description": "Tổng hợp bài đọc đa chiều '5 phút chuyện thế giới': thu thập tin tức/thảo luận mới và phân tích các góc nhìn đối lập.",
        "params": {"topic": "chủ đề hoặc câu hỏi cần phân tích đa chiều"},
        "handler": _tool_worldview_briefing,
    },
    "webdesigner.inspect_url": {
        "module_id": "webdesigner",
        "permission": None,
        "description": "Phân tích cấu trúc UI/UX, phân cấp tiêu đề, khối ngữ nghĩa và bảng mã màu từ một URL trang web công khai.",
        "params": {"url": "https://..."},
        "handler": _tool_webdesigner_inspect_url,
    },
    "ui.open_module": {
        "module_id": "chat",
        "permission": None,
        "description": "Tự động mở một module/trang giao diện trên ZEROXAI.",
        "params": {"route": "/Image|/Whisper|/video|...", "name": "tên hiển thị"},
        "handler": _tool_open_module,
    },
}


def is_admin_user(user) -> bool:
    """ctx['user'] chỉ mang role=admin khi đăng nhập thật bằng tài khoản admin (khách/bot luôn là 'user')."""
    return isinstance(user, dict) and user.get("role") == "admin"


def catalog_for_llm(user: dict) -> list:
    """Return tool schemas allowed for `user` so the LLM Planner can choose & chain them."""
    out = []
    for name, spec in TOOLS.items():
        perm = spec.get("permission")
        if perm and not auth.can(user, perm):
            continue
        if spec.get("admin_only") and not is_admin_user(user):
            continue
        out.append({"name": name, "description": spec["description"], "params": spec["params"]})
    return out


from core import briefing as _briefing  # noqa: E402
from core import browser_tools as _browser_tools  # noqa: E402
from core import data_analyst as _data_analyst  # noqa: E402
from core import doc_tools as _doc_tools  # noqa: E402
from core import excel_tools as _excel_tools  # noqa: E402
from core import goals as _goals  # noqa: E402
from core import knowledge as _knowledge  # noqa: E402
from core import mcp_client as _mcp_client  # noqa: E402
from core import reach as _reach  # noqa: E402
from core import recipes as _recipes  # noqa: E402
from core import research as _research  # noqa: E402
from core import watchers as _watchers  # noqa: E402

TOOLS.update(_doc_tools.TOOLS)
TOOLS.update(_excel_tools.TOOLS)
TOOLS.update(_browser_tools.TOOLS)
TOOLS.update(_research.TOOLS)
TOOLS.update(_reach.TOOLS)
TOOLS.update(_watchers.TOOLS)
TOOLS.update(_recipes.TOOLS)
TOOLS.update(_briefing.TOOLS)
TOOLS.update(_knowledge.TOOLS)
TOOLS.update(_goals.TOOLS)
TOOLS.update(_data_analyst.TOOLS)

from modules.games import arena as _arena  # noqa: E402

TOOLS.update(_arena.TOOLS)  # nhờ đánh cờ hộ ở Đấu trường
_mcp_client.register(TOOLS)  # tool của MCP server bên ngoài: mcp.<server>.<tool>


def execute_tool(name: str, args: dict, ctx: dict) -> dict:
    spec = TOOLS.get(name)
    if not spec:
        return {"ok": False, "error": f"Không tìm thấy công cụ `{name}`."}
    perm = spec.get("permission")
    if perm and not auth.can(ctx.get("user"), perm):
        return {"ok": False, "error": f"Tài khoản của bạn chưa được cấp quyền dùng module `{perm}`."}
    if spec.get("admin_only") and not is_admin_user(ctx.get("user")):
        return {"ok": False, "error": f"Công cụ `{name}` chỉ dành cho quản trị viên (chạy lệnh/ghi dữ liệu/dùng tài khoản riêng)."}
    import time as _time

    from core import governance

    level = governance.risk(name, args, spec)
    if level == 2 and not ctx.get("approved_call"):  # L2: dừng lại chờ người dùng bấm Duyệt (L3 đã chỉ cho admin ở trên)
        ap = governance.request(ctx.get("user_dir"), name, args, level)
        governance.audit(ctx.get("user"), name, args, level, False, "chờ duyệt")
        return {"ok": False, "needs_approval": ap, "error": f"Cần bạn duyệt trước khi làm: {ap['label']}"}
    _t0 = _time.time()
    try:
        res = spec["handler"](args or {}, ctx)
    except Exception as exc:  # lỗi bên trong công cụ: trả {ok:false} có lý do, không văng ra thành 500 "Lỗi máy chủ"
        import traceback

        traceback.print_exc()
        from core import llm as _llm

        if isinstance(exc, _llm.LLMError):
            msg = f"AI cục bộ chưa trả lời được: {exc}. GPU có thể đang bận (video/ảnh), thử lại sau ít phút."
        else:
            msg = f"Công cụ `{name}` gặp lỗi: {type(exc).__name__}: {exc}"
        res = {"ok": False, "error": msg}
    if level >= 1:
        governance.audit(ctx.get("user"), name, args, level, isinstance(res, dict) and res.get("ok"),
                         "đã duyệt" if ctx.get("approved_call") else "")
    try:  # Brain: ghi kinh nghiệm (lỗi → AI tự rút bài học); trả id để người dùng chấm 👍/👎
        from core import brain

        exp_id = brain.record(name, args, ctx, res, (_time.time() - _t0) * 1000, ctx.get("brain_lesson_ids"))
        if exp_id and isinstance(res, dict):
            res["experience_id"] = exp_id
    except Exception:
        pass
    if not (isinstance(res, dict) and res.get("ok")):
        return res
    if isinstance(res, dict) and res.get("ok") and ctx.get("user_dir") and name != "ui.open_module":
        try:
            context_bus.record_execution(
                ctx["user_dir"],
                tool=name,
                module=spec.get("module_id") or "",
                summary=res.get("summary") or "",
                output_text=res.get("output_text") or "",
                artifacts=res.get("artifacts") or [],
            )
        except Exception:
            pass
    return res
