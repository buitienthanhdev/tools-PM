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
import {photoStudioModule as P} from '/modules/photo_studio/photoStudioModule.js'; import * as S from '/modules/photo_studio/store.js'; import {FILTERS} from '/modules/photo_studio/filters.js'; import * as Face from '/modules/photo_studio/face.js'; import {LOOKS} from '/modules/photo_studio/looks.js';
const load = async (b64) => createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob(), {premultiplyAlpha:'none', imageOrientation:'from-image'});
window.T = { M, P, S, Face, LOOKS, F: FILTERS.flatMap((g) => g[1]), async run(b64, edit, size, tile) {
  const e = new Engine(document.createElement('canvas')); e.setImage(await load(b64));
  const d = M.newDoc(); new Function('d','M',edit)(d, M); const o = size || e.outputSize(d);
  const c = e.toCanvas(d, o.w, o.h, tile); const px = c.getContext('2d').getImageData(0,0,o.w,o.h).data;
  let s=''; for (let i=0;i<px.length;i+=32768) s+=String.fromCharCode(...px.subarray(i,i+32768)); e.dispose(); return [o.w,o.h,btoa(s)]; } };
T.face = async (b64, edits) => { // tìm mặt một lần, vẽ nhiều bản chỉnh; r = kết quả findFaces
  const b = await load(b64), r = await Face.findFaces(b), e = new Engine(document.createElement('canvas')); e.setImage(b); e.setFaces(r);
  const px = (c) => { const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let s=''; for (let i=0;i<d.length;i+=32768) s+=String.fromCharCode(...d.subarray(i,i+32768)); return btoa(s); };
  const out = edits.map(([s, w, h, tile]) => { const d = M.newDoc(); new Function('d','M','r',s)(d, M, r); const o = e.outputSize(d); return [w||o.w, h||o.h, px(e.toCanvas(d, w||o.w, h||o.h, tile))]; });
  e.dispose(); return { faces: r.faces.map((f) => ({ box: f.box, mask: f.maskBox, field: f.fieldBox, pts: f.pts, fw: f.fw })), out }; };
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

    class Srv(http.server.ThreadingHTTPServer):
        request_queue_size = 128  # mặc định 5: máy bận thì trình duyệt bị từ chối kết nối ("Failed to fetch")

    srv = Srv(("127.0.0.1", 0), functools.partial(H, directory=str(STATIC)))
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
    for half in (0, 0.5):  # khung xem lẻ pixel: ảnh vẫn phải nằm đúng ô pixel, không nhoè nửa pixel
        page.evaluate("h => { const v = T.P.e.view; v.x = Math.floor(v.x) + h; v.y = Math.floor(v.y) + h; T.P.draw(); }", half)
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


# ---------- làm đẹp khuôn mặt (P3) ----------

PORTRAIT = Path(__file__).parent / "data" / "nasa_portrait.png"


def portrait():
    return Image.open(PORTRAIT).convert("RGB")


def faces(page, img, *edits):
    """edits: chuỗi JS hoặc (js, w, h, tile). Trả (khuôn mặt, [ảnh])."""
    r = page.evaluate("a => T.face(...a)", [b64(img), [[e] if isinstance(e, str) else list(e) for e in edits]])
    return r["faces"], [np.frombuffer(base64.b64decode(d), np.uint8).reshape(h, w, 4).astype(int) for w, h, d in r["out"]]


def outside(box, w, h):
    """Mặt nạ các pixel nằm ngoài khung (x, y, w, h theo 0..1), chừa 2 pixel."""
    m = np.ones((h, w), bool)
    m[max(0, int(box[1] * h) - 2) : int((box[1] + box[3]) * h) + 3, max(0, int(box[0] * w) - 2) : int((box[0] + box[2]) * w) + 3] = False
    return m


def test_skin_edit_stays_inside_the_mask(page):
    outside_requests = []
    page.on("request", lambda r: outside_requests.append(r.url) if not r.url.startswith(("http://127.0.0.1", "data:", "blob:")) else None)
    img = portrait()
    (f,), (same, soft, soft_tiled) = faces(page, img, "", "Object.assign(d.face.p,{smooth:100,bright:100})", ("Object.assign(d.face.p,{smooth:100,bright:100})", 0, 0, 100))
    src = rgba(img)
    assert np.array_equal(same, src), "chưa chỉnh gì thì đúng từng pixel ảnh gốc"
    h, w = src.shape[:2]
    assert np.array_equal(soft[outside(f["mask"], w, h)], src[outside(f["mask"], w, h)])
    at = lambda i: (int(f["pts"][i][1]), int(f["pts"][i][0]))  # noqa: E731
    for i in (468, 473, 13):  # hai con ngươi, giữa miệng
        assert np.array_equal(soft[at(i)], src[at(i)]), "mắt và miệng không bị làm mịn"
    assert np.array_equal(soft[5:40, 100:180], src[5:40, 100:180]), "tóc không bị làm mịn"
    y, x = at(50)
    assert soft[y, x, :3].sum() > src[y, x, :3].sum(), "má sáng lên"
    assert np.abs(soft - soft_tiled).max() <= 1, "chia ô phải cho cùng kết quả"
    assert outside_requests == [], "không gọi ra ngoài"


def test_smoothing_removes_blotches_but_keeps_texture(page):
    img = portrait()
    f = faces(page, img)[0][0]
    cx, cy = int(f["pts"][50][0]), int(f["pts"][50][1]) + 4
    a = np.asarray(img).astype(float)
    y, x = np.mgrid[0 : a.shape[0], 0 : a.shape[1]]
    a -= (18 * np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / 8))[..., None]  # mảng sẫm
    a += np.random.default_rng(3).normal(0, 4, a.shape[:2])[..., None]  # vân da
    spotted = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    _, (before, after) = faces(page, spotted, "", "d.face.p.smooth=100")
    g = lambda im: im[cy - 9 : cy + 10, cx - 9 : cx + 10, 1].astype(float)  # noqa: E731
    dip = lambda p: np.delete(p.ravel(), 0).mean() - p[7:12, 7:12].mean()  # noqa: E731
    grain = lambda p: np.abs(np.diff(p, axis=1)).mean()  # noqa: E731
    assert dip(g(after)) < 0.6 * dip(g(before))
    assert grain(g(after)) > 0.5 * grain(g(before)), "vân da phải còn"


def test_reshape_moves_the_jaw_and_leaves_the_far_background(page):
    img = portrait()
    top = "Object.assign(d.face.p,{slim:100,jaw:100,chin:100,eyes:100,nose:100})"
    (f,), (out, small) = faces(page, img, top, (top, 160, 160))
    src = rgba(img)
    h, w = src.shape[:2]
    far = outside(f["field"], w, h)
    assert np.array_equal(out[far], src[far])
    assert np.abs(out - src).max() > 40
    assert np.abs(small - rgba(Image.fromarray(out.astype(np.uint8)).resize((160, 160), Image.BOX))).mean() < 3, "bản xem và bản xuất phải khớp"
    move = page.evaluate(
        """async (b) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()); const f = (await T.Face.findFaces(im)).faces[0]; const N = T.Face.FIELD;
          const p = {slim:100,jaw:100,chin:100,eyes:100,nose:100}; const a = T.Face.warpField(f, p); let fold = 0, max = 0;
          for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const q = (j*N+i)*4; const X = (d) => a[q+d]*f.W, step = f.fbox.w/N;
            max = Math.max(max, Math.hypot(a[q]*f.W, a[q+1]*f.H)); if ((a[q+4]-a[q])*f.W < -step*0.9 || (a[q+N*4+1]-a[q+1])*f.H < -step*0.9) fold++; }
          return [fold, max / f.fw, T.Face.warpField(f, {slim:0,jaw:0,chin:0,eyes:0,nose:0}).every((v) => v === 0)]; }""",
        b64(img),
    )
    assert move[0] == 0 and move[2] is True, "lưới không được gấp lại"
    assert 0.03 < move[1] < 0.13


def test_spot_heal_restores_skin_and_keeps_the_rest(page):
    img = portrait()
    f = faces(page, img)[0][0]
    cx, cy = f["pts"][50]
    a = np.asarray(img).astype(float)
    y, x = np.mgrid[0 : a.shape[0], 0 : a.shape[1]]
    dot = np.clip(3 - np.hypot(x - cx, y - cy), 0, 1)[..., None]
    pimple = Image.fromarray((a * (1 - dot) + np.array([150, 40, 40]) * dot).astype(np.uint8))
    heal = f"d.heals=[{{x:{cx / img.width},y:{cy / img.height},r:{5 / img.width}}}]"
    _, (before, after) = faces(page, pimple, "", heal)
    near = np.hypot(x - cx, y - cy) < 3
    assert np.abs(after[near][:, :3] - np.asarray(img)[near].astype(int)).mean() < 10 < np.abs(before[near][:, :3] - np.asarray(img)[near].astype(int)).mean()
    rest = np.hypot(x - cx, y - cy) > 6.5
    assert np.array_equal(after[rest], before[rest])


def test_several_faces_and_no_face(page):
    p = portrait()
    two = Image.new("RGB", (640, 320))
    two.paste(p, (0, 0))
    two.paste(ImageOps.mirror(p), (320, 0))
    found, (one,) = faces(page, two, "M.setFace(d.face, 1, 'bright', 100)")
    assert len(found) == 2 and found[0]["box"]["x"] < found[1]["box"]["x"]
    diff = np.abs(one - rgba(two)).max(axis=(0, 2))
    assert diff[:320].max() == 0 and diff[320:].max() > 10, "chỉ khuôn mặt được chọn thay đổi"
    assert faces(page, picture(400, 300))[0] == []
    r = page.evaluate("() => { const f = T.M.newFace(); T.M.setFace(f, 0, 'slim', 40); T.M.setFace(f, null, 'slim', 10); return [f.p.slim, T.M.faceParams(f, 0).slim]; }")
    assert r == [10, 10], "chỉnh chung thì thay giá trị riêng"


def test_old_project_gets_neutral_face_settings(page):
    assert page.evaluate("() => { const d = T.M.newDoc(); delete d.face; delete d.heals; delete d.ai; d.v = 2; T.M.upgradeDoc(d); return [d.v, T.M.faceOn(d), d.heals.length, d.ai.length]; }") == [4, False, 0, 0]


def test_beauty_ui_edit_heal_undo_reopen_and_no_face_message(page):
    page.evaluate(OPEN, b64(portrait()))
    page.click("[data-tab=beauty]")
    page.wait_for_selector(".ps-fs:not(:disabled) [data-face=smooth]")
    plain = page.evaluate(GRAB)
    page.evaluate("() => { for (const [k, v] of [['smooth', 80], ['jaw', 60]]) { const i = document.querySelector(`[data-face=${k}]`); i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); } }")
    pretty = page.evaluate(GRAB)
    assert pretty != plain
    page.click("[data-act=heal]")
    box = page.locator(".ps-stage").bounding_box()
    cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    page.mouse.move(cx, cy)
    assert page.locator(".ps-brush").is_visible()
    page.mouse.down()
    page.mouse.move(cx + 40, cy + 30)
    page.mouse.up()
    assert page.evaluate("T.P.e.doc.heals.length") == 0, "kéo là di chuyển ảnh, không phải chấm"
    page.mouse.click(cx, cy)
    assert page.evaluate("T.P.e.doc.heals.length") == 1
    page.keyboard.press("Control+z")
    assert page.evaluate("T.P.e.doc.heals.length") == 0
    assert page.evaluate(GRAB) == pretty
    page.wait_for_function("document.querySelector('.ps-status').textContent.startsWith('Đã lưu')")
    page.evaluate("T.P.home()")
    page.wait_for_selector(".ps-open")
    page.click(".ps-open")
    page.wait_for_selector(".ps")
    assert page.evaluate(GRAB) == pretty, "mở lại phải tự tìm mặt và cho đúng ảnh cũ"
    assert "landmark" not in page.evaluate("async () => JSON.stringify(await T.S.list(''))") and page.evaluate("JSON.stringify(T.P.e.item).length") < 60_000
    page.evaluate(OPEN, b64(picture(400, 300)))
    page.click("[data-tab=beauty]")
    page.wait_for_selector("text=Không tìm thấy khuôn mặt nào")
    assert page.locator("[data-face=smooth]").is_disabled()


# ---------- trang điểm (P4) ----------

RED = "Object.assign(d.face.p,{lips:100,lipsC:'#b3121f'})"


def poly(f, idx, size):
    from PIL import ImageDraw

    m = Image.new("L", size)
    ImageDraw.Draw(m).polygon([tuple(f["pts"][i][:2]) for i in idx], fill=255)
    return np.asarray(m) > 0


LIP_OUT = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
LIP_IN = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191]


def grow(m, n):
    for _ in range(n):
        m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    return m


def test_lipstick_stays_on_lips(page):
    img = portrait()
    (f,), (out,) = faces(page, img, RED)
    d = np.abs(out - rgba(img)).max(-1)
    lips, mouth = poly(f, LIP_OUT, img.size), poly(f, LIP_IN, img.size)
    on = lips & ~grow(mouth, 1)
    assert d[on].mean() > 25, "môi phải đổi màu"
    assert d[~grow(lips, 2)].max() <= 1, "không lem ra ngoài viền môi quá 2 pixel"
    teeth = ~grow(~mouth, 2)
    assert teeth.sum() > 20 and d[teeth].max() <= 3, "răng không dính son"
    c = out[on][:, :3].mean(0)
    assert c[0] > 1.8 * c[1], "môi ra màu đỏ"


def test_each_makeup_part_changes_only_its_area(page):
    img = portrait()
    parts = ["blush", "shadow", "liner", "brow", "base"]
    (f,), outs = faces(page, img, *[f"d.face.p.{k}=100" for k in parts], "Object.assign(d.face.p,{mk:0,lips:100,blush:100,liner:100,base:100})")
    src = rgba(img)
    d = {k: np.abs(o - src).max(-1) for k, o in zip([*parts, "off"], outs)}
    px = lambda i: (int(f["pts"][i][1]), int(f["pts"][i][0]))  # noqa: E731
    assert d["off"].max() == 0, "độ đậm toàn bộ = 0 thì trả lại ảnh gốc"
    for k, on in (("blush", 50), ("shadow", 27), ("liner", 159), ("brow", 105), ("base", 50)):
        y, x = px(on)
        assert d[k][y - 2 : y + 3, x - 2 : x + 3].max() >= 5, k
    for k in parts:
        assert d[k][outside(f["mask"], *img.size)].max() == 0
        for i in (468, 473):
            assert d[k][px(i)] == 0, f"{k} dính vào con ngươi"
    for k in ("blush", "shadow", "liner", "brow"):
        assert d[k][px(152)] == 0 and d[k][px(13)] == 0, f"{k} lem xuống miệng hoặc cằm"


def test_makeup_respects_hair_cover_and_dim_light(page):
    img = portrait()
    f = faces(page, img)[0][0]
    a = np.asarray(img).copy()
    x0, y0 = int(f["pts"][13][0]) + 3, int(f["pts"][0][1]) - 12
    a[y0 : y0 + 45, x0 : x0 + 60] = (40, 60, 120)  # vật che nửa miệng
    covered = Image.fromarray(a)
    _, (out,) = faces(page, covered, RED)
    d = np.abs(out - rgba(covered)).max(-1)
    assert d[y0 + 6 : y0 + 40, x0 + 12 : x0 + 50].max() <= 25 and d.max() > 25, "không tô son đè lên vật che"
    dim = Image.fromarray((np.asarray(img) * 0.2).astype(np.uint8))
    g, (lit,) = faces(page, dim, RED)
    if g:
        assert lit[..., 0].max() < 110, "ảnh thiếu sáng thì son không được phát sáng"


def test_looks_are_distinct_and_makeup_ui(page):
    img = portrait()
    n = page.evaluate("T.LOOKS.length")
    _, outs = faces(page, img, *[f"Object.assign(d.face.p, T.LOOKS[{i}].p)" for i in range(n)])
    assert n == 8 and all(np.abs(outs[i] - outs[j]).max() > 8 for i in range(n) for j in range(i))
    page.evaluate(OPEN, b64(img))
    page.click("[data-tab=makeup]")
    page.wait_for_selector(".ps-fs:not(:disabled) [data-face=lips]")
    plain = page.evaluate(GRAB)
    page.click("[data-act=look][data-id=do-co-dien]")
    assert page.locator("[data-id=do-co-dien]").get_attribute("aria-pressed") == "true"
    red = page.evaluate(GRAB)
    assert red != plain
    page.click("[data-key=lipsC][data-v='#6f1d3a']")
    assert page.evaluate(GRAB) != red
    page.keyboard.press("Control+z")
    assert page.evaluate(GRAB) == red
    page.evaluate("() => { const i = document.querySelector('[data-color=lipsC]'); i.value = '#00aa88'; i.dispatchEvent(new Event('change', { bubbles: true })); }")
    assert page.evaluate("T.P.e.doc.face.p.lipsC") == "#00aa88"
    page.click("[data-act=look][data-id='']")
    assert page.evaluate(GRAB) == plain


# ---------- công cụ AI trên máy chủ (P5) ----------


class FakeServer:
    """API /api/image giả: tool(ảnh, mask) → ảnh kết quả; ghi lại mọi lời gọi."""

    def __init__(self, page, tool):
        self.calls, self.tool, self.job, self.fail, self.hold = [], tool, None, False, False
        page.route("**/api/**", self.handle)
        page.route("**/uploads/**", self.handle)

    def files(self, req):
        import email

        raw = b"Content-Type: " + req.headers["content-type"].encode() + b"\r\n\r\n" + req.post_data_buffer
        return {p.get_param("name", header="content-disposition"): p.get_payload(decode=True) for p in email.message_from_bytes(raw).get_payload()}

    def handle(self, route):
        req = route.request
        path = req.url.split("/", 3)[3]
        self.calls.append(path)
        if path == "api/image/ai/models":
            ok = {"available": True, "status": "done"}
            route.fulfill(json={"runtime_available": True, "models": {k: ok for k in ("bg", "erase", "denoise", "deblur", "enhance")}})
        elif path == "api/image/upload":
            self.sent = Image.open(io.BytesIO(self.files(req)["image"]))
            self.sent.load()
            route.fulfill(json={"job_id": "u1"})
        elif path.startswith("api/image/ai/"):
            f = self.files(req)
            assert f["temporary"] == b"1"
            self.out = self.tool(self.sent, Image.open(io.BytesIO(f["mask"])) if "mask" in f else None)
            route.fulfill(status=202, json={"job_id": "j1"})
        elif path == "api/job/j1":
            state = {"status": "failed", "message": "GPU hết bộ nhớ"} if self.fail else {"status": "processing", "progress": 40, "message": "SCUNet: 1/2"} if self.hold else {"status": "completed", "result": {"enhanced_path": "/uploads/r.png"}}
            route.fulfill(json=state)
        elif path == "uploads/r.png":
            f = io.BytesIO()
            self.out.save(f, "PNG")
            route.fulfill(body=f.getvalue(), content_type="image/png")
        else:
            route.fulfill(json={"ok": True})


def shot(page):
    return rgba(Image.open(io.BytesIO(bytes.fromhex(page.evaluate(GRAB)))))


def run_ai(page, tool):
    page.click(f".ps-tool [data-id={tool}]")
    page.wait_for_function("!T.P.e.aiJob")


def test_ai_layer_on_off_strength_undo_reopen_and_cleanup(page):
    img = picture(300, 200)
    inv = lambda im, m: ImageOps.invert(im.convert("RGB"))  # noqa: E731
    srv = FakeServer(page, inv)
    page.evaluate(OPEN, b64(img))
    src = shot(page)
    page.click("[data-tab=ai]")
    assert srv.calls == [], "chưa bấm chạy thì không gửi gì"
    run_ai(page, "denoise")
    assert np.array_equal(np.asarray(srv.sent.convert("RGB")), np.asarray(img)), "máy chủ nhận đúng ảnh"
    assert srv.calls[-1] == "api/image/discard", "xong thì bảo máy chủ xoá"
    full = shot(page)
    assert np.abs(full[..., :3] - (255 - src[..., :3])).max() <= 1
    page.evaluate("() => { const i = document.querySelector('[data-hundred]'); i.value = 50; i.dispatchEvent(new Event('change', { bubbles: true })); }")
    assert np.abs(shot(page)[..., :3] - 127.5).max() <= 2
    page.keyboard.press("Control+z")
    page.click("[data-act=ai-eye]")
    assert np.array_equal(shot(page), src), "tắt lớp thì về đúng ảnh gốc"
    page.keyboard.press("Control+z")
    assert np.array_equal(shot(page), full)
    page.keyboard.press("Control+z")
    assert np.array_equal(shot(page), src)
    page.keyboard.press("Control+Shift+z")
    assert np.array_equal(shot(page), full)
    page.wait_for_function("document.querySelector('.ps-status').textContent.startsWith('Đã lưu')")
    page.evaluate("T.P.home()")
    page.click(".ps-open")
    page.wait_for_selector(".ps")
    assert np.array_equal(shot(page), full), "mở lại vẫn còn lớp AI"
    keys = "async () => new Promise((r) => { const q = indexedDB.open('pm-photo-studio'); q.onsuccess = () => { const g = q.result.transaction('files').objectStore('files').getAllKeys(); g.onsuccess = () => { q.result.close(); r(g.result.length); }; }; })"
    assert page.evaluate(keys) == 2
    page.click("[data-tab=ai]")
    page.click("[data-act=ai-del]")
    page.wait_for_function("document.querySelector('.ps-status').textContent.startsWith('Đã lưu')")
    page.evaluate("T.P.home()")
    page.click(".ps-open")
    page.wait_for_selector(".ps")
    page.wait_for_timeout(200)
    assert page.evaluate(keys) == 1, "lớp đã xoá thì dọn file"


def test_cutout_and_erase_layers(page):
    img = picture(700, 600)

    def cut(im, m):
        out = im.convert("RGBA")
        out.putalpha(Image.fromarray((np.arange(im.width)[None].repeat(im.height, 0) < im.width // 2).astype(np.uint8) * 255))
        return out

    srv = FakeServer(page, cut)
    page.evaluate(OPEN, b64(img))
    src = shot(page)
    page.click("[data-tab=ai]")
    run_ai(page, "background")
    a = shot(page)
    assert a[:, :340, 3].min() == 255 and a[:, 360:, 3].max() == 0
    page.click("[data-act=ai-bg][data-v='#ffffff']")
    a = shot(page)
    assert a[..., 3].min() == 255 and a[:, 360:, :3].min() == 255 and np.array_equal(a[:, :340], src[:, :340])
    page.click("[data-act=ai-eye]")

    # tô một vệt ở giữa: chỉ phần được tô đổi, và chỉ gửi vùng cắt quanh nó
    srv.tool = lambda im, m: Image.composite(Image.new("RGB", im.size, (0, 255, 0)), im.convert("RGB"), m.convert("L").point(lambda v: 255 * (v > 128)))
    page.click(".ps-tool [data-id=erase]")
    page.evaluate("() => { const i = document.querySelector('[data-eraser]'); i.value = 12; i.dispatchEvent(new Event('change', { bubbles: true })); }")
    box = page.locator(".ps-stage").bounding_box()
    cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    page.mouse.move(cx - 30, cy)
    page.mouse.down()
    page.mouse.move(cx + 30, cy, steps=4)
    page.mouse.up()
    assert page.locator(".ps-mask").is_visible()
    page.click(".ps-erase [data-id=erase]")
    page.wait_for_function("!T.P.e.aiJob")
    assert srv.sent.size == (512, 512)
    b = shot(page)
    d = np.abs(b - src).max(-1) > 0
    ys, xs = np.nonzero(d)
    assert b[300, 350, 1] == 255 and 60 < np.ptp(xs) < 130 and np.ptp(ys) < 45 and abs(ys.mean() - 300) < 3
    page.click("[data-act=ai-eye] >> nth=1")  # bật lại tách nền: không bị lớp xoá vật thể che
    c = shot(page)
    assert c[300, 340, 1] == 255 and c[300, 500, :3].min() == 255


def test_ai_cancel_error_and_retry(page):
    srv = FakeServer(page, lambda im, m: im.convert("RGB"))
    srv.hold = True
    page.evaluate(OPEN, b64(picture(300, 200)))
    page.click("[data-tab=ai]")
    page.click(".ps-tool [data-id=deblur]")
    page.wait_for_function("document.querySelector('.ps-job progress')?.value === 40")
    page.click("[data-act=ai-cancel]")
    page.wait_for_function("!T.P.e.aiJob")
    page.wait_for_timeout(100)
    assert srv.calls[-1] == "api/image/discard" and page.evaluate("T.P.e.doc.ai.length") == 0
    assert page.locator(".ps-job").count() == 0
    srv.hold, srv.fail = False, True
    run_ai(page, "deblur")
    assert "GPU hết bộ nhớ" in page.inner_text(".ps-job")
    srv.fail = False
    page.click(".ps-job [data-act=ai-run]")
    page.wait_for_function("T.P.e.doc.ai.length === 1")
    assert page.locator(".ps-job").count() == 0
    # ảnh quá lớn cho công cụ thì khoá nút, không gửi
    page.evaluate("() => { T.P.e.engine.src = { w: 4000, h: 3000 }; T.P.panel(); }")
    assert page.locator(".ps-tool [data-id=enhance]").is_disabled() and page.locator(".ps-tool [data-id=denoise]").is_enabled()


def test_face_worker_matches_main_thread_and_falls_back(page):
    same = page.evaluate(
        """async (b) => { const im = async () => createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob());
          const a = await T.Face.findFaces(await im()), w = await T.Face.findFacesInWorker(await im()); T.Face.stopFaceWorker();
          let d = 0; a.faces[0].maskA.forEach((v, i) => { d = Math.max(d, Math.abs(v - w.faces[0].maskA[i])); });
          return [a.faces.length, w.faces.length, Math.max(...a.faces[0].pts.map((p, i) => Math.hypot(p[0] - w.faces[0].pts[i][0], p[1] - w.faces[0].pts[i][1]))), d]; }""",
        b64(portrait()),
    )
    assert same[:2] == [1, 1] and same[2] < 0.5 and same[3] <= 12, same
    page.route("**/faceWorker.js", lambda r: r.abort())
    page.evaluate(OPEN, b64(portrait()))
    page.click("[data-tab=beauty]")
    page.wait_for_selector(".ps-fs:not(:disabled)")
    page.evaluate("T.P.home()")
    page.wait_for_function("/MB/.test(document.querySelector('#ps-used').textContent)")
