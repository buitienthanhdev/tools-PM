"""Bước 3-4 của quy trình clone-website (Build + Compare) bằng AI local có thị giác (Ollama).

Mỗi phần trang: ảnh chụp phần đó + số đo/chữ thật/tài sản → AI viết một đoạn HTML (Tailwind) → làm sạch
(bỏ script/iframe/sự kiện, vô hiệu gửi form và ô mật khẩu) → ghép index.html → chụp lại desktop/mobile để so sánh."""

import base64
import html as htmlmod
import io
import json
import os
import re
import time

from core import llm

from . import observe

TAILWIND = "https://cdn.tailwindcss.com/3.4.17"

SYSTEM = """Bạn là kỹ sư front-end đang làm bước "Build" của quy trình clone-website (ai-website-cloner-template):
dựng lại CHÍNH XÁC một phần của trang web từ ảnh chụp và số đo thật, thành HTML dùng Tailwind CSS v3 (đã nạp sẵn).

Quy tắc:
- Chỉ trả về MỘT đoạn HTML, gốc là một thẻ <header>, <nav>, <section>, <footer> hoặc <div>. Không ``` , không giải thích,
  không <html>/<head>/<body>, không <script>, không <style> (trừ khi thật cần một vài quy tắc nhỏ), không iframe.
- Khớp nguồn trước, chưa thêm thẩm mỹ riêng: bố cục, khoảng cách, cỡ chữ, độ đậm, màu, bo góc, căn lề theo ẢNH và SỐ ĐO.
  Dùng giá trị tuỳ ý của Tailwind khi cần: text-[56px], leading-[1.1], tracking-[-0.02em], bg-[#0b0b0f], max-w-[1200px].
- Chữ: dùng NGUYÊN VĂN chữ thật đã cho (giữ ngôn ngữ gốc), không bịa thêm, không lorem ipsum.
- Ảnh: chỉ dùng đường dẫn nội bộ trong danh sách tài sản (vd. assets/03-hero-ab12cd.webp), giữ alt, object-fit như nguồn.
  Thiếu ảnh thì dùng khối màu cùng kích thước (div có nền), KHÔNG dùng link ảnh ngoài. Logo/icon SVG có file thì dùng <img src>.
- Responsive mobile-first: khổ hẹp xếp dọc; dùng md:/lg: để ra bố cục desktop như ảnh (ảnh chụp ở khổ 1440px).
  Menu nhiều mục trên mobile: dùng <details><summary>.
- Thanh đầu trang cố định: dùng sticky top-0 (KHÔNG dùng fixed, vì các phần được xếp nối tiếp nhau).
- Liên kết giữ href thật. Form: không có thuộc tính action, không có ô mật khẩu.
- Ảnh nền đã tải: style="background-image:url('assets/...')" + bg-cover bg-center."""

EDIT_NOTE = """\nYêu cầu chỉnh sửa của người dùng cho phần này (áp dụng lên đoạn HTML hiện tại, giữ nguyên phần còn lại):
{instruction}

Đoạn HTML hiện tại:
{current}"""


def _img_b64(path, max_w=1024, max_h=1800):
    from PIL import Image

    with Image.open(path) as im:
        im = im.convert("RGB")
        scale = min(1.0, max_w / im.width, max_h / max(im.height, 1))
        if scale < 1:
            im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))))
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=82)
    return base64.b64encode(buf.getvalue()).decode()


def section_payload(ex, i):
    s = ex["sections"][i]
    keep = {k: s[k] for k in ("tag", "box", "position", "bg", "color", "padding", "layout", "headings", "text",
                              "headingFont", "bodyFont", "links", "buttons", "inputs")}
    keep["images"] = [{k: v for k, v in im.items() if k != "src"} | {"local": im.get("local") or "(không tải được)"}
                      for im in s["images"]]
    keep["backgrounds"] = [{"local": b.get("local") or "(không tải được)", "w": b["w"], "h": b["h"]} for b in s["backgrounds"]]
    keep["svgFiles"] = s.get("svgFiles", [])
    return keep


def _messages(ex, i, notes, instruction=None, current=None):
    page = {"title": ex["title"], "lang": ex["lang"], "bodyFont": ex["body"], "palette": ex["palette"][:10],
            "googleFonts": ex["googleFonts"]["google"], "cssVars": dict(list(ex["cssVars"].items())[:24]),
            "section": f"{i + 1}/{len(ex['sections'])}", "viewport": "1440px desktop"}
    user = (f"Trang: {json.dumps(page, ensure_ascii=False)}\n\nPhần cần dựng (số đo thật từ DOM):\n"
            f"{json.dumps(section_payload(ex, i), ensure_ascii=False)}")
    if notes:
        user += f"\n\nYêu cầu riêng cho cả trang (áp dụng sau khi đã khớp bố cục nguồn):\n{notes}"
    if instruction:
        user += EDIT_NOTE.format(instruction=instruction, current=current or "")
    user += "\n\nẢnh đính kèm là ảnh chụp phần này ở khổ 1440px. Trả về đoạn HTML."
    return [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user, "images": [ex["_b64"][i]]}]


_RE_SCRIPT = re.compile(r"<(script|iframe|object|embed|frame|frameset|base|meta|link)\b[^>]*>.*?</\1\s*>|"
                        r"<(script|iframe|object|embed|frame|base|meta|link)\b[^>]*/?>", re.S | re.I)


def clean_fragment(text):
    """Làm sạch đầu ra AI: bỏ ``` , khung html/body, script/iframe/sự kiện on*, javascript: ; vô hiệu form + mật khẩu."""
    t = re.sub(r"^```[a-z]*\s*|```\s*$", "", (text or "").strip(), flags=re.I | re.M).strip()
    m = re.search(r"<body[^>]*>(.*)</body>", t, re.S | re.I)
    if m:
        t = m.group(1)
    t = re.sub(r"<!doctype[^>]*>|</?(html|head|body)\b[^>]*>|<title>.*?</title>", "", t, flags=re.S | re.I)
    a, b = t.find("<"), t.rfind(">")
    t = t[a:b + 1] if a >= 0 and b > a else ""
    t = _RE_SCRIPT.sub("", t)
    t = re.sub(r"\s(on[a-z]+)\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", "", t, flags=re.I)
    t = re.sub(r"(href|src|action|formaction)\s*=\s*([\"'])\s*javascript:[^\"']*\2", r'\1="#"', t, flags=re.I)
    t = re.sub(r"\s(action|formaction|method)\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", "", t, flags=re.I)
    t = re.sub(r"<form\b", '<form onsubmit="return false"', t, flags=re.I)  # chặn gửi (thêm sau khi đã gỡ on*)
    t = re.sub(r"<input\b([^>]*?)type\s*=\s*([\"']?)password\2", r'<input\1type="text" disabled placeholder="(đã vô hiệu)" data-wd-password', t, flags=re.I)
    # Thẻ gốc "fixed" (header cố định) sẽ thành cao 0 và đè phần sau → đổi sang sticky
    t = re.sub(r"^(<[a-z]+\b[^>]*\bclass\s*=\s*\"[^\"]*?)(?<![\w:-])fixed(?![\w-])", r"\1sticky", t, count=1, flags=re.I)
    return t.strip()


def available_assets(ex):
    names = set(ex["assets"].values())
    for s in ex["sections"]:
        names.update(s.get("svgFiles", []))
    return sorted(names)


def fix_assets(frag, names):
    """AI hay tự đặt tên file (assets/auth0-logo.svg) thay vì tên thật (assets/07-auth0-logo-ab12cd.svg) → nối về
    file thật gần tên nhất; không khớp thì bỏ ảnh (giữ khối) để không hiện ảnh hỏng. Link ảnh ngoài cũng bị bỏ."""
    import difflib

    real = set(names)
    stems = {re.sub(r"^\d+-|-[0-9a-f]{6}(?=\.\w+$)", "", n.split("/")[-1]): n for n in names}

    def resolve(path):
        if path in real:
            return path
        base = path.split("/")[-1]
        hit = difflib.get_close_matches(base, list(stems), n=1, cutoff=0.6)
        return stems[hit[0]] if hit else None

    def src(m):
        p = resolve(m.group(2))
        return f'{m.group(1)}"{p}"' if p else f'{m.group(1)}"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-wd-missing="{htmlmod.escape(m.group(2))}"'

    frag = re.sub(r'(\b(?:src|poster)\s*=\s*)["\'](assets/[^"\']+)["\']', src, frag, flags=re.I)
    frag = re.sub(r'(\b(?:src|poster)\s*=\s*)["\'](https?://[^"\']+)["\']',
                  lambda m: f'{m.group(1)}"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-wd-missing="{htmlmod.escape(m.group(2))}"', frag, flags=re.I)
    frag = re.sub(r"(\bsrcset\s*=\s*)([\"'])[^\"']*\2", "", frag, flags=re.I)

    def bg(m):
        p = resolve(m.group(2))
        return f"url('{p}')" if p else "none"

    return re.sub(r"url\(\s*(['\"]?)(assets/[^'\")]+)\1\s*\)", bg, frag)


def generate_section(ex, i, cfg, notes="", instruction=None, current=None, on_wait=None):
    out = llm.chat(cfg["model"], _messages(ex, i, notes, instruction, current), num_ctx=cfg["num_ctx"],
                   num_predict=cfg["num_predict"], temperature=0.2, name="webdesigner", on_wait=on_wait, timeout=900)
    frag = fix_assets(clean_fragment(out), available_assets(ex))
    if not frag:
        raise llm.LLMError(f"AI không trả về HTML cho phần {i + 1}")
    return frag


def assemble(ex, fragments, notes=""):
    fonts = ex["googleFonts"]["google"]
    link = ""
    if fonts:
        specs = ex["googleFonts"].get("specs") or {}
        fam = "&".join("family=" + f.replace(" ", "+") + specs.get(f, "") for f in fonts)
        link = (f'<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
                f'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{fam}&display=swap">')
    body = ex["body"]
    fam = body["font"] or "system-ui, sans-serif"
    if fonts:  # tên font của next/font ("__Inter_ab12") không khớp tên Google → đặt tên Google lên đầu
        fam = f"'{fonts[0]}', {fam}"
    icon = f'<link rel="icon" href="{htmlmod.escape(ex["faviconLocal"])}">' if ex.get("faviconLocal") else ""
    parts = "\n".join(f'<div data-wd-section="{i + 1}">\n{f}\n</div>' for i, f in enumerate(fragments))
    return f"""<!doctype html>
<html lang="{htmlmod.escape(ex['lang'] or 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{htmlmod.escape(ex['title'] or 'Bản dựng')}</title>
<!-- Bản dựng lại từ {htmlmod.escape(ex['finalUrl'])} lúc {time.strftime('%Y-%m-%d %H:%M')} bằng PM Tools Web Designer
     (quy trình JCodesMore/ai-website-cloner-template, MIT). Chỉ dùng cho trang bạn sở hữu hoặc được phép dựng lại;
     logo, thương hiệu, nội dung gốc thuộc về chủ sở hữu. -->
{icon}{link}
<script src="{TAILWIND}"></script>
<style>
html{{-webkit-text-size-adjust:100%}}
body{{margin:0;font-family:{fam};font-size:{body['size']};line-height:{body['lineHeight']};color:{body['color']};background:{body['bg']}}}
img,video{{max-width:100%}}
</style>
</head>
<body>
{parts}
</body>
</html>
"""


def compare(job_dir, cfg):
    """Mở bản dựng (file://) trong Chrome, chỉ cho nạp Tailwind CDN + Google Fonts; chụp desktop/mobile,
    ghi nhận lỗi JS, ảnh hỏng, tràn ngang mobile."""
    from playwright.sync_api import sync_playwright

    allow = ("cdn.tailwindcss.com", "fonts.googleapis.com", "fonts.gstatic.com")
    url = "file:///" + os.path.abspath(os.path.join(job_dir, "site", "index.html")).replace("\\", "/")
    gaps, heights = [], []
    with sync_playwright() as pw:
        browser = observe.launch(pw, cfg)
        try:
            for name, vp, mobile in (("desktop", observe.DESKTOP, False), ("mobile", observe.MOBILE, True)):
                ctx = browser.new_context(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=2 if mobile else 1,
                                          is_mobile=mobile, has_touch=mobile, service_workers="block")
                ctx.route(re.compile(r"^(https?|wss?)://"), lambda r: r.continue_()
                          if (r.request.url.split("/")[2] if "//" in r.request.url else "") in allow else r.abort())
                page = ctx.new_page()
                errs = []
                page.on("pageerror", lambda e, errs=errs: errs.append(str(e)[:160]))
                page.goto(url, wait_until="load", timeout=60000)
                try:
                    page.wait_for_load_state("networkidle", timeout=8000)
                except Exception:
                    pass
                page.wait_for_timeout(800)
                h = min(page.evaluate("document.documentElement.scrollHeight"), cfg["max_page_px"])
                page.screenshot(path=os.path.join(job_dir, "shots", f"clone-{name}.jpg"), type="jpeg", quality=82,
                                full_page=True, clip={"x": 0, "y": 0, "width": vp[0], "height": h})
                if name == "mobile" and page.evaluate("document.documentElement.scrollWidth > innerWidth + 2"):
                    gaps.append("Bản dựng bị tràn ngang ở khổ mobile 390px")
                broken = page.evaluate("[...document.images].filter(i => i.complete && !i.naturalWidth && i.getAttribute('src')).map(i => i.getAttribute('src'))")
                missing = page.evaluate("[...document.querySelectorAll('[data-wd-missing]')].map(e => e.dataset.wdMissing)")
                if missing and name == "desktop":
                    gaps.append(f"{len(missing)} ảnh AI tham chiếu không có trong tài sản đã tải (để trống): {', '.join(sorted(set(missing))[:4])}")
                if broken and name == "desktop":
                    gaps.append(f"Ảnh không hiển thị: {', '.join(sorted(set(broken))[:6])}")
                if name == "desktop":
                    heights = page.evaluate("[...document.querySelectorAll('[data-wd-section]')].map(e => Math.round(e.getBoundingClientRect().height))")
                gaps += [f"Lỗi JS ({name}): {e}" for e in errs[:3]]
                ctx.close()
        finally:
            browser.close()
    return gaps, heights


def section_gaps(ex, heights):
    """So chiều cao từng phần với nguồn → chỉ ra phần lệch nhiều (dấu hiệu thiếu nội dung/sai bố cục)."""
    out = []
    for i, (s, h) in enumerate(zip(ex["sections"], heights)):
        src = s["box"]["h"]
        if src > 80 and (h < src * 0.6 or h > src * 1.6):
            out.append(f"Phần {i + 1}: cao {h}px so với nguồn {src}px — nên xem lại / dựng lại phần này")
    return out


def static_gaps(ex):
    g = []
    got = {f.lower() for f in ex["googleFonts"]["google"]}
    missing = [f for f in ex["googleFonts"]["families"] if f.lower() not in got]
    if missing:
        g.append(f"Font riêng không có trên Google Fonts (đang dùng font thay thế): {', '.join(missing)}")
    if ex["assetErrors"]:
        g.append(f"{len(ex['assetErrors'])} tài sản không tải được (xem page-brief.md)")
    if ex["tech"]["lenis"] or ex["tech"]["gsap"] or ex["tech"]["framer"]:
        g.append("Trang gốc có cuộn mượt / hoạt ảnh theo cuộn: bản nháp chỉ dựng trạng thái tĩnh")
    if ex["docHeight"] > ex["shotHeight"]:
        g.append(f"Trang gốc cao {ex['docHeight']}px, chỉ dựng {ex['shotHeight']}px đầu")
    g.append("Hover, menu thả xuống, slider chưa được dựng tương tác đầy đủ — dùng gói Next.js + Claude Code cho bản hoàn chỉnh")
    return g


def load_b64(ex, job_dir):
    ex["_b64"] = [_img_b64(os.path.join(job_dir, s["shot"])) for s in ex["sections"]]
