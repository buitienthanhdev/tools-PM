import{a as G}from"./c-KE2SL3QV.js";import{a as g}from"./c-GKLLP5RN.js";import"./c-GSRAOZJD.js";import{a as O,b as N}from"./c-Q2AZIFGP.js";import{a as x}from"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as b}from"./c-7YCKE3SP.js";var j=a=>String(a||"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]),jt="zeroxai_live_stage_v1",Q=class{constructor(){this.enabled=localStorage.getItem(jt)!=="0",this.windows=new Map,this.hostEl=null,this._timers=new Map,this._jobPolls=new Map}setEnabled(s){this.enabled=!!s,localStorage.setItem(jt,this.enabled?"1":"0"),this.render()}attach(s){this.hostEl=s,this.render()}clear(){this._timers.forEach(s=>s.forEach(clearTimeout)),this._timers.clear(),this._jobPolls.forEach(s=>clearInterval(s)),this._jobPolls.clear(),this.windows.clear(),this.render()}openWindow(s){let e=s.id||`win_${Date.now()}`,i=s.args&&Object.keys(s.args).length?Object.entries(s.args).filter(([,r])=>r!=null&&r!=="").map(([r,l])=>`${r}: ${typeof l=="object"?JSON.stringify(l):l}`).join(" \xB7 ").slice(0,96):"T\u1EF1 \u0111\u1ED9ng theo ng\u1EEF c\u1EA3nh";this.windows.set(e,{id:e,module_id:s.module_id||"chat",name:s.name||"ZEROXAI Agent",color:s.color||"#2463EB",route:s.route||"/",tool:s.tool||"",argsText:i,step:s.step||1,total:s.total||1,status:"running",activeSlot:"input",cursorLabel:"Kh\u1EDFi \u0111\u1ED9ng\u2026",summary:"",outputPreview:"",artifacts:[],liveJob:null,livePct:null,liveMsg:"",baSplit:50,queueDelay:0}),this.render()}queueCursorAction(s){let e=this.windows.get(s.id);if(!e)return;let i=e.queueDelay;e.queueDelay+=340;let r=setTimeout(()=>{let o=this.windows.get(s.id);o&&(o.activeSlot=s.target||"run",o.cursorLabel=s.label||"",o.queueDelay=Math.max(0,o.queueDelay-340),this._moveCursorToSlot(s.id,o.activeSlot,o.cursorLabel,s.action==="click"||s.action==="process"))},i),l=this._timers.get(s.id)||[];l.push(r),this._timers.set(s.id,l)}addArtifact(s,e){let i=this.windows.get(s);!i||!e||(i.artifacts.push(e),this.render())}updateProgress(s,e){let i=this.windows.get(s);i&&(e!=null&&e.live_job&&(i.liveJob=e.live_job,this._startJobPoll(s,e.live_job)),typeof(e==null?void 0:e.progress)=="number"&&(i.livePct=e.progress),e!=null&&e.message&&(i.liveMsg=e.message),this.render())}_startJobPoll(s,e){if(!(e!=null&&e.poll_url)||this._jobPolls.has(s))return;let i=async()=>{let r=this.windows.get(s);if(!r){clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s);return}try{let l=await fetch(e.poll_url);if(!l.ok)return;let o=await l.json(),d=o.job||o;r.livePct=Math.round(Number(d.progress||0)),r.liveMsg=d.message||d.stage||d.status||"",d.status==="completed"?(r.status="done",r.livePct=100,clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s)):(d.status==="failed"||d.status==="cancelled")&&(r.status="error",clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s)),this.render()}catch{}};i(),this._jobPolls.set(s,setInterval(i,1600))}finishWindow(s){let e=this.windows.get(s.id);if(e){if(s.live_job){e.liveJob=s.live_job,e.status="running",e.summary=s.summary||"",e.activeSlot="run",e.cursorLabel="\u0110ang x\u1EED l\xFD GPU\u2026",this._startJobPoll(s.id,s.live_job),this.render();return}e.status=s.ok?"done":"error",e.summary=s.summary||"",e.outputPreview=s.output_preview||"",e.activeSlot="output",e.cursorLabel=s.ok?"Ho\xE0n t\u1EA5t":"L\u1ED7i",this.render()}}_moveCursorToSlot(s,e,i,r){if(!this.hostEl)return;let l=this.hostEl.querySelector(`[data-ag-win="${CSS.escape(s)}"]`);if(!l)return;let o=l.querySelector(".ag-win-body"),d=l.querySelector(`[data-slot="${CSS.escape(e)}"]`),n=l.querySelector(".ag-cursor");if(!o||!d||!n)return;l.querySelectorAll("[data-slot]").forEach(m=>m.classList.toggle("ag-slot-active",m===d));let p=n.querySelector(".ag-cursor-label");p&&i&&(p.textContent=i);let v=o.getBoundingClientRect(),f=d.getBoundingClientRect(),$=Math.min(n.offsetWidth||185,v.width-16),k=Math.max(10,v.width-$-10),T=Math.max(10,Math.min(k,f.left-v.left+Math.min(f.width*.35,72))),y=Math.max(10,f.top-v.top+f.height*.45);n.style.transform=`translate3d(${Math.round(T)}px, ${Math.round(y)}px, 0)`,r&&(n.classList.remove("clicking"),n.offsetWidth,n.classList.add("clicking"))}_renderArtifact(s,e){var i;if(e.kind==="image"&&e.before_url){let r=(i=s.baSplit)!=null?i:50;return`
        <div class="ag-ba-wrap" data-ba-win="${j(s.id)}">
          <img class="ag-ba-img" src="${j(e.url)}" alt="Sau" />
          <div class="ag-ba-before" style="clip-path:inset(0 ${100-r}% 0 0);">
            <img class="ag-ba-img" src="${j(e.before_url)}" alt="Tr\u01B0\u1EDBc" />
          </div>
          <div class="ag-ba-line" style="left:${r}%;"></div>
          <span class="ag-ba-tag left">Tr\u01B0\u1EDBc</span>
          <span class="ag-ba-tag right">Sau</span>
          <input type="range" class="ag-ba-range" min="0" max="100" value="${r}" data-ba-slider="${j(s.id)}" aria-label="So s\xE1nh tr\u01B0\u1EDBc v\xE0 sau" />
        </div>`}return e.kind==="image"?`<div class="ag-mini-art"><img src="${j(e.url)}" alt="${j(e.name)}" /><span>${j(e.name)}</span></div>`:e.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(e.name||"")?`
        <div class="ag-mini-art" style="flex-direction:column;align-items:stretch;">
          <span style="font-size:11px;font-weight:600;">${j(e.name)}</span>
          <audio controls src="${j(e.url)}" style="width:100%;height:28px;"></audio>
        </div>`:`<div class="ag-mini-art"><a href="${j(e.url)}" target="_blank" rel="noopener" style="color:var(--accent-blue);text-decoration:none;">${j(e.name)}</a></div>`}render(){var e;if(!this.hostEl)return;if(!this.enabled||!this.windows.size){this.hostEl.style.display="none",this.hostEl.innerHTML="";return}this.hostEl.style.display="flex";let s=Array.from(this.windows.values());this.hostEl.innerHTML=`
      <div class="ag-stage-head">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;">
          ${b("grid",14,2)} Live Agent Windows (${s.length})
        </span>
        <button type="button" class="mac-icon-btn" id="agStageClear" style="width:24px;height:24px;" title="\u0110\xF3ng t\u1EA5t c\u1EA3 c\u1EEDa s\u1ED5 AI">
          ${b("x",13,2)}
        </button>
      </div>
      <div class="ag-stage-list">
        ${s.map(i=>`
          <div class="ag-win ${i.status}" data-ag-win="${j(i.id)}" style="--ag-color:${j(i.color)};">
            <div class="ag-win-bar">
              <div class="ag-win-dots">
                <span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span>
              </div>
              <div class="ag-win-title">
                <span class="ag-badge-dot"></span>
                <span>${j(i.name)}</span>
                <span class="ag-win-step">${i.step}/${i.total}</span>
              </div>
              <div class="ag-win-actions">
                <button type="button" class="ag-win-btn" data-ag-open="${j(i.route)}" title="M\u1EDF to\xE0n m\xE0n h\xECnh ${j(i.name)}">${b("external",12,2)}</button>
                <button type="button" class="ag-win-btn" data-ag-close="${j(i.id)}" title="\u0110\xF3ng c\u1EEDa s\u1ED5">${b("x",12,2)}</button>
              </div>
            </div>

            <div class="ag-win-body">
              <div class="ag-slot ${i.activeSlot==="input"?"ag-slot-active":""}" data-slot="input">
                <small>01 \xB7 \u0110\u1EA6U V\xC0O</small>
                <div>${j(i.tool)}</div>
              </div>
              <div class="ag-slot ${i.activeSlot==="config"?"ag-slot-active":""}" data-slot="config">
                <small>02 \xB7 THAM S\u1ED0</small>
                <div>${j(i.argsText)}</div>
              </div>
              <div class="ag-slot ${i.activeSlot==="run"?"ag-slot-active":""}" data-slot="run">
                <small style="display:flex;justify-content:space-between;">
                  <span>03 \xB7 TH\u1EF0C THI</span>
                  ${i.livePct!==null?`<span class="ag-live-pct">${i.livePct}%</span>`:""}
                </small>
                ${i.livePct!==null?`<div class="ag-run-bar"><div class="ag-run-fill real" style="width:${Math.max(4,Math.min(100,i.livePct))}%;"></div></div>
                     ${i.liveMsg?`<div style="font-size:10.5px;color:var(--text-tertiary);margin-top:3px;">${j(i.liveMsg)}</div>`:""}`:`<div class="ag-run-bar"><div class="ag-run-fill ${i.status==="running"?"running":"done"}"></div></div>`}
              </div>
              <div class="ag-slot ${i.activeSlot==="output"?"ag-slot-active":""}" data-slot="output">
                <small>04 \xB7 K\u1EBET QU\u1EA2</small>
                ${i.artifacts.length?i.artifacts.map(r=>this._renderArtifact(i,r)).join(""):`<div>${j(i.summary||i.outputPreview||(i.status==="running"?"\u0110ang ch\u1EDD k\u1EBFt qu\u1EA3\u2026":"\u2014"))}</div>`}
              </div>

              <!-- Virtual AI Cursor (pointer-events: none, GPU transform) -->
              <div class="ag-cursor ${i.status!=="running"?"idle":""}" aria-hidden="true">
                <svg class="ag-cursor-svg" width="18" height="18" viewBox="0 0 24 24" fill="var(--ag-color)" stroke="#FFFFFF" stroke-width="1.8">
                  <path d="M5 3l14 9-6.5 1.8L9.5 20 5 3z"/>
                </svg>
                <span class="ag-cursor-ripple"></span>
                <span class="ag-cursor-tag">
                  <b>${j(i.name)}</b>
                  <span class="ag-cursor-label">${j(i.cursorLabel)}</span>
                </span>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    `,(e=this.hostEl.querySelector("#agStageClear"))==null||e.addEventListener("click",()=>this.clear()),this.hostEl.querySelectorAll("[data-ag-open]").forEach(i=>{i.onclick=()=>N.navigate(i.dataset.agOpen)}),this.hostEl.querySelectorAll("[data-ag-close]").forEach(i=>{i.onclick=()=>{let r=i.dataset.agClose;this._jobPolls.has(r)&&(clearInterval(this._jobPolls.get(r)),this._jobPolls.delete(r)),this.windows.delete(r),this.render()}}),this.hostEl.querySelectorAll("[data-ba-slider]").forEach(i=>{i.addEventListener("input",()=>{let r=i.dataset.baSlider,l=Number(i.value),o=this.windows.get(r);o&&(o.baSplit=l);let d=i.closest(".ag-ba-wrap"),n=d==null?void 0:d.querySelector(".ag-ba-before"),p=d==null?void 0:d.querySelector(".ag-ba-line");n&&(n.style.clipPath=`inset(0 ${100-l}% 0 0)`),p&&(p.style.left=`${l}%`)})}),requestAnimationFrame(()=>{s.forEach(i=>this._moveCursorToSlot(i.id,i.activeSlot,i.cursorLabel,!1))})}},R=new Q;window.agentStage=R;var w=a=>String(a||"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]),Lt=["T2","T3","T4","T5","T6","T7","CN"];function Ot(a){return a.schedule_type==="interval"?`M\u1ED7i ${a.interval_minutes} ph\xFAt`:a.schedule_type==="weekly"?`${(a.weekdays||[0]).map(s=>Lt[s]).join(", ")} h\u1EB1ng tu\u1EA7n ${a.time_hhmm}`:a.schedule_type==="monthly"?`${Number(a.day_of_month)>=31?"Ng\xE0y cu\u1ED1i":`Ng\xE0y ${a.day_of_month||1}`} h\u1EB1ng th\xE1ng ${a.time_hhmm}`:`H\u1EB1ng ng\xE0y ${a.time_hhmm}`}async function z(a,s={}){let e=await fetch(a,s),i=await e.json().catch(()=>({}));if(!e.ok)throw new Error(i.error||`HTTP ${e.status}`);return i}var Y=class{constructor(){this._el=null,this._tab="memory",this._memories=[],this._skills=[],this._automations=[],this._watchers=[],this._recipes={builtin:[],saved:[]},this._lessons=[],this._exps=[],this._stats=null,this._loading=!1}async open(s="memory"){this._tab=s,this._el||(this._el=document.createElement("div"),this._el.className="zs-modal-backdrop",this._el.addEventListener("click",e=>{e.target===this._el&&this.close()}),document.body.appendChild(this._el)),this._render(),await this._loadCurrent()}close(){this._el&&(this._el.remove(),this._el=null)}async _loadCurrent(){this._loading=!0,this._render();try{if(this._tab==="memory"){let s=await z("/api/workspace/memory");this._memories=s.memories||[]}else if(this._tab==="brain"){let[s,e,i]=await Promise.all([z("/api/brain/stats"),z("/api/brain/lessons"),z("/api/brain/experiences?limit=40")]);this._stats=s,this._lessons=e.lessons||[],this._exps=i.experiences||[]}else if(this._tab==="skills"){let s=await z("/api/workspace/skills");this._skills=s.skills||[]}else if(this._tab==="recipes")this._recipes=await g.loadRecipes(!0);else if(this._tab==="watchers"){let s=await z("/api/workspace/watchers");this._watchers=s.watchers||[]}else{let s=await z("/api/workspace/automations");this._automations=s.automations||[]}}catch(s){x.emit("toast:show",{message:s.message,type:"error"})}finally{this._loading=!1,this._render()}}_renderBody(){if(this._loading)return'<div style="padding:28px;text-align:center;color:var(--text-muted);font-size:13px;">\u0110ang t\u1EA3i d\u1EEF li\u1EC7u\u2026</div>';if(this._tab==="memory")return`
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
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;">${w(e.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${e.source==="auto"?"AI t\u1EF1 ghi nh\u1EDB t\u1EEB h\u1ED9i tho\u1EA1i":e.source==="chat"?"T\u1EF1 h\u1ECDc t\u1EEB Chat":e.source==="tool"?"AI l\u01B0u theo y\xEAu c\u1EA7u":"Th\xEAm th\u1EE7 c\xF4ng"}</div>
            </div>
            <button type="button" class="mac-icon-btn" data-del-mem="${w(e.id)}" title="X\xF3a ghi nh\u1EDB">${b("trash",14,1.8)}</button>
          </div>
        `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c ghi nh\u1EDB n\xE0o.</div>'}
      `;if(this._tab==="brain"){let e=this._stats||{},i=e.experiences?Math.round(100*e.success/e.experiences):0,r=l=>new Date(l*1e3).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          M\u1ED7i l\u1EA7n ZEROXAI d\xF9ng c\xF4ng c\u1EE5 \u0111\u1EC1u \u0111\u01B0\u1EE3c ghi l\u1EA1i. Khi c\xF4ng c\u1EE5 l\u1ED7i ho\u1EB7c b\u1EA1n ch\u1EA5m \u{1F44E}, AI t\u1EF1 r\xFAt <b>b\xE0i h\u1ECDc</b>; tr\u01B0\u1EDBc m\u1ED7i vi\u1EC7c m\u1EDBi, c\xE1c b\xE0i h\u1ECDc li\xEAn quan \u0111\u01B0\u1EE3c n\u1EA1p v\xE0o \u0111\u1EC3 l\xE0m t\u1ED1t h\u01A1n. B\u1EA1n c\xF3 th\u1EC3 t\u1EF1 d\u1EA1y, s\u1EEDa, t\u1EAFt ho\u1EB7c x\xF3a b\xE0i h\u1ECDc.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="mac-badge">Kinh nghi\u1EC7m: <b>${e.experiences||0}</b></span>
          <span class="mac-badge mac-badge-green">Th\xE0nh c\xF4ng: <b>${i}%</b></span>
          <span class="mac-badge">\u{1F44D} ${e.thumbs_up||0} \xB7 \u{1F44E} ${e.thumbs_down||0}</span>
          <span class="mac-badge mac-badge-blue">B\xE0i h\u1ECDc: <b>${e.lessons_active||0}</b>/${e.lessons||0} \xB7 \u0111\xE3 d\xF9ng ${e.lesson_uses||0} l\u1EA7n</span>
        </div>
        <form id="zsLessonForm" class="zs-form-row">
          <input class="zs-input" id="zsLessonText" placeholder="D\u1EA1y AI m\u1ED9t b\xE0i h\u1ECDc, vd: B\xE1o c\xE1o g\u1EEDi s\u1EBFp lu\xF4n c\xF3 b\u1EA3ng s\u1ED1 li\u1EC7u v\xE0 t\u1ED1i \u0111a 1 trang" required />
          <input class="zs-input" id="zsLessonTool" placeholder="C\xF4ng c\u1EE5 (t\xF9y ch\u1ECDn, vd: genreport.generate)" style="max-width:220px;" />
          <button type="submit" class="mac-btn mac-btn-primary">D\u1EA1y AI</button>
        </form>
        <strong style="font-size:13px;">B\xE0i h\u1ECDc</strong>
        ${this._lessons.length?this._lessons.map(l=>`
          <div class="zs-card" style="${l.active?"":"opacity:.55;"}">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;" contenteditable="true" data-edit-lesson="${w(l.id)}" title="B\u1EA5m \u0111\u1EC3 s\u1EEDa, r\u1EDDi \xF4 \u0111\u1EC3 l\u01B0u">${w(l.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">
                ${l.tool?`${w(l.tool)} \xB7 `:""}${l.source==="manual"?"B\u1EA1n d\u1EA1y":l.source==="auto:feedback"?"H\u1ECDc t\u1EEB \u{1F44E}":"T\u1EF1 h\u1ECDc t\u1EEB l\u1ED7i"} \xB7 \u0111i\u1EC3m ${Number(l.score).toFixed(1)} \xB7 d\xF9ng ${l.uses} l\u1EA7n${l.has_vector?"":" \xB7 ch\u01B0a c\xF3 vector"}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-lesson="${w(l.id)}" data-next-en="${l.active?"0":"1"}" style="font-size:12px;padding:5px 9px;">${l.active?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-lesson="${w(l.id)}" title="X\xF3a b\xE0i h\u1ECDc">${b("trash",14,1.8)}</button>
            </div>
          </div>
        `).join(""):'<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 b\xE0i h\u1ECDc n\xE0o \u2014 AI s\u1EBD t\u1EF1 h\u1ECDc khi c\xF3 l\u1ED7i ho\u1EB7c khi b\u1EA1n ch\u1EA5m \u{1F44E}.</div>'}
        <strong style="font-size:13px;">L\u1EA7n ch\u1EA1y g\u1EA7n \u0111\xE2y</strong>
        ${this._exps.map(l=>`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;"><span class="mac-badge ${l.ok?"mac-badge-green":""}" style="font-size:10.5px;">${l.ok?"OK":"L\u1ED7i"}</span> <b>${w(l.tool)}</b> \xB7 ${r(l.created_at)} \xB7 ${(l.duration_ms/1e3).toFixed(1)}s</div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${w(l.prompt||l.summary||"")}</div>
              ${l.error?`<div style="font-size:11.5px;color:var(--color-danger,#d33);margin-top:2px;">${w(l.error.slice(0,200))}</div>`:""}
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${w(l.id)}" data-rating="1" style="font-size:13px;padding:4px 8px;${l.rating>0?"background:var(--bg-surface-secondary);":""}">\u{1F44D}</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${w(l.id)}" data-rating="-1" style="font-size:13px;padding:4px 8px;${l.rating<0?"background:var(--bg-surface-secondary);":""}">\u{1F44E}</button>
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
        ${this._skills.map(e=>{var i;return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;">
                <strong style="font-size:13.5px;">${w(e.name)}</strong>
                <span class="mac-badge ${e.enabled?"mac-badge-green":""}" style="font-size:10.5px;">${e.enabled?"\u0110ang b\u1EADt":"\u0110ang t\u1EAFt"}</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${w(e.description||e.instructions.slice(0,140))}</div>
              ${(i=e.triggers)!=null&&i.length?`<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">T\u1EEB kh\xF3a: ${w(e.triggers.join(", "))}</div>`:""}
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-sk="${w(e.id)}" data-next-en="${e.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${e.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-sk="${w(e.id)}" title="X\xF3a skill">${b("trash",14,1.8)}</button>
            </div>
          </div>
        `}).join("")}
      `;if(this._tab==="recipes"){let e=i=>`
        <div class="zs-card">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${w(i.emoji)} ${w(i.name)}</strong>
              <span class="mac-badge" style="font-size:10.5px;">${i.steps.length} b\u01B0\u1EDBc</span>
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${w(i.description)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${w(i.steps.join(" \u2192 "))} \xB7 ${w(i.hint||"")}</div>
          </div>
          ${i.saved?`<button type="button" class="mac-icon-btn" data-del-recipe="${w(i.slug)}" title="Xo\xE1 quy tr\xECnh">${b("trash",14,1.8)}</button>`:""}
        </div>`;return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Quy tr\xECnh n\u1ED1i nhi\u1EC1u Studio th\xE0nh m\u1ED9t l\u1EC7nh. Ch\u1ECDn \u1EDF \xF4 <b>\u{1F9E9} Quy tr\xECnh</b> c\u1EA1nh n\xFAt g\u1EEDi (ho\u1EB7c nh\u1EAFn t\u1EF1 nhi\xEAn, vd "l\xE0m bi\xEAn b\u1EA3n h\u1ECDp" k\xE8m file ghi \xE2m).
          Sau m\u1ED9t l\u01B0\u1EE3t ch\u1EA1y nhi\u1EC1u b\u01B0\u1EDBc \u01B0ng \xFD, b\u1EA5m <b>\u{1F9E9} L\u01B0u th\xE0nh quy tr\xECnh</b> d\u01B0\u1EDBi c\xE2u tr\u1EA3 l\u1EDDi \u0111\u1EC3 d\xF9ng l\u1EA1i.
        </div>
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">C\u1EE7a t\xF4i</div>
        ${this._recipes.saved.length?this._recipes.saved.map(e).join(""):'<div style="padding:10px;color:var(--text-muted);font-size:12.5px;">Ch\u01B0a l\u01B0u quy tr\xECnh n\xE0o.</div>'}
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">C\xF3 s\u1EB5n</div>
        ${this._recipes.builtin.map(e).join("")}
      `}if(this._tab==="watchers"){let e={page:"Trang web",news:"Tin t\u1EE9c",github:"GitHub",youtube:"YouTube",value:"Con s\u1ED1"},i={ok:["\u0110ang canh","mac-badge-green"],new:["Ch\u1EDD ghi m\u1ED1c","mac-badge-blue"],retrying:["\u0110ang th\u1EED l\u1EA1i",""],error:["L\u1ED7i",""]},r=o=>o?new Date(o).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}):"\u2014",l=o=>o%60===0?`${o/60} gi\u1EDD`:`${o} ph\xFAt`;return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Giao cho ZEROXAI canh m\u1ED9t ngu\u1ED3n l\xE2u d\xE0i \u2014 ch\u1EC9 b\xE1o (chu\xF4ng + cu\u1ED9c tr\xF2 chuy\u1EC7n \u201C[Theo d\xF5i] \u2026\u201D) khi c\xF3 thay \u0111\u1ED5i \u0111\xE1ng ch\xFA \xFD.
          C\xF3 th\u1EC3 nh\u1EAFn ngay trong chat, v\xED d\u1EE5: <em>\u201Cb\xE1o t\xF4i khi c\xF3 tin m\u1EDBi v\u1EC1 VinFast\u201D</em>, <em>\u201Ctheo d\xF5i https://\u2026 b\xE1o khi c\xF3 ch\u1EEF "tuy\u1EC3n k\u1EBF to\xE1n"\u201D</em>,
          <em>\u201Ctheo d\xF5i gi\xE1 v\xE0ng SJC \u1EDF https://\u2026 b\xE1o khi tr\xEAn 160 tri\u1EC7u\u201D</em>, <em>\u201Ctheo d\xF5i k\xEAnh https://youtube.com/@\u2026\u201D</em>.
        </div>
        <form id="zsWatchForm" class="zs-form-row">
          <input class="zs-input" id="zsWatchReq" placeholder="C\u1EA7n theo d\xF5i g\xEC? (vd: b\xE1o t\xF4i khi c\xF3 tin m\u1EDBi v\u1EC1 gi\xE1 \u0111i\u1EC7n)" required />
          <button type="submit" class="mac-btn mac-btn-primary">+ Giao theo d\xF5i</button>
        </form>
        ${this._watchers.length?this._watchers.map(o=>{let[d,n]=o.enabled?i[o.status]||i.new:["\u0110ang t\u1EAFt",""];return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;">${w(o.name)}</strong>
                <span class="mac-badge" style="font-size:10.5px;">${w(e[o.kind]||o.kind)} \xB7 m\u1ED7i ${l(o.interval_minutes)}</span>
                <span class="mac-badge ${n}" style="font-size:10.5px;">${d}</span>
                ${o.alerts?`<span class="mac-badge mac-badge-blue" style="font-size:10.5px;">\u{1F514} ${o.alerts} l\u1EA7n b\xE1o</span>`:""}
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;word-break:break-all;">${w(o.target)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">
                Ki\u1EC3m tra l\u1EA7n cu\u1ED1i: ${r(o.last_check_at)}${o.last_summary?` \u2014 ${w(o.last_summary)}`:""}
                ${o.last_error?`<br><span style="color:#e11d48;">L\u1ED7i: ${w(o.last_error)} (t\u1EF1 th\u1EED l\u1EA1i l\xFAc ${r(o.next_check_at)})</span>`:""}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-check-watch="${w(o.id)}" style="font-size:12px;padding:5px 9px;">Ki\u1EC3m tra ngay</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-watch="${w(o.id)}" data-next-en="${o.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${o.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-watch="${w(o.id)}" title="Xo\xE1 theo d\xF5i">${b("trash",14,1.8)}</button>
            </div>
          </div>`}).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c theo d\xF5i n\xE0o.</div>'}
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
            ${(g.projects||[]).map(e=>`<option value="${w(e.id)}">${w(e.name)}</option>`).join("")}
          </select>
        </div>
        <div class="zs-form-row" id="zsAutoWeek" style="display:none;gap:10px;flex-wrap:wrap;font-size:12.5px;">
          ${Lt.map((e,i)=>`<label style="display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" value="${i}" ${i===0?"checked":""} /> ${e}</label>`).join("")}
        </div>
        <div class="zs-form-row" id="zsAutoMonth" style="display:none;align-items:center;gap:8px;font-size:12.5px;">
          Ng\xE0y <input class="zs-input" id="zsAutoDom" type="number" min="1" max="31" value="1" style="max-width:80px;" /> m\u1ED7i th\xE1ng (31 = ng\xE0y cu\u1ED1i th\xE1ng)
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
              <strong style="font-size:13.5px;">${w(e.name)}</strong>
              <span class="mac-badge ${e.enabled?"mac-badge-blue":""}" style="font-size:10.5px;">
                ${w(Ot(e))}
              </span>
              ${e.last_status?`<span class="mac-badge ${e.last_status==="ok"?"mac-badge-green":""}" style="font-size:10.5px;">L\u1EA7n cu\u1ED1i: ${e.last_status==="ok"?"Th\xE0nh c\xF4ng":"L\u1ED7i"}</span>`:""}
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${w(e.prompt)}</div>
            ${e.last_summary?`<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">K\u1EBFt qu\u1EA3 g\u1EA7n nh\u1EA5t: ${w(e.last_summary)}</div>`:""}
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="mac-btn mac-btn-ghost" data-run-auto="${w(e.id)}" style="font-size:12px;padding:5px 9px;">Ch\u1EA1y ngay</button>
            <button type="button" class="mac-btn mac-btn-ghost" data-toggle-auto="${w(e.id)}" data-next-en="${e.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${e.enabled?"T\u1EAFt":"B\u1EADt"}</button>
            <button type="button" class="mac-icon-btn" data-del-auto="${w(e.id)}" title="X\xF3a l\u1ECBch">${b("trash",14,1.8)}</button>
          </div>
        </div>
      `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 t\u1EF1 \u0111\u1ED9ng n\xE0o.</div>'}
    `}_render(){var s,e,i,r,l,o,d;this._el&&(this._el.innerHTML=`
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
            </div>
          </div>
          <button type="button" class="mac-icon-btn" id="zsCloseBtn" title="\u0110\xF3ng">${b("x",15,2)}</button>
        </div>
        <div class="zs-modal-body">${this._renderBody()}</div>
      </div>
    `,(s=this._el.querySelector("#zsCloseBtn"))==null||s.addEventListener("click",()=>this.close()),this._el.querySelectorAll("[data-zs-tab]").forEach(n=>{n.addEventListener("click",()=>{this._tab=n.dataset.zsTab,this._loadCurrent()})}),(e=this._el.querySelector("#zsMemForm"))==null||e.addEventListener("submit",async n=>{var v,f;n.preventDefault();let p=(f=(v=this._el.querySelector("#zsMemText"))==null?void 0:v.value)==null?void 0:f.trim();if(p)try{await z("/api/workspace/memory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:p})}),x.emit("toast:show",{message:"\u0110\xE3 l\u01B0u v\xE0o ZEROXAI Memory",type:"success"}),await this._loadCurrent()}catch($){x.emit("toast:show",{message:$.message,type:"error"})}}),this._el.querySelectorAll("[data-del-mem]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/memory/${encodeURIComponent(n.dataset.delMem)}`,{method:"DELETE"}),await this._loadCurrent()})}),(i=this._el.querySelector("#zsLessonForm"))==null||i.addEventListener("submit",async n=>{var f,$,k,T;n.preventDefault();let p=($=(f=this._el.querySelector("#zsLessonText"))==null?void 0:f.value)==null?void 0:$.trim(),v=((T=(k=this._el.querySelector("#zsLessonTool"))==null?void 0:k.value)==null?void 0:T.trim())||"";if(p)try{await z("/api/brain/lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:p,tool:v})}),x.emit("toast:show",{message:"\u0110\xE3 d\u1EA1y AI b\xE0i h\u1ECDc m\u1EDBi",type:"success"}),await this._loadCurrent()}catch(y){x.emit("toast:show",{message:y.message,type:"error"})}}),this._el.querySelectorAll("[data-edit-lesson]").forEach(n=>{let p=n.textContent.trim();n.addEventListener("blur",async()=>{let v=n.textContent.trim();!v||v===p||await z(`/api/brain/lessons/${encodeURIComponent(n.dataset.editLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:v})}).then(()=>x.emit("toast:show",{message:"\u0110\xE3 s\u1EEDa b\xE0i h\u1ECDc",type:"success"})).catch(f=>x.emit("toast:show",{message:f.message,type:"error"}))})}),this._el.querySelectorAll("[data-toggle-lesson]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/brain/lessons/${encodeURIComponent(n.dataset.toggleLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({active:n.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-lesson]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/brain/lessons/${encodeURIComponent(n.dataset.delLesson)}`,{method:"DELETE"}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-rate-exp]").forEach(n=>{n.addEventListener("click",async()=>{let p=Number(n.dataset.rating),v=p<0&&window.prompt("Ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? (AI s\u1EBD r\xFAt b\xE0i h\u1ECDc t\u1EEB g\xF3p \xFD n\xE0y)")||"";try{await z("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:n.dataset.rateExp,rating:p,note:v})}),x.emit("toast:show",{message:p>0?"C\u1EA3m \u01A1n! \u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt b\xE0i h\u1ECDc",type:"success"}),await this._loadCurrent()}catch(f){x.emit("toast:show",{message:f.message,type:"error"})}})}),(r=this._el.querySelector("#zsSkillForm"))==null||r.addEventListener("submit",async n=>{var k,T,y,m,E,A,S,I;n.preventDefault();let p=(T=(k=this._el.querySelector("#zsSkName"))==null?void 0:k.value)==null?void 0:T.trim(),v=((m=(y=this._el.querySelector("#zsSkTriggers"))==null?void 0:y.value)==null?void 0:m.trim())||"",f=((A=(E=this._el.querySelector("#zsSkDesc"))==null?void 0:E.value)==null?void 0:A.trim())||"",$=(I=(S=this._el.querySelector("#zsSkBody"))==null?void 0:S.value)==null?void 0:I.trim();if(!(!p||!$))try{await z("/api/workspace/skills",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:p,triggers:v,description:f,instructions:$})}),x.emit("toast:show",{message:`\u0110\xE3 l\u01B0u Skill "${p}"`,type:"success"}),await this._loadCurrent()}catch(L){x.emit("toast:show",{message:L.message,type:"error"})}}),this._el.querySelectorAll("[data-toggle-sk]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/skills/${encodeURIComponent(n.dataset.toggleSk)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:n.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-sk]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/skills/${encodeURIComponent(n.dataset.delSk)}`,{method:"DELETE"}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-recipe]").forEach(n=>{n.addEventListener("click",async()=>{await g.deleteRecipe(n.dataset.delRecipe),await this._loadCurrent()})}),(l=this._el.querySelector("#zsWatchForm"))==null||l.addEventListener("submit",async n=>{var v,f;n.preventDefault();let p=(f=(v=this._el.querySelector("#zsWatchReq"))==null?void 0:v.value)==null?void 0:f.trim();if(p)try{let $=await z("/api/workspace/watchers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({request:p})});x.emit("toast:show",{message:`\u0110\xE3 giao theo d\xF5i: ${$.description}`,type:"success"}),await this._loadCurrent()}catch($){x.emit("toast:show",{message:$.message,type:"error"})}}),this._el.querySelectorAll("[data-check-watch]").forEach(n=>{n.addEventListener("click",async()=>{n.disabled=!0,n.textContent="\u0110ang ki\u1EC3m tra\u2026";try{let p=await fetch(`/api/workspace/watchers/${encodeURIComponent(n.dataset.checkWatch)}/check`,{method:"POST"}),v=await p.json().catch(()=>({}));v.ok?(x.emit("toast:show",{message:v.alerted?`C\xF3 thay \u0111\u1ED5i: ${v.summary} \u2014 \u0111\xE3 ghi v\xE0o Chat`:v.summary,type:"success"}),v.alerted&&g.loadAll().catch(()=>{})):x.emit("toast:show",{message:v.error||`L\u1ED7i ${p.status}`,type:"error"})}finally{await this._loadCurrent()}})}),this._el.querySelectorAll("[data-toggle-watch]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/watchers/${encodeURIComponent(n.dataset.toggleWatch)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:n.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-watch]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/watchers/${encodeURIComponent(n.dataset.delWatch)}`,{method:"DELETE"}),await this._loadCurrent()})}),(o=this._el.querySelector("#zsAutoType"))==null||o.addEventListener("change",n=>{let p=n.target.value;this._el.querySelector("#zsAutoWeek").style.display=p==="weekly"?"flex":"none",this._el.querySelector("#zsAutoMonth").style.display=p==="monthly"?"flex":"none";let v=this._el.querySelector("#zsAutoTime");v.placeholder=p==="interval"?"s\u1ED1 ph\xFAt":"08:00",p==="interval"&&v.value.includes(":")&&(v.value="60"),p!=="interval"&&!v.value.includes(":")&&(v.value="08:00")}),(d=this._el.querySelector("#zsAutoForm"))==null||d.addEventListener("submit",async n=>{var m,E,A,S,I,L,W,F,Z;n.preventDefault();let p=(E=(m=this._el.querySelector("#zsAutoName"))==null?void 0:m.value)==null?void 0:E.trim(),v=((A=this._el.querySelector("#zsAutoType"))==null?void 0:A.value)||"daily",f=((I=(S=this._el.querySelector("#zsAutoTime"))==null?void 0:S.value)==null?void 0:I.trim())||"08:00",$=((L=this._el.querySelector("#zsAutoProj"))==null?void 0:L.value)||null,k=(F=(W=this._el.querySelector("#zsAutoPrompt"))==null?void 0:W.value)==null?void 0:F.trim(),T=[...this._el.querySelectorAll("#zsAutoWeek input:checked")].map(H=>Number(H.value)),y=parseInt((Z=this._el.querySelector("#zsAutoDom"))==null?void 0:Z.value,10)||1;if(!(!p||!k))try{await z("/api/workspace/automations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:p,prompt:k,schedule_type:v,time_hhmm:v==="interval"?"08:00":f,interval_minutes:v==="interval"&&parseInt(f,10)||60,weekdays:T,day_of_month:y,project_id:$})}),x.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o l\u1ECBch "${p}"`,type:"success"}),await this._loadCurrent()}catch(H){x.emit("toast:show",{message:H.message,type:"error"})}}),this._el.querySelectorAll("[data-run-auto]").forEach(n=>{n.addEventListener("click",async()=>{n.disabled=!0,n.textContent="\u0110ang ch\u1EA1y\u2026";try{await z(`/api/workspace/automations/${encodeURIComponent(n.dataset.runAuto)}/run`,{method:"POST"}),x.emit("toast:show",{message:"\u0110\xE3 ch\u1EA1y xong l\u1ECBch t\u1EF1 \u0111\u1ED9ng \u2014 k\u1EBFt qu\u1EA3 \u0111\xE3 l\u01B0u v\xE0o Chat!",type:"success"}),g.loadAll().catch(()=>{}),await this._loadCurrent()}catch(p){x.emit("toast:show",{message:p.message,type:"error"}),n.disabled=!1,n.textContent="Ch\u1EA1y ngay"}})}),this._el.querySelectorAll("[data-toggle-auto]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/automations/${encodeURIComponent(n.dataset.toggleAuto)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:n.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-auto]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/automations/${encodeURIComponent(n.dataset.delAuto)}`,{method:"DELETE"}),await this._loadCurrent()})}))}},qt=new Y;var Rt=/^(?:hãy )?(?:subscribe|đăng ký|cảm ơn (?:các bạn|bạn) đã (?:theo dõi|xem|lắng nghe))|^(?:\W|\s)*$|^(?:ừm?|à|ờ|hmm+)\W*$/i,It="zx_voice_tts",tt={idle:"",listening:"\u{1F399}\uFE0F \u0110ang nghe\u2026 (n\xF3i xong ng\u1EEBng m\u1ED9t nh\u1ECBp)",transcribing:"\u270D\uFE0F \u0110ang ch\xE9p l\u1EDDi (Whisper)\u2026",thinking:"\u{1F9E0} ZEROXAI \u0111ang tr\u1EA3 l\u1EDDi\u2026",speaking:"\u{1F50A} \u0110ang \u0111\u1ECDc c\xE2u tr\u1EA3 l\u1EDDi\u2026"},Mt=a=>new Promise(s=>setTimeout(s,a)),U=class{constructor({send:s,onState:e}){this.send=s,this.onState=e||(()=>{}),this.state="idle",this.handsFree=!1,this.tts=localStorage.getItem(It)||"voxcpm",this._stream=null,this._rec=null,this._audio=null,this._jobs=new Set,this._run=0}static supported(){var s;return!!((s=navigator.mediaDevices)!=null&&s.getUserMedia&&window.MediaRecorder)}setTts(s){this.tts=s,localStorage.setItem(It,s)}_set(s,e=""){this.state=s,this.onState(s,e)}_error(s){this.onState(this.state,s,!0)}get busy(){return this.state!=="idle"}async toggleMic(){var e;if(this.state==="listening"){(e=this._rec)==null||e.stop();return}if(this.state==="speaking"){if(this._stopAudio(),this.handsFree)return}else if(this.state!=="idle"||this.handsFree)return;let s=++this._run;await this._turn(s),s===this._run&&this._finish()}async toggleHandsFree(){if(this.handsFree){this.stop();return}this.handsFree=!0,this.onState(this.state);let s=++this._run;for(this._stopAudio();this.handsFree&&s===this._run&&await this._turn(s)!=="error";);s===this._run&&(this.handsFree=!1,this._finish())}stop(){var s;this._run++,this.handsFree=!1;try{((s=this._rec)==null?void 0:s.state)==="recording"&&this._rec.stop()}catch{}this._stopAudio(),this._jobs.forEach(e=>fetch(`/api/job/${encodeURIComponent(e)}/cancel`,{method:"POST"}).catch(()=>{})),this._jobs.clear(),this._finish()}_finish(){this._stream&&(this._stream.getTracks().forEach(s=>s.stop()),this._stream=null),this._set("idle")}_stopAudio(){var s;if(this._audio){try{this._audio.pause()}catch{}this._audio=null}try{(s=window.speechSynthesis)==null||s.cancel()}catch{}}async _turn(s){let e;try{e=await this._listen(s)}catch(l){return this._error((l==null?void 0:l.name)==="NotAllowedError"?"Tr\xECnh duy\u1EC7t ch\u01B0a cho ph\xE9p d\xF9ng micro \u2014 b\u1EA5m bi\u1EC3u t\u01B0\u1EE3ng \u1ED5 kho\xE1 tr\xEAn thanh \u0111\u1ECBa ch\u1EC9 \u0111\u1EC3 cho ph\xE9p.":`Kh\xF4ng m\u1EDF \u0111\u01B0\u1EE3c micro: ${(l==null?void 0:l.message)||l}`),"error"}if(!e||s!==this._run)return"skip";this._set("transcribing");let i="";try{i=await this._transcribe(e,s)}catch(l){return this._error(`L\u1ED7i ch\xE9p l\u1EDDi: ${l.message}`),await Mt(1500),"skip"}if(s!==this._run||(i=(i||"").trim(),i.length<2||Rt.test(i)))return"skip";this._set("thinking",i);let r=await this.send(i);if(s!==this._run||!r)return"skip";if(this.tts!=="off"){this._set("speaking");try{await this._speak(r,s)}catch{}}return"ok"}async _listen(s){this._stream||(this._stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!0,noiseSuppression:!0,autoGainControl:!0}})),this._set("listening");let e=["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus","audio/mp4"].find(y=>{var m;return(m=MediaRecorder.isTypeSupported)==null?void 0:m.call(MediaRecorder,y)})||"",i=new MediaRecorder(this._stream,e?{mimeType:e}:void 0);this._rec=i;let r=[];i.ondataavailable=y=>{var m;(m=y.data)!=null&&m.size&&r.push(y.data)};let l=window.AudioContext||window.webkitAudioContext,o=l?new l:null,d=null;o&&(d=o.createAnalyser(),d.fftSize=1024,o.createMediaStreamSource(this._stream).connect(d));let n=new Float32Array(1024),p=performance.now(),v=.008,f=!1,$=p,k=new Promise(y=>{i.onstop=y});i.start(250);let T=setInterval(()=>{if(s!==this._run){clearInterval(T);try{i.stop()}catch{}return}let y=performance.now();if(d){d.getFloatTimeDomainData(n);let m=0;for(let A=0;A<n.length;A++)m+=n[A]*n[A];let E=Math.sqrt(m/n.length);y-p<300?v=Math.max(v,E):E>Math.max(.02,v*2.5)&&(f=!0,$=y)}else f=!0;if(f&&y-$>1300||!f&&y-p>8e3||y-p>45e3){clearInterval(T);try{i.stop()}catch{}}},100);return await k,clearInterval(T),o==null||o.close().catch(()=>{}),this._rec=null,!this.handsFree&&this._stream&&(this._stream.getTracks().forEach(y=>y.stop()),this._stream=null),!f||s!==this._run?null:new Blob(r,{type:i.mimeType||"audio/webm"})}async _job(s,e,i=18e4){this._jobs.add(s);let r=Date.now();try{for(;e===this._run;){let l=await fetch(`/api/job/${encodeURIComponent(s)}`),o=await l.json().catch(()=>({}));if(o.status==="completed")return o.result||{};if(["failed","cancelled"].includes(o.status)||!l.ok)throw new Error(o.message||o.error||"t\xE1c v\u1EE5 l\u1ED7i");if(Date.now()-r>i)throw new Error("qu\xE1 l\xE2u");await Mt(700)}return null}finally{this._jobs.delete(s)}}async _transcribe(s,e){let i=new FormData;i.append("audio",s,s.type.includes("mp4")?"voice.m4a":s.type.includes("ogg")?"voice.ogg":"voice.webm");let r=await fetch("/api/voice/listen",{method:"POST",body:i}),l=await r.json().catch(()=>({}));if(!r.ok)throw new Error(l.error||`HTTP ${r.status}`);let o=await this._job(l.job_id,e,12e4);return(o==null?void 0:o.text)||""}async _startTts(s,e){let i=await fetch("/api/voice/speak",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:s,part:e})}),r=await i.json().catch(()=>({}));if(!i.ok)throw new Error(r.error||`HTTP ${i.status}`);return r}async _speak(s,e){if(this.tts==="browser")return this._speakBrowser(s,e);let i;try{i=await this._startTts(s,0)}catch(o){return/Không có nội dung/.test(o.message)?null:this._speakBrowser(s,e)}let r=i.parts>1?this._startTts(s,1).catch(()=>null):null,l=[i.job_id];try{let o=await this._job(i.job_id,e);if(!o||e!==this._run)return null;let d=r?await r:null;d&&l.push(d.job_id);let n=d?this._job(d.job_id,e).catch(()=>null):null;await this._play(o.audio_url,e);let p=n?await n:null;p&&e===this._run&&await this._play(p.audio_url,e)}catch{if(e===this._run)return this._speakBrowser(i.text,e)}return null}_play(s,e){return new Promise(i=>{if(!s||e!==this._run){i();return}let r=new Audio(s);this._audio=r;let l=()=>{this._audio===r&&(this._audio=null),i()};r.onended=l,r.onerror=l,r.onpause=()=>{r.ended||l()},r.play().catch(l)})}async _speakBrowser(s,e){let i=window.speechSynthesis;if(!i)return null;let r=String(s||"").split(/\n\s*\**Nguồn/)[0].replace(/```[\s\S]*?```/g," ").replace(/!?\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/https?:\/\/\S+/g,"").replace(/\[\d{1,3}\]/g,"").replace(/[*_`#|>]+/g," ").replace(/\s+/g," ").trim().slice(0,600);return r?new Promise(l=>{if(e!==this._run){l();return}let o=new SpeechSynthesisUtterance(r);o.lang="vi-VN";let d=i.getVoices().find(n=>/^vi/i.test(n.lang));d&&(o.voice=d),o.onend=l,o.onerror=l,i.cancel(),i.speak(o)}):null}};var h=a=>String(a!=null?a:"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]);function K(a){let s=String(a!=null?a:"").replace(/\r\n/g,`
`).trim();if(!s)return"";let e=[],i=s.replace(/```(\w*)\n([\s\S]*?)```/g,(v,f,$)=>{let k=e.length;return e.push(`<pre><code>${h($.trimEnd())}</code></pre>`),`@@CODEBLOCK_${k}@@`}),r=v=>h(v).replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*(?!\*)/g,"$1<em>$2</em>"),l=i.split(`
`),o=[],d=!1,n=!1,p=()=>{d&&(o.push("</ul>"),d=!1),n&&(o.push("</ol>"),n=!1)};for(let v of l){let f=v.trim();if(!f){p();continue}let $=f.match(/^@@CODEBLOCK_(\d+)@@$/);if($){p(),o.push(e[Number($[1])]);continue}let k=f.match(/^(\d+)\.\s+(.+)$/);if(k){d&&(o.push("</ul>"),d=!1),n||(o.push(`<ol start="${k[1]}">`),n=!0),o.push(`<li>${r(k[2])}</li>`);continue}let T=f.match(/^[-*•]\s+(.+)$/);if(T){n&&(o.push("</ol>"),n=!1),d||(o.push("<ul>"),d=!0),o.push(`<li>${r(T[1])}</li>`);continue}p();let y=f.match(/^#{1,4}\s+(.+)$/);y?o.push(`<p><strong>${r(y[1])}</strong></p>`):o.push(`<p>${r(f)}</p>`)}return p(),o.join("")}var se={id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5",status:"active",_activeId:null,_search:"",_sending:!1,_sendingTarget:null,_pendingUserMsg:null,_liveSteps:[],_streamText:"",_abortCtrl:null,_swarmOpen:!1,_swarmMode:!1,_swarm:null,_attachments:[],_collapsedProjects:new Set,_expandedFileFolders:new Set,_movingConvId:null,_liveJobStates:{},_liveJobTimers:{},_bgPoll:null,_expert:"",_recipe:"",_unsub:null,async render(a){var i;this.unmount(a),document.body.classList.add("route-chat"),g.loaded||await g.loadAll();let s=sessionStorage.getItem("sonxit_open_conv");s&&(sessionStorage.removeItem("sonxit_open_conv"),this._activeId=s);let e=g.pendingPrompt;if(e){g.pendingPrompt=null;let r=await g.createConversation({title:(e.content||"H\u1ED9i tho\u1EA1i m\u1EDBi").slice(0,60),project_id:e.project_id||O.getState().activeProjectId});this._activeId=r.id,this._draw(a),await this._dispatchMessage(a,e.content,e.attachments||[]);return}(!this._activeId||!g.conversations.some(r=>r.id===this._activeId))&&(this._activeId=((i=g.conversations[0])==null?void 0:i.id)||null),this._unsub=x.on("workspace:updated",()=>this._draw(a)),this._draw(a)},_detectSendingTarget(a,s){let e=String(a||"").toLowerCase(),i=(s||[]).some(o=>o.kind==="image"),r=(s||[]).some(o=>o.kind==="video"),l=(s||[]).some(o=>o.kind==="audio");return r||/khung hình|fps|hz|video/.test(e)?{id:"video",name:"Video Workspace",route:"/video"}:i||/upscale|phóng to|làm nét|tách nền|xóa nền|khử mờ|khử nhiễu|khuôn mặt/.test(e)?{id:"image",name:"Image Workspace",route:"/Image"}:l||/bóc băng|transcribe|phụ đề/.test(e)?{id:"whisper",name:"Whisper Speech AI",route:"/Whisper"}:/đúng luật|trái luật|pháp luật|bộ luật|nghị định|thông tư|lương ot|tăng ca|làm thêm giờ|hợp đồng lao động|thử việc|bảo hiểm xã hội|nghỉ việc|sa thải|phạt nguội|mức phạt/.test(e)?{id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal"}:null},_thinkingStepsFor(a){return a?["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh",`G\u1ECDi module ${a.name}`,"Ch\u1EDD x\u1EED l\xFD & t\u1ED5ng h\u1EE3p k\u1EBFt qu\u1EA3","R\xE0 so\xE1t & \u0111\u1ECBnh d\u1EA1ng c\xE2u tr\u1EA3 l\u1EDDi"]:["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n","G\u1ECDi m\xF4 h\xECnh ZEROXAI (Ollama local)","T\u1ED5ng h\u1EE3p & r\xE0 so\xE1t n\u1ED9i dung","\u0110\u1ECBnh d\u1EA1ng & g\u1EEDi k\u1EBFt qu\u1EA3"]},_ensureLiveJobPoll(a,s){if(!(s!=null&&s.id)||!(s!=null&&s.poll_url))return;let e=this._liveJobStates[s.id];if(e&&["completed","failed","cancelled"].includes(e.status)||this._liveJobTimers[s.id])return;let i=async()=>{var r;try{let l=await fetch(s.poll_url);if(!l.ok)return;let o=await l.json(),d=o.job||o;this._liveJobStates[s.id]=d,["completed","failed","cancelled"].includes(d.status)&&(clearInterval(this._liveJobTimers[s.id]),delete this._liveJobTimers[s.id]),((r=N.currentModule)==null?void 0:r.id)==="chat"&&this._draw(a)}catch{}};i(),this._liveJobTimers[s.id]=setInterval(i,1500)},async _dispatchMessage(a,s,e=[],{voice:i=!1}={}){var n,p,v,f;if(!s&&!e.length||this._sending)return null;let r=null;if(!this._activeId){let $=await g.createConversation({project_id:null});this._activeId=$.id}this._sending=!0,this._pendingUserMsg={id:"pending_u",role:"user",content:s,attachments:e},this._sendingTarget=this._detectSendingTarget(s,e),this._liveSteps=[{label:"Ph\xE2n t\xEDch y\xEAu c\u1EA7u & ng\u1EEF c\u1EA3nh",status:"active"}],this._streamText="",this._abortCtrl=new AbortController;let l=new Set;(n=this._sendingTarget)!=null&&n.id&&O.beginModuleWork&&(O.beginModuleWork(this._sendingTarget.id),l.add(this._sendingTarget.id)),this._draw(a);let o=a.querySelector("#chatStream");o&&(o.scrollTop=o.scrollHeight);let d=!1;try{let $=((p=a.querySelector("#chatModelSel"))==null?void 0:p.value)||null,k=this._recipe||null;this._recipe="";let T=await g.sendMessageStream(this._activeId,{content:s,attachments:e,model:$,expert:this._expert||null,recipe:k,voice:i},(y,m)=>{var E,A;if(y==="token"){this._streamText+=m.t||"",!d&&((E=N.currentModule)==null?void 0:E.id)==="chat"&&(d=!0,requestAnimationFrame(()=>{d=!1;let S=a.querySelector("#chatStreamLive");if(S){S.style.display="block",S.innerHTML=K(this._streamText)+'<span class="sx-stream-caret">\u258D</span>';let I=a.querySelector("#chatStream");I&&I.scrollHeight-I.scrollTop-I.clientHeight<140&&(I.scrollTop=I.scrollHeight)}}));return}if(y==="replace"){this._streamText=m.text||this._streamText;let S=a.querySelector("#chatStreamLive");S&&(S.innerHTML=K(this._streamText));return}if(y==="step")this._liveSteps.forEach(S=>{S.status==="active"&&(S.status="done")}),this._liveSteps.push({label:m.label||"\u0110ang x\u1EED l\xFD",status:"active"});else if(y==="step_done")this._liveSteps.forEach(S=>{S.status==="active"&&(S.status="done")}),this._liveSteps.push({label:m.label,status:"done"});else if(y==="window_open")R.openWindow(m);else if(y==="cursor_action")R.queueCursorAction(m);else if(y==="window_artifact")R.addArtifact(m.id,m.artifact);else if(y==="window_progress")R.updateProgress(m.id,m);else if(y==="window_done")R.finishWindow(m);else if(y==="tool_start")this._liveSteps.forEach(S=>{S.status==="active"&&(S.status="done")}),this._liveSteps.push({label:m.label||`\u0110ang g\u1ECDi ${m.tool}`,status:"active"}),m.module_id&&!l.has(m.module_id)&&O.beginModuleWork&&(O.beginModuleWork(m.module_id),l.add(m.module_id));else if(y==="tool_end"){let S=this._liveSteps[this._liveSteps.length-1];S&&(S.status=m.ok?"done":"error",m.summary&&(S.label=m.summary)),m.module_id&&l.has(m.module_id)&&O.endModuleWork&&(O.endModuleWork(m.module_id),l.delete(m.module_id))}if(((A=N.currentModule)==null?void 0:A.id)==="chat"){this._draw(a);let S=a.querySelector("#chatStream");S&&(S.scrollTop=S.scrollHeight)}},{signal:this._abortCtrl.signal});r=(T==null?void 0:T.assistant_message)||null,g.runningIds=(g.runningIds||[]).filter(y=>y!==this._activeId),(v=r==null?void 0:r.artifacts)!=null&&v.length&&g.loadAll().catch(()=>{}),((f=r==null?void 0:r.action)==null?void 0:f.type)==="navigate"&&r.action.route&&(x.emit("toast:show",{message:`ZEROXAI \u0111ang m\u1EDF ${r.action.name}\u2026`,type:"info"}),setTimeout(()=>N.navigate(r.action.route),550))}catch($){($==null?void 0:$.name)==="AbortError"?(x.emit("toast:show",{message:"\u0110\xE3 d\u1EEBng ph\u1EA3n h\u1ED3i c\u1EE7a ZEROXAI",type:"info"}),g.loadAll().catch(()=>{})):x.emit("toast:show",{message:$.message||"Kh\xF4ng th\u1EC3 g\u1EEDi tin nh\u1EAFn",type:"error"})}finally{l.forEach(k=>{var T,y;return(y=(T=O).endModuleWork)==null?void 0:y.call(T,k)}),this._sending=!1,this._abortCtrl=null,this._streamText="",this._pendingUserMsg=null,this._sendingTarget=null,this._liveSteps=[],this._attachments=[],this._draw(a);let $=a.querySelector("#chatStream");$&&($.scrollTop=$.scrollHeight)}return r},_ensureVoice(a){return this._voice||(this._voice=new U({send:async s=>{let e=await this._dispatchMessage(this._container||a,s,[],{voice:!0});return(e==null?void 0:e.content)||null},onState:(s,e,i)=>{i&&e&&x.emit("toast:show",{message:e,type:"error"}),this._paintVoice(this._container||a)}})),this._voice},_paintVoice(a){var d;let s=this._voice,e=(s==null?void 0:s.state)||"idle",i=!!(s!=null&&s.handsFree),r=a==null?void 0:a.querySelector("#chatVoiceBar");r&&(r.style.display=e!=="idle"||i?"flex":"none");let l=a==null?void 0:a.querySelector("#chatVoiceStatus");l&&(l.textContent=tt[e]||(i?"\u{1F3A7} R\u1EA3nh tay \u0111ang b\u1EADt":"")),(d=a==null?void 0:a.querySelector("#chatMicBtn"))==null||d.classList.toggle("is-live",e==="listening");let o=a==null?void 0:a.querySelector("#chatHandsFreeBtn");o&&o.classList.toggle("is-on",i)},_draw(a){var Z,H,et,st,it,at,nt,ot,rt,lt,ct,dt,ht,pt,ut,gt,mt,vt,yt,bt,ft,_t,xt,wt,$t,St,kt;this._container=a;let s=this._search.trim().toLowerCase(),e=g.conversations,i=t=>!s||(t.title||"").toLowerCase().includes(s),r=g.projects,l=g.files,o=e.filter(t=>!t.project_id&&i(t)),d=e.find(t=>t.id===this._activeId)||null,n=d!=null&&d.project_id?r.find(t=>t.id===d.project_id):null,p=n?l.filter(t=>t.project_id===n.id):[],v=g.ollamaModels||[],f=!this._sending&&!!d&&(g.runningIds||[]).includes(d.id),$=(t,c)=>`
      <div class="sx-conv-item ${t.id===this._activeId?"active":""}" data-conv-id="${h(t.id)}">
        ${t.pinned?`<span style="color:var(--accent-primary);display:inline-flex;">${b("pin",12,2)}</span>`:""}
        <span class="sx-conv-title" title="${h(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}">${h(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}</span>
        <span class="sx-conv-actions">
          ${c?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-eject-conv="${h(t.id)}" title="Khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n (AI s\u1EBD ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n)">${b("x",12,2.2)}</button>`:r.length?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-move-conv="${h(t.id)}" title="\u0110\u01B0a v\xE0o d\u1EF1 \xE1n (AI s\u1EBD hi\u1EC3u t\u1EC7p & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n)">${b("projects",12,2)}</button>`:""}
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-rename-conv="${h(t.id)}" title="\u0110\u1ED5i t\xEAn">${b("edit",12,2)}</button>
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-del-conv="${h(t.id)}" title="X\xF3a">${b("trash",12,2)}</button>
        </span>
      </div>
      ${this._movingConvId===t.id&&!c?`
        <div style="display:flex;gap:4px;padding:4px 6px 6px;">
          <select class="sx-composer-select" data-move-select="${h(t.id)}" style="flex:1;height:26px;font-size:11.5px;">
            <option value="">Ch\u1ECDn d\u1EF1 \xE1n\u2026</option>
            ${r.map(u=>`<option value="${h(u.id)}">${h(u.name)}</option>`).join("")}
          </select>
          <button type="button" class="mac-icon-btn" style="width:26px;height:26px;" data-move-cancel title="H\u1EE7y">${b("x",12,2)}</button>
        </div>`:""}`;if(a.innerHTML=`
      <h1 class="sr-only">AI Assistant</h1>
      <div class="sx-chat-shell">
        <aside class="sx-chat-list-col" id="chatListCol">
          <div class="sx-chat-list-head">
            <button type="button" class="btn btn-primary btn-sm" id="btnNewStandaloneConv" style="width:100%;justify-content:center;">
              ${b("plus",15,2)} Cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi
            </button>
            <input type="search" class="mac-sidebar-search" id="chatSearchInput" aria-label="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i" placeholder="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i\u2026" value="${h(this._search)}" style="padding-left:10px;" />
          </div>

          <div class="sx-chat-list-body">
            <!-- NG\u0102N 1: D\u1EF0 \xC1N -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>D\u1EF1 \xE1n (${r.length})</span>
                <button type="button" class="mac-icon-btn" id="btnQuickNewProject" style="width:24px;height:24px;" title="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi" aria-label="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi">${b("plus",13,2.2)}</button>
              </div>

              ${r.length?r.map(t=>{let c=e.filter(q=>q.project_id===t.id&&i(q)),u=l.filter(q=>q.project_id===t.id),C=this._collapsedProjects.has(t.id),P=this._expandedFileFolders.has(t.id);return`
                  <div class="sx-proj-node">
                    <div class="sx-proj-row" data-toggle-proj="${h(t.id)}">
                      <span style="display:inline-flex;color:var(--accent-primary);">${b("projects",14,2)}</span>
                      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${h(t.name)}</span>
                      <span class="mac-nav-badge" style="font-size:10.5px;">${c.length}</span>
                      <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-new-proj-chat="${h(t.id)}" title="T\u1EA1o chat con trong d\u1EF1 \xE1n ${h(t.name)}">${b("plus",12,2.2)}</button>
                    </div>
                    ${C?"":`
                      <div class="sx-proj-children">
                        <div class="sx-proj-files-box">
                          <div class="sx-proj-files-head" data-toggle-pfiles="${h(t.id)}">
                            <span style="display:inline-flex;align-items:center;gap:5px;">
                              ${b("files",12,2)} T\u1EC7p d\u1EF1 \xE1n (${u.length})
                            </span>
                            <button type="button" class="mac-icon-btn" style="width:20px;height:20px;" data-upload-pfile="${h(t.id)}" title="T\u1EA3i t\u1EC7p v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n">${b("upload",11,2.2)}</button>
                          </div>
                          ${P?u.length?u.map(q=>`
                            <div class="sx-proj-file-row" data-inspect-pfile="${h(q.id)}">
                              <span style="display:inline-flex;">${b("file",11,2)}</span>
                              <span class="sx-proj-file-name" title="${h(q.name)}">${h(q.name)}</span>
                              <button type="button" class="mac-icon-btn" style="width:18px;height:18px;" data-del-pfile="${h(q.id)}" title="X\xF3a t\u1EC7p">${b("x",10,2.2)}</button>
                            </div>`).join(""):'<div style="font-size:11px;color:var(--text-muted);padding:2px 4px;">Ch\u01B0a c\xF3 t\u1EC7p. Nh\u1EA5n n\xFAt t\u1EA3i l\xEAn \u0111\u1EC3 AI \u0111\u1ECDc & l\xE0m vi\u1EC7c.</div>':""}
                        </div>
                        ${c.length?c.map(q=>$(q,!0)).join(""):'<div style="font-size:11.5px;color:var(--text-muted);padding:4px 8px;">Ch\u01B0a c\xF3 chat con</div>'}
                      </div>`}
                  </div>`}).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 d\u1EF1 \xE1n. Nh\u1EA5n <b>+</b> \u0111\u1EC3 t\u1EA1o d\u1EF1 \xE1n & th\u01B0 m\u1EE5c t\u1EC7p ri\xEAng.</div>'}
            </div>

            <div class="sx-chat-pane-divider"></div>

            <!-- NG\u0102N 2: C\xC1C CU\u1ED8C TR\xD2 CHUY\u1EC6N (CHAT L\u1EBA) -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>C\xE1c cu\u1ED9c tr\xF2 chuy\u1EC7n (${o.length})</span>
              </div>
              ${o.length?o.map(t=>$(t,!1)).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 cu\u1ED9c tr\xF2 chuy\u1EC7n l\u1EBB n\xE0o.</div>'}
            </div>
          </div>

          <input type="file" id="projFolderUploadInput" multiple hidden />
        </aside>

        <section class="sx-chat-main">
          <div class="sx-chat-topbar">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;">
              <button type="button" class="mac-icon-btn" id="chatListToggle" title="Danh s\xE1ch h\u1ED9i tho\u1EA1i">${b("list",16,1.9)}</button>
              <b style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${h(d?d.title:"ZEROXAI \u2014 by buitienthanhdev")}</b>
              ${d?n?`<span class="sx-ctx-banner" title="ZEROXAI \u0111ang tham chi\u1EBFu m\xF4 t\u1EA3 & t\u1EC7p c\u1EE7a d\u1EF1 \xE1n n\xE0y">${b("projects",12,2)} ${h(n.name)} \xB7 ${p.length} t\u1EC7p</span>`:'<span class="sx-ctx-banner standalone">Chat l\u1EBB \xB7 Kh\xF4ng tham chi\u1EBFu d\u1EF1 \xE1n</span>':""}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              ${d?`
                <select class="sx-composer-select" id="chatProjBind" aria-label="Chuy\u1EC3n d\u1EF1 \xE1n cho cu\u1ED9c tr\xF2 chuy\u1EC7n">
                  <option value="">\u2014 Chat l\u1EBB (khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n) \u2014</option>
                  ${r.map(t=>`<option value="${h(t.id)}" ${t.id===d.project_id?"selected":""}>D\u1EF1 \xE1n: ${h(t.name)}</option>`).join("")}
                </select>`:""}
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleSwarmSplit" title="M\u1EDF/\u0110\xF3ng kh\xF4ng gian l\xE0m vi\u1EC7c \u0110\u1ED9i Agent (Canvas \xB7 Browser \xB7 Code) ngay b\xEAn ph\u1EA3i" style="padding:4px 9px;font-size:11.5px;${this._swarmOpen?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${b("grid",13,2)} \u0110\u1ED9i Agent
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnOpenBrainStudio" title="Qu\u1EA3n l\xFD B\u1ED9 nh\u1EDB d\xE0i h\u1EA1n (Memory), Skill Studio v\xE0 L\u1ECBch t\u1EF1 \u0111\u1ED9ng" style="padding:4px 9px;font-size:11.5px;">
                ${b("sparkle",13,2)} Brain Studio
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleLiveStage" title="B\u1EADt/T\u1EAFt c\u1EEDa s\u1ED5 tr\u1EF1c quan & con tr\u1ECF AI con" style="padding:4px 9px;font-size:11.5px;${R.enabled?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${b("eye",13,2)} Live View
              </button>
              <span class="sx-ctx-banner" title="ZEROXAI \u0111\xE3 kh\xF3a c\u1ED1 \u0111\u1ECBnh m\xF4 h\xECnh qwen4:35b-a3b" style="font-size:11.5px;padding:4px 9px;">
                ${b("lock",12,2)} qwen4:35b-a3b
              </span>
            </div>
          </div>

          <div class="sx-chat-stream" id="chatStream">
            <div class="sx-chat-stream-inner">
              ${(Z=d==null?void 0:d.messages)!=null&&Z.length||this._pendingUserMsg?[...(d==null?void 0:d.messages)||[],...this._pendingUserMsg?[this._pendingUserMsg]:[]].map(t=>{var Ct,Tt,At,zt;let c=t.error?h(t.error):t.role==="assistant"?K(t.content):h((t.content||"").trim()),u=(Ct=t.attachments)!=null&&Ct.length?`<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">${t.attachments.map(_=>`<span class="sx-attach-chip">${b("file",12,2)} ${h(_.name)}</span>`).join("")}</div>`:"",C=(Tt=t.execution_steps)!=null&&Tt.length?`<div class="sx-exec-steps">${t.execution_steps.map(_=>`<div class="sx-exec-step">${b("check",13,2.4)}<span>${h(_)}</span></div>`).join("")}</div>`:"",P=(At=t.artifacts)!=null&&At.length?`<div class="sx-artifacts">${t.artifacts.map(_=>`
                      <div class="sx-artifact-card">
                        ${_.kind==="image"?`<a href="${h(_.url)}" target="_blank" rel="noopener"><img class="sx-artifact-img" src="${h(_.url)}" alt="${h(_.name)}" loading="lazy" /></a>`:""}
                        ${_.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(_.name||"")?`<audio controls src="${h(_.url)}" style="width:100%;height:34px;margin-bottom:6px;"></audio>`:""}
                        <div class="sx-artifact-meta">
                          <div style="min-width:0;">
                            <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${h(_.name)}</b>
                            <small>${_.width&&_.height?`${_.width} \xD7 ${_.height} px \xB7 `:""}${h(_.source||"ZEROXAI")}</small>
                          </div>
                          <div style="display:flex;gap:6px;flex-shrink:0;">
                            <a class="btn btn-primary btn-sm" href="${h(_.url)}?download=1" download="${h(_.name)}">${b("download",13,2)} T\u1EA3i v\u1EC1</a>
                            <a class="btn btn-secondary btn-sm" href="${h(_.url)}" target="_blank" rel="noopener">${b("eye",13,2)} Xem</a>
                          </div>
                        </div>
                      </div>`).join("")}</div>`:"",q=(()=>{let _=t.live_job;if(!_)return"";let M=this._liveJobStates[_.id]||{status:"queued",progress:0,message:"\u0110ang kh\u1EDFi t\u1EA1o t\xE1c v\u1EE5\u2026"};if(M.status==="completed")return`
                      <div class="sx-artifacts">
                        <div class="sx-artifact-card">
                          ${_.type==="video"?`<video class="sx-artifact-img" src="${h(_.result_url)}" controls playsinline></video>`:""}
                          <div class="sx-artifact-meta">
                            <div style="min-width:0;">
                              <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${h(_.filename||"result.mp4")}</b>
                              <small>Ho\xE0n t\u1EA5t 100% \xB7 ${h(_.module_name)} (ZEROXAI)</small>
                            </div>
                            <div style="display:flex;gap:6px;flex-shrink:0;">
                              <a class="btn btn-primary btn-sm" href="${h(_.result_url)}?download=1" download="${h(_.filename||"result.mp4")}">${b("download",13,2)} T\u1EA3i v\u1EC1</a>
                              <a class="btn btn-secondary btn-sm" href="${h(_.result_url)}" target="_blank" rel="noopener">${b("eye",13,2)} Xem</a>
                            </div>
                          </div>
                        </div>
                      </div>`;if(M.status==="failed"||M.status==="cancelled")return`<div class="sx-job-card" style="border-color:rgba(217,72,72,0.4);"><div style="color:var(--status-error);font-weight:600;font-size:13px;">T\xE1c v\u1EE5 ${h(_.module_name)} th\u1EA5t b\u1EA1i: ${h(M.error_message||M.message||M.status)}</div></div>`;let J=typeof M.progress=="number"?M.progress<=1?Math.round(M.progress*100):Math.round(M.progress):0,V=Math.max(0,Math.min(100,J)),Pt=M.eta_s?` \xB7 c\xF2n ~${Math.round(M.eta_s)}s`:"";return`
                    <div class="sx-job-card">
                      <div class="sx-job-card-head">
                        <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                          ${h(_.module_name)} <span class="mac-working-dots"><i></i><i></i><i></i></span>
                        </span>
                        <span class="sx-job-pct">${V}%</span>
                      </div>
                      <div class="sx-job-bar"><div class="sx-job-bar-fill ${V===0?"indeterminate":""}" style="${V>0?`width:${V}%`:""}"></div></div>
                      <div class="sx-job-foot">
                        <span>${h(M.message||M.stage||"\u0110ang x\u1EED l\xFD\u2026")}${Pt}</span>
                        <button type="button" class="btn btn-secondary btn-sm" data-open-tool="${h(_.route)}" style="padding:3px 9px;font-size:11.5px;">${b("arrow",12,2)} M\u1EDF ${h(_.module_name)}</button>
                      </div>
                    </div>`})(),B=t.role==="assistant"&&t.experience_id?`<div class="sx-rate" style="display:flex;gap:4px;margin-top:4px;opacity:.75;">${[[1,"\u{1F44D}","Tr\u1EA3 l\u1EDDi t\u1ED1t"],[-1,"\u{1F44E}","Ch\u01B0a t\u1ED1t \u2014 AI s\u1EBD r\xFAt kinh nghi\u1EC7m"]].map(([_,M,J])=>`<button type="button" class="mac-btn mac-btn-ghost" data-rate-msg="${h(t.experience_id)}" data-rating="${_}" title="${J}" style="font-size:12.5px;padding:2px 7px;${t.rating===_?"background:var(--bg-surface-secondary);opacity:1;":""}">${M}</button>`).join("")}</div>`:"",X=t.role==="assistant"&&(t.plan_steps||[]).length>=2&&!(t.recipe&&!t.recipe.startsWith("u-"))?`<div style="margin-top:4px;"><button type="button" class="btn btn-secondary btn-sm" data-save-recipe="${h(t.id)}" title="L\u01B0u chu\u1ED7i ${t.plan_steps.length} b\u01B0\u1EDBc n\xE0y \u0111\u1EC3 l\u1EA7n sau ch\u1EA1y l\u1EA1i b\u1EB1ng m\u1ED9t l\u1EA7n ch\u1ECDn" style="font-size:11.5px;padding:3px 9px;">\u{1F9E9} L\u01B0u th\xE0nh quy tr\xECnh</button></div>`:"",D=t.role==="assistant"&&t.approval,Et=D?D.status==="pending"?`<div style="margin-top:6px;display:flex;gap:6px;"><button type="button" class="btn btn-primary btn-sm" data-approve="${h(D.id)}" data-ok="1">\u2705 Duy\u1EC7t</button><button type="button" class="btn btn-secondary btn-sm" data-approve="${h(D.id)}" data-ok="0">\u2716 T\u1EEB ch\u1ED1i</button></div>`:`<div style="margin-top:4px;font-size:11.5px;opacity:.7;">${D.status==="approved"?"\u2705 \u0110\xE3 duy\u1EC7t":D.status==="rejected"?"\u2716 \u0110\xE3 t\u1EEB ch\u1ED1i":"\u231B H\u1EBFt h\u1EA1n duy\u1EC7t"}</div>`:"";return`<div class="sx-msg sx-msg-${t.role}">${C}<div class="sx-bubble ${t.error?"sx-msg-error":""}">${c}${u}${Et}</div>${q}${P}${(zt=t.suggested_tools)!=null&&zt.length?`<div class="sx-tool-recs">${t.suggested_tools.map(_=>`<button type="button" class="sx-tool-pill" data-open-tool="${h(_.route)}">${b("arrow",13,2)} M\u1EDF ${h(_.name)}</button>`).join("")}</div>`:""}${B}${X}</div>`}).join(""):`
                <div style="text-align:center;padding:56px 16px;color:var(--text-secondary);">
                  <div style="margin-bottom:10px;color:var(--accent-primary);">${b("spark",28,1.8)}</div>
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
                      ${this._sendingTarget?`<button type="button" class="btn btn-secondary btn-sm" data-open-tool="${h(this._sendingTarget.route)}" style="padding:3px 9px;font-size:11.5px;">${b("arrow",12,2)} M\u1EDF ${h(this._sendingTarget.name)}</button>`:""}
                    </div>
                    <div class="sx-thinking-steps">
                      ${(this._liveSteps.length?this._liveSteps:[{label:"\u0110ang ph\xE2n t\xEDch y\xEAu c\u1EA7u\u2026",status:"active"}]).map(t=>`
                        <div class="sx-tstep ${t.status==="done"?"done":t.status==="active"?"active":""}">
                          <span class="sx-tstep-dot"></span>
                          <span>${h(t.label)}${t.status==="active"?"\u2026":""}</span>
                        </div>`).join("")}
                    </div>
                    <div class="sx-stream-live" id="chatStreamLive" style="display:${this._streamText?"block":"none"};margin-top:10px;">${this._streamText?K(this._streamText)+'<span class="sx-stream-caret">\u258D</span>':""}</div>
                  </div>
                </div>`:""}
              ${f?`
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
              <textarea id="chatInput" aria-label="Nh\u1EAFn cho ZEROXAI" placeholder="${n?`Nh\u1EAFn cho ZEROXAI trong d\u1EF1 \xE1n ${h(n.name)}\u2026`:"Nh\u1EAFn cho ZEROXAI\u2026"}" rows="2" ${this._sending||f?"disabled":""}></textarea>
              <div class="sx-composer-attachments" id="chatAttachList"></div>
              <div class="sx-voice-bar" id="chatVoiceBar" style="display:${(((H=this._voice)==null?void 0:H.state)||"idle")!=="idle"||(et=this._voice)!=null&&et.handsFree?"flex":"none"};">
                <span class="sx-voice-dot"></span>
                <span id="chatVoiceStatus">${h(tt[((st=this._voice)==null?void 0:st.state)||"idle"]||((it=this._voice)!=null&&it.handsFree?"\u{1F3A7} R\u1EA3nh tay \u0111ang b\u1EADt":""))}</span>
                <select id="chatVoiceTts" class="sx-composer-select" title="C\xE1ch \u0111\u1ECDc c\xE2u tr\u1EA3 l\u1EDDi">
                  ${[["voxcpm","\u{1F50A} Gi\u1ECDng AI (VoxCPM)"],["browser","\u26A1 Gi\u1ECDng m\xE1y (nhanh)"],["off","\u{1F507} Kh\xF4ng \u0111\u1ECDc"]].map(([t,c])=>{var u;return`<option value="${t}" ${(((u=this._voice)==null?void 0:u.tts)||localStorage.getItem("zx_voice_tts")||"voxcpm")===t?"selected":""}>${c}</option>`}).join("")}
                </select>
                <button type="button" class="btn btn-secondary btn-sm" id="chatVoiceStop" style="padding:3px 9px;font-size:11.5px;">\u25A0 T\u1EAFt gi\u1ECDng n\xF3i</button>
              </div>
              <div class="sx-composer-bar">
                <div class="sx-composer-tools">
                  <input type="file" id="chatFileInput" multiple hidden />
                  <button type="button" class="mac-icon-btn" id="chatAttachBtn" title="\u0110\xEDnh k\xE8m t\u1EC7p">${b("paperclip",16,1.9)}</button>
                  ${U.supported()?`
                  <button type="button" class="mac-icon-btn sx-mic-btn ${((at=this._voice)==null?void 0:at.state)==="listening"?"is-live":""}" id="chatMicBtn" title="N\xF3i v\u1EDBi ZEROXAI \u2014 n\xF3i xong ng\u1EEBng m\u1ED9t nh\u1ECBp l\xE0 t\u1EF1 g\u1EEDi (Whisper nghe, VoxCPM \u0111\u1ECDc tr\u1EA3 l\u1EDDi)">${b("whisper",16,1.9)}</button>
                  <button type="button" class="btn btn-secondary btn-sm sx-handsfree-btn ${(nt=this._voice)!=null&&nt.handsFree?"is-on":""}" id="chatHandsFreeBtn" title="R\u1EA3nh tay: tr\xF2 chuy\u1EC7n b\u1EB1ng gi\u1ECDng n\xF3i li\xEAn t\u1EE5c, b\u1EA5m l\u1EA7n n\u1EEFa \u0111\u1EC3 t\u1EAFt" style="padding:4px 9px;font-size:11.5px;">\u{1F3A7} R\u1EA3nh tay</button>`:""}
                  <button type="button" class="btn btn-secondary btn-sm" id="chatSwarmModeBtn" title="B\u1EADt \u0111\u1EC3 giao m\u1EE5c ti\xEAu cho c\u1EA3 \u0111\u1ED9i Multi-Agent (Canvas \xB7 Browser \xB7 Code)" style="padding:4px 9px;font-size:11.5px;${this._swarmMode?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                    \u26A1 Ch\u1EBF \u0111\u1ED9 \u0110\u1ED9i Agent
                  </button>
                  <select id="chatExpertSel" class="sx-composer-select" title="Chuy\xEAn gia \u0111\u1EA3m nh\u1EADn c\xE2u tr\u1EA3 l\u1EDDi (T\u1EF1 \u0111\u1ED9ng = ZEROXAI t\u1EF1 ch\u1ECDn theo c\xE2u h\u1ECFi)">
                    <option value="">\u{1F9ED} Chuy\xEAn gia: T\u1EF1 \u0111\u1ED9ng</option>
                    ${(g.experts||[]).map(t=>`<option value="${h(t.slug)}" ${t.slug===this._expert?"selected":""}>${h(t.emoji)} ${h(t.name_vi)}</option>`).join("")}
                  </select>
                  <select id="chatRecipeSel" class="sx-composer-select" title="Ch\u1EA1y m\u1ED9t quy tr\xECnh nhi\u1EC1u b\u01B0\u1EDBc (n\u1ED1i c\xE1c Studio) cho l\u1EA7n g\u1EEDi n\xE0y">
                    <option value="">\u{1F9E9} Quy tr\xECnh: Kh\xF4ng</option>
                    ${(()=>{let t=g.recipes||{builtin:[],saved:[]},c=u=>`<option value="${h(u.slug)}" ${u.slug===this._recipe?"selected":""}>${h(u.emoji)} ${h(u.name)}</option>`;return`<optgroup label="C\xF3 s\u1EB5n">${t.builtin.map(c).join("")}</optgroup>${t.saved.length?`<optgroup label="C\u1EE7a t\xF4i">${t.saved.map(c).join("")}</optgroup>`:""}`})()}
                  </select>
                </div>
                ${this._sending?'<button type="button" class="sx-stop-btn" id="chatStopBtn" title="D\u1EEBng t\u1EA1o ph\u1EA3n h\u1ED3i">\u25A0 D\u1EEBng</button>':`<button type="submit" class="sx-send-btn" title="G\u1EEDi">${b("arrowUp",16,2.2)}</button>`}
              </div>
            </form>
          </div>
        </section>

        ${this._swarmOpen?'<aside class="sw-split-col" id="chatSwarmMount" aria-label="Kh\xF4ng gian l\xE0m vi\u1EC7c Multi-Agent"></aside>':'<aside class="ag-stage-col" id="agStageMount" aria-label="C\u1EEDa s\u1ED5 AI con tr\u1EF1c ti\u1EBFp"></aside>'}
      </div>
    `,this._swarmOpen){this._swarm||(this._swarm=new G({compact:!0}));let t=a.querySelector("#chatSwarmMount");t&&(this._swarm.hostEl=t,!this._swarm.run&&!this._swarm.runs.length?this._swarm.loadRuns():this._swarm.render())}else R.attach(a.querySelector("#agStageMount"));(ot=a.querySelector("#btnToggleSwarmSplit"))==null||ot.addEventListener("click",()=>{this._swarmOpen=!this._swarmOpen,this._draw(a)}),(rt=a.querySelector("#chatSwarmModeBtn"))==null||rt.addEventListener("click",()=>{this._swarmMode=!this._swarmMode,this._swarmMode&&(this._swarmOpen=!0),this._draw(a)}),(lt=a.querySelector("#btnOpenBrainStudio"))==null||lt.addEventListener("click",()=>{qt.open("memory")}),(ct=a.querySelector("#btnToggleLiveStage"))==null||ct.addEventListener("click",()=>{R.setEnabled(!R.enabled),this._draw(a)}),(dt=a.querySelector("#btnNewStandaloneConv"))==null||dt.addEventListener("click",async()=>{let t=await g.createConversation({project_id:null});this._activeId=t.id,this._draw(a)}),(ht=a.querySelector("#btnQuickNewProject"))==null||ht.addEventListener("click",async()=>{let t=window.prompt("Nh\u1EADp t\xEAn d\u1EF1 \xE1n m\u1EDBi:");if(!t||!t.trim())return;let c=await g.createProject({name:t.trim()});this._expandedFileFolders.add(c.id),O.setActiveProject(c.id),x.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o d\u1EF1 \xE1n "${c.name}"`,type:"success"}),this._draw(a)}),a.querySelectorAll("[data-toggle-proj]").forEach(t=>{t.addEventListener("click",c=>{if(c.target.closest("button"))return;let u=t.dataset.toggleProj;this._collapsedProjects.has(u)?this._collapsedProjects.delete(u):this._collapsedProjects.add(u),this._draw(a)})}),a.querySelectorAll("[data-new-proj-chat]").forEach(t=>{t.addEventListener("click",async c=>{c.stopPropagation();let u=t.dataset.newProjChat,C=r.find(q=>q.id===u),P=await g.createConversation({title:`Chat \xB7 ${(C==null?void 0:C.name)||"D\u1EF1 \xE1n"}`,project_id:u});this._collapsedProjects.delete(u),this._activeId=P.id,this._draw(a)})}),a.querySelectorAll("[data-toggle-pfiles]").forEach(t=>{t.addEventListener("click",c=>{if(c.target.closest("button"))return;let u=t.dataset.togglePfiles;this._expandedFileFolders.has(u)?this._expandedFileFolders.delete(u):this._expandedFileFolders.add(u),this._draw(a)})});let k=a.querySelector("#projFolderUploadInput"),T=null;a.querySelectorAll("[data-upload-pfile]").forEach(t=>{t.addEventListener("click",c=>{c.stopPropagation(),T=t.dataset.uploadPfile,k==null||k.click()})}),k==null||k.addEventListener("change",async()=>{if(T){for(let t of Array.from(k.files||[]))try{await g.uploadFile(t,{project_id:T,source:"Project Folder"}),this._expandedFileFolders.add(T),x.emit("toast:show",{message:`\u0110\xE3 th\xEAm t\u1EC7p "${t.name}" v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n`,type:"success"})}catch(c){x.emit("toast:show",{message:c.message,type:"error"})}k.value=""}}),a.querySelectorAll("[data-inspect-pfile]").forEach(t=>{t.addEventListener("click",c=>{if(c.target.closest("button"))return;let u=l.find(C=>C.id===t.dataset.inspectPfile);u&&(O.setInspectorContext({type:"file",file:u}),O.toggleInspector(!0))})}),a.querySelectorAll("[data-del-pfile]").forEach(t=>{t.addEventListener("click",async c=>{c.stopPropagation(),await g.deleteFile(t.dataset.delPfile),x.emit("toast:show",{message:"\u0110\xE3 x\xF3a t\u1EC7p kh\u1ECFi d\u1EF1 \xE1n",type:"info"})})});let y=a.querySelector("#chatSearchInput");y==null||y.addEventListener("input",()=>{this._search=y.value;let t=y.selectionStart;this._draw(a);let c=a.querySelector("#chatSearchInput");c&&(c.focus(),c.setSelectionRange(t,t))}),a.querySelectorAll(".sx-conv-item").forEach(t=>{t.addEventListener("click",c=>{c.target.closest("button")||(this._activeId=t.dataset.convId,this._movingConvId=null,this._draw(a))})}),a.querySelectorAll("[data-eject-conv]").forEach(t=>{t.addEventListener("click",async c=>{c.stopPropagation(),await g.updateConversation(t.dataset.ejectConv,{project_id:null}),x.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB chat kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})})}),a.querySelectorAll("[data-move-conv]").forEach(t=>{t.addEventListener("click",c=>{c.stopPropagation(),this._movingConvId=this._movingConvId===t.dataset.moveConv?null:t.dataset.moveConv,this._draw(a)})}),a.querySelectorAll("[data-move-select]").forEach(t=>{t.addEventListener("change",async()=>{let c=t.value;if(!c)return;let u=r.find(C=>C.id===c);await g.updateConversation(t.dataset.moveSelect,{project_id:c}),this._movingConvId=null,this._collapsedProjects.delete(c),x.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a chat v\xE0o d\u1EF1 \xE1n "${(u==null?void 0:u.name)||""}" \u2014 ZEROXAI \u0111\xE3 nh\u1EADn ng\u1EEF c\u1EA3nh & t\u1EC7p d\u1EF1 \xE1n`,type:"success"})})}),(pt=a.querySelector("[data-move-cancel]"))==null||pt.addEventListener("click",()=>{this._movingConvId=null,this._draw(a)}),a.querySelectorAll("[data-rename-conv]").forEach(t=>{t.addEventListener("click",async()=>{let c=e.find(C=>C.id===t.dataset.renameConv);if(!c)return;let u=window.prompt("\u0110\u1ED5i t\xEAn cu\u1ED9c tr\xF2 chuy\u1EC7n:",c.title);u&&u.trim()&&await g.updateConversation(c.id,{title:u.trim()})})}),a.querySelectorAll("[data-del-conv]").forEach(t=>{t.addEventListener("click",async()=>{var c;await g.deleteConversation(t.dataset.delConv),this._activeId===t.dataset.delConv&&(this._activeId=((c=g.conversations[0])==null?void 0:c.id)||null),this._draw(a)})}),(ut=a.querySelector("#chatListToggle"))==null||ut.addEventListener("click",()=>{var t;(t=a.querySelector("#chatListCol"))==null||t.classList.toggle("open-mobile")}),(gt=a.querySelector("#chatProjBind"))==null||gt.addEventListener("change",async t=>{if(!d)return;let c=t.target.value||null;if(await g.updateConversation(d.id,{project_id:c}),c){let u=r.find(C=>C.id===c);x.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a v\xE0o d\u1EF1 \xE1n "${(u==null?void 0:u.name)||""}" \u2014 ZEROXAI s\u1EBD tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n`,type:"success"})}else x.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})}),a.querySelectorAll("[data-open-tool]").forEach(t=>{t.addEventListener("click",()=>N.navigate(t.dataset.openTool))}),a.querySelectorAll("[data-rate-msg]").forEach(t=>{t.addEventListener("click",async()=>{let c=Number(t.dataset.rating),u=c<0&&window.prompt("C\xE2u tr\u1EA3 l\u1EDDi ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? AI s\u1EBD ghi nh\u1EDB \u0111\u1EC3 l\u1EA7n sau l\xE0m \u0111\xFAng h\u01A1n.")||"";try{let C=await fetch("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:t.dataset.rateMsg,rating:c,note:u})});if(!C.ok)throw new Error((await C.json().catch(()=>({}))).error||`HTTP ${C.status}`);t.parentElement.querySelectorAll("button").forEach(P=>{P.style.background=""}),t.style.background="var(--bg-surface-secondary)",x.emit("toast:show",{message:c>0?"\u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt kinh nghi\u1EC7m",type:"success"})}catch(C){x.emit("toast:show",{message:C.message,type:"error"})}})});let m=a.querySelector("#chatFileInput"),E=a.querySelector("#chatAttachList"),A=a.querySelector("#chatComposer"),S=()=>{E&&(E.innerHTML=this._attachments.map((t,c)=>`
        <span class="sx-attach-chip">
          ${b("file",12,2)}
          <span>${h(t.name)}</span>
          <button type="button" data-rm-chat-att="${c}" aria-label="X\xF3a t\u1EC7p ${h(t.name)}" title="X\xF3a t\u1EC7p kh\u1ECFi khung chat" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-size:14px;line-height:1;opacity:0.75;">\xD7</button>
        </span>
      `).join(""),E.querySelectorAll("[data-rm-chat-att]").forEach(t=>{t.onclick=()=>{this._attachments.splice(Number(t.dataset.rmChatAtt),1),S()}}))},I=t=>{Array.from(t||[]).forEach(c=>{this._attachments.length<8&&this._attachments.push(c)}),S()};S(),(mt=a.querySelector("#chatAttachBtn"))==null||mt.addEventListener("click",()=>m==null?void 0:m.click()),m==null||m.addEventListener("change",()=>{I(m.files),m.value=""}),A==null||A.addEventListener("dragover",t=>{t.preventDefault(),A.classList.add("drag-over")}),A==null||A.addEventListener("dragleave",()=>A.classList.remove("drag-over")),A==null||A.addEventListener("drop",t=>{var c;t.preventDefault(),A.classList.remove("drag-over"),I((c=t.dataTransfer)==null?void 0:c.files)});let L=a.querySelector("#chatInput");L==null||L.addEventListener("paste",t=>{var u;let c=Array.from(((u=t.clipboardData)==null?void 0:u.files)||[]);c.length&&I(c)});let W=async()=>{var P,q;let t=this._recipe?[...((P=g.recipes)==null?void 0:P.builtin)||[],...((q=g.recipes)==null?void 0:q.saved)||[]].find(B=>B.slug===this._recipe):null,c=((L==null?void 0:L.value)||"").trim()||(t&&this._attachments.length?`Ch\u1EA1y quy tr\xECnh: ${t.name}`:"");if(!c&&!this._attachments.length)return;if(this._swarmMode&&c){L&&(L.value=""),this._swarmOpen=!0,this._swarm||(this._swarm=new G({compact:!0})),this._draw(a),await this._swarm.startRun({goal:c,projectId:(d==null?void 0:d.project_id)||null});return}let u=this._attachments.splice(0,this._attachments.length);S();let C=[];for(let B of u)if(g.isServerBacked())try{let X=await g.uploadFile(B,{project_id:(d==null?void 0:d.project_id)||null,source:"AI Chat"});C.push({id:X.id,name:X.name,url:X.url,kind:X.kind})}catch{C.push({name:B.name,kind:"file"})}else C.push({name:B.name,kind:"file"});await this._dispatchMessage(a,c,C)};(vt=a.querySelector("#chatStopBtn"))==null||vt.addEventListener("click",()=>{var t;(t=this._abortCtrl)==null||t.abort(),this._activeId&&g.cancelRun(this._activeId)}),(yt=a.querySelector("#chatBgStop"))==null||yt.addEventListener("click",async()=>{await g.cancelRun(this._activeId),x.emit("toast:show",{message:"\u0110\xE3 y\xEAu c\u1EA7u d\u1EEBng, ZEROXAI s\u1EBD d\u1EEBng sau b\u01B0\u1EDBc \u0111ang ch\u1EA1y",type:"info"})}),f&&!this._bgPoll&&(this._bgPoll=setInterval(async()=>{await g.refreshConversations(),(g.runningIds||[]).length||(clearInterval(this._bgPoll),this._bgPoll=null)},4e3)),(bt=a.querySelector("#chatMicBtn"))==null||bt.addEventListener("click",()=>this._ensureVoice(a).toggleMic()),(ft=a.querySelector("#chatHandsFreeBtn"))==null||ft.addEventListener("click",()=>this._ensureVoice(a).toggleHandsFree()),(_t=a.querySelector("#chatVoiceStop"))==null||_t.addEventListener("click",()=>{var t;return(t=this._voice)==null?void 0:t.stop()}),(xt=a.querySelector("#chatVoiceTts"))==null||xt.addEventListener("change",t=>this._ensureVoice(a).setTts(t.target.value)),(wt=a.querySelector("#chatExpertSel"))==null||wt.addEventListener("change",t=>{this._expert=t.target.value}),($t=a.querySelector("#chatRecipeSel"))==null||$t.addEventListener("change",t=>{var u,C;this._recipe=t.target.value;let c=[...((u=g.recipes)==null?void 0:u.builtin)||[],...((C=g.recipes)==null?void 0:C.saved)||[]].find(P=>P.slug===this._recipe);L&&(L.placeholder=c?`${c.emoji} ${c.hint||c.description}`:"Nh\u1EAFn cho ZEROXAI\u2026")}),g.recipes||g.loadRecipes().then(()=>{var t;((t=N.currentModule)==null?void 0:t.id)==="chat"&&this._draw(a)}),a.querySelectorAll("[data-approve]").forEach(t=>{t.addEventListener("click",async()=>{a.querySelectorAll(`[data-approve="${t.dataset.approve}"]`).forEach(c=>{c.disabled=!0});try{await g.decideApproval(this._activeId,t.dataset.approve,t.dataset.ok==="1"),this._draw(a)}catch(c){x.emit("toast:show",{message:c.message,type:"error"}),this._draw(a)}})}),a.querySelectorAll("[data-save-recipe]").forEach(t=>{t.addEventListener("click",async()=>{let c=window.prompt("\u0110\u1EB7t t\xEAn cho quy tr\xECnh (vd: Bi\xEAn b\u1EA3n h\u1ECDp giao ban):");if(c!==null)try{let u=await g.saveRecipe(this._activeId,t.dataset.saveRecipe,c);x.emit("toast:show",{message:`\u0110\xE3 l\u01B0u quy tr\xECnh "${u.name}" \u2014 ch\u1ECDn \u1EDF \xF4 \u{1F9E9} Quy tr\xECnh \u0111\u1EC3 ch\u1EA1y l\u1EA1i`,type:"success"}),this._draw(a)}catch(u){x.emit("toast:show",{message:u.message,type:"error"})}})}),g.experts||g.loadExperts().then(()=>{var t;((t=N.currentModule)==null?void 0:t.id)==="chat"&&this._draw(a)}),(St=a.querySelector("#chatComposer"))==null||St.addEventListener("submit",t=>{t.preventDefault(),W()}),L==null||L.addEventListener("keydown",t=>{t.key==="Enter"&&!t.shiftKey&&(t.preventDefault(),W())});let F=a.querySelector("#chatStream");F&&(F.scrollTop=F.scrollHeight),(kt=d==null?void 0:d.messages)!=null&&kt.length&&d.messages.forEach(t=>{t.live_job&&this._ensureLiveJobPoll(a,t.live_job)})},unmount(a){var s;document.body.classList.remove("route-chat"),(s=this._voice)==null||s.stop(),this._voice=null,this._container=null,this._unsub&&this._unsub(),this._unsub=null,Object.values(this._liveJobTimers).forEach(clearInterval),this._liveJobTimers={},this._bgPoll&&clearInterval(this._bgPoll),this._bgPoll=null,this._swarm&&(this._swarm.unmount(),this._swarm=null),a&&(a.innerHTML="")}};export{se as chatModule};
