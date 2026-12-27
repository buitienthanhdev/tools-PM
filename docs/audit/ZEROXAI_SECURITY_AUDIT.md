# ZEROXAI — Security Audit

Phạm vi: đọc code `aaap-dev`. **Không tấn công thử site đang chạy.** Mức: Critical/High/Medium/Low. Cần xác nhận trên prod vì prod có code lệch.

## Trạng thái xử lý (2026-12-23, trên `aaap-dev`, CHƯA deploy prod)
| ID | Trạng thái | Cách xử lý |
|---|---|---|
| S-1 | Giảm mạnh, chưa cô lập OS | Bộ lọc AST (tên/thuộc tính/import nguy hiểm) + audit hook trong tiến trình con (`core/py_sandbox_runner.py`): chỉ ghi trong thư mục tạm, chỉ đọc thư mục tạm + Python, cấm tạo tiến trình/socket/ctypes; môi trường con không có biến bí mật. Vẫn là cùng user Windows và không giới hạn RAM/CPU → khi có điều kiện nên chạy trong container/Windows Sandbox. |
| S-2 | Xử lý một phần | `/api/admin/*` và `/api/gpu/release` nay cần đăng nhập admin thật (`auth.real_admin`). Công cụ cho bot/khách vẫn mở theo chủ đích. Chưa đổi `X-Agent-Id` (vẫn client tự chọn). |
| S-3 | Xử lý một phần | `core/ratelimit.py`: 429 theo IP (mặc định 120/phút, tool nặng 20/phút; cấu hình `rate_limit` trong config, `PM_RATE_LIMIT=0` để tắt). Chưa có trần hàng đợi GPU và quota dung lượng. |
| S-4 | Giảm | Mã sandbox không còn đọc được `data/`; chưa chuyển `secret.key`/API key ra khỏi `data/`. Nếu từng có người khai thác S-1 trên prod, cần xoay khoá. |
| S-5 | Xong | CORS `*` chỉ cho `/api/ai`, `/mcp`, `/v1`, `openapi.json`, `llms*.txt`, `.well-known`, health/ping/track. |
| S-6 | Một phần | `web.fetch_page` kiểm tra lại từng redirect. Còn DNS rebinding (resolve rồi kết nối lại). |
| S-6b | **Xong (lỗi mới tìm thấy)** | Guard SSRF của `file_url` trong `routes/ai_hub.py` không có tác dụng: hàm trả tuple `(bool, lý do)` nên `if not ...` luôn sai → bot tải được `http://127.0.0.1:...`; thêm redirect không kiểm tra. Nay dùng `core/netguard.py` (mọi IP phải công khai, kiểm tra từng redirect, giới hạn 200 MB). |
| S-7 | Có công cụ, chưa bật | `artifacts.sign()/verify()`; bật bằng `uploads.require_signature` sau khi frontend dùng link ký. |
| S-8, S-9 | Chưa làm | |

Test: `tests_hub/test_security_hardening.py` (16 test) + toàn bộ suite 269 pass / 7 skip.

## Tóm tắt
Hub được thiết kế là "100% Open" (không đăng nhập, không giới hạn, CORS `*`). Quyết định đó biến mọi chức năng mạnh thành điểm tấn công công khai. Hai lỗi nghiêm trọng nhất: **chạy mã tuỳ ý** và **không có giới hạn tài nguyên**.

## Phát hiện
### S-1 (Critical) Thực thi mã tuỳ ý qua `python.run_analysis`
- `core/tool_registry.py:652-690`. Lọc bằng danh sách chuỗi cấm (`subprocess`, `os.system`, `socket`, `eval(`…), rồi chạy `sys.executable -I run.py` bằng quyền của tiến trình server, không cô lập mạng/tệp.
- Bypass dễ: `open('/…')`, `pathlib`, `importlib.import_module('o'+'s')`, `getattr(__builtins__, ...)`, `ctypes`, `os.popen`/`os.startfile` (không nằm trong danh sách), `import shutil` + `rmtree` qua tên khác, đọc `data/secret.key`, `data/users.json`, `config.json` (có `search.api_key`).
- Gọi được ẩn danh qua `POST /api/ai/invoke`, MCP, `/api/ai/agent`; LLM cũng có thể bị prompt-injection để tự sinh mã.
- **Khắc phục**: tắt tool ngay ở endpoint công khai; chạy trong container/Windows Sandbox/user thấp quyền, không mạng, thư mục tạm, giới hạn CPU/RAM/thời gian; hoặc dùng WASM (Pyodide) cho tính toán thuần.

### S-2 (Critical) Xác thực/phân quyền bị vô hiệu
- `core/auth.py`: `_guard()` luôn `None`; `can()` và `is_admin()` luôn `True`; mọi người có `role: admin`. Các route "Chỉ admin" (`/api/gpu/release`, `/api/admin/*`, quản lý user) thực tế ai cũng gọi được. Danh tính dựa vào header `X-Agent-Id` do client tự đặt → ai cũng đọc được dữ liệu của "agent" khác nếu đoán tên.
- Tài liệu `docs/agent-os/SECURITY_REVIEW.md` mô tả RBAC/tenant isolation không đúng với code.
- **Khắc phục**: tách 3 vùng: (a) công khai chỉ đọc/giới hạn, (b) khách có quota theo IP/token, (c) đăng nhập cho tool nhạy cảm (accounting, webdesigner, video, python). Bật lại `_guard`, đã có sẵn khung user/session/scrypt.

### S-3 (High) Không giới hạn tốc độ, hạn ngạch, chi phí
- `rate_limit: none` (`routes/ai_hub.py:678`). Một GPU, một hàng đợi → một client treo toàn bộ. Upload 600 MB, `file_url` 200 MB, không quota dung lượng tổng.
- **Khắc phục**: rate limit theo IP + token (flask-limiter hoặc Cloudflare WAF/Turnstile), quota dung lượng, giới hạn độ dài hàng đợi, timeout cứng cho từng tool.

### S-4 (High) Dữ liệu nhạy cảm cùng chỗ với code chạy được
- `data/secret.key`, `users.json`, `config.json` (API key) nằm trong thư mục mà S-1 đọc được. Lộ `secret.key` = giả mạo cookie phiên.
- **Khắc phục**: chuyển bí mật sang biến môi trường/Windows Credential, tách thư mục dữ liệu sandbox.

### S-5 (High) CORS `*` + `allow_headers="*"` cho mọi route
- `app.py:CORS(... origins "*")`. Với route đọc dữ liệu theo cookie phiên, trang web lạ có thể gọi từ trình duyệt nạn nhân (cookie SameSite=Lax hạn chế một phần).
- **Khắc phục**: chỉ mở `*` cho nhóm `/api/ai/*`, `/mcp`, `/v1`, `/openapi.json`; các route còn lại giới hạn origin. (Ghi chú: docs cũ nhắc "CSRF origin guard" nhưng không thấy trong `auth.py` hiện tại.)

### S-6 (Medium) SSRF ở nhiều đường vào, bảo vệ không đồng nhất
- `file_url` có chặn mạng nội bộ; Web Designer có `netguard.py`; **`web.fetch_page`** và các tool khác cần kiểm tra cùng một hàm guard, gồm cả DNS rebinding và chuyển hướng (redirect).
- **Khắc phục**: một module `netguard` dùng chung, resolve IP rồi kết nối đúng IP đó, kiểm tra lại sau mỗi redirect.

### S-7 (Medium) Tệp tải lên phục vụ công khai
- `/uploads/<path>` phục vụ theo tên; tên là UUID nên khó đoán nhưng không có kiểm soát chủ sở hữu (trừ ảnh qua `authorize_image_upload`). `send_from_directory` đã chặn `..`.
- **Khắc phục**: link ký có hạn (signed URL) hoặc kiểm tra owner; `Content-Disposition: attachment` cho loại có thể chứa script (HTML/SVG).

### S-8 (Medium) CSP mới ở chế độ Report-Only
- Phần cưỡng chế chỉ có `object-src/base-uri/frame-ancestors/form-action`. `script-src 'unsafe-inline'` còn trong bản report. **Khắc phục**: dọn inline script rồi chuyển sang enforce (có thể dùng nonce).

### S-9 (Medium) Prompt injection qua tool
- Agent đọc web/tài liệu rồi gọi tool; không thấy cổng phê duyệt cho hành động nguy hiểm (python, tạo/ghi file, publish). **Khắc phục**: phân loại tool theo rủi ro, tool rủi ro cao cần xác nhận của người dùng.

### S-10 (Low) Khác
- HSTS không `includeSubDomains` (chủ ý). Log in ra cp1252 đã xử lý. `X-Frame-Options: SAMEORIGIN` ổn. `Permissions-Policy` ổn.
- Mật khẩu băm scrypt, có khoá khi sai nhiều lần (`_fails`) — tốt, nhưng đang không được dùng.

## Việc cần làm ngay (≤ 1 tuần)
1. Tắt `python.run_analysis` trên đường công khai (hoặc đưa vào sandbox thật).
2. Rate limit + giới hạn hàng đợi GPU + quota upload (Cloudflare rule làm được trong 1 giờ).
3. Chuyển `secret.key`/API key ra khỏi `data/` mà tool đọc được; xoay (rotate) khoá sau khi sửa.
4. Bật lại `_guard` với danh sách tool công khai tường minh.
5. Sửa tài liệu `docs/agent-os/SECURITY_REVIEW.md` cho đúng thực tế.
