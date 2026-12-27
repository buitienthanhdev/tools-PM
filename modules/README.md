# Thêm công cụ mới

Mỗi công cụ là một thư mục `modules/<tên>/` có file `module.json`. Hạng mục lấy từ `modules/categories.json`
(office, image, video, audio, finance, legal, design, research, hr, geo, platform, other; thêm hạng mục mới ở đó).

```json
{
  "id": "pdf_tools",
  "name": "PDF Tools",
  "category": "office",
  "route": "/pdf-tools",
  "icon": "📄",
  "description": "Gộp, tách, nén PDF",
  "autoload": true,
  "backend": {"module": "api"},
  "frontend": {"path": "/modules/pdf_tools/pdfToolsModule.js", "export": "pdfToolsModule"}
}
```

- **Backend:** `modules/<tên>/api.py` có `init_app(app)` hoặc `bp` (Blueprint); server tự nạp khi khởi động. Đặt `"enabled": false` để tắt.
- **Frontend:** đặt file JS ở `static/modules/<tên>/`; module export object `{id, name, route, render(el), unmount(el)}` như các module hiện có.
- Công cụ có sẵn (`"builtin": true`) chỉ dùng manifest để xếp hạng mục; việc nối dây vẫn ở `app.py` / `static/js/main.js`.
- Danh sách hạng mục + công cụ: `GET /api/modules`. Trang `/apps` nhóm theo hạng mục này.
- Khởi động lại server sau khi thêm. Quyền theo công cụ (`auth.MODULES`) chưa đọc từ manifest.

## Công cụ AI (tool) của agent

Hạng mục của từng tool nằm ở `modules/tool_categories.json` (`"tên.tool": "hạng mục"`). Tool không có dòng ở đó sẽ lấy hạng mục của module sở hữu nó, nếu không có thì vào "Khác". Hạng mục xuất hiện trong `GET /api/modules` (`tools`), `/api/workspace/capabilities` và `/api/ai/tools`.
