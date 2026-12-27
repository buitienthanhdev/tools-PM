"""Chặn SSRF: máy chủ chỉ được mở/tải địa chỉ Internet công khai.
Trang người dùng đưa vào chạy JS trong Chrome của máy chủ → mọi request (kể cả redirect, ảnh, fetch, WebSocket)
đều đi qua host_ok(); không cho chạm localhost (Hub :5000, Ollama :11434, ComfyUI...) hay mạng LAN."""

import ipaddress
import socket
import time
from urllib.parse import urljoin, urlsplit

import requests

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/140.0.0.0 Safari/537.36")
_cache = {}  # host -> (ok, thời điểm)
TTL = 300


class Blocked(ValueError):
    """Địa chỉ không được phép (thông điệp hiển thị cho người dùng)."""


def host_ok(host):
    host = (host or "").strip("[]").lower()
    if not host or host == "localhost" or host.endswith((".localhost", ".local", ".internal", ".lan")):
        return False
    hit = _cache.get(host)
    if hit and time.time() - hit[1] < TTL:
        return hit[0]
    try:
        infos = socket.getaddrinfo(host, None)
        ips = {ipaddress.ip_address(i[4][0].split("%")[0]) for i in infos}
        ok = bool(ips) and all(ip.is_global and not ip.is_multicast for ip in ips)
    except (OSError, ValueError):
        ok = False
    _cache[host] = (ok, time.time())
    return ok


def check_url(url):
    """Trả về URL đã chuẩn hoá hoặc ném Blocked."""
    url = (url or "").strip()
    if url and "://" not in url:
        url = "https://" + url
    p = urlsplit(url)
    if p.scheme not in ("http", "https") or not p.hostname:
        raise Blocked("Chỉ nhận địa chỉ http(s)://")
    if p.username or p.password:
        raise Blocked("Địa chỉ không được chứa tài khoản/mật khẩu")
    if not host_ok(p.hostname):
        raise Blocked(f"Không mở được {p.hostname}: chỉ hỗ trợ trang công khai trên Internet")
    return url


def request_ok(url):
    """Dùng cho Playwright route: cho qua data:/blob:/about:, chặn http(s) tới địa chỉ nội bộ, chặn giao thức lạ."""
    p = urlsplit(url)
    if p.scheme in ("data", "blob", "about"):
        return True
    if p.scheme in ("http", "https", "ws", "wss"):
        return host_ok(p.hostname)
    return False


def safe_get(url, max_bytes, timeout=20, redirects=4):
    """GET có kiểm tra từng bước redirect + giới hạn dung lượng. Trả (bytes, content_type, url_cuối)."""
    for _ in range(redirects + 1):
        check_url(url)
        r = requests.get(url, stream=True, timeout=timeout, allow_redirects=False,
                         headers={"User-Agent": UA, "Accept": "image/avif,image/webp,image/*,*/*;q=0.8"})
        if r.is_redirect:
            url = urljoin(url, r.headers.get("Location", ""))
            r.close()
            continue
        r.raise_for_status()
        if int(r.headers.get("Content-Length") or 0) > max_bytes:
            r.close()
            raise Blocked("File quá lớn")
        buf = bytearray()
        for chunk in r.iter_content(65536):
            buf += chunk
            if len(buf) > max_bytes:
                r.close()
                raise Blocked("File quá lớn")
        return bytes(buf), r.headers.get("Content-Type", "").split(";")[0].strip().lower(), url
    raise Blocked("Chuyển hướng quá nhiều lần")
