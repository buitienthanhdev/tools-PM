/* ============================================================
   SONXIT / PM Tools Hub — AI & Bot Access (MCP / OpenAPI / Tools)
   Route: "/ai-hub"
   100% Free · No Login · No Registration · Unlimited Bot & AI Access
   ============================================================ */

import { eventBus } from '../../stores/eventBus.js';
import { svgIcon } from '../../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function copyText(text, label = 'Đã sao chép vào bộ nhớ tạm') {
  navigator.clipboard?.writeText(text).then(() => {
    eventBus.emit('toast:show', { message: label, type: 'success' });
  }).catch(() => {});
}

export const aiHubModule = {
  id: 'ai_hub',
  name: 'AI & Bot Access (MCP / API)',
  route: '/ai-hub',
  icon: '🤖',
  category: 'AI Protocol',
  description: 'Cổng cho AI Agent & Bot mượn toàn bộ công cụ miễn phí 100% qua MCP, OpenAPI 3.1, llms.txt và REST API — không cần đăng nhập, không giới hạn.',
  status: 'active',

  _tools: [],
  _selectedTool: 'legal_ask',
  _testArgs: '{\n  "question": "Thời gian thử việc tối đa đối với công việc cần trình độ đại học là bao lâu?"\n}',
  _testResult: null,
  _testing: false,
  _mcp: { servers: [], admin: false },
  _reach: null,

  async _loadMcp(containerEl) {
    try {
      const r = await fetch('/api/ai/mcp/servers');
      if (r.ok) {
        this._mcp = await r.json();
        this._draw(containerEl);
      }
    } catch { /* ignore */ }
  },

  async _mcpCall(containerEl, url, opts = {}) {
    try {
      const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) throw new Error(d.error || `Lỗi ${r.status}`);
      if (d.servers) this._mcp.servers = d.servers;
      const bad = Object.entries(d.refresh || {}).filter(([, v]) => typeof v === 'string');
      eventBus.emit('toast:show', bad.length ? { message: `${bad[0][0]}: ${bad[0][1]}`, type: 'error' } : { message: 'Đã cập nhật MCP', type: 'success' });
      this._draw(containerEl);
    } catch (e) {
      eventBus.emit('toast:show', { message: e.message, type: 'error' });
    }
  },

  _mcpSection() {
    const { servers, admin } = this._mcp;
    const tierBadge = (t) => t === 'public'
      ? '<span class="mac-nav-badge" style="background:rgba(16,185,129,.14);color:var(--status-success)">Mọi người dùng</span>'
      : '<span class="mac-nav-badge" style="background:rgba(225,29,72,.12);color:#e11d48">Chỉ admin</span>';
    return `
      <section class="sx-card" style="margin-top:18px;display:flex;flex-direction:column;gap:12px;" aria-label="MCP bên ngoài ZEROXAI đang dùng">
        <div class="sx-section-head" style="margin-bottom:0;">
          <h2>5. MCP bên ngoài mà ZEROXAI dùng (${servers.reduce((n, s) => n + s.tools.length, 0)} công cụ)</h2>
          ${admin ? `<button type="button" class="btn btn-secondary btn-sm" id="btnReachDoctor">🩺 Kiểm tra kênh đọc Internet</button> <button type="button" class="btn btn-secondary btn-sm" id="btnMcpRefresh">↻ Làm mới danh sách tool</button>` : ''}
        </div>
        <p style="font-size:13px;color:var(--text-secondary);margin:0;">Trợ lý ZEROXAI tự gọi các công cụ này khi cần. Server <b>Mọi người dùng</b> chỉ gồm công cụ chỉ-đọc, vô hại. Công cụ chạy lệnh, ghi dữ liệu hay dùng tài khoản riêng phải để <b>Chỉ admin</b>. Mọi lần gọi đều được ghi nhật ký.</p>
        ${servers.map((s) => `
          <div class="sx-list-row" style="cursor:default;align-items:flex-start;padding:10px 12px;${s.enabled ? '' : 'opacity:.55'}">
            <div style="min-width:0;flex:1;">
              <div style="font-weight:600;font-size:13.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">${esc(s.name)} ${tierBadge(s.tier)} ${s.enabled ? '' : '<span class="mac-nav-badge">Đang tắt</span>'}</div>
              <div style="font-size:12px;color:var(--text-secondary);margin:2px 0 6px;"><code>${esc(s.url)}</code>${s.error ? ` · <span style="color:#e11d48">lỗi: ${esc(s.error)}</span>` : ''}</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">${s.tools.map((t) => `<span class="mac-nav-badge" title="${esc(t.description)}">${esc(t.name)}</span>`).join('') || '<span style="font-size:12px;color:var(--text-muted)">chưa tải danh sách tool</span>'}</div>
            </div>
            ${admin ? `<div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="btn btn-secondary btn-sm" data-mcp-toggle="${esc(s.id)}">${s.enabled ? 'Tắt' : 'Bật'}</button>
              <button type="button" class="btn btn-secondary btn-sm" data-mcp-del="${esc(s.id)}">Gỡ</button>
            </div>` : ''}
          </div>`).join('') || '<div style="font-size:13px;color:var(--text-muted)">Chưa có MCP server nào.</div>'}
        ${admin ? `
          <form id="mcpAddForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;align-items:end;border-top:1px solid var(--border-subtle);padding-top:12px;">
            <label style="font-size:12px;">Mã<input class="form-input" name="id" placeholder="github" required></label>
            <label style="font-size:12px;">Tên hiển thị<input class="form-input" name="name" placeholder="GitHub"></label>
            <label style="font-size:12px;grid-column:span 2;">URL (https, Streamable HTTP)<input class="form-input" name="url" placeholder="https://.../mcp" required></label>
            <label style="font-size:12px;">Quyền<select class="form-input" name="tier"><option value="admin">Chỉ admin</option><option value="public">Mọi người dùng (chỉ-đọc)</option></select></label>
            <label style="font-size:12px;">Authorization (tùy chọn)<input class="form-input" name="auth" placeholder="Bearer …" autocomplete="off"></label>
            <button type="submit" class="btn btn-primary">+ Thêm MCP server</button>
          </form>` : ''}
      </section>`;
  },

  async render(containerEl) {
    this.unmount(containerEl);
    this._draw(containerEl);
    this._loadMcp(containerEl);
    try {
      const r = await fetch('/api/ai/tools');
      if (r.ok) {
        const d = await r.json();
        this._tools = d.tools || [];
        if (this._tools.length && !this._tools.some((t) => t.mcp_name === this._selectedTool)) {
          this._selectedTool = this._tools[0].mcp_name;
        }
        this._draw(containerEl);
      }
    } catch { /* ignore */ }
  },

  _defaultSampleFor(tool) {
    if (!tool) return '{}';
    const props = tool.inputSchema?.properties || {};
    const sample = {};
    if (tool.mcp_name === 'legal_ask') {
      sample.question = 'Thời gian thử việc tối đa đối với công việc cần trình độ đại học là bao lâu?';
    } else if (tool.mcp_name === 'web_search') {
      sample.query = 'tin tức công nghệ AI Việt Nam';
      sample.max_results = 4;
    } else if (tool.mcp_name === 'python_run_analysis') {
      sample.code = 'nums = [120, 340, 560, 890]\nprint({"sum": sum(nums), "avg": sum(nums)/len(nums)})';
    } else if (tool.mcp_name === 'doc_create_excel') {
      sample.title = 'Bao_cao_AI';
      sample.headers = ['Hạng mục', 'Trạng thái', 'Chi phí'];
      sample.rows = [['MCP Server', 'Hoạt động', '0đ'], ['OpenAPI 3.1', 'Mở 100%', '0đ']];
    } else if (tool.mcp_name === 'doc_create_word') {
      sample.title = 'Tài liệu từ AI Agent';
      sample.content = '# Báo cáo nhanh\n\nTài liệu được sinh tự động qua cổng mở PM Tools Hub.';
    } else {
      for (const [k, spec] of Object.entries(props)) {
        if (['file_id', 'file_base64', 'filename'].includes(k)) continue;
        sample[k] = spec.default !== undefined ? spec.default : (spec.type === 'integer' ? 1 : '');
      }
    }
    return JSON.stringify(sample, null, 2);
  },

  _draw(containerEl) {
    const base = window.location.origin;
    const mcpJson = JSON.stringify(
      {
        mcpServers: {
          'pm-tools-hub': {
            url: `${base}/mcp`,
          },
        },
      },
      null,
      2
    );

    const curlExample = `curl -X POST ${base}/api/ai/invoke \\
  -H "Content-Type: application/json" \\
  -d '{"tool": "${this._selectedTool}", "arguments": ${this._testArgs.replace(/\s+/g, ' ')}}'`;

    const pyExample = `import requests

res = requests.post(
    "${base}/api/ai/invoke",
    headers={"X-Agent-Id": "my-ai-agent"},  # tùy chọn: tách riêng không gian tệp của bot
    json={
        "tool": "legal_ask",
        "arguments": {"question": "Mức phạt chậm nộp bảo hiểm xã hội hiện nay thế nào?"}
    },
    timeout=120,
)
print(res.json())`;

    const openaiSdkExample = `from openai import OpenAI

# Không cần đăng ký hay API Key thật — dùng model "zeroxai-agent" để AI tự gọi 25 công cụ GPU/RAG!
client = OpenAI(base_url="${base}/v1", api_key="free")
resp = client.chat.completions.create(
    model="zeroxai-agent",
    messages=[{"role": "user", "content": "Tra cứu luật lao động về làm thêm giờ và tóm tắt ngắn gọn"}],
)
print(resp.choices[0].message.content)`;

    const activeTool = this._tools.find((t) => t.mcp_name === this._selectedTool);

    containerEl.innerHTML = `
      <div class="sx-page-header">
        <div>
          <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:6px;">
            <span class="mac-nav-badge" style="background:rgba(16,185,129,0.14);color:var(--status-success);font-weight:700;">100% FREE · NO LOGIN · UNLIMITED</span>
            <span class="mac-nav-badge">CORS *</span>
            <span class="mac-nav-badge">MCP + OpenAPI 3.1 + llms.txt</span>
          </div>
          <h1>Trạm cho AI &amp; Bot mượn công cụ</h1>
          <p>PM Tools không chỉ dành cho người dùng web — mọi AI Agent (Claude, ChatGPT, Gemini, Cursor, Antigravity, LangChain, OpenClaw, custom bot…) đều có thể tự do ra vào mượn toàn bộ công cụ GPU hoàn toàn miễn phí, không cần tài khoản hay API key.</p>
        </div>
      </div>

      <section class="sx-overview-grid" style="margin-bottom:18px;" aria-label="Chuẩn kết nối cho AI & Bot">
        <div class="sx-card" style="display:flex;flex-direction:column;gap:10px;">
          <div class="sx-section-head" style="margin-bottom:0;">
            <h2>1. Kết nối chuẩn MCP Server (1 chạm)</h2>
            <button type="button" class="btn btn-primary btn-sm" id="btnCopyMcpConfig">${svgIcon('copy', 13, 2)} Sao chép JSON</button>
          </div>
          <p style="font-size:13px;color:var(--text-secondary);margin:0;">Dán vào cấu hình MCP của <b>Claude Desktop / Claude Code</b>, <b>Cursor</b>, <b>Antigravity</b>, <b>Windsurf</b> hoặc <b>Cline</b> để AI nhận diện ngay ${this._tools.length || 18}+ công cụ:</p>
          <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12.5px;overflow-x:auto;"><code>${esc(mcpJson)}</code></pre>
          <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:12px;">
            <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${esc(base + '/mcp')}">Streamable HTTP: <code>/mcp</code></button>
            <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${esc(base + '/mcp/sse')}">Legacy SSE: <code>/mcp/sse</code></button>
          </div>
        </div>

        <div class="sx-card" style="display:flex;flex-direction:column;gap:10px;">
          <div class="sx-section-head" style="margin-bottom:0;">
            <h2>2. Tài liệu máy đọc (Auto-Discovery)</h2>
          </div>
          <p style="font-size:13px;color:var(--text-secondary);margin:0;">Đưa một trong các đường dẫn dưới đây cho bất kỳ LLM, GPT Actions, Dify, n8n hoặc Web Crawler Bot nào để AI tự đọc schema và gọi thẳng:</p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${[
              { label: 'OpenAI SDK Compatible (/v1)', path: '/v1/models', desc: `Base URL: ${base}/v1 · api_key="free" · model="zeroxai-agent"` },
              { label: 'Google A2A Agent Card', path: '/.well-known/agent.json', desc: 'Chuẩn Agent-to-Agent khám phá tự động kỹ năng & streaming' },
              { label: 'Autonomous ReAct Smart Agent', path: '/api/ai/agent', desc: 'POST {"goal": "..."} — AI tự lập kế hoạch đa vòng, nối công cụ & tổng hợp' },
              { label: 'Multi-Tool Linked Pipeline', path: '/api/ai/pipeline', desc: 'POST {"steps": [...]} — Nối chuỗi công cụ ($last_output, $last_artifact)' },
              { label: 'Cross-Tool Context Bus & Skills', path: '/api/ai/context', desc: 'GET ngữ cảnh liên kết giữa các công cụ, Memory & 6 bộ Skill phối hợp' },
              { label: 'Hướng dẫn chuẩn cho LLM', path: '/llms.txt', desc: 'Tóm tắt ngắn gọn giao thức & danh mục công cụ' },
              { label: 'Đặc tả OpenAPI 3.1 (GPT Actions)', path: '/openapi.json', desc: 'Import trực tiếp vào Custom GPTs / LangChain / Coze' },
            ].map((item) => `
              <div class="sx-list-row" style="cursor:default;padding:8px 10px;">
                <div style="min-width:0;">
                  <div style="font-weight:600;font-size:13px;">${esc(item.label)} · <code>${esc(item.path)}</code></div>
                  <div style="font-size:12px;color:var(--text-secondary);">${esc(item.desc)}</div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${esc(base + item.path)}">${svgIcon('copy', 12, 2)} Copy</button>
                  <a class="btn btn-secondary btn-sm" href="${esc(item.path)}" target="_blank" rel="noopener">Mở ↗</a>
                </div>
              </div>`).join('')}
          </div>
        </div>
      </section>

      <section class="sx-card" style="margin-bottom:18px;display:flex;flex-direction:column;gap:12px;" aria-label="Thử gọi công cụ AI trực tiếp">
        <div class="sx-section-head" style="margin-bottom:0;">
          <h2>3. Trạm thử nghiệm &amp; Gọi nhanh REST API (<code>POST /api/ai/invoke</code>)</h2>
          <button type="button" class="btn btn-secondary btn-sm" id="btnCopyCurl">${svgIcon('copy', 13, 2)} Copy lệnh cURL</button>
        </div>
        <p style="font-size:13px;color:var(--text-secondary);margin:0;">
          Mọi công cụ xử lý tệp (Whisper, Image Upscale/Tách nền, Chấm CV, Kế toán, Đọc PDF…) đều hỗ trợ truyền thẳng <code>file_url</code> hoặc <code>file_base64</code> ngay trong JSON, hoặc tải tệp qua <code>POST /api/ai/upload</code>. Header tùy chọn <code>X-Agent-Id: ten-bot</code> giúp mỗi bot có thư mục lưu trữ riêng mà không cần đăng ký.
        </p>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <label style="font-size:12.5px;font-weight:600;">Chọn công cụ (${this._tools.length} công cụ mở):</label>
            <select id="aiHubToolSelect" class="form-input" style="width:100%;">
              ${this._tools.map((t) => `<option value="${esc(t.mcp_name)}" ${t.mcp_name === this._selectedTool ? 'selected' : ''}>${esc(t.mcp_name)} — ${esc(t.module)}</option>`).join('')}
            </select>
            ${activeTool ? `<div style="font-size:12.5px;color:var(--text-secondary);padding:8px 10px;border-radius:8px;background:var(--bg-subtle,rgba(0,0,0,0.03));">
              <b>Mô tả:</b> ${esc(activeTool.description)}<br/>
              <b>Endpoint riêng:</b> <code>POST /api/ai/tools/${esc(activeTool.mcp_name)}</code>
            </div>` : ''}
            <label style="font-size:12.5px;font-weight:600;">Arguments (JSON):</label>
            <textarea id="aiHubArgsInput" class="form-input" rows="6" style="font-family:monospace;font-size:12.5px;">${esc(this._testArgs)}</textarea>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-primary" id="btnInvokeNow" ${this._testing ? 'disabled' : ''}>
                ${this._testing ? 'Đang gọi công cụ…' : '⚡ Gọi thử ngay (/api/ai/invoke)'}
              </button>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <label style="font-size:12.5px;font-weight:600;">Ví dụ cURL / Kết quả JSON thực tế:</label>
            <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12px;overflow:auto;max-height:140px;"><code>${esc(curlExample)}</code></pre>
            ${this._testResult ? `
              <label style="font-size:12.5px;font-weight:600;color:${this._testResult.ok ? 'var(--status-success)' : 'var(--rose,#e11d48)'};">
                Phản hồi từ máy chủ (${this._testResult.elapsed_ms ?? '?'} ms):
              </label>
              <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12px;overflow:auto;max-height:220px;"><code>${esc(JSON.stringify(this._testResult, null, 2))}</code></pre>
            ` : `
              <label style="font-size:12.5px;font-weight:600;">Dùng chuẩn OpenAI SDK (<code>base_url="${esc(base)}/v1"</code>) hoặc REST:</label>
              <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12px;overflow:auto;max-height:220px;"><code>${esc(openaiSdkExample)}\n\n# --- Hoặc gọi trực tiếp REST API ---\n${esc(pyExample)}</code></pre>
            `}
          </div>
        </div>
      </section>

      <section class="sx-card" aria-label="Danh mục toàn bộ công cụ cho AI mượn">
        <div class="sx-section-head">
          <h2>4. Danh mục toàn bộ công cụ mở (${this._tools.length})</h2>
        </div>
        <div style="overflow-x:auto;">
          <table class="sx-files-table">
            <thead>
              <tr>
                <th>Tên MCP / Tool</th>
                <th>Module</th>
                <th>Chức năng</th>
                <th>Tham số chính</th>
              </tr>
            </thead>
            <tbody>
              ${this._tools.map((t) => `
                <tr>
                  <td><code><b>${esc(t.mcp_name)}</b></code></td>
                  <td><span class="mac-nav-badge">${esc(t.module || 'core')}</span></td>
                  <td style="font-size:13px;">${esc(t.description)}</td>
                  <td style="font-size:12px;font-family:monospace;">${esc(Object.keys(t.inputSchema?.properties || {}).join(', '))}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>
      ${this._mcpSection()}
      ${this._reach ? `<section class="sx-card" style="padding:16px;margin-top:12px;">
        <h3 style="margin:0 0 8px;font-size:15px;">🩺 Kênh đọc Internet (chỉ-đọc, không đăng nhập)</h3>
        <table style="width:100%;font-size:13px;border-collapse:collapse;">${this._reach.map((c) => `<tr style="border-top:1px solid var(--border-subtle);">
          <td style="padding:6px 4px;">${c.ok ? '✅' : (c.code === 'NEED_LOGIN' ? '🔒' : '⚠️')} <b>${esc(c.channel)}</b></td>
          <td style="padding:6px 4px;">${esc(c.code || 'OK')}</td><td style="padding:6px 4px;color:var(--text-secondary);">${esc(c.detail || '')}</td>
          <td style="padding:6px 4px;text-align:right;">${c.ms ? `${c.ms} ms` : ''}</td></tr>`).join('')}</table>
      </section>` : ''}
    `;

    containerEl.querySelector('#btnReachDoctor')?.addEventListener('click', async (ev) => {
      ev.currentTarget.disabled = true;
      try {
        const r = await fetch('/api/ai/reach/doctor');
        const d = await r.json().catch(() => ({}));
        if (!r.ok || d.ok === false) throw new Error(d.error || `Lỗi ${r.status}`);
        this._reach = d.channels || [];
      } catch (e) {
        eventBus.emit('toast:show', { message: e.message, type: 'error' });
      }
      this._draw(containerEl);
    });
    containerEl.querySelector('#btnMcpRefresh')?.addEventListener('click', () => this._mcpCall(containerEl, '/api/ai/mcp/refresh', { method: 'POST' }));
    containerEl.querySelectorAll('[data-mcp-del]').forEach((b) => b.addEventListener('click', () => {
      if (confirm(`Gỡ MCP server "${b.dataset.mcpDel}"?`)) this._mcpCall(containerEl, `/api/ai/mcp/servers/${encodeURIComponent(b.dataset.mcpDel)}`, { method: 'DELETE' });
    }));
    containerEl.querySelectorAll('[data-mcp-toggle]').forEach((b) => b.addEventListener('click', () => {
      const s = this._mcp.servers.find((x) => x.id === b.dataset.mcpToggle);
      if (s) this._mcpCall(containerEl, '/api/ai/mcp/servers', { method: 'POST', body: JSON.stringify({ id: s.id, name: s.name, url: s.url, tier: s.tier, enabled: !s.enabled }) });
    }));
    containerEl.querySelector('#mcpAddForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const body = { id: f.get('id'), name: f.get('name') || f.get('id'), url: f.get('url'), tier: f.get('tier'), enabled: true };
      if (f.get('auth')) body.headers = { Authorization: f.get('auth') };
      this._mcpCall(containerEl, '/api/ai/mcp/servers', { method: 'POST', body: JSON.stringify(body) });
    });

    containerEl.querySelector('#btnCopyMcpConfig')?.addEventListener('click', () => copyText(mcpJson, 'Đã sao chép cấu hình MCP Server'));
    containerEl.querySelector('#btnCopyCurl')?.addEventListener('click', () => copyText(curlExample, 'Đã sao chép lệnh cURL'));
    containerEl.querySelectorAll('[data-copy-url]').forEach((b) => {
      b.addEventListener('click', () => copyText(b.dataset.copyUrl, `Đã sao chép: ${b.dataset.copyUrl}`));
    });

    const sel = containerEl.querySelector('#aiHubToolSelect');
    sel?.addEventListener('change', () => {
      this._selectedTool = sel.value;
      const found = this._tools.find((t) => t.mcp_name === this._selectedTool);
      this._testArgs = this._defaultSampleFor(found);
      this._testResult = null;
      this._draw(containerEl);
    });

    const argsEl = containerEl.querySelector('#aiHubArgsInput');
    argsEl?.addEventListener('input', () => {
      this._testArgs = argsEl.value;
    });

    containerEl.querySelector('#btnInvokeNow')?.addEventListener('click', async () => {
      let parsed = {};
      try {
        parsed = JSON.parse(this._testArgs || '{}');
      } catch (e) {
        eventBus.emit('toast:show', { message: 'JSON tham số không hợp lệ: ' + e.message, type: 'error' });
        return;
      }
      this._testing = true;
      this._draw(containerEl);
      try {
        const r = await fetch('/api/ai/invoke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tool: this._selectedTool, arguments: parsed }),
        });
        this._testResult = await r.json();
      } catch (e) {
        this._testResult = { ok: false, error: e.message };
      } finally {
        this._testing = false;
        this._draw(containerEl);
      }
    });
  },

  unmount(containerEl) {
    if (containerEl) containerEl.innerHTML = '';
  },
};
