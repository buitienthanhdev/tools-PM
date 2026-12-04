import{a as w}from"./c-7SQBCFL7.js";import{a as b}from"./c-MSZIOSMT.js";import{a as y}from"./c-2WLMTMHD.js";import{a as f}from"./c-3VUM7IAM.js";var n=g=>String(g!=null?g:"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]);async function m(g,t={}){let e=await fetch(g,t),s=await e.json().catch(()=>({}));if(!e.ok)throw new Error(s.error||`HTTP ${e.status}`);return s}var $=class{constructor({compact:t=!1}={}){this.compact=t,this.hostEl=null,this.runs=[],this.run=null,this.mode="live",this.tab="canvas",this.events=[],this.cursors={},this.selectedAgentId=null,this.selectedFile=null,this.selectedFileContent="",this.showBottom=!t,this.bottomTab="events",this._sse=null,this._lastSeq=0,this._replayIdx=0,this._replayTimer=null,this._launching=!1}mount(t,{runId:e=null}={}){this.hostEl=t,this.render(),this.loadRuns(e)}unmount(){this._closeStream(),this._stopReplay(),this.hostEl=null}_closeStream(){this._sse&&(this._sse.close(),this._sse=null)}_stopReplay(){this._replayTimer&&(clearInterval(this._replayTimer),this._replayTimer=null)}async loadRuns(t=null){var e,s;try{let o=await m("/api/agent-os/runs");this.runs=o.runs||[];let d=t||((e=this.run)==null?void 0:e.runId)||((s=this.runs[0])==null?void 0:s.runId)||null;d?await this.attachRun(d):this.render()}catch{this.render()}}async startRun({goal:t,projectId:e=null,requireApproval:s=!1,mode:o="auto"}){var d,l;if(!t||this._launching)return null;this._launching=!0,this.render();try{let r=(await m("/api/agent-os/runs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({goal:t,project_id:e,require_approval:s,mode:o})})).run;return this.runs.unshift({runId:r.runId,goal:r.goal,status:r.status,projectId:r.projectId,projectName:r.projectName,agentCount:((d=r.agents)==null?void 0:d.length)||0,taskCount:((l=r.tasks)==null?void 0:l.length)||0,createdAt:r.createdAt}),await this.attachRun(r.runId),r}catch(i){return y.emit("toast:show",{message:i.message||"Kh\xF4ng th\u1EC3 kh\u1EDFi ch\u1EA1y \u0111\u1ED9i Agent",type:"error"}),null}finally{this._launching=!1,this.render()}}async attachRun(t){var e,s,o,d;this._closeStream(),this._stopReplay(),this._lastSeq=0,this.events=[],this.cursors={},this.selectedAgentId=null,this.selectedFile=null,this.selectedFileContent="";try{let[l,i]=await Promise.all([m(`/api/agent-os/runs/${encodeURIComponent(t)}`),m(`/api/agent-os/runs/${encodeURIComponent(t)}/events`)]);this.run=l.run,this.mode=l.mode||"replay",this.events=i.events||[],this._replayIdx=this.events.length,this._rebuildCursorsFromEvents(this.events),this._lastSeq=this.events.reduce((r,h)=>Math.max(r,Number(h.sequence||0)),0),(o=(s=(e=this.run)==null?void 0:e.code)==null?void 0:s.files)!=null&&o.length&&this._openCodeFile(this.run.code.files[0].path),this.mode==="live"&&["created","running","paused"].includes((d=this.run)==null?void 0:d.status)&&this._connectStream(t),this.render()}catch(l){y.emit("toast:show",{message:l.message,type:"error"})}}_rebuildCursorsFromEvents(t){let e={};for(let s of t)s.type==="agent.cursor_moved"&&s.agentId&&s.payload&&(e[s.agentId]={...s.payload,timestamp:s.timestamp});this.cursors=e}_connectStream(t){this._closeStream();let e=`/api/agent-os/runs/${encodeURIComponent(t)}/stream?after=${this._lastSeq}`,s=new EventSource(e);this._sse=s,s.addEventListener("agent_event",o=>{try{let d=JSON.parse(o.data),l=Number(d.sequence||0);if(l<=this._lastSeq)return;this._lastSeq=l,this.events.push(d),this.events.length>1500&&this.events.shift(),this._applyLiveEvent(d),this.render()}catch{}}),s.addEventListener("snapshot",o=>{var d,l,i,r;try{this.run=JSON.parse(o.data),["completed","failed","cancelled"].includes((d=this.run)==null?void 0:d.status)&&(this.mode="replay",this._closeStream(),w.loadAll().catch(()=>{})),(r=(i=(l=this.run)==null?void 0:l.code)==null?void 0:i.files)!=null&&r.length&&!this.selectedFile&&this._openCodeFile(this.run.code.files[0].path),this.render()}catch{}}),s.onerror=()=>{this.mode==="live"&&this.run&&["created","running","paused"].includes(this.run.status)&&(s.close(),setTimeout(()=>{var o;this.hostEl&&((o=this.run)==null?void 0:o.runId)===t&&this.mode==="live"&&this._connectStream(t)},1800))}}_applyLiveEvent(t){if(!this.run)return;let e=t.payload||{};if(t.type==="agent.created")this.run.agents.find(s=>s.agentId===e.agentId)||this.run.agents.push(e);else if(t.type==="agent.status_changed"){let s=this.run.agents.find(o=>o.agentId===t.agentId);s&&Object.assign(s,e)}else if(t.type==="task.created")this.run.tasks.find(s=>s.id===e.id)||this.run.tasks.push(e);else if(t.type==="task.updated"||t.type==="task.completed"||t.type==="task.blocked"){let s=this.run.tasks.findIndex(o=>o.id===e.id);s>=0?this.run.tasks[s]=e:this.run.tasks.push(e)}else if(t.type==="agent.cursor_moved"&&t.agentId)this.cursors[t.agentId]={...e,timestamp:t.timestamp};else if(t.type==="canvas.updated"&&e.canvas)this.run.canvas=e.canvas;else if(t.type==="code.diff_created")this.run.code=this.run.code||{files:[],diffs:[]},this.run.code.diffs.push(e),this.run.code.files.find(s=>s.path===e.path)||this.run.code.files.push({path:e.path,size:(e.diff||"").length,leaseOwner:null}),this.selectedFile||this._openCodeFile(e.path);else if(t.type==="browser.screenshot")this.run.browser=this.run.browser||[],this.run.browser.push(e);else if(t.type==="artifact.created")this.run.artifacts=this.run.artifacts||[],this.run.artifacts.push(e);else if(t.type==="approval.requested")this.run.approvals=this.run.approvals||[],this.run.approvals.push({...e,status:"pending"});else if(t.type==="approval.completed"){let s=(this.run.approvals||[]).find(o=>o.id===e.id);s&&(s.status=e.approved?"approved":"rejected")}else t.type==="run.paused"?this.run.status="paused":t.type==="run.resumed"?this.run.status="running":t.type==="run.completed"?(this.run.status="completed",this.run.summary=e.summary||this.run.summary):t.type==="run.failed"?(this.run.status="failed",this.run.error=e.error||this.run.error):t.type==="run.cancelled"&&(this.run.status="cancelled")}async _openCodeFile(t){var e;if(!(!((e=this.run)!=null&&e.runId)||!t)){this.selectedFile=t;try{let s=await m(`/api/agent-os/runs/${encodeURIComponent(this.run.runId)}/files/${encodeURIComponent(t)}`);this.selectedFileContent=s.content||""}catch{this.selectedFileContent=""}this.render()}}async _control(t){var e;if((e=this.run)!=null&&e.runId)try{let s=await m(`/api/agent-os/runs/${encodeURIComponent(this.run.runId)}/control`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:t})});this.run=s.run,this.render()}catch(s){y.emit("toast:show",{message:s.message,type:"error"})}}async _resolveApproval(t,e){var s;if((s=this.run)!=null&&s.runId)try{let o=await m(`/api/agent-os/runs/${encodeURIComponent(this.run.runId)}/approvals/${encodeURIComponent(t)}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({approved:e})});this.run=o.run,this.render()}catch(o){y.emit("toast:show",{message:o.message,type:"error"})}}_renderCursorsForViewport(t){var o;let e=((o=this.run)==null?void 0:o.agents)||[],s=[];for(let d of e){let l=this.cursors[d.agentId];if(!l||l.viewportType!==t)continue;let i=Math.max(2,Math.min(92,Number(l.normX||0)*100)),r=Math.max(2,Math.min(90,Number(l.normY||0)*100));s.push(`
        <button type="button" class="sw-cursor" data-inspect-ag="${n(d.agentId)}"
                style="left:${i.toFixed(1)}%;top:${r.toFixed(1)}%;--sw-c:${n(d.color)};"
                title="${n(d.label)} \xB7 ${n(l.action||"")} (${l.x}, ${l.y})">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--sw-c)" stroke="#fff" stroke-width="1.8">
            <path d="M5 3l14 9-6.5 1.8L9.5 20 5 3z"/>
          </svg>
          <span class="sw-cursor-pill">
            <b>${n(d.label)}</b>
            <span>${n(l.target||l.action||"")}</span>
          </span>
        </button>
      `)}return s.join("")}_renderCanvasTab(){var h;let t=((h=this.run)==null?void 0:h.canvas)||{width:1200,height:760,nodes:[],edges:[],tokens:{}},e=t.nodes||[],s=t.edges||[],o=Object.fromEntries(e.map(c=>[c.id,c])),d=t.width||1200,l=t.height||760,i=s.map(c=>{let p=o[c.from],v=o[c.to];if(!p||!v)return"";let a=(p.x+p.w/2)/d*100,u=(p.y+p.h/2)/l*100,x=(v.x+v.w/2)/d*100,_=(v.y+v.h/2)/l*100;return`<line x1="${a}%" y1="${u}%" x2="${x}%" y2="${_}%" stroke="rgba(100,116,139,0.45)" stroke-width="2" stroke-dasharray="4 3" />`}).join("");return`
      <div class="sw-tokens-bar">${Object.entries(t.tokens||{}).map(([c,p])=>`
      <span class="sw-token-chip">
        ${String(p).startsWith("#")?`<span class="sw-swatch" style="background:${n(p)};"></span>`:""}
        <b>${n(c)}</b>: ${n(p)}
      </span>`).join("")||'<span style="color:var(--text-muted);font-size:12px;">Ch\u01B0a c\xF3 design tokens</span>'}</div>
      <div class="sw-canvas-stage" aria-label="Visual Canvas">
        <svg class="sw-canvas-svg" preserveAspectRatio="none">${i}</svg>
        ${e.map(c=>{let p=(c.x/d*100).toFixed(2),v=(c.y/l*100).toFixed(2),a=(c.w/d*100).toFixed(2),u=Math.max(66,Math.round(c.h/l*440));return`
            <div class="sw-node" style="left:${p}%;top:${v}%;width:${a}%;min-height:${u}px;border-top:3px solid ${n(c.color||"#2463EB")};">
              <div class="sw-node-kind">${n(c.kind)}</div>
              <div class="sw-node-title">${n(c.title)}</div>
              <div class="sw-node-body">${n(c.content)}</div>
            </div>`}).join("")}
        ${this._renderCursorsForViewport("canvas")}
        ${e.length?"":'<div class="sw-empty-center">Ch\u1EDD Architect / Designer Agent t\u1EA1o node tr\xEAn Visual Canvas\u2026</div>'}
      </div>
    `}_renderBrowserTab(){var o,d,l;let t=((o=this.run)==null?void 0:o.browser)||[];if(!t.length)return'<div class="sw-empty-center" style="min-height:280px;">Ch\u1EDD QA & Browser Agent m\u1EDF Playwright Chrome v\xE0 ch\u1EE5p giao di\u1EC7n th\u1EF1c t\u1EBF\u2026</div>';let e=t[t.length-1],s=e.dom||{};return`
      <div class="sw-browser-wrap">
        <div class="sw-browser-bar">
          <div class="ag-win-dots"><span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span></div>
          <div class="sw-browser-url">${n(e.target)} \xB7 ${(d=e.viewport)==null?void 0:d.w}\xD7${(l=e.viewport)==null?void 0:l.h}px</div>
          <span class="mac-badge ${(e.consoleErrors||[]).length?"":"mac-badge-green"}" style="font-size:11px;">
            ${(e.consoleErrors||[]).length} l\u1ED7i console \xB7 ${s.buttons||0} n\xFAt \xB7 ${s.brokenImages||0} \u1EA3nh l\u1ED7i
          </span>
        </div>
        <div class="sw-browser-viewport">
          <img src="${n(e.screenshotUrl)}" alt="Playwright Screenshot" />
          ${this._renderCursorsForViewport("browser")}
        </div>
        ${t.length>1?`
          <div class="sw-shot-strip">
            ${t.map(i=>{var r,h;return`
              <a href="${n(i.screenshotUrl)}" target="_blank" rel="noopener" class="sw-shot-thumb">
                <img src="${n(i.screenshotUrl)}" alt="${n(i.target)}" />
                <span>${(r=i.viewport)==null?void 0:r.w}\xD7${(h=i.viewport)==null?void 0:h.h}</span>
              </a>`}).join("")}
          </div>`:""}
      </div>
    `}_renderCodeTab(){var o,d,l,i;let t=((d=(o=this.run)==null?void 0:o.code)==null?void 0:d.files)||[],s=[...((i=(l=this.run)==null?void 0:l.code)==null?void 0:i.diffs)||[]].reverse().find(r=>r.path===this.selectedFile);return`
      <div class="sw-code-grid">
        <div class="sw-code-tree">
          <div class="sw-subhead">SANDBOX FILES (${t.length})</div>
          ${t.length?t.map(r=>`
            <button type="button" class="sw-file-row ${this.selectedFile===r.path?"active":""}" data-open-code="${n(r.path)}">
              <span>${f("file",13,2)} ${n(r.path)}</span>
              ${r.leaseOwner?'<span class="mac-badge mac-badge-blue" style="font-size:10px;">Lock</span>':`<small>${r.size}B</small>`}
            </button>`).join(""):'<div style="padding:12px;font-size:12px;color:var(--text-muted);">Ch\u01B0a c\xF3 t\u1EC7p m\xE3 ngu\u1ED3n.</div>'}
        </div>
        <div class="sw-code-main">
          ${this.selectedFile?`
            <div class="sw-subhead" style="display:flex;justify-content:space-between;">
              <span>${n(this.selectedFile)}</span>
              ${s?`<span style="color:var(--accent-primary);">Diff d\xF2ng ${s.line} \xB7 ${n(s.operation)}</span>`:""}
            </div>
            <pre class="sw-code-pre">${n(this.selectedFileContent||"(\u0110ang t\u1EA3i n\u1ED9i dung t\u1EC7p\u2026)")}</pre>
            ${s!=null&&s.diff?`
              <div class="sw-subhead" style="margin-top:8px;">UNIFIED DIFF TH\u1EF0C T\u1EBE</div>
              <pre class="sw-diff-pre">${s.diff.split(`
`).map(r=>r.startsWith("+")&&!r.startsWith("+++")?`<span class="diff-add">${n(r)}</span>`:r.startsWith("-")&&!r.startsWith("---")?`<span class="diff-del">${n(r)}</span>`:`<span>${n(r)}</span>`).join(`
`)}</pre>`:""}
          `:'<div class="sw-empty-center" style="min-height:240px;">Ch\u1ECDn 1 t\u1EC7p m\xE3 ngu\u1ED3n \u0111\u1EC3 xem n\u1ED9i dung v\xE0 diff th\u1EF1c t\u1EBF.</div>'}
        </div>
      </div>
    `}_renderOverviewTab(){var o,d,l;let t=((o=this.run)==null?void 0:o.agents)||[],e=((d=this.run)==null?void 0:d.tasks)||[],s=(((l=this.run)==null?void 0:l.approvals)||[]).filter(i=>i.status==="pending");return`
      ${s.length?`
        <div class="sw-approvals">
          ${s.map(i=>`
            <div class="sw-approval-card">
              <div>
                <strong style="font-size:13px;">Y\xEAu c\u1EA7u ph\xEA duy\u1EC7t (${n(i.risk)})</strong>
                <div style="font-size:12.5px;color:var(--text-secondary);">${n(i.title)}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="mac-btn mac-btn-primary" data-approve-id="${n(i.id)}" style="padding:5px 11px;font-size:12px;">Ph\xEA duy\u1EC7t</button>
                <button type="button" class="mac-btn mac-btn-ghost" data-reject-id="${n(i.id)}" style="padding:5px 11px;font-size:12px;">T\u1EEB ch\u1ED1i</button>
              </div>
            </div>`).join("")}
        </div>`:""}

      <div class="sw-subhead">\u0110\u1ED8I AGENT \u0110ANG PH\u1ED0I H\u1EE2P (${t.length})</div>
      <div class="sw-agent-grid">
        ${t.map(i=>`
          <button type="button" class="sw-agent-card ${this.selectedAgentId===i.agentId?"selected":""}" data-inspect-ag="${n(i.agentId)}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;">
                <span style="width:9px;height:9px;border-radius:50%;background:${n(i.color)};"></span>
                ${n(i.label)}
              </span>
              <span class="sw-st-pill ${n((i.status||"").toLowerCase())}">${n(i.status)}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px;text-align:left;">${n(i.lastActivity)}</div>
          </button>`).join("")}
      </div>

      <div class="sw-subhead" style="margin-top:12px;">TASK GRAPH & DEPENDENCIES (${e.length})</div>
      <div class="sw-task-list">
        ${e.map(i=>{var h;let r=t.find(c=>c.agentId===i.agentId);return`
            <div class="sw-task-row ${n(i.status)}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <strong style="font-size:12.5px;">${n(i.title)}</strong>
                <span class="sw-st-pill ${n(i.status)}">${n(i.status)}</span>
              </div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">
                Ph\u1EE5 tr\xE1ch: <b>${n((r==null?void 0:r.label)||i.role)}</b>
                ${(h=i.dependencies)!=null&&h.length?` \xB7 Ph\u1EE5 thu\u1ED9c: ${n(i.dependencies.join(", "))}`:""}
                ${i.retryCount?` \xB7 \u0110\xE3 retry ${i.retryCount} l\u1EA7n`:""}
              </div>
              ${i.outputSummary?`<div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${n(i.outputSummary)}</div>`:""}
              ${i.error?`<div style="font-size:12px;color:#D92D20;margin-top:4px;">L\u1ED7i: ${n(i.error)}</div>`:""}
            </div>`}).join("")}
      </div>
    `}_renderArtifactsTab(){var e;let t=((e=this.run)==null?void 0:e.artifacts)||[];return t.length?`
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;">
        ${t.map(s=>`
          <div class="sx-artifact-card">
            ${s.kind==="image"?`<a href="${n(s.url)}" target="_blank" rel="noopener"><img class="sx-artifact-img" src="${n(s.url)}" alt="${n(s.name)}" /></a>`:""}
            <div class="sx-artifact-meta">
              <div style="min-width:0;"><b>${n(s.name)}</b><small>${n(s.source||"ZEROXAI")}</small></div>
              <a class="btn btn-primary btn-sm" href="${n(s.url)}?download=1" download="${n(s.name)}">T\u1EA3i</a>
            </div>
          </div>`).join("")}
      </div>
    `:'<div class="sw-empty-center" style="min-height:220px;">Ch\u01B0a c\xF3 t\u1EC7p b\xE0n giao n\xE0o \u0111\u01B0\u1EE3c xu\u1EA5t ra.</div>'}_renderReplayTab(){let t=this.events.length,e=this.events.slice(0,this._replayIdx);return`
      <div class="sw-replay-bar">
        <span class="mac-badge" style="background:rgba(245,158,11,0.14);color:#B45309;font-size:11px;">REPLAY MODE \xB7 Persisted History</span>
        <button type="button" class="mac-btn mac-btn-ghost" id="swReplayPlay" style="padding:4px 10px;font-size:12px;">${this._replayTimer?"T\u1EA1m d\u1EEBng":"Ph\xE1t l\u1EA1i"}</button>
        <input type="range" id="swReplaySlider" min="0" max="${t}" value="${this._replayIdx}" style="flex:1;" />
        <span style="font-size:12px;color:var(--text-muted);">${this._replayIdx}/${t} s\u1EF1 ki\u1EC7n</span>
      </div>
      <div class="sw-event-list">
        ${e.slice(-60).reverse().map(s=>`
          <div class="sw-ev-row">
            <span class="sw-ev-seq">#${s.sequence}</span>
            <span class="sw-ev-type">${n(s.type)}</span>
            <span class="sw-ev-ag">${n(s.agentId||"system")}</span>
            <span class="sw-ev-msg">${n(JSON.stringify(s.payload||{}).slice(0,140))}</span>
          </div>`).join("")}
      </div>
    `}_renderInspector(){if(!this.selectedAgentId||!this.run)return"";let t=(this.run.agents||[]).find(s=>s.agentId===this.selectedAgentId);if(!t)return"";let e=this.events.filter(s=>s.agentId===t.agentId).slice(-12).reverse();return`
      <div class="sw-inspector">
        <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:8px;border-bottom:1px solid var(--border-subtle);">
          <span style="display:inline-flex;align-items:center;gap:7px;font-weight:700;font-size:13px;">
            <span style="width:10px;height:10px;border-radius:50%;background:${n(t.color)};"></span>
            ${n(t.label)}
          </span>
          <button type="button" class="mac-icon-btn" id="swCloseInsp" style="width:24px;height:24px;">${f("x",13,2)}</button>
        </div>
        <div class="sw-insp-meta">
          <div><small>Agent ID</small><code>${n(t.agentId)}</code></div>
          <div><small>Vai tr\xF2</small><span>${n(t.role)}</span></div>
          <div><small>Model</small><span>${n(t.model)}</span></div>
          <div><small>Tr\u1EA1ng th\xE1i</small><span class="sw-st-pill ${n((t.status||"").toLowerCase())}">${n(t.status)}</span></div>
          <div><small>T\xE1c v\u1EE5</small><span>${n(t.currentTask||"\u2014")}</span></div>
          <div><small>T\u1EC7p \u0111\xE3 s\u1EEDa</small><span>${n((t.filesModified||[]).join(", ")||"\u2014")}</span></div>
        </div>
        <div class="sw-subhead" style="margin-top:8px;">S\u1EF0 KI\u1EC6N G\u1EA6N NH\u1EA4T (${e.length})</div>
        <div style="display:flex;flex-direction:column;gap:4px;max-height:180px;overflow-y:auto;">
          ${e.map(s=>`<div style="font-size:11px;color:var(--text-secondary);"><b>#${s.sequence} ${n(s.type)}</b></div>`).join("")}
        </div>
      </div>
    `}render(){var s,o,d,l,i,r,h,c,p,v;if(!this.hostEl)return;let t=this.mode==="live"&&["created","running","paused"].includes((s=this.run)==null?void 0:s.status),e=this.events.filter(a=>a.type==="terminal.output");this.hostEl.innerHTML=`
      <div class="sw-shell ${this.compact?"compact":""}">
        <div class="sw-topbar">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <span class="sw-mode-pill ${t?"live":"replay"}">
              <span class="dot"></span>${t?"LIVE EXECUTION":"REPLAY / SNAPSHOT"}
            </span>
            <select id="swRunSelect" class="sx-composer-select" style="max-width:220px;" aria-label="Ch\u1ECDn phi\xEAn th\u1EF1c thi">
              ${this.runs.length?this.runs.map(a=>{var u;return`<option value="${n(a.runId)}" ${a.runId===((u=this.run)==null?void 0:u.runId)?"selected":""}>${n(a.goal.slice(0,42))} (${n(a.status)})</option>`}).join(""):'<option value="">Ch\u01B0a c\xF3 phi\xEAn Agent n\xE0o</option>'}
            </select>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${t?`
              <button type="button" class="mac-btn mac-btn-ghost" id="swPauseBtn" style="padding:4px 9px;font-size:11.5px;">${((o=this.run)==null?void 0:o.status)==="paused"?"Ti\u1EBFp t\u1EE5c":"T\u1EA1m d\u1EEBng"}</button>
              <button type="button" class="mac-btn mac-btn-ghost" id="swCancelBtn" style="padding:4px 9px;font-size:11.5px;color:#D92D20;">D\u1EEBng</button>
            `:""}
            ${this.compact?`<button type="button" class="mac-btn mac-btn-ghost" id="swExpandStudio" title="M\u1EDF to\xE0n m\xE0n h\xECnh Agent Studio" style="padding:4px 9px;font-size:11.5px;">${f("external",12,2)} Agent Studio</button>`:""}
          </div>
        </div>

        <div class="sw-tabbar">
          ${[["overview","Overview"],["canvas","Canvas"],["browser","Browser"],["code","Code"],["artifacts","Artifacts"],["replay","Replay"]].map(([a,u])=>`<button type="button" class="sw-tab ${this.tab===a?"active":""}" data-sw-tab="${a}">${u}</button>`).join("")}
        </div>

        <div class="sw-main-row">
          <div class="sw-viewport">
            ${this.run?this.tab==="overview"?this._renderOverviewTab():this.tab==="canvas"?this._renderCanvasTab():this.tab==="browser"?this._renderBrowserTab():this.tab==="code"?this._renderCodeTab():this.tab==="artifacts"?this._renderArtifactsTab():this._renderReplayTab():`<div class="sw-empty-center" style="min-height:280px;flex-direction:column;gap:8px;">
                   <strong style="font-size:14px;">ZEROXAI Hybrid Multi-Agent Workspace</strong>
                   <span style="font-size:12.5px;color:var(--text-secondary);max-width:360px;text-align:center;">
                     Giao m\u1ED9t m\u1EE5c ti\xEAu d\u1EF1 \xE1n (v\xED d\u1EE5: <em>"X\xE2y d\u1EF1ng website qu\u1EA3n l\xFD ti\u1EBFn \u0111\u1ED9 d\u1EF1 \xE1n"</em>) \u0111\u1EC3 \u0111\u1ED9i Architect, PM, Designer, Frontend, Backend v\xE0 QA Browser t\u1EF1 ph\u1ED1i h\u1EE3p th\u1EF1c thi tr\u1EF1c ti\u1EBFp.
                   </span>
                 </div>`}
          </div>
          ${this._renderInspector()}
        </div>

        ${this.run?`
          <div class="sw-bottom ${this.showBottom?"open":""}">
            <div class="sw-bottom-head">
              <div style="display:flex;gap:8px;">
                <button type="button" class="sw-btab ${this.bottomTab==="events"?"active":""}" data-btab="events">Events (${this.events.length})</button>
                <button type="button" class="sw-btab ${this.bottomTab==="terminal"?"active":""}" data-btab="terminal">Terminal & QA (${e.length})</button>
              </div>
              <button type="button" class="mac-icon-btn" id="swToggleBottom" style="width:22px;height:22px;" title="Thu g\u1ECDn / M\u1EDF r\u1ED9ng">${this.showBottom?"\u25BE":"\u25B4"}</button>
            </div>
            ${this.showBottom?`
              <div class="sw-bottom-body">
                ${this.bottomTab==="terminal"?e.length?e.map(a=>{var u;return`<pre style="font-size:11.5px;margin:0;white-space:pre-wrap;">${n(((u=a.payload)==null?void 0:u.output)||"")}</pre>`}).join(""):'<div style="font-size:12px;color:var(--text-muted);">Ch\u01B0a c\xF3 log terminal.</div>':this.events.slice(-25).reverse().map(a=>`
                      <div class="sw-ev-row">
                        <span class="sw-ev-seq">#${a.sequence}</span>
                        <span class="sw-ev-type">${n(a.type)}</span>
                        <span class="sw-ev-ag">${n(a.agentId||"supervisor")}</span>
                      </div>`).join("")}
              </div>`:""}
          </div>`:""}
      </div>
    `,(d=this.hostEl.querySelector("#swRunSelect"))==null||d.addEventListener("change",a=>{a.target.value&&this.attachRun(a.target.value)}),(l=this.hostEl.querySelector("#swExpandStudio"))==null||l.addEventListener("click",()=>{var a;(a=this.run)!=null&&a.runId&&sessionStorage.setItem("zeroxai_studio_run",this.run.runId),b.navigate("/agent-studio")}),(i=this.hostEl.querySelector("#swPauseBtn"))==null||i.addEventListener("click",()=>{var a;this._control(((a=this.run)==null?void 0:a.status)==="paused"?"resume":"pause")}),(r=this.hostEl.querySelector("#swCancelBtn"))==null||r.addEventListener("click",()=>this._control("cancel")),this.hostEl.querySelectorAll("[data-sw-tab]").forEach(a=>{a.addEventListener("click",()=>{this.tab=a.dataset.swTab,this.render()})}),this.hostEl.querySelectorAll("[data-inspect-ag]").forEach(a=>{a.addEventListener("click",()=>{this.selectedAgentId=a.dataset.inspectAg,this.render()})}),(h=this.hostEl.querySelector("#swCloseInsp"))==null||h.addEventListener("click",()=>{this.selectedAgentId=null,this.render()}),this.hostEl.querySelectorAll("[data-open-code]").forEach(a=>{a.addEventListener("click",()=>this._openCodeFile(a.dataset.openCode))}),this.hostEl.querySelectorAll("[data-approve-id]").forEach(a=>{a.addEventListener("click",()=>this._resolveApproval(a.dataset.approveId,!0))}),this.hostEl.querySelectorAll("[data-reject-id]").forEach(a=>{a.addEventListener("click",()=>this._resolveApproval(a.dataset.rejectId,!1))}),(c=this.hostEl.querySelector("#swToggleBottom"))==null||c.addEventListener("click",()=>{this.showBottom=!this.showBottom,this.render()}),this.hostEl.querySelectorAll("[data-btab]").forEach(a=>{a.addEventListener("click",()=>{this.bottomTab=a.dataset.btab,this.showBottom=!0,this.render()})}),(p=this.hostEl.querySelector("#swReplaySlider"))==null||p.addEventListener("input",a=>{this._stopReplay(),this._replayIdx=Number(a.target.value),this._rebuildCursorsFromEvents(this.events.slice(0,this._replayIdx)),this.render()}),(v=this.hostEl.querySelector("#swReplayPlay"))==null||v.addEventListener("click",()=>{if(this._replayTimer){this._stopReplay(),this.render();return}this._replayIdx>=this.events.length&&(this._replayIdx=0),this._replayTimer=setInterval(()=>{if(this._replayIdx>=this.events.length){this._stopReplay(),this.render();return}this._replayIdx+=1,this._rebuildCursorsFromEvents(this.events.slice(0,this._replayIdx)),this.render()},260),this.render()})}};export{$ as a};
