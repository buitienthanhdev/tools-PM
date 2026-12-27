# Trading AI — /trading

Trợ lý giao dịch dùng bộ skill của
[tradermonty/claude-trading-skills](https://github.com/tradermonty/claude-trading-skills) (MIT, commit `5810880`),
chạy bằng AI local (Ollama, mặc định model của Pháp luật — đổi bằng `trading.model` hoặc `PM_MODEL_TRADING`).

| Thành phần | Vị trí |
| --- | --- |
| 74 skill (SKILL.md + references/*.md) + `skills-index.yaml` | `knowledge/` · giấy phép: `../../THIRD_PARTY_LICENSES/claude-trading-skills-MIT.txt` |
| Nạp skill, dựng prompt, gọi Ollama | `engine.py` |
| API `/api/trading/status`, `/skills`, `/ask`, `/jobs/<id>` | `api.py` |
| Cấu hình (`trading.enabled`, `PM_TRADING=1`) | `settings.py` |
| Giao diện | `../../static/modules/trading/tradingModule.js` |
| Test | `../../tests_hub/test_trading.py` |

Repo gốc là skill cho Claude Code; nhiều skill chạy script Python gọi API dữ liệu (FMP, FINVIZ, Alpaca...).
Hub **không** chạy script/gọi API ngoài: AI làm theo phương pháp trong SKILL.md, người dùng dán số liệu
(skill cần dữ liệu ngoài có nhãn "Cần bạn dán dữ liệu"). Cập nhật skill: copy lại `skills/*/SKILL.md`,
`skills/*/references/*.md` và `skills-index.yaml` từ repo gốc vào `knowledge/`, khởi động lại Hub.

Quyền: admin tick "Trading AI" cho tài khoản ở /admin (hoặc tự cấp khi `auto_approve`).
