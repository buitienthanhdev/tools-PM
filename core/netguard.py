"""Chặn SSRF dùng chung: mọi nơi máy chủ tải URL do người dùng/AI đưa vào phải đi qua đây.

- is_public_url(): phân giải TẤT CẢ địa chỉ của host, chỉ chấp nhận IP công khai (global).
- fetch(): GET có kiểm tra lại từng bước redirect, giới hạn dung lượng; ném Blocked khi vi phạm.
Chống DNS rebinding: trong fetch(), lúc kết nối thật mỗi IP được kiểm tra lại và socket nối thẳng tới IP đã kiểm tra.
"""

import ipaddress
import socket
import threading
from urllib.parse import urljoin, urlsplit

import requests
import urllib3.util.connection as _u3conn

_tl = threading.local()
_orig_create_connection = _u3conn.create_connection


def _guarded_create_connection(address, *a, **kw):
    """Chỉ áp dụng trong luồng đang fetch(): tự phân giải, loại IP không công khai, nối thẳng tới IP đã kiểm tra."""
    if not getattr(_tl, "on", False):
        return _orig_create_connection(address, *a, **kw)
    host, port = address
    host = host.strip("[]")
    last = None
    for fam, _t, _p, _c, sa in socket.getaddrinfo(host, port, type=socket.SOCK_STREAM):
        ip = ipaddress.ip_address(sa[0].split("%")[0])
        if not ip.is_global or ip.is_multicast:
            last = Blocked("Địa chỉ phân giải tới mạng nội bộ (SSRF/DNS rebinding).")
            continue
        try:
            return _orig_create_connection((str(ip), port), *a, **kw)
        except OSError as e:
            last = e
    raise last or OSError("không phân giải được")


_u3conn.create_connection = _guarded_create_connection


class Blocked(ValueError):
    pass


def host_ok(host: str) -> bool:
    host = (host or "").strip("[]").lower()
    if not host or host == "localhost" or host.endswith((".localhost", ".local", ".internal", ".lan")):
        return False
    try:
        infos = socket.getaddrinfo(host, None)
        ips = {ipaddress.ip_address(i[4][0].split("%")[0]) for i in infos}
    except (OSError, ValueError):
        return False
    return bool(ips) and all(ip.is_global and not ip.is_multicast for ip in ips)


def is_public_url(url: str) -> bool:
    try:
        p = urlsplit(str(url or "").strip())
    except ValueError:
        return False
    if p.scheme not in ("http", "https") or not p.hostname or p.username or p.password:
        return False
    return host_ok(p.hostname)


def fetch(url, *, timeout=30, max_bytes=200 * 1024 * 1024, redirects=4, headers=None):
    """Trả (bytes, content_type, url_cuối). Ném Blocked nếu URL/redirect không công khai hoặc quá lớn."""
    for _ in range(redirects + 1):
        if not is_public_url(url):
            raise Blocked("Địa chỉ không hợp lệ hoặc trỏ tới mạng nội bộ (SSRF).")
        _tl.on = True
        try:
            # proxies=None: không đi qua HTTP(S)_PROXY của môi trường (sẽ vòng qua kiểm tra IP)
            r = requests.get(url, stream=True, timeout=timeout, allow_redirects=False, headers=headers or {},
                             proxies={"http": None, "https": None})
        finally:
            _tl.on = False
        try:
            if r.is_redirect:
                url = urljoin(url, r.headers.get("Location", ""))
                continue
            r.raise_for_status()
            try:
                clen = int(r.headers.get("Content-Length") or 0)
            except ValueError:
                clen = 0
            if clen > max_bytes:
                raise Blocked(f"Tệp vượt quá {max_bytes // (1024 * 1024)} MB.")
            buf = bytearray()
            for chunk in r.iter_content(65536):
                buf += chunk
                if len(buf) > max_bytes:
                    raise Blocked(f"Tệp vượt quá {max_bytes // (1024 * 1024)} MB.")
            return bytes(buf), (r.headers.get("Content-Type") or "").split(";")[0].strip(), url
        finally:
            r.close()
    raise Blocked("Quá nhiều lần chuyển hướng.")
