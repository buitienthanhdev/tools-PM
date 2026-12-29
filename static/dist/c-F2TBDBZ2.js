import{a as p}from"./c-2WLMTMHD.js";import{a as g}from"./c-QNE7PSOT.js";var s=t=>String(t!=null?t:"").replace(/[&<>"']/g,i=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[i]);function u(t,i="\u0110\xE3 sao ch\xE9p v\xE0o b\u1ED9 nh\u1EDB t\u1EA1m"){var o;(o=navigator.clipboard)==null||o.writeText(t).then(()=>{p.emit("toast:show",{message:i,type:"success"})}).catch(()=>{})}var T={id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:"\u{1F916}",category:"AI Protocol",description:"C\u1ED5ng cho AI Agent & Bot d\xF9ng to\xE0n b\u1ED9 c\xF4ng c\u1EE5 qua MCP, OpenAPI 3.1, llms.txt v\xE0 REST API \u2014 c\u1EA7n \u0111\u0103ng nh\u1EADp admin.",status:"active",_tools:[],_selectedTool:"legal_ask",_testArgs:`{
  "question": "Th\u1EDDi gian th\u1EED vi\u1EC7c t\u1ED1i \u0111a \u0111\u1ED1i v\u1EDBi c\xF4ng vi\u1EC7c c\u1EA7n tr\xECnh \u0111\u1ED9 \u0111\u1EA1i h\u1ECDc l\xE0 bao l\xE2u?"
}`,_testResult:null,_testing:!1,_mcp:{servers:[],admin:!1},_reach:null,async _loadMcp(t){try{let i=await fetch("/api/ai/mcp/servers");i.ok&&(this._mcp=await i.json(),this._draw(t))}catch{}},async _mcpCall(t,i,o={}){try{let a=await fetch(i,{headers:{"Content-Type":"application/json"},...o}),c=await a.json().catch(()=>({}));if(!a.ok||c.ok===!1)throw new Error(c.error||`L\u1ED7i ${a.status}`);c.servers&&(this._mcp.servers=c.servers);let l=Object.entries(c.refresh||{}).filter(([,d])=>typeof d=="string");p.emit("toast:show",l.length?{message:`${l[0][0]}: ${l[0][1]}`,type:"error"}:{message:"\u0110\xE3 c\u1EADp nh\u1EADt MCP",type:"success"}),this._draw(t)}catch(a){p.emit("toast:show",{message:a.message,type:"error"})}},_mcpSection(){let{servers:t,admin:i}=this._mcp,o=a=>a==="public"?'<span class="mac-nav-badge" style="background:rgba(16,185,129,.14);color:var(--status-success)">M\u1ECDi ng\u01B0\u1EDDi d\xF9ng</span>':'<span class="mac-nav-badge" style="background:rgba(225,29,72,.12);color:#e11d48">Ch\u1EC9 admin</span>';return`
      <section class="sx-card" style="margin-top:18px;display:flex;flex-direction:column;gap:12px;" aria-label="MCP b\xEAn ngo\xE0i ZEROXAI \u0111ang d\xF9ng">
        <div class="sx-section-head" style="margin-bottom:0;">
          <h2>5. MCP b\xEAn ngo\xE0i m\xE0 ZEROXAI d\xF9ng (${t.reduce((a,c)=>a+c.tools.length,0)} c\xF4ng c\u1EE5)</h2>
          ${i?'<button type="button" class="btn btn-secondary btn-sm" id="btnReachDoctor">\u{1FA7A} Ki\u1EC3m tra k\xEAnh \u0111\u1ECDc Internet</button> <button type="button" class="btn btn-secondary btn-sm" id="btnMcpRefresh">\u21BB L\xE0m m\u1EDBi danh s\xE1ch tool</button>':""}
        </div>
        <p style="font-size:13px;color:var(--text-secondary);margin:0;">Tr\u1EE3 l\xFD ZEROXAI t\u1EF1 g\u1ECDi c\xE1c c\xF4ng c\u1EE5 n\xE0y khi c\u1EA7n. Server <b>M\u1ECDi ng\u01B0\u1EDDi d\xF9ng</b> ch\u1EC9 g\u1ED3m c\xF4ng c\u1EE5 ch\u1EC9-\u0111\u1ECDc, v\xF4 h\u1EA1i. C\xF4ng c\u1EE5 ch\u1EA1y l\u1EC7nh, ghi d\u1EEF li\u1EC7u hay d\xF9ng t\xE0i kho\u1EA3n ri\xEAng ph\u1EA3i \u0111\u1EC3 <b>Ch\u1EC9 admin</b>. M\u1ECDi l\u1EA7n g\u1ECDi \u0111\u1EC1u \u0111\u01B0\u1EE3c ghi nh\u1EADt k\xFD.</p>
        ${t.map(a=>`
          <div class="sx-list-row" style="cursor:default;align-items:flex-start;padding:10px 12px;${a.enabled?"":"opacity:.55"}">
            <div style="min-width:0;flex:1;">
              <div style="font-weight:600;font-size:13.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">${s(a.name)} ${o(a.tier)} ${a.enabled?"":'<span class="mac-nav-badge">\u0110ang t\u1EAFt</span>'}</div>
              <div style="font-size:12px;color:var(--text-secondary);margin:2px 0 6px;"><code>${s(a.url)}</code>${a.error?` \xB7 <span style="color:#e11d48">l\u1ED7i: ${s(a.error)}</span>`:""}</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">${a.tools.map(c=>`<span class="mac-nav-badge" title="${s(c.description)}">${s(c.name)}</span>`).join("")||'<span style="font-size:12px;color:var(--text-muted)">ch\u01B0a t\u1EA3i danh s\xE1ch tool</span>'}</div>
            </div>
            ${i?`<div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="btn btn-secondary btn-sm" data-mcp-toggle="${s(a.id)}">${a.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="btn btn-secondary btn-sm" data-mcp-del="${s(a.id)}">G\u1EE1</button>
            </div>`:""}
          </div>`).join("")||'<div style="font-size:13px;color:var(--text-muted)">Ch\u01B0a c\xF3 MCP server n\xE0o.</div>'}
        ${i?`
          <form id="mcpAddForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;align-items:end;border-top:1px solid var(--border-subtle);padding-top:12px;">
            <label style="font-size:12px;">M\xE3<input class="form-input" name="id" placeholder="github" required></label>
            <label style="font-size:12px;">T\xEAn hi\u1EC3n th\u1ECB<input class="form-input" name="name" placeholder="GitHub"></label>
            <label style="font-size:12px;grid-column:span 2;">URL (https, Streamable HTTP)<input class="form-input" name="url" placeholder="https://.../mcp" required></label>
            <label style="font-size:12px;">Quy\u1EC1n<select class="form-input" name="tier"><option value="admin">Ch\u1EC9 admin</option><option value="public">M\u1ECDi ng\u01B0\u1EDDi d\xF9ng (ch\u1EC9-\u0111\u1ECDc)</option></select></label>
            <label style="font-size:12px;">Authorization (t\xF9y ch\u1ECDn)<input class="form-input" name="auth" placeholder="Bearer \u2026" autocomplete="off"></label>
            <button type="submit" class="btn btn-primary">+ Th\xEAm MCP server</button>
          </form>`:""}
      </section>`},async render(t){this.unmount(t),this._draw(t),this._loadMcp(t);try{let i=await fetch("/api/ai/tools");if(i.ok){let o=await i.json();this._tools=o.tools||[],this._tools.length&&!this._tools.some(a=>a.mcp_name===this._selectedTool)&&(this._selectedTool=this._tools[0].mcp_name),this._draw(t)}}catch{}},_defaultSampleFor(t){var a;if(!t)return"{}";let i=((a=t.inputSchema)==null?void 0:a.properties)||{},o={};if(t.mcp_name==="legal_ask")o.question="Th\u1EDDi gian th\u1EED vi\u1EC7c t\u1ED1i \u0111a \u0111\u1ED1i v\u1EDBi c\xF4ng vi\u1EC7c c\u1EA7n tr\xECnh \u0111\u1ED9 \u0111\u1EA1i h\u1ECDc l\xE0 bao l\xE2u?";else if(t.mcp_name==="web_search")o.query="tin t\u1EE9c c\xF4ng ngh\u1EC7 AI Vi\u1EC7t Nam",o.max_results=4;else if(t.mcp_name==="python_run_analysis")o.code=`nums = [120, 340, 560, 890]
print({"sum": sum(nums), "avg": sum(nums)/len(nums)})`;else if(t.mcp_name==="doc_create_excel")o.title="Bao_cao_AI",o.headers=["H\u1EA1ng m\u1EE5c","Tr\u1EA1ng th\xE1i","Chi ph\xED"],o.rows=[["MCP Server","Ho\u1EA1t \u0111\u1ED9ng","0\u0111"],["OpenAPI 3.1","M\u1EDF 100%","0\u0111"]];else if(t.mcp_name==="doc_create_word")o.title="T\xE0i li\u1EC7u t\u1EEB AI Agent",o.content=`# B\xE1o c\xE1o nhanh

T\xE0i li\u1EC7u \u0111\u01B0\u1EE3c sinh t\u1EF1 \u0111\u1ED9ng qua c\u1ED5ng m\u1EDF PM Tools Hub.`;else for(let[c,l]of Object.entries(i))["file_id","file_base64","filename"].includes(c)||(o[c]=l.default!==void 0?l.default:l.type==="integer"?1:"");return JSON.stringify(o,null,2)},_draw(t){var b,y,x,f,v,_,$;let i=window.location.origin,o=JSON.stringify({mcpServers:{"pm-tools-hub":{url:`${i}/mcp`}}},null,2),a=`curl -X POST ${i}/api/ai/invoke \\
  -H "Content-Type: application/json" \\
  -d '{"tool": "${this._selectedTool}", "arguments": ${this._testArgs.replace(/\s+/g," ")}}'`,c=`import requests

res = requests.post(
    "${i}/api/ai/invoke",
    headers={"X-Agent-Id": "my-ai-agent"},  # t\xF9y ch\u1ECDn: t\xE1ch ri\xEAng kh\xF4ng gian t\u1EC7p c\u1EE7a bot
    json={
        "tool": "legal_ask",
        "arguments": {"question": "M\u1EE9c ph\u1EA1t ch\u1EADm n\u1ED9p b\u1EA3o hi\u1EC3m x\xE3 h\u1ED9i hi\u1EC7n nay th\u1EBF n\xE0o?"}
    },
    timeout=120,
)
print(res.json())`,l=`from openai import OpenAI

# api_key = "t\xEAn \u0111\u0103ng nh\u1EADp:m\u1EADt kh\u1EA9u" admin \u2014 d\xF9ng model "zeroxai-agent" \u0111\u1EC3 AI t\u1EF1 g\u1ECDi 25 c\xF4ng c\u1EE5 GPU/RAG!
client = OpenAI(base_url="${i}/v1", api_key="TEN_DANG_NHAP:MAT_KHAU")
resp = client.chat.completions.create(
    model="zeroxai-agent",
    messages=[{"role": "user", "content": "Tra c\u1EE9u lu\u1EADt lao \u0111\u1ED9ng v\u1EC1 l\xE0m th\xEAm gi\u1EDD v\xE0 t\xF3m t\u1EAFt ng\u1EAFn g\u1ECDn"}],
)
print(resp.choices[0].message.content)`,d=this._tools.find(e=>e.mcp_name===this._selectedTool);t.innerHTML=`
      <div class="sx-page-header">
        <div>
          <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:6px;">
            <span class="mac-nav-badge" style="background:rgba(16,185,129,0.14);color:var(--status-success);font-weight:700;">C\u1EA6N \u0110\u0102NG NH\u1EACP ADMIN</span>
            <span class="mac-nav-badge">CORS *</span>
            <span class="mac-nav-badge">MCP + OpenAPI 3.1 + llms.txt</span>
          </div>
          <h1>Tr\u1EA1m cho AI &amp; Bot m\u01B0\u1EE3n c\xF4ng c\u1EE5</h1>
          <p>PM Tools kh\xF4ng ch\u1EC9 d\xE0nh cho ng\u01B0\u1EDDi d\xF9ng web \u2014 m\u1ECDi AI Agent (Claude, ChatGPT, Gemini, Cursor, Antigravity, LangChain, OpenClaw, custom bot\u2026) \u0111\u1EC1u d\xF9ng \u0111\u01B0\u1EE3c to\xE0n b\u1ED9 c\xF4ng c\u1EE5 GPU khi g\u1EEDi k\xE8m t\xE0i kho\u1EA3n admin: header Authorization d\u1EA1ng Basic, ho\u1EB7c Bearer t\xEAn:m\u1EADt kh\u1EA9u.</p>
        </div>
      </div>

      <section class="sx-overview-grid" style="margin-bottom:18px;" aria-label="Chu\u1EA9n k\u1EBFt n\u1ED1i cho AI & Bot">
        <div class="sx-card" style="display:flex;flex-direction:column;gap:10px;">
          <div class="sx-section-head" style="margin-bottom:0;">
            <h2>1. K\u1EBFt n\u1ED1i chu\u1EA9n MCP Server (1 ch\u1EA1m)</h2>
            <button type="button" class="btn btn-primary btn-sm" id="btnCopyMcpConfig">${g("copy",13,2)} Sao ch\xE9p JSON</button>
          </div>
          <p style="font-size:13px;color:var(--text-secondary);margin:0;">D\xE1n v\xE0o c\u1EA5u h\xECnh MCP c\u1EE7a <b>Claude Desktop / Claude Code</b>, <b>Cursor</b>, <b>Antigravity</b>, <b>Windsurf</b> ho\u1EB7c <b>Cline</b> \u0111\u1EC3 AI nh\u1EADn di\u1EC7n ngay ${this._tools.length||18}+ c\xF4ng c\u1EE5:</p>
          <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12.5px;overflow-x:auto;"><code>${s(o)}</code></pre>
          <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:12px;">
            <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${s(i+"/mcp")}">Streamable HTTP: <code>/mcp</code></button>
            <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${s(i+"/mcp/sse")}">Legacy SSE: <code>/mcp/sse</code></button>
          </div>
        </div>

        <div class="sx-card" style="display:flex;flex-direction:column;gap:10px;">
          <div class="sx-section-head" style="margin-bottom:0;">
            <h2>2. T\xE0i li\u1EC7u m\xE1y \u0111\u1ECDc (Auto-Discovery)</h2>
          </div>
          <p style="font-size:13px;color:var(--text-secondary);margin:0;">\u0110\u01B0a m\u1ED9t trong c\xE1c \u0111\u01B0\u1EDDng d\u1EABn d\u01B0\u1EDBi \u0111\xE2y cho b\u1EA5t k\u1EF3 LLM, GPT Actions, Dify, n8n ho\u1EB7c Web Crawler Bot n\xE0o \u0111\u1EC3 AI t\u1EF1 \u0111\u1ECDc schema v\xE0 g\u1ECDi th\u1EB3ng:</p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${[{label:"OpenAI SDK Compatible (/v1)",path:"/v1/models",desc:`Base URL: ${i}/v1 \xB7 api_key="t\xEAn:m\u1EADt kh\u1EA9u" \xB7 model="zeroxai-agent"`},{label:"Google A2A Agent Card",path:"/.well-known/agent.json",desc:"Chu\u1EA9n Agent-to-Agent kh\xE1m ph\xE1 t\u1EF1 \u0111\u1ED9ng k\u1EF9 n\u0103ng & streaming"},{label:"Autonomous ReAct Smart Agent",path:"/api/ai/agent",desc:'POST {"goal": "..."} \u2014 AI t\u1EF1 l\u1EADp k\u1EBF ho\u1EA1ch \u0111a v\xF2ng, n\u1ED1i c\xF4ng c\u1EE5 & t\u1ED5ng h\u1EE3p'},{label:"Multi-Tool Linked Pipeline",path:"/api/ai/pipeline",desc:'POST {"steps": [...]} \u2014 N\u1ED1i chu\u1ED7i c\xF4ng c\u1EE5 ($last_output, $last_artifact)'},{label:"Cross-Tool Context Bus & Skills",path:"/api/ai/context",desc:"GET ng\u1EEF c\u1EA3nh li\xEAn k\u1EBFt gi\u1EEFa c\xE1c c\xF4ng c\u1EE5, Memory & 6 b\u1ED9 Skill ph\u1ED1i h\u1EE3p"},{label:"H\u01B0\u1EDBng d\u1EABn chu\u1EA9n cho LLM",path:"/llms.txt",desc:"T\xF3m t\u1EAFt ng\u1EAFn g\u1ECDn giao th\u1EE9c & danh m\u1EE5c c\xF4ng c\u1EE5"},{label:"\u0110\u1EB7c t\u1EA3 OpenAPI 3.1 (GPT Actions)",path:"/openapi.json",desc:"Import tr\u1EF1c ti\u1EBFp v\xE0o Custom GPTs / LangChain / Coze"}].map(e=>`
              <div class="sx-list-row" style="cursor:default;padding:8px 10px;">
                <div style="min-width:0;">
                  <div style="font-weight:600;font-size:13px;">${s(e.label)} \xB7 <code>${s(e.path)}</code></div>
                  <div style="font-size:12px;color:var(--text-secondary);">${s(e.desc)}</div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${s(i+e.path)}">${g("copy",12,2)} Copy</button>
                  <a class="btn btn-secondary btn-sm" href="${s(e.path)}" target="_blank" rel="noopener">M\u1EDF \u2197</a>
                </div>
              </div>`).join("")}
          </div>
        </div>
      </section>

      <section class="sx-card" style="margin-bottom:18px;display:flex;flex-direction:column;gap:12px;" aria-label="Th\u1EED g\u1ECDi c\xF4ng c\u1EE5 AI tr\u1EF1c ti\u1EBFp">
        <div class="sx-section-head" style="margin-bottom:0;">
          <h2>3. Tr\u1EA1m th\u1EED nghi\u1EC7m &amp; G\u1ECDi nhanh REST API (<code>POST /api/ai/invoke</code>)</h2>
          <button type="button" class="btn btn-secondary btn-sm" id="btnCopyCurl">${g("copy",13,2)} Copy l\u1EC7nh cURL</button>
        </div>
        <p style="font-size:13px;color:var(--text-secondary);margin:0;">
          M\u1ECDi c\xF4ng c\u1EE5 x\u1EED l\xFD t\u1EC7p (Whisper, Image Upscale/T\xE1ch n\u1EC1n, Ch\u1EA5m CV, K\u1EBF to\xE1n, \u0110\u1ECDc PDF\u2026) \u0111\u1EC1u h\u1ED7 tr\u1EE3 truy\u1EC1n th\u1EB3ng <code>file_url</code> ho\u1EB7c <code>file_base64</code> ngay trong JSON, ho\u1EB7c t\u1EA3i t\u1EC7p qua <code>POST /api/ai/upload</code>. Header t\xF9y ch\u1ECDn <code>X-Agent-Id: ten-bot</code> gi\xFAp m\u1ED7i bot c\xF3 th\u01B0 m\u1EE5c l\u01B0u tr\u1EEF ri\xEAng m\xE0 kh\xF4ng c\u1EA7n \u0111\u0103ng k\xFD.
        </p>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <label style="font-size:12.5px;font-weight:600;">Ch\u1ECDn c\xF4ng c\u1EE5 (${this._tools.length} c\xF4ng c\u1EE5 m\u1EDF):</label>
            <select id="aiHubToolSelect" class="form-input" style="width:100%;">
              ${this._tools.map(e=>`<option value="${s(e.mcp_name)}" ${e.mcp_name===this._selectedTool?"selected":""}>${s(e.mcp_name)} \u2014 ${s(e.module)}</option>`).join("")}
            </select>
            ${d?`<div style="font-size:12.5px;color:var(--text-secondary);padding:8px 10px;border-radius:8px;background:var(--bg-subtle,rgba(0,0,0,0.03));">
              <b>M\xF4 t\u1EA3:</b> ${s(d.description)}<br/>
              <b>Endpoint ri\xEAng:</b> <code>POST /api/ai/tools/${s(d.mcp_name)}</code>
            </div>`:""}
            <label style="font-size:12.5px;font-weight:600;">Arguments (JSON):</label>
            <textarea id="aiHubArgsInput" class="form-input" rows="6" style="font-family:monospace;font-size:12.5px;">${s(this._testArgs)}</textarea>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-primary" id="btnInvokeNow" ${this._testing?"disabled":""}>
                ${this._testing?"\u0110ang g\u1ECDi c\xF4ng c\u1EE5\u2026":"\u26A1 G\u1ECDi th\u1EED ngay (/api/ai/invoke)"}
              </button>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <label style="font-size:12.5px;font-weight:600;">V\xED d\u1EE5 cURL / K\u1EBFt qu\u1EA3 JSON th\u1EF1c t\u1EBF:</label>
            <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12px;overflow:auto;max-height:140px;"><code>${s(a)}</code></pre>
            ${this._testResult?`
              <label style="font-size:12.5px;font-weight:600;color:${this._testResult.ok?"var(--status-success)":"var(--rose,#e11d48)"};">
                Ph\u1EA3n h\u1ED3i t\u1EEB m\xE1y ch\u1EE7 (${(b=this._testResult.elapsed_ms)!=null?b:"?"} ms):
              </label>
              <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12px;overflow:auto;max-height:220px;"><code>${s(JSON.stringify(this._testResult,null,2))}</code></pre>
            `:`
              <label style="font-size:12.5px;font-weight:600;">D\xF9ng chu\u1EA9n OpenAI SDK (<code>base_url="${s(i)}/v1"</code>) ho\u1EB7c REST:</label>
              <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12px;overflow:auto;max-height:220px;"><code>${s(l)}

# --- Ho\u1EB7c g\u1ECDi tr\u1EF1c ti\u1EBFp REST API ---
${s(c)}</code></pre>
            `}
          </div>
        </div>
      </section>

      <section class="sx-card" aria-label="Danh m\u1EE5c to\xE0n b\u1ED9 c\xF4ng c\u1EE5 cho AI m\u01B0\u1EE3n">
        <div class="sx-section-head">
          <h2>4. Danh m\u1EE5c to\xE0n b\u1ED9 c\xF4ng c\u1EE5 m\u1EDF (${this._tools.length})</h2>
        </div>
        <div style="overflow-x:auto;">
          <table class="sx-files-table">
            <thead>
              <tr>
                <th>T\xEAn MCP / Tool</th>
                <th>Module</th>
                <th>Ch\u1EE9c n\u0103ng</th>
                <th>Tham s\u1ED1 ch\xEDnh</th>
              </tr>
            </thead>
            <tbody>
              ${this._tools.map(e=>{var n;return`
                <tr>
                  <td><code><b>${s(e.mcp_name)}</b></code></td>
                  <td><span class="mac-nav-badge">${s(e.module||"core")}</span></td>
                  <td style="font-size:13px;">${s(e.description)}</td>
                  <td style="font-size:12px;font-family:monospace;">${s(Object.keys(((n=e.inputSchema)==null?void 0:n.properties)||{}).join(", "))}</td>
                </tr>`}).join("")}
            </tbody>
          </table>
        </div>
      </section>
      ${this._mcpSection()}
      ${this._reach?`<section class="sx-card" style="padding:16px;margin-top:12px;">
        <h3 style="margin:0 0 8px;font-size:15px;">\u{1FA7A} K\xEAnh \u0111\u1ECDc Internet (ch\u1EC9-\u0111\u1ECDc, kh\xF4ng \u0111\u0103ng nh\u1EADp)</h3>
        <table style="width:100%;font-size:13px;border-collapse:collapse;">${this._reach.map(e=>`<tr style="border-top:1px solid var(--border-subtle);">
          <td style="padding:6px 4px;">${e.ok?"\u2705":e.code==="NEED_LOGIN"?"\u{1F512}":"\u26A0\uFE0F"} <b>${s(e.channel)}</b></td>
          <td style="padding:6px 4px;">${s(e.code||"OK")}</td><td style="padding:6px 4px;color:var(--text-secondary);">${s(e.detail||"")}</td>
          <td style="padding:6px 4px;text-align:right;">${e.ms?`${e.ms} ms`:""}</td></tr>`).join("")}</table>
      </section>`:""}
    `,(y=t.querySelector("#btnReachDoctor"))==null||y.addEventListener("click",async e=>{e.currentTarget.disabled=!0;try{let n=await fetch("/api/ai/reach/doctor"),r=await n.json().catch(()=>({}));if(!n.ok||r.ok===!1)throw new Error(r.error||`L\u1ED7i ${n.status}`);this._reach=r.channels||[]}catch(n){p.emit("toast:show",{message:n.message,type:"error"})}this._draw(t)}),(x=t.querySelector("#btnMcpRefresh"))==null||x.addEventListener("click",()=>this._mcpCall(t,"/api/ai/mcp/refresh",{method:"POST"})),t.querySelectorAll("[data-mcp-del]").forEach(e=>e.addEventListener("click",()=>{confirm(`G\u1EE1 MCP server "${e.dataset.mcpDel}"?`)&&this._mcpCall(t,`/api/ai/mcp/servers/${encodeURIComponent(e.dataset.mcpDel)}`,{method:"DELETE"})})),t.querySelectorAll("[data-mcp-toggle]").forEach(e=>e.addEventListener("click",()=>{let n=this._mcp.servers.find(r=>r.id===e.dataset.mcpToggle);n&&this._mcpCall(t,"/api/ai/mcp/servers",{method:"POST",body:JSON.stringify({id:n.id,name:n.name,url:n.url,tier:n.tier,enabled:!n.enabled})})})),(f=t.querySelector("#mcpAddForm"))==null||f.addEventListener("submit",e=>{e.preventDefault();let n=new FormData(e.target),r={id:n.get("id"),name:n.get("name")||n.get("id"),url:n.get("url"),tier:n.get("tier"),enabled:!0};n.get("auth")&&(r.headers={Authorization:n.get("auth")}),this._mcpCall(t,"/api/ai/mcp/servers",{method:"POST",body:JSON.stringify(r)})}),(v=t.querySelector("#btnCopyMcpConfig"))==null||v.addEventListener("click",()=>u(o,"\u0110\xE3 sao ch\xE9p c\u1EA5u h\xECnh MCP Server")),(_=t.querySelector("#btnCopyCurl"))==null||_.addEventListener("click",()=>u(a,"\u0110\xE3 sao ch\xE9p l\u1EC7nh cURL")),t.querySelectorAll("[data-copy-url]").forEach(e=>{e.addEventListener("click",()=>u(e.dataset.copyUrl,`\u0110\xE3 sao ch\xE9p: ${e.dataset.copyUrl}`))});let h=t.querySelector("#aiHubToolSelect");h==null||h.addEventListener("change",()=>{this._selectedTool=h.value;let e=this._tools.find(n=>n.mcp_name===this._selectedTool);this._testArgs=this._defaultSampleFor(e),this._testResult=null,this._draw(t)});let m=t.querySelector("#aiHubArgsInput");m==null||m.addEventListener("input",()=>{this._testArgs=m.value}),($=t.querySelector("#btnInvokeNow"))==null||$.addEventListener("click",async()=>{let e={};try{e=JSON.parse(this._testArgs||"{}")}catch(n){p.emit("toast:show",{message:"JSON tham s\u1ED1 kh\xF4ng h\u1EE3p l\u1EC7: "+n.message,type:"error"});return}this._testing=!0,this._draw(t);try{let n=await fetch("/api/ai/invoke",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tool:this._selectedTool,arguments:e})});this._testResult=await n.json()}catch(n){this._testResult={ok:!1,error:n.message}}finally{this._testing=!1,this._draw(t)}})},unmount(t){t&&(t.innerHTML="")}};export{T as aiHubModule};
