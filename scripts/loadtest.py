"""Tải thử nhẹ: N luồng gọi URL liên tục trong D giây, in RPS và phân vị độ trễ.
Dùng:  python scripts/loadtest.py http://127.0.0.1:5000/api/ping --threads 20 --seconds 10
Lưu ý: rate limit theo IP (mặc định 120/phút) sẽ trả 429 — tắt tạm bằng PM_RATE_LIMIT=0 khi đo máy chủ cục bộ."""

import argparse
import collections
import threading
import time
import urllib.error
import urllib.request


def run(url, threads=10, seconds=5):
    lat, codes, stop = [], collections.Counter(), time.time() + seconds
    lock = threading.Lock()

    def worker():
        while time.time() < stop:
            t = time.perf_counter()
            try:
                code = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "zeroxai-loadtest/1.0"}), timeout=30).status
            except urllib.error.HTTPError as e:
                code = e.code
            except Exception:
                code = 0
            with lock:
                lat.append((time.perf_counter() - t) * 1000)
                codes[code] += 1

    ts = [threading.Thread(target=worker) for _ in range(threads)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    lat.sort()
    def pct(p):
        return round(lat[min(len(lat) - 1, int(len(lat) * p))], 1) if lat else 0
    return {"requests": len(lat), "rps": round(len(lat) / seconds, 1), "p50_ms": pct(0.5), "p95_ms": pct(0.95), "p99_ms": pct(0.99), "codes": dict(codes)}


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("url")
    a.add_argument("--threads", type=int, default=10)
    a.add_argument("--seconds", type=int, default=5)
    n = a.parse_args()
    print(run(n.url, n.threads, n.seconds))
