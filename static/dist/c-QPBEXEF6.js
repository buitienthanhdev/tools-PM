import{a as G}from"./c-FPMW6DKJ.js";import{a as m}from"./c-NKSFG3K3.js";import"./c-GSRAOZJD.js";import{a as P,b as R}from"./c-Q2AZIFGP.js";import{a as _}from"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as v}from"./c-7YCKE3SP.js";var T=i=>String(i||"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]),bt="zeroxai_live_stage_v1",V=class{constructor(){this.enabled=localStorage.getItem(bt)!=="0",this.windows=new Map,this.hostEl=null,this._timers=new Map,this._jobPolls=new Map}setEnabled(s){this.enabled=!!s,localStorage.setItem(bt,this.enabled?"1":"0"),this.render()}attach(s){this.hostEl=s,this.render()}clear(){this._timers.forEach(s=>s.forEach(clearTimeout)),this._timers.clear(),this._jobPolls.forEach(s=>clearInterval(s)),this._jobPolls.clear(),this.windows.clear(),this.render()}openWindow(s){let e=s.id||`win_${Date.now()}`,a=s.args&&Object.keys(s.args).length?Object.entries(s.args).filter(([,d])=>d!=null&&d!=="").map(([d,r])=>`${d}: ${typeof r=="object"?JSON.stringify(r):r}`).join(" \xB7 ").slice(0,96):"T\u1EF1 \u0111\u1ED9ng theo ng\u1EEF c\u1EA3nh";this.windows.set(e,{id:e,module_id:s.module_id||"chat",name:s.name||"ZEROXAI Agent",color:s.color||"#2463EB",route:s.route||"/",tool:s.tool||"",argsText:a,step:s.step||1,total:s.total||1,status:"running",activeSlot:"input",cursorLabel:"Kh\u1EDFi \u0111\u1ED9ng\u2026",summary:"",outputPreview:"",artifacts:[],liveJob:null,livePct:null,liveMsg:"",baSplit:50,queueDelay:0}),this.render()}queueCursorAction(s){let e=this.windows.get(s.id);if(!e)return;let a=e.queueDelay;e.queueDelay+=340;let d=setTimeout(()=>{let l=this.windows.get(s.id);l&&(l.activeSlot=s.target||"run",l.cursorLabel=s.label||"",l.queueDelay=Math.max(0,l.queueDelay-340),this._moveCursorToSlot(s.id,l.activeSlot,l.cursorLabel,s.action==="click"||s.action==="process"))},a),r=this._timers.get(s.id)||[];r.push(d),this._timers.set(s.id,r)}addArtifact(s,e){let a=this.windows.get(s);!a||!e||(a.artifacts.push(e),this.render())}updateProgress(s,e){let a=this.windows.get(s);a&&(e!=null&&e.live_job&&(a.liveJob=e.live_job,this._startJobPoll(s,e.live_job)),typeof(e==null?void 0:e.progress)=="number"&&(a.livePct=e.progress),e!=null&&e.message&&(a.liveMsg=e.message),this.render())}_startJobPoll(s,e){if(!(e!=null&&e.poll_url)||this._jobPolls.has(s))return;let a=async()=>{let d=this.windows.get(s);if(!d){clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s);return}try{let r=await fetch(e.poll_url);if(!r.ok)return;let l=await r.json(),h=l.job||l;d.livePct=Math.round(Number(h.progress||0)),d.liveMsg=h.message||h.stage||h.status||"",h.status==="completed"?(d.status="done",d.livePct=100,clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s)):(h.status==="failed"||h.status==="cancelled")&&(d.status="error",clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s)),this.render()}catch{}};a(),this._jobPolls.set(s,setInterval(a,1600))}finishWindow(s){let e=this.windows.get(s.id);if(e){if(s.live_job){e.liveJob=s.live_job,e.status="running",e.summary=s.summary||"",e.activeSlot="run",e.cursorLabel="\u0110ang x\u1EED l\xFD GPU\u2026",this._startJobPoll(s.id,s.live_job),this.render();return}e.status=s.ok?"done":"error",e.summary=s.summary||"",e.outputPreview=s.output_preview||"",e.activeSlot="output",e.cursorLabel=s.ok?"Ho\xE0n t\u1EA5t":"L\u1ED7i",this.render()}}_moveCursorToSlot(s,e,a,d){if(!this.hostEl)return;let r=this.hostEl.querySelector(`[data-ag-win="${CSS.escape(s)}"]`);if(!r)return;let l=r.querySelector(".ag-win-body"),h=r.querySelector(`[data-slot="${CSS.escape(e)}"]`),n=r.querySelector(".ag-cursor");if(!l||!h||!n)return;r.querySelectorAll("[data-slot]").forEach(A=>A.classList.toggle("ag-slot-active",A===h));let g=n.querySelector(".ag-cursor-label");g&&a&&(g.textContent=a);let p=l.getBoundingClientRect(),$=h.getBoundingClientRect(),k=Math.min(n.offsetWidth||185,p.width-16),w=Math.max(10,p.width-k-10),S=Math.max(10,Math.min(w,$.left-p.left+Math.min($.width*.35,72))),y=Math.max(10,$.top-p.top+$.height*.45);n.style.transform=`translate3d(${Math.round(S)}px, ${Math.round(y)}px, 0)`,d&&(n.classList.remove("clicking"),n.offsetWidth,n.classList.add("clicking"))}_renderArtifact(s,e){var a;if(e.kind==="image"&&e.before_url){let d=(a=s.baSplit)!=null?a:50;return`
        <div class="ag-ba-wrap" data-ba-win="${T(s.id)}">
          <img class="ag-ba-img" src="${T(e.url)}" alt="Sau" />
          <div class="ag-ba-before" style="clip-path:inset(0 ${100-d}% 0 0);">
            <img class="ag-ba-img" src="${T(e.before_url)}" alt="Tr\u01B0\u1EDBc" />
          </div>
          <div class="ag-ba-line" style="left:${d}%;"></div>
          <span class="ag-ba-tag left">Tr\u01B0\u1EDBc</span>
          <span class="ag-ba-tag right">Sau</span>
          <input type="range" class="ag-ba-range" min="0" max="100" value="${d}" data-ba-slider="${T(s.id)}" aria-label="So s\xE1nh tr\u01B0\u1EDBc v\xE0 sau" />
        </div>`}return e.kind==="image"?`<div class="ag-mini-art"><img src="${T(e.url)}" alt="${T(e.name)}" /><span>${T(e.name)}</span></div>`:e.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(e.name||"")?`
        <div class="ag-mini-art" style="flex-direction:column;align-items:stretch;">
          <span style="font-size:11px;font-weight:600;">${T(e.name)}</span>
          <audio controls src="${T(e.url)}" style="width:100%;height:28px;"></audio>
        </div>`:`<div class="ag-mini-art"><a href="${T(e.url)}" target="_blank" rel="noopener" style="color:var(--accent-blue);text-decoration:none;">${T(e.name)}</a></div>`}render(){var e;if(!this.hostEl)return;if(!this.enabled||!this.windows.size){this.hostEl.style.display="none",this.hostEl.innerHTML="";return}this.hostEl.style.display="flex";let s=Array.from(this.windows.values());this.hostEl.innerHTML=`
      <div class="ag-stage-head">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;">
          ${v("grid",14,2)} Live Agent Windows (${s.length})
        </span>
        <button type="button" class="mac-icon-btn" id="agStageClear" style="width:24px;height:24px;" title="\u0110\xF3ng t\u1EA5t c\u1EA3 c\u1EEDa s\u1ED5 AI">
          ${v("x",13,2)}
        </button>
      </div>
      <div class="ag-stage-list">
        ${s.map(a=>`
          <div class="ag-win ${a.status}" data-ag-win="${T(a.id)}" style="--ag-color:${T(a.color)};">
            <div class="ag-win-bar">
              <div class="ag-win-dots">
                <span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span>
              </div>
              <div class="ag-win-title">
                <span class="ag-badge-dot"></span>
                <span>${T(a.name)}</span>
                <span class="ag-win-step">${a.step}/${a.total}</span>
              </div>
              <div class="ag-win-actions">
                <button type="button" class="ag-win-btn" data-ag-open="${T(a.route)}" title="M\u1EDF to\xE0n m\xE0n h\xECnh ${T(a.name)}">${v("external",12,2)}</button>
                <button type="button" class="ag-win-btn" data-ag-close="${T(a.id)}" title="\u0110\xF3ng c\u1EEDa s\u1ED5">${v("x",12,2)}</button>
              </div>
            </div>

            <div class="ag-win-body">
              <div class="ag-slot ${a.activeSlot==="input"?"ag-slot-active":""}" data-slot="input">
                <small>01 \xB7 \u0110\u1EA6U V\xC0O</small>
                <div>${T(a.tool)}</div>
              </div>
              <div class="ag-slot ${a.activeSlot==="config"?"ag-slot-active":""}" data-slot="config">
                <small>02 \xB7 THAM S\u1ED0</small>
                <div>${T(a.argsText)}</div>
              </div>
              <div class="ag-slot ${a.activeSlot==="run"?"ag-slot-active":""}" data-slot="run">
                <small style="display:flex;justify-content:space-between;">
                  <span>03 \xB7 TH\u1EF0C THI</span>
                  ${a.livePct!==null?`<span class="ag-live-pct">${a.livePct}%</span>`:""}
                </small>
                ${a.livePct!==null?`<div class="ag-run-bar"><div class="ag-run-fill real" style="width:${Math.max(4,Math.min(100,a.livePct))}%;"></div></div>
                     ${a.liveMsg?`<div style="font-size:10.5px;color:var(--text-tertiary);margin-top:3px;">${T(a.liveMsg)}</div>`:""}`:`<div class="ag-run-bar"><div class="ag-run-fill ${a.status==="running"?"running":"done"}"></div></div>`}
              </div>
              <div class="ag-slot ${a.activeSlot==="output"?"ag-slot-active":""}" data-slot="output">
                <small>04 \xB7 K\u1EBET QU\u1EA2</small>
                ${a.artifacts.length?a.artifacts.map(d=>this._renderArtifact(a,d)).join(""):`<div>${T(a.summary||a.outputPreview||(a.status==="running"?"\u0110ang ch\u1EDD k\u1EBFt qu\u1EA3\u2026":"\u2014"))}</div>`}
              </div>

              <!-- Virtual AI Cursor (pointer-events: none, GPU transform) -->
              <div class="ag-cursor ${a.status!=="running"?"idle":""}" aria-hidden="true">
                <svg class="ag-cursor-svg" width="18" height="18" viewBox="0 0 24 24" fill="var(--ag-color)" stroke="#FFFFFF" stroke-width="1.8">
                  <path d="M5 3l14 9-6.5 1.8L9.5 20 5 3z"/>
                </svg>
                <span class="ag-cursor-ripple"></span>
                <span class="ag-cursor-tag">
                  <b>${T(a.name)}</b>
                  <span class="ag-cursor-label">${T(a.cursorLabel)}</span>
                </span>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    `,(e=this.hostEl.querySelector("#agStageClear"))==null||e.addEventListener("click",()=>this.clear()),this.hostEl.querySelectorAll("[data-ag-open]").forEach(a=>{a.onclick=()=>R.navigate(a.dataset.agOpen)}),this.hostEl.querySelectorAll("[data-ag-close]").forEach(a=>{a.onclick=()=>{let d=a.dataset.agClose;this._jobPolls.has(d)&&(clearInterval(this._jobPolls.get(d)),this._jobPolls.delete(d)),this.windows.delete(d),this.render()}}),this.hostEl.querySelectorAll("[data-ba-slider]").forEach(a=>{a.addEventListener("input",()=>{let d=a.dataset.baSlider,r=Number(a.value),l=this.windows.get(d);l&&(l.baSplit=r);let h=a.closest(".ag-ba-wrap"),n=h==null?void 0:h.querySelector(".ag-ba-before"),g=h==null?void 0:h.querySelector(".ag-ba-line");n&&(n.style.clipPath=`inset(0 ${100-r}% 0 0)`),g&&(g.style.left=`${r}%`)})}),requestAnimationFrame(()=>{s.forEach(a=>this._moveCursorToSlot(a.id,a.activeSlot,a.cursorLabel,!1))})}},O=new V;window.agentStage=O;var x=i=>String(i||"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]),ft=["T2","T3","T4","T5","T6","T7","CN"];function wt(i){return i.schedule_type==="interval"?`M\u1ED7i ${i.interval_minutes} ph\xFAt`:i.schedule_type==="weekly"?`${(i.weekdays||[0]).map(s=>ft[s]).join(", ")} h\u1EB1ng tu\u1EA7n ${i.time_hhmm}`:i.schedule_type==="monthly"?`${Number(i.day_of_month)>=31?"Ng\xE0y cu\u1ED1i":`Ng\xE0y ${i.day_of_month||1}`} h\u1EB1ng th\xE1ng ${i.time_hhmm}`:`H\u1EB1ng ng\xE0y ${i.time_hhmm}`}async function z(i,s={}){let e=await fetch(i,s),a=await e.json().catch(()=>({}));if(!e.ok)throw new Error(a.error||`HTTP ${e.status}`);return a}var Q=class{constructor(){this._el=null,this._tab="memory",this._memories=[],this._skills=[],this._automations=[],this._watchers=[],this._recipes={builtin:[],saved:[]},this._lessons=[],this._exps=[],this._stats=null,this._loading=!1}async open(s="memory"){this._tab=s,this._el||(this._el=document.createElement("div"),this._el.className="zs-modal-backdrop",this._el.addEventListener("click",e=>{e.target===this._el&&this.close()}),document.body.appendChild(this._el)),this._render(),await this._loadCurrent()}close(){this._el&&(this._el.remove(),this._el=null)}async _loadCurrent(){this._loading=!0,this._render();try{if(this._tab==="memory"){let s=await z("/api/workspace/memory");this._memories=s.memories||[]}else if(this._tab==="brain"){let[s,e,a]=await Promise.all([z("/api/brain/stats"),z("/api/brain/lessons"),z("/api/brain/experiences?limit=40")]);this._stats=s,this._lessons=e.lessons||[],this._exps=a.experiences||[]}else if(this._tab==="skills"){let s=await z("/api/workspace/skills");this._skills=s.skills||[]}else if(this._tab==="recipes")this._recipes=await m.loadRecipes(!0);else if(this._tab==="watchers"){let s=await z("/api/workspace/watchers");this._watchers=s.watchers||[]}else{let s=await z("/api/workspace/automations");this._automations=s.automations||[]}}catch(s){_.emit("toast:show",{message:s.message,type:"error"})}finally{this._loading=!1,this._render()}}_renderBody(){if(this._loading)return'<div style="padding:28px;text-align:center;color:var(--text-muted);font-size:13px;">\u0110ang t\u1EA3i d\u1EEF li\u1EC7u\u2026</div>';if(this._tab==="memory")return`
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
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;">${x(e.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${e.source==="auto"?"AI t\u1EF1 ghi nh\u1EDB t\u1EEB h\u1ED9i tho\u1EA1i":e.source==="chat"?"T\u1EF1 h\u1ECDc t\u1EEB Chat":e.source==="tool"?"AI l\u01B0u theo y\xEAu c\u1EA7u":"Th\xEAm th\u1EE7 c\xF4ng"}</div>
            </div>
            <button type="button" class="mac-icon-btn" data-del-mem="${x(e.id)}" title="X\xF3a ghi nh\u1EDB">${v("trash",14,1.8)}</button>
          </div>
        `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c ghi nh\u1EDB n\xE0o.</div>'}
      `;if(this._tab==="brain"){let e=this._stats||{},a=e.experiences?Math.round(100*e.success/e.experiences):0,d=r=>new Date(r*1e3).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          M\u1ED7i l\u1EA7n ZEROXAI d\xF9ng c\xF4ng c\u1EE5 \u0111\u1EC1u \u0111\u01B0\u1EE3c ghi l\u1EA1i. Khi c\xF4ng c\u1EE5 l\u1ED7i ho\u1EB7c b\u1EA1n ch\u1EA5m \u{1F44E}, AI t\u1EF1 r\xFAt <b>b\xE0i h\u1ECDc</b>; tr\u01B0\u1EDBc m\u1ED7i vi\u1EC7c m\u1EDBi, c\xE1c b\xE0i h\u1ECDc li\xEAn quan \u0111\u01B0\u1EE3c n\u1EA1p v\xE0o \u0111\u1EC3 l\xE0m t\u1ED1t h\u01A1n. B\u1EA1n c\xF3 th\u1EC3 t\u1EF1 d\u1EA1y, s\u1EEDa, t\u1EAFt ho\u1EB7c x\xF3a b\xE0i h\u1ECDc.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="mac-badge">Kinh nghi\u1EC7m: <b>${e.experiences||0}</b></span>
          <span class="mac-badge mac-badge-green">Th\xE0nh c\xF4ng: <b>${a}%</b></span>
          <span class="mac-badge">\u{1F44D} ${e.thumbs_up||0} \xB7 \u{1F44E} ${e.thumbs_down||0}</span>
          <span class="mac-badge mac-badge-blue">B\xE0i h\u1ECDc: <b>${e.lessons_active||0}</b>/${e.lessons||0} \xB7 \u0111\xE3 d\xF9ng ${e.lesson_uses||0} l\u1EA7n</span>
        </div>
        <form id="zsLessonForm" class="zs-form-row">
          <input class="zs-input" id="zsLessonText" placeholder="D\u1EA1y AI m\u1ED9t b\xE0i h\u1ECDc, vd: B\xE1o c\xE1o g\u1EEDi s\u1EBFp lu\xF4n c\xF3 b\u1EA3ng s\u1ED1 li\u1EC7u v\xE0 t\u1ED1i \u0111a 1 trang" required />
          <input class="zs-input" id="zsLessonTool" placeholder="C\xF4ng c\u1EE5 (t\xF9y ch\u1ECDn, vd: genreport.generate)" style="max-width:220px;" />
          <button type="submit" class="mac-btn mac-btn-primary">D\u1EA1y AI</button>
        </form>
        <strong style="font-size:13px;">B\xE0i h\u1ECDc</strong>
        ${this._lessons.length?this._lessons.map(r=>`
          <div class="zs-card" style="${r.active?"":"opacity:.55;"}">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;" contenteditable="true" data-edit-lesson="${x(r.id)}" title="B\u1EA5m \u0111\u1EC3 s\u1EEDa, r\u1EDDi \xF4 \u0111\u1EC3 l\u01B0u">${x(r.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">
                ${r.tool?`${x(r.tool)} \xB7 `:""}${r.source==="manual"?"B\u1EA1n d\u1EA1y":r.source==="auto:feedback"?"H\u1ECDc t\u1EEB \u{1F44E}":"T\u1EF1 h\u1ECDc t\u1EEB l\u1ED7i"} \xB7 \u0111i\u1EC3m ${Number(r.score).toFixed(1)} \xB7 d\xF9ng ${r.uses} l\u1EA7n${r.has_vector?"":" \xB7 ch\u01B0a c\xF3 vector"}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-lesson="${x(r.id)}" data-next-en="${r.active?"0":"1"}" style="font-size:12px;padding:5px 9px;">${r.active?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-lesson="${x(r.id)}" title="X\xF3a b\xE0i h\u1ECDc">${v("trash",14,1.8)}</button>
            </div>
          </div>
        `).join(""):'<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 b\xE0i h\u1ECDc n\xE0o \u2014 AI s\u1EBD t\u1EF1 h\u1ECDc khi c\xF3 l\u1ED7i ho\u1EB7c khi b\u1EA1n ch\u1EA5m \u{1F44E}.</div>'}
        <strong style="font-size:13px;">L\u1EA7n ch\u1EA1y g\u1EA7n \u0111\xE2y</strong>
        ${this._exps.map(r=>`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;"><span class="mac-badge ${r.ok?"mac-badge-green":""}" style="font-size:10.5px;">${r.ok?"OK":"L\u1ED7i"}</span> <b>${x(r.tool)}</b> \xB7 ${d(r.created_at)} \xB7 ${(r.duration_ms/1e3).toFixed(1)}s</div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${x(r.prompt||r.summary||"")}</div>
              ${r.error?`<div style="font-size:11.5px;color:var(--color-danger,#d33);margin-top:2px;">${x(r.error.slice(0,200))}</div>`:""}
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${x(r.id)}" data-rating="1" style="font-size:13px;padding:4px 8px;${r.rating>0?"background:var(--bg-surface-secondary);":""}">\u{1F44D}</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${x(r.id)}" data-rating="-1" style="font-size:13px;padding:4px 8px;${r.rating<0?"background:var(--bg-surface-secondary);":""}">\u{1F44E}</button>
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
        ${this._skills.map(e=>{var a;return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;">
                <strong style="font-size:13.5px;">${x(e.name)}</strong>
                <span class="mac-badge ${e.enabled?"mac-badge-green":""}" style="font-size:10.5px;">${e.enabled?"\u0110ang b\u1EADt":"\u0110ang t\u1EAFt"}</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${x(e.description||e.instructions.slice(0,140))}</div>
              ${(a=e.triggers)!=null&&a.length?`<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">T\u1EEB kh\xF3a: ${x(e.triggers.join(", "))}</div>`:""}
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-sk="${x(e.id)}" data-next-en="${e.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${e.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-sk="${x(e.id)}" title="X\xF3a skill">${v("trash",14,1.8)}</button>
            </div>
          </div>
        `}).join("")}
      `;if(this._tab==="recipes"){let e=a=>`
        <div class="zs-card">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${x(a.emoji)} ${x(a.name)}</strong>
              <span class="mac-badge" style="font-size:10.5px;">${a.steps.length} b\u01B0\u1EDBc</span>
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${x(a.description)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${x(a.steps.join(" \u2192 "))} \xB7 ${x(a.hint||"")}</div>
          </div>
          ${a.saved?`<button type="button" class="mac-icon-btn" data-del-recipe="${x(a.slug)}" title="Xo\xE1 quy tr\xECnh">${v("trash",14,1.8)}</button>`:""}
        </div>`;return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Quy tr\xECnh n\u1ED1i nhi\u1EC1u Studio th\xE0nh m\u1ED9t l\u1EC7nh. Ch\u1ECDn \u1EDF \xF4 <b>\u{1F9E9} Quy tr\xECnh</b> c\u1EA1nh n\xFAt g\u1EEDi (ho\u1EB7c nh\u1EAFn t\u1EF1 nhi\xEAn, vd "l\xE0m bi\xEAn b\u1EA3n h\u1ECDp" k\xE8m file ghi \xE2m).
          Sau m\u1ED9t l\u01B0\u1EE3t ch\u1EA1y nhi\u1EC1u b\u01B0\u1EDBc \u01B0ng \xFD, b\u1EA5m <b>\u{1F9E9} L\u01B0u th\xE0nh quy tr\xECnh</b> d\u01B0\u1EDBi c\xE2u tr\u1EA3 l\u1EDDi \u0111\u1EC3 d\xF9ng l\u1EA1i.
        </div>
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">C\u1EE7a t\xF4i</div>
        ${this._recipes.saved.length?this._recipes.saved.map(e).join(""):'<div style="padding:10px;color:var(--text-muted);font-size:12.5px;">Ch\u01B0a l\u01B0u quy tr\xECnh n\xE0o.</div>'}
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">C\xF3 s\u1EB5n</div>
        ${this._recipes.builtin.map(e).join("")}
      `}if(this._tab==="watchers"){let e={page:"Trang web",news:"Tin t\u1EE9c",github:"GitHub",youtube:"YouTube",value:"Con s\u1ED1"},a={ok:["\u0110ang canh","mac-badge-green"],new:["Ch\u1EDD ghi m\u1ED1c","mac-badge-blue"],retrying:["\u0110ang th\u1EED l\u1EA1i",""],error:["L\u1ED7i",""]},d=l=>l?new Date(l).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}):"\u2014",r=l=>l%60===0?`${l/60} gi\u1EDD`:`${l} ph\xFAt`;return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Giao cho ZEROXAI canh m\u1ED9t ngu\u1ED3n l\xE2u d\xE0i \u2014 ch\u1EC9 b\xE1o (chu\xF4ng + cu\u1ED9c tr\xF2 chuy\u1EC7n \u201C[Theo d\xF5i] \u2026\u201D) khi c\xF3 thay \u0111\u1ED5i \u0111\xE1ng ch\xFA \xFD.
          C\xF3 th\u1EC3 nh\u1EAFn ngay trong chat, v\xED d\u1EE5: <em>\u201Cb\xE1o t\xF4i khi c\xF3 tin m\u1EDBi v\u1EC1 VinFast\u201D</em>, <em>\u201Ctheo d\xF5i https://\u2026 b\xE1o khi c\xF3 ch\u1EEF "tuy\u1EC3n k\u1EBF to\xE1n"\u201D</em>,
          <em>\u201Ctheo d\xF5i gi\xE1 v\xE0ng SJC \u1EDF https://\u2026 b\xE1o khi tr\xEAn 160 tri\u1EC7u\u201D</em>, <em>\u201Ctheo d\xF5i k\xEAnh https://youtube.com/@\u2026\u201D</em>.
        </div>
        <form id="zsWatchForm" class="zs-form-row">
          <input class="zs-input" id="zsWatchReq" placeholder="C\u1EA7n theo d\xF5i g\xEC? (vd: b\xE1o t\xF4i khi c\xF3 tin m\u1EDBi v\u1EC1 gi\xE1 \u0111i\u1EC7n)" required />
          <button type="submit" class="mac-btn mac-btn-primary">+ Giao theo d\xF5i</button>
        </form>
        ${this._watchers.length?this._watchers.map(l=>{let[h,n]=l.enabled?a[l.status]||a.new:["\u0110ang t\u1EAFt",""];return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;">${x(l.name)}</strong>
                <span class="mac-badge" style="font-size:10.5px;">${x(e[l.kind]||l.kind)} \xB7 m\u1ED7i ${r(l.interval_minutes)}</span>
                <span class="mac-badge ${n}" style="font-size:10.5px;">${h}</span>
                ${l.alerts?`<span class="mac-badge mac-badge-blue" style="font-size:10.5px;">\u{1F514} ${l.alerts} l\u1EA7n b\xE1o</span>`:""}
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;word-break:break-all;">${x(l.target)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">
                Ki\u1EC3m tra l\u1EA7n cu\u1ED1i: ${d(l.last_check_at)}${l.last_summary?` \u2014 ${x(l.last_summary)}`:""}
                ${l.last_error?`<br><span style="color:#e11d48;">L\u1ED7i: ${x(l.last_error)} (t\u1EF1 th\u1EED l\u1EA1i l\xFAc ${d(l.next_check_at)})</span>`:""}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-check-watch="${x(l.id)}" style="font-size:12px;padding:5px 9px;">Ki\u1EC3m tra ngay</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-watch="${x(l.id)}" data-next-en="${l.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${l.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-watch="${x(l.id)}" title="Xo\xE1 theo d\xF5i">${v("trash",14,1.8)}</button>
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
            ${(m.projects||[]).map(e=>`<option value="${x(e.id)}">${x(e.name)}</option>`).join("")}
          </select>
        </div>
        <div class="zs-form-row" id="zsAutoWeek" style="display:none;gap:10px;flex-wrap:wrap;font-size:12.5px;">
          ${ft.map((e,a)=>`<label style="display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" value="${a}" ${a===0?"checked":""} /> ${e}</label>`).join("")}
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
              <strong style="font-size:13.5px;">${x(e.name)}</strong>
              <span class="mac-badge ${e.enabled?"mac-badge-blue":""}" style="font-size:10.5px;">
                ${x(wt(e))}
              </span>
              ${e.last_status?`<span class="mac-badge ${e.last_status==="ok"?"mac-badge-green":""}" style="font-size:10.5px;">L\u1EA7n cu\u1ED1i: ${e.last_status==="ok"?"Th\xE0nh c\xF4ng":"L\u1ED7i"}</span>`:""}
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${x(e.prompt)}</div>
            ${e.last_summary?`<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">K\u1EBFt qu\u1EA3 g\u1EA7n nh\u1EA5t: ${x(e.last_summary)}</div>`:""}
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="mac-btn mac-btn-ghost" data-run-auto="${x(e.id)}" style="font-size:12px;padding:5px 9px;">Ch\u1EA1y ngay</button>
            <button type="button" class="mac-btn mac-btn-ghost" data-toggle-auto="${x(e.id)}" data-next-en="${e.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${e.enabled?"T\u1EAFt":"B\u1EADt"}</button>
            <button type="button" class="mac-icon-btn" data-del-auto="${x(e.id)}" title="X\xF3a l\u1ECBch">${v("trash",14,1.8)}</button>
          </div>
        </div>
      `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 t\u1EF1 \u0111\u1ED9ng n\xE0o.</div>'}
    `}_render(){var s,e,a,d,r,l,h;this._el&&(this._el.innerHTML=`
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
          <button type="button" class="mac-icon-btn" id="zsCloseBtn" title="\u0110\xF3ng">${v("x",15,2)}</button>
        </div>
        <div class="zs-modal-body">${this._renderBody()}</div>
      </div>
    `,(s=this._el.querySelector("#zsCloseBtn"))==null||s.addEventListener("click",()=>this.close()),this._el.querySelectorAll("[data-zs-tab]").forEach(n=>{n.addEventListener("click",()=>{this._tab=n.dataset.zsTab,this._loadCurrent()})}),(e=this._el.querySelector("#zsMemForm"))==null||e.addEventListener("submit",async n=>{var p,$;n.preventDefault();let g=($=(p=this._el.querySelector("#zsMemText"))==null?void 0:p.value)==null?void 0:$.trim();if(g)try{await z("/api/workspace/memory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:g})}),_.emit("toast:show",{message:"\u0110\xE3 l\u01B0u v\xE0o ZEROXAI Memory",type:"success"}),await this._loadCurrent()}catch(k){_.emit("toast:show",{message:k.message,type:"error"})}}),this._el.querySelectorAll("[data-del-mem]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/memory/${encodeURIComponent(n.dataset.delMem)}`,{method:"DELETE"}),await this._loadCurrent()})}),(a=this._el.querySelector("#zsLessonForm"))==null||a.addEventListener("submit",async n=>{var $,k,w,S;n.preventDefault();let g=(k=($=this._el.querySelector("#zsLessonText"))==null?void 0:$.value)==null?void 0:k.trim(),p=((S=(w=this._el.querySelector("#zsLessonTool"))==null?void 0:w.value)==null?void 0:S.trim())||"";if(g)try{await z("/api/brain/lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:g,tool:p})}),_.emit("toast:show",{message:"\u0110\xE3 d\u1EA1y AI b\xE0i h\u1ECDc m\u1EDBi",type:"success"}),await this._loadCurrent()}catch(y){_.emit("toast:show",{message:y.message,type:"error"})}}),this._el.querySelectorAll("[data-edit-lesson]").forEach(n=>{let g=n.textContent.trim();n.addEventListener("blur",async()=>{let p=n.textContent.trim();!p||p===g||await z(`/api/brain/lessons/${encodeURIComponent(n.dataset.editLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:p})}).then(()=>_.emit("toast:show",{message:"\u0110\xE3 s\u1EEDa b\xE0i h\u1ECDc",type:"success"})).catch($=>_.emit("toast:show",{message:$.message,type:"error"}))})}),this._el.querySelectorAll("[data-toggle-lesson]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/brain/lessons/${encodeURIComponent(n.dataset.toggleLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({active:n.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-lesson]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/brain/lessons/${encodeURIComponent(n.dataset.delLesson)}`,{method:"DELETE"}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-rate-exp]").forEach(n=>{n.addEventListener("click",async()=>{let g=Number(n.dataset.rating),p=g<0&&window.prompt("Ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? (AI s\u1EBD r\xFAt b\xE0i h\u1ECDc t\u1EEB g\xF3p \xFD n\xE0y)")||"";try{await z("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:n.dataset.rateExp,rating:g,note:p})}),_.emit("toast:show",{message:g>0?"C\u1EA3m \u01A1n! \u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt b\xE0i h\u1ECDc",type:"success"}),await this._loadCurrent()}catch($){_.emit("toast:show",{message:$.message,type:"error"})}})}),(d=this._el.querySelector("#zsSkillForm"))==null||d.addEventListener("submit",async n=>{var w,S,y,A,E,b,L,N;n.preventDefault();let g=(S=(w=this._el.querySelector("#zsSkName"))==null?void 0:w.value)==null?void 0:S.trim(),p=((A=(y=this._el.querySelector("#zsSkTriggers"))==null?void 0:y.value)==null?void 0:A.trim())||"",$=((b=(E=this._el.querySelector("#zsSkDesc"))==null?void 0:E.value)==null?void 0:b.trim())||"",k=(N=(L=this._el.querySelector("#zsSkBody"))==null?void 0:L.value)==null?void 0:N.trim();if(!(!g||!k))try{await z("/api/workspace/skills",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:g,triggers:p,description:$,instructions:k})}),_.emit("toast:show",{message:`\u0110\xE3 l\u01B0u Skill "${g}"`,type:"success"}),await this._loadCurrent()}catch(j){_.emit("toast:show",{message:j.message,type:"error"})}}),this._el.querySelectorAll("[data-toggle-sk]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/skills/${encodeURIComponent(n.dataset.toggleSk)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:n.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-sk]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/skills/${encodeURIComponent(n.dataset.delSk)}`,{method:"DELETE"}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-recipe]").forEach(n=>{n.addEventListener("click",async()=>{await m.deleteRecipe(n.dataset.delRecipe),await this._loadCurrent()})}),(r=this._el.querySelector("#zsWatchForm"))==null||r.addEventListener("submit",async n=>{var p,$;n.preventDefault();let g=($=(p=this._el.querySelector("#zsWatchReq"))==null?void 0:p.value)==null?void 0:$.trim();if(g)try{let k=await z("/api/workspace/watchers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({request:g})});_.emit("toast:show",{message:`\u0110\xE3 giao theo d\xF5i: ${k.description}`,type:"success"}),await this._loadCurrent()}catch(k){_.emit("toast:show",{message:k.message,type:"error"})}}),this._el.querySelectorAll("[data-check-watch]").forEach(n=>{n.addEventListener("click",async()=>{n.disabled=!0,n.textContent="\u0110ang ki\u1EC3m tra\u2026";try{let g=await fetch(`/api/workspace/watchers/${encodeURIComponent(n.dataset.checkWatch)}/check`,{method:"POST"}),p=await g.json().catch(()=>({}));p.ok?(_.emit("toast:show",{message:p.alerted?`C\xF3 thay \u0111\u1ED5i: ${p.summary} \u2014 \u0111\xE3 ghi v\xE0o Chat`:p.summary,type:"success"}),p.alerted&&m.loadAll().catch(()=>{})):_.emit("toast:show",{message:p.error||`L\u1ED7i ${g.status}`,type:"error"})}finally{await this._loadCurrent()}})}),this._el.querySelectorAll("[data-toggle-watch]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/watchers/${encodeURIComponent(n.dataset.toggleWatch)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:n.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-watch]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/watchers/${encodeURIComponent(n.dataset.delWatch)}`,{method:"DELETE"}),await this._loadCurrent()})}),(l=this._el.querySelector("#zsAutoType"))==null||l.addEventListener("change",n=>{let g=n.target.value;this._el.querySelector("#zsAutoWeek").style.display=g==="weekly"?"flex":"none",this._el.querySelector("#zsAutoMonth").style.display=g==="monthly"?"flex":"none";let p=this._el.querySelector("#zsAutoTime");p.placeholder=g==="interval"?"s\u1ED1 ph\xFAt":"08:00",g==="interval"&&p.value.includes(":")&&(p.value="60"),g!=="interval"&&!p.value.includes(":")&&(p.value="08:00")}),(h=this._el.querySelector("#zsAutoForm"))==null||h.addEventListener("submit",async n=>{var A,E,b,L,N,j,Z,H,W;n.preventDefault();let g=(E=(A=this._el.querySelector("#zsAutoName"))==null?void 0:A.value)==null?void 0:E.trim(),p=((b=this._el.querySelector("#zsAutoType"))==null?void 0:b.value)||"daily",$=((N=(L=this._el.querySelector("#zsAutoTime"))==null?void 0:L.value)==null?void 0:N.trim())||"08:00",k=((j=this._el.querySelector("#zsAutoProj"))==null?void 0:j.value)||null,w=(H=(Z=this._el.querySelector("#zsAutoPrompt"))==null?void 0:Z.value)==null?void 0:H.trim(),S=[...this._el.querySelectorAll("#zsAutoWeek input:checked")].map(X=>Number(X.value)),y=parseInt((W=this._el.querySelector("#zsAutoDom"))==null?void 0:W.value,10)||1;if(!(!g||!w))try{await z("/api/workspace/automations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:g,prompt:w,schedule_type:p,time_hhmm:p==="interval"?"08:00":$,interval_minutes:p==="interval"&&parseInt($,10)||60,weekdays:S,day_of_month:y,project_id:k})}),_.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o l\u1ECBch "${g}"`,type:"success"}),await this._loadCurrent()}catch(X){_.emit("toast:show",{message:X.message,type:"error"})}}),this._el.querySelectorAll("[data-run-auto]").forEach(n=>{n.addEventListener("click",async()=>{n.disabled=!0,n.textContent="\u0110ang ch\u1EA1y\u2026";try{await z(`/api/workspace/automations/${encodeURIComponent(n.dataset.runAuto)}/run`,{method:"POST"}),_.emit("toast:show",{message:"\u0110\xE3 ch\u1EA1y xong l\u1ECBch t\u1EF1 \u0111\u1ED9ng \u2014 k\u1EBFt qu\u1EA3 \u0111\xE3 l\u01B0u v\xE0o Chat!",type:"success"}),m.loadAll().catch(()=>{}),await this._loadCurrent()}catch(g){_.emit("toast:show",{message:g.message,type:"error"}),n.disabled=!1,n.textContent="Ch\u1EA1y ngay"}})}),this._el.querySelectorAll("[data-toggle-auto]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/automations/${encodeURIComponent(n.dataset.toggleAuto)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:n.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-auto]").forEach(n=>{n.addEventListener("click",async()=>{await z(`/api/workspace/automations/${encodeURIComponent(n.dataset.delAuto)}`,{method:"DELETE"}),await this._loadCurrent()})}))}},xt=new Q;var c=i=>String(i!=null?i:"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]);function K(i){let s=String(i!=null?i:"").replace(/\r\n/g,`
`).trim();if(!s)return"";let e=[],a=s.replace(/```(\w*)\n([\s\S]*?)```/g,(p,$,k)=>{let w=e.length;return e.push(`<pre><code>${c(k.trimEnd())}</code></pre>`),`@@CODEBLOCK_${w}@@`}),d=p=>c(p).replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*(?!\*)/g,"$1<em>$2</em>"),r=a.split(`
`),l=[],h=!1,n=!1,g=()=>{h&&(l.push("</ul>"),h=!1),n&&(l.push("</ol>"),n=!1)};for(let p of r){let $=p.trim();if(!$){g();continue}let k=$.match(/^@@CODEBLOCK_(\d+)@@$/);if(k){g(),l.push(e[Number(k[1])]);continue}let w=$.match(/^(\d+)\.\s+(.+)$/);if(w){h&&(l.push("</ul>"),h=!1),n||(l.push(`<ol start="${w[1]}">`),n=!0),l.push(`<li>${d(w[2])}</li>`);continue}let S=$.match(/^[-*•]\s+(.+)$/);if(S){n&&(l.push("</ol>"),n=!1),h||(l.push("<ul>"),h=!0),l.push(`<li>${d(S[1])}</li>`);continue}g();let y=$.match(/^#{1,4}\s+(.+)$/);y?l.push(`<p><strong>${d(y[1])}</strong></p>`):l.push(`<p>${d($)}</p>`)}return g(),l.join("")}var Nt={id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5",status:"active",_activeId:null,_search:"",_sending:!1,_sendingTarget:null,_pendingUserMsg:null,_liveSteps:[],_streamText:"",_abortCtrl:null,_swarmOpen:!1,_swarmMode:!1,_swarm:null,_attachments:[],_collapsedProjects:new Set,_expandedFileFolders:new Set,_movingConvId:null,_liveJobStates:{},_liveJobTimers:{},_bgPoll:null,_expert:"",_recipe:"",_unsub:null,async render(i){var a;this.unmount(i),document.body.classList.add("route-chat"),m.loaded||await m.loadAll();let s=sessionStorage.getItem("sonxit_open_conv");s&&(sessionStorage.removeItem("sonxit_open_conv"),this._activeId=s);let e=m.pendingPrompt;if(e){m.pendingPrompt=null;let d=await m.createConversation({title:(e.content||"H\u1ED9i tho\u1EA1i m\u1EDBi").slice(0,60),project_id:e.project_id||P.getState().activeProjectId});this._activeId=d.id,this._draw(i),await this._dispatchMessage(i,e.content,e.attachments||[]);return}(!this._activeId||!m.conversations.some(d=>d.id===this._activeId))&&(this._activeId=((a=m.conversations[0])==null?void 0:a.id)||null),this._unsub=_.on("workspace:updated",()=>this._draw(i)),this._draw(i)},_detectSendingTarget(i,s){let e=String(i||"").toLowerCase(),a=(s||[]).some(l=>l.kind==="image"),d=(s||[]).some(l=>l.kind==="video"),r=(s||[]).some(l=>l.kind==="audio");return d||/khung hình|fps|hz|video/.test(e)?{id:"video",name:"Video Workspace",route:"/video"}:a||/upscale|phóng to|làm nét|tách nền|xóa nền|khử mờ|khử nhiễu|khuôn mặt/.test(e)?{id:"image",name:"Image Workspace",route:"/Image"}:r||/bóc băng|transcribe|phụ đề/.test(e)?{id:"whisper",name:"Whisper Speech AI",route:"/Whisper"}:/đúng luật|trái luật|pháp luật|bộ luật|nghị định|thông tư|lương ot|tăng ca|làm thêm giờ|hợp đồng lao động|thử việc|bảo hiểm xã hội|nghỉ việc|sa thải|phạt nguội|mức phạt/.test(e)?{id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal"}:null},_thinkingStepsFor(i){return i?["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh",`G\u1ECDi module ${i.name}`,"Ch\u1EDD x\u1EED l\xFD & t\u1ED5ng h\u1EE3p k\u1EBFt qu\u1EA3","R\xE0 so\xE1t & \u0111\u1ECBnh d\u1EA1ng c\xE2u tr\u1EA3 l\u1EDDi"]:["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n","G\u1ECDi m\xF4 h\xECnh ZEROXAI (Ollama local)","T\u1ED5ng h\u1EE3p & r\xE0 so\xE1t n\u1ED9i dung","\u0110\u1ECBnh d\u1EA1ng & g\u1EEDi k\u1EBFt qu\u1EA3"]},_ensureLiveJobPoll(i,s){if(!(s!=null&&s.id)||!(s!=null&&s.poll_url))return;let e=this._liveJobStates[s.id];if(e&&["completed","failed","cancelled"].includes(e.status)||this._liveJobTimers[s.id])return;let a=async()=>{var d;try{let r=await fetch(s.poll_url);if(!r.ok)return;let l=await r.json(),h=l.job||l;this._liveJobStates[s.id]=h,["completed","failed","cancelled"].includes(h.status)&&(clearInterval(this._liveJobTimers[s.id]),delete this._liveJobTimers[s.id]),((d=R.currentModule)==null?void 0:d.id)==="chat"&&this._draw(i)}catch{}};a(),this._liveJobTimers[s.id]=setInterval(a,1500)},async _dispatchMessage(i,s,e=[]){var l,h,n,g;if(!s&&!e.length||this._sending)return;if(!this._activeId){let p=await m.createConversation({project_id:null});this._activeId=p.id}this._sending=!0,this._pendingUserMsg={id:"pending_u",role:"user",content:s,attachments:e},this._sendingTarget=this._detectSendingTarget(s,e),this._liveSteps=[{label:"Ph\xE2n t\xEDch y\xEAu c\u1EA7u & ng\u1EEF c\u1EA3nh",status:"active"}],this._streamText="",this._abortCtrl=new AbortController;let a=new Set;(l=this._sendingTarget)!=null&&l.id&&P.beginModuleWork&&(P.beginModuleWork(this._sendingTarget.id),a.add(this._sendingTarget.id)),this._draw(i);let d=i.querySelector("#chatStream");d&&(d.scrollTop=d.scrollHeight);let r=!1;try{let p=((h=i.querySelector("#chatModelSel"))==null?void 0:h.value)||null,$=this._recipe||null;this._recipe="";let k=await m.sendMessageStream(this._activeId,{content:s,attachments:e,model:p,expert:this._expert||null,recipe:$},(S,y)=>{var A,E;if(S==="token"){this._streamText+=y.t||"",!r&&((A=R.currentModule)==null?void 0:A.id)==="chat"&&(r=!0,requestAnimationFrame(()=>{r=!1;let b=i.querySelector("#chatStreamLive");if(b){b.style.display="block",b.innerHTML=K(this._streamText)+'<span class="sx-stream-caret">\u258D</span>';let L=i.querySelector("#chatStream");L&&L.scrollHeight-L.scrollTop-L.clientHeight<140&&(L.scrollTop=L.scrollHeight)}}));return}if(S==="replace"){this._streamText=y.text||this._streamText;let b=i.querySelector("#chatStreamLive");b&&(b.innerHTML=K(this._streamText));return}if(S==="step")this._liveSteps.forEach(b=>{b.status==="active"&&(b.status="done")}),this._liveSteps.push({label:y.label||"\u0110ang x\u1EED l\xFD",status:"active"});else if(S==="step_done")this._liveSteps.forEach(b=>{b.status==="active"&&(b.status="done")}),this._liveSteps.push({label:y.label,status:"done"});else if(S==="window_open")O.openWindow(y);else if(S==="cursor_action")O.queueCursorAction(y);else if(S==="window_artifact")O.addArtifact(y.id,y.artifact);else if(S==="window_progress")O.updateProgress(y.id,y);else if(S==="window_done")O.finishWindow(y);else if(S==="tool_start")this._liveSteps.forEach(b=>{b.status==="active"&&(b.status="done")}),this._liveSteps.push({label:y.label||`\u0110ang g\u1ECDi ${y.tool}`,status:"active"}),y.module_id&&!a.has(y.module_id)&&P.beginModuleWork&&(P.beginModuleWork(y.module_id),a.add(y.module_id));else if(S==="tool_end"){let b=this._liveSteps[this._liveSteps.length-1];b&&(b.status=y.ok?"done":"error",y.summary&&(b.label=y.summary)),y.module_id&&a.has(y.module_id)&&P.endModuleWork&&(P.endModuleWork(y.module_id),a.delete(y.module_id))}if(((E=R.currentModule)==null?void 0:E.id)==="chat"){this._draw(i);let b=i.querySelector("#chatStream");b&&(b.scrollTop=b.scrollHeight)}},{signal:this._abortCtrl.signal}),w=k==null?void 0:k.assistant_message;m.runningIds=(m.runningIds||[]).filter(S=>S!==this._activeId),(n=w==null?void 0:w.artifacts)!=null&&n.length&&m.loadAll().catch(()=>{}),((g=w==null?void 0:w.action)==null?void 0:g.type)==="navigate"&&w.action.route&&(_.emit("toast:show",{message:`ZEROXAI \u0111ang m\u1EDF ${w.action.name}\u2026`,type:"info"}),setTimeout(()=>R.navigate(w.action.route),550))}catch(p){(p==null?void 0:p.name)==="AbortError"?(_.emit("toast:show",{message:"\u0110\xE3 d\u1EEBng ph\u1EA3n h\u1ED3i c\u1EE7a ZEROXAI",type:"info"}),m.loadAll().catch(()=>{})):_.emit("toast:show",{message:p.message||"Kh\xF4ng th\u1EC3 g\u1EEDi tin nh\u1EAFn",type:"error"})}finally{a.forEach($=>{var k,w;return(w=(k=P).endModuleWork)==null?void 0:w.call(k,$)}),this._sending=!1,this._abortCtrl=null,this._streamText="",this._pendingUserMsg=null,this._sendingTarget=null,this._liveSteps=[],this._attachments=[],this._draw(i);let p=i.querySelector("#chatStream");p&&(p.scrollTop=p.scrollHeight)}},_draw(i){var W,X,Y,tt,et,st,it,at,nt,ot,lt,rt,ct,dt,ht,pt,ut;let s=this._search.trim().toLowerCase(),e=m.conversations,a=t=>!s||(t.title||"").toLowerCase().includes(s),d=m.projects,r=m.files,l=e.filter(t=>!t.project_id&&a(t)),h=e.find(t=>t.id===this._activeId)||null,n=h!=null&&h.project_id?d.find(t=>t.id===h.project_id):null,g=n?r.filter(t=>t.project_id===n.id):[],p=m.ollamaModels||[],$=!this._sending&&!!h&&(m.runningIds||[]).includes(h.id),k=(t,o)=>`
      <div class="sx-conv-item ${t.id===this._activeId?"active":""}" data-conv-id="${c(t.id)}">
        ${t.pinned?`<span style="color:var(--accent-primary);display:inline-flex;">${v("pin",12,2)}</span>`:""}
        <span class="sx-conv-title" title="${c(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}">${c(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}</span>
        <span class="sx-conv-actions">
          ${o?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-eject-conv="${c(t.id)}" title="Khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n (AI s\u1EBD ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n)">${v("x",12,2.2)}</button>`:d.length?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-move-conv="${c(t.id)}" title="\u0110\u01B0a v\xE0o d\u1EF1 \xE1n (AI s\u1EBD hi\u1EC3u t\u1EC7p & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n)">${v("projects",12,2)}</button>`:""}
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-rename-conv="${c(t.id)}" title="\u0110\u1ED5i t\xEAn">${v("edit",12,2)}</button>
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-del-conv="${c(t.id)}" title="X\xF3a">${v("trash",12,2)}</button>
        </span>
      </div>
      ${this._movingConvId===t.id&&!o?`
        <div style="display:flex;gap:4px;padding:4px 6px 6px;">
          <select class="sx-composer-select" data-move-select="${c(t.id)}" style="flex:1;height:26px;font-size:11.5px;">
            <option value="">Ch\u1ECDn d\u1EF1 \xE1n\u2026</option>
            ${d.map(u=>`<option value="${c(u.id)}">${c(u.name)}</option>`).join("")}
          </select>
          <button type="button" class="mac-icon-btn" style="width:26px;height:26px;" data-move-cancel title="H\u1EE7y">${v("x",12,2)}</button>
        </div>`:""}`;if(i.innerHTML=`
      <h1 class="sr-only">AI Assistant</h1>
      <div class="sx-chat-shell">
        <aside class="sx-chat-list-col" id="chatListCol">
          <div class="sx-chat-list-head">
            <button type="button" class="btn btn-primary btn-sm" id="btnNewStandaloneConv" style="width:100%;justify-content:center;">
              ${v("plus",15,2)} Cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi
            </button>
            <input type="search" class="mac-sidebar-search" id="chatSearchInput" aria-label="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i" placeholder="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i\u2026" value="${c(this._search)}" style="padding-left:10px;" />
          </div>

          <div class="sx-chat-list-body">
            <!-- NG\u0102N 1: D\u1EF0 \xC1N -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>D\u1EF1 \xE1n (${d.length})</span>
                <button type="button" class="mac-icon-btn" id="btnQuickNewProject" style="width:24px;height:24px;" title="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi" aria-label="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi">${v("plus",13,2.2)}</button>
              </div>

              ${d.length?d.map(t=>{let o=e.filter(q=>q.project_id===t.id&&a(q)),u=r.filter(q=>q.project_id===t.id),C=this._collapsedProjects.has(t.id),M=this._expandedFileFolders.has(t.id);return`
                  <div class="sx-proj-node">
                    <div class="sx-proj-row" data-toggle-proj="${c(t.id)}">
                      <span style="display:inline-flex;color:var(--accent-primary);">${v("projects",14,2)}</span>
                      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c(t.name)}</span>
                      <span class="mac-nav-badge" style="font-size:10.5px;">${o.length}</span>
                      <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-new-proj-chat="${c(t.id)}" title="T\u1EA1o chat con trong d\u1EF1 \xE1n ${c(t.name)}">${v("plus",12,2.2)}</button>
                    </div>
                    ${C?"":`
                      <div class="sx-proj-children">
                        <div class="sx-proj-files-box">
                          <div class="sx-proj-files-head" data-toggle-pfiles="${c(t.id)}">
                            <span style="display:inline-flex;align-items:center;gap:5px;">
                              ${v("files",12,2)} T\u1EC7p d\u1EF1 \xE1n (${u.length})
                            </span>
                            <button type="button" class="mac-icon-btn" style="width:20px;height:20px;" data-upload-pfile="${c(t.id)}" title="T\u1EA3i t\u1EC7p v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n">${v("upload",11,2.2)}</button>
                          </div>
                          ${M?u.length?u.map(q=>`
                            <div class="sx-proj-file-row" data-inspect-pfile="${c(q.id)}">
                              <span style="display:inline-flex;">${v("file",11,2)}</span>
                              <span class="sx-proj-file-name" title="${c(q.name)}">${c(q.name)}</span>
                              <button type="button" class="mac-icon-btn" style="width:18px;height:18px;" data-del-pfile="${c(q.id)}" title="X\xF3a t\u1EC7p">${v("x",10,2.2)}</button>
                            </div>`).join(""):'<div style="font-size:11px;color:var(--text-muted);padding:2px 4px;">Ch\u01B0a c\xF3 t\u1EC7p. Nh\u1EA5n n\xFAt t\u1EA3i l\xEAn \u0111\u1EC3 AI \u0111\u1ECDc & l\xE0m vi\u1EC7c.</div>':""}
                        </div>
                        ${o.length?o.map(q=>k(q,!0)).join(""):'<div style="font-size:11.5px;color:var(--text-muted);padding:4px 8px;">Ch\u01B0a c\xF3 chat con</div>'}
                      </div>`}
                  </div>`}).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 d\u1EF1 \xE1n. Nh\u1EA5n <b>+</b> \u0111\u1EC3 t\u1EA1o d\u1EF1 \xE1n & th\u01B0 m\u1EE5c t\u1EC7p ri\xEAng.</div>'}
            </div>

            <div class="sx-chat-pane-divider"></div>

            <!-- NG\u0102N 2: C\xC1C CU\u1ED8C TR\xD2 CHUY\u1EC6N (CHAT L\u1EBA) -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>C\xE1c cu\u1ED9c tr\xF2 chuy\u1EC7n (${l.length})</span>
              </div>
              ${l.length?l.map(t=>k(t,!1)).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 cu\u1ED9c tr\xF2 chuy\u1EC7n l\u1EBB n\xE0o.</div>'}
            </div>
          </div>

          <input type="file" id="projFolderUploadInput" multiple hidden />
        </aside>

        <section class="sx-chat-main">
          <div class="sx-chat-topbar">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;">
              <button type="button" class="mac-icon-btn" id="chatListToggle" title="Danh s\xE1ch h\u1ED9i tho\u1EA1i">${v("list",16,1.9)}</button>
              <b style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c(h?h.title:"ZEROXAI \u2014 by buitienthanhdev")}</b>
              ${h?n?`<span class="sx-ctx-banner" title="ZEROXAI \u0111ang tham chi\u1EBFu m\xF4 t\u1EA3 & t\u1EC7p c\u1EE7a d\u1EF1 \xE1n n\xE0y">${v("projects",12,2)} ${c(n.name)} \xB7 ${g.length} t\u1EC7p</span>`:'<span class="sx-ctx-banner standalone">Chat l\u1EBB \xB7 Kh\xF4ng tham chi\u1EBFu d\u1EF1 \xE1n</span>':""}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              ${h?`
                <select class="sx-composer-select" id="chatProjBind" aria-label="Chuy\u1EC3n d\u1EF1 \xE1n cho cu\u1ED9c tr\xF2 chuy\u1EC7n">
                  <option value="">\u2014 Chat l\u1EBB (khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n) \u2014</option>
                  ${d.map(t=>`<option value="${c(t.id)}" ${t.id===h.project_id?"selected":""}>D\u1EF1 \xE1n: ${c(t.name)}</option>`).join("")}
                </select>`:""}
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleSwarmSplit" title="M\u1EDF/\u0110\xF3ng kh\xF4ng gian l\xE0m vi\u1EC7c \u0110\u1ED9i Agent (Canvas \xB7 Browser \xB7 Code) ngay b\xEAn ph\u1EA3i" style="padding:4px 9px;font-size:11.5px;${this._swarmOpen?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${v("grid",13,2)} \u0110\u1ED9i Agent
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnOpenBrainStudio" title="Qu\u1EA3n l\xFD B\u1ED9 nh\u1EDB d\xE0i h\u1EA1n (Memory), Skill Studio v\xE0 L\u1ECBch t\u1EF1 \u0111\u1ED9ng" style="padding:4px 9px;font-size:11.5px;">
                ${v("sparkle",13,2)} Brain Studio
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleLiveStage" title="B\u1EADt/T\u1EAFt c\u1EEDa s\u1ED5 tr\u1EF1c quan & con tr\u1ECF AI con" style="padding:4px 9px;font-size:11.5px;${O.enabled?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${v("eye",13,2)} Live View
              </button>
              <span class="sx-ctx-banner" title="ZEROXAI \u0111\xE3 kh\xF3a c\u1ED1 \u0111\u1ECBnh m\xF4 h\xECnh qwen4:35b-a3b" style="font-size:11.5px;padding:4px 9px;">
                ${v("lock",12,2)} qwen4:35b-a3b
              </span>
            </div>
          </div>

          <div class="sx-chat-stream" id="chatStream">
            <div class="sx-chat-stream-inner">
              ${(W=h==null?void 0:h.messages)!=null&&W.length||this._pendingUserMsg?[...(h==null?void 0:h.messages)||[],...this._pendingUserMsg?[this._pendingUserMsg]:[]].map(t=>{var mt,gt,vt,yt;let o=t.error?c(t.error):t.role==="assistant"?K(t.content):c((t.content||"").trim()),u=(mt=t.attachments)!=null&&mt.length?`<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">${t.attachments.map(f=>`<span class="sx-attach-chip">${v("file",12,2)} ${c(f.name)}</span>`).join("")}</div>`:"",C=(gt=t.execution_steps)!=null&&gt.length?`<div class="sx-exec-steps">${t.execution_steps.map(f=>`<div class="sx-exec-step">${v("check",13,2.4)}<span>${c(f)}</span></div>`).join("")}</div>`:"",M=(vt=t.artifacts)!=null&&vt.length?`<div class="sx-artifacts">${t.artifacts.map(f=>`
                      <div class="sx-artifact-card">
                        ${f.kind==="image"?`<a href="${c(f.url)}" target="_blank" rel="noopener"><img class="sx-artifact-img" src="${c(f.url)}" alt="${c(f.name)}" loading="lazy" /></a>`:""}
                        ${f.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(f.name||"")?`<audio controls src="${c(f.url)}" style="width:100%;height:34px;margin-bottom:6px;"></audio>`:""}
                        <div class="sx-artifact-meta">
                          <div style="min-width:0;">
                            <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c(f.name)}</b>
                            <small>${f.width&&f.height?`${f.width} \xD7 ${f.height} px \xB7 `:""}${c(f.source||"ZEROXAI")}</small>
                          </div>
                          <div style="display:flex;gap:6px;flex-shrink:0;">
                            <a class="btn btn-primary btn-sm" href="${c(f.url)}?download=1" download="${c(f.name)}">${v("download",13,2)} T\u1EA3i v\u1EC1</a>
                            <a class="btn btn-secondary btn-sm" href="${c(f.url)}" target="_blank" rel="noopener">${v("eye",13,2)} Xem</a>
                          </div>
                        </div>
                      </div>`).join("")}</div>`:"",q=(()=>{let f=t.live_job;if(!f)return"";let I=this._liveJobStates[f.id]||{status:"queued",progress:0,message:"\u0110ang kh\u1EDFi t\u1EA1o t\xE1c v\u1EE5\u2026"};if(I.status==="completed")return`
                      <div class="sx-artifacts">
                        <div class="sx-artifact-card">
                          ${f.type==="video"?`<video class="sx-artifact-img" src="${c(f.result_url)}" controls playsinline></video>`:""}
                          <div class="sx-artifact-meta">
                            <div style="min-width:0;">
                              <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c(f.filename||"result.mp4")}</b>
                              <small>Ho\xE0n t\u1EA5t 100% \xB7 ${c(f.module_name)} (ZEROXAI)</small>
                            </div>
                            <div style="display:flex;gap:6px;flex-shrink:0;">
                              <a class="btn btn-primary btn-sm" href="${c(f.result_url)}?download=1" download="${c(f.filename||"result.mp4")}">${v("download",13,2)} T\u1EA3i v\u1EC1</a>
                              <a class="btn btn-secondary btn-sm" href="${c(f.result_url)}" target="_blank" rel="noopener">${v("eye",13,2)} Xem</a>
                            </div>
                          </div>
                        </div>
                      </div>`;if(I.status==="failed"||I.status==="cancelled")return`<div class="sx-job-card" style="border-color:rgba(217,72,72,0.4);"><div style="color:var(--status-error);font-weight:600;font-size:13px;">T\xE1c v\u1EE5 ${c(f.module_name)} th\u1EA5t b\u1EA1i: ${c(I.error_message||I.message||I.status)}</div></div>`;let J=typeof I.progress=="number"?I.progress<=1?Math.round(I.progress*100):Math.round(I.progress):0,U=Math.max(0,Math.min(100,J)),$t=I.eta_s?` \xB7 c\xF2n ~${Math.round(I.eta_s)}s`:"";return`
                    <div class="sx-job-card">
                      <div class="sx-job-card-head">
                        <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                          ${c(f.module_name)} <span class="mac-working-dots"><i></i><i></i><i></i></span>
                        </span>
                        <span class="sx-job-pct">${U}%</span>
                      </div>
                      <div class="sx-job-bar"><div class="sx-job-bar-fill ${U===0?"indeterminate":""}" style="${U>0?`width:${U}%`:""}"></div></div>
                      <div class="sx-job-foot">
                        <span>${c(I.message||I.stage||"\u0110ang x\u1EED l\xFD\u2026")}${$t}</span>
                        <button type="button" class="btn btn-secondary btn-sm" data-open-tool="${c(f.route)}" style="padding:3px 9px;font-size:11.5px;">${v("arrow",12,2)} M\u1EDF ${c(f.module_name)}</button>
                      </div>
                    </div>`})(),B=t.role==="assistant"&&t.experience_id?`<div class="sx-rate" style="display:flex;gap:4px;margin-top:4px;opacity:.75;">${[[1,"\u{1F44D}","Tr\u1EA3 l\u1EDDi t\u1ED1t"],[-1,"\u{1F44E}","Ch\u01B0a t\u1ED1t \u2014 AI s\u1EBD r\xFAt kinh nghi\u1EC7m"]].map(([f,I,J])=>`<button type="button" class="mac-btn mac-btn-ghost" data-rate-msg="${c(t.experience_id)}" data-rating="${f}" title="${J}" style="font-size:12.5px;padding:2px 7px;${t.rating===f?"background:var(--bg-surface-secondary);opacity:1;":""}">${I}</button>`).join("")}</div>`:"",D=t.role==="assistant"&&(t.plan_steps||[]).length>=2&&!(t.recipe&&!t.recipe.startsWith("u-"))?`<div style="margin-top:4px;"><button type="button" class="btn btn-secondary btn-sm" data-save-recipe="${c(t.id)}" title="L\u01B0u chu\u1ED7i ${t.plan_steps.length} b\u01B0\u1EDBc n\xE0y \u0111\u1EC3 l\u1EA7n sau ch\u1EA1y l\u1EA1i b\u1EB1ng m\u1ED9t l\u1EA7n ch\u1ECDn" style="font-size:11.5px;padding:3px 9px;">\u{1F9E9} L\u01B0u th\xE0nh quy tr\xECnh</button></div>`:"",F=t.role==="assistant"&&t.approval,_t=F?F.status==="pending"?`<div style="margin-top:6px;display:flex;gap:6px;"><button type="button" class="btn btn-primary btn-sm" data-approve="${c(F.id)}" data-ok="1">\u2705 Duy\u1EC7t</button><button type="button" class="btn btn-secondary btn-sm" data-approve="${c(F.id)}" data-ok="0">\u2716 T\u1EEB ch\u1ED1i</button></div>`:`<div style="margin-top:4px;font-size:11.5px;opacity:.7;">${F.status==="approved"?"\u2705 \u0110\xE3 duy\u1EC7t":F.status==="rejected"?"\u2716 \u0110\xE3 t\u1EEB ch\u1ED1i":"\u231B H\u1EBFt h\u1EA1n duy\u1EC7t"}</div>`:"";return`<div class="sx-msg sx-msg-${t.role}">${C}<div class="sx-bubble ${t.error?"sx-msg-error":""}">${o}${u}${_t}</div>${q}${M}${(yt=t.suggested_tools)!=null&&yt.length?`<div class="sx-tool-recs">${t.suggested_tools.map(f=>`<button type="button" class="sx-tool-pill" data-open-tool="${c(f.route)}">${v("arrow",13,2)} M\u1EDF ${c(f.name)}</button>`).join("")}</div>`:""}${B}${D}</div>`}).join(""):`
                <div style="text-align:center;padding:56px 16px;color:var(--text-secondary);">
                  <div style="margin-bottom:10px;color:var(--accent-primary);">${v("spark",28,1.8)}</div>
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
                      ${this._sendingTarget?`<button type="button" class="btn btn-secondary btn-sm" data-open-tool="${c(this._sendingTarget.route)}" style="padding:3px 9px;font-size:11.5px;">${v("arrow",12,2)} M\u1EDF ${c(this._sendingTarget.name)}</button>`:""}
                    </div>
                    <div class="sx-thinking-steps">
                      ${(this._liveSteps.length?this._liveSteps:[{label:"\u0110ang ph\xE2n t\xEDch y\xEAu c\u1EA7u\u2026",status:"active"}]).map(t=>`
                        <div class="sx-tstep ${t.status==="done"?"done":t.status==="active"?"active":""}">
                          <span class="sx-tstep-dot"></span>
                          <span>${c(t.label)}${t.status==="active"?"\u2026":""}</span>
                        </div>`).join("")}
                    </div>
                    <div class="sx-stream-live" id="chatStreamLive" style="display:${this._streamText?"block":"none"};margin-top:10px;">${this._streamText?K(this._streamText)+'<span class="sx-stream-caret">\u258D</span>':""}</div>
                  </div>
                </div>`:""}
              ${$?`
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
              <textarea id="chatInput" aria-label="Nh\u1EAFn cho ZEROXAI" placeholder="${n?`Nh\u1EAFn cho ZEROXAI trong d\u1EF1 \xE1n ${c(n.name)}\u2026`:"Nh\u1EAFn cho ZEROXAI\u2026"}" rows="2" ${this._sending||$?"disabled":""}></textarea>
              <div class="sx-composer-attachments" id="chatAttachList"></div>
              <div class="sx-composer-bar">
                <div class="sx-composer-tools">
                  <input type="file" id="chatFileInput" multiple hidden />
                  <button type="button" class="mac-icon-btn" id="chatAttachBtn" title="\u0110\xEDnh k\xE8m t\u1EC7p">${v("paperclip",16,1.9)}</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="chatSwarmModeBtn" title="B\u1EADt \u0111\u1EC3 giao m\u1EE5c ti\xEAu cho c\u1EA3 \u0111\u1ED9i Multi-Agent (Canvas \xB7 Browser \xB7 Code)" style="padding:4px 9px;font-size:11.5px;${this._swarmMode?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                    \u26A1 Ch\u1EBF \u0111\u1ED9 \u0110\u1ED9i Agent
                  </button>
                  <select id="chatExpertSel" class="sx-composer-select" title="Chuy\xEAn gia \u0111\u1EA3m nh\u1EADn c\xE2u tr\u1EA3 l\u1EDDi (T\u1EF1 \u0111\u1ED9ng = ZEROXAI t\u1EF1 ch\u1ECDn theo c\xE2u h\u1ECFi)">
                    <option value="">\u{1F9ED} Chuy\xEAn gia: T\u1EF1 \u0111\u1ED9ng</option>
                    ${(m.experts||[]).map(t=>`<option value="${c(t.slug)}" ${t.slug===this._expert?"selected":""}>${c(t.emoji)} ${c(t.name_vi)}</option>`).join("")}
                  </select>
                  <select id="chatRecipeSel" class="sx-composer-select" title="Ch\u1EA1y m\u1ED9t quy tr\xECnh nhi\u1EC1u b\u01B0\u1EDBc (n\u1ED1i c\xE1c Studio) cho l\u1EA7n g\u1EEDi n\xE0y">
                    <option value="">\u{1F9E9} Quy tr\xECnh: Kh\xF4ng</option>
                    ${(()=>{let t=m.recipes||{builtin:[],saved:[]},o=u=>`<option value="${c(u.slug)}" ${u.slug===this._recipe?"selected":""}>${c(u.emoji)} ${c(u.name)}</option>`;return`<optgroup label="C\xF3 s\u1EB5n">${t.builtin.map(o).join("")}</optgroup>${t.saved.length?`<optgroup label="C\u1EE7a t\xF4i">${t.saved.map(o).join("")}</optgroup>`:""}`})()}
                  </select>
                </div>
                ${this._sending?'<button type="button" class="sx-stop-btn" id="chatStopBtn" title="D\u1EEBng t\u1EA1o ph\u1EA3n h\u1ED3i">\u25A0 D\u1EEBng</button>':`<button type="submit" class="sx-send-btn" title="G\u1EEDi">${v("arrowUp",16,2.2)}</button>`}
              </div>
            </form>
          </div>
        </section>

        ${this._swarmOpen?'<aside class="sw-split-col" id="chatSwarmMount" aria-label="Kh\xF4ng gian l\xE0m vi\u1EC7c Multi-Agent"></aside>':'<aside class="ag-stage-col" id="agStageMount" aria-label="C\u1EEDa s\u1ED5 AI con tr\u1EF1c ti\u1EBFp"></aside>'}
      </div>
    `,this._swarmOpen){this._swarm||(this._swarm=new G({compact:!0}));let t=i.querySelector("#chatSwarmMount");t&&(this._swarm.hostEl=t,!this._swarm.run&&!this._swarm.runs.length?this._swarm.loadRuns():this._swarm.render())}else O.attach(i.querySelector("#agStageMount"));(X=i.querySelector("#btnToggleSwarmSplit"))==null||X.addEventListener("click",()=>{this._swarmOpen=!this._swarmOpen,this._draw(i)}),(Y=i.querySelector("#chatSwarmModeBtn"))==null||Y.addEventListener("click",()=>{this._swarmMode=!this._swarmMode,this._swarmMode&&(this._swarmOpen=!0),this._draw(i)}),(tt=i.querySelector("#btnOpenBrainStudio"))==null||tt.addEventListener("click",()=>{xt.open("memory")}),(et=i.querySelector("#btnToggleLiveStage"))==null||et.addEventListener("click",()=>{O.setEnabled(!O.enabled),this._draw(i)}),(st=i.querySelector("#btnNewStandaloneConv"))==null||st.addEventListener("click",async()=>{let t=await m.createConversation({project_id:null});this._activeId=t.id,this._draw(i)}),(it=i.querySelector("#btnQuickNewProject"))==null||it.addEventListener("click",async()=>{let t=window.prompt("Nh\u1EADp t\xEAn d\u1EF1 \xE1n m\u1EDBi:");if(!t||!t.trim())return;let o=await m.createProject({name:t.trim()});this._expandedFileFolders.add(o.id),P.setActiveProject(o.id),_.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o d\u1EF1 \xE1n "${o.name}"`,type:"success"}),this._draw(i)}),i.querySelectorAll("[data-toggle-proj]").forEach(t=>{t.addEventListener("click",o=>{if(o.target.closest("button"))return;let u=t.dataset.toggleProj;this._collapsedProjects.has(u)?this._collapsedProjects.delete(u):this._collapsedProjects.add(u),this._draw(i)})}),i.querySelectorAll("[data-new-proj-chat]").forEach(t=>{t.addEventListener("click",async o=>{o.stopPropagation();let u=t.dataset.newProjChat,C=d.find(q=>q.id===u),M=await m.createConversation({title:`Chat \xB7 ${(C==null?void 0:C.name)||"D\u1EF1 \xE1n"}`,project_id:u});this._collapsedProjects.delete(u),this._activeId=M.id,this._draw(i)})}),i.querySelectorAll("[data-toggle-pfiles]").forEach(t=>{t.addEventListener("click",o=>{if(o.target.closest("button"))return;let u=t.dataset.togglePfiles;this._expandedFileFolders.has(u)?this._expandedFileFolders.delete(u):this._expandedFileFolders.add(u),this._draw(i)})});let w=i.querySelector("#projFolderUploadInput"),S=null;i.querySelectorAll("[data-upload-pfile]").forEach(t=>{t.addEventListener("click",o=>{o.stopPropagation(),S=t.dataset.uploadPfile,w==null||w.click()})}),w==null||w.addEventListener("change",async()=>{if(S){for(let t of Array.from(w.files||[]))try{await m.uploadFile(t,{project_id:S,source:"Project Folder"}),this._expandedFileFolders.add(S),_.emit("toast:show",{message:`\u0110\xE3 th\xEAm t\u1EC7p "${t.name}" v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n`,type:"success"})}catch(o){_.emit("toast:show",{message:o.message,type:"error"})}w.value=""}}),i.querySelectorAll("[data-inspect-pfile]").forEach(t=>{t.addEventListener("click",o=>{if(o.target.closest("button"))return;let u=r.find(C=>C.id===t.dataset.inspectPfile);u&&(P.setInspectorContext({type:"file",file:u}),P.toggleInspector(!0))})}),i.querySelectorAll("[data-del-pfile]").forEach(t=>{t.addEventListener("click",async o=>{o.stopPropagation(),await m.deleteFile(t.dataset.delPfile),_.emit("toast:show",{message:"\u0110\xE3 x\xF3a t\u1EC7p kh\u1ECFi d\u1EF1 \xE1n",type:"info"})})});let y=i.querySelector("#chatSearchInput");y==null||y.addEventListener("input",()=>{this._search=y.value;let t=y.selectionStart;this._draw(i);let o=i.querySelector("#chatSearchInput");o&&(o.focus(),o.setSelectionRange(t,t))}),i.querySelectorAll(".sx-conv-item").forEach(t=>{t.addEventListener("click",o=>{o.target.closest("button")||(this._activeId=t.dataset.convId,this._movingConvId=null,this._draw(i))})}),i.querySelectorAll("[data-eject-conv]").forEach(t=>{t.addEventListener("click",async o=>{o.stopPropagation(),await m.updateConversation(t.dataset.ejectConv,{project_id:null}),_.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB chat kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})})}),i.querySelectorAll("[data-move-conv]").forEach(t=>{t.addEventListener("click",o=>{o.stopPropagation(),this._movingConvId=this._movingConvId===t.dataset.moveConv?null:t.dataset.moveConv,this._draw(i)})}),i.querySelectorAll("[data-move-select]").forEach(t=>{t.addEventListener("change",async()=>{let o=t.value;if(!o)return;let u=d.find(C=>C.id===o);await m.updateConversation(t.dataset.moveSelect,{project_id:o}),this._movingConvId=null,this._collapsedProjects.delete(o),_.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a chat v\xE0o d\u1EF1 \xE1n "${(u==null?void 0:u.name)||""}" \u2014 ZEROXAI \u0111\xE3 nh\u1EADn ng\u1EEF c\u1EA3nh & t\u1EC7p d\u1EF1 \xE1n`,type:"success"})})}),(at=i.querySelector("[data-move-cancel]"))==null||at.addEventListener("click",()=>{this._movingConvId=null,this._draw(i)}),i.querySelectorAll("[data-rename-conv]").forEach(t=>{t.addEventListener("click",async()=>{let o=e.find(C=>C.id===t.dataset.renameConv);if(!o)return;let u=window.prompt("\u0110\u1ED5i t\xEAn cu\u1ED9c tr\xF2 chuy\u1EC7n:",o.title);u&&u.trim()&&await m.updateConversation(o.id,{title:u.trim()})})}),i.querySelectorAll("[data-del-conv]").forEach(t=>{t.addEventListener("click",async()=>{var o;await m.deleteConversation(t.dataset.delConv),this._activeId===t.dataset.delConv&&(this._activeId=((o=m.conversations[0])==null?void 0:o.id)||null),this._draw(i)})}),(nt=i.querySelector("#chatListToggle"))==null||nt.addEventListener("click",()=>{var t;(t=i.querySelector("#chatListCol"))==null||t.classList.toggle("open-mobile")}),(ot=i.querySelector("#chatProjBind"))==null||ot.addEventListener("change",async t=>{if(!h)return;let o=t.target.value||null;if(await m.updateConversation(h.id,{project_id:o}),o){let u=d.find(C=>C.id===o);_.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a v\xE0o d\u1EF1 \xE1n "${(u==null?void 0:u.name)||""}" \u2014 ZEROXAI s\u1EBD tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n`,type:"success"})}else _.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})}),i.querySelectorAll("[data-open-tool]").forEach(t=>{t.addEventListener("click",()=>R.navigate(t.dataset.openTool))}),i.querySelectorAll("[data-rate-msg]").forEach(t=>{t.addEventListener("click",async()=>{let o=Number(t.dataset.rating),u=o<0&&window.prompt("C\xE2u tr\u1EA3 l\u1EDDi ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? AI s\u1EBD ghi nh\u1EDB \u0111\u1EC3 l\u1EA7n sau l\xE0m \u0111\xFAng h\u01A1n.")||"";try{let C=await fetch("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:t.dataset.rateMsg,rating:o,note:u})});if(!C.ok)throw new Error((await C.json().catch(()=>({}))).error||`HTTP ${C.status}`);t.parentElement.querySelectorAll("button").forEach(M=>{M.style.background=""}),t.style.background="var(--bg-surface-secondary)",_.emit("toast:show",{message:o>0?"\u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt kinh nghi\u1EC7m",type:"success"})}catch(C){_.emit("toast:show",{message:C.message,type:"error"})}})});let A=i.querySelector("#chatFileInput"),E=i.querySelector("#chatAttachList"),b=i.querySelector("#chatComposer"),L=()=>{E&&(E.innerHTML=this._attachments.map((t,o)=>`
        <span class="sx-attach-chip">
          ${v("file",12,2)}
          <span>${c(t.name)}</span>
          <button type="button" data-rm-chat-att="${o}" aria-label="X\xF3a t\u1EC7p ${c(t.name)}" title="X\xF3a t\u1EC7p kh\u1ECFi khung chat" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-size:14px;line-height:1;opacity:0.75;">\xD7</button>
        </span>
      `).join(""),E.querySelectorAll("[data-rm-chat-att]").forEach(t=>{t.onclick=()=>{this._attachments.splice(Number(t.dataset.rmChatAtt),1),L()}}))},N=t=>{Array.from(t||[]).forEach(o=>{this._attachments.length<8&&this._attachments.push(o)}),L()};L(),(lt=i.querySelector("#chatAttachBtn"))==null||lt.addEventListener("click",()=>A==null?void 0:A.click()),A==null||A.addEventListener("change",()=>{N(A.files),A.value=""}),b==null||b.addEventListener("dragover",t=>{t.preventDefault(),b.classList.add("drag-over")}),b==null||b.addEventListener("dragleave",()=>b.classList.remove("drag-over")),b==null||b.addEventListener("drop",t=>{var o;t.preventDefault(),b.classList.remove("drag-over"),N((o=t.dataTransfer)==null?void 0:o.files)});let j=i.querySelector("#chatInput");j==null||j.addEventListener("paste",t=>{var u;let o=Array.from(((u=t.clipboardData)==null?void 0:u.files)||[]);o.length&&N(o)});let Z=async()=>{var M,q;let t=this._recipe?[...((M=m.recipes)==null?void 0:M.builtin)||[],...((q=m.recipes)==null?void 0:q.saved)||[]].find(B=>B.slug===this._recipe):null,o=((j==null?void 0:j.value)||"").trim()||(t&&this._attachments.length?`Ch\u1EA1y quy tr\xECnh: ${t.name}`:"");if(!o&&!this._attachments.length)return;if(this._swarmMode&&o){j&&(j.value=""),this._swarmOpen=!0,this._swarm||(this._swarm=new G({compact:!0})),this._draw(i),await this._swarm.startRun({goal:o,projectId:(h==null?void 0:h.project_id)||null});return}let u=this._attachments.splice(0,this._attachments.length);L();let C=[];for(let B of u)if(m.isServerBacked())try{let D=await m.uploadFile(B,{project_id:(h==null?void 0:h.project_id)||null,source:"AI Chat"});C.push({id:D.id,name:D.name,url:D.url,kind:D.kind})}catch{C.push({name:B.name,kind:"file"})}else C.push({name:B.name,kind:"file"});await this._dispatchMessage(i,o,C)};(rt=i.querySelector("#chatStopBtn"))==null||rt.addEventListener("click",()=>{var t;(t=this._abortCtrl)==null||t.abort(),this._activeId&&m.cancelRun(this._activeId)}),(ct=i.querySelector("#chatBgStop"))==null||ct.addEventListener("click",async()=>{await m.cancelRun(this._activeId),_.emit("toast:show",{message:"\u0110\xE3 y\xEAu c\u1EA7u d\u1EEBng, ZEROXAI s\u1EBD d\u1EEBng sau b\u01B0\u1EDBc \u0111ang ch\u1EA1y",type:"info"})}),$&&!this._bgPoll&&(this._bgPoll=setInterval(async()=>{await m.refreshConversations(),(m.runningIds||[]).length||(clearInterval(this._bgPoll),this._bgPoll=null)},4e3)),(dt=i.querySelector("#chatExpertSel"))==null||dt.addEventListener("change",t=>{this._expert=t.target.value}),(ht=i.querySelector("#chatRecipeSel"))==null||ht.addEventListener("change",t=>{var u,C;this._recipe=t.target.value;let o=[...((u=m.recipes)==null?void 0:u.builtin)||[],...((C=m.recipes)==null?void 0:C.saved)||[]].find(M=>M.slug===this._recipe);j&&(j.placeholder=o?`${o.emoji} ${o.hint||o.description}`:"Nh\u1EAFn cho ZEROXAI\u2026")}),m.recipes||m.loadRecipes().then(()=>{var t;((t=R.currentModule)==null?void 0:t.id)==="chat"&&this._draw(i)}),i.querySelectorAll("[data-approve]").forEach(t=>{t.addEventListener("click",async()=>{i.querySelectorAll(`[data-approve="${t.dataset.approve}"]`).forEach(o=>{o.disabled=!0});try{await m.decideApproval(this._activeId,t.dataset.approve,t.dataset.ok==="1"),this._draw(i)}catch(o){_.emit("toast:show",{message:o.message,type:"error"}),this._draw(i)}})}),i.querySelectorAll("[data-save-recipe]").forEach(t=>{t.addEventListener("click",async()=>{let o=window.prompt("\u0110\u1EB7t t\xEAn cho quy tr\xECnh (vd: Bi\xEAn b\u1EA3n h\u1ECDp giao ban):");if(o!==null)try{let u=await m.saveRecipe(this._activeId,t.dataset.saveRecipe,o);_.emit("toast:show",{message:`\u0110\xE3 l\u01B0u quy tr\xECnh "${u.name}" \u2014 ch\u1ECDn \u1EDF \xF4 \u{1F9E9} Quy tr\xECnh \u0111\u1EC3 ch\u1EA1y l\u1EA1i`,type:"success"}),this._draw(i)}catch(u){_.emit("toast:show",{message:u.message,type:"error"})}})}),m.experts||m.loadExperts().then(()=>{var t;((t=R.currentModule)==null?void 0:t.id)==="chat"&&this._draw(i)}),(pt=i.querySelector("#chatComposer"))==null||pt.addEventListener("submit",t=>{t.preventDefault(),Z()}),j==null||j.addEventListener("keydown",t=>{t.key==="Enter"&&!t.shiftKey&&(t.preventDefault(),Z())});let H=i.querySelector("#chatStream");H&&(H.scrollTop=H.scrollHeight),(ut=h==null?void 0:h.messages)!=null&&ut.length&&h.messages.forEach(t=>{t.live_job&&this._ensureLiveJobPoll(i,t.live_job)})},unmount(i){document.body.classList.remove("route-chat"),this._unsub&&this._unsub(),this._unsub=null,Object.values(this._liveJobTimers).forEach(clearInterval),this._liveJobTimers={},this._bgPoll&&clearInterval(this._bgPoll),this._bgPoll=null,this._swarm&&(this._swarm.unmount(),this._swarm=null),i&&(i.innerHTML="")}};export{Nt as chatModule};
