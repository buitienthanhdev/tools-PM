"""Chặn SSRF dùng chung: mọi nơi máy chủ tải URL do người dùng/AI đưa vào phải đi qua đây.

- is_public_url(): phân giải TẤT CẢ địa chỉ của host, chỉ chấp nhận IP công khai (global).
- fetch(): GET có kiểm tra lại từng bước redirect, giới hạn dung lượng; ném Blocked khi vi phạm.
Giới hạn còn lại: kiểm tra rồi mới kết nối nên DNS rebinding cực nhanh vẫn có khe hở (cần egress proxy để bịt hẳn).
"""

import ipaddress
import socket
from urllib.parse import urljoin, urlsplit

import requests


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
        r = requests.get(url, stream=True, timeout=timeout, allow_redirects=False, headers=headers or {})
        try:
            if r.is_redirect:
                url = urljoin(url, r.headers.get("Location", ""))
                continue
            r.raise_for_status()
            if int(r.headers.get("Content-Length") or 0) > max_bytes:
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
