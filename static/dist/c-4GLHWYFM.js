import{a as p}from"./c-2WLMTMHD.js";import{a as g}from"./c-7YCKE3SP.js";var n=t=>String(t!=null?t:"").replace(/[&<>"']/g,a=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[a]);function u(t,a="\u0110\xE3 sao ch\xE9p v\xE0o b\u1ED9 nh\u1EDB t\u1EA1m"){var o;(o=navigator.clipboard)==null||o.writeText(t).then(()=>{p.emit("toast:show",{message:a,type:"success"})}).catch(()=>{})}var T={id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:"\u{1F916}",category:"AI Protocol",description:"C\u1ED5ng cho AI Agent & Bot m\u01B0\u1EE3n to\xE0n b\u1ED9 c\xF4ng c\u1EE5 mi\u1EC5n ph\xED 100% qua MCP, OpenAPI 3.1, llms.txt v\xE0 REST API \u2014 kh\xF4ng c\u1EA7n \u0111\u0103ng nh\u1EADp, kh\xF4ng gi\u1EDBi h\u1EA1n.",status:"active",_tools:[],_selectedTool:"legal_ask",_testArgs:`{
  "question": "Th\u1EDDi gian th\u1EED vi\u1EC7c t\u1ED1i \u0111a \u0111\u1ED1i v\u1EDBi c\xF4ng vi\u1EC7c c\u1EA7n tr\xECnh \u0111\u1ED9 \u0111\u1EA1i h\u1ECDc l\xE0 bao l\xE2u?"
}`,_testResult:null,_testing:!1,_mcp:{servers:[],admin:!1},async _loadMcp(t){try{let a=await fetch("/api/ai/mcp/servers");a.ok&&(this._mcp=await a.json(),this._draw(t))}catch{}},async _mcpCall(t,a,o={}){try{let s=await fetch(a,{headers:{"Content-Type":"application/json"},...o}),c=await s.json().catch(()=>({}));if(!s.ok||c.ok===!1)throw new Error(c.error||`L\u1ED7i ${s.status}`);c.servers&&(this._mcp.servers=c.servers);let l=Object.entries(c.refresh||{}).filter(([,r])=>typeof r=="string");p.emit("toast:show",l.length?{message:`${l[0][0]}: ${l[0][1]}`,type:"error"}:{message:"\u0110\xE3 c\u1EADp nh\u1EADt MCP",type:"success"}),this._draw(t)}catch(s){p.emit("toast:show",{message:s.message,type:"error"})}},_mcpSection(){let{servers:t,admin:a}=this._mcp,o=s=>s==="public"?'<span class="mac-nav-badge" style="background:rgba(16,185,129,.14);color:var(--status-success)">M\u1ECDi ng\u01B0\u1EDDi d\xF9ng</span>':'<span class="mac-nav-badge" style="background:rgba(225,29,72,.12);color:#e11d48">Ch\u1EC9 admin</span>';return`
      <section class="sx-card" style="margin-top:18px;display:flex;flex-direction:column;gap:12px;" aria-label="MCP b\xEAn ngo\xE0i ZEROXAI \u0111ang d\xF9ng">
        <div class="sx-section-head" style="margin-bottom:0;">
          <h2>5. MCP b\xEAn ngo\xE0i m\xE0 ZEROXAI d\xF9ng (${t.reduce((s,c)=>s+c.tools.length,0)} c\xF4ng c\u1EE5)</h2>
          ${a?'<button type="button" class="btn btn-secondary btn-sm" id="btnMcpRefresh">\u21BB L\xE0m m\u1EDBi danh s\xE1ch tool</button>':""}
        </div>
        <p style="font-size:13px;color:var(--text-secondary);margin:0;">Tr\u1EE3 l\xFD ZEROXAI t\u1EF1 g\u1ECDi c\xE1c c\xF4ng c\u1EE5 n\xE0y khi c\u1EA7n. Server <b>M\u1ECDi ng\u01B0\u1EDDi d\xF9ng</b> ch\u1EC9 g\u1ED3m c\xF4ng c\u1EE5 ch\u1EC9-\u0111\u1ECDc, v\xF4 h\u1EA1i. C\xF4ng c\u1EE5 ch\u1EA1y l\u1EC7nh, ghi d\u1EEF li\u1EC7u hay d\xF9ng t\xE0i kho\u1EA3n ri\xEAng ph\u1EA3i \u0111\u1EC3 <b>Ch\u1EC9 admin</b>. M\u1ECDi l\u1EA7n g\u1ECDi \u0111\u1EC1u \u0111\u01B0\u1EE3c ghi nh\u1EADt k\xFD.</p>
        ${t.map(s=>`
          <div class="sx-list-row" style="cursor:default;align-items:flex-start;padding:10px 12px;${s.enabled?"":"opacity:.55"}">
            <div style="min-width:0;flex:1;">
              <div style="font-weight:600;font-size:13.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">${n(s.name)} ${o(s.tier)} ${s.enabled?"":'<span class="mac-nav-badge">\u0110ang t\u1EAFt</span>'}</div>
              <div style="font-size:12px;color:var(--text-secondary);margin:2px 0 6px;"><code>${n(s.url)}</code>${s.error?` \xB7 <span style="color:#e11d48">l\u1ED7i: ${n(s.error)}</span>`:""}</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">${s.tools.map(c=>`<span class="mac-nav-badge" title="${n(c.description)}">${n(c.name)}</span>`).join("")||'<span style="font-size:12px;color:var(--text-muted)">ch\u01B0a t\u1EA3i danh s\xE1ch tool</span>'}</div>
            </div>
            ${a?`<div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="btn btn-secondary btn-sm" data-mcp-toggle="${n(s.id)}">${s.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="btn btn-secondary btn-sm" data-mcp-del="${n(s.id)}">G\u1EE1</button>
            </div>`:""}
          </div>`).join("")||'<div style="font-size:13px;color:var(--text-muted)">Ch\u01B0a c\xF3 MCP server n\xE0o.</div>'}
        ${a?`
          <form id="mcpAddForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;align-items:end;border-top:1px solid var(--border-subtle);padding-top:12px;">
            <label style="font-size:12px;">M\xE3<input class="form-input" name="id" placeholder="github" required></label>
            <label style="font-size:12px;">T\xEAn hi\u1EC3n th\u1ECB<input class="form-input" name="name" placeholder="GitHub"></label>
            <label style="font-size:12px;grid-column:span 2;">URL (https, Streamable HTTP)<input class="form-input" name="url" placeholder="https://.../mcp" required></label>
            <label style="font-size:12px;">Quy\u1EC1n<select class="form-input" name="tier"><option value="admin">Ch\u1EC9 admin</option><option value="public">M\u1ECDi ng\u01B0\u1EDDi d\xF9ng (ch\u1EC9-\u0111\u1ECDc)</option></select></label>
            <label style="font-size:12px;">Authorization (t\xF9y ch\u1ECDn)<input class="form-input" name="auth" placeholder="Bearer \u2026" autocomplete="off"></label>
            <button type="submit" class="btn btn-primary">+ Th\xEAm MCP server</button>
          </form>`:""}
      </section>`},async render(t){this.unmount(t),this._draw(t),this._loadMcp(t);try{let a=await fetch("/api/ai/tools");if(a.ok){let o=await a.json();this._tools=o.tools||[],this._tools.length&&!this._tools.some(s=>s.mcp_name===this._selectedTool)&&(this._selectedTool=this._tools[0].mcp_name),this._draw(t)}}catch{}},_defaultSampleFor(t){var s;if(!t)return"{}";let a=((s=t.inputSchema)==null?void 0:s.properties)||{},o={};if(t.mcp_name==="legal_ask")o.question="Th\u1EDDi gian th\u1EED vi\u1EC7c t\u1ED1i \u0111a \u0111\u1ED1i v\u1EDBi c\xF4ng vi\u1EC7c c\u1EA7n tr\xECnh \u0111\u1ED9 \u0111\u1EA1i h\u1ECDc l\xE0 bao l\xE2u?";else if(t.mcp_name==="web_search")o.query="tin t\u1EE9c c\xF4ng ngh\u1EC7 AI Vi\u1EC7t Nam",o.max_results=4;else if(t.mcp_name==="python_run_analysis")o.code=`nums = [120, 340, 560, 890]
print({"sum": sum(nums), "avg": sum(nums)/len(nums)})`;else if(t.mcp_name==="doc_create_excel")o.title="Bao_cao_AI",o.headers=["H\u1EA1ng m\u1EE5c","Tr\u1EA1ng th\xE1i","Chi ph\xED"],o.rows=[["MCP Server","Ho\u1EA1t \u0111\u1ED9ng","0\u0111"],["OpenAPI 3.1","M\u1EDF 100%","0\u0111"]];else if(t.mcp_name==="doc_create_word")o.title="T\xE0i li\u1EC7u t\u1EEB AI Agent",o.content=`# B\xE1o c\xE1o nhanh

T\xE0i li\u1EC7u \u0111\u01B0\u1EE3c sinh t\u1EF1 \u0111\u1ED9ng qua c\u1ED5ng m\u1EDF PM Tools Hub.`;else for(let[c,l]of Object.entries(a))["file_id","file_base64","filename"].includes(c)||(o[c]=l.default!==void 0?l.default:l.type==="integer"?1:"");return JSON.stringify(o,null,2)},_draw(t){var b,y,v,f,x,_;let a=window.location.origin,o=JSON.stringify({mcpServers:{"pm-tools-hub":{url:`${a}/mcp`}}},null,2),s=`curl -X POST ${a}/api/ai/invoke \\
  -H "Content-Type: application/json" \\
  -d '{"tool": "${this._selectedTool}", "arguments": ${this._testArgs.replace(/\s+/g," ")}}'`,c=`import requests

res = requests.post(
    "${a}/api/ai/invoke",
    headers={"X-Agent-Id": "my-ai-agent"},  # t\xF9y ch\u1ECDn: t\xE1ch ri\xEAng kh\xF4ng gian t\u1EC7p c\u1EE7a bot
    json={
        "tool": "legal_ask",
        "arguments": {"question": "M\u1EE9c ph\u1EA1t ch\u1EADm n\u1ED9p b\u1EA3o hi\u1EC3m x\xE3 h\u1ED9i hi\u1EC7n nay th\u1EBF n\xE0o?"}
    },
    timeout=120,
)
print(res.json())`,l=`from openai import OpenAI

# Kh\xF4ng c\u1EA7n \u0111\u0103ng k\xFD hay API Key th\u1EADt \u2014 d\xF9ng model "zeroxai-agent" \u0111\u1EC3 AI t\u1EF1 g\u1ECDi 25 c\xF4ng c\u1EE5 GPU/RAG!
client = OpenAI(base_url="${a}/v1", api_key="free")
resp = client.chat.completions.create(
    model="zeroxai-agent",
    messages=[{"role": "user", "content": "Tra c\u1EE9u lu\u1EADt lao \u0111\u1ED9ng v\u1EC1 l\xE0m th\xEAm gi\u1EDD v\xE0 t\xF3m t\u1EAFt ng\u1EAFn g\u1ECDn"}],
)
print(resp.choices[0].message.content)`,r=this._tools.find(e=>e.mcp_name===this._selectedTool);t.innerHTML=`
      <div class="sx-page-header">
        <div>
          <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:6px;">
            <span class="mac-nav-badge" style="background:rgba(16,185,129,0.14);color:var(--status-success);font-weight:700;">100% FREE \xB7 NO LOGIN \xB7 UNLIMITED</span>
            <span class="mac-nav-badge">CORS *</span>
            <span class="mac-nav-badge">MCP + OpenAPI 3.1 + llms.txt</span>
          </div>
          <h1>Tr\u1EA1m cho AI &amp; Bot m\u01B0\u1EE3n c\xF4ng c\u1EE5</h1>
          <p>PM Tools kh\xF4ng ch\u1EC9 d\xE0nh cho ng\u01B0\u1EDDi d\xF9ng web \u2014 m\u1ECDi AI Agent (Claude, ChatGPT, Gemini, Cursor, Antigravity, LangChain, OpenClaw, custom bot\u2026) \u0111\u1EC1u c\xF3 th\u1EC3 t\u1EF1 do ra v\xE0o m\u01B0\u1EE3n to\xE0n b\u1ED9 c\xF4ng c\u1EE5 GPU ho\xE0n to\xE0n mi\u1EC5n ph\xED, kh\xF4ng c\u1EA7n t\xE0i kho\u1EA3n hay API key.</p>
        </div>
      </div>

      <section class="sx-overview-grid" style="margin-bottom:18px;" aria-label="Chu\u1EA9n k\u1EBFt n\u1ED1i cho AI & Bot">
        <div class="sx-card" style="display:flex;flex-direction:column;gap:10px;">
          <div class="sx-section-head" style="margin-bottom:0;">
            <h2>1. K\u1EBFt n\u1ED1i chu\u1EA9n MCP Server (1 ch\u1EA1m)</h2>
            <button type="button" class="btn btn-primary btn-sm" id="btnCopyMcpConfig">${g("copy",13,2)} Sao ch\xE9p JSON</button>
          </div>
          <p style="font-size:13px;color:var(--text-secondary);margin:0;">D\xE1n v\xE0o c\u1EA5u h\xECnh MCP c\u1EE7a <b>Claude Desktop / Claude Code</b>, <b>Cursor</b>, <b>Antigravity</b>, <b>Windsurf</b> ho\u1EB7c <b>Cline</b> \u0111\u1EC3 AI nh\u1EADn di\u1EC7n ngay ${this._tools.length||18}+ c\xF4ng c\u1EE5:</p>
          <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12.5px;overflow-x:auto;"><code>${n(o)}</code></pre>
          <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:12px;">
            <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${n(a+"/mcp")}">Streamable HTTP: <code>/mcp</code></button>
            <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${n(a+"/mcp/sse")}">Legacy SSE: <code>/mcp/sse</code></button>
          </div>
        </div>

        <div class="sx-card" style="display:flex;flex-direction:column;gap:10px;">
          <div class="sx-section-head" style="margin-bottom:0;">
            <h2>2. T\xE0i li\u1EC7u m\xE1y \u0111\u1ECDc (Auto-Discovery)</h2>
          </div>
          <p style="font-size:13px;color:var(--text-secondary);margin:0;">\u0110\u01B0a m\u1ED9t trong c\xE1c \u0111\u01B0\u1EDDng d\u1EABn d\u01B0\u1EDBi \u0111\xE2y cho b\u1EA5t k\u1EF3 LLM, GPT Actions, Dify, n8n ho\u1EB7c Web Crawler Bot n\xE0o \u0111\u1EC3 AI t\u1EF1 \u0111\u1ECDc schema v\xE0 g\u1ECDi th\u1EB3ng:</p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${[{label:"OpenAI SDK Compatible (/v1)",path:"/v1/models",desc:`Base URL: ${a}/v1 \xB7 api_key="free" \xB7 model="zeroxai-agent"`},{label:"Google A2A Agent Card",path:"/.well-known/agent.json",desc:"Chu\u1EA9n Agent-to-Agent kh\xE1m ph\xE1 t\u1EF1 \u0111\u1ED9ng k\u1EF9 n\u0103ng & streaming"},{label:"Autonomous ReAct Smart Agent",path:"/api/ai/agent",desc:'POST {"goal": "..."} \u2014 AI t\u1EF1 l\u1EADp k\u1EBF ho\u1EA1ch \u0111a v\xF2ng, n\u1ED1i c\xF4ng c\u1EE5 & t\u1ED5ng h\u1EE3p'},{label:"Multi-Tool Linked Pipeline",path:"/api/ai/pipeline",desc:'POST {"steps": [...]} \u2014 N\u1ED1i chu\u1ED7i c\xF4ng c\u1EE5 ($last_output, $last_artifact)'},{label:"Cross-Tool Context Bus & Skills",path:"/api/ai/context",desc:"GET ng\u1EEF c\u1EA3nh li\xEAn k\u1EBFt gi\u1EEFa c\xE1c c\xF4ng c\u1EE5, Memory & 6 b\u1ED9 Skill ph\u1ED1i h\u1EE3p"},{label:"H\u01B0\u1EDBng d\u1EABn chu\u1EA9n cho LLM",path:"/llms.txt",desc:"T\xF3m t\u1EAFt ng\u1EAFn g\u1ECDn giao th\u1EE9c & danh m\u1EE5c c\xF4ng c\u1EE5"},{label:"\u0110\u1EB7c t\u1EA3 OpenAPI 3.1 (GPT Actions)",path:"/openapi.json",desc:"Import tr\u1EF1c ti\u1EBFp v\xE0o Custom GPTs / LangChain / Coze"}].map(e=>`
              <div class="sx-list-row" style="cursor:default;padding:8px 10px;">
                <div style="min-width:0;">
                  <div style="font-weight:600;font-size:13px;">${n(e.label)} \xB7 <code>${n(e.path)}</code></div>
                  <div style="font-size:12px;color:var(--text-secondary);">${n(e.desc)}</div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${n(a+e.path)}">${g("copy",12,2)} Copy</button>
                  <a class="btn btn-secondary btn-sm" href="${n(e.path)}" target="_blank" rel="noopener">M\u1EDF \u2197</a>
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
              ${this._tools.map(e=>`<option value="${n(e.mcp_name)}" ${e.mcp_name===this._selectedTool?"selected":""}>${n(e.mcp_name)} \u2014 ${n(e.module)}</option>`).join("")}
            </select>
            ${r?`<div style="font-size:12.5px;color:var(--text-secondary);padding:8px 10px;border-radius:8px;background:var(--bg-subtle,rgba(0,0,0,0.03));">
              <b>M\xF4 t\u1EA3:</b> ${n(r.description)}<br/>
              <b>Endpoint ri\xEAng:</b> <code>POST /api/ai/tools/${n(r.mcp_name)}</code>
            </div>`:""}
            <label style="font-size:12.5px;font-weight:600;">Arguments (JSON):</label>
            <textarea id="aiHubArgsInput" class="form-input" rows="6" style="font-family:monospace;font-size:12.5px;">${n(this._testArgs)}</textarea>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-primary" id="btnInvokeNow" ${this._testing?"disabled":""}>
                ${this._testing?"\u0110ang g\u1ECDi c\xF4ng c\u1EE5\u2026":"\u26A1 G\u1ECDi th\u1EED ngay (/api/ai/invoke)"}
              </button>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <label style="font-size:12.5px;font-weight:600;">V\xED d\u1EE5 cURL / K\u1EBFt qu\u1EA3 JSON th\u1EF1c t\u1EBF:</label>
            <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12px;overflow:auto;max-height:140px;"><code>${n(s)}</code></pre>
            ${this._testResult?`
              <label style="font-size:12.5px;font-weight:600;color:${this._testResult.ok?"var(--status-success)":"var(--rose,#e11d48)"};">
                Ph\u1EA3n h\u1ED3i t\u1EEB m\xE1y ch\u1EE7 (${(b=this._testResult.elapsed_ms)!=null?b:"?"} ms):
              </label>
              <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12px;overflow:auto;max-height:220px;"><code>${n(JSON.stringify(this._testResult,null,2))}</code></pre>
            `:`
              <label style="font-size:12.5px;font-weight:600;">D\xF9ng chu\u1EA9n OpenAI SDK (<code>base_url="${n(a)}/v1"</code>) ho\u1EB7c REST:</label>
              <pre style="margin:0;padding:12px;border-radius:10px;background:var(--bg-subtle,rgba(0,0,0,0.04));font-size:12px;overflow:auto;max-height:220px;"><code>${n(l)}

# --- Ho\u1EB7c g\u1ECDi tr\u1EF1c ti\u1EBFp REST API ---
${n(c)}</code></pre>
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
              ${this._tools.map(e=>{var i;return`
                <tr>
                  <td><code><b>${n(e.mcp_name)}</b></code></td>
                  <td><span class="mac-nav-badge">${n(e.module||"core")}</span></td>
                  <td style="font-size:13px;">${n(e.description)}</td>
                  <td style="font-size:12px;font-family:monospace;">${n(Object.keys(((i=e.inputSchema)==null?void 0:i.properties)||{}).join(", "))}</td>
                </tr>`}).join("")}
            </tbody>
          </table>
        </div>
      </section>
      ${this._mcpSection()}
    `,(y=t.querySelector("#btnMcpRefresh"))==null||y.addEventListener("click",()=>this._mcpCall(t,"/api/ai/mcp/refresh",{method:"POST"})),t.querySelectorAll("[data-mcp-del]").forEach(e=>e.addEventListener("click",()=>{confirm(`G\u1EE1 MCP server "${e.dataset.mcpDel}"?`)&&this._mcpCall(t,`/api/ai/mcp/servers/${encodeURIComponent(e.dataset.mcpDel)}`,{method:"DELETE"})})),t.querySelectorAll("[data-mcp-toggle]").forEach(e=>e.addEventListener("click",()=>{let i=this._mcp.servers.find(m=>m.id===e.dataset.mcpToggle);i&&this._mcpCall(t,"/api/ai/mcp/servers",{method:"POST",body:JSON.stringify({id:i.id,name:i.name,url:i.url,tier:i.tier,enabled:!i.enabled})})})),(v=t.querySelector("#mcpAddForm"))==null||v.addEventListener("submit",e=>{e.preventDefault();let i=new FormData(e.target),m={id:i.get("id"),name:i.get("name")||i.get("id"),url:i.get("url"),tier:i.get("tier"),enabled:!0};i.get("auth")&&(m.headers={Authorization:i.get("auth")}),this._mcpCall(t,"/api/ai/mcp/servers",{method:"POST",body:JSON.stringify(m)})}),(f=t.querySelector("#btnCopyMcpConfig"))==null||f.addEventListener("click",()=>u(o,"\u0110\xE3 sao ch\xE9p c\u1EA5u h\xECnh MCP Server")),(x=t.querySelector("#btnCopyCurl"))==null||x.addEventListener("click",()=>u(s,"\u0110\xE3 sao ch\xE9p l\u1EC7nh cURL")),t.querySelectorAll("[data-copy-url]").forEach(e=>{e.addEventListener("click",()=>u(e.dataset.copyUrl,`\u0110\xE3 sao ch\xE9p: ${e.dataset.copyUrl}`))});let d=t.querySelector("#aiHubToolSelect");d==null||d.addEventListener("change",()=>{this._selectedTool=d.value;let e=this._tools.find(i=>i.mcp_name===this._selectedTool);this._testArgs=this._defaultSampleFor(e),this._testResult=null,this._draw(t)});let h=t.querySelector("#aiHubArgsInput");h==null||h.addEventListener("input",()=>{this._testArgs=h.value}),(_=t.querySelector("#btnInvokeNow"))==null||_.addEventListener("click",async()=>{let e={};try{e=JSON.parse(this._testArgs||"{}")}catch(i){p.emit("toast:show",{message:"JSON tham s\u1ED1 kh\xF4ng h\u1EE3p l\u1EC7: "+i.message,type:"error"});return}this._testing=!0,this._draw(t);try{let i=await fetch("/api/ai/invoke",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tool:this._selectedTool,arguments:e})});this._testResult=await i.json()}catch(i){this._testResult={ok:!1,error:i.message}}finally{this._testing=!1,this._draw(t)}})},unmount(t){t&&(t.innerHTML="")}};export{T as aiHubModule};
