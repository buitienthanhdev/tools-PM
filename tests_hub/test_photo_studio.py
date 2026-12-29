"""Photo Studio: chạy engine và giao diện thật trong Chrome (bỏ qua nếu máy không có Chrome)."""

import base64
import functools
import http.server
import io
import threading
from pathlib import Path

import numpy as np
import pytest
from PIL import Image, ImageOps

sync_api = pytest.importorskip("playwright.sync_api")
STATIC = Path(__file__).resolve().parent.parent / "static"
PAGE = """<!doctype html><link rel=stylesheet href=/styles/theme.css><link rel=stylesheet href=/styles/components.css><body><div id=app></div><script type=module>
import * as M from '/modules/photo_studio/model.js'; import {Engine} from '/modules/photo_studio/engine.js';
import {photoStudioModule as P} from '/modules/photo_studio/photoStudioModule.js'; import * as S from '/modules/photo_studio/store.js'; import {FILTERS} from '/modules/photo_studio/filters.js';
const load = async (b64) => createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob(), {premultiplyAlpha:'none', imageOrientation:'from-image'});
window.T = { M, P, S, F: FILTERS.flatMap((g) => g[1]), async run(b64, edit, size, tile) {
  const e = new Engine(document.createElement('canvas')); e.setImage(await load(b64));
  const d = M.newDoc(); new Function('d','M',edit)(d, M); const o = size || e.outputSize(d);
  const c = e.toCanvas(d, o.w, o.h, tile); const px = c.getContext('2d').getImageData(0,0,o.w,o.h).data;
  let s=''; for (let i=0;i<px.length;i+=32768) s+=String.fromCharCode(...px.subarray(i,i+32768)); e.dispose(); return [o.w,o.h,btoa(s)]; } };
window.router = { currentModule: { id: 'photo_studio' } };
window.ready = 1;</script>"""


@pytest.fixture(scope="module")
def browser():
    class H(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

        def do_GET(self):
            if self.path != "/t":
                return super().do_GET()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(PAGE.encode())

        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(STATIC)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_api.sync_playwright() as p:
        try:
            b = p.chromium.launch(channel="chrome")
        except sync_api.Error:
            srv.shutdown()
            pytest.skip("không có Chrome")
        yield b, f"http://127.0.0.1:{srv.server_port}/t"
        b.close()
    srv.shutdown()


@pytest.fixture
def page(browser):
    b, url = browser
    pg = b.new_context(viewport={"width": 1280, "height": 900}).new_page()
    pg.errs = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    pg.goto(url)
    pg.wait_for_function("window.ready")
    if not pg.evaluate("!!document.createElement('canvas').getContext('webgl2')"):
        pytest.skip("Chrome không có WebGL2")
    yield pg
    assert pg.errs == []
    pg.context.close()


def picture(w=301, h=200, alpha=False):
    rng = np.random.default_rng(1)
    y, x = np.mgrid[0:h, 0:w]
    a = np.stack([x * 255 // (w - 1), y * 255 // (h - 1), (x + y) % 256], -1).astype(np.uint8)
    a[::3, ::2] = rng.integers(0, 256, a[::3, ::2].shape)
    img = Image.fromarray(a)
    if alpha:
        img.putalpha(Image.fromarray(((x // 40 % 2) * 255).astype(np.uint8)))
    return img


def b64(img, **kw):
    f = io.BytesIO()
    img.save(f, "PNG", **kw)
    return base64.b64encode(f.getvalue()).decode()


def run(page, img, edit="", size=None, tile=2048, **kw):
    w, h, d = page.evaluate("a => T.run(...a)", [b64(img, **kw), edit, size, tile])
    return np.frombuffer(base64.b64decode(d), np.uint8).reshape(h, w, 4).astype(int)


def rgba(img):
    return np.asarray(img.convert("RGBA")).astype(int)


def test_neutral_edit_returns_exact_original(page):
    img = picture()
    assert np.array_equal(run(page, img), rgba(img))
    assert np.array_equal(run(page, img, tile=64), rgba(img)), "chia ô phải cho cùng kết quả"
    cut = picture(alpha=True)
    out, src = run(page, cut), rgba(cut)
    assert np.array_equal(out[..., 3], src[..., 3])
    assert np.array_equal(out[src[..., 3] > 0], src[src[..., 3] > 0])


def test_exif_orientation_is_applied(page):
    img = picture()
    ex = Image.Exif()
    ex[0x0112] = 6
    f = io.BytesIO()
    img.save(f, "PNG", exif=ex)
    want = ImageOps.exif_transpose(Image.open(io.BytesIO(f.getvalue())))
    assert want.size == (200, 301)
    assert np.array_equal(run(page, img, exif=ex), rgba(want))


def test_rotate_flip_crop_match_pillow(page):
    img = picture()
    right, fx, fy = Image.Transpose.ROTATE_270, Image.Transpose.FLIP_LEFT_RIGHT, Image.Transpose.FLIP_TOP_BOTTOM
    for ops in (["r"], ["r", "r"], ["r", "r", "r"], ["x"], ["y"], ["x", "r"], ["r", "x"], ["y", "r", "x", "r"]):
        want = img.crop((30, 20, 251, 180))
        js = "d.geom.crop={x:30/301,y:20/200,w:221/301,h:160/200};"
        for o in ops:
            want = want.transpose({"r": right, "x": fx, "y": fy}[o])
            js += "d.geom=M.rotateRight(d.geom);" if o == "r" else f"d.geom=M.flip(d.geom,'{o}');"
        got = run(page, img, js)
        assert got.shape[:2] == (want.height, want.width), ops
        assert np.array_equal(got, rgba(want)), ops


def test_straighten_never_shows_empty_corners(page):
    white = Image.new("RGB", (300, 120), "white")
    for a in (-45, -7.3, 12, 45):
        assert (run(page, white, f"d.geom.angle={a}") == 255).all(), a


def gray(page, edit):
    ramp = Image.fromarray(np.repeat(np.arange(256, dtype=np.uint8)[None, :, None], 3, 2).repeat(4, 0))
    return run(page, ramp, "const p=d.layers[0].p;" + edit)[0, :, :3]


def test_adjustments_move_the_right_way_and_stay_monotonic(page):
    base = np.arange(256)
    for key, sign in (("exposure", 1), ("shadows", 1), ("highlights", 1)):
        for v in (1, -1):
            out = gray(page, f"p.{key}={v if key == 'exposure' else v * 100}")
            assert (np.ptp(out, axis=1) <= 1).all(), f"{key}: xám phải vẫn là xám"
            assert (np.diff(out[:, 1]) >= -1).all(), f"{key}={v}: không được đảo sáng tối"
            assert np.sign((out[:, 1] - base).mean()) == sign * v
    sh, hi = gray(page, "p.shadows=100")[:, 1] - base, gray(page, "p.highlights=-100")[:, 1] - base
    assert sh[60] > 20 and abs(sh[230]) < 6, "vùng tối không đụng vùng sáng"
    assert hi[195] < -20 and abs(hi[25]) < 6, "vùng sáng không đụng vùng tối"
    c = gray(page, "p.contrast=60")[:, 1]
    assert c[60] < 60 and c[195] > 195
    warm = gray(page, "p.temperature=60")[128]
    assert warm[0] > warm[1] > warm[2]
    assert abs(int(warm @ np.array([0.2126, 0.7152, 0.0722])) - 128) < 12, "đổi nhiệt độ màu không được làm lệch độ sáng nhiều"


def test_hsl_only_touches_its_band_and_saturation(page):
    img = Image.new("RGB", (3, 1))
    img.putdata([(200, 40, 40), (40, 60, 200), (128, 128, 128)])
    out = run(page, img, "d.layers[0].p.hsl[0]=[0,-100,0]")[0, :, :3]
    assert np.ptp(out[0]) <= 1 and np.abs(out[1] - [40, 60, 200]).max() <= 1 and np.abs(out[2] - 128).max() <= 1
    out = run(page, img, "d.layers[0].p.saturation=-100")[0, :, :3]
    assert (np.ptp(out, axis=1) <= 1).all()


def test_curves_and_layers(page):
    out = gray(page, "p.curves.rgb=[[0,1],[1,0]]")
    assert np.abs(out[:, 0] - (255 - np.arange(256))).max() <= 1
    out = gray(page, "p.curves.r=[[0,0],[0.5,0.8],[1,1]]")
    assert abs(out[128, 0] - 204) <= 2 and np.abs(out[:, 1] - np.arange(256)).max() <= 1
    # opacity 50% = nửa đường; lớp tắt = không có; hai lớp đảo ngược = ảnh gốc
    assert np.abs(gray(page, "p.curves.rgb=[[0,1],[1,0]];d.layers[0].opacity=50")[:, 0] - 127.5).max() <= 1.5
    assert np.array_equal(gray(page, "p.exposure=2;d.layers[0].on=false")[:, 0], np.arange(256))
    two = "p.curves.rgb=[[0,1],[1,0]];const l=M.newLayer();l.p.curves.rgb=[[0,1],[1,0]];d.layers.push(l)"
    assert np.abs(gray(page, two)[:, 0] - np.arange(256)).max() <= 1


OPEN = """async (b) => { await T.P.render(document.getElementById('app'));
  const f = new File([await (await fetch('data:image/png;base64,'+b)).blob()], 'anh thử.png', {type:'image/png'}); await T.P.importFile(f); }"""


def test_editor_saves_reopens_and_keeps_original(page):
    img = picture()
    src = b64(img)
    page.evaluate(OPEN, src)
    page.locator('[data-k="exposure"]').fill("1")
    page.click('[data-tab="color"]')
    page.locator('[data-k="saturation"]').fill("-40")
    page.click('[data-tab="crop"]')
    page.click('[data-act="c-ratio"][data-v="1"]')
    page.wait_for_function("document.querySelector('[data-size]').textContent === '200 × 200 px'")
    page.click('[data-act="c-rot"]')
    page.click('[data-act="c-ok"]')
    grab = """async () => { const b = await T.P.exportBlob('image/png', 1, 200, 200); return btoa(String.fromCharCode(...new Uint8Array(await b.arrayBuffer()))); }"""
    first = page.evaluate(grab)
    # preview trên màn hình ở 100% trùng file xuất
    page.click('[data-act="full"]')
    page.wait_for_timeout(100)
    x, y, shot = page.evaluate("""() => { const e = T.P.e, c = document.createElement('canvas'); c.width = c.height = 200;
      const v = e.view; const x = Math.round(v.x * e.dpr), y = Math.round(v.y * e.dpr); c.getContext('2d').drawImage(e.canvas, -x, -y); return [v.x * e.dpr, v.y * e.dpr, c.toDataURL().split(',')[1]]; }""")
    a, b = (rgba(Image.open(io.BytesIO(base64.b64decode(s)))) for s in (first, shot))
    assert np.abs(a - b).max() <= 1, f"lệch preview/xuất tại {x},{y}"
    # hoàn tác hết → ảnh gốc; làm lại hết → như cũ
    for _ in range(3):
        page.keyboard.press("Control+z")
    assert page.locator('[data-act="undo"]').is_disabled()
    back = page.evaluate("async () => { const o=T.P.e.engine.outputSize(T.P.e.doc); const b = await T.P.exportBlob('image/png',1,o.w,o.h); return btoa(String.fromCharCode(...new Uint8Array(await b.arrayBuffer()))); }")
    assert np.array_equal(rgba(Image.open(io.BytesIO(base64.b64decode(back)))), rgba(img))
    for _ in range(3):
        page.keyboard.press("Control+Shift+z")
    page.wait_for_function("document.querySelector('.ps-status').textContent.startsWith('Đã lưu')")
    # tải lại trang → mở lại dự án
    page.reload()
    page.wait_for_function("window.ready")
    page.evaluate("T.P.render(document.getElementById('app'))")
    page.click(".ps-open")
    page.wait_for_selector(".ps-stage canvas")
    assert page.evaluate(grab) == first
    kept = page.evaluate("async () => { const f = await T.S.file((await T.S.list(''))[0].id); return btoa(String.fromCharCode(...new Uint8Array(await f.arrayBuffer()))); }")
    assert kept == src, "file gốc phải nguyên từng byte"


def test_bad_file_is_rejected(page):
    ok = page.evaluate("""async () => { await T.P.render(document.getElementById('app')); await T.P.importFile(new File(['không phải ảnh'], 'a.png', {type:'image/png'}));
      return [!!T.P.e, (await T.S.list('')).length, !!document.querySelector('.ps-drop')]; }""")
    assert ok == [False, 0, True]


def use_filter(i, opacity=100):
    return f"const f=M.newFilterLayer(T.F[{i}]);f.opacity={opacity};d.layers=M.withFilter(d.layers,f);"


def filter_ids(page):
    return page.evaluate("T.F.map((f) => f.id)")


def lab(rgb):
    v = np.asarray(rgb, float) / 255
    v = np.where(v > 0.04045, ((v + 0.055) / 1.055) ** 2.4, v / 12.92)
    xyz = v @ np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]).T / [0.9505, 1, 1.089]
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def test_effects_match_between_tiles_and_leave_original_at_zero(page):
    img = picture(alpha=True)
    edit = "Object.assign(d.layers[0].p,{glow:80,vignette:60,grain:70});const l=M.newLayer();l.p.glow=50;d.layers.push(l);"
    whole = run(page, img, edit)
    assert np.abs(whole - run(page, img, edit, tile=64)).max() <= 1, "chia ô không được lộ đường nối"
    assert np.array_equal(whole[..., 3], rgba(img)[..., 3])
    flat = Image.new("RGB", (400, 400), (128, 128, 128))
    v = run(page, flat, "d.layers[0].p.vignette=100")[..., 0]
    assert v[200, 200] == 128 and v[0, 0] < 40
    g = run(page, flat, "d.layers[0].p.grain=100", {"w": 2000, "h": 2000})[..., :3]
    assert g[..., 0].std() > 3 and abs(g.mean() - 128) < 1 and (np.ptp(g, axis=-1) <= 1).all()
    # vùng sáng toả ra xung quanh; màu ẩn dưới vùng trong suốt thì không
    a = np.zeros((200, 200, 4), np.uint8)
    a[..., 3] = 255
    a[80:120, 80:120, :3] = 255
    assert run(page, Image.fromarray(a), "d.layers[0].p.glow=100")[100, 122, 0] > 30
    a[80:120, 80:120, 3] = 0
    assert run(page, Image.fromarray(a), "d.layers[0].p.glow=100")[100, 122, 0] <= 2


def test_filters_are_distinct_and_zero_strength_is_original(page):
    img = picture()
    ids = filter_ids(page)
    assert len(ids) == len(set(ids)) == 24
    outs = []
    for i, name in enumerate(ids):
        assert np.array_equal(run(page, img, use_filter(i, 0)), rgba(img)), name
        outs.append(run(page, img, use_filter(i))[..., :3])
        assert np.abs(outs[-1] - rgba(img)[..., :3]).mean() > 2, f"{name}: gần như không đổi ảnh"
    for i in range(24):
        for j in range(i):
            assert np.abs(outs[i] - outs[j]).mean() > 2, f"{ids[i]} quá giống {ids[j]}"


def test_filters_keep_skin_natural(page):
    skin = [(244, 214, 194), (229, 190, 163), (203, 155, 122), (166, 115, 83), (120, 78, 55), (74, 48, 36)]
    bad = []
    # mỗi màu một ảnh phẳng, đọc ở tâm: không dính tối góc
    for rgb in skin:
        l0, a0, b0 = lab(rgb)
        for i, name in enumerate(filter_ids(page)):
            px = run(page, Image.new("RGB", (64, 64), rgb), use_filter(i))[24:40, 24:40, :3].mean((0, 1))
            l1, a1, b1 = lab(px)
            c0, c1 = np.hypot(a0, b0), np.hypot(a1, b1)
            hue = np.degrees(np.arctan2(b1, a1))
            if abs(l1 - l0) >= 16:
                bad.append(f"{name} {rgb}: độ sáng {l0:.0f}->{l1:.0f}")
            if name in ("phim-anh-bac", "phim-than-chi"):
                if c1 >= 2:
                    bad.append(f"{name} {rgb}: đen trắng còn màu")
            elif not (0.4 < c1 / c0 < 1.6 and 25 < hue < 85):
                bad.append(f"{name} {rgb}: độ đậm {c0:.0f}->{c1:.0f}, sắc {np.degrees(np.arctan2(b0, a0)):.0f}->{hue:.0f}°")
    assert not bad, "\n".join(bad)


GRAB = "async () => { const o=T.P.e.engine.outputSize(T.P.e.doc); const b = await T.P.exportBlob('image/png',1,o.w,o.h); return [...new Uint8Array(await b.arrayBuffer())].map((x) => x.toString(16).padStart(2, '0')).join(''); }"


def test_filter_ui_personal_filter_and_old_project(page):
    img = picture()
    page.evaluate(OPEN, b64(img))
    plain = page.evaluate(GRAB)
    page.click('[data-tab="filter"]')
    page.wait_for_function("document.querySelectorAll('.ps-ftile canvas').length === 25")
    page.click('[data-id="phim-rap-dem"]')
    page.locator('[data-opacity="filter"]').fill("60")
    assert page.evaluate("T.P.e.doc.layers.map((l) => l.type)") == ["adjust", "filter"]
    page.click('[data-tab="light"]')
    page.locator('[data-k="exposure"]').fill("0.5")
    look = page.evaluate(GRAB)
    assert look != plain
    # lưu thành bộ lọc của tôi: ảnh giữ nguyên, tên lạ không chèn được HTML
    page.click('[data-tab="filter"]')
    page.fill("[data-fname]", "<b>Của tôi</b>")
    page.click('[data-act="f-save"]')
    a, b = (rgba(Image.open(io.BytesIO(bytes.fromhex(s)))) for s in (look, page.evaluate(GRAB)))
    assert np.abs(a - b).max() <= 1
    assert page.locator('.ps-ftile[aria-pressed="true"]').inner_text() == "<b>Của tôi</b>"
    saved = page.evaluate(GRAB)
    page.click('.ps-ftile[data-id=""]')
    assert page.evaluate(GRAB) == plain
    page.keyboard.press("Control+z")
    assert page.evaluate(GRAB) == saved
    page.wait_for_function("document.querySelector('.ps-status').textContent.startsWith('Đã lưu')")
    # mở lại: giống hệt, kể cả khi bộ lọc đã bị xoá
    page.on("dialog", lambda d: d.accept())
    page.click('[data-act="f-del"]')
    page.reload()
    page.wait_for_function("window.ready")
    page.evaluate("T.P.render(document.getElementById('app'))")
    page.click(".ps-open")
    page.wait_for_selector(".ps-stage canvas")
    assert page.evaluate(GRAB) == saved
    # dự án P1 (chưa có tham số hiệu ứng) vẫn mở được
    page.evaluate("""async () => { T.P.home(); const [it] = await T.S.list(''); it.doc = T.M.newDoc(); it.doc.v = 1; const p = it.doc.layers[0].p;
      delete p.glow; delete p.grain; delete p.vignette; await T.S.save(it); await T.P.renderProjects(); }""")
    page.click(".ps-open")
    page.wait_for_selector(".ps-stage canvas")
    assert page.evaluate(GRAB) == plain
    page.click('[data-tab="fx"]')
    assert page.locator('[data-k="grain"]').input_value() == "0"
