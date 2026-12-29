"""Fixture dùng chung cho test module kế toán (golden dataset sinh một lần mỗi phiên)."""

import json
import os

import pytest

os.environ.setdefault("PM_REQUIRE_LOGIN", "0")  # test_admin_login bật lại
os.environ.setdefault("PM_RATE_LIMIT", "0")  # test_security_hardening bật lại khi cần
os.environ.setdefault("PM_MCP_AUTOREFRESH", "0")  # test không gọi mạng tới MCP server bên ngoài
os.environ.setdefault("PM_MEMORY_SEMANTIC", "0")  # test không gọi Ollama embed
os.environ.setdefault("PM_MEMORY_EXTRACT", "0")  # test không chạy model rút trích ký ức nền
os.environ.setdefault("PM_WATCHERS", "0")  # test không chạy luồng theo dõi nền
os.environ.setdefault("PM_BRIEFING", "0")  # test không chạy luồng bản tin nền
os.environ.setdefault("PM_EVALS", "0")  # test không chạy đo năng lực định kỳ
os.environ.setdefault("PM_GOALS", "0")  # test không chạy vòng mục tiêu dài hạn
os.environ.setdefault("PM_KB_AUTO", "0")  # test không đánh chỉ mục kho tài liệu chạy nền


@pytest.fixture(scope="session")
def golden(tmp_path_factory):
    from modules.accounting.golden.generate import build

    d = tmp_path_factory.mktemp("golden")
    build(d)
    return d


@pytest.fixture(scope="session")
def expected(golden):
    return json.loads((golden / "EXPECTED.json").read_text(encoding="utf-8"))


@pytest.fixture(autouse=True)
def _restore_accounting_config(request):
    """Test kế toán bật module trong cấu hình toàn cục; trả lại như cũ để test Hub không khởi động worker nền."""
    yield
    if request.module.__name__.startswith("test_accounting"):
        import os

        from core import config as hubcfg

        hubcfg.get().pop("accounting", None)
        os.environ.pop("PM_ACCOUNTING_DIR", None)


@pytest.fixture(autouse=True, scope="session")
def _audit_to_tmp(tmp_path_factory):
    """Nhật ký kiểm toán Governance của test ghi vào thư mục tạm, không lẫn vào data/ thật."""
    from core import governance

    governance.AUDIT_DIR = str(tmp_path_factory.mktemp("audit"))
    yield
