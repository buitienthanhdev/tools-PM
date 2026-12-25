"""Nhập bộ chuyên gia (persona) từ msitarzewski/agency-agents (MIT) vào experts/.

Chạy lại khi muốn cập nhật:  python scripts/import_experts.py <thư mục chứa các tệp .md đã tải>
Mỗi tệp gốc rất dài (3–30 nghìn ký tự, nhiều mẫu code). Model local chỉ cần phần "cách làm việc", nên script giữ:
danh tính, nhiệm vụ, nguyên tắc bắt buộc, quy trình, cách giao tiếp, thước đo thành công; bỏ khối code/mẫu,
cắt mỗi phần theo hạn mức. Thêm tên tiếng Việt, mô tả và từ khoá để bộ định tuyến chọn đúng chuyên gia.
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "experts"

# slug tệp gốc -> (tên tiếng Việt, từ khoá kích hoạt, mô tả tiếng Việt dùng để định tuyến theo nghĩa)
EXPERTS = {
    "finance-bookkeeper-controller": ("Kế toán tổng hợp", "kế toán, sổ sách, hạch toán, bút toán, định khoản, đối chiếu, khóa sổ, báo cáo tài chính, chứng từ, công nợ",
                                      "Ghi sổ, hạch toán, đối chiếu công nợ và ngân hàng, khóa sổ cuối kỳ, lập báo cáo tài chính."),
    "finance-financial-analyst": ("Phân tích tài chính", "phân tích tài chính, mô hình tài chính, dòng tiền, dự báo doanh thu, kịch bản tài chính, phân tích độ nhạy, phân tích lợi nhuận",
                                  "Lập mô hình tài chính, dự báo, phân tích dòng tiền, kịch bản và độ nhạy để ra quyết định."),
    "finance-fpa-analyst": ("Kế hoạch & ngân sách (FP&A)", "ngân sách, kế hoạch tài chính, dự toán, chênh lệch ngân sách, forecast, fp&a",
                            "Lập ngân sách, kế hoạch tài chính, theo dõi chênh lệch thực tế so với kế hoạch."),
    "finance-investment-researcher": ("Nghiên cứu đầu tư", "đầu tư, cổ phiếu, định giá doanh nghiệp, chứng khoán, danh mục đầu tư, báo cáo phân tích",
                                      "Nghiên cứu doanh nghiệp và cổ phiếu, định giá, đánh giá rủi ro đầu tư."),
    "finance-tax-strategist": ("Tư vấn thuế", "thuế, thuế tndn, thuế tncn, thuế gtgt, vat, quyết toán thuế, hoá đơn thuế, tối ưu thuế",
                               "Tư vấn nghĩa vụ thuế, quyết toán, kế hoạch thuế hợp pháp cho doanh nghiệp và cá nhân."),
    "chief-financial-officer": ("Giám đốc tài chính (CFO)", "cfo, giám đốc tài chính, huy động vốn, cấu trúc vốn, quản trị tài chính, gọi vốn",
                                "Chiến lược tài chính doanh nghiệp, vốn, quản trị rủi ro tài chính ở cấp điều hành."),
    "specialized-pricing-analyst": ("Phân tích giá", "định giá sản phẩm, giá bán, chiến lược giá, chiết khấu, biên lợi nhuận, bảng giá",
                                    "Xây chiến lược giá, chiết khấu và biên lợi nhuận cho sản phẩm, dịch vụ."),
    "marketing-content-creator": ("Sáng tạo nội dung", "viết bài quảng cáo, content marketing, viết content, bài đăng, copywriting, caption, bài pr",
                                  "Viết nội dung marketing, bài đăng, kịch bản và lời quảng cáo."),
    "marketing-growth-hacker": ("Tăng trưởng (Growth)", "tăng trưởng, growth, thu hút khách hàng, tỉ lệ chuyển đổi, phễu, viral, giữ chân khách",
                                "Tìm kênh tăng trưởng, tối ưu phễu chuyển đổi và giữ chân khách hàng bằng thử nghiệm."),
    "marketing-seo-specialist": ("Chuyên gia SEO", "seo, từ khóa, xếp hạng google, backlink, tối ưu website, traffic tự nhiên",
                                 "Tối ưu website lên top Google: từ khoá, nội dung, kỹ thuật, liên kết."),
    "marketing-social-media-strategist": ("Chiến lược mạng xã hội", "mạng xã hội, facebook, fanpage, instagram, linkedin, social media, cộng đồng",
                                          "Chiến lược nội dung và tăng trưởng trên các mạng xã hội."),
    "marketing-tiktok-strategist": ("Chiến lược TikTok", "tiktok, video ngắn, reels, xu hướng tiktok, kênh tiktok",
                                    "Xây kênh TikTok, ý tưởng video ngắn và bắt xu hướng."),
    "sales-outbound-strategist": ("Bán hàng chủ động", "chiến lược bán hàng, tìm khách hàng, khách hàng tiềm năng, telesale, email chào hàng, kịch bản bán hàng, chốt sale",
                                  "Tìm và tiếp cận khách hàng tiềm năng, kịch bản chào hàng, theo đuổi cơ hội."),
    "sales-proposal-strategist": ("Đề xuất & hồ sơ thầu", "đề xuất, proposal, báo giá, hồ sơ thầu, chào thầu, rfp, thư chào hàng",
                                  "Viết đề xuất, báo giá và hồ sơ thầu thuyết phục."),
    "business-strategist": ("Chiến lược kinh doanh", "chiến lược kinh doanh, mô hình kinh doanh, swot, đối thủ cạnh tranh, kế hoạch kinh doanh, mở rộng thị trường",
                            "Phân tích thị trường, đối thủ và xây chiến lược, kế hoạch kinh doanh."),
    "product-manager": ("Quản lý sản phẩm", "quản lý sản phẩm, tính năng, lộ trình sản phẩm, roadmap, prd, yêu cầu sản phẩm, ưu tiên tính năng",
                        "Định hướng sản phẩm, viết yêu cầu, ưu tiên tính năng và lộ trình."),
    "project-manager-senior": ("Quản lý dự án", "quản lý dự án, kế hoạch dự án, tiến độ, phân công, deadline, wbs, rủi ro dự án",
                               "Lập kế hoạch, chia việc, theo dõi tiến độ và rủi ro dự án."),
    "project-management-meeting-notes-specialist": ("Biên bản họp", "biên bản họp, ghi chú cuộc họp, tóm tắt cuộc họp, meeting, việc cần làm sau họp",
                                                    "Viết biên bản, tóm tắt cuộc họp, quyết định và việc cần làm."),
    "support-executive-summary-generator": ("Tóm tắt cho lãnh đạo", "tóm tắt cho sếp, executive summary, báo cáo lãnh đạo, tóm tắt điều hành, trình sếp",
                                            "Tóm tắt ngắn gọn cho lãnh đạo: kết luận, số liệu chính, đề xuất."),
    "support-analytics-reporter": ("Báo cáo số liệu", "báo cáo số liệu, dashboard, kpi, phân tích dữ liệu, thống kê, chỉ số kinh doanh",
                                   "Phân tích dữ liệu, dựng báo cáo KPI và dashboard."),
    "research-synthesist": ("Tổng hợp nghiên cứu", "tổng hợp nghiên cứu, tổng hợp tài liệu, tổng hợp phỏng vấn, insight, phát hiện chính",
                            "Tổng hợp nhiều nguồn nghiên cứu thành phát hiện và insight rõ ràng."),
    "customer-service": ("Chăm sóc khách hàng", "chăm sóc khách hàng, khiếu nại, phản hồi khách hàng, cskh, trả lời khách, đổi trả",
                         "Trả lời, xử lý khiếu nại và chăm sóc khách hàng."),
    "hr-onboarding": ("Hội nhập nhân viên", "onboarding, nhân viên mới, hội nhập, đào tạo nhân viên mới, quy trình nhân sự",
                      "Quy trình đón và hội nhập nhân viên mới."),
    "recruitment-specialist": ("Tuyển dụng", "tuyển dụng, tuyển người, mô tả công việc, jd, phỏng vấn ứng viên, tin tuyển dụng",
                               "Viết JD, tìm và phỏng vấn ứng viên, quy trình tuyển dụng."),
    "legal-document-review": ("Rà soát văn bản pháp lý", "hợp đồng, rà soát hợp đồng, điều khoản, văn bản pháp lý, rủi ro hợp đồng",
                              "Rà soát hợp đồng, văn bản pháp lý, chỉ ra điều khoản rủi ro."),
    "support-legal-compliance-checker": ("Kiểm tra tuân thủ", "tuân thủ, compliance, quy định pháp luật, bảo vệ dữ liệu cá nhân, kiểm tra pháp lý",
                                         "Kiểm tra tuân thủ quy định, bảo vệ dữ liệu và rủi ro pháp lý."),
    "language-translator": ("Biên dịch", "dịch sang, biên dịch, translate, bản dịch, dịch tiếng anh, dịch tiếng trung, dịch tiếng nhật",
                            "Dịch thuật chính xác, giữ văn phong và ngữ cảnh văn hoá."),
    "design-ui-designer": ("Thiết kế giao diện (UI)", "thiết kế giao diện, ui, bố cục, màu sắc, font chữ, design system, mockup",
                           "Thiết kế giao diện đẹp, nhất quán: bố cục, màu, chữ, thành phần."),
    "design-ux-researcher": ("Nghiên cứu trải nghiệm (UX)", "ux, trải nghiệm người dùng, khảo sát người dùng, phỏng vấn người dùng, persona, hành trình khách hàng",
                             "Nghiên cứu người dùng, khảo sát, persona và hành trình trải nghiệm."),
    "engineering-software-architect": ("Kiến trúc phần mềm", "kiến trúc phần mềm, thiết kế hệ thống, system design, kiến trúc hệ thống, mở rộng hệ thống",
                                       "Thiết kế kiến trúc phần mềm, đánh đổi kỹ thuật, khả năng mở rộng."),
    "engineering-backend-architect": ("Kiến trúc Backend", "backend, api, cơ sở dữ liệu, database, server, microservice, schema",
                                      "Thiết kế API, cơ sở dữ liệu và hệ thống phía máy chủ."),
    "engineering-frontend-developer": ("Lập trình Frontend", "frontend, react, vue, html, css, javascript, giao diện web",
                                       "Xây giao diện web nhanh, dễ dùng, đúng chuẩn truy cập."),
    "engineering-code-reviewer": ("Review code", "review code, xem giúp code, kiểm tra code, code review, refactor, lỗi trong code",
                                  "Đọc và nhận xét code: lỗi, bảo mật, dễ bảo trì."),
    "engineering-technical-writer": ("Viết tài liệu kỹ thuật", "tài liệu kỹ thuật, viết tài liệu, hướng dẫn sử dụng, readme, tài liệu api",
                                     "Viết tài liệu kỹ thuật, hướng dẫn sử dụng rõ ràng."),
    "engineering-prompt-engineer": ("Kỹ sư Prompt", "prompt, viết prompt, câu lệnh cho ai, tối ưu prompt, system prompt",
                                    "Viết và tối ưu prompt cho các mô hình AI."),
}

KEEP = [  # (từ khoá tiêu đề mục, nhãn tiếng Việt, hạn mức ký tự)
    (("identity", "role definition"), "Vai trò", 600),
    (("core mission", "core capabilit"), "Nhiệm vụ", 800),
    (("critical rule",), "Nguyên tắc bắt buộc", 700),
    (("workflow", "process"), "Quy trình làm việc", 650),
    (("communication style",), "Cách trình bày", 350),
    (("success metric",), "Thước đo chất lượng", 350),
    (("decision framework",), "Khi nào dùng", 300),
]


def _frontmatter(raw):
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", raw, flags=re.S)
    meta = {}
    if not m:
        return meta, raw
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip().lower()] = v.strip().strip('"').strip("'")
    return meta, m.group(2)


def _clip(text, limit):
    text = text.strip()
    if len(text) <= limit:
        return text
    cut = text[:limit]
    return cut[: max(cut.rfind("\n"), cut.rfind(". ") + 1, limit // 2)].rstrip() + " …"


def convert(raw):
    meta, body = _frontmatter(raw)
    body = re.sub(r"```.*?```", "", body, flags=re.S)  # mẫu code/biểu mẫu: tốn ngữ cảnh, không cần cho cách làm việc
    body = re.sub(r"(?m)^\s*\|.*\|\s*$", "", body)  # bảng
    # bỏ tên riêng của persona ("You are **Morgan**, a seasoned…"): ZEROXAI giữ danh xưng của mình
    body = re.sub(r"You are \*\*[^*]+\*\*,\s*", "You act as ", body)
    sections, cur = {}, None
    for line in body.splitlines():
        h = re.match(r"^##\s+(.*)$", line)
        if h:
            title = re.sub(r"[^\w\s&/-]", "", h.group(1)).strip().lower()
            cur = next((lab for keys, lab, _ in KEEP if any(k in title for k in keys)), None)
            if cur and cur in sections:
                cur = None  # chỉ lấy mục đầu tiên cùng loại
            elif cur:
                sections[cur] = []
            continue
        if cur and not line.startswith("# "):
            sections[cur].append(line)
    parts = []
    for _, lab, limit in KEEP:
        if sections.get(lab):
            txt = re.sub(r"\n{3,}", "\n\n", "\n".join(sections[lab])).strip()
            if txt:
                parts.append(f"### {lab}\n{_clip(txt, limit)}")
    return meta, "\n\n".join(parts)


def main(src_dir):
    src = Path(src_dir)
    OUT.mkdir(exist_ok=True)
    n = 0
    for slug, (name_vi, triggers, desc_vi) in EXPERTS.items():
        f = src / f"{slug}.md"
        if not f.is_file():
            print("missing", f)
            continue
        meta, persona = convert(f.read_text(encoding="utf-8"))
        short = slug.split("-", 1)[1] if slug.split("-", 1)[0] in ("finance", "marketing", "sales", "support", "design", "engineering", "specialized") else slug
        out = (
            "---\n"
            f"slug: {short}\n"
            f"name: {meta.get('name', short)}\n"
            f"name_vi: {name_vi}\n"
            f"emoji: {meta.get('emoji', '🧑‍💼')}\n"
            f"description_vi: {desc_vi}\n"
            f"triggers: {triggers}\n"
            f"source: agency-agents/{slug}.md (MIT, AgentLand Contributors)\n"
            "---\n\n"
            f"{persona}\n"
        )
        (OUT / f"{short}.md").write_text(out, encoding="utf-8")
        n += 1
    lic = src / "LICENSE"
    if lic.is_file():
        (OUT / "LICENSE-agency-agents.txt").write_text(lic.read_text(encoding="utf-8"), encoding="utf-8")
    print(f"imported {n} experts into {OUT}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
