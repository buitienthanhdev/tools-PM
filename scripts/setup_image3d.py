"""Build/start or check the standalone Pixal3D GPU service."""

import argparse
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from modules.image3d import pixal3d, settings  # noqa: E402


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", action="store_true", help="Build and start the Docker GPU service")
    parser.add_argument("--check", action="store_true", help="Check service and model readiness")
    args = parser.parse_args()

    cfg = settings.get()
    if args.build:
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        compose_file = os.path.join(root, "modules", "image3d", "compose.yaml")
        try:
            result = subprocess.run(
                ["docker", "compose", "-f", compose_file, "up", "-d", "--build"],
                cwd=root,
                check=False,
            )
        except OSError as exc:
            sys.exit(f"Không chạy được Docker Compose: {exc}")
        if result.returncode:
            sys.exit(result.returncode)
        print("Pixal3D GPU container đã khởi động; lần đầu có thể cần tải model.")

    error = pixal3d.check_ready(cfg)
    if error:
        if args.build:
            print(f"Model chưa sẵn sàng: {error}")
            return
        sys.exit(error)
    print(f"Pixal3D standalone service sẵn sàng: {cfg['service_url']}")


if __name__ == "__main__":
    main()
