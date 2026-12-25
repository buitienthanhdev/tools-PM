import{a as Q}from"./c-KE2SL3QV.js";import{a as v}from"./c-GKLLP5RN.js";import"./c-GSRAOZJD.js";import{a as O,b as N}from"./c-Q2AZIFGP.js";import{a as w}from"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as _}from"./c-7YCKE3SP.js";var j=a=>String(a||"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),jt="zeroxai_live_stage_v1",Y=class{constructor(){this.enabled=localStorage.getItem(jt)!=="0",this.windows=new Map,this.hostEl=null,this._timers=new Map,this._jobPolls=new Map}setEnabled(e){this.enabled=!!e,localStorage.setItem(jt,this.enabled?"1":"0"),this.render()}attach(e){this.hostEl=e,this.render()}clear(){this._timers.forEach(e=>e.forEach(clearTimeout)),this._timers.clear(),this._jobPolls.forEach(e=>clearInterval(e)),this._jobPolls.clear(),this.windows.clear(),this.render()}openWindow(e){let i=e.id||`win_${Date.now()}`,s=e.args&&Object.keys(e.args).length?Object.entries(e.args).filter(([,o])=>o!=null&&o!=="").map(([o,d])=>`${o}: ${typeof d=="object"?JSON.stringify(d):d}`).join(" \xB7 ").slice(0,96):"T\u1EF1 \u0111\u1ED9ng theo ng\u1EEF c\u1EA3nh";this.windows.set(i,{id:i,module_id:e.module_id||"chat",name:e.name||"ZEROXAI Agent",color:e.color||"#2463EB",route:e.route||"/",tool:e.tool||"",argsText:s,step:e.step||1,total:e.total||1,status:"running",activeSlot:"input",cursorLabel:"Kh\u1EDFi \u0111\u1ED9ng\u2026",summary:"",outputPreview:"",artifacts:[],liveJob:null,livePct:null,liveMsg:"",baSplit:50,queueDelay:0}),this.render()}queueCursorAction(e){let i=this.windows.get(e.id);if(!i)return;let s=i.queueDelay;i.queueDelay+=340;let o=setTimeout(()=>{let n=this.windows.get(e.id);n&&(n.activeSlot=e.target||"run",n.cursorLabel=e.label||"",n.queueDelay=Math.max(0,n.queueDelay-340),this._moveCursorToSlot(e.id,n.activeSlot,n.cursorLabel,e.action==="click"||e.action==="process"))},s),d=this._timers.get(e.id)||[];d.push(o),this._timers.set(e.id,d)}addArtifact(e,i){let s=this.windows.get(e);!s||!i||(s.artifacts.push(i),this.render())}updateProgress(e,i){let s=this.windows.get(e);s&&(i!=null&&i.live_job&&(s.liveJob=i.live_job,this._startJobPoll(e,i.live_job)),typeof(i==null?void 0:i.progress)=="number"&&(s.livePct=i.progress),i!=null&&i.message&&(s.liveMsg=i.message),this.render())}_startJobPoll(e,i){if(!(i!=null&&i.poll_url)||this._jobPolls.has(e))return;let s=async()=>{let o=this.windows.get(e);if(!o){clearInterval(this._jobPolls.get(e)),this._jobPolls.delete(e);return}try{let d=await fetch(i.poll_url);if(!d.ok)return;let n=await d.json(),l=n.job||n;o.livePct=Math.round(Number(l.progress||0)),o.liveMsg=l.message||l.stage||l.status||"",l.status==="completed"?(o.status="done",o.livePct=100,clearInterval(this._jobPolls.get(e)),this._jobPolls.delete(e)):(l.status==="failed"||l.status==="cancelled")&&(o.status="error",clearInterval(this._jobPolls.get(e)),this._jobPolls.delete(e)),this.render()}catch{}};s(),this._jobPolls.set(e,setInterval(s,1600))}finishWindow(e){let i=this.windows.get(e.id);if(i){if(e.live_job){i.liveJob=e.live_job,i.status="running",i.summary=e.summary||"",i.activeSlot="run",i.cursorLabel="\u0110ang x\u1EED l\xFD GPU\u2026",this._startJobPoll(e.id,e.live_job),this.render();return}i.status=e.ok?"done":"error",i.summary=e.summary||"",i.outputPreview=e.output_preview||"",i.activeSlot="output",i.cursorLabel=e.ok?"Ho\xE0n t\u1EA5t":"L\u1ED7i",this.render()}}_moveCursorToSlot(e,i,s,o){if(!this.hostEl)return;let d=this.hostEl.querySelector(`[data-ag-win="${CSS.escape(e)}"]`);if(!d)return;let n=d.querySelector(".ag-win-body"),l=d.querySelector(`[data-slot="${CSS.escape(i)}"]`),x=d.querySelector(".ag-cursor");if(!n||!l||!x)return;d.querySelectorAll("[data-slot]").forEach(m=>m.classList.toggle("ag-slot-active",m===l));let r=x.querySelector(".ag-cursor-label");r&&s&&(r.textContent=s);let u=n.getBoundingClientRect(),h=l.getBoundingClientRect(),f=Math.min(x.offsetWidth||185,u.width-16),S=Math.max(10,u.width-f-10),C=Math.max(10,Math.min(S,h.left-u.left+Math.min(h.width*.35,72))),y=Math.max(10,h.top-u.top+h.height*.45);x.style.transform=`translate3d(${Math.round(C)}px, ${Math.round(y)}px, 0)`,o&&(x.classList.remove("clicking"),x.offsetWidth,x.classList.add("clicking"))}_renderArtifact(e,i){var s;if(i.kind==="image"&&i.before_url){let o=(s=e.baSplit)!=null?s:50;return`
        <div class="ag-ba-wrap" data-ba-win="${j(e.id)}">
          <img class="ag-ba-img" src="${j(i.url)}" alt="Sau" />
          <div class="ag-ba-before" style="clip-path:inset(0 ${100-o}% 0 0);">
            <img class="ag-ba-img" src="${j(i.before_url)}" alt="Tr\u01B0\u1EDBc" />
          </div>
          <div class="ag-ba-line" style="left:${o}%;"></div>
          <span class="ag-ba-tag left">Tr\u01B0\u1EDBc</span>
          <span class="ag-ba-tag right">Sau</span>
          <input type="range" class="ag-ba-range" min="0" max="100" value="${o}" data-ba-slider="${j(e.id)}" aria-label="So s\xE1nh tr\u01B0\u1EDBc v\xE0 sau" />
        </div>`}return i.kind==="image"?`<div class="ag-mini-art"><img src="${j(i.url)}" alt="${j(i.name)}" /><span>${j(i.name)}</span></div>`:i.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(i.name||"")?`
        <div class="ag-mini-art" style="flex-direction:column;align-items:stretch;">
          <span style="font-size:11px;font-weight:600;">${j(i.name)}</span>
          <audio controls src="${j(i.url)}" style="width:100%;height:28px;"></audio>
        </div>`:`<div class="ag-mini-art"><a href="${j(i.url)}" target="_blank" rel="noopener" style="color:var(--accent-blue);text-decoration:none;">${j(i.name)}</a></div>`}render(){var i;if(!this.hostEl)return;if(!this.enabled||!this.windows.size){this.hostEl.style.display="none",this.hostEl.innerHTML="";return}this.hostEl.style.display="flex";let e=Array.from(this.windows.values());this.hostEl.innerHTML=`
      <div class="ag-stage-head">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;">
          ${_("grid",14,2)} Live Agent Windows (${e.length})
        </span>
        <button type="button" class="mac-icon-btn" id="agStageClear" style="width:24px;height:24px;" title="\u0110\xF3ng t\u1EA5t c\u1EA3 c\u1EEDa s\u1ED5 AI">
          ${_("x",13,2)}
        </button>
      </div>
      <div class="ag-stage-list">
        ${e.map(s=>`
          <div class="ag-win ${s.status}" data-ag-win="${j(s.id)}" style="--ag-color:${j(s.color)};">
            <div class="ag-win-bar">
              <div class="ag-win-dots">
                <span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span>
              </div>
              <div class="ag-win-title">
                <span class="ag-badge-dot"></span>
                <span>${j(s.name)}</span>
                <span class="ag-win-step">${s.step}/${s.total}</span>
              </div>
              <div class="ag-win-actions">
                <button type="button" class="ag-win-btn" data-ag-open="${j(s.route)}" title="M\u1EDF to\xE0n m\xE0n h\xECnh ${j(s.name)}">${_("external",12,2)}</button>
                <button type="button" class="ag-win-btn" data-ag-close="${j(s.id)}" title="\u0110\xF3ng c\u1EEDa s\u1ED5">${_("x",12,2)}</button>
              </div>
            </div>

            <div class="ag-win-body">
              <div class="ag-slot ${s.activeSlot==="input"?"ag-slot-active":""}" data-slot="input">
                <small>01 \xB7 \u0110\u1EA6U V\xC0O</small>
                <div>${j(s.tool)}</div>
              </div>
              <div class="ag-slot ${s.activeSlot==="config"?"ag-slot-active":""}" data-slot="config">
                <small>02 \xB7 THAM S\u1ED0</small>
                <div>${j(s.argsText)}</div>
              </div>
              <div class="ag-slot ${s.activeSlot==="run"?"ag-slot-active":""}" data-slot="run">
                <small style="display:flex;justify-content:space-between;">
                  <span>03 \xB7 TH\u1EF0C THI</span>
                  ${s.livePct!==null?`<span class="ag-live-pct">${s.livePct}%</span>`:""}
                </small>
                ${s.livePct!==null?`<div class="ag-run-bar"><div class="ag-run-fill real" style="width:${Math.max(4,Math.min(100,s.livePct))}%;"></div></div>
                     ${s.liveMsg?`<div style="font-size:10.5px;color:var(--text-tertiary);margin-top:3px;">${j(s.liveMsg)}</div>`:""}`:`<div class="ag-run-bar"><div class="ag-run-fill ${s.status==="running"?"running":"done"}"></div></div>`}
              </div>
              <div class="ag-slot ${s.activeSlot==="output"?"ag-slot-active":""}" data-slot="output">
                <small>04 \xB7 K\u1EBET QU\u1EA2</small>
                ${s.artifacts.length?s.artifacts.map(o=>this._renderArtifact(s,o)).join(""):`<div>${j(s.summary||s.outputPreview||(s.status==="running"?"\u0110ang ch\u1EDD k\u1EBFt qu\u1EA3\u2026":"\u2014"))}</div>`}
              </div>

              <!-- Virtual AI Cursor (pointer-events: none, GPU transform) -->
              <div class="ag-cursor ${s.status!=="running"?"idle":""}" aria-hidden="true">
                <svg class="ag-cursor-svg" width="18" height="18" viewBox="0 0 24 24" fill="var(--ag-color)" stroke="#FFFFFF" stroke-width="1.8">
                  <path d="M5 3l14 9-6.5 1.8L9.5 20 5 3z"/>
                </svg>
                <span class="ag-cursor-ripple"></span>
                <span class="ag-cursor-tag">
                  <b>${j(s.name)}</b>
                  <span class="ag-cursor-label">${j(s.cursorLabel)}</span>
                </span>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    `,(i=this.hostEl.querySelector("#agStageClear"))==null||i.addEventListener("click",()=>this.clear()),this.hostEl.querySelectorAll("[data-ag-open]").forEach(s=>{s.onclick=()=>N.navigate(s.dataset.agOpen)}),this.hostEl.querySelectorAll("[data-ag-close]").forEach(s=>{s.onclick=()=>{let o=s.dataset.agClose;this._jobPolls.has(o)&&(clearInterval(this._jobPolls.get(o)),this._jobPolls.delete(o)),this.windows.delete(o),this.render()}}),this.hostEl.querySelectorAll("[data-ba-slider]").forEach(s=>{s.addEventListener("input",()=>{let o=s.dataset.baSlider,d=Number(s.value),n=this.windows.get(o);n&&(n.baSplit=d);let l=s.closest(".ag-ba-wrap"),x=l==null?void 0:l.querySelector(".ag-ba-before"),r=l==null?void 0:l.querySelector(".ag-ba-line");x&&(x.style.clipPath=`inset(0 ${100-d}% 0 0)`),r&&(r.style.left=`${d}%`)})}),requestAnimationFrame(()=>{e.forEach(s=>this._moveCursorToSlot(s.id,s.activeSlot,s.cursorLabel,!1))})}},R=new Y;window.agentStage=R;var b=a=>String(a||"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),Lt=["T2","T3","T4","T5","T6","T7","CN"];function Ot(a){return a.schedule_type==="interval"?`M\u1ED7i ${a.interval_minutes} ph\xFAt`:a.schedule_type==="weekly"?`${(a.weekdays||[0]).map(e=>Lt[e]).join(", ")} h\u1EB1ng tu\u1EA7n ${a.time_hhmm}`:a.schedule_type==="monthly"?`${Number(a.day_of_month)>=31?"Ng\xE0y cu\u1ED1i":`Ng\xE0y ${a.day_of_month||1}`} h\u1EB1ng th\xE1ng ${a.time_hhmm}`:`H\u1EB1ng ng\xE0y ${a.time_hhmm}`}async function T(a,e={}){let i=await fetch(a,e),s=await i.json().catch(()=>({}));if(!i.ok)throw new Error(s.error||`HTTP ${i.status}`);return s}var tt=class{constructor(){this._el=null,this._tab="memory",this._memories=[],this._skills=[],this._automations=[],this._watchers=[],this._recipes={builtin:[],saved:[]},this._lessons=[],this._exps=[],this._stats=null,this._loading=!1}async open(e="memory"){this._tab=e,this._el||(this._el=document.createElement("div"),this._el.className="zs-modal-backdrop",this._el.addEventListener("click",i=>{i.target===this._el&&this.close()}),document.body.appendChild(this._el)),this._render(),await this._loadCurrent()}close(){this._el&&(this._el.remove(),this._el=null)}async _loadCurrent(){this._loading=!0,this._render();try{if(this._tab==="memory"){let e=await T("/api/workspace/memory");this._memories=e.memories||[]}else if(this._tab==="brain"){let[e,i,s]=await Promise.all([T("/api/brain/stats"),T("/api/brain/lessons"),T("/api/brain/experiences?limit=40")]);this._stats=e,this._lessons=i.lessons||[],this._exps=s.experiences||[]}else if(this._tab==="skills"){let e=await T("/api/workspace/skills");this._skills=e.skills||[]}else if(this._tab==="recipes")this._recipes=await v.loadRecipes(!0);else if(this._tab==="watchers"){let e=await T("/api/workspace/watchers");this._watchers=e.watchers||[]}else if(this._tab==="goals"){let e=await T("/api/workspace/goals");this._goals=(e.goals||[]).filter(i=>i.status!=="cancelled")}else{let e=await T("/api/workspace/automations");this._automations=e.automations||[]}}catch(e){w.emit("toast:show",{message:e.message,type:"error"})}finally{this._loading=!1,this._render()}}_renderBody(){var i;if(this._loading)return'<div style="padding:28px;text-align:center;color:var(--text-muted);font-size:13px;">\u0110ang t\u1EA3i d\u1EEF li\u1EC7u\u2026</div>';if(this._tab==="memory")return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          ZEROXAI t\u1EF1 \u0111\u1ED9ng ghi nh\u1EDB khi b\u1EA1n nh\u1EAFn <em>"H\xE3y nh\u1EDB..."</em> ho\u1EB7c b\u1EA1n c\xF3 th\u1EC3 th\xEAm tr\u1EF1c ti\u1EBFp b\xEAn d\u01B0\u1EDBi. B\u1ED9 nh\u1EDB n\xE0y \u0111i theo b\u1EA1n \u1EDF m\u1ECDi cu\u1ED9c tr\xF2 chuy\u1EC7n.
        </div>
        <form id="zsMemForm" class="zs-form-row">
          <input class="zs-input" id="zsMemText" placeholder="V\xED d\u1EE5: C\xF4ng ty t\xF4i l\xE0 ABC, b\xE1o c\xE1o lu\xF4n d\xF9ng \u0111\u01A1n v\u1ECB VN\u0110 v\xE0 gi\u1ECDng v\u0103n s\xFAc t\xEDch\u2026" required />
          <button type="submit" class="mac-btn mac-btn-primary">L\u01B0u ghi nh\u1EDB</button>
        </form>
        ${this._memories.length?this._memories.map(s=>`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;">${b(s.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${s.source==="auto"?"AI t\u1EF1 ghi nh\u1EDB t\u1EEB h\u1ED9i tho\u1EA1i":s.source==="chat"?"T\u1EF1 h\u1ECDc t\u1EEB Chat":s.source==="tool"?"AI l\u01B0u theo y\xEAu c\u1EA7u":"Th\xEAm th\u1EE7 c\xF4ng"}</div>
            </div>
            <button type="button" class="mac-icon-btn" data-del-mem="${b(s.id)}" title="X\xF3a ghi nh\u1EDB">${_("trash",14,1.8)}</button>
          </div>
        `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c ghi nh\u1EDB n\xE0o.</div>'}
      `;if(this._tab==="brain"){let s=this._stats||{},o=s.experiences?Math.round(100*s.success/s.experiences):0,d=n=>new Date(n*1e3).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          M\u1ED7i l\u1EA7n ZEROXAI d\xF9ng c\xF4ng c\u1EE5 \u0111\u1EC1u \u0111\u01B0\u1EE3c ghi l\u1EA1i. Khi c\xF4ng c\u1EE5 l\u1ED7i ho\u1EB7c b\u1EA1n ch\u1EA5m \u{1F44E}, AI t\u1EF1 r\xFAt <b>b\xE0i h\u1ECDc</b>; tr\u01B0\u1EDBc m\u1ED7i vi\u1EC7c m\u1EDBi, c\xE1c b\xE0i h\u1ECDc li\xEAn quan \u0111\u01B0\u1EE3c n\u1EA1p v\xE0o \u0111\u1EC3 l\xE0m t\u1ED1t h\u01A1n. B\u1EA1n c\xF3 th\u1EC3 t\u1EF1 d\u1EA1y, s\u1EEDa, t\u1EAFt ho\u1EB7c x\xF3a b\xE0i h\u1ECDc.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="mac-badge">Kinh nghi\u1EC7m: <b>${s.experiences||0}</b></span>
          <span class="mac-badge mac-badge-green">Th\xE0nh c\xF4ng: <b>${o}%</b></span>
          <span class="mac-badge">\u{1F44D} ${s.thumbs_up||0} \xB7 \u{1F44E} ${s.thumbs_down||0}</span>
          <span class="mac-badge mac-badge-blue">B\xE0i h\u1ECDc: <b>${s.lessons_active||0}</b>/${s.lessons||0} \xB7 \u0111\xE3 d\xF9ng ${s.lesson_uses||0} l\u1EA7n</span>
        </div>
        <form id="zsLessonForm" class="zs-form-row">
          <input class="zs-input" id="zsLessonText" placeholder="D\u1EA1y AI m\u1ED9t b\xE0i h\u1ECDc, vd: B\xE1o c\xE1o g\u1EEDi s\u1EBFp lu\xF4n c\xF3 b\u1EA3ng s\u1ED1 li\u1EC7u v\xE0 t\u1ED1i \u0111a 1 trang" required />
          <input class="zs-input" id="zsLessonTool" placeholder="C\xF4ng c\u1EE5 (t\xF9y ch\u1ECDn, vd: genreport.generate)" style="max-width:220px;" />
          <button type="submit" class="mac-btn mac-btn-primary">D\u1EA1y AI</button>
        </form>
        <strong style="font-size:13px;">B\xE0i h\u1ECDc</strong>
        ${this._lessons.length?this._lessons.map(n=>`
          <div class="zs-card" style="${n.active?"":"opacity:.55;"}">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;" contenteditable="true" data-edit-lesson="${b(n.id)}" title="B\u1EA5m \u0111\u1EC3 s\u1EEDa, r\u1EDDi \xF4 \u0111\u1EC3 l\u01B0u">${b(n.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">
                ${n.tool?`${b(n.tool)} \xB7 `:""}${n.source==="manual"?"B\u1EA1n d\u1EA1y":n.source==="auto:feedback"?"H\u1ECDc t\u1EEB \u{1F44E}":"T\u1EF1 h\u1ECDc t\u1EEB l\u1ED7i"} \xB7 \u0111i\u1EC3m ${Number(n.score).toFixed(1)} \xB7 d\xF9ng ${n.uses} l\u1EA7n${n.has_vector?"":" \xB7 ch\u01B0a c\xF3 vector"}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-lesson="${b(n.id)}" data-next-en="${n.active?"0":"1"}" style="font-size:12px;padding:5px 9px;">${n.active?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-lesson="${b(n.id)}" title="X\xF3a b\xE0i h\u1ECDc">${_("trash",14,1.8)}</button>
            </div>
          </div>
        `).join(""):'<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 b\xE0i h\u1ECDc n\xE0o \u2014 AI s\u1EBD t\u1EF1 h\u1ECDc khi c\xF3 l\u1ED7i ho\u1EB7c khi b\u1EA1n ch\u1EA5m \u{1F44E}.</div>'}
        <strong style="font-size:13px;">L\u1EA7n ch\u1EA1y g\u1EA7n \u0111\xE2y</strong>
        ${this._exps.map(n=>`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;"><span class="mac-badge ${n.ok?"mac-badge-green":""}" style="font-size:10.5px;">${n.ok?"OK":"L\u1ED7i"}</span> <b>${b(n.tool)}</b> \xB7 ${d(n.created_at)} \xB7 ${(n.duration_ms/1e3).toFixed(1)}s</div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${b(n.prompt||n.summary||"")}</div>
              ${n.error?`<div style="font-size:11.5px;color:var(--color-danger,#d33);margin-top:2px;">${b(n.error.slice(0,200))}</div>`:""}
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${b(n.id)}" data-rating="1" style="font-size:13px;padding:4px 8px;${n.rating>0?"background:var(--bg-surface-secondary);":""}">\u{1F44D}</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${b(n.id)}" data-rating="-1" style="font-size:13px;padding:4px 8px;${n.rating<0?"background:var(--bg-surface-secondary);":""}">\u{1F44E}</button>
            </div>
          </div>
        `).join("")}
      `}if(this._tab==="skills")return`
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
        ${this._skills.map(s=>{var o;return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;">
                <strong style="font-size:13.5px;">${b(s.name)}</strong>
                <span class="mac-badge ${s.enabled?"mac-badge-green":""}" style="font-size:10.5px;">${s.enabled?"\u0110ang b\u1EADt":"\u0110ang t\u1EAFt"}</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${b(s.description||s.instructions.slice(0,140))}</div>
              ${(o=s.triggers)!=null&&o.length?`<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">T\u1EEB kh\xF3a: ${b(s.triggers.join(", "))}</div>`:""}
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-sk="${b(s.id)}" data-next-en="${s.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${s.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-sk="${b(s.id)}" title="X\xF3a skill">${_("trash",14,1.8)}</button>
            </div>
          </div>
        `}).join("")}
      `;if(this._tab==="recipes"){let s=o=>`
        <div class="zs-card">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${b(o.emoji)} ${b(o.name)}</strong>
              <span class="mac-badge" style="font-size:10.5px;">${o.steps.length} b\u01B0\u1EDBc</span>
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${b(o.description)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${b(o.steps.join(" \u2192 "))} \xB7 ${b(o.hint||"")}</div>
          </div>
          ${o.saved?`<button type="button" class="mac-icon-btn" data-del-recipe="${b(o.slug)}" title="Xo\xE1 quy tr\xECnh">${_("trash",14,1.8)}</button>`:""}
        </div>`;return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Quy tr\xECnh n\u1ED1i nhi\u1EC1u Studio th\xE0nh m\u1ED9t l\u1EC7nh. Ch\u1ECDn \u1EDF \xF4 <b>\u{1F9E9} Quy tr\xECnh</b> c\u1EA1nh n\xFAt g\u1EEDi (ho\u1EB7c nh\u1EAFn t\u1EF1 nhi\xEAn, vd "l\xE0m bi\xEAn b\u1EA3n h\u1ECDp" k\xE8m file ghi \xE2m).
          Sau m\u1ED9t l\u01B0\u1EE3t ch\u1EA1y nhi\u1EC1u b\u01B0\u1EDBc \u01B0ng \xFD, b\u1EA5m <b>\u{1F9E9} L\u01B0u th\xE0nh quy tr\xECnh</b> d\u01B0\u1EDBi c\xE2u tr\u1EA3 l\u1EDDi \u0111\u1EC3 d\xF9ng l\u1EA1i.
        </div>
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">C\u1EE7a t\xF4i</div>
        ${this._recipes.saved.length?this._recipes.saved.map(s).join(""):'<div style="padding:10px;color:var(--text-muted);font-size:12.5px;">Ch\u01B0a l\u01B0u quy tr\xECnh n\xE0o.</div>'}
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">C\xF3 s\u1EB5n</div>
        ${this._recipes.builtin.map(s).join("")}
      `}if(this._tab==="watchers"){let s={page:"Trang web",news:"Tin t\u1EE9c",github:"GitHub",youtube:"YouTube",value:"Con s\u1ED1"},o={ok:["\u0110ang canh","mac-badge-green"],new:["Ch\u1EDD ghi m\u1ED1c","mac-badge-blue"],retrying:["\u0110ang th\u1EED l\u1EA1i",""],error:["L\u1ED7i",""]},d=l=>l?new Date(l).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}):"\u2014",n=l=>l%60===0?`${l/60} gi\u1EDD`:`${l} ph\xFAt`;return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Giao cho ZEROXAI canh m\u1ED9t ngu\u1ED3n l\xE2u d\xE0i \u2014 ch\u1EC9 b\xE1o (chu\xF4ng + cu\u1ED9c tr\xF2 chuy\u1EC7n \u201C[Theo d\xF5i] \u2026\u201D) khi c\xF3 thay \u0111\u1ED5i \u0111\xE1ng ch\xFA \xFD.
          C\xF3 th\u1EC3 nh\u1EAFn ngay trong chat, v\xED d\u1EE5: <em>\u201Cb\xE1o t\xF4i khi c\xF3 tin m\u1EDBi v\u1EC1 VinFast\u201D</em>, <em>\u201Ctheo d\xF5i https://\u2026 b\xE1o khi c\xF3 ch\u1EEF "tuy\u1EC3n k\u1EBF to\xE1n"\u201D</em>,
          <em>\u201Ctheo d\xF5i gi\xE1 v\xE0ng SJC \u1EDF https://\u2026 b\xE1o khi tr\xEAn 160 tri\u1EC7u\u201D</em>, <em>\u201Ctheo d\xF5i k\xEAnh https://youtube.com/@\u2026\u201D</em>.
        </div>
        <form id="zsWatchForm" class="zs-form-row">
          <input class="zs-input" id="zsWatchReq" placeholder="C\u1EA7n theo d\xF5i g\xEC? (vd: b\xE1o t\xF4i khi c\xF3 tin m\u1EDBi v\u1EC1 gi\xE1 \u0111i\u1EC7n)" required />
          <button type="submit" class="mac-btn mac-btn-primary">+ Giao theo d\xF5i</button>
        </form>
        ${this._watchers.length?this._watchers.map(l=>{let[x,r]=l.enabled?o[l.status]||o.new:["\u0110ang t\u1EAFt",""];return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;">${b(l.name)}</strong>
                <span class="mac-badge" style="font-size:10.5px;">${b(s[l.kind]||l.kind)} \xB7 m\u1ED7i ${n(l.interval_minutes)}</span>
                <span class="mac-badge ${r}" style="font-size:10.5px;">${x}</span>
                ${l.alerts?`<span class="mac-badge mac-badge-blue" style="font-size:10.5px;">\u{1F514} ${l.alerts} l\u1EA7n b\xE1o</span>`:""}
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;word-break:break-all;">${b(l.target)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">
                Ki\u1EC3m tra l\u1EA7n cu\u1ED1i: ${d(l.last_check_at)}${l.last_summary?` \u2014 ${b(l.last_summary)}`:""}
                ${l.last_error?`<br><span style="color:#e11d48;">L\u1ED7i: ${b(l.last_error)} (t\u1EF1 th\u1EED l\u1EA1i l\xFAc ${d(l.next_check_at)})</span>`:""}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-check-watch="${b(l.id)}" style="font-size:12px;padding:5px 9px;">Ki\u1EC3m tra ngay</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-watch="${b(l.id)}" data-next-en="${l.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${l.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-watch="${b(l.id)}" title="Xo\xE1 theo d\xF5i">${_("trash",14,1.8)}</button>
            </div>
          </div>`}).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c theo d\xF5i n\xE0o.</div>'}
      `}if(this._tab==="goals"){let s={active:["\u0110ang ch\u1EA1y","mac-badge-green"],paused:["T\u1EA1m d\u1EEBng",""],done:["Ho\xE0n th\xE0nh","mac-badge-blue"]},o={todo:"\u2B1C",running:"\u23F3",done:"\u2705",skipped:"\u23ED\uFE0F",needs_approval:"\u26A0\uFE0F",error:"\u274C",blocked:"\u26D4"},d=n=>n?n.split("-").reverse().slice(0,2).join("/"):"\u2014";return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Giao m\u1ED9t m\u1EE5c ti\xEAu nhi\u1EC1u ng\xE0y \u2014 ZEROXAI chia th\xE0nh c\xE1c b\u01B0\u1EDBc, <strong>\u{1F916} t\u1EF1 l\xE0m</strong> ph\u1EA7n chu\u1EA9n b\u1ECB (nghi\xEAn c\u1EE9u, so\u1EA1n t\xE0i li\u1EC7u, l\u1EADp b\u1EA3ng\u2026) m\u1ED7i ng\xE0y m\u1ED9t b\u01B0\u1EDBc,
          nh\u1EAFc <strong>\u{1F464} vi\u1EC7c c\u1EE7a b\u1EA1n</strong> khi t\u1EDBi h\u1EA1n v\xE0 b\xE1o ti\u1EBFn \u0111\u1ED9 \u1EDF chu\xF4ng + b\u1EA3n tin s\xE1ng. Nh\u1EAFn trong chat c\u0169ng \u0111\u01B0\u1EE3c:
          <em>\u201Cm\u1EE5c ti\xEAu: chu\u1EA9n b\u1ECB ra m\u1EAFt s\u01A1n ch\u1ED1ng th\u1EA5m m\u1EDBi tr\u01B0\u1EDBc 1/3\u201D</em>, <em>\u201Cxong b\u01B0\u1EDBc 2\u201D</em>, <em>\u201Cti\u1EBFn \u0111\u1ED9 m\u1EE5c ti\xEAu\u201D</em>.
        </div>
        <form id="zsGoalForm" class="zs-form-row">
          <input class="zs-input" id="zsGoalReq" placeholder="M\u1EE5c ti\xEAu d\xE0i h\u1EA1n (vd: t\u0103ng 1.000 kh\xE1ch \u0111\u0103ng k\xFD b\u1EA3n tin trong 2 th\xE1ng)" required />
          <input class="zs-input" id="zsGoalDl" type="date" title="H\u1EA1n ch\xF3t (tu\u1EF3 ch\u1ECDn)" style="max-width:150px;" />
          <button type="submit" class="mac-btn mac-btn-primary" id="zsGoalBtn">+ Giao m\u1EE5c ti\xEAu</button>
        </form>
        ${(i=this._goals)!=null&&i.length?this._goals.map(n=>{let[l,x]=n.progress||[0,0],[r,u]=s[n.status]||[n.status,""];return`
          <div class="zs-card" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong style="font-size:13.5px;flex:1;min-width:160px;">\u{1F3AF} ${b(n.title)}</strong>
              <span class="mac-badge ${u}" style="font-size:10.5px;">${r}</span>
              <span class="mac-badge" style="font-size:10.5px;">${l}/${x} b\u01B0\u1EDBc${n.deadline?` \xB7 h\u1EA1n ${d(n.deadline)}/${n.deadline.slice(0,4)}`:""}</span>
              ${n.next_auto&&n.status==="active"?`<button type="button" class="mac-btn mac-btn-ghost" data-run-goal="${b(n.id)}" style="font-size:12px;padding:5px 9px;">L\xE0m b\u01B0\u1EDBc ti\u1EBFp ngay</button>`:""}
              ${n.status!=="done"?`<button type="button" class="mac-btn mac-btn-ghost" data-pause-goal="${b(n.id)}" data-next="${n.status==="paused"?"active":"paused"}" style="font-size:12px;padding:5px 9px;">${n.status==="paused"?"Ch\u1EA1y ti\u1EBFp":"T\u1EA1m d\u1EEBng"}</button>`:""}
              <button type="button" class="mac-icon-btn" data-del-goal="${b(n.id)}" title="Xo\xE1 m\u1EE5c ti\xEAu">${_("trash",14,1.8)}</button>
            </div>
            <div style="height:6px;border-radius:4px;background:var(--bg-surface-secondary);margin:8px 0 6px;overflow:hidden;">
              <div style="height:100%;width:${x?Math.round(l/x*100):0}%;background:var(--accent-primary);"></div>
            </div>
            ${(n.steps||[]).map(h=>`
              <div style="display:flex;gap:8px;align-items:flex-start;font-size:12.5px;padding:3px 0;">
                <span title="${b(h.status)}">${o[h.status]||"\u2B1C"}</span>
                <div style="flex:1;min-width:0;">
                  <div><strong>${h.n}.</strong> ${h.kind==="auto"?"\u{1F916}":"\u{1F464}"} ${b(h.title)} <span style="color:var(--text-muted);">\xB7 h\u1EA1n ${d(h.due)}</span></div>
                  ${h.result?`<div style="color:var(--text-muted);font-size:11.5px;margin-top:2px;">${b(h.result)}</div>`:""}
                </div>
                ${h.status==="blocked"&&h.kind==="auto"?`<button type="button" class="mac-btn mac-btn-ghost" data-step-goal="${b(n.id)}" data-step="${b(h.id)}" data-done="0" style="font-size:11.5px;padding:3px 8px;">L\xE0m l\u1EA1i</button>`:""}
                ${h.status==="running"?"":`<button type="button" class="mac-btn mac-btn-ghost" data-step-goal="${b(n.id)}" data-step="${b(h.id)}" data-done="${["done","skipped"].includes(h.status)?"0":"1"}" style="font-size:11.5px;padding:3px 8px;">${["done","skipped"].includes(h.status)?"B\u1ECF \u0111\xE1nh d\u1EA5u":"\u0110\xE3 xong"}</button>`}
              </div>`).join("")}
          </div>`}).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c ti\xEAu d\xE0i h\u1EA1n n\xE0o.</div>'}
      `}return`
      <div style="font-size:12.5px;color:var(--text-secondary);">
        \u0110\u1EB7t l\u1ECBch \u0111\u1EC3 ZEROXAI t\u1EF1 \u0111\u1ED9ng ch\u1EA1y nghi\xEAn c\u1EE9u, t\u1ED5ng h\u1EE3p tin t\u1EE9c ho\u1EB7c xu\u1EA5t b\xE1o c\xE1o v\xE0 l\u01B0u k\u1EBFt qu\u1EA3 th\xE0nh cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi.
      </div>
      <form id="zsAutoForm" style="display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px;border:1px solid var(--border-primary);background:var(--bg-surface-secondary);">
        <div class="zs-form-row">
          <input class="zs-input" id="zsAutoName" placeholder="T\xEAn l\u1ECBch (vd: \u0110i\u1EC3m tin s\xE1ng 8h)" required />
          <select class="zs-input" id="zsAutoType" style="max-width:140px;">
            <option value="daily">H\u1EB1ng ng\xE0y</option>
            <option value="weekly">H\u1EB1ng tu\u1EA7n</option>
            <option value="monthly">H\u1EB1ng th\xE1ng</option>
            <option value="interval">M\u1ED7i N ph\xFAt</option>
          </select>
          <input class="zs-input" id="zsAutoTime" value="08:00" placeholder="08:00" style="max-width:100px;" />
          <select class="zs-input" id="zsAutoProj" style="max-width:180px;">
            <option value="">Kh\xF4ng g\u1EAFn d\u1EF1 \xE1n</option>
            ${(v.projects||[]).map(s=>`<option value="${b(s.id)}">${b(s.name)}</option>`).join("")}
          </select>
        </div>
        <div class="zs-form-row" id="zsAutoWeek" style="display:none;gap:10px;flex-wrap:wrap;font-size:12.5px;">
          ${Lt.map((s,o)=>`<label style="display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" value="${o}" ${o===0?"checked":""} /> ${s}</label>`).join("")}
        </div>
        <div class="zs-form-row" id="zsAutoMonth" style="display:none;align-items:center;gap:8px;font-size:12.5px;">
          Ng\xE0y <input class="zs-input" id="zsAutoDom" type="number" min="1" max="31" value="1" style="max-width:80px;" /> m\u1ED7i th\xE1ng (31 = ng\xE0y cu\u1ED1i th\xE1ng)
        </div>
        <textarea class="zs-textarea" id="zsAutoPrompt" placeholder="L\u1EC7nh giao cho ZEROXAI (vd: T\xECm ki\u1EBFm tr\xEAn m\u1EA1ng tin t\u1EE9c c\xF4ng ngh\u1EC7 AI m\u1EDBi nh\u1EA5t h\xF4m nay r\u1ED3i t\xF3m t\u1EAFt 5 \xFD ch\xEDnh)" required></textarea>
        <div style="display:flex;justify-content:flex-end;">
          <button type="submit" class="mac-btn mac-btn-primary">+ T\u1EA1o l\u1ECBch t\u1EF1 \u0111\u1ED9ng</button>
        </div>
      </form>
      ${this._automations.length?this._automations.map(s=>`
        <div class="zs-card">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${b(s.name)}</strong>
              <span class="mac-badge ${s.enabled?"mac-badge-blue":""}" style="font-size:10.5px;">
                ${b(Ot(s))}
              </span>
              ${s.last_status?`<span class="mac-badge ${s.last_status==="ok"?"mac-badge-green":""}" style="font-size:10.5px;">L\u1EA7n cu\u1ED1i: ${s.last_status==="ok"?"Th\xE0nh c\xF4ng":"L\u1ED7i"}</span>`:""}
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${b(s.prompt)}</div>
            ${s.last_summary?`<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">K\u1EBFt qu\u1EA3 g\u1EA7n nh\u1EA5t: ${b(s.last_summary)}</div>`:""}
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="mac-btn mac-btn-ghost" data-run-auto="${b(s.id)}" style="font-size:12px;padding:5px 9px;">Ch\u1EA1y ngay</button>
            <button type="button" class="mac-btn mac-btn-ghost" data-toggle-auto="${b(s.id)}" data-next-en="${s.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${s.enabled?"T\u1EAFt":"B\u1EADt"}</button>
            <button type="button" class="mac-icon-btn" data-del-auto="${b(s.id)}" title="X\xF3a l\u1ECBch">${_("trash",14,1.8)}</button>
          </div>
        </div>
      `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 t\u1EF1 \u0111\u1ED9ng n\xE0o.</div>'}
    `}_render(){var e,i,s,o,d,n,l,x;this._el&&(this._el.innerHTML=`
      <div class="zs-modal" role="dialog" aria-label="ZEROXAI Brain Studio">
        <div class="zs-modal-head">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <strong style="font-size:14.5px;">ZEROXAI Brain Studio</strong>
            <div class="zs-tabs">
              <button type="button" class="zs-tab ${this._tab==="memory"?"active":""}" data-zs-tab="memory">B\u1ED9 nh\u1EDB (Memory)</button>
              <button type="button" class="zs-tab ${this._tab==="brain"?"active":""}" data-zs-tab="brain">Kinh nghi\u1EC7m</button>
              <button type="button" class="zs-tab ${this._tab==="skills"?"active":""}" data-zs-tab="skills">Skill Studio</button>
              <button type="button" class="zs-tab ${this._tab==="automations"?"active":""}" data-zs-tab="automations">L\u1ECBch t\u1EF1 \u0111\u1ED9ng</button>
              <button type="button" class="zs-tab ${this._tab==="watchers"?"active":""}" data-zs-tab="watchers">Theo d\xF5i</button>
              <button type="button" class="zs-tab ${this._tab==="recipes"?"active":""}" data-zs-tab="recipes">Quy tr\xECnh</button>
              <button type="button" class="zs-tab ${this._tab==="goals"?"active":""}" data-zs-tab="goals">M\u1EE5c ti\xEAu</button>
            </div>
          </div>
          <button type="button" class="mac-icon-btn" id="zsCloseBtn" title="\u0110\xF3ng">${_("x",15,2)}</button>
        </div>
        <div class="zs-modal-body">${this._renderBody()}</div>
      </div>
    `,(e=this._el.querySelector("#zsCloseBtn"))==null||e.addEventListener("click",()=>this.close()),this._el.querySelectorAll("[data-zs-tab]").forEach(r=>{r.addEventListener("click",()=>{this._tab=r.dataset.zsTab,this._loadCurrent()})}),(i=this._el.querySelector("#zsMemForm"))==null||i.addEventListener("submit",async r=>{var h,f;r.preventDefault();let u=(f=(h=this._el.querySelector("#zsMemText"))==null?void 0:h.value)==null?void 0:f.trim();if(u)try{await T("/api/workspace/memory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:u})}),w.emit("toast:show",{message:"\u0110\xE3 l\u01B0u v\xE0o ZEROXAI Memory",type:"success"}),await this._loadCurrent()}catch(S){w.emit("toast:show",{message:S.message,type:"error"})}}),this._el.querySelectorAll("[data-del-mem]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/workspace/memory/${encodeURIComponent(r.dataset.delMem)}`,{method:"DELETE"}),await this._loadCurrent()})}),(s=this._el.querySelector("#zsLessonForm"))==null||s.addEventListener("submit",async r=>{var f,S,C,y;r.preventDefault();let u=(S=(f=this._el.querySelector("#zsLessonText"))==null?void 0:f.value)==null?void 0:S.trim(),h=((y=(C=this._el.querySelector("#zsLessonTool"))==null?void 0:C.value)==null?void 0:y.trim())||"";if(u)try{await T("/api/brain/lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:u,tool:h})}),w.emit("toast:show",{message:"\u0110\xE3 d\u1EA1y AI b\xE0i h\u1ECDc m\u1EDBi",type:"success"}),await this._loadCurrent()}catch(m){w.emit("toast:show",{message:m.message,type:"error"})}}),this._el.querySelectorAll("[data-edit-lesson]").forEach(r=>{let u=r.textContent.trim();r.addEventListener("blur",async()=>{let h=r.textContent.trim();!h||h===u||await T(`/api/brain/lessons/${encodeURIComponent(r.dataset.editLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:h})}).then(()=>w.emit("toast:show",{message:"\u0110\xE3 s\u1EEDa b\xE0i h\u1ECDc",type:"success"})).catch(f=>w.emit("toast:show",{message:f.message,type:"error"}))})}),this._el.querySelectorAll("[data-toggle-lesson]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/brain/lessons/${encodeURIComponent(r.dataset.toggleLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({active:r.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-lesson]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/brain/lessons/${encodeURIComponent(r.dataset.delLesson)}`,{method:"DELETE"}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-rate-exp]").forEach(r=>{r.addEventListener("click",async()=>{let u=Number(r.dataset.rating),h=u<0&&window.prompt("Ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? (AI s\u1EBD r\xFAt b\xE0i h\u1ECDc t\u1EEB g\xF3p \xFD n\xE0y)")||"";try{await T("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:r.dataset.rateExp,rating:u,note:h})}),w.emit("toast:show",{message:u>0?"C\u1EA3m \u01A1n! \u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt b\xE0i h\u1ECDc",type:"success"}),await this._loadCurrent()}catch(f){w.emit("toast:show",{message:f.message,type:"error"})}})}),(o=this._el.querySelector("#zsSkillForm"))==null||o.addEventListener("submit",async r=>{var C,y,m,M,A,k,I,L;r.preventDefault();let u=(y=(C=this._el.querySelector("#zsSkName"))==null?void 0:C.value)==null?void 0:y.trim(),h=((M=(m=this._el.querySelector("#zsSkTriggers"))==null?void 0:m.value)==null?void 0:M.trim())||"",f=((k=(A=this._el.querySelector("#zsSkDesc"))==null?void 0:A.value)==null?void 0:k.trim())||"",S=(L=(I=this._el.querySelector("#zsSkBody"))==null?void 0:I.value)==null?void 0:L.trim();if(!(!u||!S))try{await T("/api/workspace/skills",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:u,triggers:h,description:f,instructions:S})}),w.emit("toast:show",{message:`\u0110\xE3 l\u01B0u Skill "${u}"`,type:"success"}),await this._loadCurrent()}catch(B){w.emit("toast:show",{message:B.message,type:"error"})}}),this._el.querySelectorAll("[data-toggle-sk]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/workspace/skills/${encodeURIComponent(r.dataset.toggleSk)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:r.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-sk]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/workspace/skills/${encodeURIComponent(r.dataset.delSk)}`,{method:"DELETE"}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-recipe]").forEach(r=>{r.addEventListener("click",async()=>{await v.deleteRecipe(r.dataset.delRecipe),await this._loadCurrent()})}),(d=this._el.querySelector("#zsWatchForm"))==null||d.addEventListener("submit",async r=>{var h,f;r.preventDefault();let u=(f=(h=this._el.querySelector("#zsWatchReq"))==null?void 0:h.value)==null?void 0:f.trim();if(u)try{let S=await T("/api/workspace/watchers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({request:u})});w.emit("toast:show",{message:`\u0110\xE3 giao theo d\xF5i: ${S.description}`,type:"success"}),await this._loadCurrent()}catch(S){w.emit("toast:show",{message:S.message,type:"error"})}}),this._el.querySelectorAll("[data-check-watch]").forEach(r=>{r.addEventListener("click",async()=>{r.disabled=!0,r.textContent="\u0110ang ki\u1EC3m tra\u2026";try{let u=await fetch(`/api/workspace/watchers/${encodeURIComponent(r.dataset.checkWatch)}/check`,{method:"POST"}),h=await u.json().catch(()=>({}));h.ok?(w.emit("toast:show",{message:h.alerted?`C\xF3 thay \u0111\u1ED5i: ${h.summary} \u2014 \u0111\xE3 ghi v\xE0o Chat`:h.summary,type:"success"}),h.alerted&&v.loadAll().catch(()=>{})):w.emit("toast:show",{message:h.error||`L\u1ED7i ${u.status}`,type:"error"})}finally{await this._loadCurrent()}})}),this._el.querySelectorAll("[data-toggle-watch]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/workspace/watchers/${encodeURIComponent(r.dataset.toggleWatch)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:r.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-watch]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/workspace/watchers/${encodeURIComponent(r.dataset.delWatch)}`,{method:"DELETE"}),await this._loadCurrent()})}),(n=this._el.querySelector("#zsGoalForm"))==null||n.addEventListener("submit",async r=>{var S,C,y;r.preventDefault();let u=(C=(S=this._el.querySelector("#zsGoalReq"))==null?void 0:S.value)==null?void 0:C.trim(),h=((y=this._el.querySelector("#zsGoalDl"))==null?void 0:y.value)||null;if(!u)return;let f=this._el.querySelector("#zsGoalBtn");f&&(f.disabled=!0,f.textContent="\u0110ang l\u1EADp k\u1EBF ho\u1EA1ch\u2026");try{let m=await T("/api/workspace/goals",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({request:u,deadline:h})});w.emit("toast:show",{message:`\u0110\xE3 l\u1EADp k\u1EBF ho\u1EA1ch ${m.goal.steps.length} b\u01B0\u1EDBc cho \u201C${m.goal.title}\u201D`,type:"success"}),await this._loadCurrent()}catch(m){w.emit("toast:show",{message:m.message,type:"error"}),f&&(f.disabled=!1,f.textContent="+ Giao m\u1EE5c ti\xEAu")}}),this._el.querySelectorAll("[data-run-goal]").forEach(r=>{r.addEventListener("click",async()=>{r.disabled=!0;try{let u=await T(`/api/workspace/goals/${encodeURIComponent(r.dataset.runGoal)}/run`,{method:"POST"});w.emit("toast:show",{message:`\u0110ang l\xE0m b\u01B0\u1EDBc ${u.step}: ${u.title} \u2014 xong s\u1EBD b\xE1o \u1EDF chu\xF4ng`,type:"success"}),setTimeout(()=>this._tab==="goals"&&this._el&&this._loadCurrent(),1500)}catch(u){w.emit("toast:show",{message:u.message,type:"error"}),r.disabled=!1}})}),this._el.querySelectorAll("[data-pause-goal]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/workspace/goals/${encodeURIComponent(r.dataset.pauseGoal)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:r.dataset.next})}).catch(u=>w.emit("toast:show",{message:u.message,type:"error"})),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-goal]").forEach(r=>{r.addEventListener("click",async()=>{window.confirm("Xo\xE1 m\u1EE5c ti\xEAu n\xE0y? K\u1EBFt qu\u1EA3 c\xE1c b\u01B0\u1EDBc v\u1EABn c\xF2n trong cu\u1ED9c tr\xF2 chuy\u1EC7n c\u1EE7a m\u1EE5c ti\xEAu.")&&(await T(`/api/workspace/goals/${encodeURIComponent(r.dataset.delGoal)}`,{method:"DELETE"}),await this._loadCurrent())})}),this._el.querySelectorAll("[data-step-goal]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/workspace/goals/${encodeURIComponent(r.dataset.stepGoal)}/steps/${encodeURIComponent(r.dataset.step)}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({done:r.dataset.done==="1"})}).catch(u=>w.emit("toast:show",{message:u.message,type:"error"})),await this._loadCurrent()})}),(l=this._el.querySelector("#zsAutoType"))==null||l.addEventListener("change",r=>{let u=r.target.value;this._el.querySelector("#zsAutoWeek").style.display=u==="weekly"?"flex":"none",this._el.querySelector("#zsAutoMonth").style.display=u==="monthly"?"flex":"none";let h=this._el.querySelector("#zsAutoTime");h.placeholder=u==="interval"?"s\u1ED1 ph\xFAt":"08:00",u==="interval"&&h.value.includes(":")&&(h.value="60"),u!=="interval"&&!h.value.includes(":")&&(h.value="08:00")}),(x=this._el.querySelector("#zsAutoForm"))==null||x.addEventListener("submit",async r=>{var M,A,k,I,L,B,H,W,Z;r.preventDefault();let u=(A=(M=this._el.querySelector("#zsAutoName"))==null?void 0:M.value)==null?void 0:A.trim(),h=((k=this._el.querySelector("#zsAutoType"))==null?void 0:k.value)||"daily",f=((L=(I=this._el.querySelector("#zsAutoTime"))==null?void 0:I.value)==null?void 0:L.trim())||"08:00",S=((B=this._el.querySelector("#zsAutoProj"))==null?void 0:B.value)||null,C=(W=(H=this._el.querySelector("#zsAutoPrompt"))==null?void 0:H.value)==null?void 0:W.trim(),y=[...this._el.querySelectorAll("#zsAutoWeek input:checked")].map(X=>Number(X.value)),m=parseInt((Z=this._el.querySelector("#zsAutoDom"))==null?void 0:Z.value,10)||1;if(!(!u||!C))try{await T("/api/workspace/automations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:u,prompt:C,schedule_type:h,time_hhmm:h==="interval"?"08:00":f,interval_minutes:h==="interval"&&parseInt(f,10)||60,weekdays:y,day_of_month:m,project_id:S})}),w.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o l\u1ECBch "${u}"`,type:"success"}),await this._loadCurrent()}catch(X){w.emit("toast:show",{message:X.message,type:"error"})}}),this._el.querySelectorAll("[data-run-auto]").forEach(r=>{r.addEventListener("click",async()=>{r.disabled=!0,r.textContent="\u0110ang ch\u1EA1y\u2026";try{await T(`/api/workspace/automations/${encodeURIComponent(r.dataset.runAuto)}/run`,{method:"POST"}),w.emit("toast:show",{message:"\u0110\xE3 ch\u1EA1y xong l\u1ECBch t\u1EF1 \u0111\u1ED9ng \u2014 k\u1EBFt qu\u1EA3 \u0111\xE3 l\u01B0u v\xE0o Chat!",type:"success"}),v.loadAll().catch(()=>{}),await this._loadCurrent()}catch(u){w.emit("toast:show",{message:u.message,type:"error"}),r.disabled=!1,r.textContent="Ch\u1EA1y ngay"}})}),this._el.querySelectorAll("[data-toggle-auto]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/workspace/automations/${encodeURIComponent(r.dataset.toggleAuto)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:r.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-auto]").forEach(r=>{r.addEventListener("click",async()=>{await T(`/api/workspace/automations/${encodeURIComponent(r.dataset.delAuto)}`,{method:"DELETE"}),await this._loadCurrent()})}))}},qt=new tt;var Rt=/^(?:hãy )?(?:subscribe|đăng ký|cảm ơn (?:các bạn|bạn) đã (?:theo dõi|xem|lắng nghe))|^(?:\W|\s)*$|^(?:ừm?|à|ờ|hmm+)\W*$/i,It="zx_voice_tts",et={idle:"",listening:"\u{1F399}\uFE0F \u0110ang nghe\u2026 (n\xF3i xong ng\u1EEBng m\u1ED9t nh\u1ECBp)",transcribing:"\u270D\uFE0F \u0110ang ch\xE9p l\u1EDDi (Whisper)\u2026",thinking:"\u{1F9E0} ZEROXAI \u0111ang tr\u1EA3 l\u1EDDi\u2026",speaking:"\u{1F50A} \u0110ang \u0111\u1ECDc c\xE2u tr\u1EA3 l\u1EDDi\u2026"},Et=a=>new Promise(e=>setTimeout(e,a)),V=class{constructor({send:e,onState:i}){this.send=e,this.onState=i||(()=>{}),this.state="idle",this.handsFree=!1,this.tts=localStorage.getItem(It)||"voxcpm",this._stream=null,this._rec=null,this._audio=null,this._jobs=new Set,this._run=0}static supported(){var e;return!!((e=navigator.mediaDevices)!=null&&e.getUserMedia&&window.MediaRecorder)}setTts(e){this.tts=e,localStorage.setItem(It,e)}_set(e,i=""){this.state=e,this.onState(e,i)}_error(e){this.onState(this.state,e,!0)}get busy(){return this.state!=="idle"}async toggleMic(){var i;if(this.state==="listening"){(i=this._rec)==null||i.stop();return}if(this.state==="speaking"){if(this._stopAudio(),this.handsFree)return}else if(this.state!=="idle"||this.handsFree)return;let e=++this._run;await this._turn(e),e===this._run&&this._finish()}async toggleHandsFree(){if(this.handsFree){this.stop();return}this.handsFree=!0,this.onState(this.state);let e=++this._run;for(this._stopAudio();this.handsFree&&e===this._run&&await this._turn(e)!=="error";);e===this._run&&(this.handsFree=!1,this._finish())}stop(){var e;this._run++,this.handsFree=!1;try{((e=this._rec)==null?void 0:e.state)==="recording"&&this._rec.stop()}catch{}this._stopAudio(),this._jobs.forEach(i=>fetch(`/api/job/${encodeURIComponent(i)}/cancel`,{method:"POST"}).catch(()=>{})),this._jobs.clear(),this._finish()}_finish(){this._stream&&(this._stream.getTracks().forEach(e=>e.stop()),this._stream=null),this._set("idle")}_stopAudio(){var e;if(this._audio){try{this._audio.pause()}catch{}this._audio=null}try{(e=window.speechSynthesis)==null||e.cancel()}catch{}}async _turn(e){let i;try{i=await this._listen(e)}catch(d){return this._error((d==null?void 0:d.name)==="NotAllowedError"?"Tr\xECnh duy\u1EC7t ch\u01B0a cho ph\xE9p d\xF9ng micro \u2014 b\u1EA5m bi\u1EC3u t\u01B0\u1EE3ng \u1ED5 kho\xE1 tr\xEAn thanh \u0111\u1ECBa ch\u1EC9 \u0111\u1EC3 cho ph\xE9p.":`Kh\xF4ng m\u1EDF \u0111\u01B0\u1EE3c micro: ${(d==null?void 0:d.message)||d}`),"error"}if(!i||e!==this._run)return"skip";this._set("transcribing");let s="";try{s=await this._transcribe(i,e)}catch(d){return this._error(`L\u1ED7i ch\xE9p l\u1EDDi: ${d.message}`),await Et(1500),"skip"}if(e!==this._run||(s=(s||"").trim(),s.length<2||Rt.test(s)))return"skip";this._set("thinking",s);let o=await this.send(s);if(e!==this._run||!o)return"skip";if(this.tts!=="off"){this._set("speaking");try{await this._speak(o,e)}catch{}}return"ok"}async _listen(e){this._stream||(this._stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!0,noiseSuppression:!0,autoGainControl:!0}})),this._set("listening");let i=["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus","audio/mp4"].find(y=>{var m;return(m=MediaRecorder.isTypeSupported)==null?void 0:m.call(MediaRecorder,y)})||"",s=new MediaRecorder(this._stream,i?{mimeType:i}:void 0);this._rec=s;let o=[];s.ondataavailable=y=>{var m;(m=y.data)!=null&&m.size&&o.push(y.data)};let d=window.AudioContext||window.webkitAudioContext,n=d?new d:null,l=null;n&&(l=n.createAnalyser(),l.fftSize=1024,n.createMediaStreamSource(this._stream).connect(l));let x=new Float32Array(1024),r=performance.now(),u=.008,h=!1,f=r,S=new Promise(y=>{s.onstop=y});s.start(250);let C=setInterval(()=>{if(e!==this._run){clearInterval(C);try{s.stop()}catch{}return}let y=performance.now();if(l){l.getFloatTimeDomainData(x);let m=0;for(let A=0;A<x.length;A++)m+=x[A]*x[A];let M=Math.sqrt(m/x.length);y-r<300?u=Math.max(u,M):M>Math.max(.02,u*2.5)&&(h=!0,f=y)}else h=!0;if(h&&y-f>1300||!h&&y-r>8e3||y-r>45e3){clearInterval(C);try{s.stop()}catch{}}},100);return await S,clearInterval(C),n==null||n.close().catch(()=>{}),this._rec=null,!this.handsFree&&this._stream&&(this._stream.getTracks().forEach(y=>y.stop()),this._stream=null),!h||e!==this._run?null:new Blob(o,{type:s.mimeType||"audio/webm"})}async _job(e,i,s=18e4){this._jobs.add(e);let o=Date.now();try{for(;i===this._run;){let d=await fetch(`/api/job/${encodeURIComponent(e)}`),n=await d.json().catch(()=>({}));if(n.status==="completed")return n.result||{};if(["failed","cancelled"].includes(n.status)||!d.ok)throw new Error(n.message||n.error||"t\xE1c v\u1EE5 l\u1ED7i");if(Date.now()-o>s)throw new Error("qu\xE1 l\xE2u");await Et(700)}return null}finally{this._jobs.delete(e)}}async _transcribe(e,i){let s=new FormData;s.append("audio",e,e.type.includes("mp4")?"voice.m4a":e.type.includes("ogg")?"voice.ogg":"voice.webm");let o=await fetch("/api/voice/listen",{method:"POST",body:s}),d=await o.json().catch(()=>({}));if(!o.ok)throw new Error(d.error||`HTTP ${o.status}`);let n=await this._job(d.job_id,i,12e4);return(n==null?void 0:n.text)||""}async _startTts(e,i){let s=await fetch("/api/voice/speak",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:e,part:i})}),o=await s.json().catch(()=>({}));if(!s.ok)throw new Error(o.error||`HTTP ${s.status}`);return o}async _speak(e,i){if(this.tts==="browser")return this._speakBrowser(e,i);let s;try{s=await this._startTts(e,0)}catch(n){return/Không có nội dung/.test(n.message)?null:this._speakBrowser(e,i)}let o=s.parts>1?this._startTts(e,1).catch(()=>null):null,d=[s.job_id];try{let n=await this._job(s.job_id,i);if(!n||i!==this._run)return null;let l=o?await o:null;l&&d.push(l.job_id);let x=l?this._job(l.job_id,i).catch(()=>null):null;await this._play(n.audio_url,i);let r=x?await x:null;r&&i===this._run&&await this._play(r.audio_url,i)}catch{if(i===this._run)return this._speakBrowser(s.text,i)}return null}_play(e,i){return new Promise(s=>{if(!e||i!==this._run){s();return}let o=new Audio(e);this._audio=o;let d=()=>{this._audio===o&&(this._audio=null),s()};o.onended=d,o.onerror=d,o.onpause=()=>{o.ended||d()},o.play().catch(d)})}async _speakBrowser(e,i){let s=window.speechSynthesis;if(!s)return null;let o=String(e||"").split(/\n\s*\**Nguồn/)[0].replace(/```[\s\S]*?```/g," ").replace(/!?\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/https?:\/\/\S+/g,"").replace(/\[\d{1,3}\]/g,"").replace(/[*_`#|>]+/g," ").replace(/\s+/g," ").trim().slice(0,600);return o?new Promise(d=>{if(i!==this._run){d();return}let n=new SpeechSynthesisUtterance(o);n.lang="vi-VN";let l=s.getVoices().find(x=>/^vi/i.test(x.lang));l&&(n.voice=l),n.onend=d,n.onerror=d,s.cancel(),s.speak(n)}):null}};var p=a=>String(a!=null?a:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function K(a){let e=String(a!=null?a:"").replace(/\r\n/g,`
`).trim();if(!e)return"";let i=[],s=e.replace(/```(\w*)\n([\s\S]*?)```/g,(u,h,f)=>{let S=i.length;return i.push(`<pre><code>${p(f.trimEnd())}</code></pre>`),`@@CODEBLOCK_${S}@@`}),o=u=>p(u).replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*(?!\*)/g,"$1<em>$2</em>"),d=s.split(`
`),n=[],l=!1,x=!1,r=()=>{l&&(n.push("</ul>"),l=!1),x&&(n.push("</ol>"),x=!1)};for(let u of d){let h=u.trim();if(!h){r();continue}let f=h.match(/^@@CODEBLOCK_(\d+)@@$/);if(f){r(),n.push(i[Number(f[1])]);continue}let S=h.match(/^(\d+)\.\s+(.+)$/);if(S){l&&(n.push("</ul>"),l=!1),x||(n.push(`<ol start="${S[1]}">`),x=!0),n.push(`<li>${o(S[2])}</li>`);continue}let C=h.match(/^[-*•]\s+(.+)$/);if(C){x&&(n.push("</ol>"),x=!1),l||(n.push("<ul>"),l=!0),n.push(`<li>${o(C[1])}</li>`);continue}r();let y=h.match(/^#{1,4}\s+(.+)$/);y?n.push(`<p><strong>${o(y[1])}</strong></p>`):n.push(`<p>${o(h)}</p>`)}return r(),n.join("")}var se={id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5",status:"active",_activeId:null,_search:"",_sending:!1,_sendingTarget:null,_pendingUserMsg:null,_liveSteps:[],_streamText:"",_abortCtrl:null,_swarmOpen:!1,_swarmMode:!1,_swarm:null,_attachments:[],_collapsedProjects:new Set,_expandedFileFolders:new Set,_movingConvId:null,_liveJobStates:{},_liveJobTimers:{},_bgPoll:null,_expert:"",_recipe:"",_unsub:null,async render(a){var s;this.unmount(a),document.body.classList.add("route-chat"),v.loaded||await v.loadAll();let e=sessionStorage.getItem("sonxit_open_conv");e&&(sessionStorage.removeItem("sonxit_open_conv"),this._activeId=e);let i=v.pendingPrompt;if(i){v.pendingPrompt=null;let o=await v.createConversation({title:(i.content||"H\u1ED9i tho\u1EA1i m\u1EDBi").slice(0,60),project_id:i.project_id||O.getState().activeProjectId});this._activeId=o.id,this._draw(a),await this._dispatchMessage(a,i.content,i.attachments||[]);return}(!this._activeId||!v.conversations.some(o=>o.id===this._activeId))&&(this._activeId=((s=v.conversations[0])==null?void 0:s.id)||null),this._unsub=w.on("workspace:updated",()=>this._draw(a)),this._draw(a)},_detectSendingTarget(a,e){let i=String(a||"").toLowerCase(),s=(e||[]).some(n=>n.kind==="image"),o=(e||[]).some(n=>n.kind==="video"),d=(e||[]).some(n=>n.kind==="audio");return o||/khung hình|fps|hz|video/.test(i)?{id:"video",name:"Video Workspace",route:"/video"}:s||/upscale|phóng to|làm nét|tách nền|xóa nền|khử mờ|khử nhiễu|khuôn mặt/.test(i)?{id:"image",name:"Image Workspace",route:"/Image"}:d||/bóc băng|transcribe|phụ đề/.test(i)?{id:"whisper",name:"Whisper Speech AI",route:"/Whisper"}:/đúng luật|trái luật|pháp luật|bộ luật|nghị định|thông tư|lương ot|tăng ca|làm thêm giờ|hợp đồng lao động|thử việc|bảo hiểm xã hội|nghỉ việc|sa thải|phạt nguội|mức phạt/.test(i)?{id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal"}:null},_thinkingStepsFor(a){return a?["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh",`G\u1ECDi module ${a.name}`,"Ch\u1EDD x\u1EED l\xFD & t\u1ED5ng h\u1EE3p k\u1EBFt qu\u1EA3","R\xE0 so\xE1t & \u0111\u1ECBnh d\u1EA1ng c\xE2u tr\u1EA3 l\u1EDDi"]:["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n","G\u1ECDi m\xF4 h\xECnh ZEROXAI (Ollama local)","T\u1ED5ng h\u1EE3p & r\xE0 so\xE1t n\u1ED9i dung","\u0110\u1ECBnh d\u1EA1ng & g\u1EEDi k\u1EBFt qu\u1EA3"]},_ensureLiveJobPoll(a,e){if(!(e!=null&&e.id)||!(e!=null&&e.poll_url))return;let i=this._liveJobStates[e.id];if(i&&["completed","failed","cancelled"].includes(i.status)||this._liveJobTimers[e.id])return;let s=async()=>{var o;try{let d=await fetch(e.poll_url);if(!d.ok)return;let n=await d.json(),l=n.job||n;this._liveJobStates[e.id]=l,["completed","failed","cancelled"].includes(l.status)&&(clearInterval(this._liveJobTimers[e.id]),delete this._liveJobTimers[e.id]),((o=N.currentModule)==null?void 0:o.id)==="chat"&&this._draw(a)}catch{}};s(),this._liveJobTimers[e.id]=setInterval(s,1500)},async _dispatchMessage(a,e,i=[],{voice:s=!1}={}){var x,r,u,h;if(!e&&!i.length||this._sending)return null;let o=null;if(!this._activeId){let f=await v.createConversation({project_id:null});this._activeId=f.id}this._sending=!0,this._pendingUserMsg={id:"pending_u",role:"user",content:e,attachments:i},this._sendingTarget=this._detectSendingTarget(e,i),this._liveSteps=[{label:"Ph\xE2n t\xEDch y\xEAu c\u1EA7u & ng\u1EEF c\u1EA3nh",status:"active"}],this._streamText="",this._abortCtrl=new AbortController;let d=new Set;(x=this._sendingTarget)!=null&&x.id&&O.beginModuleWork&&(O.beginModuleWork(this._sendingTarget.id),d.add(this._sendingTarget.id)),this._draw(a);let n=a.querySelector("#chatStream");n&&(n.scrollTop=n.scrollHeight);let l=!1;try{let f=((r=a.querySelector("#chatModelSel"))==null?void 0:r.value)||null,S=this._recipe||null;this._recipe="";let C=await v.sendMessageStream(this._activeId,{content:e,attachments:i,model:f,expert:this._expert||null,recipe:S,voice:s},(y,m)=>{var M,A;if(y==="token"){this._streamText+=m.t||"",!l&&((M=N.currentModule)==null?void 0:M.id)==="chat"&&(l=!0,requestAnimationFrame(()=>{l=!1;let k=a.querySelector("#chatStreamLive");if(k){k.style.display="block",k.innerHTML=K(this._streamText)+'<span class="sx-stream-caret">\u258D</span>';let I=a.querySelector("#chatStream");I&&I.scrollHeight-I.scrollTop-I.clientHeight<140&&(I.scrollTop=I.scrollHeight)}}));return}if(y==="replace"){this._streamText=m.text||this._streamText;let k=a.querySelector("#chatStreamLive");k&&(k.innerHTML=K(this._streamText));return}if(y==="step")this._liveSteps.forEach(k=>{k.status==="active"&&(k.status="done")}),this._liveSteps.push({label:m.label||"\u0110ang x\u1EED l\xFD",status:"active"});else if(y==="step_done")this._liveSteps.forEach(k=>{k.status==="active"&&(k.status="done")}),this._liveSteps.push({label:m.label,status:"done"});else if(y==="window_open")R.openWindow(m);else if(y==="cursor_action")R.queueCursorAction(m);else if(y==="window_artifact")R.addArtifact(m.id,m.artifact);else if(y==="window_progress")R.updateProgress(m.id,m);else if(y==="window_done")R.finishWindow(m);else if(y==="tool_start")this._liveSteps.forEach(k=>{k.status==="active"&&(k.status="done")}),this._liveSteps.push({label:m.label||`\u0110ang g\u1ECDi ${m.tool}`,status:"active"}),m.module_id&&!d.has(m.module_id)&&O.beginModuleWork&&(O.beginModuleWork(m.module_id),d.add(m.module_id));else if(y==="tool_end"){let k=this._liveSteps[this._liveSteps.length-1];k&&(k.status=m.ok?"done":"error",m.summary&&(k.label=m.summary)),m.module_id&&d.has(m.module_id)&&O.endModuleWork&&(O.endModuleWork(m.module_id),d.delete(m.module_id))}if(((A=N.currentModule)==null?void 0:A.id)==="chat"){this._draw(a);let k=a.querySelector("#chatStream");k&&(k.scrollTop=k.scrollHeight)}},{signal:this._abortCtrl.signal});o=(C==null?void 0:C.assistant_message)||null,v.runningIds=(v.runningIds||[]).filter(y=>y!==this._activeId),(u=o==null?void 0:o.artifacts)!=null&&u.length&&v.loadAll().catch(()=>{}),((h=o==null?void 0:o.action)==null?void 0:h.type)==="navigate"&&o.action.route&&(w.emit("toast:show",{message:`ZEROXAI \u0111ang m\u1EDF ${o.action.name}\u2026`,type:"info"}),setTimeout(()=>N.navigate(o.action.route),550))}catch(f){(f==null?void 0:f.name)==="AbortError"?(w.emit("toast:show",{message:"\u0110\xE3 d\u1EEBng ph\u1EA3n h\u1ED3i c\u1EE7a ZEROXAI",type:"info"}),v.loadAll().catch(()=>{})):w.emit("toast:show",{message:f.message||"Kh\xF4ng th\u1EC3 g\u1EEDi tin nh\u1EAFn",type:"error"})}finally{d.forEach(S=>{var C,y;return(y=(C=O).endModuleWork)==null?void 0:y.call(C,S)}),this._sending=!1,this._abortCtrl=null,this._streamText="",this._pendingUserMsg=null,this._sendingTarget=null,this._liveSteps=[],this._attachments=[],this._draw(a);let f=a.querySelector("#chatStream");f&&(f.scrollTop=f.scrollHeight)}return o},_ensureVoice(a){return this._voice||(this._voice=new V({send:async e=>{let i=await this._dispatchMessage(this._container||a,e,[],{voice:!0});return(i==null?void 0:i.content)||null},onState:(e,i,s)=>{s&&i&&w.emit("toast:show",{message:i,type:"error"}),this._paintVoice(this._container||a)}})),this._voice},_paintVoice(a){var l;let e=this._voice,i=(e==null?void 0:e.state)||"idle",s=!!(e!=null&&e.handsFree),o=a==null?void 0:a.querySelector("#chatVoiceBar");o&&(o.style.display=i!=="idle"||s?"flex":"none");let d=a==null?void 0:a.querySelector("#chatVoiceStatus");d&&(d.textContent=et[i]||(s?"\u{1F3A7} R\u1EA3nh tay \u0111ang b\u1EADt":"")),(l=a==null?void 0:a.querySelector("#chatMicBtn"))==null||l.classList.toggle("is-live",i==="listening");let n=a==null?void 0:a.querySelector("#chatHandsFreeBtn");n&&n.classList.toggle("is-on",s)},_draw(a){var W,Z,X,st,it,at,nt,ot,rt,lt,ct,dt,ht,pt,ut,mt,gt,vt,yt,bt,ft,_t,xt,wt,$t,St,kt;this._container=a;let e=this._search.trim().toLowerCase(),i=v.conversations,s=t=>!e||(t.title||"").toLowerCase().includes(e),o=v.projects,d=v.files,n=i.filter(t=>!t.project_id&&s(t)),l=i.find(t=>t.id===this._activeId)||null,x=l!=null&&l.project_id?o.find(t=>t.id===l.project_id):null,r=x?d.filter(t=>t.project_id===x.id):[],u=v.ollamaModels||[],h=!this._sending&&!!l&&(v.runningIds||[]).includes(l.id),f=(t,c)=>`
      <div class="sx-conv-item ${t.id===this._activeId?"active":""}" data-conv-id="${p(t.id)}">
        ${t.pinned?`<span style="color:var(--accent-primary);display:inline-flex;">${_("pin",12,2)}</span>`:""}
        <span class="sx-conv-title" title="${p(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}">${p(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}</span>
        <span class="sx-conv-actions">
          ${c?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-eject-conv="${p(t.id)}" title="Khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n (AI s\u1EBD ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n)">${_("x",12,2.2)}</button>`:o.length?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-move-conv="${p(t.id)}" title="\u0110\u01B0a v\xE0o d\u1EF1 \xE1n (AI s\u1EBD hi\u1EC3u t\u1EC7p & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n)">${_("projects",12,2)}</button>`:""}
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-rename-conv="${p(t.id)}" title="\u0110\u1ED5i t\xEAn">${_("edit",12,2)}</button>
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-del-conv="${p(t.id)}" title="X\xF3a">${_("trash",12,2)}</button>
        </span>
      </div>
      ${this._movingConvId===t.id&&!c?`
        <div style="display:flex;gap:4px;padding:4px 6px 6px;">
          <select class="sx-composer-select" data-move-select="${p(t.id)}" style="flex:1;height:26px;font-size:11.5px;">
            <option value="">Ch\u1ECDn d\u1EF1 \xE1n\u2026</option>
            ${o.map(g=>`<option value="${p(g.id)}">${p(g.name)}</option>`).join("")}
          </select>
          <button type="button" class="mac-icon-btn" style="width:26px;height:26px;" data-move-cancel title="H\u1EE7y">${_("x",12,2)}</button>
        </div>`:""}`;if(a.innerHTML=`
      <h1 class="sr-only">AI Assistant</h1>
      <div class="sx-chat-shell">
        <aside class="sx-chat-list-col" id="chatListCol">
          <div class="sx-chat-list-head">
            <button type="button" class="btn btn-primary btn-sm" id="btnNewStandaloneConv" style="width:100%;justify-content:center;">
              ${_("plus",15,2)} Cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi
            </button>
            <input type="search" class="mac-sidebar-search" id="chatSearchInput" aria-label="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i" placeholder="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i\u2026" value="${p(this._search)}" style="padding-left:10px;" />
          </div>

          <div class="sx-chat-list-body">
            <!-- NG\u0102N 1: D\u1EF0 \xC1N -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>D\u1EF1 \xE1n (${o.length})</span>
                <button type="button" class="mac-icon-btn" id="btnQuickNewProject" style="width:24px;height:24px;" title="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi" aria-label="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi">${_("plus",13,2.2)}</button>
              </div>

              ${o.length?o.map(t=>{let c=i.filter(q=>q.project_id===t.id&&s(q)),g=d.filter(q=>q.project_id===t.id),z=this._collapsedProjects.has(t.id),P=this._expandedFileFolders.has(t.id);return`
                  <div class="sx-proj-node">
                    <div class="sx-proj-row" data-toggle-proj="${p(t.id)}">
                      <span style="display:inline-flex;color:var(--accent-primary);">${_("projects",14,2)}</span>
                      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p(t.name)}</span>
                      <span class="mac-nav-badge" style="font-size:10.5px;">${c.length}</span>
                      <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-new-proj-chat="${p(t.id)}" title="T\u1EA1o chat con trong d\u1EF1 \xE1n ${p(t.name)}">${_("plus",12,2.2)}</button>
                    </div>
                    ${z?"":`
                      <div class="sx-proj-children">
                        <div class="sx-proj-files-box">
                          <div class="sx-proj-files-head" data-toggle-pfiles="${p(t.id)}">
                            <span style="display:inline-flex;align-items:center;gap:5px;">
                              ${_("files",12,2)} T\u1EC7p d\u1EF1 \xE1n (${g.length})
                            </span>
                            <button type="button" class="mac-icon-btn" style="width:20px;height:20px;" data-upload-pfile="${p(t.id)}" title="T\u1EA3i t\u1EC7p v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n">${_("upload",11,2.2)}</button>
                          </div>
                          ${P?g.length?g.map(q=>`
                            <div class="sx-proj-file-row" data-inspect-pfile="${p(q.id)}">
                              <span style="display:inline-flex;">${_("file",11,2)}</span>
                              <span class="sx-proj-file-name" title="${p(q.name)}">${p(q.name)}</span>
                              <button type="button" class="mac-icon-btn" style="width:18px;height:18px;" data-del-pfile="${p(q.id)}" title="X\xF3a t\u1EC7p">${_("x",10,2.2)}</button>
                            </div>`).join(""):'<div style="font-size:11px;color:var(--text-muted);padding:2px 4px;">Ch\u01B0a c\xF3 t\u1EC7p. Nh\u1EA5n n\xFAt t\u1EA3i l\xEAn \u0111\u1EC3 AI \u0111\u1ECDc & l\xE0m vi\u1EC7c.</div>':""}
                        </div>
                        ${c.length?c.map(q=>f(q,!0)).join(""):'<div style="font-size:11.5px;color:var(--text-muted);padding:4px 8px;">Ch\u01B0a c\xF3 chat con</div>'}
                      </div>`}
                  </div>`}).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 d\u1EF1 \xE1n. Nh\u1EA5n <b>+</b> \u0111\u1EC3 t\u1EA1o d\u1EF1 \xE1n & th\u01B0 m\u1EE5c t\u1EC7p ri\xEAng.</div>'}
            </div>

            <div class="sx-chat-pane-divider"></div>

            <!-- NG\u0102N 2: C\xC1C CU\u1ED8C TR\xD2 CHUY\u1EC6N (CHAT L\u1EBA) -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>C\xE1c cu\u1ED9c tr\xF2 chuy\u1EC7n (${n.length})</span>
              </div>
              ${n.length?n.map(t=>f(t,!1)).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 cu\u1ED9c tr\xF2 chuy\u1EC7n l\u1EBB n\xE0o.</div>'}
            </div>
          </div>

          <input type="file" id="projFolderUploadInput" multiple hidden />
        </aside>

        <section class="sx-chat-main">
          <div class="sx-chat-topbar">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;">
              <button type="button" class="mac-icon-btn" id="chatListToggle" title="Danh s\xE1ch h\u1ED9i tho\u1EA1i">${_("list",16,1.9)}</button>
              <b style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p(l?l.title:"ZEROXAI \u2014 by buitienthanhdev")}</b>
              ${l?x?`<span class="sx-ctx-banner" title="ZEROXAI \u0111ang tham chi\u1EBFu m\xF4 t\u1EA3 & t\u1EC7p c\u1EE7a d\u1EF1 \xE1n n\xE0y">${_("projects",12,2)} ${p(x.name)} \xB7 ${r.length} t\u1EC7p</span>`:'<span class="sx-ctx-banner standalone">Chat l\u1EBB \xB7 Kh\xF4ng tham chi\u1EBFu d\u1EF1 \xE1n</span>':""}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              ${l?`
                <select class="sx-composer-select" id="chatProjBind" aria-label="Chuy\u1EC3n d\u1EF1 \xE1n cho cu\u1ED9c tr\xF2 chuy\u1EC7n">
                  <option value="">\u2014 Chat l\u1EBB (khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n) \u2014</option>
                  ${o.map(t=>`<option value="${p(t.id)}" ${t.id===l.project_id?"selected":""}>D\u1EF1 \xE1n: ${p(t.name)}</option>`).join("")}
                </select>`:""}
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleSwarmSplit" title="M\u1EDF/\u0110\xF3ng kh\xF4ng gian l\xE0m vi\u1EC7c \u0110\u1ED9i Agent (Canvas \xB7 Browser \xB7 Code) ngay b\xEAn ph\u1EA3i" style="padding:4px 9px;font-size:11.5px;${this._swarmOpen?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${_("grid",13,2)} \u0110\u1ED9i Agent
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnOpenBrainStudio" title="Qu\u1EA3n l\xFD B\u1ED9 nh\u1EDB d\xE0i h\u1EA1n (Memory), Skill Studio v\xE0 L\u1ECBch t\u1EF1 \u0111\u1ED9ng" style="padding:4px 9px;font-size:11.5px;">
                ${_("sparkle",13,2)} Brain Studio
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleLiveStage" title="B\u1EADt/T\u1EAFt c\u1EEDa s\u1ED5 tr\u1EF1c quan & con tr\u1ECF AI con" style="padding:4px 9px;font-size:11.5px;${R.enabled?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${_("eye",13,2)} Live View
              </button>
              <span class="sx-ctx-banner" title="ZEROXAI \u0111\xE3 kh\xF3a c\u1ED1 \u0111\u1ECBnh m\xF4 h\xECnh qwen4:35b-a3b" style="font-size:11.5px;padding:4px 9px;">
                ${_("lock",12,2)} qwen4:35b-a3b
              </span>
            </div>
          </div>

          <div class="sx-chat-stream" id="chatStream">
            <div class="sx-chat-stream-inner">
              ${(W=l==null?void 0:l.messages)!=null&&W.length||this._pendingUserMsg?[...(l==null?void 0:l.messages)||[],...this._pendingUserMsg?[this._pendingUserMsg]:[]].map(t=>{var Ct,Tt,zt,At;let c=t.error?p(t.error):t.role==="assistant"?K(t.content):p((t.content||"").trim()),g=(Ct=t.attachments)!=null&&Ct.length?`<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">${t.attachments.map($=>`<span class="sx-attach-chip">${_("file",12,2)} ${p($.name)}</span>`).join("")}</div>`:"",z=(Tt=t.execution_steps)!=null&&Tt.length?`<div class="sx-exec-steps">${t.execution_steps.map($=>`<div class="sx-exec-step">${_("check",13,2.4)}<span>${p($)}</span></div>`).join("")}</div>`:"",P=(zt=t.artifacts)!=null&&zt.length?`<div class="sx-artifacts">${t.artifacts.map($=>`
                      <div class="sx-artifact-card">
                        ${$.kind==="image"?`<a href="${p($.url)}" target="_blank" rel="noopener"><img class="sx-artifact-img" src="${p($.url)}" alt="${p($.name)}" loading="lazy" /></a>`:""}
                        ${$.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test($.name||"")?`<audio controls src="${p($.url)}" style="width:100%;height:34px;margin-bottom:6px;"></audio>`:""}
                        <div class="sx-artifact-meta">
                          <div style="min-width:0;">
                            <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p($.name)}</b>
                            <small>${$.width&&$.height?`${$.width} \xD7 ${$.height} px \xB7 `:""}${p($.source||"ZEROXAI")}</small>
                          </div>
                          <div style="display:flex;gap:6px;flex-shrink:0;">
                            <a class="btn btn-primary btn-sm" href="${p($.url)}?download=1" download="${p($.name)}">${_("download",13,2)} T\u1EA3i v\u1EC1</a>
                            <a class="btn btn-secondary btn-sm" href="${p($.url)}" target="_blank" rel="noopener">${_("eye",13,2)} Xem</a>
                          </div>
                        </div>
                      </div>`).join("")}</div>`:"",q=(()=>{let $=t.live_job;if(!$)return"";let E=this._liveJobStates[$.id]||{status:"queued",progress:0,message:"\u0110ang kh\u1EDFi t\u1EA1o t\xE1c v\u1EE5\u2026"};if(E.status==="completed")return`
                      <div class="sx-artifacts">
                        <div class="sx-artifact-card">
                          ${$.type==="video"?`<video class="sx-artifact-img" src="${p($.result_url)}" controls playsinline></video>`:""}
                          <div class="sx-artifact-meta">
                            <div style="min-width:0;">
                              <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p($.filename||"result.mp4")}</b>
                              <small>Ho\xE0n t\u1EA5t 100% \xB7 ${p($.module_name)} (ZEROXAI)</small>
                            </div>
                            <div style="display:flex;gap:6px;flex-shrink:0;">
                              <a class="btn btn-primary btn-sm" href="${p($.result_url)}?download=1" download="${p($.filename||"result.mp4")}">${_("download",13,2)} T\u1EA3i v\u1EC1</a>
                              <a class="btn btn-secondary btn-sm" href="${p($.result_url)}" target="_blank" rel="noopener">${_("eye",13,2)} Xem</a>
                            </div>
                          </div>
                        </div>
                      </div>`;if(E.status==="failed"||E.status==="cancelled")return`<div class="sx-job-card" style="border-color:rgba(217,72,72,0.4);"><div style="color:var(--status-error);font-weight:600;font-size:13px;">T\xE1c v\u1EE5 ${p($.module_name)} th\u1EA5t b\u1EA1i: ${p(E.error_message||E.message||E.status)}</div></div>`;let J=typeof E.progress=="number"?E.progress<=1?Math.round(E.progress*100):Math.round(E.progress):0,G=Math.max(0,Math.min(100,J)),Pt=E.eta_s?` \xB7 c\xF2n ~${Math.round(E.eta_s)}s`:"";return`
                    <div class="sx-job-card">
                      <div class="sx-job-card-head">
                        <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                          ${p($.module_name)} <span class="mac-working-dots"><i></i><i></i><i></i></span>
                        </span>
                        <span class="sx-job-pct">${G}%</span>
                      </div>
                      <div class="sx-job-bar"><div class="sx-job-bar-fill ${G===0?"indeterminate":""}" style="${G>0?`width:${G}%`:""}"></div></div>
                      <div class="sx-job-foot">
                        <span>${p(E.message||E.stage||"\u0110ang x\u1EED l\xFD\u2026")}${Pt}</span>
                        <button type="button" class="btn btn-secondary btn-sm" data-open-tool="${p($.route)}" style="padding:3px 9px;font-size:11.5px;">${_("arrow",12,2)} M\u1EDF ${p($.module_name)}</button>
                      </div>
                    </div>`})(),F=t.role==="assistant"&&t.experience_id?`<div class="sx-rate" style="display:flex;gap:4px;margin-top:4px;opacity:.75;">${[[1,"\u{1F44D}","Tr\u1EA3 l\u1EDDi t\u1ED1t"],[-1,"\u{1F44E}","Ch\u01B0a t\u1ED1t \u2014 AI s\u1EBD r\xFAt kinh nghi\u1EC7m"]].map(([$,E,J])=>`<button type="button" class="mac-btn mac-btn-ghost" data-rate-msg="${p(t.experience_id)}" data-rating="${$}" title="${J}" style="font-size:12.5px;padding:2px 7px;${t.rating===$?"background:var(--bg-surface-secondary);opacity:1;":""}">${E}</button>`).join("")}</div>`:"",D=t.role==="assistant"&&(t.plan_steps||[]).length>=2&&!(t.recipe&&!t.recipe.startsWith("u-"))?`<div style="margin-top:4px;"><button type="button" class="btn btn-secondary btn-sm" data-save-recipe="${p(t.id)}" title="L\u01B0u chu\u1ED7i ${t.plan_steps.length} b\u01B0\u1EDBc n\xE0y \u0111\u1EC3 l\u1EA7n sau ch\u1EA1y l\u1EA1i b\u1EB1ng m\u1ED9t l\u1EA7n ch\u1ECDn" style="font-size:11.5px;padding:3px 9px;">\u{1F9E9} L\u01B0u th\xE0nh quy tr\xECnh</button></div>`:"",U=t.role==="assistant"&&t.approval,Mt=U?U.status==="pending"?`<div style="margin-top:6px;display:flex;gap:6px;"><button type="button" class="btn btn-primary btn-sm" data-approve="${p(U.id)}" data-ok="1">\u2705 Duy\u1EC7t</button><button type="button" class="btn btn-secondary btn-sm" data-approve="${p(U.id)}" data-ok="0">\u2716 T\u1EEB ch\u1ED1i</button></div>`:`<div style="margin-top:4px;font-size:11.5px;opacity:.7;">${U.status==="approved"?"\u2705 \u0110\xE3 duy\u1EC7t":U.status==="rejected"?"\u2716 \u0110\xE3 t\u1EEB ch\u1ED1i":"\u231B H\u1EBFt h\u1EA1n duy\u1EC7t"}</div>`:"";return`<div class="sx-msg sx-msg-${t.role}">${z}<div class="sx-bubble ${t.error?"sx-msg-error":""}">${c}${g}${Mt}</div>${q}${P}${(At=t.suggested_tools)!=null&&At.length?`<div class="sx-tool-recs">${t.suggested_tools.map($=>`<button type="button" class="sx-tool-pill" data-open-tool="${p($.route)}">${_("arrow",13,2)} M\u1EDF ${p($.name)}</button>`).join("")}</div>`:""}${F}${D}</div>`}).join(""):`
                <div style="text-align:center;padding:56px 16px;color:var(--text-secondary);">
                  <div style="margin-bottom:10px;color:var(--accent-primary);">${_("spark",28,1.8)}</div>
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
                      ${this._sendingTarget?`<button type="button" class="btn btn-secondary btn-sm" data-open-tool="${p(this._sendingTarget.route)}" style="padding:3px 9px;font-size:11.5px;">${_("arrow",12,2)} M\u1EDF ${p(this._sendingTarget.name)}</button>`:""}
                    </div>
                    <div class="sx-thinking-steps">
                      ${(this._liveSteps.length?this._liveSteps:[{label:"\u0110ang ph\xE2n t\xEDch y\xEAu c\u1EA7u\u2026",status:"active"}]).map(t=>`
                        <div class="sx-tstep ${t.status==="done"?"done":t.status==="active"?"active":""}">
                          <span class="sx-tstep-dot"></span>
                          <span>${p(t.label)}${t.status==="active"?"\u2026":""}</span>
                        </div>`).join("")}
                    </div>
                    <div class="sx-stream-live" id="chatStreamLive" style="display:${this._streamText?"block":"none"};margin-top:10px;">${this._streamText?K(this._streamText)+'<span class="sx-stream-caret">\u258D</span>':""}</div>
                  </div>
                </div>`:""}
              ${h?`
                <div class="sx-msg sx-msg-assistant">
                  <div class="sx-thinking-card">
                    <div class="sx-thinking-head">
                      <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                        <span>ZEROXAI v\u1EABn \u0111ang x\u1EED l\xFD tin nh\u1EAFn n\xE0y</span>
                        <span class="mac-working-dots" aria-label="\u0110ang l\xE0m vi\u1EC7c"><i></i><i></i><i></i></span>
                      </span>
                      <button type="button" class="btn btn-secondary btn-sm" id="chatBgStop" style="padding:3px 9px;font-size:11.5px;">\u25A0 D\u1EEBng</button>
                    </div>
                    <div class="sx-thinking-steps">
                      <div class="sx-tstep active"><span class="sx-tstep-dot"></span><span>C\xE2u tr\u1EA3 l\u1EDDi s\u1EBD t\u1EF1 hi\u1EC7n khi xong. C\xF3 th\u1EC3 \u0111\xF3ng trang, k\u1EBFt qu\u1EA3 kh\xF4ng m\u1EA5t.</span></div>
                    </div>
                  </div>
                </div>`:""}
            </div>
          </div>

          <div class="sx-chat-compose-wrap">
            <form class="sx-composer" id="chatComposer">
              <textarea id="chatInput" aria-label="Nh\u1EAFn cho ZEROXAI" placeholder="${x?`Nh\u1EAFn cho ZEROXAI trong d\u1EF1 \xE1n ${p(x.name)}\u2026`:"Nh\u1EAFn cho ZEROXAI\u2026"}" rows="2" ${this._sending||h?"disabled":""}></textarea>
              <div class="sx-composer-attachments" id="chatAttachList"></div>
              <div class="sx-voice-bar" id="chatVoiceBar" style="display:${(((Z=this._voice)==null?void 0:Z.state)||"idle")!=="idle"||(X=this._voice)!=null&&X.handsFree?"flex":"none"};">
                <span class="sx-voice-dot"></span>
                <span id="chatVoiceStatus">${p(et[((st=this._voice)==null?void 0:st.state)||"idle"]||((it=this._voice)!=null&&it.handsFree?"\u{1F3A7} R\u1EA3nh tay \u0111ang b\u1EADt":""))}</span>
                <select id="chatVoiceTts" class="sx-composer-select" title="C\xE1ch \u0111\u1ECDc c\xE2u tr\u1EA3 l\u1EDDi">
                  ${[["voxcpm","\u{1F50A} Gi\u1ECDng AI (VoxCPM)"],["browser","\u26A1 Gi\u1ECDng m\xE1y (nhanh)"],["off","\u{1F507} Kh\xF4ng \u0111\u1ECDc"]].map(([t,c])=>{var g;return`<option value="${t}" ${(((g=this._voice)==null?void 0:g.tts)||localStorage.getItem("zx_voice_tts")||"voxcpm")===t?"selected":""}>${c}</option>`}).join("")}
                </select>
                <button type="button" class="btn btn-secondary btn-sm" id="chatVoiceStop" style="padding:3px 9px;font-size:11.5px;">\u25A0 T\u1EAFt gi\u1ECDng n\xF3i</button>
              </div>
              <div class="sx-composer-bar">
                <div class="sx-composer-tools">
                  <input type="file" id="chatFileInput" multiple hidden />
                  <button type="button" class="mac-icon-btn" id="chatAttachBtn" title="\u0110\xEDnh k\xE8m t\u1EC7p">${_("paperclip",16,1.9)}</button>
                  ${V.supported()?`
                  <button type="button" class="mac-icon-btn sx-mic-btn ${((at=this._voice)==null?void 0:at.state)==="listening"?"is-live":""}" id="chatMicBtn" title="N\xF3i v\u1EDBi ZEROXAI \u2014 n\xF3i xong ng\u1EEBng m\u1ED9t nh\u1ECBp l\xE0 t\u1EF1 g\u1EEDi (Whisper nghe, VoxCPM \u0111\u1ECDc tr\u1EA3 l\u1EDDi)">${_("whisper",16,1.9)}</button>
                  <button type="button" class="btn btn-secondary btn-sm sx-handsfree-btn ${(nt=this._voice)!=null&&nt.handsFree?"is-on":""}" id="chatHandsFreeBtn" title="R\u1EA3nh tay: tr\xF2 chuy\u1EC7n b\u1EB1ng gi\u1ECDng n\xF3i li\xEAn t\u1EE5c, b\u1EA5m l\u1EA7n n\u1EEFa \u0111\u1EC3 t\u1EAFt" style="padding:4px 9px;font-size:11.5px;">\u{1F3A7} R\u1EA3nh tay</button>`:""}
                  <button type="button" class="btn btn-secondary btn-sm" id="chatSwarmModeBtn" title="B\u1EADt \u0111\u1EC3 giao m\u1EE5c ti\xEAu cho c\u1EA3 \u0111\u1ED9i Multi-Agent (Canvas \xB7 Browser \xB7 Code)" style="padding:4px 9px;font-size:11.5px;${this._swarmMode?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                    \u26A1 Ch\u1EBF \u0111\u1ED9 \u0110\u1ED9i Agent
                  </button>
                  <select id="chatExpertSel" class="sx-composer-select" title="Chuy\xEAn gia \u0111\u1EA3m nh\u1EADn c\xE2u tr\u1EA3 l\u1EDDi (T\u1EF1 \u0111\u1ED9ng = ZEROXAI t\u1EF1 ch\u1ECDn theo c\xE2u h\u1ECFi)">
                    <option value="">\u{1F9ED} Chuy\xEAn gia: T\u1EF1 \u0111\u1ED9ng</option>
                    ${(v.experts||[]).map(t=>`<option value="${p(t.slug)}" ${t.slug===this._expert?"selected":""}>${p(t.emoji)} ${p(t.name_vi)}</option>`).join("")}
                  </select>
                  <select id="chatRecipeSel" class="sx-composer-select" title="Ch\u1EA1y m\u1ED9t quy tr\xECnh nhi\u1EC1u b\u01B0\u1EDBc (n\u1ED1i c\xE1c Studio) cho l\u1EA7n g\u1EEDi n\xE0y">
                    <option value="">\u{1F9E9} Quy tr\xECnh: Kh\xF4ng</option>
                    ${(()=>{let t=v.recipes||{builtin:[],saved:[]},c=g=>`<option value="${p(g.slug)}" ${g.slug===this._recipe?"selected":""}>${p(g.emoji)} ${p(g.name)}</option>`;return`<optgroup label="C\xF3 s\u1EB5n">${t.builtin.map(c).join("")}</optgroup>${t.saved.length?`<optgroup label="C\u1EE7a t\xF4i">${t.saved.map(c).join("")}</optgroup>`:""}`})()}
                  </select>
                </div>
                ${this._sending?'<button type="button" class="sx-stop-btn" id="chatStopBtn" title="D\u1EEBng t\u1EA1o ph\u1EA3n h\u1ED3i">\u25A0 D\u1EEBng</button>':`<button type="submit" class="sx-send-btn" title="G\u1EEDi">${_("arrowUp",16,2.2)}</button>`}
              </div>
            </form>
          </div>
        </section>

        ${this._swarmOpen?'<aside class="sw-split-col" id="chatSwarmMount" aria-label="Kh\xF4ng gian l\xE0m vi\u1EC7c Multi-Agent"></aside>':'<aside class="ag-stage-col" id="agStageMount" aria-label="C\u1EEDa s\u1ED5 AI con tr\u1EF1c ti\u1EBFp"></aside>'}
      </div>
    `,this._swarmOpen){this._swarm||(this._swarm=new Q({compact:!0}));let t=a.querySelector("#chatSwarmMount");t&&(this._swarm.hostEl=t,!this._swarm.run&&!this._swarm.runs.length?this._swarm.loadRuns():this._swarm.render())}else R.attach(a.querySelector("#agStageMount"));(ot=a.querySelector("#btnToggleSwarmSplit"))==null||ot.addEventListener("click",()=>{this._swarmOpen=!this._swarmOpen,this._draw(a)}),(rt=a.querySelector("#chatSwarmModeBtn"))==null||rt.addEventListener("click",()=>{this._swarmMode=!this._swarmMode,this._swarmMode&&(this._swarmOpen=!0),this._draw(a)}),(lt=a.querySelector("#btnOpenBrainStudio"))==null||lt.addEventListener("click",()=>{qt.open("memory")}),(ct=a.querySelector("#btnToggleLiveStage"))==null||ct.addEventListener("click",()=>{R.setEnabled(!R.enabled),this._draw(a)}),(dt=a.querySelector("#btnNewStandaloneConv"))==null||dt.addEventListener("click",async()=>{let t=await v.createConversation({project_id:null});this._activeId=t.id,this._draw(a)}),(ht=a.querySelector("#btnQuickNewProject"))==null||ht.addEventListener("click",async()=>{let t=window.prompt("Nh\u1EADp t\xEAn d\u1EF1 \xE1n m\u1EDBi:");if(!t||!t.trim())return;let c=await v.createProject({name:t.trim()});this._expandedFileFolders.add(c.id),O.setActiveProject(c.id),w.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o d\u1EF1 \xE1n "${c.name}"`,type:"success"}),this._draw(a)}),a.querySelectorAll("[data-toggle-proj]").forEach(t=>{t.addEventListener("click",c=>{if(c.target.closest("button"))return;let g=t.dataset.toggleProj;this._collapsedProjects.has(g)?this._collapsedProjects.delete(g):this._collapsedProjects.add(g),this._draw(a)})}),a.querySelectorAll("[data-new-proj-chat]").forEach(t=>{t.addEventListener("click",async c=>{c.stopPropagation();let g=t.dataset.newProjChat,z=o.find(q=>q.id===g),P=await v.createConversation({title:`Chat \xB7 ${(z==null?void 0:z.name)||"D\u1EF1 \xE1n"}`,project_id:g});this._collapsedProjects.delete(g),this._activeId=P.id,this._draw(a)})}),a.querySelectorAll("[data-toggle-pfiles]").forEach(t=>{t.addEventListener("click",c=>{if(c.target.closest("button"))return;let g=t.dataset.togglePfiles;this._expandedFileFolders.has(g)?this._expandedFileFolders.delete(g):this._expandedFileFolders.add(g),this._draw(a)})});let S=a.querySelector("#projFolderUploadInput"),C=null;a.querySelectorAll("[data-upload-pfile]").forEach(t=>{t.addEventListener("click",c=>{c.stopPropagation(),C=t.dataset.uploadPfile,S==null||S.click()})}),S==null||S.addEventListener("change",async()=>{if(C){for(let t of Array.from(S.files||[]))try{await v.uploadFile(t,{project_id:C,source:"Project Folder"}),this._expandedFileFolders.add(C),w.emit("toast:show",{message:`\u0110\xE3 th\xEAm t\u1EC7p "${t.name}" v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n`,type:"success"})}catch(c){w.emit("toast:show",{message:c.message,type:"error"})}S.value=""}}),a.querySelectorAll("[data-inspect-pfile]").forEach(t=>{t.addEventListener("click",c=>{if(c.target.closest("button"))return;let g=d.find(z=>z.id===t.dataset.inspectPfile);g&&(O.setInspectorContext({type:"file",file:g}),O.toggleInspector(!0))})}),a.querySelectorAll("[data-del-pfile]").forEach(t=>{t.addEventListener("click",async c=>{c.stopPropagation(),await v.deleteFile(t.dataset.delPfile),w.emit("toast:show",{message:"\u0110\xE3 x\xF3a t\u1EC7p kh\u1ECFi d\u1EF1 \xE1n",type:"info"})})});let y=a.querySelector("#chatSearchInput");y==null||y.addEventListener("input",()=>{this._search=y.value;let t=y.selectionStart;this._draw(a);let c=a.querySelector("#chatSearchInput");c&&(c.focus(),c.setSelectionRange(t,t))}),a.querySelectorAll(".sx-conv-item").forEach(t=>{t.addEventListener("click",c=>{c.target.closest("button")||(this._activeId=t.dataset.convId,this._movingConvId=null,this._draw(a))})}),a.querySelectorAll("[data-eject-conv]").forEach(t=>{t.addEventListener("click",async c=>{c.stopPropagation(),await v.updateConversation(t.dataset.ejectConv,{project_id:null}),w.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB chat kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})})}),a.querySelectorAll("[data-move-conv]").forEach(t=>{t.addEventListener("click",c=>{c.stopPropagation(),this._movingConvId=this._movingConvId===t.dataset.moveConv?null:t.dataset.moveConv,this._draw(a)})}),a.querySelectorAll("[data-move-select]").forEach(t=>{t.addEventListener("change",async()=>{let c=t.value;if(!c)return;let g=o.find(z=>z.id===c);await v.updateConversation(t.dataset.moveSelect,{project_id:c}),this._movingConvId=null,this._collapsedProjects.delete(c),w.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a chat v\xE0o d\u1EF1 \xE1n "${(g==null?void 0:g.name)||""}" \u2014 ZEROXAI \u0111\xE3 nh\u1EADn ng\u1EEF c\u1EA3nh & t\u1EC7p d\u1EF1 \xE1n`,type:"success"})})}),(pt=a.querySelector("[data-move-cancel]"))==null||pt.addEventListener("click",()=>{this._movingConvId=null,this._draw(a)}),a.querySelectorAll("[data-rename-conv]").forEach(t=>{t.addEventListener("click",async()=>{let c=i.find(z=>z.id===t.dataset.renameConv);if(!c)return;let g=window.prompt("\u0110\u1ED5i t\xEAn cu\u1ED9c tr\xF2 chuy\u1EC7n:",c.title);g&&g.trim()&&await v.updateConversation(c.id,{title:g.trim()})})}),a.querySelectorAll("[data-del-conv]").forEach(t=>{t.addEventListener("click",async()=>{var c;await v.deleteConversation(t.dataset.delConv),this._activeId===t.dataset.delConv&&(this._activeId=((c=v.conversations[0])==null?void 0:c.id)||null),this._draw(a)})}),(ut=a.querySelector("#chatListToggle"))==null||ut.addEventListener("click",()=>{var t;(t=a.querySelector("#chatListCol"))==null||t.classList.toggle("open-mobile")}),(mt=a.querySelector("#chatProjBind"))==null||mt.addEventListener("change",async t=>{if(!l)return;let c=t.target.value||null;if(await v.updateConversation(l.id,{project_id:c}),c){let g=o.find(z=>z.id===c);w.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a v\xE0o d\u1EF1 \xE1n "${(g==null?void 0:g.name)||""}" \u2014 ZEROXAI s\u1EBD tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n`,type:"success"})}else w.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})}),a.querySelectorAll("[data-open-tool]").forEach(t=>{t.addEventListener("click",()=>N.navigate(t.dataset.openTool))}),a.querySelectorAll("[data-rate-msg]").forEach(t=>{t.addEventListener("click",async()=>{let c=Number(t.dataset.rating),g=c<0&&window.prompt("C\xE2u tr\u1EA3 l\u1EDDi ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? AI s\u1EBD ghi nh\u1EDB \u0111\u1EC3 l\u1EA7n sau l\xE0m \u0111\xFAng h\u01A1n.")||"";try{let z=await fetch("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:t.dataset.rateMsg,rating:c,note:g})});if(!z.ok)throw new Error((await z.json().catch(()=>({}))).error||`HTTP ${z.status}`);t.parentElement.querySelectorAll("button").forEach(P=>{P.style.background=""}),t.style.background="var(--bg-surface-secondary)",w.emit("toast:show",{message:c>0?"\u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt kinh nghi\u1EC7m",type:"success"})}catch(z){w.emit("toast:show",{message:z.message,type:"error"})}})});let m=a.querySelector("#chatFileInput"),M=a.querySelector("#chatAttachList"),A=a.querySelector("#chatComposer"),k=()=>{M&&(M.innerHTML=this._attachments.map((t,c)=>`
        <span class="sx-attach-chip">
          ${_("file",12,2)}
          <span>${p(t.name)}</span>
          <button type="button" data-rm-chat-att="${c}" aria-label="X\xF3a t\u1EC7p ${p(t.name)}" title="X\xF3a t\u1EC7p kh\u1ECFi khung chat" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-size:14px;line-height:1;opacity:0.75;">\xD7</button>
        </span>
      `).join(""),M.querySelectorAll("[data-rm-chat-att]").forEach(t=>{t.onclick=()=>{this._attachments.splice(Number(t.dataset.rmChatAtt),1),k()}}))},I=t=>{Array.from(t||[]).forEach(c=>{this._attachments.length<8&&this._attachments.push(c)}),k()};k(),(gt=a.querySelector("#chatAttachBtn"))==null||gt.addEventListener("click",()=>m==null?void 0:m.click()),m==null||m.addEventListener("change",()=>{I(m.files),m.value=""}),A==null||A.addEventListener("dragover",t=>{t.preventDefault(),A.classList.add("drag-over")}),A==null||A.addEventListener("dragleave",()=>A.classList.remove("drag-over")),A==null||A.addEventListener("drop",t=>{var c;t.preventDefault(),A.classList.remove("drag-over"),I((c=t.dataTransfer)==null?void 0:c.files)});let L=a.querySelector("#chatInput");L==null||L.addEventListener("paste",t=>{var g;let c=Array.from(((g=t.clipboardData)==null?void 0:g.files)||[]);c.length&&I(c)});let B=async()=>{var P,q;let t=this._recipe?[...((P=v.recipes)==null?void 0:P.builtin)||[],...((q=v.recipes)==null?void 0:q.saved)||[]].find(F=>F.slug===this._recipe):null,c=((L==null?void 0:L.value)||"").trim()||(t&&this._attachments.length?`Ch\u1EA1y quy tr\xECnh: ${t.name}`:"");if(!c&&!this._attachments.length)return;if(this._swarmMode&&c){L&&(L.value=""),this._swarmOpen=!0,this._swarm||(this._swarm=new Q({compact:!0})),this._draw(a),await this._swarm.startRun({goal:c,projectId:(l==null?void 0:l.project_id)||null});return}let g=this._attachments.splice(0,this._attachments.length);k();let z=[];for(let F of g)if(v.isServerBacked())try{let D=await v.uploadFile(F,{project_id:(l==null?void 0:l.project_id)||null,source:"AI Chat"});z.push({id:D.id,name:D.name,url:D.url,kind:D.kind})}catch{z.push({name:F.name,kind:"file"})}else z.push({name:F.name,kind:"file"});await this._dispatchMessage(a,c,z)};(vt=a.querySelector("#chatStopBtn"))==null||vt.addEventListener("click",()=>{var t;(t=this._abortCtrl)==null||t.abort(),this._activeId&&v.cancelRun(this._activeId)}),(yt=a.querySelector("#chatBgStop"))==null||yt.addEventListener("click",async()=>{await v.cancelRun(this._activeId),w.emit("toast:show",{message:"\u0110\xE3 y\xEAu c\u1EA7u d\u1EEBng, ZEROXAI s\u1EBD d\u1EEBng sau b\u01B0\u1EDBc \u0111ang ch\u1EA1y",type:"info"})}),h&&!this._bgPoll&&(this._bgPoll=setInterval(async()=>{await v.refreshConversations(),(v.runningIds||[]).length||(clearInterval(this._bgPoll),this._bgPoll=null)},4e3)),(bt=a.querySelector("#chatMicBtn"))==null||bt.addEventListener("click",()=>this._ensureVoice(a).toggleMic()),(ft=a.querySelector("#chatHandsFreeBtn"))==null||ft.addEventListener("click",()=>this._ensureVoice(a).toggleHandsFree()),(_t=a.querySelector("#chatVoiceStop"))==null||_t.addEventListener("click",()=>{var t;return(t=this._voice)==null?void 0:t.stop()}),(xt=a.querySelector("#chatVoiceTts"))==null||xt.addEventListener("change",t=>this._ensureVoice(a).setTts(t.target.value)),(wt=a.querySelector("#chatExpertSel"))==null||wt.addEventListener("change",t=>{this._expert=t.target.value}),($t=a.querySelector("#chatRecipeSel"))==null||$t.addEventListener("change",t=>{var g,z;this._recipe=t.target.value;let c=[...((g=v.recipes)==null?void 0:g.builtin)||[],...((z=v.recipes)==null?void 0:z.saved)||[]].find(P=>P.slug===this._recipe);L&&(L.placeholder=c?`${c.emoji} ${c.hint||c.description}`:"Nh\u1EAFn cho ZEROXAI\u2026")}),v.recipes||v.loadRecipes().then(()=>{var t;((t=N.currentModule)==null?void 0:t.id)==="chat"&&this._draw(a)}),a.querySelectorAll("[data-approve]").forEach(t=>{t.addEventListener("click",async()=>{a.querySelectorAll(`[data-approve="${t.dataset.approve}"]`).forEach(c=>{c.disabled=!0});try{await v.decideApproval(this._activeId,t.dataset.approve,t.dataset.ok==="1"),this._draw(a)}catch(c){w.emit("toast:show",{message:c.message,type:"error"}),this._draw(a)}})}),a.querySelectorAll("[data-save-recipe]").forEach(t=>{t.addEventListener("click",async()=>{let c=window.prompt("\u0110\u1EB7t t\xEAn cho quy tr\xECnh (vd: Bi\xEAn b\u1EA3n h\u1ECDp giao ban):");if(c!==null)try{let g=await v.saveRecipe(this._activeId,t.dataset.saveRecipe,c);w.emit("toast:show",{message:`\u0110\xE3 l\u01B0u quy tr\xECnh "${g.name}" \u2014 ch\u1ECDn \u1EDF \xF4 \u{1F9E9} Quy tr\xECnh \u0111\u1EC3 ch\u1EA1y l\u1EA1i`,type:"success"}),this._draw(a)}catch(g){w.emit("toast:show",{message:g.message,type:"error"})}})}),v.experts||v.loadExperts().then(()=>{var t;((t=N.currentModule)==null?void 0:t.id)==="chat"&&this._draw(a)}),(St=a.querySelector("#chatComposer"))==null||St.addEventListener("submit",t=>{t.preventDefault(),B()}),L==null||L.addEventListener("keydown",t=>{t.key==="Enter"&&!t.shiftKey&&(t.preventDefault(),B())});let H=a.querySelector("#chatStream");H&&(H.scrollTop=H.scrollHeight),(kt=l==null?void 0:l.messages)!=null&&kt.length&&l.messages.forEach(t=>{t.live_job&&this._ensureLiveJobPoll(a,t.live_job)})},unmount(a){var e;document.body.classList.remove("route-chat"),(e=this._voice)==null||e.stop(),this._voice=null,this._container=null,this._unsub&&this._unsub(),this._unsub=null,Object.values(this._liveJobTimers).forEach(clearInterval),this._liveJobTimers={},this._bgPoll&&clearInterval(this._bgPoll),this._bgPoll=null,this._swarm&&(this._swarm.unmount(),this._swarm=null),a&&(a.innerHTML="")}};export{se as chatModule};
