import{a as W}from"./c-EBMMY7PW.js";import{a as m}from"./c-ED7WWZXP.js";import"./c-GSRAOZJD.js";import{a as M,b as R}from"./c-Q2AZIFGP.js";import{a as $}from"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as u}from"./c-7YCKE3SP.js";var A=a=>String(a||"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]),mt="zeroxai_live_stage_v1",U=class{constructor(){this.enabled=localStorage.getItem(mt)!=="0",this.windows=new Map,this.hostEl=null,this._timers=new Map,this._jobPolls=new Map}setEnabled(s){this.enabled=!!s,localStorage.setItem(mt,this.enabled?"1":"0"),this.render()}attach(s){this.hostEl=s,this.render()}clear(){this._timers.forEach(s=>s.forEach(clearTimeout)),this._timers.clear(),this._jobPolls.forEach(s=>clearInterval(s)),this._jobPolls.clear(),this.windows.clear(),this.render()}openWindow(s){let e=s.id||`win_${Date.now()}`,n=s.args&&Object.keys(s.args).length?Object.entries(s.args).filter(([,c])=>c!=null&&c!=="").map(([c,o])=>`${c}: ${typeof o=="object"?JSON.stringify(o):o}`).join(" \xB7 ").slice(0,96):"T\u1EF1 \u0111\u1ED9ng theo ng\u1EEF c\u1EA3nh";this.windows.set(e,{id:e,module_id:s.module_id||"chat",name:s.name||"ZEROXAI Agent",color:s.color||"#2463EB",route:s.route||"/",tool:s.tool||"",argsText:n,step:s.step||1,total:s.total||1,status:"running",activeSlot:"input",cursorLabel:"Kh\u1EDFi \u0111\u1ED9ng\u2026",summary:"",outputPreview:"",artifacts:[],liveJob:null,livePct:null,liveMsg:"",baSplit:50,queueDelay:0}),this.render()}queueCursorAction(s){let e=this.windows.get(s.id);if(!e)return;let n=e.queueDelay;e.queueDelay+=340;let c=setTimeout(()=>{let h=this.windows.get(s.id);h&&(h.activeSlot=s.target||"run",h.cursorLabel=s.label||"",h.queueDelay=Math.max(0,h.queueDelay-340),this._moveCursorToSlot(s.id,h.activeSlot,h.cursorLabel,s.action==="click"||s.action==="process"))},n),o=this._timers.get(s.id)||[];o.push(c),this._timers.set(s.id,o)}addArtifact(s,e){let n=this.windows.get(s);!n||!e||(n.artifacts.push(e),this.render())}updateProgress(s,e){let n=this.windows.get(s);n&&(e!=null&&e.live_job&&(n.liveJob=e.live_job,this._startJobPoll(s,e.live_job)),typeof(e==null?void 0:e.progress)=="number"&&(n.livePct=e.progress),e!=null&&e.message&&(n.liveMsg=e.message),this.render())}_startJobPoll(s,e){if(!(e!=null&&e.poll_url)||this._jobPolls.has(s))return;let n=async()=>{let c=this.windows.get(s);if(!c){clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s);return}try{let o=await fetch(e.poll_url);if(!o.ok)return;let h=await o.json(),i=h.job||h;c.livePct=Math.round(Number(i.progress||0)),c.liveMsg=i.message||i.stage||i.status||"",i.status==="completed"?(c.status="done",c.livePct=100,clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s)):(i.status==="failed"||i.status==="cancelled")&&(c.status="error",clearInterval(this._jobPolls.get(s)),this._jobPolls.delete(s)),this.render()}catch{}};n(),this._jobPolls.set(s,setInterval(n,1600))}finishWindow(s){let e=this.windows.get(s.id);if(e){if(s.live_job){e.liveJob=s.live_job,e.status="running",e.summary=s.summary||"",e.activeSlot="run",e.cursorLabel="\u0110ang x\u1EED l\xFD GPU\u2026",this._startJobPoll(s.id,s.live_job),this.render();return}e.status=s.ok?"done":"error",e.summary=s.summary||"",e.outputPreview=s.output_preview||"",e.activeSlot="output",e.cursorLabel=s.ok?"Ho\xE0n t\u1EA5t":"L\u1ED7i",this.render()}}_moveCursorToSlot(s,e,n,c){if(!this.hostEl)return;let o=this.hostEl.querySelector(`[data-ag-win="${CSS.escape(s)}"]`);if(!o)return;let h=o.querySelector(".ag-win-body"),i=o.querySelector(`[data-slot="${CSS.escape(e)}"]`),d=o.querySelector(".ag-cursor");if(!h||!i||!d)return;o.querySelectorAll("[data-slot]").forEach(T=>T.classList.toggle("ag-slot-active",T===i));let b=d.querySelector(".ag-cursor-label");b&&n&&(b.textContent=n);let f=h.getBoundingClientRect(),_=i.getBoundingClientRect(),w=Math.min(d.offsetWidth||185,f.width-16),g=Math.max(10,f.width-w-10),v=Math.max(10,Math.min(g,_.left-f.left+Math.min(_.width*.35,72))),j=Math.max(10,_.top-f.top+_.height*.45);d.style.transform=`translate3d(${Math.round(v)}px, ${Math.round(j)}px, 0)`,c&&(d.classList.remove("clicking"),d.offsetWidth,d.classList.add("clicking"))}_renderArtifact(s,e){var n;if(e.kind==="image"&&e.before_url){let c=(n=s.baSplit)!=null?n:50;return`
        <div class="ag-ba-wrap" data-ba-win="${A(s.id)}">
          <img class="ag-ba-img" src="${A(e.url)}" alt="Sau" />
          <div class="ag-ba-before" style="clip-path:inset(0 ${100-c}% 0 0);">
            <img class="ag-ba-img" src="${A(e.before_url)}" alt="Tr\u01B0\u1EDBc" />
          </div>
          <div class="ag-ba-line" style="left:${c}%;"></div>
          <span class="ag-ba-tag left">Tr\u01B0\u1EDBc</span>
          <span class="ag-ba-tag right">Sau</span>
          <input type="range" class="ag-ba-range" min="0" max="100" value="${c}" data-ba-slider="${A(s.id)}" aria-label="So s\xE1nh tr\u01B0\u1EDBc v\xE0 sau" />
        </div>`}return e.kind==="image"?`<div class="ag-mini-art"><img src="${A(e.url)}" alt="${A(e.name)}" /><span>${A(e.name)}</span></div>`:e.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(e.name||"")?`
        <div class="ag-mini-art" style="flex-direction:column;align-items:stretch;">
          <span style="font-size:11px;font-weight:600;">${A(e.name)}</span>
          <audio controls src="${A(e.url)}" style="width:100%;height:28px;"></audio>
        </div>`:`<div class="ag-mini-art"><a href="${A(e.url)}" target="_blank" rel="noopener" style="color:var(--accent-blue);text-decoration:none;">${A(e.name)}</a></div>`}render(){var e;if(!this.hostEl)return;if(!this.enabled||!this.windows.size){this.hostEl.style.display="none",this.hostEl.innerHTML="";return}this.hostEl.style.display="flex";let s=Array.from(this.windows.values());this.hostEl.innerHTML=`
      <div class="ag-stage-head">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;">
          ${u("grid",14,2)} Live Agent Windows (${s.length})
        </span>
        <button type="button" class="mac-icon-btn" id="agStageClear" style="width:24px;height:24px;" title="\u0110\xF3ng t\u1EA5t c\u1EA3 c\u1EEDa s\u1ED5 AI">
          ${u("x",13,2)}
        </button>
      </div>
      <div class="ag-stage-list">
        ${s.map(n=>`
          <div class="ag-win ${n.status}" data-ag-win="${A(n.id)}" style="--ag-color:${A(n.color)};">
            <div class="ag-win-bar">
              <div class="ag-win-dots">
                <span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span>
              </div>
              <div class="ag-win-title">
                <span class="ag-badge-dot"></span>
                <span>${A(n.name)}</span>
                <span class="ag-win-step">${n.step}/${n.total}</span>
              </div>
              <div class="ag-win-actions">
                <button type="button" class="ag-win-btn" data-ag-open="${A(n.route)}" title="M\u1EDF to\xE0n m\xE0n h\xECnh ${A(n.name)}">${u("external",12,2)}</button>
                <button type="button" class="ag-win-btn" data-ag-close="${A(n.id)}" title="\u0110\xF3ng c\u1EEDa s\u1ED5">${u("x",12,2)}</button>
              </div>
            </div>

            <div class="ag-win-body">
              <div class="ag-slot ${n.activeSlot==="input"?"ag-slot-active":""}" data-slot="input">
                <small>01 \xB7 \u0110\u1EA6U V\xC0O</small>
                <div>${A(n.tool)}</div>
              </div>
              <div class="ag-slot ${n.activeSlot==="config"?"ag-slot-active":""}" data-slot="config">
                <small>02 \xB7 THAM S\u1ED0</small>
                <div>${A(n.argsText)}</div>
              </div>
              <div class="ag-slot ${n.activeSlot==="run"?"ag-slot-active":""}" data-slot="run">
                <small style="display:flex;justify-content:space-between;">
                  <span>03 \xB7 TH\u1EF0C THI</span>
                  ${n.livePct!==null?`<span class="ag-live-pct">${n.livePct}%</span>`:""}
                </small>
                ${n.livePct!==null?`<div class="ag-run-bar"><div class="ag-run-fill real" style="width:${Math.max(4,Math.min(100,n.livePct))}%;"></div></div>
                     ${n.liveMsg?`<div style="font-size:10.5px;color:var(--text-tertiary);margin-top:3px;">${A(n.liveMsg)}</div>`:""}`:`<div class="ag-run-bar"><div class="ag-run-fill ${n.status==="running"?"running":"done"}"></div></div>`}
              </div>
              <div class="ag-slot ${n.activeSlot==="output"?"ag-slot-active":""}" data-slot="output">
                <small>04 \xB7 K\u1EBET QU\u1EA2</small>
                ${n.artifacts.length?n.artifacts.map(c=>this._renderArtifact(n,c)).join(""):`<div>${A(n.summary||n.outputPreview||(n.status==="running"?"\u0110ang ch\u1EDD k\u1EBFt qu\u1EA3\u2026":"\u2014"))}</div>`}
              </div>

              <!-- Virtual AI Cursor (pointer-events: none, GPU transform) -->
              <div class="ag-cursor ${n.status!=="running"?"idle":""}" aria-hidden="true">
                <svg class="ag-cursor-svg" width="18" height="18" viewBox="0 0 24 24" fill="var(--ag-color)" stroke="#FFFFFF" stroke-width="1.8">
                  <path d="M5 3l14 9-6.5 1.8L9.5 20 5 3z"/>
                </svg>
                <span class="ag-cursor-ripple"></span>
                <span class="ag-cursor-tag">
                  <b>${A(n.name)}</b>
                  <span class="ag-cursor-label">${A(n.cursorLabel)}</span>
                </span>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    `,(e=this.hostEl.querySelector("#agStageClear"))==null||e.addEventListener("click",()=>this.clear()),this.hostEl.querySelectorAll("[data-ag-open]").forEach(n=>{n.onclick=()=>R.navigate(n.dataset.agOpen)}),this.hostEl.querySelectorAll("[data-ag-close]").forEach(n=>{n.onclick=()=>{let c=n.dataset.agClose;this._jobPolls.has(c)&&(clearInterval(this._jobPolls.get(c)),this._jobPolls.delete(c)),this.windows.delete(c),this.render()}}),this.hostEl.querySelectorAll("[data-ba-slider]").forEach(n=>{n.addEventListener("input",()=>{let c=n.dataset.baSlider,o=Number(n.value),h=this.windows.get(c);h&&(h.baSplit=o);let i=n.closest(".ag-ba-wrap"),d=i==null?void 0:i.querySelector(".ag-ba-before"),b=i==null?void 0:i.querySelector(".ag-ba-line");d&&(d.style.clipPath=`inset(0 ${100-o}% 0 0)`),b&&(b.style.left=`${o}%`)})}),requestAnimationFrame(()=>{s.forEach(n=>this._moveCursorToSlot(n.id,n.activeSlot,n.cursorLabel,!1))})}},P=new U;window.agentStage=P;var S=a=>String(a||"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]),gt=["T2","T3","T4","T5","T6","T7","CN"];function ft(a){return a.schedule_type==="interval"?`M\u1ED7i ${a.interval_minutes} ph\xFAt`:a.schedule_type==="weekly"?`${(a.weekdays||[0]).map(s=>gt[s]).join(", ")} h\u1EB1ng tu\u1EA7n ${a.time_hhmm}`:a.schedule_type==="monthly"?`${Number(a.day_of_month)>=31?"Ng\xE0y cu\u1ED1i":`Ng\xE0y ${a.day_of_month||1}`} h\u1EB1ng th\xE1ng ${a.time_hhmm}`:`H\u1EB1ng ng\xE0y ${a.time_hhmm}`}async function z(a,s={}){let e=await fetch(a,s),n=await e.json().catch(()=>({}));if(!e.ok)throw new Error(n.error||`HTTP ${e.status}`);return n}var K=class{constructor(){this._el=null,this._tab="memory",this._memories=[],this._skills=[],this._automations=[],this._lessons=[],this._exps=[],this._stats=null,this._loading=!1}async open(s="memory"){this._tab=s,this._el||(this._el=document.createElement("div"),this._el.className="zs-modal-backdrop",this._el.addEventListener("click",e=>{e.target===this._el&&this.close()}),document.body.appendChild(this._el)),this._render(),await this._loadCurrent()}close(){this._el&&(this._el.remove(),this._el=null)}async _loadCurrent(){this._loading=!0,this._render();try{if(this._tab==="memory"){let s=await z("/api/workspace/memory");this._memories=s.memories||[]}else if(this._tab==="brain"){let[s,e,n]=await Promise.all([z("/api/brain/stats"),z("/api/brain/lessons"),z("/api/brain/experiences?limit=40")]);this._stats=s,this._lessons=e.lessons||[],this._exps=n.experiences||[]}else if(this._tab==="skills"){let s=await z("/api/workspace/skills");this._skills=s.skills||[]}else{let s=await z("/api/workspace/automations");this._automations=s.automations||[]}}catch(s){$.emit("toast:show",{message:s.message,type:"error"})}finally{this._loading=!1,this._render()}}_renderBody(){if(this._loading)return'<div style="padding:28px;text-align:center;color:var(--text-muted);font-size:13px;">\u0110ang t\u1EA3i d\u1EEF li\u1EC7u\u2026</div>';if(this._tab==="memory")return`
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
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;">${S(e.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${e.source==="auto"?"AI t\u1EF1 ghi nh\u1EDB t\u1EEB h\u1ED9i tho\u1EA1i":e.source==="chat"?"T\u1EF1 h\u1ECDc t\u1EEB Chat":e.source==="tool"?"AI l\u01B0u theo y\xEAu c\u1EA7u":"Th\xEAm th\u1EE7 c\xF4ng"}</div>
            </div>
            <button type="button" class="mac-icon-btn" data-del-mem="${S(e.id)}" title="X\xF3a ghi nh\u1EDB">${u("trash",14,1.8)}</button>
          </div>
        `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c ghi nh\u1EDB n\xE0o.</div>'}
      `;if(this._tab==="brain"){let e=this._stats||{},n=e.experiences?Math.round(100*e.success/e.experiences):0,c=o=>new Date(o*1e3).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          M\u1ED7i l\u1EA7n ZEROXAI d\xF9ng c\xF4ng c\u1EE5 \u0111\u1EC1u \u0111\u01B0\u1EE3c ghi l\u1EA1i. Khi c\xF4ng c\u1EE5 l\u1ED7i ho\u1EB7c b\u1EA1n ch\u1EA5m \u{1F44E}, AI t\u1EF1 r\xFAt <b>b\xE0i h\u1ECDc</b>; tr\u01B0\u1EDBc m\u1ED7i vi\u1EC7c m\u1EDBi, c\xE1c b\xE0i h\u1ECDc li\xEAn quan \u0111\u01B0\u1EE3c n\u1EA1p v\xE0o \u0111\u1EC3 l\xE0m t\u1ED1t h\u01A1n. B\u1EA1n c\xF3 th\u1EC3 t\u1EF1 d\u1EA1y, s\u1EEDa, t\u1EAFt ho\u1EB7c x\xF3a b\xE0i h\u1ECDc.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="mac-badge">Kinh nghi\u1EC7m: <b>${e.experiences||0}</b></span>
          <span class="mac-badge mac-badge-green">Th\xE0nh c\xF4ng: <b>${n}%</b></span>
          <span class="mac-badge">\u{1F44D} ${e.thumbs_up||0} \xB7 \u{1F44E} ${e.thumbs_down||0}</span>
          <span class="mac-badge mac-badge-blue">B\xE0i h\u1ECDc: <b>${e.lessons_active||0}</b>/${e.lessons||0} \xB7 \u0111\xE3 d\xF9ng ${e.lesson_uses||0} l\u1EA7n</span>
        </div>
        <form id="zsLessonForm" class="zs-form-row">
          <input class="zs-input" id="zsLessonText" placeholder="D\u1EA1y AI m\u1ED9t b\xE0i h\u1ECDc, vd: B\xE1o c\xE1o g\u1EEDi s\u1EBFp lu\xF4n c\xF3 b\u1EA3ng s\u1ED1 li\u1EC7u v\xE0 t\u1ED1i \u0111a 1 trang" required />
          <input class="zs-input" id="zsLessonTool" placeholder="C\xF4ng c\u1EE5 (t\xF9y ch\u1ECDn, vd: genreport.generate)" style="max-width:220px;" />
          <button type="submit" class="mac-btn mac-btn-primary">D\u1EA1y AI</button>
        </form>
        <strong style="font-size:13px;">B\xE0i h\u1ECDc</strong>
        ${this._lessons.length?this._lessons.map(o=>`
          <div class="zs-card" style="${o.active?"":"opacity:.55;"}">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;" contenteditable="true" data-edit-lesson="${S(o.id)}" title="B\u1EA5m \u0111\u1EC3 s\u1EEDa, r\u1EDDi \xF4 \u0111\u1EC3 l\u01B0u">${S(o.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">
                ${o.tool?`${S(o.tool)} \xB7 `:""}${o.source==="manual"?"B\u1EA1n d\u1EA1y":o.source==="auto:feedback"?"H\u1ECDc t\u1EEB \u{1F44E}":"T\u1EF1 h\u1ECDc t\u1EEB l\u1ED7i"} \xB7 \u0111i\u1EC3m ${Number(o.score).toFixed(1)} \xB7 d\xF9ng ${o.uses} l\u1EA7n${o.has_vector?"":" \xB7 ch\u01B0a c\xF3 vector"}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-lesson="${S(o.id)}" data-next-en="${o.active?"0":"1"}" style="font-size:12px;padding:5px 9px;">${o.active?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-lesson="${S(o.id)}" title="X\xF3a b\xE0i h\u1ECDc">${u("trash",14,1.8)}</button>
            </div>
          </div>
        `).join(""):'<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 b\xE0i h\u1ECDc n\xE0o \u2014 AI s\u1EBD t\u1EF1 h\u1ECDc khi c\xF3 l\u1ED7i ho\u1EB7c khi b\u1EA1n ch\u1EA5m \u{1F44E}.</div>'}
        <strong style="font-size:13px;">L\u1EA7n ch\u1EA1y g\u1EA7n \u0111\xE2y</strong>
        ${this._exps.map(o=>`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;"><span class="mac-badge ${o.ok?"mac-badge-green":""}" style="font-size:10.5px;">${o.ok?"OK":"L\u1ED7i"}</span> <b>${S(o.tool)}</b> \xB7 ${c(o.created_at)} \xB7 ${(o.duration_ms/1e3).toFixed(1)}s</div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${S(o.prompt||o.summary||"")}</div>
              ${o.error?`<div style="font-size:11.5px;color:var(--color-danger,#d33);margin-top:2px;">${S(o.error.slice(0,200))}</div>`:""}
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${S(o.id)}" data-rating="1" style="font-size:13px;padding:4px 8px;${o.rating>0?"background:var(--bg-surface-secondary);":""}">\u{1F44D}</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${S(o.id)}" data-rating="-1" style="font-size:13px;padding:4px 8px;${o.rating<0?"background:var(--bg-surface-secondary);":""}">\u{1F44E}</button>
            </div>
          </div>
        `).join("")}
      `}return this._tab==="skills"?`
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
        ${this._skills.map(e=>{var n;return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;">
                <strong style="font-size:13.5px;">${S(e.name)}</strong>
                <span class="mac-badge ${e.enabled?"mac-badge-green":""}" style="font-size:10.5px;">${e.enabled?"\u0110ang b\u1EADt":"\u0110ang t\u1EAFt"}</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${S(e.description||e.instructions.slice(0,140))}</div>
              ${(n=e.triggers)!=null&&n.length?`<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">T\u1EEB kh\xF3a: ${S(e.triggers.join(", "))}</div>`:""}
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-sk="${S(e.id)}" data-next-en="${e.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${e.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-sk="${S(e.id)}" title="X\xF3a skill">${u("trash",14,1.8)}</button>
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
            <option value="weekly">H\u1EB1ng tu\u1EA7n</option>
            <option value="monthly">H\u1EB1ng th\xE1ng</option>
            <option value="interval">M\u1ED7i N ph\xFAt</option>
          </select>
          <input class="zs-input" id="zsAutoTime" value="08:00" placeholder="08:00" style="max-width:100px;" />
          <select class="zs-input" id="zsAutoProj" style="max-width:180px;">
            <option value="">Kh\xF4ng g\u1EAFn d\u1EF1 \xE1n</option>
            ${(m.projects||[]).map(e=>`<option value="${S(e.id)}">${S(e.name)}</option>`).join("")}
          </select>
        </div>
        <div class="zs-form-row" id="zsAutoWeek" style="display:none;gap:10px;flex-wrap:wrap;font-size:12.5px;">
          ${gt.map((e,n)=>`<label style="display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" value="${n}" ${n===0?"checked":""} /> ${e}</label>`).join("")}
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
              <strong style="font-size:13.5px;">${S(e.name)}</strong>
              <span class="mac-badge ${e.enabled?"mac-badge-blue":""}" style="font-size:10.5px;">
                ${S(ft(e))}
              </span>
              ${e.last_status?`<span class="mac-badge ${e.last_status==="ok"?"mac-badge-green":""}" style="font-size:10.5px;">L\u1EA7n cu\u1ED1i: ${e.last_status==="ok"?"Th\xE0nh c\xF4ng":"L\u1ED7i"}</span>`:""}
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${S(e.prompt)}</div>
            ${e.last_summary?`<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">K\u1EBFt qu\u1EA3 g\u1EA7n nh\u1EA5t: ${S(e.last_summary)}</div>`:""}
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="mac-btn mac-btn-ghost" data-run-auto="${S(e.id)}" style="font-size:12px;padding:5px 9px;">Ch\u1EA1y ngay</button>
            <button type="button" class="mac-btn mac-btn-ghost" data-toggle-auto="${S(e.id)}" data-next-en="${e.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${e.enabled?"T\u1EAFt":"B\u1EADt"}</button>
            <button type="button" class="mac-icon-btn" data-del-auto="${S(e.id)}" title="X\xF3a l\u1ECBch">${u("trash",14,1.8)}</button>
          </div>
        </div>
      `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 t\u1EF1 \u0111\u1ED9ng n\xE0o.</div>'}
    `}_render(){var s,e,n,c,o,h;this._el&&(this._el.innerHTML=`
      <div class="zs-modal" role="dialog" aria-label="ZEROXAI Brain Studio">
        <div class="zs-modal-head">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <strong style="font-size:14.5px;">ZEROXAI Brain Studio</strong>
            <div class="zs-tabs">
              <button type="button" class="zs-tab ${this._tab==="memory"?"active":""}" data-zs-tab="memory">B\u1ED9 nh\u1EDB (Memory)</button>
              <button type="button" class="zs-tab ${this._tab==="brain"?"active":""}" data-zs-tab="brain">Kinh nghi\u1EC7m</button>
              <button type="button" class="zs-tab ${this._tab==="skills"?"active":""}" data-zs-tab="skills">Skill Studio</button>
              <button type="button" class="zs-tab ${this._tab==="automations"?"active":""}" data-zs-tab="automations">L\u1ECBch t\u1EF1 \u0111\u1ED9ng</button>
            </div>
          </div>
          <button type="button" class="mac-icon-btn" id="zsCloseBtn" title="\u0110\xF3ng">${u("x",15,2)}</button>
        </div>
        <div class="zs-modal-body">${this._renderBody()}</div>
      </div>
    `,(s=this._el.querySelector("#zsCloseBtn"))==null||s.addEventListener("click",()=>this.close()),this._el.querySelectorAll("[data-zs-tab]").forEach(i=>{i.addEventListener("click",()=>{this._tab=i.dataset.zsTab,this._loadCurrent()})}),(e=this._el.querySelector("#zsMemForm"))==null||e.addEventListener("submit",async i=>{var b,f;i.preventDefault();let d=(f=(b=this._el.querySelector("#zsMemText"))==null?void 0:b.value)==null?void 0:f.trim();if(d)try{await z("/api/workspace/memory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:d})}),$.emit("toast:show",{message:"\u0110\xE3 l\u01B0u v\xE0o ZEROXAI Memory",type:"success"}),await this._loadCurrent()}catch(_){$.emit("toast:show",{message:_.message,type:"error"})}}),this._el.querySelectorAll("[data-del-mem]").forEach(i=>{i.addEventListener("click",async()=>{await z(`/api/workspace/memory/${encodeURIComponent(i.dataset.delMem)}`,{method:"DELETE"}),await this._loadCurrent()})}),(n=this._el.querySelector("#zsLessonForm"))==null||n.addEventListener("submit",async i=>{var f,_,w,g;i.preventDefault();let d=(_=(f=this._el.querySelector("#zsLessonText"))==null?void 0:f.value)==null?void 0:_.trim(),b=((g=(w=this._el.querySelector("#zsLessonTool"))==null?void 0:w.value)==null?void 0:g.trim())||"";if(d)try{await z("/api/brain/lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:d,tool:b})}),$.emit("toast:show",{message:"\u0110\xE3 d\u1EA1y AI b\xE0i h\u1ECDc m\u1EDBi",type:"success"}),await this._loadCurrent()}catch(v){$.emit("toast:show",{message:v.message,type:"error"})}}),this._el.querySelectorAll("[data-edit-lesson]").forEach(i=>{let d=i.textContent.trim();i.addEventListener("blur",async()=>{let b=i.textContent.trim();!b||b===d||await z(`/api/brain/lessons/${encodeURIComponent(i.dataset.editLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:b})}).then(()=>$.emit("toast:show",{message:"\u0110\xE3 s\u1EEDa b\xE0i h\u1ECDc",type:"success"})).catch(f=>$.emit("toast:show",{message:f.message,type:"error"}))})}),this._el.querySelectorAll("[data-toggle-lesson]").forEach(i=>{i.addEventListener("click",async()=>{await z(`/api/brain/lessons/${encodeURIComponent(i.dataset.toggleLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({active:i.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-lesson]").forEach(i=>{i.addEventListener("click",async()=>{await z(`/api/brain/lessons/${encodeURIComponent(i.dataset.delLesson)}`,{method:"DELETE"}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-rate-exp]").forEach(i=>{i.addEventListener("click",async()=>{let d=Number(i.dataset.rating),b=d<0&&window.prompt("Ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? (AI s\u1EBD r\xFAt b\xE0i h\u1ECDc t\u1EEB g\xF3p \xFD n\xE0y)")||"";try{await z("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:i.dataset.rateExp,rating:d,note:b})}),$.emit("toast:show",{message:d>0?"C\u1EA3m \u01A1n! \u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt b\xE0i h\u1ECDc",type:"success"}),await this._loadCurrent()}catch(f){$.emit("toast:show",{message:f.message,type:"error"})}})}),(c=this._el.querySelector("#zsSkillForm"))==null||c.addEventListener("submit",async i=>{var w,g,v,j,T,x,k,O;i.preventDefault();let d=(g=(w=this._el.querySelector("#zsSkName"))==null?void 0:w.value)==null?void 0:g.trim(),b=((j=(v=this._el.querySelector("#zsSkTriggers"))==null?void 0:v.value)==null?void 0:j.trim())||"",f=((x=(T=this._el.querySelector("#zsSkDesc"))==null?void 0:T.value)==null?void 0:x.trim())||"",_=(O=(k=this._el.querySelector("#zsSkBody"))==null?void 0:k.value)==null?void 0:O.trim();if(!(!d||!_))try{await z("/api/workspace/skills",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:d,triggers:b,description:f,instructions:_})}),$.emit("toast:show",{message:`\u0110\xE3 l\u01B0u Skill "${d}"`,type:"success"}),await this._loadCurrent()}catch(N){$.emit("toast:show",{message:N.message,type:"error"})}}),this._el.querySelectorAll("[data-toggle-sk]").forEach(i=>{i.addEventListener("click",async()=>{await z(`/api/workspace/skills/${encodeURIComponent(i.dataset.toggleSk)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:i.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-sk]").forEach(i=>{i.addEventListener("click",async()=>{await z(`/api/workspace/skills/${encodeURIComponent(i.dataset.delSk)}`,{method:"DELETE"}),await this._loadCurrent()})}),(o=this._el.querySelector("#zsAutoType"))==null||o.addEventListener("change",i=>{let d=i.target.value;this._el.querySelector("#zsAutoWeek").style.display=d==="weekly"?"flex":"none",this._el.querySelector("#zsAutoMonth").style.display=d==="monthly"?"flex":"none";let b=this._el.querySelector("#zsAutoTime");b.placeholder=d==="interval"?"s\u1ED1 ph\xFAt":"08:00",d==="interval"&&b.value.includes(":")&&(b.value="60"),d!=="interval"&&!b.value.includes(":")&&(b.value="08:00")}),(h=this._el.querySelector("#zsAutoForm"))==null||h.addEventListener("submit",async i=>{var j,T,x,k,O,N,I,H,B;i.preventDefault();let d=(T=(j=this._el.querySelector("#zsAutoName"))==null?void 0:j.value)==null?void 0:T.trim(),b=((x=this._el.querySelector("#zsAutoType"))==null?void 0:x.value)||"daily",f=((O=(k=this._el.querySelector("#zsAutoTime"))==null?void 0:k.value)==null?void 0:O.trim())||"08:00",_=((N=this._el.querySelector("#zsAutoProj"))==null?void 0:N.value)||null,w=(H=(I=this._el.querySelector("#zsAutoPrompt"))==null?void 0:I.value)==null?void 0:H.trim(),g=[...this._el.querySelectorAll("#zsAutoWeek input:checked")].map(X=>Number(X.value)),v=parseInt((B=this._el.querySelector("#zsAutoDom"))==null?void 0:B.value,10)||1;if(!(!d||!w))try{await z("/api/workspace/automations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:d,prompt:w,schedule_type:b,time_hhmm:b==="interval"?"08:00":f,interval_minutes:b==="interval"&&parseInt(f,10)||60,weekdays:g,day_of_month:v,project_id:_})}),$.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o l\u1ECBch "${d}"`,type:"success"}),await this._loadCurrent()}catch(X){$.emit("toast:show",{message:X.message,type:"error"})}}),this._el.querySelectorAll("[data-run-auto]").forEach(i=>{i.addEventListener("click",async()=>{i.disabled=!0,i.textContent="\u0110ang ch\u1EA1y\u2026";try{await z(`/api/workspace/automations/${encodeURIComponent(i.dataset.runAuto)}/run`,{method:"POST"}),$.emit("toast:show",{message:"\u0110\xE3 ch\u1EA1y xong l\u1ECBch t\u1EF1 \u0111\u1ED9ng \u2014 k\u1EBFt qu\u1EA3 \u0111\xE3 l\u01B0u v\xE0o Chat!",type:"success"}),m.loadAll().catch(()=>{}),await this._loadCurrent()}catch(d){$.emit("toast:show",{message:d.message,type:"error"}),i.disabled=!1,i.textContent="Ch\u1EA1y ngay"}})}),this._el.querySelectorAll("[data-toggle-auto]").forEach(i=>{i.addEventListener("click",async()=>{await z(`/api/workspace/automations/${encodeURIComponent(i.dataset.toggleAuto)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:i.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-auto]").forEach(i=>{i.addEventListener("click",async()=>{await z(`/api/workspace/automations/${encodeURIComponent(i.dataset.delAuto)}`,{method:"DELETE"}),await this._loadCurrent()})}))}},vt=new K;var r=a=>String(a!=null?a:"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]);function D(a){let s=String(a!=null?a:"").replace(/\r\n/g,`
`).trim();if(!s)return"";let e=[],n=s.replace(/```(\w*)\n([\s\S]*?)```/g,(f,_,w)=>{let g=e.length;return e.push(`<pre><code>${r(w.trimEnd())}</code></pre>`),`@@CODEBLOCK_${g}@@`}),c=f=>r(f).replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*(?!\*)/g,"$1<em>$2</em>"),o=n.split(`
`),h=[],i=!1,d=!1,b=()=>{i&&(h.push("</ul>"),i=!1),d&&(h.push("</ol>"),d=!1)};for(let f of o){let _=f.trim();if(!_){b();continue}let w=_.match(/^@@CODEBLOCK_(\d+)@@$/);if(w){b(),h.push(e[Number(w[1])]);continue}let g=_.match(/^(\d+)\.\s+(.+)$/);if(g){i&&(h.push("</ul>"),i=!1),d||(h.push(`<ol start="${g[1]}">`),d=!0),h.push(`<li>${c(g[2])}</li>`);continue}let v=_.match(/^[-*•]\s+(.+)$/);if(v){d&&(h.push("</ol>"),d=!1),i||(h.push("<ul>"),i=!0),h.push(`<li>${c(v[1])}</li>`);continue}b();let j=_.match(/^#{1,4}\s+(.+)$/);j?h.push(`<p><strong>${c(j[1])}</strong></p>`):h.push(`<p>${c(_)}</p>`)}return b(),h.join("")}var Mt={id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5",status:"active",_activeId:null,_search:"",_sending:!1,_sendingTarget:null,_pendingUserMsg:null,_liveSteps:[],_streamText:"",_abortCtrl:null,_swarmOpen:!1,_swarmMode:!1,_swarm:null,_attachments:[],_collapsedProjects:new Set,_expandedFileFolders:new Set,_movingConvId:null,_liveJobStates:{},_liveJobTimers:{},_bgPoll:null,_expert:"",_unsub:null,async render(a){var n;this.unmount(a),document.body.classList.add("route-chat"),m.loaded||await m.loadAll();let s=sessionStorage.getItem("sonxit_open_conv");s&&(sessionStorage.removeItem("sonxit_open_conv"),this._activeId=s);let e=m.pendingPrompt;if(e){m.pendingPrompt=null;let c=await m.createConversation({title:(e.content||"H\u1ED9i tho\u1EA1i m\u1EDBi").slice(0,60),project_id:e.project_id||M.getState().activeProjectId});this._activeId=c.id,this._draw(a),await this._dispatchMessage(a,e.content,e.attachments||[]);return}(!this._activeId||!m.conversations.some(c=>c.id===this._activeId))&&(this._activeId=((n=m.conversations[0])==null?void 0:n.id)||null),this._unsub=$.on("workspace:updated",()=>this._draw(a)),this._draw(a)},_detectSendingTarget(a,s){let e=String(a||"").toLowerCase(),n=(s||[]).some(h=>h.kind==="image"),c=(s||[]).some(h=>h.kind==="video"),o=(s||[]).some(h=>h.kind==="audio");return c||/khung hình|fps|hz|video/.test(e)?{id:"video",name:"Video Workspace",route:"/video"}:n||/upscale|phóng to|làm nét|tách nền|xóa nền|khử mờ|khử nhiễu|khuôn mặt/.test(e)?{id:"image",name:"Image Workspace",route:"/Image"}:o||/bóc băng|transcribe|phụ đề/.test(e)?{id:"whisper",name:"Whisper Speech AI",route:"/Whisper"}:/đúng luật|trái luật|pháp luật|bộ luật|nghị định|thông tư|lương ot|tăng ca|làm thêm giờ|hợp đồng lao động|thử việc|bảo hiểm xã hội|nghỉ việc|sa thải|phạt nguội|mức phạt/.test(e)?{id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal"}:null},_thinkingStepsFor(a){return a?["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh",`G\u1ECDi module ${a.name}`,"Ch\u1EDD x\u1EED l\xFD & t\u1ED5ng h\u1EE3p k\u1EBFt qu\u1EA3","R\xE0 so\xE1t & \u0111\u1ECBnh d\u1EA1ng c\xE2u tr\u1EA3 l\u1EDDi"]:["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n","G\u1ECDi m\xF4 h\xECnh ZEROXAI (Ollama local)","T\u1ED5ng h\u1EE3p & r\xE0 so\xE1t n\u1ED9i dung","\u0110\u1ECBnh d\u1EA1ng & g\u1EEDi k\u1EBFt qu\u1EA3"]},_ensureLiveJobPoll(a,s){if(!(s!=null&&s.id)||!(s!=null&&s.poll_url))return;let e=this._liveJobStates[s.id];if(e&&["completed","failed","cancelled"].includes(e.status)||this._liveJobTimers[s.id])return;let n=async()=>{var c;try{let o=await fetch(s.poll_url);if(!o.ok)return;let h=await o.json(),i=h.job||h;this._liveJobStates[s.id]=i,["completed","failed","cancelled"].includes(i.status)&&(clearInterval(this._liveJobTimers[s.id]),delete this._liveJobTimers[s.id]),((c=R.currentModule)==null?void 0:c.id)==="chat"&&this._draw(a)}catch{}};n(),this._liveJobTimers[s.id]=setInterval(n,1500)},async _dispatchMessage(a,s,e=[]){var h,i,d,b;if(!s&&!e.length||this._sending)return;if(!this._activeId){let f=await m.createConversation({project_id:null});this._activeId=f.id}this._sending=!0,this._pendingUserMsg={id:"pending_u",role:"user",content:s,attachments:e},this._sendingTarget=this._detectSendingTarget(s,e),this._liveSteps=[{label:"Ph\xE2n t\xEDch y\xEAu c\u1EA7u & ng\u1EEF c\u1EA3nh",status:"active"}],this._streamText="",this._abortCtrl=new AbortController;let n=new Set;(h=this._sendingTarget)!=null&&h.id&&M.beginModuleWork&&(M.beginModuleWork(this._sendingTarget.id),n.add(this._sendingTarget.id)),this._draw(a);let c=a.querySelector("#chatStream");c&&(c.scrollTop=c.scrollHeight);let o=!1;try{let f=((i=a.querySelector("#chatModelSel"))==null?void 0:i.value)||null,_=await m.sendMessageStream(this._activeId,{content:s,attachments:e,model:f,expert:this._expert||null},(g,v)=>{var j,T;if(g==="token"){this._streamText+=v.t||"",!o&&((j=R.currentModule)==null?void 0:j.id)==="chat"&&(o=!0,requestAnimationFrame(()=>{o=!1;let x=a.querySelector("#chatStreamLive");if(x){x.style.display="block",x.innerHTML=D(this._streamText)+'<span class="sx-stream-caret">\u258D</span>';let k=a.querySelector("#chatStream");k&&k.scrollHeight-k.scrollTop-k.clientHeight<140&&(k.scrollTop=k.scrollHeight)}}));return}if(g==="replace"){this._streamText=v.text||this._streamText;let x=a.querySelector("#chatStreamLive");x&&(x.innerHTML=D(this._streamText));return}if(g==="step")this._liveSteps.forEach(x=>{x.status==="active"&&(x.status="done")}),this._liveSteps.push({label:v.label||"\u0110ang x\u1EED l\xFD",status:"active"});else if(g==="step_done")this._liveSteps.forEach(x=>{x.status==="active"&&(x.status="done")}),this._liveSteps.push({label:v.label,status:"done"});else if(g==="window_open")P.openWindow(v);else if(g==="cursor_action")P.queueCursorAction(v);else if(g==="window_artifact")P.addArtifact(v.id,v.artifact);else if(g==="window_progress")P.updateProgress(v.id,v);else if(g==="window_done")P.finishWindow(v);else if(g==="tool_start")this._liveSteps.forEach(x=>{x.status==="active"&&(x.status="done")}),this._liveSteps.push({label:v.label||`\u0110ang g\u1ECDi ${v.tool}`,status:"active"}),v.module_id&&!n.has(v.module_id)&&M.beginModuleWork&&(M.beginModuleWork(v.module_id),n.add(v.module_id));else if(g==="tool_end"){let x=this._liveSteps[this._liveSteps.length-1];x&&(x.status=v.ok?"done":"error",v.summary&&(x.label=v.summary)),v.module_id&&n.has(v.module_id)&&M.endModuleWork&&(M.endModuleWork(v.module_id),n.delete(v.module_id))}if(((T=R.currentModule)==null?void 0:T.id)==="chat"){this._draw(a);let x=a.querySelector("#chatStream");x&&(x.scrollTop=x.scrollHeight)}},{signal:this._abortCtrl.signal}),w=_==null?void 0:_.assistant_message;m.runningIds=(m.runningIds||[]).filter(g=>g!==this._activeId),(d=w==null?void 0:w.artifacts)!=null&&d.length&&m.loadAll().catch(()=>{}),((b=w==null?void 0:w.action)==null?void 0:b.type)==="navigate"&&w.action.route&&($.emit("toast:show",{message:`ZEROXAI \u0111ang m\u1EDF ${w.action.name}\u2026`,type:"info"}),setTimeout(()=>R.navigate(w.action.route),550))}catch(f){(f==null?void 0:f.name)==="AbortError"?($.emit("toast:show",{message:"\u0110\xE3 d\u1EEBng ph\u1EA3n h\u1ED3i c\u1EE7a ZEROXAI",type:"info"}),m.loadAll().catch(()=>{})):$.emit("toast:show",{message:f.message||"Kh\xF4ng th\u1EC3 g\u1EEDi tin nh\u1EAFn",type:"error"})}finally{n.forEach(_=>{var w,g;return(g=(w=M).endModuleWork)==null?void 0:g.call(w,_)}),this._sending=!1,this._abortCtrl=null,this._streamText="",this._pendingUserMsg=null,this._sendingTarget=null,this._liveSteps=[],this._attachments=[],this._draw(a);let f=a.querySelector("#chatStream");f&&(f.scrollTop=f.scrollHeight)}},_draw(a){var X,J,V,G,Q,Y,tt,et,st,it,at,nt,ot,lt,rt,ct;let s=this._search.trim().toLowerCase(),e=m.conversations,n=t=>!s||(t.title||"").toLowerCase().includes(s),c=m.projects,o=m.files,h=e.filter(t=>!t.project_id&&n(t)),i=e.find(t=>t.id===this._activeId)||null,d=i!=null&&i.project_id?c.find(t=>t.id===i.project_id):null,b=d?o.filter(t=>t.project_id===d.id):[],f=m.ollamaModels||[],_=!this._sending&&!!i&&(m.runningIds||[]).includes(i.id),w=(t,l)=>`
      <div class="sx-conv-item ${t.id===this._activeId?"active":""}" data-conv-id="${r(t.id)}">
        ${t.pinned?`<span style="color:var(--accent-primary);display:inline-flex;">${u("pin",12,2)}</span>`:""}
        <span class="sx-conv-title" title="${r(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}">${r(t.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}</span>
        <span class="sx-conv-actions">
          ${l?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-eject-conv="${r(t.id)}" title="Khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n (AI s\u1EBD ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n)">${u("x",12,2.2)}</button>`:c.length?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-move-conv="${r(t.id)}" title="\u0110\u01B0a v\xE0o d\u1EF1 \xE1n (AI s\u1EBD hi\u1EC3u t\u1EC7p & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n)">${u("projects",12,2)}</button>`:""}
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-rename-conv="${r(t.id)}" title="\u0110\u1ED5i t\xEAn">${u("edit",12,2)}</button>
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-del-conv="${r(t.id)}" title="X\xF3a">${u("trash",12,2)}</button>
        </span>
      </div>
      ${this._movingConvId===t.id&&!l?`
        <div style="display:flex;gap:4px;padding:4px 6px 6px;">
          <select class="sx-composer-select" data-move-select="${r(t.id)}" style="flex:1;height:26px;font-size:11.5px;">
            <option value="">Ch\u1ECDn d\u1EF1 \xE1n\u2026</option>
            ${c.map(p=>`<option value="${r(p.id)}">${r(p.name)}</option>`).join("")}
          </select>
          <button type="button" class="mac-icon-btn" style="width:26px;height:26px;" data-move-cancel title="H\u1EE7y">${u("x",12,2)}</button>
        </div>`:""}`;if(a.innerHTML=`
      <h1 class="sr-only">AI Assistant</h1>
      <div class="sx-chat-shell">
        <aside class="sx-chat-list-col" id="chatListCol">
          <div class="sx-chat-list-head">
            <button type="button" class="btn btn-primary btn-sm" id="btnNewStandaloneConv" style="width:100%;justify-content:center;">
              ${u("plus",15,2)} Cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi
            </button>
            <input type="search" class="mac-sidebar-search" id="chatSearchInput" aria-label="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i" placeholder="T\xECm d\u1EF1 \xE1n ho\u1EB7c h\u1ED9i tho\u1EA1i\u2026" value="${r(this._search)}" style="padding-left:10px;" />
          </div>

          <div class="sx-chat-list-body">
            <!-- NG\u0102N 1: D\u1EF0 \xC1N -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>D\u1EF1 \xE1n (${c.length})</span>
                <button type="button" class="mac-icon-btn" id="btnQuickNewProject" style="width:24px;height:24px;" title="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi" aria-label="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi">${u("plus",13,2.2)}</button>
              </div>

              ${c.length?c.map(t=>{let l=e.filter(q=>q.project_id===t.id&&n(q)),p=o.filter(q=>q.project_id===t.id),C=this._collapsedProjects.has(t.id),E=this._expandedFileFolders.has(t.id);return`
                  <div class="sx-proj-node">
                    <div class="sx-proj-row" data-toggle-proj="${r(t.id)}">
                      <span style="display:inline-flex;color:var(--accent-primary);">${u("projects",14,2)}</span>
                      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r(t.name)}</span>
                      <span class="mac-nav-badge" style="font-size:10.5px;">${l.length}</span>
                      <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-new-proj-chat="${r(t.id)}" title="T\u1EA1o chat con trong d\u1EF1 \xE1n ${r(t.name)}">${u("plus",12,2.2)}</button>
                    </div>
                    ${C?"":`
                      <div class="sx-proj-children">
                        <div class="sx-proj-files-box">
                          <div class="sx-proj-files-head" data-toggle-pfiles="${r(t.id)}">
                            <span style="display:inline-flex;align-items:center;gap:5px;">
                              ${u("files",12,2)} T\u1EC7p d\u1EF1 \xE1n (${p.length})
                            </span>
                            <button type="button" class="mac-icon-btn" style="width:20px;height:20px;" data-upload-pfile="${r(t.id)}" title="T\u1EA3i t\u1EC7p v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n">${u("upload",11,2.2)}</button>
                          </div>
                          ${E?p.length?p.map(q=>`
                            <div class="sx-proj-file-row" data-inspect-pfile="${r(q.id)}">
                              <span style="display:inline-flex;">${u("file",11,2)}</span>
                              <span class="sx-proj-file-name" title="${r(q.name)}">${r(q.name)}</span>
                              <button type="button" class="mac-icon-btn" style="width:18px;height:18px;" data-del-pfile="${r(q.id)}" title="X\xF3a t\u1EC7p">${u("x",10,2.2)}</button>
                            </div>`).join(""):'<div style="font-size:11px;color:var(--text-muted);padding:2px 4px;">Ch\u01B0a c\xF3 t\u1EC7p. Nh\u1EA5n n\xFAt t\u1EA3i l\xEAn \u0111\u1EC3 AI \u0111\u1ECDc & l\xE0m vi\u1EC7c.</div>':""}
                        </div>
                        ${l.length?l.map(q=>w(q,!0)).join(""):'<div style="font-size:11.5px;color:var(--text-muted);padding:4px 8px;">Ch\u01B0a c\xF3 chat con</div>'}
                      </div>`}
                  </div>`}).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 d\u1EF1 \xE1n. Nh\u1EA5n <b>+</b> \u0111\u1EC3 t\u1EA1o d\u1EF1 \xE1n & th\u01B0 m\u1EE5c t\u1EC7p ri\xEAng.</div>'}
            </div>

            <div class="sx-chat-pane-divider"></div>

            <!-- NG\u0102N 2: C\xC1C CU\u1ED8C TR\xD2 CHUY\u1EC6N (CHAT L\u1EBA) -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>C\xE1c cu\u1ED9c tr\xF2 chuy\u1EC7n (${h.length})</span>
              </div>
              ${h.length?h.map(t=>w(t,!1)).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 cu\u1ED9c tr\xF2 chuy\u1EC7n l\u1EBB n\xE0o.</div>'}
            </div>
          </div>

          <input type="file" id="projFolderUploadInput" multiple hidden />
        </aside>

        <section class="sx-chat-main">
          <div class="sx-chat-topbar">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;">
              <button type="button" class="mac-icon-btn" id="chatListToggle" title="Danh s\xE1ch h\u1ED9i tho\u1EA1i">${u("list",16,1.9)}</button>
              <b style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r(i?i.title:"ZEROXAI \u2014 by buitienthanhdev")}</b>
              ${i?d?`<span class="sx-ctx-banner" title="ZEROXAI \u0111ang tham chi\u1EBFu m\xF4 t\u1EA3 & t\u1EC7p c\u1EE7a d\u1EF1 \xE1n n\xE0y">${u("projects",12,2)} ${r(d.name)} \xB7 ${b.length} t\u1EC7p</span>`:'<span class="sx-ctx-banner standalone">Chat l\u1EBB \xB7 Kh\xF4ng tham chi\u1EBFu d\u1EF1 \xE1n</span>':""}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              ${i?`
                <select class="sx-composer-select" id="chatProjBind" aria-label="Chuy\u1EC3n d\u1EF1 \xE1n cho cu\u1ED9c tr\xF2 chuy\u1EC7n">
                  <option value="">\u2014 Chat l\u1EBB (khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n) \u2014</option>
                  ${c.map(t=>`<option value="${r(t.id)}" ${t.id===i.project_id?"selected":""}>D\u1EF1 \xE1n: ${r(t.name)}</option>`).join("")}
                </select>`:""}
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleSwarmSplit" title="M\u1EDF/\u0110\xF3ng kh\xF4ng gian l\xE0m vi\u1EC7c \u0110\u1ED9i Agent (Canvas \xB7 Browser \xB7 Code) ngay b\xEAn ph\u1EA3i" style="padding:4px 9px;font-size:11.5px;${this._swarmOpen?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${u("grid",13,2)} \u0110\u1ED9i Agent
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnOpenBrainStudio" title="Qu\u1EA3n l\xFD B\u1ED9 nh\u1EDB d\xE0i h\u1EA1n (Memory), Skill Studio v\xE0 L\u1ECBch t\u1EF1 \u0111\u1ED9ng" style="padding:4px 9px;font-size:11.5px;">
                ${u("sparkle",13,2)} Brain Studio
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleLiveStage" title="B\u1EADt/T\u1EAFt c\u1EEDa s\u1ED5 tr\u1EF1c quan & con tr\u1ECF AI con" style="padding:4px 9px;font-size:11.5px;${P.enabled?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${u("eye",13,2)} Live View
              </button>
              <span class="sx-ctx-banner" title="ZEROXAI \u0111\xE3 kh\xF3a c\u1ED1 \u0111\u1ECBnh m\xF4 h\xECnh qwen4:35b-a3b" style="font-size:11.5px;padding:4px 9px;">
                ${u("lock",12,2)} qwen4:35b-a3b
              </span>
            </div>
          </div>

          <div class="sx-chat-stream" id="chatStream">
            <div class="sx-chat-stream-inner">
              ${(X=i==null?void 0:i.messages)!=null&&X.length||this._pendingUserMsg?[...(i==null?void 0:i.messages)||[],...this._pendingUserMsg?[this._pendingUserMsg]:[]].map(t=>{var dt,ht,pt,ut;let l=t.error?r(t.error):t.role==="assistant"?D(t.content):r((t.content||"").trim()),p=(dt=t.attachments)!=null&&dt.length?`<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">${t.attachments.map(y=>`<span class="sx-attach-chip">${u("file",12,2)} ${r(y.name)}</span>`).join("")}</div>`:"",C=(ht=t.execution_steps)!=null&&ht.length?`<div class="sx-exec-steps">${t.execution_steps.map(y=>`<div class="sx-exec-step">${u("check",13,2.4)}<span>${r(y)}</span></div>`).join("")}</div>`:"",E=(pt=t.artifacts)!=null&&pt.length?`<div class="sx-artifacts">${t.artifacts.map(y=>`
                      <div class="sx-artifact-card">
                        ${y.kind==="image"?`<a href="${r(y.url)}" target="_blank" rel="noopener"><img class="sx-artifact-img" src="${r(y.url)}" alt="${r(y.name)}" loading="lazy" /></a>`:""}
                        ${y.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(y.name||"")?`<audio controls src="${r(y.url)}" style="width:100%;height:34px;margin-bottom:6px;"></audio>`:""}
                        <div class="sx-artifact-meta">
                          <div style="min-width:0;">
                            <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r(y.name)}</b>
                            <small>${y.width&&y.height?`${y.width} \xD7 ${y.height} px \xB7 `:""}${r(y.source||"ZEROXAI")}</small>
                          </div>
                          <div style="display:flex;gap:6px;flex-shrink:0;">
                            <a class="btn btn-primary btn-sm" href="${r(y.url)}?download=1" download="${r(y.name)}">${u("download",13,2)} T\u1EA3i v\u1EC1</a>
                            <a class="btn btn-secondary btn-sm" href="${r(y.url)}" target="_blank" rel="noopener">${u("eye",13,2)} Xem</a>
                          </div>
                        </div>
                      </div>`).join("")}</div>`:"",q=(()=>{let y=t.live_job;if(!y)return"";let L=this._liveJobStates[y.id]||{status:"queued",progress:0,message:"\u0110ang kh\u1EDFi t\u1EA1o t\xE1c v\u1EE5\u2026"};if(L.status==="completed")return`
                      <div class="sx-artifacts">
                        <div class="sx-artifact-card">
                          ${y.type==="video"?`<video class="sx-artifact-img" src="${r(y.result_url)}" controls playsinline></video>`:""}
                          <div class="sx-artifact-meta">
                            <div style="min-width:0;">
                              <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r(y.filename||"result.mp4")}</b>
                              <small>Ho\xE0n t\u1EA5t 100% \xB7 ${r(y.module_name)} (ZEROXAI)</small>
                            </div>
                            <div style="display:flex;gap:6px;flex-shrink:0;">
                              <a class="btn btn-primary btn-sm" href="${r(y.result_url)}?download=1" download="${r(y.filename||"result.mp4")}">${u("download",13,2)} T\u1EA3i v\u1EC1</a>
                              <a class="btn btn-secondary btn-sm" href="${r(y.result_url)}" target="_blank" rel="noopener">${u("eye",13,2)} Xem</a>
                            </div>
                          </div>
                        </div>
                      </div>`;if(L.status==="failed"||L.status==="cancelled")return`<div class="sx-job-card" style="border-color:rgba(217,72,72,0.4);"><div style="color:var(--status-error);font-weight:600;font-size:13px;">T\xE1c v\u1EE5 ${r(y.module_name)} th\u1EA5t b\u1EA1i: ${r(L.error_message||L.message||L.status)}</div></div>`;let Z=typeof L.progress=="number"?L.progress<=1?Math.round(L.progress*100):Math.round(L.progress):0,F=Math.max(0,Math.min(100,Z)),bt=L.eta_s?` \xB7 c\xF2n ~${Math.round(L.eta_s)}s`:"";return`
                    <div class="sx-job-card">
                      <div class="sx-job-card-head">
                        <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                          ${r(y.module_name)} <span class="mac-working-dots"><i></i><i></i><i></i></span>
                        </span>
                        <span class="sx-job-pct">${F}%</span>
                      </div>
                      <div class="sx-job-bar"><div class="sx-job-bar-fill ${F===0?"indeterminate":""}" style="${F>0?`width:${F}%`:""}"></div></div>
                      <div class="sx-job-foot">
                        <span>${r(L.message||L.stage||"\u0110ang x\u1EED l\xFD\u2026")}${bt}</span>
                        <button type="button" class="btn btn-secondary btn-sm" data-open-tool="${r(y.route)}" style="padding:3px 9px;font-size:11.5px;">${u("arrow",12,2)} M\u1EDF ${r(y.module_name)}</button>
                      </div>
                    </div>`})(),yt=t.role==="assistant"&&t.experience_id?`<div class="sx-rate" style="display:flex;gap:4px;margin-top:4px;opacity:.75;">${[[1,"\u{1F44D}","Tr\u1EA3 l\u1EDDi t\u1ED1t"],[-1,"\u{1F44E}","Ch\u01B0a t\u1ED1t \u2014 AI s\u1EBD r\xFAt kinh nghi\u1EC7m"]].map(([y,L,Z])=>`<button type="button" class="mac-btn mac-btn-ghost" data-rate-msg="${r(t.experience_id)}" data-rating="${y}" title="${Z}" style="font-size:12.5px;padding:2px 7px;${t.rating===y?"background:var(--bg-surface-secondary);opacity:1;":""}">${L}</button>`).join("")}</div>`:"";return`<div class="sx-msg sx-msg-${t.role}">${C}<div class="sx-bubble ${t.error?"sx-msg-error":""}">${l}${p}</div>${q}${E}${(ut=t.suggested_tools)!=null&&ut.length?`<div class="sx-tool-recs">${t.suggested_tools.map(y=>`<button type="button" class="sx-tool-pill" data-open-tool="${r(y.route)}">${u("arrow",13,2)} M\u1EDF ${r(y.name)}</button>`).join("")}</div>`:""}${yt}</div>`}).join(""):`
                <div style="text-align:center;padding:56px 16px;color:var(--text-secondary);">
                  <div style="margin-bottom:10px;color:var(--accent-primary);">${u("spark",28,1.8)}</div>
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
                      ${this._sendingTarget?`<button type="button" class="btn btn-secondary btn-sm" data-open-tool="${r(this._sendingTarget.route)}" style="padding:3px 9px;font-size:11.5px;">${u("arrow",12,2)} M\u1EDF ${r(this._sendingTarget.name)}</button>`:""}
                    </div>
                    <div class="sx-thinking-steps">
                      ${(this._liveSteps.length?this._liveSteps:[{label:"\u0110ang ph\xE2n t\xEDch y\xEAu c\u1EA7u\u2026",status:"active"}]).map(t=>`
                        <div class="sx-tstep ${t.status==="done"?"done":t.status==="active"?"active":""}">
                          <span class="sx-tstep-dot"></span>
                          <span>${r(t.label)}${t.status==="active"?"\u2026":""}</span>
                        </div>`).join("")}
                    </div>
                    <div class="sx-stream-live" id="chatStreamLive" style="display:${this._streamText?"block":"none"};margin-top:10px;">${this._streamText?D(this._streamText)+'<span class="sx-stream-caret">\u258D</span>':""}</div>
                  </div>
                </div>`:""}
              ${_?`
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
              <textarea id="chatInput" aria-label="Nh\u1EAFn cho ZEROXAI" placeholder="${d?`Nh\u1EAFn cho ZEROXAI trong d\u1EF1 \xE1n ${r(d.name)}\u2026`:"Nh\u1EAFn cho ZEROXAI\u2026"}" rows="2" ${this._sending||_?"disabled":""}></textarea>
              <div class="sx-composer-attachments" id="chatAttachList"></div>
              <div class="sx-composer-bar">
                <div class="sx-composer-tools">
                  <input type="file" id="chatFileInput" multiple hidden />
                  <button type="button" class="mac-icon-btn" id="chatAttachBtn" title="\u0110\xEDnh k\xE8m t\u1EC7p">${u("paperclip",16,1.9)}</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="chatSwarmModeBtn" title="B\u1EADt \u0111\u1EC3 giao m\u1EE5c ti\xEAu cho c\u1EA3 \u0111\u1ED9i Multi-Agent (Canvas \xB7 Browser \xB7 Code)" style="padding:4px 9px;font-size:11.5px;${this._swarmMode?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                    \u26A1 Ch\u1EBF \u0111\u1ED9 \u0110\u1ED9i Agent
                  </button>
                  <select id="chatExpertSel" class="sx-composer-select" title="Chuy\xEAn gia \u0111\u1EA3m nh\u1EADn c\xE2u tr\u1EA3 l\u1EDDi (T\u1EF1 \u0111\u1ED9ng = ZEROXAI t\u1EF1 ch\u1ECDn theo c\xE2u h\u1ECFi)">
                    <option value="">\u{1F9ED} Chuy\xEAn gia: T\u1EF1 \u0111\u1ED9ng</option>
                    ${(m.experts||[]).map(t=>`<option value="${r(t.slug)}" ${t.slug===this._expert?"selected":""}>${r(t.emoji)} ${r(t.name_vi)}</option>`).join("")}
                  </select>
                </div>
                ${this._sending?'<button type="button" class="sx-stop-btn" id="chatStopBtn" title="D\u1EEBng t\u1EA1o ph\u1EA3n h\u1ED3i">\u25A0 D\u1EEBng</button>':`<button type="submit" class="sx-send-btn" title="G\u1EEDi">${u("arrowUp",16,2.2)}</button>`}
              </div>
            </form>
          </div>
        </section>

        ${this._swarmOpen?'<aside class="sw-split-col" id="chatSwarmMount" aria-label="Kh\xF4ng gian l\xE0m vi\u1EC7c Multi-Agent"></aside>':'<aside class="ag-stage-col" id="agStageMount" aria-label="C\u1EEDa s\u1ED5 AI con tr\u1EF1c ti\u1EBFp"></aside>'}
      </div>
    `,this._swarmOpen){this._swarm||(this._swarm=new W({compact:!0}));let t=a.querySelector("#chatSwarmMount");t&&(this._swarm.hostEl=t,!this._swarm.run&&!this._swarm.runs.length?this._swarm.loadRuns():this._swarm.render())}else P.attach(a.querySelector("#agStageMount"));(J=a.querySelector("#btnToggleSwarmSplit"))==null||J.addEventListener("click",()=>{this._swarmOpen=!this._swarmOpen,this._draw(a)}),(V=a.querySelector("#chatSwarmModeBtn"))==null||V.addEventListener("click",()=>{this._swarmMode=!this._swarmMode,this._swarmMode&&(this._swarmOpen=!0),this._draw(a)}),(G=a.querySelector("#btnOpenBrainStudio"))==null||G.addEventListener("click",()=>{vt.open("memory")}),(Q=a.querySelector("#btnToggleLiveStage"))==null||Q.addEventListener("click",()=>{P.setEnabled(!P.enabled),this._draw(a)}),(Y=a.querySelector("#btnNewStandaloneConv"))==null||Y.addEventListener("click",async()=>{let t=await m.createConversation({project_id:null});this._activeId=t.id,this._draw(a)}),(tt=a.querySelector("#btnQuickNewProject"))==null||tt.addEventListener("click",async()=>{let t=window.prompt("Nh\u1EADp t\xEAn d\u1EF1 \xE1n m\u1EDBi:");if(!t||!t.trim())return;let l=await m.createProject({name:t.trim()});this._expandedFileFolders.add(l.id),M.setActiveProject(l.id),$.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o d\u1EF1 \xE1n "${l.name}"`,type:"success"}),this._draw(a)}),a.querySelectorAll("[data-toggle-proj]").forEach(t=>{t.addEventListener("click",l=>{if(l.target.closest("button"))return;let p=t.dataset.toggleProj;this._collapsedProjects.has(p)?this._collapsedProjects.delete(p):this._collapsedProjects.add(p),this._draw(a)})}),a.querySelectorAll("[data-new-proj-chat]").forEach(t=>{t.addEventListener("click",async l=>{l.stopPropagation();let p=t.dataset.newProjChat,C=c.find(q=>q.id===p),E=await m.createConversation({title:`Chat \xB7 ${(C==null?void 0:C.name)||"D\u1EF1 \xE1n"}`,project_id:p});this._collapsedProjects.delete(p),this._activeId=E.id,this._draw(a)})}),a.querySelectorAll("[data-toggle-pfiles]").forEach(t=>{t.addEventListener("click",l=>{if(l.target.closest("button"))return;let p=t.dataset.togglePfiles;this._expandedFileFolders.has(p)?this._expandedFileFolders.delete(p):this._expandedFileFolders.add(p),this._draw(a)})});let g=a.querySelector("#projFolderUploadInput"),v=null;a.querySelectorAll("[data-upload-pfile]").forEach(t=>{t.addEventListener("click",l=>{l.stopPropagation(),v=t.dataset.uploadPfile,g==null||g.click()})}),g==null||g.addEventListener("change",async()=>{if(v){for(let t of Array.from(g.files||[]))try{await m.uploadFile(t,{project_id:v,source:"Project Folder"}),this._expandedFileFolders.add(v),$.emit("toast:show",{message:`\u0110\xE3 th\xEAm t\u1EC7p "${t.name}" v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n`,type:"success"})}catch(l){$.emit("toast:show",{message:l.message,type:"error"})}g.value=""}}),a.querySelectorAll("[data-inspect-pfile]").forEach(t=>{t.addEventListener("click",l=>{if(l.target.closest("button"))return;let p=o.find(C=>C.id===t.dataset.inspectPfile);p&&(M.setInspectorContext({type:"file",file:p}),M.toggleInspector(!0))})}),a.querySelectorAll("[data-del-pfile]").forEach(t=>{t.addEventListener("click",async l=>{l.stopPropagation(),await m.deleteFile(t.dataset.delPfile),$.emit("toast:show",{message:"\u0110\xE3 x\xF3a t\u1EC7p kh\u1ECFi d\u1EF1 \xE1n",type:"info"})})});let j=a.querySelector("#chatSearchInput");j==null||j.addEventListener("input",()=>{this._search=j.value;let t=j.selectionStart;this._draw(a);let l=a.querySelector("#chatSearchInput");l&&(l.focus(),l.setSelectionRange(t,t))}),a.querySelectorAll(".sx-conv-item").forEach(t=>{t.addEventListener("click",l=>{l.target.closest("button")||(this._activeId=t.dataset.convId,this._movingConvId=null,this._draw(a))})}),a.querySelectorAll("[data-eject-conv]").forEach(t=>{t.addEventListener("click",async l=>{l.stopPropagation(),await m.updateConversation(t.dataset.ejectConv,{project_id:null}),$.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB chat kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})})}),a.querySelectorAll("[data-move-conv]").forEach(t=>{t.addEventListener("click",l=>{l.stopPropagation(),this._movingConvId=this._movingConvId===t.dataset.moveConv?null:t.dataset.moveConv,this._draw(a)})}),a.querySelectorAll("[data-move-select]").forEach(t=>{t.addEventListener("change",async()=>{let l=t.value;if(!l)return;let p=c.find(C=>C.id===l);await m.updateConversation(t.dataset.moveSelect,{project_id:l}),this._movingConvId=null,this._collapsedProjects.delete(l),$.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a chat v\xE0o d\u1EF1 \xE1n "${(p==null?void 0:p.name)||""}" \u2014 ZEROXAI \u0111\xE3 nh\u1EADn ng\u1EEF c\u1EA3nh & t\u1EC7p d\u1EF1 \xE1n`,type:"success"})})}),(et=a.querySelector("[data-move-cancel]"))==null||et.addEventListener("click",()=>{this._movingConvId=null,this._draw(a)}),a.querySelectorAll("[data-rename-conv]").forEach(t=>{t.addEventListener("click",async()=>{let l=e.find(C=>C.id===t.dataset.renameConv);if(!l)return;let p=window.prompt("\u0110\u1ED5i t\xEAn cu\u1ED9c tr\xF2 chuy\u1EC7n:",l.title);p&&p.trim()&&await m.updateConversation(l.id,{title:p.trim()})})}),a.querySelectorAll("[data-del-conv]").forEach(t=>{t.addEventListener("click",async()=>{var l;await m.deleteConversation(t.dataset.delConv),this._activeId===t.dataset.delConv&&(this._activeId=((l=m.conversations[0])==null?void 0:l.id)||null),this._draw(a)})}),(st=a.querySelector("#chatListToggle"))==null||st.addEventListener("click",()=>{var t;(t=a.querySelector("#chatListCol"))==null||t.classList.toggle("open-mobile")}),(it=a.querySelector("#chatProjBind"))==null||it.addEventListener("change",async t=>{if(!i)return;let l=t.target.value||null;if(await m.updateConversation(i.id,{project_id:l}),l){let p=c.find(C=>C.id===l);$.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a v\xE0o d\u1EF1 \xE1n "${(p==null?void 0:p.name)||""}" \u2014 ZEROXAI s\u1EBD tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n`,type:"success"})}else $.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})}),a.querySelectorAll("[data-open-tool]").forEach(t=>{t.addEventListener("click",()=>R.navigate(t.dataset.openTool))}),a.querySelectorAll("[data-rate-msg]").forEach(t=>{t.addEventListener("click",async()=>{let l=Number(t.dataset.rating),p=l<0&&window.prompt("C\xE2u tr\u1EA3 l\u1EDDi ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? AI s\u1EBD ghi nh\u1EDB \u0111\u1EC3 l\u1EA7n sau l\xE0m \u0111\xFAng h\u01A1n.")||"";try{let C=await fetch("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:t.dataset.rateMsg,rating:l,note:p})});if(!C.ok)throw new Error((await C.json().catch(()=>({}))).error||`HTTP ${C.status}`);t.parentElement.querySelectorAll("button").forEach(E=>{E.style.background=""}),t.style.background="var(--bg-surface-secondary)",$.emit("toast:show",{message:l>0?"\u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt kinh nghi\u1EC7m",type:"success"})}catch(C){$.emit("toast:show",{message:C.message,type:"error"})}})});let T=a.querySelector("#chatFileInput"),x=a.querySelector("#chatAttachList"),k=a.querySelector("#chatComposer"),O=()=>{x&&(x.innerHTML=this._attachments.map((t,l)=>`
        <span class="sx-attach-chip">
          ${u("file",12,2)}
          <span>${r(t.name)}</span>
          <button type="button" data-rm-chat-att="${l}" aria-label="X\xF3a t\u1EC7p ${r(t.name)}" title="X\xF3a t\u1EC7p kh\u1ECFi khung chat" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-size:14px;line-height:1;opacity:0.75;">\xD7</button>
        </span>
      `).join(""),x.querySelectorAll("[data-rm-chat-att]").forEach(t=>{t.onclick=()=>{this._attachments.splice(Number(t.dataset.rmChatAtt),1),O()}}))},N=t=>{Array.from(t||[]).forEach(l=>{this._attachments.length<8&&this._attachments.push(l)}),O()};O(),(at=a.querySelector("#chatAttachBtn"))==null||at.addEventListener("click",()=>T==null?void 0:T.click()),T==null||T.addEventListener("change",()=>{N(T.files),T.value=""}),k==null||k.addEventListener("dragover",t=>{t.preventDefault(),k.classList.add("drag-over")}),k==null||k.addEventListener("dragleave",()=>k.classList.remove("drag-over")),k==null||k.addEventListener("drop",t=>{var l;t.preventDefault(),k.classList.remove("drag-over"),N((l=t.dataTransfer)==null?void 0:l.files)});let I=a.querySelector("#chatInput");I==null||I.addEventListener("paste",t=>{var p;let l=Array.from(((p=t.clipboardData)==null?void 0:p.files)||[]);l.length&&N(l)});let H=async()=>{let t=((I==null?void 0:I.value)||"").trim();if(!t&&!this._attachments.length)return;if(this._swarmMode&&t){I&&(I.value=""),this._swarmOpen=!0,this._swarm||(this._swarm=new W({compact:!0})),this._draw(a),await this._swarm.startRun({goal:t,projectId:(i==null?void 0:i.project_id)||null});return}let l=this._attachments.splice(0,this._attachments.length);O();let p=[];for(let C of l)if(m.isServerBacked())try{let E=await m.uploadFile(C,{project_id:(i==null?void 0:i.project_id)||null,source:"AI Chat"});p.push({id:E.id,name:E.name,url:E.url,kind:E.kind})}catch{p.push({name:C.name,kind:"file"})}else p.push({name:C.name,kind:"file"});await this._dispatchMessage(a,t,p)};(nt=a.querySelector("#chatStopBtn"))==null||nt.addEventListener("click",()=>{var t;(t=this._abortCtrl)==null||t.abort(),this._activeId&&m.cancelRun(this._activeId)}),(ot=a.querySelector("#chatBgStop"))==null||ot.addEventListener("click",async()=>{await m.cancelRun(this._activeId),$.emit("toast:show",{message:"\u0110\xE3 y\xEAu c\u1EA7u d\u1EEBng, ZEROXAI s\u1EBD d\u1EEBng sau b\u01B0\u1EDBc \u0111ang ch\u1EA1y",type:"info"})}),_&&!this._bgPoll&&(this._bgPoll=setInterval(async()=>{await m.refreshConversations(),(m.runningIds||[]).length||(clearInterval(this._bgPoll),this._bgPoll=null)},4e3)),(lt=a.querySelector("#chatExpertSel"))==null||lt.addEventListener("change",t=>{this._expert=t.target.value}),m.experts||m.loadExperts().then(()=>{var t;((t=R.currentModule)==null?void 0:t.id)==="chat"&&this._draw(a)}),(rt=a.querySelector("#chatComposer"))==null||rt.addEventListener("submit",t=>{t.preventDefault(),H()}),I==null||I.addEventListener("keydown",t=>{t.key==="Enter"&&!t.shiftKey&&(t.preventDefault(),H())});let B=a.querySelector("#chatStream");B&&(B.scrollTop=B.scrollHeight),(ct=i==null?void 0:i.messages)!=null&&ct.length&&i.messages.forEach(t=>{t.live_job&&this._ensureLiveJobPoll(a,t.live_job)})},unmount(a){document.body.classList.remove("route-chat"),this._unsub&&this._unsub(),this._unsub=null,Object.values(this._liveJobTimers).forEach(clearInterval),this._liveJobTimers={},this._bgPoll&&clearInterval(this._bgPoll),this._bgPoll=null,this._swarm&&(this._swarm.unmount(),this._swarm=null),a&&(a.innerHTML="")}};export{Mt as chatModule};
