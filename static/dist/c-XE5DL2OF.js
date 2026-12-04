import{a as F}from"./c-ACOCB25U.js";import{a as b}from"./c-7SQBCFL7.js";import{a as O}from"./c-MSZIOSMT.js";import{a as q}from"./c-4YVHA6KW.js";import"./c-M523RBZI.js";import"./c-UYIBINFJ.js";import{a as w}from"./c-2WLMTMHD.js";import{a as h}from"./c-3VUM7IAM.js";var $=a=>String(a||"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]),dt="zeroxai_live_stage_v1",H=class{constructor(){this.enabled=localStorage.getItem(dt)!=="0",this.windows=new Map,this.hostEl=null,this._timers=new Map,this._jobPolls=new Map}setEnabled(s){this.enabled=!!s,localStorage.setItem(dt,this.enabled?"1":"0"),this.render()}attach(s){this.hostEl=s,this.render()}clear(){this._timers.forEach(s=>s.forEach(clearTimeout)),this._timers.clear(),this._jobPolls.forEach(s=>clearInterval(s)),this._jobPolls.clear(),this.windows.clear(),this.render()}openWindow(s){let e=s.id||`win_${Date.now()}`,i=s.args&&Object.keys(s.args).length?Object.entries(s.args).filter(([,r])=>r!=null&&r!=="").map(([r,o])=>`${r}: ${typeof o=="object"?JSON.stringify(o):o}`).join(" \xB7 ").slice(0,96):"T\u1EF1 \u0111\u1ED9ng theo ng\u1EEF c\u1EA3nh";this.windows.set(e,{id:e,module_id:s.module_id||"chat",name:s.name||"ZEROXAI Agent",color:s.color||"#2463EB",route:s.route||"/",tool:s.tool||"",argsText:i,step:s.step||1,total:s.total||1,status:"running",activeSlot:"input",cursorLabel:"Kh\u1EDFi \u0111\u1ED9ng\u2026",summary:"",outputPreview:"",artifacts:[],liveJob:null,livePct:null,liveMsg:"",baSplit:50,queueDelay:0}),this.render()}queueCursorAction(s){let e=this.windows.get(s.id);if(!e)return;let i=e.queueDelay;e.queueDelay+=340;let r=setTimeout(()=>{let d=this.windows.get(s.id);d&&(d.activeSlot=s.target||"run",d.cursorLabel=s.label||"",d.queueDelay=Math.max(0,d.queueDelay-340),this._moveCursorToSlot(s.id,d.activeSlot,d.cursorLabel,s.action==="click"||s.action==="process"))},i),o=this._timers.get(s.id)||[];o.push(r),this._timers.set(s.id,o)}addArtifact(s,e){let i=this.windows.get(s);!i||!e||(i.artifacts.push(e),this.render())}updateProgress(s,e){let i=this.windows.get(s);i&&(e!=null&&e.live_job&&(i.liveJob=e.live_job,this._startJobPoll(s,e.live_job)),typeof(e==null?void 0:e.progress)=="number"&&(i.livePct=e.progress),e!=null&&e.message&&(i.liveMsg=e.message),this.render())}_startJobPoll(s,e){if(!(e!=null&&e.poll_url)||this._jobPolls.has(s))return;let i=async()=>{let r=this.windows.get(s);if(!r){clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s);return}try{let o=await fetch(e.poll_url);if(!o.ok)return;let d=await o.json(),n=d.job||d;r.livePct=Math.round(Number(n.progress||0)),r.liveMsg=n.message||n.stage||n.status||"",n.status==="completed"?(r.status="done",r.livePct=100,clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s)):(n.status==="failed"||n.status==="cancelled")&&(r.status="error",clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s)),this.render()}catch{}};i(),this._jobPolls.set(s,setInterval(i,1600))}finishWindow(s){let e=this.windows.get(s.id);if(e){if(s.live_job){e.liveJob=s.live_job,e.status="running",e.summary=s.summary||"",e.activeSlot="run",e.cursorLabel="\u0110ang x\u1EED l\xFD GPU\u2026",this._startJobPoll(s.id,s.live_job),this.render();return}e.status=s.ok?"done":"error",e.summary=s.summary||"",e.outputPreview=s.output_preview||"",e.activeSlot="output",e.cursorLabel=s.ok?"Ho\xE0n t\u1EA5t":"L\u1ED7i",this.render()}}_moveCursorToSlot(s,e,i,r){if(!this.hostEl)return;let o=this.hostEl.querySelector(`[data-ag-win="${CSS.escape(s)}"]`);if(!o)return;let d=o.querySelector(".ag-win-body"),n=o.querySelector(`[data-slot="${CSS.escape(e)}"]`),v=o.querySelector(".ag-cursor");if(!d||!n||!v)return;o.querySelectorAll("[data-slot]").forEach(T=>T.classList.toggle("ag-slot-active",T===n));let S=v.querySelector(".ag-cursor-label");S&&i&&(S.textContent=i);let x=d.getBoundingClientRect(),_=n.getBoundingClientRect(),y=Math.min(v.offsetWidth||185,x.width-16),f=Math.max(10,x.width-y-10),u=Math.max(10,Math.min(f,_.left-x.left+Math.min(_.width*.35,72))),k=Math.max(10,_.top-x.top+_.height*.45);v.style.transform=`translate3d(${Math.round(u)}px, ${Math.round(k)}px, 0)`,r&&(v.classList.remove("clicking"),v.offsetWidth,v.classList.add("clicking"))}_renderArtifact(s,e){var i;if(e.kind==="image"&&e.before_url){let r=(i=s.baSplit)!=null?i:50;return`
        <div class="ag-ba-wrap" data-ba-win="${$(s.id)}">
          <img class="ag-ba-img" src="${$(e.url)}" alt="Sau" />
          <div class="ag-ba-before" style="clip-path:inset(0 ${100-r}% 0 0);">
            <img class="ag-ba-img" src="${$(e.before_url)}" alt="Tr\u01B0\u1EDBc" />
          </div>
          <div class="ag-ba-line" style="left:${r}%;"></div>
          <span class="ag-ba-tag left">Tr\u01B0\u1EDBc</span>
          <span class="ag-ba-tag right">Sau</span>
          <input type="range" class="ag-ba-range" min="0" max="100" value="${r}" data-ba-slider="${$(s.id)}" aria-label="So s\xE1nh tr\u01B0\u1EDBc v\xE0 sau" />
        </div>`}return e.kind==="image"?`<div class="ag-mini-art"><img src="${$(e.url)}" alt="${$(e.name)}" /><span>${$(e.name)}</span></div>`:e.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(e.name||"")?`
        <div class="ag-mini-art" style="flex-direction:column;align-items:stretch;">
          <span style="font-size:11px;font-weight:600;">${$(e.name)}</span>
          <audio controls src="${$(e.url)}" style="width:100%;height:28px;"></audio>
        </div>`:`<div class="ag-mini-art"><a href="${$(e.url)}" target="_blank" rel="noopener" style="color:var(--accent-blue);text-decoration:none;">${$(e.name)}</a></div>`}render(){var e;if(!this.hostEl)return;if(!this.enabled||!this.windows.size){this.hostEl.style.display="none",this.hostEl.innerHTML="";return}this.hostEl.style.display="flex";let s=Array.from(this.windows.values());this.hostEl.innerHTML=`
      <div class="ag-stage-head">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;">
          ${h("grid",14,2)} Live Agent Windows (${s.length})
        </span>
        <button type="button" class="mac-icon-btn" id="agStageClear" style="width:24px;height:24px;" title="\u0110\xF3ng t\u1EA5t c\u1EA3 c\u1EEDa s\u1ED5 AI">
          ${h("x",13,2)}
        </button>
      </div>
      <div class="ag-stage-list">
        ${s.map(i=>`
          <div class="ag-win ${i.status}" data-ag-win="${$(i.id)}" style="--ag-color:${$(i.color)};">
            <div class="ag-win-bar">
              <div class="ag-win-dots">
                <span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span>
              </div>
              <div class="ag-win-title">
                <span class="ag-badge-dot"></span>
                <span>${$(i.name)}</span>
                <span class="ag-win-step">${i.step}/${i.total}</span>
              </div>
              <div class="ag-win-actions">
                <button type="button" class="ag-win-btn" data-ag-open="${$(i.route)}" title="M\u1EDF to\xE0n m\xE0n h\xECnh ${$(i.name)}">${h("external",12,2)}</button>
                <button type="button" class="ag-win-btn" data-ag-close="${$(i.id)}" title="\u0110\xF3ng c\u1EEDa s\u1ED5">${h("x",12,2)}</button>
              </div>
            </div>

            <div class="ag-win-body">
              <div class="ag-slot ${i.activeSlot==="input"?"ag-slot-active":""}" data-slot="input">
                <small>01 \xB7 \u0110\u1EA6U V\xC0O</small>
                <div>${$(i.tool)}</div>
              </div>
              <div class="ag-slot ${i.activeSlot==="config"?"ag-slot-active":""}" data-slot="config">
                <small>02 \xB7 THAM S\u1ED0</small>
                <div>${$(i.argsText)}</div>
              </div>
              <div class="ag-slot ${i.activeSlot==="run"?"ag-slot-active":""}" data-slot="run">
                <small style="display:flex;justify-content:space-between;">
                  <span>03 \xB7 TH\u1EF0C THI</span>
                  ${i.livePct!==null?`<span class="ag-live-pct">${i.livePct}%</span>`:""}
                </small>
                ${i.livePct!==null?`<div class="ag-run-bar"><div class="ag-run-fill real" style="width:${Math.max(4,Math.min(100,i.livePct))}%;"></div></div>
                     ${i.liveMsg?`<div style="font-size:10.5px;color:var(--text-tertiary);margin-top:3px;">${$(i.liveMsg)}</div>`:""}`:`<div class="ag-run-bar"><div class="ag-run-fill ${i.status==="running"?"running":"done"}"></div></div>`}
              </div>
              <div class="ag-slot ${i.activeSlot==="output"?"ag-slot-active":""}" data-slot="output">
                <small>04 \xB7 K\u1EBET QU\u1EA2</small>
                ${i.artifacts.length?i.artifacts.map(r=>this._renderArtifact(i,r)).join(""):`<div>${$(i.summary||i.outputPreview||(i.status==="running"?"\u0110ang ch\u1EDD k\u1EBFt qu\u1EA3\u2026":"\u2014"))}</div>`}
              </div>

              <!-- Virtual AI Cursor (pointer-events: none, GPU transform) -->
              <div class="ag-cursor ${i.status!=="running"?"idle":""}" aria-hidden="true">
                <svg class="ag-cursor-svg" width="18" height="18" viewBox="0 0 24 24" fill="var(--ag-color)" stroke="#FFFFFF" stroke-width="1.8">
                  <path d="M5 3l14 9-6.5 1.8L9.5 20 5 3z"/>
                </svg>
                <span class="ag-cursor-ripple"></span>
                <span class="ag-cursor-tag">
                  <b>${$(i.name)}</b>
                  <span class="ag-cursor-label">${$(i.cursorLabel)}</span>
                </span>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    `,(e=this.hostEl.querySelector("#agStageClear"))==null||e.addEventListener("click",()=>this.clear()),this.hostEl.querySelectorAll("[data-ag-open]").forEach(i=>{i.onclick=()=>O.navigate(i.dataset.agOpen)}),this.hostEl.querySelectorAll("[data-ag-close]").forEach(i=>{i.onclick=()=>{let r=i.dataset.agClose;this._jobPolls.has(r)&&(clearInterval(this._jobPolls.get(r)),this._jobPolls.delete(r)),this.windows.delete(r),this.render()}}),this.hostEl.querySelectorAll("[data-ba-slider]").forEach(i=>{i.addEventListener("input",()=>{let r=i.dataset.baSlider,o=Number(i.value),d=this.windows.get(r);d&&(d.baSplit=o);let n=i.closest(".ag-ba-wrap"),v=n==null?void 0:n.querySelector(".ag-ba-before"),S=n==null?void 0:n.querySelector(".ag-ba-line");v&&(v.style.clipPath=`inset(0 ${100-o}% 0 0)`),S&&(S.style.left=`${o}%`)})}),requestAnimationFrame(()=>{s.forEach(i=>this._moveCursorToSlot(i.id,i.activeSlot,i.cursorLabel,!1))})}},E=new H;window.agentStage=E;var A=a=>String(a||"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]);async function M(a,s={}){let e=await fetch(a,s),i=await e.json().catch(()=>({}));if(!e.ok)throw new Error(i.error||`HTTP ${e.status}`);return i}var N=class{constructor(){this._el=null,this._tab="memory",this._memories=[],this._skills=[],this._automations=[],this._loading=!1}async open(s="memory"){this._tab=s,this._el||(this._el=document.createElement("div"),this._el.className="zs-modal-backdrop",this._el.addEventListener("click",e=>{e.target===this._el&&this.close()}),document.body.appendChild(this._el)),this._render(),await this._loadCurrent()}close(){this._el&&(this._el.remove(),this._el=null)}async _loadCurrent(){this._loading=!0,this._render();try{if(this._tab==="memory"){let s=await M("/api/workspace/memory");this._memories=s.memories||[]}else if(this._tab==="skills"){let s=await M("/api/workspace/skills");this._skills=s.skills||[]}else{let s=await M("/api/workspace/automations");this._automations=s.automations||[]}}catch(s){w.emit("toast:show",{message:s.message,type:"error"})}finally{this._loading=!1,this._render()}}_renderBody(){return this._loading?'<div style="padding:28px;text-align:center;color:var(--text-muted);font-size:13px;">\u0110ang t\u1EA3i d\u1EEF li\u1EC7u\u2026</div>':this._tab==="memory"?`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          ZEROXAI t\u1EF1 \u0111\u1ED9ng ghi nh\u1EDB khi b\u1EA1n nh\u1EAFn <em>"H\xE3y nh\u1EDB..."</em> ho\u1EB7c b\u1EA1n c\xF3 th\u1EC3 th\xEAm tr\u1EF1c ti\u1EBFp b\xEAn d\u01B0\u1EDBi. B\u1ED9 nh\u1EDB n\xE0y \u0111i theo b\u1EA1n \u1EDF m\u1ECDi cu\u1ED9c tr\xF2 chuy\u1EC7n.
        </div>
        <form id="zsMemForm" class="zs-form-row">
          <input class="zs-input" id="zsMemText" placeholder="V\xED d\u1EE5: C\xF4ng ty t\xF4i l\xE0 ABC, b\xE1o c\xE1o lu\xF4n d\xF9ng \u0111\u01A1n v\u1ECB VN\u0110 v\xE0 gi\u1ECDng v\u0103n s\xFAc t\xEDch\u2026" required />
          <button type="submit" class="mac-btn mac-btn-primary">L\u01B0u ghi nh\u1EDB</button>
        </form>
        ${this._memories.length?this._memories.map(e=>`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;">${A(e.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${e.source==="chat"?"T\u1EF1 h\u1ECDc t\u1EEB Chat":"Th\xEAm th\u1EE7 c\xF4ng"}</div>
            </div>
            <button type="button" class="mac-icon-btn" data-del-mem="${A(e.id)}" title="X\xF3a ghi nh\u1EDB">${h("trash",14,1.8)}</button>
          </div>
        `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c ghi nh\u1EDB n\xE0o.</div>'}
      `:this._tab==="skills"?`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          M\u1ED7i Skill l\xE0 m\u1ED9t quy tr\xECnh chu\u1EA9n (<code>skills/*/SKILL.md</code>) d\u1EA1y ZEROXAI c\xE1ch ph\u1ED1i h\u1EE3p c\xF4ng c\u1EE5 theo chuy\xEAn m\xF4n ri\xEAng c\u1EE7a b\u1EA1n.
        </div>
        <form id="zsSkillForm" style="display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px;border:1px solid var(--border-primary);background:var(--bg-surface-secondary);">
          <div class="zs-form-row">
            <input class="zs-input" id="zsSkName" placeholder="T\xEAn k\u1EF9 n\u0103ng (vd: Ph\xE2n t\xEDch h\u1EE3p \u0111\u1ED3ng x\xE2y d\u1EF1ng)" required />
            <input class="zs-input" id="zsSkTriggers" placeholder="T\u1EEB kh\xF3a k\xEDch ho\u1EA1t, c\xE1ch nhau d\u1EA5u ph\u1EA9y (vd: h\u1EE3p \u0111\u1ED3ng, nghi\u1EC7m thu)" />
          </div>
          <input class="zs-input" id="zsSkDesc" placeholder="M\xF4 t\u1EA3 ng\u1EAFn g\u1ECDn k\u1EF9 n\u0103ng n\xE0y l\xE0m g\xEC" />
          <textarea class="zs-textarea" id="zsSkBody" placeholder="H\u01B0\u1EDBng d\u1EABn c\xE1c b\u01B0\u1EDBc \u0111\u1EC3 ZEROXAI th\u1EF1c hi\u1EC7n khi k\xEDch ho\u1EA1t k\u1EF9 n\u0103ng n\xE0y\u2026" required></textarea>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="mac-btn mac-btn-primary">+ T\u1EA1o / C\u1EADp nh\u1EADt Skill</button>
          </div>
        </form>
        ${this._skills.map(e=>{var i;return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;">
                <strong style="font-size:13.5px;">${A(e.name)}</strong>
                <span class="mac-badge ${e.enabled?"mac-badge-green":""}" style="font-size:10.5px;">${e.enabled?"\u0110ang b\u1EADt":"\u0110ang t\u1EAFt"}</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${A(e.description||e.instructions.slice(0,140))}</div>
              ${(i=e.triggers)!=null&&i.length?`<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">T\u1EEB kh\xF3a: ${A(e.triggers.join(", "))}</div>`:""}
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-sk="${A(e.id)}" data-next-en="${e.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${e.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-sk="${A(e.id)}" title="X\xF3a skill">${h("trash",14,1.8)}</button>
            </div>
          </div>
        `}).join("")}
      `:`
      <div style="font-size:12.5px;color:var(--text-secondary);">
        \u0110\u1EB7t l\u1ECBch \u0111\u1EC3 ZEROXAI t\u1EF1 \u0111\u1ED9ng ch\u1EA1y nghi\xEAn c\u1EE9u, t\u1ED5ng h\u1EE3p tin t\u1EE9c ho\u1EB7c xu\u1EA5t b\xE1o c\xE1o v\xE0 l\u01B0u k\u1EBFt qu\u1EA3 th\xE0nh cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi.
      </div>
      <form id="zsAutoForm" style="display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px;border:1px solid var(--border-primary);background:var(--bg-surface-secondary);">
        <div class="zs-form-row">
          <input class="zs-input" id="zsAutoName" placeholder="T\xEAn l\u1ECBch (vd: \u0110i\u1EC3m tin s\xE1ng 8h)" required />
          <select class="zs-input" id="zsAutoType" style="max-width:140px;">
            <option value="daily">H\u1EB1ng ng\xE0y</option>
            <option value="interval">M\u1ED7i N ph\xFAt</option>
          </select>
          <input class="zs-input" id="zsAutoTime" value="08:00" placeholder="08:00" style="max-width:100px;" />
          <select class="zs-input" id="zsAutoProj" style="max-width:180px;">
            <option value="">Kh\xF4ng g\u1EAFn d\u1EF1 \xE1n</option>
            ${(b.projects||[]).map(e=>`<option value="${A(e.id)}">${A(e.name)}</option>`).join("")}
          </select>
        </div>
        <textarea class="zs-textarea" id="zsAutoPrompt" placeholder="L\u1EC7nh giao cho ZEROXAI (vd: T\xECm ki\u1EBFm tr\xEAn m\u1EA1ng tin t\u1EE9c c\xF4ng ngh\u1EC7 AI m\u1EDBi nh\u1EA5t h\xF4m nay r\u1ED3i t\xF3m t\u1EAFt 5 \xFD ch\xEDnh)" required></textarea>
        <div style="display:flex;justify-content:flex-end;">
          <button type="submit" class="mac-btn mac-btn-primary">+ T\u1EA1o l\u1ECBch t\u1EF1 \u0111\u1ED9ng</button>
        </div>
      </form>
      ${this._automations.length?this._automations.map(e=>`
        <div class="zs-card">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${A(e.name)}</strong>
              <span class="mac-badge ${e.enabled?"mac-badge-blue":""}" style="font-size:10.5px;">
                ${e.schedule_type==="daily"?`H\u1EB1ng ng\xE0y ${A(e.time_hhmm)}`:`M\u1ED7i ${e.interval_minutes} ph\xFAt`}
              </span>
              ${e.last_status?`<span class="mac-badge ${e.last_status==="ok"?"mac-badge-green":""}" style="font-size:10.5px;">L\u1EA7n cu\u1ED1i: ${e.last_status==="ok"?"Th\xE0nh c\xF4ng":"L\u1ED7i"}</span>`:""}
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${A(e.prompt)}</div>
            ${e.last_summary?`<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">K\u1EBFt qu\u1EA3 g\u1EA7n nh\u1EA5t: ${A(e.last_summary)}</div>`:""}
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="mac-btn mac-btn-ghost" data-run-auto="${A(e.id)}" style="font-size:12px;padding:5px 9px;">Ch\u1EA1y ngay</button>
            <button type="button" class="mac-btn mac-btn-ghost" data-toggle-auto="${A(e.id)}" data-next-en="${e.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${e.enabled?"T\u1EAFt":"B\u1EADt"}</button>
            <button type="button" class="mac-icon-btn" data-del-auto="${A(e.id)}" title="X\xF3a l\u1ECBch">${h("trash",14,1.8)}</button>
          </div>
        </div>
      `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 t\u1EF1 \u0111\u1ED9ng n\xE0o.</div>'}
    `}_render(){var s,e,i,r;this._el&&(this._el.innerHTML=`
      <div class="zs-modal" role="dialog" aria-label="ZEROXAI Brain Studio">
        <div class="zs-modal-head">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <strong style="font-size:14.5px;">ZEROXAI Brain Studio</strong>
            <div class="zs-tabs">
              <button type="button" class="zs-tab ${this._tab==="memory"?"active":""}" data-zs-tab="memory">B\u1ED9 nh\u1EDB (Memory)</button>
              <button type="button" class="zs-tab ${this._tab==="skills"?"active":""}" data-zs-tab="skills">Skill Studio</button>
              <button type="button" class="zs-tab ${this._tab==="automations"?"active":""}" data-zs-tab="automations">L\u1ECBch t\u1EF1 \u0111\u1ED9ng</button>
            </div>
          </div>
          <button type="button" class="mac-icon-btn" id="zsCloseBtn" title="\u0110\xF3ng">${h("x",15,2)}</button>
        </div>
        <div class="zs-modal-body">${this._renderBody()}</div>
      </div>
    `,(s=this._el.querySelector("#zsCloseBtn"))==null||s.addEventListener("click",()=>this.close()),this._el.querySelectorAll("[data-zs-tab]").forEach(o=>{o.addEventListener("click",()=>{this._tab=o.dataset.zsTab,this._loadCurrent()})}),(e=this._el.querySelector("#zsMemForm"))==null||e.addEventListener("submit",async o=>{var n,v;o.preventDefault();let d=(v=(n=this._el.querySelector("#zsMemText"))==null?void 0:n.value)==null?void 0:v.trim();if(d)try{await M("/api/workspace/memory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:d})}),w.emit("toast:show",{message:"\u0110\xE3 l\u01B0u v\xE0o ZEROXAI Memory",type:"success"}),await this._loadCurrent()}catch(S){w.emit("toast:show",{message:S.message,type:"error"})}}),this._el.querySelectorAll("[data-del-mem]").forEach(o=>{o.addEventListener("click",async()=>{await M(`/api/workspace/memory/${encodeURIComponent(o.dataset.delMem)}`,{method:"DELETE"}),await this._loadCurrent()})}),(i=this._el.querySelector("#zsSkillForm"))==null||i.addEventListener("submit",async o=>{var x,_,y,f,u,k,T,m;o.preventDefault();let d=(_=(x=this._el.querySelector("#zsSkName"))==null?void 0:x.value)==null?void 0:_.trim(),n=((f=(y=this._el.querySelector("#zsSkTriggers"))==null?void 0:y.value)==null?void 0:f.trim())||"",v=((k=(u=this._el.querySelector("#zsSkDesc"))==null?void 0:u.value)==null?void 0:k.trim())||"",S=(m=(T=this._el.querySelector("#zsSkBody"))==null?void 0:T.value)==null?void 0:m.trim();if(!(!d||!S))try{await M("/api/workspace/skills",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:d,triggers:n,description:v,instructions:S})}),w.emit("toast:show",{message:`\u0110\xE3 l\u01B0u Skill "${d}"`,type:"success"}),await this._loadCurrent()}catch(C){w.emit("toast:show",{message:C.message,type:"error"})}}),this._el.querySelectorAll("[data-toggle-sk]").forEach(o=>{o.addEventListener("click",async()=>{await M(`/api/workspace/skills/${encodeURIComponent(o.dataset.toggleSk)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:o.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-sk]").forEach(o=>{o.addEventListener("click",async()=>{await M(`/api/workspace/skills/${encodeURIComponent(o.dataset.delSk)}`,{method:"DELETE"}),await this._loadCurrent()})}),(r=this._el.querySelector("#zsAutoForm"))==null||r.addEventListener("submit",async o=>{var _,y,f,u,k,T,m,C;o.preventDefault();let d=(y=(_=this._el.querySelector("#zsAutoName"))==null?void 0:_.value)==null?void 0:y.trim(),n=((f=this._el.querySelector("#zsAutoType"))==null?void 0:f.value)||"daily",v=((k=(u=this._el.querySelector("#zsAutoTime"))==null?void 0:u.value)==null?void 0:k.trim())||"08:00",S=((T=this._el.querySelector("#zsAutoProj"))==null?void 0:T.value)||null,x=(C=(m=this._el.querySelector("#zsAutoPrompt"))==null?void 0:m.value)==null?void 0:C.trim();if(!(!d||!x))try{await M("/api/workspace/automations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:d,prompt:x,schedule_type:n,time_hhmm:n==="daily"?v:"08:00",interval_minutes:n==="interval"&&parseInt(v,10)||60,project_id:S})}),w.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o l\u1ECBch "${d}"`,type:"success"}),await this._loadCurrent()}catch(R){w.emit("toast:show",{message:R.message,type:"error"})}}),this._el.querySelectorAll("[data-run-auto]").forEach(o=>{o.addEventListener("click",async()=>{o.disabled=!0,o.textContent="\u0110ang ch\u1EA1y\u2026";try{await M(`/api/workspace/automations/${encodeURIComponent(o.dataset.runAuto)}/run`,{method:"POST"}),w.emit("toast:show",{message:"\u0110\xE3 ch\u1EA1y xong l\u1ECBch t\u1EF1 \u0111\u1ED9ng \u2014 k\u1EBFt qu\u1EA3 \u0111\xE3 l\u01B0u v\xE0o Chat!",type:"success"}),b.loadAll().catch(()=>{}),await this._loadCurrent()}catch(d){w.emit("toast:show",{message:d.message,type:"error"}),o.disabled=!1,o.textContent="Ch\u1EA1y ngay"}})}),this._el.querySelectorAll("[data-toggle-auto]").forEach(o=>{o.addEventListener("click",async()=>{await M(`/api/workspace/automations/${encodeURIComponent(o.dataset.toggleAuto)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:o.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-auto]").forEach(o=>{o.addEventListener("click",async()=>{await M(`/api/workspace/automations/${encodeURIComponent(o.dataset.delAuto)}`,{method:"DELETE"}),await this._loadCurrent()})}))}},ht=new N;var c=a=>String(a!=null?a:"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]);function D(a){let s=String(a!=null?a:"").replace(/\r\n/g,`
`).trim();if(!s)return"";let e=[],i=s.replace(/```(\w*)\n([\s\S]*?)```/g,(x,_,y)=>{let f=e.length;return e.push(`<pre><code>${c(y.trimEnd())}</code></pre>`),`@@CODEBLOCK_${f}@@`}),r=x=>c(x).replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*(?!\*)/g,"$1<em>$2</em>"),o=i.split(`
`),d=[],n=!1,v=!1,S=()=>{n&&(d.push("</ul>"),n=!1),v&&(d.push("</ol>"),v=!1)};for(let x of o){let _=x.trim();if(!_){S();continue}let y=_.match(/^@@CODEBLOCK_(\d+)@@$/);if(y){S(),d.push(e[Number(y[1])]);continue}let f=_.match(/^(\d+)\.\s+(.+)$/);if(f){n&&(d.push("</ul>"),n=!1),v||(d.push(`<ol start="${f[1]}">`),v=!0),d.push(`<li>${r(f[2])}</li>`);continue}let u=_.match(/^[-*•]\s+(.+)$/);if(u){v&&(d.push("</ol>"),v=!1),n||(d.push("<ul>"),n=!0),d.push(`<li>${r(u[1])}</li>`);continue}S();let k=_.match(/^#{1,4}\s+(.+)$/);k?d.push(`<p><strong>${r(k[1])}</strong></p>`):d.push(`<p>${r(_)}</p>`)}return S(),d.join("")}var Tt={id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5",status:"active",_activeId:null,_search:"",_sending:!1,_sendingTarget:null,_pendingUserMsg:null,_liveSteps:[],_streamText:"",_abortCtrl:null,_swarmOpen:!1,_swarmMode:!1,_swarm:null,_attachments:[],_collapsedProjects:new Set,_expandedFileFolders:new Set,_movingConvId:null,_liveJobStates:{},_liveJobTimers:{},_unsub:null,async render(a){var i;this.unmount(a),document.body.classList.add("route-chat"),b.loaded||await b.loadAll();let s=sessionStorage.getItem("sonxit_open_conv");s&&(sessionStorage.removeItem("sonxit_open_conv"),this._activeId=s);let e=b.pendingPrompt;if(e){b.pendingPrompt=null;let r=await b.createConversation({title:(e.content||"H\u1ED9i tho\u1EA1i m\u1EDBi").slice(0,60),project_id:e.project_id||q.getState().activeProjectId});this._activeId=r.id,this._draw(a),await this._dispatchMessage(a,e.content,e.attachments||[]);return}(!this._activeId||!b.conversations.some(r=>r.id===this._activeId))&&(this._activeId=((i=b.conversations[0])==null?void 0:i.id)||null),this._unsub=w.on("workspace:updated",()=>this._draw(a)),this._draw(a)},_detectSendingTarget(a,s){let e=String(a||"").toLowerCase(),i=(s||[]).some(d=>d.kind==="image"),r=(s||[]).some(d=>d.kind==="video"),o=(s||[]).some(d=>d.kind==="audio");return r||/khung hình|fps|hz|video/.test(e)?{id:"video",name:"Video Workspace",route:"/video"}:i||/upscale|phóng to|làm nét|tách nền|xóa nền|khử mờ|khử nhiễu|khuôn mặt/.test(e)?{id:"image",name:"Image Workspace",route:"/Image"}:o||/bóc băng|transcribe|phụ đề/.test(e)?{id:"whisper",name:"Whisper Speech AI",route:"/Whisper"}:/đúng luật|trái luật|pháp luật|bộ luật|nghị định|thông tư|lương ot|tăng ca|làm thêm giờ|hợp đồng lao động|thử việc|bảo hiểm xã hội|nghỉ việc|sa thải|phạt nguội|mức phạt/.test(e)?{id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal"}:null},_thinkingStepsFor(a){return a?["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh",`G\u1ECDi module ${a.name}`,"Ch\u1EDD x\u1EED l\xFD & t\u1ED5ng h\u1EE3p k\u1EBFt qu\u1EA3","R\xE0 so\xE1t & \u0111\u1ECBnh d\u1EA1ng c\xE2u tr\u1EA3 l\u1EDDi"]:["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n","G\u1ECDi m\xF4 h\xECnh ZEROXAI (Ollama local)","T\u1ED5ng h\u1EE3p & r\xE0 so\xE1t n\u1ED9i dung","\u0110\u1ECBnh d\u1EA1ng & g\u1EEDi k\u1EBFt qu\u1EA3"]},_ensureLiveJobPoll(a,s){if(!(s!=null&&s.id)||!(s!=null&&s.poll_url))return;let e=this._liveJobStates[s.id];if(e&&["completed","failed","cancelled"].includes(e.status)||this._liveJobTimers[s.id])return;let i=async()=>{var r;try{let o=await fetch(s.poll_url);if(!o.ok)return;let d=await o.json(),n=d.job||d;this._liveJobStates[s.id]=n,["completed","failed","cancelled"].includes(n.status)&&(clearInterval(this._liveJobTimers[s.id]),delete this._liveJobTimers[s.id]),((r=O.currentModule)==null?void 0:r.id)==="chat"&&this._draw(a)}catch{}};i(),this._liveJobTimers[s.id]=setInterval(i,1500)},async _dispatchMessage(a,s,e=[]){var d,n,v,S;if(!s&&!e.length||this._sending)return;if(!this._activeId){let x=await b.createConversation({project_id:null});this._activeId=x.id}this._sending=!0,this._pendingUserMsg={id:"pending_u",role:"user",content:s,attachments:e},this._sendingTarget=this._detectSendingTarget(s,e),this._liveSteps=[{label:"Ph\xE2n t\xEDch y\xEAu c\u1EA7u & ng\u1EEF c\u1EA3nh",status:"active"}],this._streamText="",this._abortCtrl=new AbortController;let i=new Set;(d=this._sendingTarget)!=null&&d.id&&q.beginModuleWork&&(q.beginModuleWork(this._sendingTarget.id),i.add(this._sendingTarget.id)),this._draw(a);let r=a.querySelector("#chatStream");r&&(r.scrollTop=r.scrollHeight);let o=!1;try{let x=((n=a.querySelector("#chatModelSel"))==null?void 0:n.value)||null,_=await b.sendMessageStream(this._activeId,{content:s,attachments:e,model:x},(f,u)=>{var k,T;if(f==="token"){this._streamText+=u.t||"",!o&&((k=O.currentModule)==null?void 0:k.id)==="chat"&&(o=!0,requestAnimationFrame(()=>{o=!1;let m=a.querySelector("#chatStreamLive");if(m){m.style.display="block",m.innerHTML=D(this._streamText)+'<span class="sx-stream-caret">\u258D</span>';let C=a.querySelector("#chatStream");C&&C.scrollHeight-C.scrollTop-C.clientHeight<140&&(C.scrollTop=C.scrollHeight)}}));return}if(f==="step")this._liveSteps.forEach(m=>{m.status==="active"&&(m.status="done")}),this._liveSteps.push({label:u.label||"\u0110ang x\u1EED l\xFD",status:"active"});else if(f==="step_done")this._liveSteps.forEach(m=>{m.status==="active"&&(m.status="done")}),this._liveSteps.push({label:u.label,status:"done"});else if(f==="window_open")E.openWindow(u);else if(f==="cursor_action")E.queueCursorAction(u);else if(f==="window_artifact")E.addArtifact(u.id,u.artifact);else if(f==="window_progress")E.updateProgress(u.id,u);else if(f==="window_done")E.finishWindow(u);else if(f==="tool_start")this._liveSteps.forEach(m=>{m.status==="active"&&(m.status="done")}),this._liveSteps.push({label:u.label||`\u0110ang g\u1ECDi ${u.tool}`,status:"active"}),u.module_id&&!i.has(u.module_id)&&q.beginModuleWork&&(q.beginModuleWork(u.module_id),i.add(u.module_id));else if(f==="tool_end"){let m=this._liveSteps[this._liveSteps.length-1];m&&(m.status=u.ok?"done":"error",u.summary&&(m.label=u.summary)),u.module_id&&i.has(u.module_id)&&q.endModuleWork&&(q.endModuleWork(u.module_id),i.delete(u.module_id))}if(((T=O.currentModule)==null?void 0:T.id)==="chat"){this._draw(a);let m=a.querySelector("#chatStream");m&&(m.scrollTop=m.scrollHeight)}},{signal:this._abortCtrl.signal}),y=_==null?void 0:_.assistant_message;(v=y==null?void 0:y.artifacts)!=null&&v.length&&b.loadAll().catch(()=>{}),((S=y==null?void 0:y.action)==null?void 0:S.type)==="navigate"&&y.action.route&&(w.emit("toast:show",{message:`ZEROXAI \u0111ang m\u1EDF ${y.action.name}\u2026`,type:"info"}),setTimeout(()=>O.navigate(y.action.route),550))}catch(x){(x==null?void 0:x.name)==="AbortError"?(w.emit("toast:show",{message:"\u0110\xE3 d\u1EEBng ph\u1EA3n h\u1ED3i c\u1EE7a ZEROXAI",type:"info"}),b.loadAll().catch(()=>{})):w.emit("toast:show",{message:x.message||"Kh\xF4ng th\u1EC3 g\u1EEDi tin nh\u1EAFn",type:"error"})}finally{i.forEach(_=>{var y,f;return(f=(y=q).endModuleWork)==null?void 0:f.call(y,_)}),this._sending=!1,this._abortCtrl=null,this._streamText="",this._pendingUserMsg=null,this._sendingTarget=null,this._liveSteps=[],this._attachments=[],this._draw(a);let x=a.querySelector("#chatStream");x&&(x.scrollTop=x.scrollHeight)}},_draw(a){var W,U,K,G,V,J,Q,Y,tt,et,st,it,at,nt;let s=this._search.trim().toLowerCase(),e=b.conversations,i=t=>!s||(t.title||"").toLowerCase().includes(s),r=b.projects,o=b.files,d=e.filter(t=>!t.project_id&&i(t)),n=e.find(t=>t.id===this._activeId)||null,v=n!=null&&n.project_id?r.find(t=>t.id===n.project_id):null,S=v?o.filter(t=>t.project_id===v.id):[],x=b.ollamaModels||[],_=(t,l)=>`
      <div class="sx-conv-item ${t.id===this._activeId?"active":""}" data-conv-id="${c(t.id)}">
        ${t.pinned?`<span style="color:var(--accent-primary);display:inline-flex;">${h("pin",12,2)}</span>`:""}
        <span class="sx-conv-title" title="${c(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}">${c(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}</span>
        <span class="sx-conv-actions">
          ${l?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-eject-conv="${c(t.id)}" title="Khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n (AI s\u1EBD ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n)">${h("x",12,2.2)}</button>`:r.length?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-move-conv="${c(t.id)}" title="\u0110\u01B0a v\xE0o d\u1EF1 \xE1n (AI s\u1EBD hi\u1EC3u t\u1EC7p & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n)">${h("projects",12,2)}</button>`:""}
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-rename-conv="${c(t.id)}" title="\u0110\u1ED5i t\xEAn">${h("edit",12,2)}</button>
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-del-conv="${c(t.id)}" title="X\xF3a">${h("trash",12,2)}</button>
        </span>
      </div>
      ${this._movingConvId===t.id&&!l?`
        <div style="display:flex;gap:4px;padding:4px 6px 6px;">
          <select class="sx-composer-select" data-move-select="${c(t.id)}" style="flex:1;height:26px;font-size:11.5px;">
            <option value="">Ch\u1ECDn d\u1EF1 \xE1n\u2026</option>
            ${r.map(p=>`<option value="${c(p.id)}">${c(p.name)}</option>`).join("")}
          </select>
          <button type="button" class="mac-icon-btn" style="width:26px;height:26px;" data-move-cancel title="H\u1EE7y">${h("x",12,2)}</button>
        </div>`:""}`;if(a.innerHTML=`
      <h1 class="sr-only">AI Assistant</h1>
      <div class="sx-chat-shell">
        <aside class="sx-chat-list-col" id="chatListCol">
          <div class="sx-chat-list-head">
            <button type="button" class="btn btn-primary btn-sm" id="btnNewStandaloneConv" style="width:100%;justify-content:center;">
              ${h("plus",15,2)} Cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi
            </button>
            <input type="search" class="mac-sidebar-search" id="chatSearchInput" aria-label="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i" placeholder="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i\u2026" value="${c(this._search)}" style="padding-left:10px;" />
          </div>

          <div class="sx-chat-list-body">
            <!-- NG\u0102N 1: D\u1EF0 \xC1N -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>D\u1EF1 \xE1n (${r.length})</span>
                <button type="button" class="mac-icon-btn" id="btnQuickNewProject" style="width:24px;height:24px;" title="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi" aria-label="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi">${h("plus",13,2.2)}</button>
              </div>

              ${r.length?r.map(t=>{let l=e.filter(z=>z.project_id===t.id&&i(z)),p=o.filter(z=>z.project_id===t.id),j=this._collapsedProjects.has(t.id),P=this._expandedFileFolders.has(t.id);return`
                  <div class="sx-proj-node">
                    <div class="sx-proj-row" data-toggle-proj="${c(t.id)}">
                      <span style="display:inline-flex;color:var(--accent-primary);">${h("projects",14,2)}</span>
                      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c(t.name)}</span>
                      <span class="mac-nav-badge" style="font-size:10.5px;">${l.length}</span>
                      <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-new-proj-chat="${c(t.id)}" title="T\u1EA1o chat con trong d\u1EF1 \xE1n ${c(t.name)}">${h("plus",12,2.2)}</button>
                    </div>
                    ${j?"":`
                      <div class="sx-proj-children">
                        <div class="sx-proj-files-box">
                          <div class="sx-proj-files-head" data-toggle-pfiles="${c(t.id)}">
                            <span style="display:inline-flex;align-items:center;gap:5px;">
                              ${h("files",12,2)} T\u1EC7p d\u1EF1 \xE1n (${p.length})
                            </span>
                            <button type="button" class="mac-icon-btn" style="width:20px;height:20px;" data-upload-pfile="${c(t.id)}" title="T\u1EA3i t\u1EC7p v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n">${h("upload",11,2.2)}</button>
                          </div>
                          ${P?p.length?p.map(z=>`
                            <div class="sx-proj-file-row" data-inspect-pfile="${c(z.id)}">
                              <span style="display:inline-flex;">${h("file",11,2)}</span>
                              <span class="sx-proj-file-name" title="${c(z.name)}">${c(z.name)}</span>
                              <button type="button" class="mac-icon-btn" style="width:18px;height:18px;" data-del-pfile="${c(z.id)}" title="X\xF3a t\u1EC7p">${h("x",10,2.2)}</button>
                            </div>`).join(""):'<div style="font-size:11px;color:var(--text-muted);padding:2px 4px;">Ch\u01B0a c\xF3 t\u1EC7p. Nh\u1EA5n n\xFAt t\u1EA3i l\xEAn \u0111\u1EC3 AI \u0111\u1ECDc & l\xE0m vi\u1EC7c.</div>':""}
                        </div>
                        ${l.length?l.map(z=>_(z,!0)).join(""):'<div style="font-size:11.5px;color:var(--text-muted);padding:4px 8px;">Ch\u01B0a c\xF3 chat con</div>'}
                      </div>`}
                  </div>`}).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 d\u1EF1 \xE1n. Nh\u1EA5n <b>+</b> \u0111\u1EC3 t\u1EA1o d\u1EF1 \xE1n & th\u01B0 m\u1EE5c t\u1EC7p ri\xEAng.</div>'}
            </div>

            <div class="sx-chat-pane-divider"></div>

            <!-- NG\u0102N 2: C\xC1C CU\u1ED8C TR\xD2 CHUY\u1EC6N (CHAT L\u1EBA) -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>C\xE1c cu\u1ED9c tr\xF2 chuy\u1EC7n (${d.length})</span>
              </div>
              ${d.length?d.map(t=>_(t,!1)).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 cu\u1ED9c tr\xF2 chuy\u1EC7n l\u1EBB n\xE0o.</div>'}
            </div>
          </div>

          <input type="file" id="projFolderUploadInput" multiple hidden />
        </aside>

        <section class="sx-chat-main">
          <div class="sx-chat-topbar">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;">
              <button type="button" class="mac-icon-btn" id="chatListToggle" title="Danh s\xE1ch h\u1ED9i tho\u1EA1i">${h("list",16,1.9)}</button>
              <b style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c(n?n.title:"ZEROXAI \u2014 by buitienthanhdev")}</b>
              ${n?v?`<span class="sx-ctx-banner" title="ZEROXAI \u0111ang tham chi\u1EBFu m\xF4 t\u1EA3 & t\u1EC7p c\u1EE7a d\u1EF1 \xE1n n\xE0y">${h("projects",12,2)} ${c(v.name)} \xB7 ${S.length} t\u1EC7p</span>`:'<span class="sx-ctx-banner standalone">Chat l\u1EBB \xB7 Kh\xF4ng tham chi\u1EBFu d\u1EF1 \xE1n</span>':""}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              ${n?`
                <select class="sx-composer-select" id="chatProjBind" aria-label="Chuy\u1EC3n d\u1EF1 \xE1n cho cu\u1ED9c tr\xF2 chuy\u1EC7n">
                  <option value="">\u2014 Chat l\u1EBB (khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n) \u2014</option>
                  ${r.map(t=>`<option value="${c(t.id)}" ${t.id===n.project_id?"selected":""}>D\u1EF1 \xE1n: ${c(t.name)}</option>`).join("")}
                </select>`:""}
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleSwarmSplit" title="M\u1EDF/\u0110\xF3ng kh\xF4ng gian l\xE0m vi\u1EC7c \u0110\u1ED9i Agent (Canvas \xB7 Browser \xB7 Code) ngay b\xEAn ph\u1EA3i" style="padding:4px 9px;font-size:11.5px;${this._swarmOpen?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${h("grid",13,2)} \u0110\u1ED9i Agent
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnOpenBrainStudio" title="Qu\u1EA3n l\xFD B\u1ED9 nh\u1EDB d\xE0i h\u1EA1n (Memory), Skill Studio v\xE0 L\u1ECBch t\u1EF1 \u0111\u1ED9ng" style="padding:4px 9px;font-size:11.5px;">
                ${h("sparkle",13,2)} Brain Studio
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleLiveStage" title="B\u1EADt/T\u1EAFt c\u1EEDa s\u1ED5 tr\u1EF1c quan & con tr\u1ECF AI con" style="padding:4px 9px;font-size:11.5px;${E.enabled?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${h("eye",13,2)} Live View
              </button>
              <span class="sx-ctx-banner" title="ZEROXAI \u0111\xE3 kh\xF3a c\u1ED1 \u0111\u1ECBnh m\xF4 h\xECnh gemma4:31b" style="font-size:11.5px;padding:4px 9px;">
                ${h("lock",12,2)} gemma4:31b
              </span>
            </div>
          </div>

          <div class="sx-chat-stream" id="chatStream">
            <div class="sx-chat-stream-inner">
              ${(W=n==null?void 0:n.messages)!=null&&W.length||this._pendingUserMsg?[...(n==null?void 0:n.messages)||[],...this._pendingUserMsg?[this._pendingUserMsg]:[]].map(t=>{var ot,lt,rt,ct;let l=t.error?c(t.error):t.role==="assistant"?D(t.content):c((t.content||"").trim()),p=(ot=t.attachments)!=null&&ot.length?`<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">${t.attachments.map(g=>`<span class="sx-attach-chip">${h("file",12,2)} ${c(g.name)}</span>`).join("")}</div>`:"",j=(lt=t.execution_steps)!=null&&lt.length?`<div class="sx-exec-steps">${t.execution_steps.map(g=>`<div class="sx-exec-step">${h("check",13,2.4)}<span>${c(g)}</span></div>`).join("")}</div>`:"",P=(rt=t.artifacts)!=null&&rt.length?`<div class="sx-artifacts">${t.artifacts.map(g=>`
                      <div class="sx-artifact-card">
                        ${g.kind==="image"?`<a href="${c(g.url)}" target="_blank" rel="noopener"><img class="sx-artifact-img" src="${c(g.url)}" alt="${c(g.name)}" loading="lazy" /></a>`:""}
                        ${g.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(g.name||"")?`<audio controls src="${c(g.url)}" style="width:100%;height:34px;margin-bottom:6px;"></audio>`:""}
                        <div class="sx-artifact-meta">
                          <div style="min-width:0;">
                            <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c(g.name)}</b>
                            <small>${g.width&&g.height?`${g.width} \xD7 ${g.height} px \xB7 `:""}${c(g.source||"ZEROXAI")}</small>
                          </div>
                          <div style="display:flex;gap:6px;flex-shrink:0;">
                            <a class="btn btn-primary btn-sm" href="${c(g.url)}?download=1" download="${c(g.name)}">${h("download",13,2)} T\u1EA3i v\u1EC1</a>
                            <a class="btn btn-secondary btn-sm" href="${c(g.url)}" target="_blank" rel="noopener">${h("eye",13,2)} Xem</a>
                          </div>
                        </div>
                      </div>`).join("")}</div>`:"",z=(()=>{let g=t.live_job;if(!g)return"";let L=this._liveJobStates[g.id]||{status:"queued",progress:0,message:"\u0110ang kh\u1EDFi t\u1EA1o t\xE1c v\u1EE5\u2026"};if(L.status==="completed")return`
                      <div class="sx-artifacts">
                        <div class="sx-artifact-card">
                          ${g.type==="video"?`<video class="sx-artifact-img" src="${c(g.result_url)}" controls playsinline></video>`:""}
                          <div class="sx-artifact-meta">
                            <div style="min-width:0;">
                              <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c(g.filename||"result.mp4")}</b>
                              <small>Ho\xE0n t\u1EA5t 100% \xB7 ${c(g.module_name)} (ZEROXAI)</small>
                            </div>
                            <div style="display:flex;gap:6px;flex-shrink:0;">
                              <a class="btn btn-primary btn-sm" href="${c(g.result_url)}?download=1" download="${c(g.filename||"result.mp4")}">${h("download",13,2)} T\u1EA3i v\u1EC1</a>
                              <a class="btn btn-secondary btn-sm" href="${c(g.result_url)}" target="_blank" rel="noopener">${h("eye",13,2)} Xem</a>
                            </div>
                          </div>
                        </div>
                      </div>`;if(L.status==="failed"||L.status==="cancelled")return`<div class="sx-job-card" style="border-color:rgba(217,72,72,0.4);"><div style="color:var(--status-error);font-weight:600;font-size:13px;">T\xE1c v\u1EE5 ${c(g.module_name)} th\u1EA5t b\u1EA1i: ${c(L.error_message||L.message||L.status)}</div></div>`;let pt=typeof L.progress=="number"?L.progress<=1?Math.round(L.progress*100):Math.round(L.progress):0,B=Math.max(0,Math.min(100,pt)),ut=L.eta_s?` \xB7 c\xF2n ~${Math.round(L.eta_s)}s`:"";return`
                    <div class="sx-job-card">
                      <div class="sx-job-card-head">
                        <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                          ${c(g.module_name)} <span class="mac-working-dots"><i></i><i></i><i></i></span>
                        </span>
                        <span class="sx-job-pct">${B}%</span>
                      </div>
                      <div class="sx-job-bar"><div class="sx-job-bar-fill ${B===0?"indeterminate":""}" style="${B>0?`width:${B}%`:""}"></div></div>
                      <div class="sx-job-foot">
                        <span>${c(L.message||L.stage||"\u0110ang x\u1EED l\xFD\u2026")}${ut}</span>
                        <button type="button" class="btn btn-secondary btn-sm" data-open-tool="${c(g.route)}" style="padding:3px 9px;font-size:11.5px;">${h("arrow",12,2)} M\u1EDF ${c(g.module_name)}</button>
                      </div>
                    </div>`})();return`<div class="sx-msg sx-msg-${t.role}">${j}<div class="sx-bubble ${t.error?"sx-msg-error":""}">${l}${p}</div>${z}${P}${(ct=t.suggested_tools)!=null&&ct.length?`<div class="sx-tool-recs">${t.suggested_tools.map(g=>`<button type="button" class="sx-tool-pill" data-open-tool="${c(g.route)}">${h("arrow",13,2)} M\u1EDF ${c(g.name)}</button>`).join("")}</div>`:""}</div>`}).join(""):`
                <div style="text-align:center;padding:56px 16px;color:var(--text-secondary);">
                  <div style="margin-bottom:10px;color:var(--accent-primary);">${h("spark",28,1.8)}</div>
                  <h2 style="font-size:18px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">B\u1EAFt \u0111\u1EA7u v\u1EDBi ZEROXAI</h2>
                  <p style="font-size:13.5px;max-width:480px;margin:0 auto;">Tr\u1EE3 l\xFD AI c\u1EE7a <b>buitienthanhdev</b>. T\u1EA1o d\u1EF1 \xE1n v\xE0 t\u1EA3i t\u1EC7p v\xE0o <b>T\u1EC7p d\u1EF1 \xE1n</b> \u0111\u1EC3 ZEROXAI lu\xF4n hi\u1EC3u ng\u1EEF c\u1EA3nh, ho\u1EB7c chat l\u1EBB \u1EDF ng\u0103n <b>C\xE1c cu\u1ED9c tr\xF2 chuy\u1EC7n</b>.</p>
                </div>`}

              ${this._sending?`
                <div class="sx-msg sx-msg-assistant">
                  <div class="sx-thinking-card">
                    <div class="sx-thinking-head">
                      <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                        <span>ZEROXAI \u0111ang l\xE0m vi\u1EC7c</span>
                        <span class="mac-working-dots" aria-label="\u0110ang l\xE0m vi\u1EC7c"><i></i><i></i><i></i></span>
                      </span>
                      ${this._sendingTarget?`<button type="button" class="btn btn-secondary btn-sm" data-open-tool="${c(this._sendingTarget.route)}" style="padding:3px 9px;font-size:11.5px;">${h("arrow",12,2)} M\u1EDF ${c(this._sendingTarget.name)}</button>`:""}
                    </div>
                    <div class="sx-thinking-steps">
                      ${(this._liveSteps.length?this._liveSteps:[{label:"\u0110ang ph\xE2n t\xEDch y\xEAu c\u1EA7u\u2026",status:"active"}]).map(t=>`
                        <div class="sx-tstep ${t.status==="done"?"done":t.status==="active"?"active":""}">
                          <span class="sx-tstep-dot"></span>
                          <span>${c(t.label)}${t.status==="active"?"\u2026":""}</span>
                        </div>`).join("")}
                    </div>
                    <div class="sx-stream-live" id="chatStreamLive" style="display:${this._streamText?"block":"none"};margin-top:10px;">${this._streamText?D(this._streamText)+'<span class="sx-stream-caret">\u258D</span>':""}</div>
                  </div>
                </div>`:""}
            </div>
          </div>

          <div class="sx-chat-compose-wrap">
            <form class="sx-composer" id="chatComposer">
              <textarea id="chatInput" aria-label="Nh\u1EAFn cho ZEROXAI" placeholder="${v?`Nh\u1EAFn cho ZEROXAI trong d\u1EF1 \xE1n ${c(v.name)}\u2026`:"Nh\u1EAFn cho ZEROXAI\u2026"}" rows="2" ${this._sending?"disabled":""}></textarea>
              <div class="sx-composer-attachments" id="chatAttachList"></div>
              <div class="sx-composer-bar">
                <div class="sx-composer-tools">
                  <input type="file" id="chatFileInput" multiple hidden />
                  <button type="button" class="mac-icon-btn" id="chatAttachBtn" title="\u0110\xEDnh k\xE8m t\u1EC7p">${h("paperclip",16,1.9)}</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="chatSwarmModeBtn" title="B\u1EADt \u0111\u1EC3 giao m\u1EE5c ti\xEAu cho c\u1EA3 \u0111\u1ED9i Multi-Agent (Canvas \xB7 Browser \xB7 Code)" style="padding:4px 9px;font-size:11.5px;${this._swarmMode?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                    \u26A1 Ch\u1EBF \u0111\u1ED9 \u0110\u1ED9i Agent
                  </button>
                </div>
                ${this._sending?'<button type="button" class="sx-stop-btn" id="chatStopBtn" title="D\u1EEBng t\u1EA1o ph\u1EA3n h\u1ED3i">\u25A0 D\u1EEBng</button>':`<button type="submit" class="sx-send-btn" title="G\u1EEDi">${h("arrowUp",16,2.2)}</button>`}
              </div>
            </form>
          </div>
        </section>

        ${this._swarmOpen?'<aside class="sw-split-col" id="chatSwarmMount" aria-label="Kh\xF4ng gian l\xE0m vi\u1EC7c Multi-Agent"></aside>':'<aside class="ag-stage-col" id="agStageMount" aria-label="C\u1EEDa s\u1ED5 AI con tr\u1EF1c ti\u1EBFp"></aside>'}
      </div>
    `,this._swarmOpen){this._swarm||(this._swarm=new F({compact:!0}));let t=a.querySelector("#chatSwarmMount");t&&(this._swarm.hostEl=t,!this._swarm.run&&!this._swarm.runs.length?this._swarm.loadRuns():this._swarm.render())}else E.attach(a.querySelector("#agStageMount"));(U=a.querySelector("#btnToggleSwarmSplit"))==null||U.addEventListener("click",()=>{this._swarmOpen=!this._swarmOpen,this._draw(a)}),(K=a.querySelector("#chatSwarmModeBtn"))==null||K.addEventListener("click",()=>{this._swarmMode=!this._swarmMode,this._swarmMode&&(this._swarmOpen=!0),this._draw(a)}),(G=a.querySelector("#btnOpenBrainStudio"))==null||G.addEventListener("click",()=>{ht.open("memory")}),(V=a.querySelector("#btnToggleLiveStage"))==null||V.addEventListener("click",()=>{E.setEnabled(!E.enabled),this._draw(a)}),(J=a.querySelector("#btnNewStandaloneConv"))==null||J.addEventListener("click",async()=>{let t=await b.createConversation({project_id:null});this._activeId=t.id,this._draw(a)}),(Q=a.querySelector("#btnQuickNewProject"))==null||Q.addEventListener("click",async()=>{let t=window.prompt("Nh\u1EADp t\xEAn d\u1EF1 \xE1n m\u1EDBi:");if(!t||!t.trim())return;let l=await b.createProject({name:t.trim()});this._expandedFileFolders.add(l.id),q.setActiveProject(l.id),w.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o d\u1EF1 \xE1n "${l.name}"`,type:"success"}),this._draw(a)}),a.querySelectorAll("[data-toggle-proj]").forEach(t=>{t.addEventListener("click",l=>{if(l.target.closest("button"))return;let p=t.dataset.toggleProj;this._collapsedProjects.has(p)?this._collapsedProjects.delete(p):this._collapsedProjects.add(p),this._draw(a)})}),a.querySelectorAll("[data-new-proj-chat]").forEach(t=>{t.addEventListener("click",async l=>{l.stopPropagation();let p=t.dataset.newProjChat,j=r.find(z=>z.id===p),P=await b.createConversation({title:`Chat \xB7 ${(j==null?void 0:j.name)||"D\u1EF1 \xE1n"}`,project_id:p});this._collapsedProjects.delete(p),this._activeId=P.id,this._draw(a)})}),a.querySelectorAll("[data-toggle-pfiles]").forEach(t=>{t.addEventListener("click",l=>{if(l.target.closest("button"))return;let p=t.dataset.togglePfiles;this._expandedFileFolders.has(p)?this._expandedFileFolders.delete(p):this._expandedFileFolders.add(p),this._draw(a)})});let y=a.querySelector("#projFolderUploadInput"),f=null;a.querySelectorAll("[data-upload-pfile]").forEach(t=>{t.addEventListener("click",l=>{l.stopPropagation(),f=t.dataset.uploadPfile,y==null||y.click()})}),y==null||y.addEventListener("change",async()=>{if(f){for(let t of Array.from(y.files||[]))try{await b.uploadFile(t,{project_id:f,source:"Project Folder"}),this._expandedFileFolders.add(f),w.emit("toast:show",{message:`\u0110\xE3 th\xEAm t\u1EC7p "${t.name}" v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n`,type:"success"})}catch(l){w.emit("toast:show",{message:l.message,type:"error"})}y.value=""}}),a.querySelectorAll("[data-inspect-pfile]").forEach(t=>{t.addEventListener("click",l=>{if(l.target.closest("button"))return;let p=o.find(j=>j.id===t.dataset.inspectPfile);p&&(q.setInspectorContext({type:"file",file:p}),q.toggleInspector(!0))})}),a.querySelectorAll("[data-del-pfile]").forEach(t=>{t.addEventListener("click",async l=>{l.stopPropagation(),await b.deleteFile(t.dataset.delPfile),w.emit("toast:show",{message:"\u0110\xE3 x\xF3a t\u1EC7p kh\u1ECFi d\u1EF1 \xE1n",type:"info"})})});let u=a.querySelector("#chatSearchInput");u==null||u.addEventListener("input",()=>{this._search=u.value;let t=u.selectionStart;this._draw(a);let l=a.querySelector("#chatSearchInput");l&&(l.focus(),l.setSelectionRange(t,t))}),a.querySelectorAll(".sx-conv-item").forEach(t=>{t.addEventListener("click",l=>{l.target.closest("button")||(this._activeId=t.dataset.convId,this._movingConvId=null,this._draw(a))})}),a.querySelectorAll("[data-eject-conv]").forEach(t=>{t.addEventListener("click",async l=>{l.stopPropagation(),await b.updateConversation(t.dataset.ejectConv,{project_id:null}),w.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB chat kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})})}),a.querySelectorAll("[data-move-conv]").forEach(t=>{t.addEventListener("click",l=>{l.stopPropagation(),this._movingConvId=this._movingConvId===t.dataset.moveConv?null:t.dataset.moveConv,this._draw(a)})}),a.querySelectorAll("[data-move-select]").forEach(t=>{t.addEventListener("change",async()=>{let l=t.value;if(!l)return;let p=r.find(j=>j.id===l);await b.updateConversation(t.dataset.moveSelect,{project_id:l}),this._movingConvId=null,this._collapsedProjects.delete(l),w.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a chat v\xE0o d\u1EF1 \xE1n "${(p==null?void 0:p.name)||""}" \u2014 ZEROXAI \u0111\xE3 nh\u1EADn ng\u1EEF c\u1EA3nh & t\u1EC7p d\u1EF1 \xE1n`,type:"success"})})}),(Y=a.querySelector("[data-move-cancel]"))==null||Y.addEventListener("click",()=>{this._movingConvId=null,this._draw(a)}),a.querySelectorAll("[data-rename-conv]").forEach(t=>{t.addEventListener("click",async()=>{let l=e.find(j=>j.id===t.dataset.renameConv);if(!l)return;let p=window.prompt("\u0110\u1ED5i t\xEAn cu\u1ED9c tr\xF2 chuy\u1EC7n:",l.title);p&&p.trim()&&await b.updateConversation(l.id,{title:p.trim()})})}),a.querySelectorAll("[data-del-conv]").forEach(t=>{t.addEventListener("click",async()=>{var l;await b.deleteConversation(t.dataset.delConv),this._activeId===t.dataset.delConv&&(this._activeId=((l=b.conversations[0])==null?void 0:l.id)||null),this._draw(a)})}),(tt=a.querySelector("#chatListToggle"))==null||tt.addEventListener("click",()=>{var t;(t=a.querySelector("#chatListCol"))==null||t.classList.toggle("open-mobile")}),(et=a.querySelector("#chatProjBind"))==null||et.addEventListener("change",async t=>{if(!n)return;let l=t.target.value||null;if(await b.updateConversation(n.id,{project_id:l}),l){let p=r.find(j=>j.id===l);w.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a v\xE0o d\u1EF1 \xE1n "${(p==null?void 0:p.name)||""}" \u2014 ZEROXAI s\u1EBD tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n`,type:"success"})}else w.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})}),a.querySelectorAll("[data-open-tool]").forEach(t=>{t.addEventListener("click",()=>O.navigate(t.dataset.openTool))});let k=a.querySelector("#chatFileInput"),T=a.querySelector("#chatAttachList"),m=a.querySelector("#chatComposer"),C=()=>{T&&(T.innerHTML=this._attachments.map((t,l)=>`
        <span class="sx-attach-chip">
          ${h("file",12,2)}
          <span>${c(t.name)}</span>
          <button type="button" data-rm-chat-att="${l}" aria-label="X\xF3a t\u1EC7p ${c(t.name)}" title="X\xF3a t\u1EC7p kh\u1ECFi khung chat" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-size:14px;line-height:1;opacity:0.75;">\xD7</button>
        </span>
      `).join(""),T.querySelectorAll("[data-rm-chat-att]").forEach(t=>{t.onclick=()=>{this._attachments.splice(Number(t.dataset.rmChatAtt),1),C()}}))},R=t=>{Array.from(t||[]).forEach(l=>{this._attachments.length<8&&this._attachments.push(l)}),C()};C(),(st=a.querySelector("#chatAttachBtn"))==null||st.addEventListener("click",()=>k==null?void 0:k.click()),k==null||k.addEventListener("change",()=>{R(k.files),k.value=""}),m==null||m.addEventListener("dragover",t=>{t.preventDefault(),m.classList.add("drag-over")}),m==null||m.addEventListener("dragleave",()=>m.classList.remove("drag-over")),m==null||m.addEventListener("drop",t=>{var l;t.preventDefault(),m.classList.remove("drag-over"),R((l=t.dataTransfer)==null?void 0:l.files)});let I=a.querySelector("#chatInput");I==null||I.addEventListener("paste",t=>{var p;let l=Array.from(((p=t.clipboardData)==null?void 0:p.files)||[]);l.length&&R(l)});let Z=async()=>{let t=((I==null?void 0:I.value)||"").trim();if(!t&&!this._attachments.length)return;if(this._swarmMode&&t){I&&(I.value=""),this._swarmOpen=!0,this._swarm||(this._swarm=new F({compact:!0})),this._draw(a),await this._swarm.startRun({goal:t,projectId:(n==null?void 0:n.project_id)||null});return}let l=this._attachments.splice(0,this._attachments.length);C();let p=[];for(let j of l)if(b.isServerBacked())try{let P=await b.uploadFile(j,{project_id:(n==null?void 0:n.project_id)||null,source:"AI Chat"});p.push({id:P.id,name:P.name,url:P.url,kind:P.kind})}catch{p.push({name:j.name,kind:"file"})}else p.push({name:j.name,kind:"file"});await this._dispatchMessage(a,t,p)};(it=a.querySelector("#chatStopBtn"))==null||it.addEventListener("click",()=>{var t;(t=this._abortCtrl)==null||t.abort()}),(at=a.querySelector("#chatComposer"))==null||at.addEventListener("submit",t=>{t.preventDefault(),Z()}),I==null||I.addEventListener("keydown",t=>{t.key==="Enter"&&!t.shiftKey&&(t.preventDefault(),Z())});let X=a.querySelector("#chatStream");X&&(X.scrollTop=X.scrollHeight),(nt=n==null?void 0:n.messages)!=null&&nt.length&&n.messages.forEach(t=>{t.live_job&&this._ensureLiveJobPoll(a,t.live_job)})},unmount(a){document.body.classList.remove("route-chat"),this._unsub&&this._unsub(),this._unsub=null,Object.values(this._liveJobTimers).forEach(clearInterval),this._liveJobTimers={},this._swarm&&(this._swarm.unmount(),this._swarm=null),a&&(a.innerHTML="")}};export{Tt as chatModule};
