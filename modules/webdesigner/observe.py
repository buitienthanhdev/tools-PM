"""Bước 1-2 của quy trình clone-website (Map + Observe), chạy bằng Playwright trên máy chủ.

Mở trang ở desktop 1440px và mobile 390px, cuộn hết trang để nạp ảnh lazy/hiệu ứng reveal, đo phần trang
(section), chữ thật, font đã nạp, bảng màu, ảnh/SVG thật → tải về assets/, ghi page-brief.md + extract.json.
Mọi request của trình duyệt đi qua netguard (chặn localhost/LAN)."""

import hashlib
import io
import json
import os
import re
import time
from urllib.parse import quote_plus, urljoin, urlsplit

import requests

from . import netguard

DESKTOP = (1440, 900)
MOBILE = (390, 844)

EXTRACT_JS = r"""
(maxH) => {
  const vis = (e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity !== 0 && r.width > 0 && r.height > 0; };
  const box = (e) => { const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
  const txt = (s, n) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META']);
  const kids = (e) => [...e.children].filter((c) => !SKIP.has(c.tagName) && vis(c) && box(c).h >= 24);
  const font = (e) => { if (!e) return null; const s = getComputedStyle(e);
    return { family: s.fontFamily, size: s.fontSize, weight: s.fontWeight, lineHeight: s.lineHeight,
             letterSpacing: s.letterSpacing, color: s.color, transform: s.textTransform }; };
  const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor;
    if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c; } return 'rgb(255, 255, 255)'; };
  const urlIn = (v) => { const m = /url\(["']?([^"')]+)["']?\)/.exec(v || ''); return m ? m[1] : null; };

  // Map: chỉ tính khối rộng (bỏ cột trang trí/thanh bên hẹp); đi xuống lớp bọc chỉ có một con lớn,
  // tách khối cao (>1400px) thành các khối con cho đến khi mỗi phần vừa một màn hình lớn
  const W = document.documentElement.clientWidth;
  const wide = (e) => kids(e).filter((c) => box(c).w >= W * 0.45);
  let root = document.body;
  for (let k = 0; k < 12; k++) {
    const c = wide(root);
    if (c.length === 1 && box(c[0]).h > box(root).h * 0.6) root = c[0]; else break;
  }
  const out = [];
  const expand = (e, depth) => { const c = wide(e);
    if (depth < 6 && box(e).h > 1400 && c.length >= 1 && c.length <= 30) {
      if (c.length === 1) expand(c[0], depth + 1); else c.forEach((x) => expand(x, depth + 1));
    } else out.push(e); };
  wide(root).forEach((e) => expand(e, 0));
  // Trang hẹp (nội dung căn giữa < 45% bề ngang, vd. example.com): lấy các khối con bất kể bề rộng, cuối cùng là cả trang
  // (trang ngắn → một phần duy nhất, tránh mỗi đoạn văn thành một phần)
  if (!out.length) { const k = kids(root); out.push(...(box(root).h <= 1800 || !k.length ? [root] : k)); }
  out.sort((a, b) => box(a).y - box(b).y);

  const sections = out.filter((e) => box(e).y < maxH).map((e) => {
    const b = box(e); const s = getComputedStyle(e);
    const imgs = [...e.querySelectorAll('img, picture source, video')].filter((i) => i.tagName === 'SOURCE' || vis(i)).slice(0, 18)
      .map((i) => ({ kind: i.tagName.toLowerCase(), src: i.currentSrc || i.src || i.poster || '', alt: i.alt || '',
        w: Math.round(i.getBoundingClientRect().width), h: Math.round(i.getBoundingClientRect().height),
        fit: getComputedStyle(i).objectFit, poster: i.poster || '' }))
      .filter((i) => i.src);
    const bgs = [];
    [e, ...e.querySelectorAll('*')].slice(0, 400).forEach((n) => { const u = urlIn(getComputedStyle(n).backgroundImage);
      if (u && bgs.length < 6 && vis(n)) bgs.push({ src: u, w: Math.round(n.getBoundingClientRect().width), h: Math.round(n.getBoundingClientRect().height) }); });
    const svgs = [...e.querySelectorAll('svg')].filter(vis).map((x) => ({ html: x.outerHTML, color: getComputedStyle(x).color, fill: getComputedStyle(x).fill }))
      .filter((x) => x.html.length < 6000).slice(0, 6);
    const hs = [...e.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(vis).slice(0, 14).map((h) => ({ tag: h.tagName.toLowerCase(), text: txt(h.innerText, 200) }));
    const firstH = e.querySelector('h1,h2,h3') ; const firstP = [...e.querySelectorAll('p,li,span')].find((p) => vis(p) && txt(p.innerText, 5).length > 3);
    const firstChild = kids(e)[0];
    return {
      tag: e.tagName.toLowerCase(), id: e.id || '', cls: (e.getAttribute('class') || '').slice(0, 120), box: b,
      position: s.position, bg: bgOf(e), color: s.color, padding: s.padding,
      layout: { display: s.display, flex: s.flexDirection, grid: s.gridTemplateColumns, gap: s.gap,
                child: firstChild ? { display: getComputedStyle(firstChild).display, grid: getComputedStyle(firstChild).gridTemplateColumns,
                                       flex: getComputedStyle(firstChild).flexDirection, maxWidth: getComputedStyle(firstChild).maxWidth,
                                       w: box(firstChild).w } : null },
      headings: hs, text: txt(e.innerText, 2400),
      headingFont: font(firstH), bodyFont: font(firstP),
      images: imgs, backgrounds: bgs, svgs,
      links: [...e.querySelectorAll('a')].filter(vis).slice(0, 28).map((a) => ({ text: txt(a.innerText, 60), href: a.href })),
      buttons: [...e.querySelectorAll('button,[role=button],input[type=submit]')].filter(vis).slice(0, 12).map((x) => txt(x.innerText || x.value, 60)),
      inputs: [...e.querySelectorAll('input,textarea,select')].filter(vis).slice(0, 10).map((x) => ({ type: x.type || x.tagName.toLowerCase(), placeholder: x.placeholder || '' })),
    };
  });

  const colors = {};
  [...document.querySelectorAll('body *')].slice(0, 4000).forEach((n) => { if (!vis(n)) return; const s = getComputedStyle(n);
    const r = n.getBoundingClientRect(); const area = Math.min(r.width * r.height, 400000);
    const add = (c, w) => { if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') colors[c] = (colors[c] || 0) + w; };
    add(s.backgroundColor, area / 1000); if (n.childNodes.length && [...n.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())) add(s.color, 40); });
  const vars = {};
  try { for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (_) { continue; }
    for (const r of rules) { if (r.selectorText === ':root' && r.style) for (const p of r.style) if (p.startsWith('--') && Object.keys(vars).length < 80) vars[p] = r.style.getPropertyValue(p).trim(); } } } catch (_) {}
  const html = document.documentElement.outerHTML.slice(0, 400000);
  const meta = (n) => (document.querySelector(`meta[name="${n}"],meta[property="${n}"]`) || {}).content || '';
  const bs = getComputedStyle(document.body);
  return {
    title: document.title, description: meta('description') || meta('og:description'), ogImage: meta('og:image'),
    lang: document.documentElement.lang || '', themeColor: meta('theme-color'), generator: meta('generator'),
    favicon: (document.querySelector('link[rel~="icon"]') || {}).href || '',
    docHeight: document.documentElement.scrollHeight, docWidth: document.documentElement.scrollWidth,
    body: { font: bs.fontFamily, size: bs.fontSize, color: bs.color, bg: bgOf(document.body), lineHeight: bs.lineHeight },
    fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => ({ family: f.family.replace(/["']/g, ''), weight: f.weight, style: f.style })),
    palette: Object.entries(colors).sort((a, b) => b[1] - a[1]).slice(0, 14).map((x) => x[0]),
    cssVars: vars,
    tech: { framer: /data-framer|framerusercontent/.test(html), next: !!window.__NEXT_DATA__ || /\/_next\//.test(html),
            wordpress: /wp-content|wp-includes/.test(html), webflow: !!document.documentElement.dataset.wfPage,
            shopify: /cdn\.shopify\.com/.test(html), lenis: document.documentElement.classList.contains('lenis') || !!window.lenis,
            gsap: !!window.gsap, tailwind: /\b(?:md|lg):[a-z]/.test(html) },
    forms: document.querySelectorAll('form').length, passwordFields: document.querySelectorAll('input[type=password]').length,
    sections,
  };
}
"""

SCROLL_JS = """
async (maxH) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let y = 0;
  while (y < Math.min(document.documentElement.scrollHeight, maxH)) {
    y += Math.round(innerHeight * 0.75); window.scrollTo(0, y); await sleep(180);
  }
  await sleep(500); window.scrollTo(0, 0); await sleep(700);
  return document.documentElement.scrollHeight;
}
"""

# Web app một trang (SPA) hay cuộn trong một khung (overflow:auto) thay vì cuộn cả trang → trang chỉ cao bằng màn hình.
# Tìm khung cuộn chính và "trải" nó cùng các lớp cha ra hết chiều cao để chụp/đo được toàn bộ nội dung.
UNROLL_JS = """
() => {
  const de = document.documentElement;
  if (de.scrollHeight > innerHeight + 80) return false;
  const sc = [...document.querySelectorAll('body *')].filter((e) => {
    const s = getComputedStyle(e);
    return /(auto|scroll|overlay)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 200 && e.clientWidth > innerWidth * 0.5;
  }).sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
  if (!sc) return false;
  for (let n = sc; n && n !== de; n = n.parentElement) {
    n.style.setProperty('height', 'auto', 'important'); n.style.setProperty('max-height', 'none', 'important');
    n.style.setProperty('min-height', '0', 'important'); n.style.setProperty('overflow', 'visible', 'important');
  }
  de.style.setProperty('height', 'auto', 'important'); de.style.setProperty('overflow', 'visible', 'important');
  return true;
}
"""


def site_slug(url):
    host = urlsplit(url).hostname or "site"
    path = urlsplit(url).path.strip("/").replace("/", "-")
    s = re.sub(r"[^a-z0-9-]+", "-", f"{host}-{path}".lower()).strip("-")
    return (s[:48] or "site").strip("-")


def _guard_context(ctx):
    def route(r):
        if netguard.request_ok(r.request.url):
            r.continue_()
        else:
            r.abort("blockedbyclient")

    def ws(w):
        if netguard.request_ok(w.url):
            w.connect_to_server()
        else:
            w.close()

    ctx.route("**/*", route)
    ctx.route_web_socket(re.compile(".*"), ws)


def launch(pw, cfg):
    try:
        if cfg.get("browser_channel"):
            return pw.chromium.launch(channel=cfg["browser_channel"])
    except Exception:
        pass
    return pw.chromium.launch()


def _open(browser, url, viewport, cfg, mobile=False):
    ctx = browser.new_context(viewport={"width": viewport[0], "height": viewport[1]},
                              device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile,
                              user_agent=None if not mobile else
                              "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 "
                              "(KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
                              service_workers="block", accept_downloads=False, ignore_https_errors=False)
    _guard_context(ctx)
    page = ctx.new_page()
    page.goto(url, wait_until="domcontentloaded", timeout=cfg["page_timeout"] * 1000)
    try:
        page.wait_for_load_state("networkidle", timeout=10000)
    except Exception:
        pass
    if page.evaluate(UNROLL_JS):
        page.wait_for_timeout(400)
    page.evaluate(SCROLL_JS, cfg["max_page_px"])
    try:
        page.wait_for_load_state("networkidle", timeout=6000)
    except Exception:
        pass
    page.wait_for_timeout(600)
    return ctx, page


def _shot(page, path, width, max_h):
    h = min(page.evaluate("document.documentElement.scrollHeight"), max_h)
    page.screenshot(path=path, type="jpeg", quality=82, full_page=True, clip={"x": 0, "y": 0, "width": width, "height": h})
    return h


def capture(url, job_dir, cfg, on_msg=lambda m: None):
    """Chụp + đo trang. Trả dict extract (đã gắn đường dẫn asset nội bộ)."""
    from playwright.sync_api import sync_playwright

    os.makedirs(os.path.join(job_dir, "shots"), exist_ok=True)
    with sync_playwright() as pw:
        browser = launch(pw, cfg)
        try:
            on_msg("Đang mở trang ở khổ desktop 1440px, cuộn hết trang để nạp ảnh và hiệu ứng")
            ctx, page = _open(browser, url, DESKTOP, cfg)
            final_url = page.url
            ex = page.evaluate(EXTRACT_JS, cfg["max_page_px"])
            ex["shotHeight"] = _shot(page, os.path.join(job_dir, "shots", "source-desktop.jpg"), DESKTOP[0], cfg["max_page_px"])
            ctx.close()
            on_msg("Đang xem trang ở khổ mobile 390px")
            ctx, page = _open(browser, final_url, MOBILE, cfg, mobile=True)
            ex["mobileHeight"] = _shot(page, os.path.join(job_dir, "shots", "source-mobile.jpg"), MOBILE[0], cfg["max_page_px"])
            ex["mobileOverflow"] = page.evaluate("document.documentElement.scrollWidth > innerWidth + 2")
            ctx.close()
        finally:
            browser.close()
    ex["url"], ex["finalUrl"] = url, final_url
    ex["sections"] = _merge_sections(ex["sections"], cfg["max_sections"], ex["shotHeight"])
    on_msg("Đang tải ảnh, SVG và font thật của trang")
    ex["assets"], ex["assetErrors"] = download_assets(ex, job_dir, cfg)
    ex["googleFonts"] = google_fonts(ex)
    _crop_sections(ex, job_dir)
    return ex


def _merge_sections(secs, limit, shot_h):
    """Bỏ phần lồng nhau/trùng, cắt theo chiều cao đã chụp, gộp phần thừa để không quá `limit`."""
    out = []
    for s in secs:
        b = s["box"]
        if b["y"] >= shot_h or b["h"] < 24:
            continue
        if out and b["y"] >= out[-1]["box"]["y"] and b["y"] + b["h"] <= out[-1]["box"]["y"] + out[-1]["box"]["h"]:
            continue  # nằm trong phần trước (vd. header cố định chồng lên)
        b["h"] = min(b["h"], shot_h - b["y"])
        out.append(s)
    while len(out) > limit:  # gộp hai phần liền kề thấp nhất
        i = min(range(len(out) - 1), key=lambda k: out[k]["box"]["h"] + out[k + 1]["box"]["h"])
        a, c = out[i], out.pop(i + 1)
        top, bottom = min(a["box"]["y"], c["box"]["y"]), max(a["box"]["y"] + a["box"]["h"], c["box"]["y"] + c["box"]["h"])
        a["box"].update(y=top, h=bottom - top, x=min(a["box"]["x"], c["box"]["x"]), w=max(a["box"]["w"], c["box"]["w"]))
        for k in ("headings", "images", "backgrounds", "svgs", "links", "buttons", "inputs"):
            a[k] = a[k] + c[k]
        a["text"] = (a["text"] + " " + c["text"])[:3600]
        a["tag"] = a["tag"] + "+" + c["tag"]
    # Phủ kín trang: mỗi phần kéo dài tới đầu phần sau, toàn chiều ngang → không sót mảng nào khi cắt ảnh.
    # Thanh cố định (fixed/sticky) nằm đè lên nội dung → giữ đúng vùng của nó, phần đầu tiên bắt đầu ngay dưới nó.
    pinned = [s for s in out if s.get("position") in ("fixed", "sticky")]
    flow = [s for s in out if s not in pinned]
    for s in out:
        s["elementBox"] = dict(s["box"])
    for s in pinned:
        s["box"] = {"x": 0, "y": s["elementBox"]["y"], "w": DESKTOP[0], "h": max(24, s["elementBox"]["h"])}
    start = max([s["box"]["y"] + s["box"]["h"] for s in pinned if s["box"]["y"] <= 0] or [0])
    for i, s in enumerate(flow):
        top = start if i == 0 else max(s["box"]["y"], start)
        end = flow[i + 1]["box"]["y"] if i + 1 < len(flow) else shot_h
        s["box"] = {"x": 0, "y": top, "w": DESKTOP[0], "h": max(1, end - top)}
    out = [s for s in out if s["box"]["h"] >= 8 or s in pinned]
    out.sort(key=lambda s: (s["box"]["y"], s not in pinned))
    return out


def _ext(data, ctype):
    head = data[:600].lstrip().lower()
    if b"<svg" in head:
        return "svg"
    if data[4:12] in (b"ftypavif", b"ftypavis"):
        return "avif"
    try:
        from PIL import Image

        fmt = (Image.open(io.BytesIO(data)).format or "").lower()
        return {"jpeg": "jpg", "png": "png", "webp": "webp", "gif": "gif", "ico": "ico", "bmp": "bmp"}.get(fmt)
    except Exception:
        pass
    if ctype.startswith("video/") or data[4:8] == b"ftyp":
        return "mp4" if "webm" not in ctype else "webm"
    if ctype in ("image/svg+xml",):
        return "svg"
    return None


def download_assets(ex, job_dir, cfg):
    """Tải file thật trang đang dùng (ảnh, nền, poster, favicon, og:image) + lưu SVG inline. Trả (map, lỗi)."""
    adir = os.path.join(job_dir, "site", "assets")
    os.makedirs(adir, exist_ok=True)
    base = ex["finalUrl"]
    want = []
    for s in ex["sections"]:
        for i in s["images"]:
            want.append(i["src"])
            if i.get("poster"):
                want.append(i["poster"])
        want += [b["src"] for b in s["backgrounds"]]
    want += [ex.get("favicon"), ex.get("ogImage")]
    assets, errors, seen, total = {}, [], set(), 0
    cap, cap_total = cfg["asset_max_mb"] << 20, cfg["assets_total_mb"] << 20
    for src in want:
        if not src or src.startswith("data:") or len(assets) >= cfg["max_assets"]:
            continue
        absu = urljoin(base, src)
        if absu in seen:
            continue
        seen.add(absu)
        try:
            data, ctype, _ = netguard.safe_get(absu, cap)
            ext = _ext(data, ctype)
            if not ext:
                raise ValueError(f"không phải ảnh/video ({ctype or 'không rõ'})")
            if total + len(data) > cap_total:
                errors.append({"src": absu, "error": "vượt tổng dung lượng"})
                continue
            stem = re.sub(r"[^a-z0-9-]+", "-", os.path.splitext(os.path.basename(urlsplit(absu).path))[0].lower()).strip("-")[:32]
            name = f"{len(assets) + 1:02d}-{stem or 'asset'}-{hashlib.sha1(absu.encode()).hexdigest()[:6]}.{ext}"
            with open(os.path.join(adir, name), "wb") as f:
                f.write(data)
            total += len(data)
            assets[src] = assets[absu] = "assets/" + name
        except Exception as e:
            errors.append({"src": absu, "error": str(e)[:160]})
    n = 0
    for si, s in enumerate(ex["sections"]):
        for j, item in enumerate(s["svgs"]):
            svg = item["html"] if isinstance(item, dict) else item
            if "xmlns=" not in svg[:300]:
                svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"', 1)
            # SVG inline dùng currentColor; tách ra file <img> thì currentColor = đen → ghi màu thật đã đo
            if isinstance(item, dict) and item.get("color"):
                svg = re.sub(r"currentcolor", item["color"], svg, flags=re.I)
                root = re.match(r"<svg\b[^>]*>", svg)
                fill = item.get("fill") or ""
                if root and not re.search(r"\sfill\s*=", root.group(0)) and fill and fill != "none" and not fill.startswith("url("):
                    svg = svg.replace("<svg", f'<svg fill="{fill.replace(chr(34), "")}"', 1)
            name = f"svg-s{si + 1:02d}-{j + 1}.svg"
            with open(os.path.join(adir, name), "w", encoding="utf-8") as f:
                f.write(svg)
            s.setdefault("svgFiles", []).append("assets/" + name)
            n += 1
        s.pop("svgs", None)
        for i in s["images"] + s["backgrounds"]:
            i["local"] = assets.get(i["src"]) or assets.get(urljoin(base, i["src"]))
    ex["faviconLocal"] = assets.get(ex.get("favicon") or "")
    return {k: v for k, v in assets.items() if "://" in k}, errors


GENERIC = {"serif", "sans-serif", "monospace", "system-ui", "ui-sans-serif", "ui-serif", "ui-monospace", "cursive",
           "-apple-system", "blinkmacsystemfont", "segoe ui", "arial", "helvetica", "helvetica neue", "times new roman",
           "georgia", "inherit", "emoji", "apple color emoji", "segoe ui emoji", "segoe ui symbol", "noto color emoji",
           "sf pro display", "sf pro text", "sf pro", "sf mono", "roboto fallback", "menlo", "monaco", "consolas", "courier new"}


def google_fonts(ex):
    """Font nào có trên Google Fonts (cùng tên) → link nạp cho bản dựng; font riêng ghi vào khác biệt."""
    fams = []
    # font đã nạp thật + font đầu tiên của body (phần sau là dự phòng hệ thống: Roboto, Oxygen, Ubuntu...)
    for f in ex["fonts"] + [{"family": x.strip().strip("'\"")} for x in (ex["body"]["font"] or "").split(",")[:1]]:
        # next/font đặt tên kiểu "__Inter_a1b2c3" / "inter" / "plexMono"; bỏ bản "Fallback"
        if f["family"].strip().lower() in GENERIC:
            continue
        n = re.sub(r"^_+|_[0-9a-f]{5,}$", "", f["family"].strip()).replace("_", " ").strip()
        n = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", n)
        n = re.sub(r"\s+(Variable|VF|Var)$", "", n, flags=re.I)  # "Inter Variable" = Inter trên Google
        if n and "fallback" not in n.lower() and n.lower() not in GENERIC and n.lower() not in {x.lower() for x in fams} and not n.startswith("var("):
            fams.append(n)
    found, specs = [], {}
    for n in fams[:5]:
        hit = None
        for cand in dict.fromkeys((n, n.title())):
            # Google trả 400 cho cả link nếu xin độ đậm font không có → thử từ đủ bộ tới chỉ mặc định
            for spec in (":wght@300;400;500;600;700", ":wght@400;700", ""):
                try:
                    r = requests.get(f"https://fonts.googleapis.com/css2?family={quote_plus(cand)}{spec}&display=swap",
                                     timeout=8, headers={"User-Agent": netguard.UA})
                except requests.RequestException:
                    break
                if r.status_code == 200:
                    hit = (cand, spec)
                    break
            if hit:
                break
        if hit:
            found.append(hit[0])
            specs[hit[0]] = hit[1]
    return {"families": fams[:5], "google": found, "specs": specs}


def _crop_sections(ex, job_dir):
    """Cắt ảnh chụp desktop theo từng phần trang (cho AI nhìn + cho giao diện 'Từng phần')."""
    from PIL import Image

    with Image.open(os.path.join(job_dir, "shots", "source-desktop.jpg")) as im:
        im = im.convert("RGB")
        for i, s in enumerate(ex["sections"]):
            b = s["box"]
            crop = im.crop((0, max(0, b["y"]), im.width, min(im.height, b["y"] + max(b["h"], 1))))
            path = os.path.join(job_dir, "shots", f"sec-{i + 1:02d}.jpg")
            crop.save(path, quality=85)
            s["shot"] = f"shots/sec-{i + 1:02d}.jpg"


def write_brief(ex, job_dir, slug):
    """page-brief.md theo mẫu của skill (bố cục, chữ, tài sản, tương tác) + extract.json."""
    with open(os.path.join(job_dir, "extract.json"), "w", encoding="utf-8") as f:
        json.dump(ex, f, ensure_ascii=False, indent=1)
    tech = ", ".join(k for k, v in ex["tech"].items() if v) or "không nhận ra"
    L = [f"# Page brief — {ex['title'] or slug}", "",
         f"- Nguồn: {ex['finalUrl']}  ",
         f"- Tuyến nội bộ: `/` (index.html) · Next.js: `src/app/page.tsx`, `src/components/sites/{slug}/`, `public/sites/{slug}/`",
         f"- Ngày quan sát: {time.strftime('%Y-%m-%d %H:%M')} · desktop {DESKTOP[0]}px (cao {ex['docHeight']}px, chụp {ex['shotHeight']}px)"
         f" · mobile {MOBILE[0]}px (cao {ex['mobileHeight']}px{', TRÀN NGANG' if ex['mobileOverflow'] else ''})",
         f"- Công nghệ nhận ra: {tech}" + (f" · generator: {ex['generator']}" if ex["generator"] else ""),
         f"- Ngôn ngữ: {ex['lang'] or 'không khai báo'} · Mô tả: {ex['description'] or '—'}", "",
         "## Chữ & màu", "",
         f"- Body: {ex['body']['font']} · {ex['body']['size']} / {ex['body']['lineHeight']} · chữ {ex['body']['color']} · nền {ex['body']['bg']}",
         f"- Font đã nạp: {', '.join(sorted({f['family'] + ' ' + str(f['weight']) for f in ex['fonts']})) or '—'}",
         f"- Có trên Google Fonts: {', '.join(ex['googleFonts']['google']) or '—'}",
         f"- Bảng màu (theo diện tích/chữ): {', '.join(ex['palette'])}"]
    if ex["cssVars"]:
        L.append("- Biến CSS :root: " + ", ".join(f"`{k}: {v}`" for k, v in list(ex["cssVars"].items())[:30]))
    L += ["", "## Phần trang (thứ tự từ trên xuống)", "", "| # | Thẻ | y · cao | Nền | Tiêu đề | Bố cục | Ảnh |", "| --- | --- | --- | --- | --- | --- | --- |"]
    for i, s in enumerate(ex["sections"]):
        lay = s["layout"]["child"] or {}
        lay_s = " ".join(x for x in (s["layout"]["display"], lay.get("display", ""), (lay.get("grid") or "")[:40]) if x and x != "none")
        head = (s["headings"][0]["text"] if s["headings"] else s["text"][:60]).replace("|", "/")
        L.append(f"| {i + 1} | {s['tag']} | {s['box']['y']} · {s['box']['h']} | {s['bg']} | {head} | {lay_s} | {len(s['images']) + len(s['backgrounds'])} |")
    L += ["", "## Tương tác & điều hướng", ""]
    nav = [lk for s in ex["sections"][:2] for lk in s["links"] if lk["text"]][:16]
    L.append("- Liên kết đầu trang: " + (", ".join(f"[{x['text']}]({x['href']})" for x in nav) or "—"))
    L.append(f"- Form: {ex['forms']} · ô mật khẩu: {ex['passwordFields']} (bản dựng vô hiệu hoá gửi form và ô mật khẩu)")
    if ex["tech"]["lenis"] or ex["tech"]["gsap"] or ex["tech"]["framer"]:
        L.append("- Có cuộn mượt/hoạt ảnh theo cuộn (Lenis/GSAP/Framer): bản nháp chỉ dựng trạng thái tĩnh, xem references/framer-and-motion.md")
    L += ["", "## Tài sản (URL nguồn → file nội bộ)", "", "| Nguồn | File |", "| --- | --- |"]
    L += [f"| {u[:110]} | `{p}` |" for u, p in ex["assets"].items()]
    if ex["assetErrors"]:
        L += ["", "Không tải được:", ""] + [f"- {e['src'][:110]} — {e['error']}" for e in ex["assetErrors"][:20]]
    L += ["", "## Ảnh chụp", "", "- `shots/source-desktop.jpg`, `shots/source-mobile.jpg`, từng phần `shots/sec-NN.jpg`", ""]
    text = "\n".join(L)
    with open(os.path.join(job_dir, "page-brief.md"), "w", encoding="utf-8") as f:
        f.write(text)
    return text
