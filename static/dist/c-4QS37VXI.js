import{a as Q}from"./c-B7CCVMWI.js";import{a as b}from"./c-OYXBYBGY.js";import"./c-4KIUYI4S.js";import{a as N,b as B}from"./c-BUFCSN43.js";import"./c-EXE2CDWE.js";import{a as w}from"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as _}from"./c-UDTOIZFL.js";var j=n=>String(n||"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]),Et="zeroxai_live_stage_v1",Y=class{constructor(){this.enabled=localStorage.getItem(Et)!=="0",this.windows=new Map,this.hostEl=null,this._timers=new Map,this._jobPolls=new Map}setEnabled(t){this.enabled=!!t,localStorage.setItem(Et,this.enabled?"1":"0"),this.render()}attach(t){this.hostEl=t,this.render()}clear(){this._timers.forEach(t=>t.forEach(clearTimeout)),this._timers.clear(),this._jobPolls.forEach(t=>clearInterval(t)),this._jobPolls.clear(),this.windows.clear(),this.render()}openWindow(t){let s=t.id||`win_${Date.now()}`,r=t.args&&Object.keys(t.args).length?Object.entries(t.args).filter(([,i])=>i!=null&&i!=="").map(([i,l])=>`${i}: ${typeof l=="object"?JSON.stringify(l):l}`).join(" \xB7 ").slice(0,96):"T\u1EF1 \u0111\u1ED9ng theo ng\u1EEF c\u1EA3nh";this.windows.set(s,{id:s,module_id:t.module_id||"chat",name:t.name||"ZEROXAI Agent",color:t.color||"#2463EB",route:t.route||"/",tool:t.tool||"",argsText:r,step:t.step||1,total:t.total||1,status:"running",activeSlot:"input",cursorLabel:"Kh\u1EDFi \u0111\u1ED9ng\u2026",summary:"",outputPreview:"",artifacts:[],liveJob:null,livePct:null,liveMsg:"",baSplit:50,queueDelay:0}),this.render()}queueCursorAction(t){let s=this.windows.get(t.id);if(!s)return;let r=s.queueDelay;s.queueDelay+=340;let i=setTimeout(()=>{let c=this.windows.get(t.id);c&&(c.activeSlot=t.target||"run",c.cursorLabel=t.label||"",c.queueDelay=Math.max(0,c.queueDelay-340),this._moveCursorToSlot(t.id,c.activeSlot,c.cursorLabel,t.action==="click"||t.action==="process"))},r),l=this._timers.get(t.id)||[];l.push(i),this._timers.set(t.id,l)}addArtifact(t,s){let r=this.windows.get(t);!r||!s||(r.artifacts.push(s),this.render())}updateProgress(t,s){let r=this.windows.get(t);r&&(s!=null&&s.live_job&&(r.liveJob=s.live_job,this._startJobPoll(t,s.live_job)),typeof(s==null?void 0:s.progress)=="number"&&(r.livePct=s.progress),s!=null&&s.message&&(r.liveMsg=s.message),this.render())}_startJobPoll(t,s){if(!(s!=null&&s.poll_url)||this._jobPolls.has(t))return;let r=async()=>{let i=this.windows.get(t);if(!i){clearInterval(this._jobPolls.get(t)),this._jobPolls.delete(t);return}try{let l=await fetch(s.poll_url);if(!l.ok)return;let c=await l.json(),o=c.job||c;i.livePct=Math.round(Number(o.progress||0)),i.liveMsg=o.message||o.stage||o.status||"",o.status==="completed"?(i.status="done",i.livePct=100,clearInterval(this._jobPolls.get(t)),this._jobPolls.delete(t)):(o.status==="failed"||o.status==="cancelled")&&(i.status="error",clearInterval(this._jobPolls.get(t)),this._jobPolls.delete(t)),this.render()}catch{}};r(),this._jobPolls.set(t,setInterval(r,1600))}finishWindow(t){let s=this.windows.get(t.id);if(s){if(t.live_job){s.liveJob=t.live_job,s.status="running",s.summary=t.summary||"",s.activeSlot="run",s.cursorLabel="\u0110ang x\u1EED l\xFD GPU\u2026",this._startJobPoll(t.id,t.live_job),this.render();return}s.status=t.ok?"done":"error",s.summary=t.summary||"",s.outputPreview=t.output_preview||"",s.activeSlot="output",s.cursorLabel=t.ok?"Ho\xE0n t\u1EA5t":"L\u1ED7i",this.render()}}_moveCursorToSlot(t,s,r,i){if(!this.hostEl)return;let l=this.hostEl.querySelector(`[data-ag-win="${CSS.escape(t)}"]`);if(!l)return;let c=l.querySelector(".ag-win-body"),o=l.querySelector(`[data-slot="${CSS.escape(s)}"]`),d=l.querySelector(".ag-cursor");if(!c||!o||!d)return;l.querySelectorAll("[data-slot]").forEach(x=>x.classList.toggle("ag-slot-active",x===o));let a=d.querySelector(".ag-cursor-label");a&&r&&(a.textContent=r);let m=c.getBoundingClientRect(),y=o.getBoundingClientRect(),u=Math.min(d.offsetWidth||185,m.width-16),S=Math.max(10,m.width-u-10),k=Math.max(10,Math.min(S,y.left-m.left+Math.min(y.width*.35,72))),f=Math.max(10,y.top-m.top+y.height*.45);d.style.transform=`translate3d(${Math.round(k)}px, ${Math.round(f)}px, 0)`,i&&(d.classList.remove("clicking"),d.offsetWidth,d.classList.add("clicking"))}_renderArtifact(t,s){var r;if(s.kind==="image"&&s.before_url){let i=(r=t.baSplit)!=null?r:50;return`
        <div class="ag-ba-wrap" data-ba-win="${j(t.id)}">
          <img class="ag-ba-img" src="${j(s.url)}" alt="Sau" />
          <div class="ag-ba-before" style="clip-path:inset(0 ${100-i}% 0 0);">
            <img class="ag-ba-img" src="${j(s.before_url)}" alt="Tr\u01B0\u1EDBc" />
          </div>
          <div class="ag-ba-line" style="left:${i}%;"></div>
          <span class="ag-ba-tag left">Tr\u01B0\u1EDBc</span>
          <span class="ag-ba-tag right">Sau</span>
          <input type="range" class="ag-ba-range" min="0" max="100" value="${i}" data-ba-slider="${j(t.id)}" aria-label="So s\xE1nh tr\u01B0\u1EDBc v\xE0 sau" />
        </div>`}return s.kind==="image"?`<div class="ag-mini-art"><img src="${j(s.url)}" alt="${j(s.name)}" /><span>${j(s.name)}</span></div>`:s.kind==="audio"||/\.(wav|mp3|ogg|m4a)$/i.test(s.name||"")?`
        <div class="ag-mini-art" style="flex-direction:column;align-items:stretch;">
          <span style="font-size:11px;font-weight:600;">${j(s.name)}</span>
          <audio controls src="${j(s.url)}" style="width:100%;height:28px;"></audio>
        </div>`:`<div class="ag-mini-art"><a href="${j(s.url)}" target="_blank" rel="noopener" style="color:var(--accent-blue);text-decoration:none;">${j(s.name)}</a></div>`}render(){var s;if(!this.hostEl)return;if(!this.enabled||!this.windows.size){this.hostEl.style.display="none",this.hostEl.innerHTML="";return}this.hostEl.style.display="flex";let t=Array.from(this.windows.values());this.hostEl.innerHTML=`
      <div class="ag-stage-head">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;">
          ${_("grid",14,2)} Live Agent Windows (${t.length})
        </span>
        <button type="button" class="mac-icon-btn" id="agStageClear" style="width:24px;height:24px;" title="\u0110\xF3ng t\u1EA5t c\u1EA3 c\u1EEDa s\u1ED5 AI">
          ${_("x",13,2)}
        </button>
      </div>
      <div class="ag-stage-list">
        ${t.map(r=>`
          <div class="ag-win ${r.status}" data-ag-win="${j(r.id)}" style="--ag-color:${j(r.color)};">
            <div class="ag-win-bar">
              <div class="ag-win-dots">
                <span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span>
              </div>
              <div class="ag-win-title">
                <span class="ag-badge-dot"></span>
                <span>${j(r.name)}</span>
                <span class="ag-win-step">${r.step}/${r.total}</span>
              </div>
              <div class="ag-win-actions">
                <button type="button" class="ag-win-btn" data-ag-open="${j(r.route)}" title="M\u1EDF to\xE0n m\xE0n h\xECnh ${j(r.name)}">${_("external",12,2)}</button>
                <button type="button" class="ag-win-btn" data-ag-close="${j(r.id)}" title="\u0110\xF3ng c\u1EEDa s\u1ED5">${_("x",12,2)}</button>
              </div>
            </div>

            <div class="ag-win-body">
              <div class="ag-slot ${r.activeSlot==="input"?"ag-slot-active":""}" data-slot="input">
                <small>01 \xB7 \u0110\u1EA6U V\xC0O</small>
                <div>${j(r.tool)}</div>
              </div>
              <div class="ag-slot ${r.activeSlot==="config"?"ag-slot-active":""}" data-slot="config">
                <small>02 \xB7 THAM S\u1ED0</small>
                <div>${j(r.argsText)}</div>
              </div>
              <div class="ag-slot ${r.activeSlot==="run"?"ag-slot-active":""}" data-slot="run">
                <small style="display:flex;justify-content:space-between;">
                  <span>03 \xB7 TH\u1EF0C THI</span>
                  ${r.livePct!==null?`<span class="ag-live-pct">${r.livePct}%</span>`:""}
                </small>
                ${r.livePct!==null?`<div class="ag-run-bar"><div class="ag-run-fill real" style="width:${Math.max(4,Math.min(100,r.livePct))}%;"></div></div>
                     ${r.liveMsg?`<div style="font-size:10.5px;color:var(--text-tertiary);margin-top:3px;">${j(r.liveMsg)}</div>`:""}`:`<div class="ag-run-bar"><div class="ag-run-fill ${r.status==="running"?"running":"done"}"></div></div>`}
              </div>
              <div class="ag-slot ${r.activeSlot==="output"?"ag-slot-active":""}" data-slot="output">
                <small>04 \xB7 K\u1EBET QU\u1EA2</small>
                ${r.artifacts.length?r.artifacts.map(i=>this._renderArtifact(r,i)).join(""):`<div>${j(r.summary||r.outputPreview||(r.status==="running"?"\u0110ang ch\u1EDD k\u1EBFt qu\u1EA3\u2026":"\u2014"))}</div>`}
              </div>

              <!-- Virtual AI Cursor (pointer-events: none, GPU transform) -->
              <div class="ag-cursor ${r.status!=="running"?"idle":""}" aria-hidden="true">
                <svg class="ag-cursor-svg" width="18" height="18" viewBox="0 0 24 24" fill="var(--ag-color)" stroke="#FFFFFF" stroke-width="1.8">
                  <path d="M5 3l14 9-6.5 1.8L9.5 20 5 3z"/>
                </svg>
                <span class="ag-cursor-ripple"></span>
                <span class="ag-cursor-tag">
                  <b>${j(r.name)}</b>
                  <span class="ag-cursor-label">${j(r.cursorLabel)}</span>
                </span>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    `,(s=this.hostEl.querySelector("#agStageClear"))==null||s.addEventListener("click",()=>this.clear()),this.hostEl.querySelectorAll("[data-ag-open]").forEach(r=>{r.onclick=()=>B.navigate(r.dataset.agOpen)}),this.hostEl.querySelectorAll("[data-ag-close]").forEach(r=>{r.onclick=()=>{let i=r.dataset.agClose;this._jobPolls.has(i)&&(clearInterval(this._jobPolls.get(i)),this._jobPolls.delete(i)),this.windows.delete(i),this.render()}}),this.hostEl.querySelectorAll("[data-ba-slider]").forEach(r=>{r.addEventListener("input",()=>{let i=r.dataset.baSlider,l=Number(r.value),c=this.windows.get(i);c&&(c.baSplit=l);let o=r.closest(".ag-ba-wrap"),d=o==null?void 0:o.querySelector(".ag-ba-before"),a=o==null?void 0:o.querySelector(".ag-ba-line");d&&(d.style.clipPath=`inset(0 ${100-l}% 0 0)`),a&&(a.style.left=`${l}%`)})}),requestAnimationFrame(()=>{t.forEach(r=>this._moveCursorToSlot(r.id,r.activeSlot,r.cursorLabel,!1))})}},F=new Y;window.agentStage=F;var v=n=>String(n||"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]),Mt=["T2","T3","T4","T5","T6","T7","CN"];function Ut(n){return n.schedule_type==="interval"?`M\u1ED7i ${n.interval_minutes} ph\xFAt`:n.schedule_type==="weekly"?`${(n.weekdays||[0]).map(t=>Mt[t]).join(", ")} h\u1EB1ng tu\u1EA7n ${n.time_hhmm}`:n.schedule_type==="monthly"?`${Number(n.day_of_month)>=31?"Ng\xE0y cu\u1ED1i":`Ng\xE0y ${n.day_of_month||1}`} h\u1EB1ng th\xE1ng ${n.time_hhmm}`:`H\u1EB1ng ng\xE0y ${n.time_hhmm}`}async function C(n,t={}){let s=await fetch(n,t),r=await s.json().catch(()=>({}));if(!s.ok)throw new Error(r.error||`HTTP ${s.status}`);return r}var tt=class{constructor(){this._el=null,this._tab="memory",this._memories=[],this._skills=[],this._automations=[],this._watchers=[],this._recipes={builtin:[],saved:[]},this._lessons=[],this._exps=[],this._stats=null,this._loading=!1}async open(t="memory"){this._tab=t,this._el||(this._el=document.createElement("div"),this._el.className="zs-modal-backdrop",this._el.addEventListener("click",s=>{s.target===this._el&&this.close()}),document.body.appendChild(this._el)),this._render(),await this._loadCurrent()}close(){this._el&&(this._el.remove(),this._el=null)}async _loadCurrent(){this._loading=!0,this._render();try{if(this._tab==="memory"){let t=await C("/api/workspace/memory");this._memories=t.memories||[]}else if(this._tab==="brain"){let[t,s,r]=await Promise.all([C("/api/brain/stats"),C("/api/brain/lessons"),C("/api/brain/experiences?limit=40")]);this._stats=t,this._lessons=s.lessons||[],this._exps=r.experiences||[]}else if(this._tab==="skills"){let t=await C("/api/workspace/skills");this._skills=t.skills||[]}else if(this._tab==="recipes")this._recipes=await b.loadRecipes(!0);else if(this._tab==="watchers"){let t=await C("/api/workspace/watchers");this._watchers=t.watchers||[]}else if(this._tab==="analyses"){let t=await C("/api/workspace/analyses");this._analyses=t.analyses||[]}else if(this._tab==="goals"){let t=await C("/api/workspace/goals");this._goals=(t.goals||[]).filter(s=>s.status!=="cancelled")}else{let t=await C("/api/workspace/automations");this._automations=t.automations||[]}}catch(t){w.emit("toast:show",{message:t.message,type:"error"})}finally{this._loading=!1,this._render()}}_renderBody(){var s,r;if(this._loading)return'<div style="padding:28px;text-align:center;color:var(--text-muted);font-size:13px;">\u0110ang t\u1EA3i d\u1EEF li\u1EC7u\u2026</div>';if(this._tab==="memory")return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          ZEROXAI t\u1EF1 \u0111\u1ED9ng ghi nh\u1EDB khi b\u1EA1n nh\u1EAFn <em>"H\xE3y nh\u1EDB..."</em> ho\u1EB7c b\u1EA1n c\xF3 th\u1EC3 th\xEAm tr\u1EF1c ti\u1EBFp b\xEAn d\u01B0\u1EDBi. B\u1ED9 nh\u1EDB n\xE0y \u0111i theo b\u1EA1n \u1EDF m\u1ECDi cu\u1ED9c tr\xF2 chuy\u1EC7n.
        </div>
        <form id="zsMemForm" class="zs-form-row">
          <input class="zs-input" id="zsMemText" placeholder="V\xED d\u1EE5: C\xF4ng ty t\xF4i l\xE0 ABC, b\xE1o c\xE1o lu\xF4n d\xF9ng \u0111\u01A1n v\u1ECB VN\u0110 v\xE0 gi\u1ECDng v\u0103n s\xFAc t\xEDch\u2026" required />
          <button type="submit" class="mac-btn mac-btn-primary">L\u01B0u ghi nh\u1EDB</button>
        </form>
        ${this._memories.length?this._memories.map(i=>`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;">${v(i.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${i.source==="auto"?"AI t\u1EF1 ghi nh\u1EDB t\u1EEB h\u1ED9i tho\u1EA1i":i.source==="chat"?"T\u1EF1 h\u1ECDc t\u1EEB Chat":i.source==="tool"?"AI l\u01B0u theo y\xEAu c\u1EA7u":"Th\xEAm th\u1EE7 c\xF4ng"}</div>
            </div>
            <button type="button" class="mac-icon-btn" data-del-mem="${v(i.id)}" title="X\xF3a ghi nh\u1EDB">${_("trash",14,1.8)}</button>
          </div>
        `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c ghi nh\u1EDB n\xE0o.</div>'}
      `;if(this._tab==="brain"){let i=this._stats||{},l=i.experiences?Math.round(100*i.success/i.experiences):0,c=o=>new Date(o*1e3).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          M\u1ED7i l\u1EA7n ZEROXAI d\xF9ng c\xF4ng c\u1EE5 \u0111\u1EC1u \u0111\u01B0\u1EE3c ghi l\u1EA1i. Khi c\xF4ng c\u1EE5 l\u1ED7i ho\u1EB7c b\u1EA1n ch\u1EA5m \u{1F44E}, AI t\u1EF1 r\xFAt <b>b\xE0i h\u1ECDc</b>; tr\u01B0\u1EDBc m\u1ED7i vi\u1EC7c m\u1EDBi, c\xE1c b\xE0i h\u1ECDc li\xEAn quan \u0111\u01B0\u1EE3c n\u1EA1p v\xE0o \u0111\u1EC3 l\xE0m t\u1ED1t h\u01A1n. B\u1EA1n c\xF3 th\u1EC3 t\u1EF1 d\u1EA1y, s\u1EEDa, t\u1EAFt ho\u1EB7c x\xF3a b\xE0i h\u1ECDc.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="mac-badge">Kinh nghi\u1EC7m: <b>${i.experiences||0}</b></span>
          <span class="mac-badge mac-badge-green">Th\xE0nh c\xF4ng: <b>${l}%</b></span>
          <span class="mac-badge">\u{1F44D} ${i.thumbs_up||0} \xB7 \u{1F44E} ${i.thumbs_down||0}</span>
          <span class="mac-badge mac-badge-blue">B\xE0i h\u1ECDc: <b>${i.lessons_active||0}</b>/${i.lessons||0} \xB7 \u0111\xE3 d\xF9ng ${i.lesson_uses||0} l\u1EA7n</span>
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
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;" contenteditable="true" data-edit-lesson="${v(o.id)}" title="B\u1EA5m \u0111\u1EC3 s\u1EEDa, r\u1EDDi \xF4 \u0111\u1EC3 l\u01B0u">${v(o.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">
                ${o.tool?`${v(o.tool)} \xB7 `:""}${o.source==="manual"?"B\u1EA1n d\u1EA1y":o.source==="auto:feedback"?"H\u1ECDc t\u1EEB \u{1F44E}":"T\u1EF1 h\u1ECDc t\u1EEB l\u1ED7i"} \xB7 \u0111i\u1EC3m ${Number(o.score).toFixed(1)} \xB7 d\xF9ng ${o.uses} l\u1EA7n${o.has_vector?"":" \xB7 ch\u01B0a c\xF3 vector"}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-lesson="${v(o.id)}" data-next-en="${o.active?"0":"1"}" style="font-size:12px;padding:5px 9px;">${o.active?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-lesson="${v(o.id)}" title="X\xF3a b\xE0i h\u1ECDc">${_("trash",14,1.8)}</button>
            </div>
          </div>
        `).join(""):'<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 b\xE0i h\u1ECDc n\xE0o \u2014 AI s\u1EBD t\u1EF1 h\u1ECDc khi c\xF3 l\u1ED7i ho\u1EB7c khi b\u1EA1n ch\u1EA5m \u{1F44E}.</div>'}
        <strong style="font-size:13px;">L\u1EA7n ch\u1EA1y g\u1EA7n \u0111\xE2y</strong>
        ${this._exps.map(o=>`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;"><span class="mac-badge ${o.ok?"mac-badge-green":""}" style="font-size:10.5px;">${o.ok?"OK":"L\u1ED7i"}</span> <b>${v(o.tool)}</b> \xB7 ${c(o.created_at)} \xB7 ${(o.duration_ms/1e3).toFixed(1)}s</div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${v(o.prompt||o.summary||"")}</div>
              ${o.error?`<div style="font-size:11.5px;color:var(--color-danger,#d33);margin-top:2px;">${v(o.error.slice(0,200))}</div>`:""}
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${v(o.id)}" data-rating="1" style="font-size:13px;padding:4px 8px;${o.rating>0?"background:var(--bg-surface-secondary);":""}">\u{1F44D}</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${v(o.id)}" data-rating="-1" style="font-size:13px;padding:4px 8px;${o.rating<0?"background:var(--bg-surface-secondary);":""}">\u{1F44E}</button>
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
        ${this._skills.map(i=>{var l;return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;">
                <strong style="font-size:13.5px;">${v(i.name)}</strong>
                <span class="mac-badge ${i.enabled?"mac-badge-green":""}" style="font-size:10.5px;">${i.enabled?"\u0110ang b\u1EADt":"\u0110ang t\u1EAFt"}</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${v(i.description||i.instructions.slice(0,140))}</div>
              ${(l=i.triggers)!=null&&l.length?`<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">T\u1EEB kh\xF3a: ${v(i.triggers.join(", "))}</div>`:""}
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-sk="${v(i.id)}" data-next-en="${i.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${i.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-sk="${v(i.id)}" title="X\xF3a skill">${_("trash",14,1.8)}</button>
            </div>
          </div>
        `}).join("")}
      `;if(this._tab==="recipes"){let i=l=>`
        <div class="zs-card">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${v(l.emoji)} ${v(l.name)}</strong>
              <span class="mac-badge" style="font-size:10.5px;">${l.steps.length} b\u01B0\u1EDBc</span>
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${v(l.description)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${v(l.steps.join(" \u2192 "))} \xB7 ${v(l.hint||"")}</div>
          </div>
          ${l.saved?`<button type="button" class="mac-icon-btn" data-del-recipe="${v(l.slug)}" title="Xo\xE1 quy tr\xECnh">${_("trash",14,1.8)}</button>`:""}
        </div>`;return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Quy tr\xECnh n\u1ED1i nhi\u1EC1u Studio th\xE0nh m\u1ED9t l\u1EC7nh. Ch\u1ECDn \u1EDF \xF4 <b>\u{1F9E9} Quy tr\xECnh</b> c\u1EA1nh n\xFAt g\u1EEDi (ho\u1EB7c nh\u1EAFn t\u1EF1 nhi\xEAn, vd "l\xE0m bi\xEAn b\u1EA3n h\u1ECDp" k\xE8m file ghi \xE2m).
          Sau m\u1ED9t l\u01B0\u1EE3t ch\u1EA1y nhi\u1EC1u b\u01B0\u1EDBc \u01B0ng \xFD, b\u1EA5m <b>\u{1F9E9} L\u01B0u th\xE0nh quy tr\xECnh</b> d\u01B0\u1EDBi c\xE2u tr\u1EA3 l\u1EDDi \u0111\u1EC3 d\xF9ng l\u1EA1i.
        </div>
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">C\u1EE7a t\xF4i</div>
        ${this._recipes.saved.length?this._recipes.saved.map(i).join(""):'<div style="padding:10px;color:var(--text-muted);font-size:12.5px;">Ch\u01B0a l\u01B0u quy tr\xECnh n\xE0o.</div>'}
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">C\xF3 s\u1EB5n</div>
        ${this._recipes.builtin.map(i).join("")}
      `}if(this._tab==="watchers"){let i={page:"Trang web",news:"Tin t\u1EE9c",github:"GitHub",youtube:"YouTube",value:"Con s\u1ED1"},l={ok:["\u0110ang canh","mac-badge-green"],new:["Ch\u1EDD ghi m\u1ED1c","mac-badge-blue"],retrying:["\u0110ang th\u1EED l\u1EA1i",""],error:["L\u1ED7i",""]},c=d=>d?new Date(d).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}):"\u2014",o=d=>d%60===0?`${d/60} gi\u1EDD`:`${d} ph\xFAt`;return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Giao cho ZEROXAI canh m\u1ED9t ngu\u1ED3n l\xE2u d\xE0i \u2014 ch\u1EC9 b\xE1o (chu\xF4ng + cu\u1ED9c tr\xF2 chuy\u1EC7n \u201C[Theo d\xF5i] \u2026\u201D) khi c\xF3 thay \u0111\u1ED5i \u0111\xE1ng ch\xFA \xFD.
          C\xF3 th\u1EC3 nh\u1EAFn ngay trong chat, v\xED d\u1EE5: <em>\u201Cb\xE1o t\xF4i khi c\xF3 tin m\u1EDBi v\u1EC1 VinFast\u201D</em>, <em>\u201Ctheo d\xF5i https://\u2026 b\xE1o khi c\xF3 ch\u1EEF "tuy\u1EC3n k\u1EBF to\xE1n"\u201D</em>,
          <em>\u201Ctheo d\xF5i gi\xE1 v\xE0ng SJC \u1EDF https://\u2026 b\xE1o khi tr\xEAn 160 tri\u1EC7u\u201D</em>, <em>\u201Ctheo d\xF5i k\xEAnh https://youtube.com/@\u2026\u201D</em>.
        </div>
        <form id="zsWatchForm" class="zs-form-row">
          <input class="zs-input" id="zsWatchReq" placeholder="C\u1EA7n theo d\xF5i g\xEC? (vd: b\xE1o t\xF4i khi c\xF3 tin m\u1EDBi v\u1EC1 gi\xE1 \u0111i\u1EC7n)" required />
          <button type="submit" class="mac-btn mac-btn-primary">+ Giao theo d\xF5i</button>
        </form>
        ${this._watchers.length?this._watchers.map(d=>{let[a,m]=d.enabled?l[d.status]||l.new:["\u0110ang t\u1EAFt",""];return`
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;">${v(d.name)}</strong>
                <span class="mac-badge" style="font-size:10.5px;">${v(i[d.kind]||d.kind)} \xB7 m\u1ED7i ${o(d.interval_minutes)}</span>
                <span class="mac-badge ${m}" style="font-size:10.5px;">${a}</span>
                ${d.alerts?`<span class="mac-badge mac-badge-blue" style="font-size:10.5px;">\u{1F514} ${d.alerts} l\u1EA7n b\xE1o</span>`:""}
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;word-break:break-all;">${v(d.target)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">
                Ki\u1EC3m tra l\u1EA7n cu\u1ED1i: ${c(d.last_check_at)}${d.last_summary?` \u2014 ${v(d.last_summary)}`:""}
                ${d.last_error?`<br><span style="color:#e11d48;">L\u1ED7i: ${v(d.last_error)} (t\u1EF1 th\u1EED l\u1EA1i l\xFAc ${c(d.next_check_at)})</span>`:""}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-check-watch="${v(d.id)}" style="font-size:12px;padding:5px 9px;">Ki\u1EC3m tra ngay</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-watch="${v(d.id)}" data-next-en="${d.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${d.enabled?"T\u1EAFt":"B\u1EADt"}</button>
              <button type="button" class="mac-icon-btn" data-del-watch="${v(d.id)}" title="Xo\xE1 theo d\xF5i">${_("trash",14,1.8)}</button>
            </div>
          </div>`}).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 m\u1EE5c theo d\xF5i n\xE0o.</div>'}
      `}if(this._tab==="analyses"){let i=l=>new Date(l*1e3).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});return`
        <div style="font-size:12.5px;color:var(--text-secondary);">
          M\u1ED7i l\u1EA7n nh\u1EDD ZEROXAI ph\xE2n t\xEDch t\u1EC7p Excel/CSV trong chat (vd: <em>\u201Cdoanh thu theo v\xF9ng, v\u1EBD bi\u1EC3u \u0111\u1ED3 theo th\xE1ng\u201D</em>), k\u1EBFt qu\u1EA3 \u0111\u01B0\u1EE3c l\u01B0u \u1EDF \u0111\xE2y.
          Khi c\xF3 s\u1ED1 li\u1EC7u m\u1EDBi, t\u1EA3i t\u1EC7p <strong>c\xF9ng t\xEAn</strong> l\xEAn r\u1ED3i b\u1EA5m <strong>Ch\u1EA1y l\u1EA1i</strong>: ch\u1EA1y \u0111\xFAng \u0111o\u1EA1n m\xE3 c\u0169 (kh\xF4ng c\u1EA7n AI, ra s\u1ED1 ngay).
        </div>
        ${(s=this._analyses)!=null&&s.length?this._analyses.map(l=>{let c=(l.runs||[])[0]||{},o=(c.artifacts||[]).filter(a=>/\.png$/i.test(a.name||"")),d=(c.artifacts||[]).filter(a=>!/\.png$/i.test(a.name||""));return`
          <div class="zs-card" style="flex-direction:column;align-items:stretch;gap:6px;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong style="font-size:13.5px;flex:1;min-width:160px;">\u{1F4CA} ${v(l.title)}</strong>
              <span class="mac-badge" style="font-size:10.5px;">${v((l.files||[]).map(a=>a.name).join(", "))}</span>
              <span class="mac-badge" style="font-size:10.5px;">ch\u1EA1y ${c.ts?i(c.ts):"\u2014"}</span>
              <button type="button" class="mac-btn mac-btn-ghost" data-rerun-analysis="${v(l.id)}" style="font-size:12px;padding:5px 9px;">\u21BB Ch\u1EA1y l\u1EA1i</button>
              <button type="button" class="mac-icon-btn" data-del-analysis="${v(l.id)}" title="Xo\xE1">${_("trash",14,1.8)}</button>
            </div>
            ${o.length?`<div style="display:flex;gap:8px;overflow-x:auto;">${o.map(a=>`<a href="${v(a.url)}" target="_blank" rel="noopener"><img src="${v(a.url)}" alt="${v(a.name)}" loading="lazy" style="height:150px;border-radius:8px;border:1px solid var(--border-subtle);background:#fff;" /></a>`).join("")}</div>`:""}
            ${c.stdout?`<pre style="margin:0;max-height:200px;overflow:auto;padding:8px 10px;border-radius:8px;background:var(--bg-surface-secondary);font:11.5px/1.45 ui-monospace,Consolas,monospace;white-space:pre;">${v(c.stdout)}</pre>`:""}
            <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12px;">
              ${d.map(a=>`<a class="mac-btn mac-btn-ghost" href="${v(a.url)}${String(a.url).includes("?")?"&":"?"}download=1" download="${v(a.name)}" style="font-size:12px;padding:4px 9px;">\u2B07 ${v(a.name)}</a>`).join("")}
              <details style="flex-basis:100%;"><summary style="cursor:pointer;color:var(--text-muted);">C\xE2u h\u1ECFi & m\xE3 Python</summary>
                <div style="margin:4px 0;color:var(--text-secondary);">${v(l.question)}</div>
                <pre style="margin:0;max-height:240px;overflow:auto;padding:8px 10px;border-radius:8px;background:var(--bg-surface-secondary);font:11.5px/1.45 ui-monospace,Consolas,monospace;white-space:pre;">${v(l.code)}</pre>
              </details>
            </div>
          </div>`}).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 b\u1EA3ng ph\xE2n t\xEDch n\xE0o. \u0110\xEDnh k\xE8m t\u1EC7p Excel/CSV trong chat v\xE0 h\u1ECFi b\u1EB1ng l\u1EDDi \u0111\u1EC3 b\u1EAFt \u0111\u1EA7u.</div>'}
      `}if(this._tab==="goals"){let i={active:["\u0110ang ch\u1EA1y","mac-badge-green"],paused:["T\u1EA1m d\u1EEBng",""],done:["Ho\xE0n th\xE0nh","mac-badge-blue"]},l={todo:"\u2B1C",running:"\u23F3",done:"\u2705",skipped:"\u23ED\uFE0F",needs_approval:"\u26A0\uFE0F",error:"\u274C",blocked:"\u26D4"},c=o=>o?o.split("-").reverse().slice(0,2).join("/"):"\u2014";return`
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
        ${(r=this._goals)!=null&&r.length?this._goals.map(o=>{let[d,a]=o.progress||[0,0],[m,y]=i[o.status]||[o.status,""];return`
          <div class="zs-card" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong style="font-size:13.5px;flex:1;min-width:160px;">\u{1F3AF} ${v(o.title)}</strong>
              <span class="mac-badge ${y}" style="font-size:10.5px;">${m}</span>
              <span class="mac-badge" style="font-size:10.5px;">${d}/${a} b\u01B0\u1EDBc${o.deadline?` \xB7 h\u1EA1n ${c(o.deadline)}/${o.deadline.slice(0,4)}`:""}</span>
              ${o.next_auto&&o.status==="active"?`<button type="button" class="mac-btn mac-btn-ghost" data-run-goal="${v(o.id)}" style="font-size:12px;padding:5px 9px;">L\xE0m b\u01B0\u1EDBc ti\u1EBFp ngay</button>`:""}
              ${o.status!=="done"?`<button type="button" class="mac-btn mac-btn-ghost" data-pause-goal="${v(o.id)}" data-next="${o.status==="paused"?"active":"paused"}" style="font-size:12px;padding:5px 9px;">${o.status==="paused"?"Ch\u1EA1y ti\u1EBFp":"T\u1EA1m d\u1EEBng"}</button>`:""}
              <button type="button" class="mac-icon-btn" data-del-goal="${v(o.id)}" title="Xo\xE1 m\u1EE5c ti\xEAu">${_("trash",14,1.8)}</button>
            </div>
            <div style="height:6px;border-radius:4px;background:var(--bg-surface-secondary);margin:8px 0 6px;overflow:hidden;">
              <div style="height:100%;width:${a?Math.round(d/a*100):0}%;background:var(--accent-primary);"></div>
            </div>
            ${(o.steps||[]).map(u=>`
              <div style="display:flex;gap:8px;align-items:flex-start;font-size:12.5px;padding:3px 0;">
                <span title="${v(u.status)}">${l[u.status]||"\u2B1C"}</span>
                <div style="flex:1;min-width:0;">
                  <div><strong>${u.n}.</strong> ${u.kind==="auto"?"\u{1F916}":"\u{1F464}"} ${v(u.title)} <span style="color:var(--text-muted);">\xB7 h\u1EA1n ${c(u.due)}</span></div>
                  ${u.result?`<div style="color:var(--text-muted);font-size:11.5px;margin-top:2px;">${v(u.result)}</div>`:""}
                </div>
                ${u.status==="blocked"&&u.kind==="auto"?`<button type="button" class="mac-btn mac-btn-ghost" data-step-goal="${v(o.id)}" data-step="${v(u.id)}" data-done="0" style="font-size:11.5px;padding:3px 8px;">L\xE0m l\u1EA1i</button>`:""}
                ${u.status==="running"?"":`<button type="button" class="mac-btn mac-btn-ghost" data-step-goal="${v(o.id)}" data-step="${v(u.id)}" data-done="${["done","skipped"].includes(u.status)?"0":"1"}" style="font-size:11.5px;padding:3px 8px;">${["done","skipped"].includes(u.status)?"B\u1ECF \u0111\xE1nh d\u1EA5u":"\u0110\xE3 xong"}</button>`}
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
            ${(b.projects||[]).map(i=>`<option value="${v(i.id)}">${v(i.name)}</option>`).join("")}
          </select>
        </div>
        <div class="zs-form-row" id="zsAutoWeek" style="display:none;gap:10px;flex-wrap:wrap;font-size:12.5px;">
          ${Mt.map((i,l)=>`<label style="display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" value="${l}" ${l===0?"checked":""} /> ${i}</label>`).join("")}
        </div>
        <div class="zs-form-row" id="zsAutoMonth" style="display:none;align-items:center;gap:8px;font-size:12.5px;">
          Ng\xE0y <input class="zs-input" id="zsAutoDom" type="number" min="1" max="31" value="1" style="max-width:80px;" /> m\u1ED7i th\xE1ng (31 = ng\xE0y cu\u1ED1i th\xE1ng)
        </div>
        <textarea class="zs-textarea" id="zsAutoPrompt" placeholder="L\u1EC7nh giao cho ZEROXAI (vd: T\xECm ki\u1EBFm tr\xEAn m\u1EA1ng tin t\u1EE9c c\xF4ng ngh\u1EC7 AI m\u1EDBi nh\u1EA5t h\xF4m nay r\u1ED3i t\xF3m t\u1EAFt 5 \xFD ch\xEDnh)" required></textarea>
        <div style="display:flex;justify-content:flex-end;">
          <button type="submit" class="mac-btn mac-btn-primary">+ T\u1EA1o l\u1ECBch t\u1EF1 \u0111\u1ED9ng</button>
        </div>
      </form>
      ${this._automations.length?this._automations.map(i=>`
        <div class="zs-card">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${v(i.name)}</strong>
              <span class="mac-badge ${i.enabled?"mac-badge-blue":""}" style="font-size:10.5px;">
                ${v(Ut(i))}
              </span>
              ${i.last_status?`<span class="mac-badge ${i.last_status==="ok"?"mac-badge-green":""}" style="font-size:10.5px;">L\u1EA7n cu\u1ED1i: ${i.last_status==="ok"?"Th\xE0nh c\xF4ng":"L\u1ED7i"}</span>`:""}
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${v(i.prompt)}</div>
            ${i.last_summary?`<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">K\u1EBFt qu\u1EA3 g\u1EA7n nh\u1EA5t: ${v(i.last_summary)}</div>`:""}
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="mac-btn mac-btn-ghost" data-run-auto="${v(i.id)}" style="font-size:12px;padding:5px 9px;">Ch\u1EA1y ngay</button>
            <button type="button" class="mac-btn mac-btn-ghost" data-toggle-auto="${v(i.id)}" data-next-en="${i.enabled?"0":"1"}" style="font-size:12px;padding:5px 9px;">${i.enabled?"T\u1EAFt":"B\u1EADt"}</button>
            <button type="button" class="mac-icon-btn" data-del-auto="${v(i.id)}" title="X\xF3a l\u1ECBch">${_("trash",14,1.8)}</button>
          </div>
        </div>
      `).join(""):'<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 t\u1EF1 \u0111\u1ED9ng n\xE0o.</div>'}
    `}_render(){var t,s,r,i,l,c,o,d;this._el&&(this._el.innerHTML=`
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
              <button type="button" class="zs-tab ${this._tab==="analyses"?"active":""}" data-zs-tab="analyses">Ph\xE2n t\xEDch</button>
            </div>
          </div>
          <button type="button" class="mac-icon-btn" id="zsCloseBtn" title="\u0110\xF3ng">${_("x",15,2)}</button>
        </div>
        <div class="zs-modal-body">${this._renderBody()}</div>
      </div>
    `,(t=this._el.querySelector("#zsCloseBtn"))==null||t.addEventListener("click",()=>this.close()),this._el.querySelectorAll("[data-zs-tab]").forEach(a=>{a.addEventListener("click",()=>{this._tab=a.dataset.zsTab,this._loadCurrent()})}),(s=this._el.querySelector("#zsMemForm"))==null||s.addEventListener("submit",async a=>{var y,u;a.preventDefault();let m=(u=(y=this._el.querySelector("#zsMemText"))==null?void 0:y.value)==null?void 0:u.trim();if(m)try{await C("/api/workspace/memory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:m})}),w.emit("toast:show",{message:"\u0110\xE3 l\u01B0u v\xE0o ZEROXAI Memory",type:"success"}),await this._loadCurrent()}catch(S){w.emit("toast:show",{message:S.message,type:"error"})}}),this._el.querySelectorAll("[data-del-mem]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/workspace/memory/${encodeURIComponent(a.dataset.delMem)}`,{method:"DELETE"}),await this._loadCurrent()})}),(r=this._el.querySelector("#zsLessonForm"))==null||r.addEventListener("submit",async a=>{var u,S,k,f;a.preventDefault();let m=(S=(u=this._el.querySelector("#zsLessonText"))==null?void 0:u.value)==null?void 0:S.trim(),y=((f=(k=this._el.querySelector("#zsLessonTool"))==null?void 0:k.value)==null?void 0:f.trim())||"";if(m)try{await C("/api/brain/lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:m,tool:y})}),w.emit("toast:show",{message:"\u0110\xE3 d\u1EA1y AI b\xE0i h\u1ECDc m\u1EDBi",type:"success"}),await this._loadCurrent()}catch(x){w.emit("toast:show",{message:x.message,type:"error"})}}),this._el.querySelectorAll("[data-edit-lesson]").forEach(a=>{let m=a.textContent.trim();a.addEventListener("blur",async()=>{let y=a.textContent.trim();!y||y===m||await C(`/api/brain/lessons/${encodeURIComponent(a.dataset.editLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:y})}).then(()=>w.emit("toast:show",{message:"\u0110\xE3 s\u1EEDa b\xE0i h\u1ECDc",type:"success"})).catch(u=>w.emit("toast:show",{message:u.message,type:"error"}))})}),this._el.querySelectorAll("[data-toggle-lesson]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/brain/lessons/${encodeURIComponent(a.dataset.toggleLesson)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({active:a.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-lesson]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/brain/lessons/${encodeURIComponent(a.dataset.delLesson)}`,{method:"DELETE"}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-rate-exp]").forEach(a=>{a.addEventListener("click",async()=>{let m=Number(a.dataset.rating),y=m<0&&window.prompt("Ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? (AI s\u1EBD r\xFAt b\xE0i h\u1ECDc t\u1EEB g\xF3p \xFD n\xE0y)")||"";try{await C("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:a.dataset.rateExp,rating:m,note:y})}),w.emit("toast:show",{message:m>0?"C\u1EA3m \u01A1n! \u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt b\xE0i h\u1ECDc",type:"success"}),await this._loadCurrent()}catch(u){w.emit("toast:show",{message:u.message,type:"error"})}})}),(i=this._el.querySelector("#zsSkillForm"))==null||i.addEventListener("submit",async a=>{var k,f,x,I,T,M,L,A;a.preventDefault();let m=(f=(k=this._el.querySelector("#zsSkName"))==null?void 0:k.value)==null?void 0:f.trim(),y=((I=(x=this._el.querySelector("#zsSkTriggers"))==null?void 0:x.value)==null?void 0:I.trim())||"",u=((M=(T=this._el.querySelector("#zsSkDesc"))==null?void 0:T.value)==null?void 0:M.trim())||"",S=(A=(L=this._el.querySelector("#zsSkBody"))==null?void 0:L.value)==null?void 0:A.trim();if(!(!m||!S))try{await C("/api/workspace/skills",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:m,triggers:y,description:u,instructions:S})}),w.emit("toast:show",{message:`\u0110\xE3 l\u01B0u Skill "${m}"`,type:"success"}),await this._loadCurrent()}catch(H){w.emit("toast:show",{message:H.message,type:"error"})}}),this._el.querySelectorAll("[data-toggle-sk]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/workspace/skills/${encodeURIComponent(a.dataset.toggleSk)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:a.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-sk]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/workspace/skills/${encodeURIComponent(a.dataset.delSk)}`,{method:"DELETE"}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-recipe]").forEach(a=>{a.addEventListener("click",async()=>{await b.deleteRecipe(a.dataset.delRecipe),await this._loadCurrent()})}),(l=this._el.querySelector("#zsWatchForm"))==null||l.addEventListener("submit",async a=>{var y,u;a.preventDefault();let m=(u=(y=this._el.querySelector("#zsWatchReq"))==null?void 0:y.value)==null?void 0:u.trim();if(m)try{let S=await C("/api/workspace/watchers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({request:m})});w.emit("toast:show",{message:`\u0110\xE3 giao theo d\xF5i: ${S.description}`,type:"success"}),await this._loadCurrent()}catch(S){w.emit("toast:show",{message:S.message,type:"error"})}}),this._el.querySelectorAll("[data-check-watch]").forEach(a=>{a.addEventListener("click",async()=>{a.disabled=!0,a.textContent="\u0110ang ki\u1EC3m tra\u2026";try{let m=await fetch(`/api/workspace/watchers/${encodeURIComponent(a.dataset.checkWatch)}/check`,{method:"POST"}),y=await m.json().catch(()=>({}));y.ok?(w.emit("toast:show",{message:y.alerted?`C\xF3 thay \u0111\u1ED5i: ${y.summary} \u2014 \u0111\xE3 ghi v\xE0o Chat`:y.summary,type:"success"}),y.alerted&&b.loadAll().catch(()=>{})):w.emit("toast:show",{message:y.error||`L\u1ED7i ${m.status}`,type:"error"})}finally{await this._loadCurrent()}})}),this._el.querySelectorAll("[data-toggle-watch]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/workspace/watchers/${encodeURIComponent(a.dataset.toggleWatch)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:a.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-watch]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/workspace/watchers/${encodeURIComponent(a.dataset.delWatch)}`,{method:"DELETE"}),await this._loadCurrent()})}),(c=this._el.querySelector("#zsGoalForm"))==null||c.addEventListener("submit",async a=>{var S,k,f;a.preventDefault();let m=(k=(S=this._el.querySelector("#zsGoalReq"))==null?void 0:S.value)==null?void 0:k.trim(),y=((f=this._el.querySelector("#zsGoalDl"))==null?void 0:f.value)||null;if(!m)return;let u=this._el.querySelector("#zsGoalBtn");u&&(u.disabled=!0,u.textContent="\u0110ang l\u1EADp k\u1EBF ho\u1EA1ch\u2026");try{let x=await C("/api/workspace/goals",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({request:m,deadline:y})});w.emit("toast:show",{message:`\u0110\xE3 l\u1EADp k\u1EBF ho\u1EA1ch ${x.goal.steps.length} b\u01B0\u1EDBc cho \u201C${x.goal.title}\u201D`,type:"success"}),await this._loadCurrent()}catch(x){w.emit("toast:show",{message:x.message,type:"error"}),u&&(u.disabled=!1,u.textContent="+ Giao m\u1EE5c ti\xEAu")}}),this._el.querySelectorAll("[data-run-goal]").forEach(a=>{a.addEventListener("click",async()=>{a.disabled=!0;try{let m=await C(`/api/workspace/goals/${encodeURIComponent(a.dataset.runGoal)}/run`,{method:"POST"});w.emit("toast:show",{message:`\u0110ang l\xE0m b\u01B0\u1EDBc ${m.step}: ${m.title} \u2014 xong s\u1EBD b\xE1o \u1EDF chu\xF4ng`,type:"success"}),setTimeout(()=>this._tab==="goals"&&this._el&&this._loadCurrent(),1500)}catch(m){w.emit("toast:show",{message:m.message,type:"error"}),a.disabled=!1}})}),this._el.querySelectorAll("[data-pause-goal]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/workspace/goals/${encodeURIComponent(a.dataset.pauseGoal)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:a.dataset.next})}).catch(m=>w.emit("toast:show",{message:m.message,type:"error"})),await this._loadCurrent()})}),this._el.querySelectorAll("[data-rerun-analysis]").forEach(a=>{a.addEventListener("click",async()=>{a.disabled=!0,a.textContent="\u0110ang ch\u1EA1y\u2026";try{await C(`/api/workspace/analyses/${encodeURIComponent(a.dataset.rerunAnalysis)}/run`,{method:"POST"}),w.emit("toast:show",{message:"\u0110\xE3 ch\u1EA1y l\u1EA1i tr\xEAn s\u1ED1 li\u1EC7u m\u1EDBi nh\u1EA5t",type:"success"}),await this._loadCurrent()}catch(m){w.emit("toast:show",{message:m.message,type:"error"}),a.disabled=!1,a.textContent="\u21BB Ch\u1EA1y l\u1EA1i"}})}),this._el.querySelectorAll("[data-del-analysis]").forEach(a=>{a.addEventListener("click",async()=>{window.confirm("Xo\xE1 b\u1EA3ng ph\xE2n t\xEDch n\xE0y? C\xE1c t\u1EC7p bi\u1EC3u \u0111\u1ED3/Excel \u0111\xE3 t\u1EA1o v\u1EABn c\xF2n trong m\u1EE5c T\u1EC7p.")&&(await C(`/api/workspace/analyses/${encodeURIComponent(a.dataset.delAnalysis)}`,{method:"DELETE"}),await this._loadCurrent())})}),this._el.querySelectorAll("[data-del-goal]").forEach(a=>{a.addEventListener("click",async()=>{window.confirm("Xo\xE1 m\u1EE5c ti\xEAu n\xE0y? K\u1EBFt qu\u1EA3 c\xE1c b\u01B0\u1EDBc v\u1EABn c\xF2n trong cu\u1ED9c tr\xF2 chuy\u1EC7n c\u1EE7a m\u1EE5c ti\xEAu.")&&(await C(`/api/workspace/goals/${encodeURIComponent(a.dataset.delGoal)}`,{method:"DELETE"}),await this._loadCurrent())})}),this._el.querySelectorAll("[data-step-goal]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/workspace/goals/${encodeURIComponent(a.dataset.stepGoal)}/steps/${encodeURIComponent(a.dataset.step)}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({done:a.dataset.done==="1"})}).catch(m=>w.emit("toast:show",{message:m.message,type:"error"})),await this._loadCurrent()})}),(o=this._el.querySelector("#zsAutoType"))==null||o.addEventListener("change",a=>{let m=a.target.value;this._el.querySelector("#zsAutoWeek").style.display=m==="weekly"?"flex":"none",this._el.querySelector("#zsAutoMonth").style.display=m==="monthly"?"flex":"none";let y=this._el.querySelector("#zsAutoTime");y.placeholder=m==="interval"?"s\u1ED1 ph\xFAt":"08:00",m==="interval"&&y.value.includes(":")&&(y.value="60"),m!=="interval"&&!y.value.includes(":")&&(y.value="08:00")}),(d=this._el.querySelector("#zsAutoForm"))==null||d.addEventListener("submit",async a=>{var I,T,M,L,A,H,E,O,D;a.preventDefault();let m=(T=(I=this._el.querySelector("#zsAutoName"))==null?void 0:I.value)==null?void 0:T.trim(),y=((M=this._el.querySelector("#zsAutoType"))==null?void 0:M.value)||"daily",u=((A=(L=this._el.querySelector("#zsAutoTime"))==null?void 0:L.value)==null?void 0:A.trim())||"08:00",S=((H=this._el.querySelector("#zsAutoProj"))==null?void 0:H.value)||null,k=(O=(E=this._el.querySelector("#zsAutoPrompt"))==null?void 0:E.value)==null?void 0:O.trim(),f=[...this._el.querySelectorAll("#zsAutoWeek input:checked")].map(V=>Number(V.value)),x=parseInt((D=this._el.querySelector("#zsAutoDom"))==null?void 0:D.value,10)||1;if(!(!m||!k))try{await C("/api/workspace/automations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:m,prompt:k,schedule_type:y,time_hhmm:y==="interval"?"08:00":u,interval_minutes:y==="interval"&&parseInt(u,10)||60,weekdays:f,day_of_month:x,project_id:S})}),w.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o l\u1ECBch "${m}"`,type:"success"}),await this._loadCurrent()}catch(V){w.emit("toast:show",{message:V.message,type:"error"})}}),this._el.querySelectorAll("[data-run-auto]").forEach(a=>{a.addEventListener("click",async()=>{a.disabled=!0,a.textContent="\u0110ang ch\u1EA1y\u2026";try{await C(`/api/workspace/automations/${encodeURIComponent(a.dataset.runAuto)}/run`,{method:"POST"}),w.emit("toast:show",{message:"\u0110\xE3 ch\u1EA1y xong l\u1ECBch t\u1EF1 \u0111\u1ED9ng \u2014 k\u1EBFt qu\u1EA3 \u0111\xE3 l\u01B0u v\xE0o Chat!",type:"success"}),b.loadAll().catch(()=>{}),await this._loadCurrent()}catch(m){w.emit("toast:show",{message:m.message,type:"error"}),a.disabled=!1,a.textContent="Ch\u1EA1y ngay"}})}),this._el.querySelectorAll("[data-toggle-auto]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/workspace/automations/${encodeURIComponent(a.dataset.toggleAuto)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:a.dataset.nextEn==="1"})}),await this._loadCurrent()})}),this._el.querySelectorAll("[data-del-auto]").forEach(a=>{a.addEventListener("click",async()=>{await C(`/api/workspace/automations/${encodeURIComponent(a.dataset.delAuto)}`,{method:"DELETE"}),await this._loadCurrent()})}))}},Pt=new tt;var Zt=/^(?:hãy )?(?:subscribe|đăng ký|cảm ơn (?:các bạn|bạn) đã (?:theo dõi|xem|lắng nghe))|^(?:\W|\s)*$|^(?:ừm?|à|ờ|hmm+)\W*$/i,Ot="zx_voice_tts",Rt="zx_voice_stt",et={idle:"",listening:"\u{1F399}\uFE0F \u0110ang nghe\u2026 (n\xF3i xong ng\u1EEBng m\u1ED9t nh\u1ECBp)",transcribing:"\u270D\uFE0F \u0110ang ch\xE9p l\u1EDDi\u2026",thinking:"\u{1F9E0} ZEROXAI \u0111ang tr\u1EA3 l\u1EDDi\u2026",speaking:"\u{1F50A} \u0110ang \u0111\u1ECDc c\xE2u tr\u1EA3 l\u1EDDi\u2026"},Nt=n=>new Promise(t=>setTimeout(t,n)),W=class{constructor({send:t,onState:s}){this.send=t,this.onState=s||(()=>{}),this.state="idle",this.handsFree=!1,this.tts=localStorage.getItem(Ot)||"voxcpm",this.stt=localStorage.getItem(Rt)||"whisper",this._stream=null,this._rec=null,this._audio=null,this._jobs=new Set,this._run=0}static supported(){var t;return!!((t=navigator.mediaDevices)!=null&&t.getUserMedia&&window.MediaRecorder)}setTts(t){this.tts=t,localStorage.setItem(Ot,t)}setStt(t){this.stt=t,localStorage.setItem(Rt,t)}_set(t,s=""){this.state=t,this.onState(t,s)}_error(t){this.onState(this.state,t,!0)}get busy(){return this.state!=="idle"}async toggleMic(){var s;if(this.state==="listening"){(s=this._rec)==null||s.stop();return}if(this.state==="speaking"){if(this._stopAudio(),this.handsFree)return}else if(this.state!=="idle"||this.handsFree)return;let t=++this._run;await this._turn(t),t===this._run&&this._finish()}async toggleHandsFree(){if(this.handsFree){this.stop();return}this.handsFree=!0,this.onState(this.state);let t=++this._run;for(this._stopAudio();this.handsFree&&t===this._run&&await this._turn(t)!=="error";);t===this._run&&(this.handsFree=!1,this._finish())}stop(){var t;this._run++,this.handsFree=!1;try{((t=this._rec)==null?void 0:t.state)==="recording"&&this._rec.stop()}catch{}this._stopAudio(),this._jobs.forEach(s=>fetch(`/api/job/${encodeURIComponent(s)}/cancel`,{method:"POST"}).catch(()=>{})),this._jobs.clear(),this._finish()}_finish(){this._stream&&(this._stream.getTracks().forEach(t=>t.stop()),this._stream=null),this._set("idle")}_stopAudio(){var t;if(this._audio){try{this._audio.pause()}catch{}this._audio=null}try{(t=window.speechSynthesis)==null||t.cancel()}catch{}}async _turn(t){let s;try{s=await this._listen(t)}catch(l){return this._error((l==null?void 0:l.name)==="NotAllowedError"?"Tr\xECnh duy\u1EC7t ch\u01B0a cho ph\xE9p d\xF9ng micro \u2014 b\u1EA5m bi\u1EC3u t\u01B0\u1EE3ng \u1ED5 kho\xE1 tr\xEAn thanh \u0111\u1ECBa ch\u1EC9 \u0111\u1EC3 cho ph\xE9p.":`Kh\xF4ng m\u1EDF \u0111\u01B0\u1EE3c micro: ${(l==null?void 0:l.message)||l}`),"error"}if(!s||t!==this._run)return"skip";this._set("transcribing");let r="";try{r=await this._transcribe(s,t)}catch(l){return this._error(`L\u1ED7i ch\xE9p l\u1EDDi: ${l.message}`),await Nt(1500),"skip"}if(t!==this._run||(r=(r||"").trim(),r.length<2||Zt.test(r)))return"skip";this._set("thinking",r);let i=await this.send(r);if(t!==this._run||!i)return"skip";if(this.tts!=="off"){this._set("speaking");try{await this._speak(i,t)}catch{}}return"ok"}async _listen(t){this._stream||(this._stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!0,noiseSuppression:!0,autoGainControl:!0}})),this._set("listening");let s=["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus","audio/mp4"].find(f=>{var x;return(x=MediaRecorder.isTypeSupported)==null?void 0:x.call(MediaRecorder,f)})||"",r=new MediaRecorder(this._stream,s?{mimeType:s}:void 0);this._rec=r;let i=[];r.ondataavailable=f=>{var x;(x=f.data)!=null&&x.size&&i.push(f.data)};let l=window.AudioContext||window.webkitAudioContext,c=l?new l:null,o=null;c&&(o=c.createAnalyser(),o.fftSize=1024,c.createMediaStreamSource(this._stream).connect(o));let d=new Float32Array(1024),a=performance.now(),m=.008,y=!1,u=a,S=new Promise(f=>{r.onstop=f});r.start(250);let k=setInterval(()=>{if(t!==this._run){clearInterval(k);try{r.stop()}catch{}return}let f=performance.now();if(o){o.getFloatTimeDomainData(d);let x=0;for(let T=0;T<d.length;T++)x+=d[T]*d[T];let I=Math.sqrt(x/d.length);f-a<300?m=Math.max(m,I):I>Math.max(.02,m*2.5)&&(y=!0,u=f)}else y=!0;if(y&&f-u>1300||!y&&f-a>8e3||f-a>45e3){clearInterval(k);try{r.stop()}catch{}}},100);return await S,clearInterval(k),c==null||c.close().catch(()=>{}),this._rec=null,!this.handsFree&&this._stream&&(this._stream.getTracks().forEach(f=>f.stop()),this._stream=null),!y||t!==this._run?null:new Blob(i,{type:r.mimeType||"audio/webm"})}async _job(t,s,r=18e4){this._jobs.add(t);let i=Date.now();try{for(;s===this._run;){let l=await fetch(`/api/job/${encodeURIComponent(t)}`),c=await l.json().catch(()=>({}));if(c.status==="completed")return c.result||{};if(["failed","cancelled"].includes(c.status)||!l.ok)throw new Error(c.message||c.error||"t\xE1c v\u1EE5 l\u1ED7i");if(Date.now()-i>r)throw new Error("qu\xE1 l\xE2u");await Nt(700)}return null}finally{this._jobs.delete(t)}}async _transcribe(t,s){let r=new FormData;r.append("audio",t,t.type.includes("mp4")?"voice.m4a":t.type.includes("ogg")?"voice.ogg":"voice.webm"),r.append("engine",this.stt);let i=await fetch("/api/voice/listen",{method:"POST",body:r}),l=await i.json().catch(()=>({}));if(!i.ok)throw new Error(l.error||`HTTP ${i.status}`);let c=await this._job(l.job_id,s,12e4);return(c==null?void 0:c.text)||""}async _startTts(t,s){let r=await fetch("/api/voice/speak",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:t,part:s})}),i=await r.json().catch(()=>({}));if(!r.ok)throw new Error(i.error||`HTTP ${r.status}`);return i}async _speak(t,s){if(this.tts==="browser")return this._speakBrowser(t,s);let r;try{r=await this._startTts(t,0)}catch(c){return/Không có nội dung/.test(c.message)?null:this._speakBrowser(t,s)}let i=r.parts>1?this._startTts(t,1).catch(()=>null):null,l=[r.job_id];try{let c=await this._job(r.job_id,s);if(!c||s!==this._run)return null;let o=i?await i:null;o&&l.push(o.job_id);let d=o?this._job(o.job_id,s).catch(()=>null):null;await this._play(c.audio_url,s);let a=d?await d:null;a&&s===this._run&&await this._play(a.audio_url,s)}catch{if(s===this._run)return this._speakBrowser(r.text,s)}return null}_play(t,s){return new Promise(r=>{if(!t||s!==this._run){r();return}let i=new Audio(t);this._audio=i;let l=()=>{this._audio===i&&(this._audio=null),r()};i.onended=l,i.onerror=l,i.onpause=()=>{i.ended||l()},i.play().catch(l)})}async _speakBrowser(t,s){let r=window.speechSynthesis;if(!r)return null;let i=String(t||"").split(/\n\s*\**Nguồn/)[0].replace(/```[\s\S]*?```/g," ").replace(/!?\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/https?:\/\/\S+/g,"").replace(/\[\d{1,3}\]/g,"").replace(/[*_`#|>]+/g," ").replace(/\s+/g," ").trim().slice(0,600);return i?new Promise(l=>{if(s!==this._run){l();return}let c=new SpeechSynthesisUtterance(i);c.lang="vi-VN";let o=r.getVoices().find(d=>/^vi/i.test(d.lang));o&&(c.voice=o),c.onend=l,c.onerror=l,r.cancel(),r.speak(c)}):null}};var p=n=>String(n!=null?n:"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]);function K(n){let t=String(n!=null?n:"").replace(/\r\n/g,`
`).trim();if(!t)return"";let s=[],r=t.replace(/```(\w*)\n([\s\S]*?)```/g,(y,u,S)=>{let k=s.length;return s.push(`<pre><code>${p(S.trimEnd())}</code></pre>`),`@@CODEBLOCK_${k}@@`}),i=y=>p(y).replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*(?!\*)/g,"$1<em>$2</em>"),l=r.split(`
`),c=[],o=!1,d=!1,a=()=>{o&&(c.push("</ul>"),o=!1),d&&(c.push("</ol>"),d=!1)},m=y=>y.replace(/^\||\|$/g,"").split("|").map(u=>u.trim());for(let y=0;y<l.length;y++){let u=l[y].trim();if(!u){a();continue}if(/^\|.*\|$/.test(u)){a();let I=[];for(;y<l.length&&/^\|.*\|$/.test(l[y].trim());)I.push(l[y++].trim());y--;let T=I.findIndex(E=>/^\|[\s:|-]+\|$/.test(E)&&E.includes("-")),M=T===1?m(I[0]):null,L=I.filter((E,O)=>O!==T&&!(M&&O===0)),A=T>=0?m(I[T]).map(E=>/:$/.test(E)?"right":/^:/.test(E)?"left":""):[],H=(E,O,D)=>`<${E}${A[D]?` style="text-align:${A[D]}"`:""}>${i(O)}</${E}>`;c.push(`<div class="sx-md-table"><table>${M?`<thead><tr>${M.map((E,O)=>H("th",E,O)).join("")}</tr></thead>`:""}<tbody>${L.map(E=>`<tr>${m(E).map((O,D)=>H("td",O,D)).join("")}</tr>`).join("")}</tbody></table></div>`);continue}if(/^(-{3,}|\*{3,}|_{3,})$/.test(u)){a(),c.push('<hr class="sx-md-hr" />');continue}let S=u.match(/^@@CODEBLOCK_(\d+)@@$/);if(S){a(),c.push(s[Number(S[1])]);continue}let k=u.match(/^(\d+)\.\s+(.+)$/);if(k){o&&(c.push("</ul>"),o=!1),d||(c.push(`<ol start="${k[1]}">`),d=!0),c.push(`<li>${i(k[2])}</li>`);continue}let f=u.match(/^[-*•]\s+(.+)$/);if(f){d&&(c.push("</ol>"),d=!1),o||(c.push("<ul>"),o=!0),c.push(`<li>${i(f[1])}</li>`);continue}a();let x=u.match(/^#{1,4}\s+(.+)$/);x?c.push(`<p><strong>${i(x[1])}</strong></p>`):c.push(`<p>${i(u)}</p>`)}return a(),c.join("")}function Bt(n,t,s,r=Date.now()/1e3){let i=n.steps,l=()=>i.forEach(d=>{d.status==="active"&&(d.status="done")}),c=d=>{let a=i.findIndex(m=>m.status==="todo");a<0?i.push(d):i.splice(a,0,d)},o=()=>[...i].reverse().find(d=>d.status!=="todo");if(t==="token")n.text+=s.t||"";else if(t==="replace")n.text=s.text||n.text;else if(t==="plan")(s.steps||[]).forEach(d=>{i.some(a=>a.step===d.step)||i.push({label:d.label,status:"todo",step:d.step})});else if(t==="step")l(),c({label:s.label||"\u0110ang x\u1EED l\xFD",status:"active",t:r});else if(t==="step_done")l(),c({label:s.label,status:"done"});else if(t==="tool_start"){l();let d=i.find(a=>a.status==="todo"&&a.step===s.step);d?Object.assign(d,{label:s.label||d.label,status:"active",t:r}):c({label:s.label||`\u0110ang g\u1ECDi ${s.tool}`,status:"active",step:s.step,t:r})}else if(t==="tool_end"){l();let d=[...i].reverse().find(a=>a.step===s.step&&a.status!=="todo")||o();d&&(d.status=s.ok?"done":"error",s.summary&&(d.label=s.summary))}else if(t==="step_detail"){let d=o();d&&(d.details=[...(d.details||[]).filter(a=>a.kind!==s.kind),{kind:s.kind,text:String(s.text||"")}])}return i.length>40&&i.splice(0,i.length-40),n}function Ft(n){return n.map(t=>`
    <div class="sx-tstep ${p(t.status)}">
      <span class="sx-tstep-dot"></span>
      <span class="sx-tstep-label">${p(t.label)}${t.status==="active"?"\u2026":""}</span>
      ${t.status==="active"&&t.t?`<span class="sx-tstep-time" data-since="${t.t}"></span>`:""}
    </div>
    ${(t.details||[]).map(s=>`<pre class="sx-tstep-${s.kind==="code"?"code":"out"}" title="${s.kind==="code"?"M\xE3 Python AI v\u1EEBa vi\u1EBFt":"K\u1EBFt qu\u1EA3 ch\u1EA1y m\xE3"}">${p(s.text.slice(0,4e3))}</pre>`).join("")}`).join("")}var de={id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5",status:"active",_activeId:null,_search:"",_sending:!1,_sendingTarget:null,_pendingUserMsg:null,_liveSteps:[],_streamText:"",_abortCtrl:null,_swarmOpen:!1,_swarmMode:!1,_swarm:null,_attachments:[],_collapsedProjects:new Set,_expandedFileFolders:new Set,_movingConvId:null,_liveJobStates:{},_liveJobTimers:{},_bgPoll:null,_bg:null,_tick:null,_expert:"",_recipe:"",_unsub:null,async render(n){var r;this.unmount(n),document.body.classList.add("route-chat"),b.loaded||await b.loadAll();let t=sessionStorage.getItem("sonxit_open_conv");t&&(sessionStorage.removeItem("sonxit_open_conv"),this._activeId=t);let s=b.pendingPrompt;if(s){b.pendingPrompt=null;let i=await b.createConversation({title:(s.content||"H\u1ED9i tho\u1EA1i m\u1EDBi").slice(0,60),project_id:s.project_id||N.getState().activeProjectId});this._activeId=i.id,this._draw(n),await this._dispatchMessage(n,s.content,s.attachments||[]);return}(!this._activeId||!b.conversations.some(i=>i.id===this._activeId))&&(this._activeId=((r=b.conversations[0])==null?void 0:r.id)||null),this._unsub=w.on("workspace:updated",()=>this._draw(n)),this._draw(n)},_detectSendingTarget(n,t){let s=String(n||"").toLowerCase(),r=(t||[]).some(c=>c.kind==="image"),i=(t||[]).some(c=>c.kind==="video"),l=(t||[]).some(c=>c.kind==="audio");return i||/khung hình|fps|hz|video/.test(s)?{id:"video",name:"Video Workspace",route:"/video"}:r||/upscale|phóng to|làm nét|tách nền|xóa nền|khử mờ|khử nhiễu|khuôn mặt/.test(s)?{id:"image",name:"Image Workspace",route:"/Image"}:l||/bóc băng|transcribe|phụ đề/.test(s)?{id:"whisper",name:"Whisper Speech AI",route:"/Whisper"}:/đúng luật|trái luật|pháp luật|bộ luật|nghị định|thông tư|lương ot|tăng ca|làm thêm giờ|hợp đồng lao động|thử việc|bảo hiểm xã hội|nghỉ việc|sa thải|phạt nguội|mức phạt/.test(s)?{id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal"}:null},_thinkingStepsFor(n){return n?["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh",`G\u1ECDi module ${n.name}`,"Ch\u1EDD x\u1EED l\xFD & t\u1ED5ng h\u1EE3p k\u1EBFt qu\u1EA3","R\xE0 so\xE1t & \u0111\u1ECBnh d\u1EA1ng c\xE2u tr\u1EA3 l\u1EDDi"]:["Ph\xE2n t\xEDch c\xE2u h\u1ECFi & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n","G\u1ECDi m\xF4 h\xECnh ZEROXAI (Ollama local)","T\u1ED5ng h\u1EE3p & r\xE0 so\xE1t n\u1ED9i dung","\u0110\u1ECBnh d\u1EA1ng & g\u1EEDi k\u1EBFt qu\u1EA3"]},_ensureLiveJobPoll(n,t){if(!(t!=null&&t.id)||!(t!=null&&t.poll_url))return;let s=this._liveJobStates[t.id];if(s&&["completed","failed","cancelled"].includes(s.status)||this._liveJobTimers[t.id])return;let r=async()=>{var i;try{let l=await fetch(t.poll_url);if(!l.ok)return;let c=await l.json(),o=c.job||c;this._liveJobStates[t.id]=o,["completed","failed","cancelled"].includes(o.status)&&(clearInterval(this._liveJobTimers[t.id]),delete this._liveJobTimers[t.id]),((i=B.currentModule)==null?void 0:i.id)==="chat"&&this._draw(n)}catch{}};r(),this._liveJobTimers[t.id]=setInterval(r,1500)},async _dispatchMessage(n,t,s=[],{voice:r=!1}={}){var d,a,m,y;if(!t&&!s.length||this._sending)return null;let i=null;if(!this._activeId){let u=await b.createConversation({project_id:null});this._activeId=u.id}this._sending=!0,this._pendingUserMsg={id:"pending_u",role:"user",content:t,attachments:s},this._sendingTarget=this._detectSendingTarget(t,s),this._liveSteps=[{label:"Ph\xE2n t\xEDch y\xEAu c\u1EA7u & ng\u1EEF c\u1EA3nh",status:"active",t:Date.now()/1e3}],this._streamText="",this._abortCtrl=new AbortController;let l=new Set;(d=this._sendingTarget)!=null&&d.id&&N.beginModuleWork&&(N.beginModuleWork(this._sendingTarget.id),l.add(this._sendingTarget.id)),this._draw(n);let c=n.querySelector("#chatStream");c&&(c.scrollTop=c.scrollHeight);let o=!1;try{let u=((a=n.querySelector("#chatModelSel"))==null?void 0:a.value)||null,S=this._recipe||null;this._recipe="";let k=await b.sendMessageStream(this._activeId,{content:t,attachments:s,model:u,expert:this._expert||null,recipe:S,voice:r},(f,x)=>{var T,M;let I=Bt({steps:this._liveSteps,text:this._streamText},f,x);if(this._streamText=I.text,f==="token"){!o&&((T=B.currentModule)==null?void 0:T.id)==="chat"&&(o=!0,requestAnimationFrame(()=>{o=!1;let L=n.querySelector("#chatStreamLive");if(L){L.style.display="block",L.innerHTML=K(this._streamText)+'<span class="sx-stream-caret">\u258D</span>';let A=n.querySelector("#chatStream");A&&A.scrollHeight-A.scrollTop-A.clientHeight<140&&(A.scrollTop=A.scrollHeight)}}));return}if(f==="replace"){let L=n.querySelector("#chatStreamLive");L&&(L.innerHTML=K(this._streamText));return}if(f==="window_open"?F.openWindow(x):f==="cursor_action"?F.queueCursorAction(x):f==="window_artifact"?F.addArtifact(x.id,x.artifact):f==="window_progress"?F.updateProgress(x.id,x):f==="window_done"?F.finishWindow(x):f==="tool_start"?x.module_id&&!l.has(x.module_id)&&N.beginModuleWork&&(N.beginModuleWork(x.module_id),l.add(x.module_id)):f==="tool_end"&&x.module_id&&l.has(x.module_id)&&N.endModuleWork&&(N.endModuleWork(x.module_id),l.delete(x.module_id)),((M=B.currentModule)==null?void 0:M.id)==="chat"){this._draw(n);let L=n.querySelector("#chatStream");L&&(L.scrollTop=L.scrollHeight)}},{signal:this._abortCtrl.signal});i=(k==null?void 0:k.assistant_message)||null,b.runningIds=(b.runningIds||[]).filter(f=>f!==this._activeId),(m=i==null?void 0:i.artifacts)!=null&&m.length&&b.loadAll().catch(()=>{}),((y=i==null?void 0:i.action)==null?void 0:y.type)==="navigate"&&i.action.route&&(w.emit("toast:show",{message:`ZEROXAI \u0111ang m\u1EDF ${i.action.name}\u2026`,type:"info"}),setTimeout(()=>B.navigate(i.action.route),550))}catch(u){(u==null?void 0:u.name)==="AbortError"?(w.emit("toast:show",{message:"\u0110\xE3 d\u1EEBng ph\u1EA3n h\u1ED3i c\u1EE7a ZEROXAI",type:"info"}),b.loadAll().catch(()=>{})):w.emit("toast:show",{message:u.message||"Kh\xF4ng th\u1EC3 g\u1EEDi tin nh\u1EAFn",type:"error"})}finally{l.forEach(S=>{var k,f;return(f=(k=N).endModuleWork)==null?void 0:f.call(k,S)}),this._sending=!1,this._abortCtrl=null,this._streamText="",this._pendingUserMsg=null,this._sendingTarget=null,this._liveSteps=[],this._attachments=[],this._draw(n);let u=n.querySelector("#chatStream");u&&(u.scrollTop=u.scrollHeight)}return i},_ensureVoice(n){return this._voice||(this._voice=new W({send:async t=>{let s=await this._dispatchMessage(this._container||n,t,[],{voice:!0});return(s==null?void 0:s.content)||null},onState:(t,s,r)=>{r&&s&&w.emit("toast:show",{message:s,type:"error"}),this._paintVoice(this._container||n)}})),this._voice},_paintVoice(n){var o;let t=this._voice,s=(t==null?void 0:t.state)||"idle",r=!!(t!=null&&t.handsFree),i=n==null?void 0:n.querySelector("#chatVoiceBar");i&&(i.style.display=s!=="idle"||r?"flex":"none");let l=n==null?void 0:n.querySelector("#chatVoiceStatus");l&&(l.textContent=et[s]||(r?"\u{1F3A7} R\u1EA3nh tay \u0111ang b\u1EADt":"")),(o=n==null?void 0:n.querySelector("#chatMicBtn"))==null||o.classList.toggle("is-live",s==="listening");let c=n==null?void 0:n.querySelector("#chatHandsFreeBtn");c&&c.classList.toggle("is-on",r)},_draw(n){var O,D,V,st,it,at,nt,ot,rt,lt,ct,dt,ht,pt,ut,gt,mt,yt,vt,bt,ft,xt,_t,wt,$t,St,kt,Ct,zt,Tt;this._container=n;let t=this._search.trim().toLowerCase(),s=b.conversations,r=e=>!t||(e.title||"").toLowerCase().includes(t),i=b.projects,l=b.files,c=s.filter(e=>!e.project_id&&r(e)),o=s.find(e=>e.id===this._activeId)||null,d=o!=null&&o.project_id?i.find(e=>e.id===o.project_id):null,a=d?l.filter(e=>e.project_id===d.id):[],m=b.ollamaModels||[],y=!this._sending&&!!o&&(b.runningIds||[]).includes(o.id),u=(e,h)=>`
      <div class="sx-conv-item ${e.id===this._activeId?"active":""}" data-conv-id="${p(e.id)}">
        ${e.pinned?`<span style="color:var(--accent-primary);display:inline-flex;">${_("pin",12,2)}</span>`:""}
        <span class="sx-conv-title" title="${p(e.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}">${p(e.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n")}</span>
        <span class="sx-conv-actions">
          ${h?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-eject-conv="${p(e.id)}" title="Khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n (AI s\u1EBD ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n)">${_("x",12,2.2)}</button>`:i.length?`<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-move-conv="${p(e.id)}" title="\u0110\u01B0a v\xE0o d\u1EF1 \xE1n (AI s\u1EBD hi\u1EC3u t\u1EC7p & ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n)">${_("projects",12,2)}</button>`:""}
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-rename-conv="${p(e.id)}" title="\u0110\u1ED5i t\xEAn">${_("edit",12,2)}</button>
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-del-conv="${p(e.id)}" title="X\xF3a">${_("trash",12,2)}</button>
        </span>
      </div>
      ${this._movingConvId===e.id&&!h?`
        <div style="display:flex;gap:4px;padding:4px 6px 6px;">
          <select class="sx-composer-select" data-move-select="${p(e.id)}" style="flex:1;height:26px;font-size:11.5px;">
            <option value="">Ch\u1ECDn d\u1EF1 \xE1n\u2026</option>
            ${i.map(g=>`<option value="${p(g.id)}">${p(g.name)}</option>`).join("")}
          </select>
          <button type="button" class="mac-icon-btn" style="width:26px;height:26px;" data-move-cancel title="H\u1EE7y">${_("x",12,2)}</button>
        </div>`:""}`;if(n.innerHTML=`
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
                <span>D\u1EF1 \xE1n (${i.length})</span>
                <button type="button" class="mac-icon-btn" id="btnQuickNewProject" style="width:24px;height:24px;" title="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi" aria-label="T\u1EA1o d\u1EF1 \xE1n m\u1EDBi">${_("plus",13,2.2)}</button>
              </div>

              ${i.length?i.map(e=>{let h=s.filter(q=>q.project_id===e.id&&r(q)),g=l.filter(q=>q.project_id===e.id),z=this._collapsedProjects.has(e.id),R=this._expandedFileFolders.has(e.id);return`
                  <div class="sx-proj-node">
                    <div class="sx-proj-row" data-toggle-proj="${p(e.id)}">
                      <span style="display:inline-flex;color:var(--accent-primary);">${_("projects",14,2)}</span>
                      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p(e.name)}</span>
                      <span class="mac-nav-badge" style="font-size:10.5px;">${h.length}</span>
                      <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-new-proj-chat="${p(e.id)}" title="T\u1EA1o chat con trong d\u1EF1 \xE1n ${p(e.name)}">${_("plus",12,2.2)}</button>
                    </div>
                    ${z?"":`
                      <div class="sx-proj-children">
                        <div class="sx-proj-files-box">
                          <div class="sx-proj-files-head" data-toggle-pfiles="${p(e.id)}">
                            <span style="display:inline-flex;align-items:center;gap:5px;">
                              ${_("files",12,2)} T\u1EC7p d\u1EF1 \xE1n (${g.length})
                            </span>
                            <button type="button" class="mac-icon-btn" style="width:20px;height:20px;" data-upload-pfile="${p(e.id)}" title="T\u1EA3i t\u1EC7p v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n">${_("upload",11,2.2)}</button>
                          </div>
                          ${R?g.length?g.map(q=>`
                            <div class="sx-proj-file-row" data-inspect-pfile="${p(q.id)}">
                              <span style="display:inline-flex;">${_("file",11,2)}</span>
                              <span class="sx-proj-file-name" title="${p(q.name)}">${p(q.name)}</span>
                              <button type="button" class="mac-icon-btn" style="width:18px;height:18px;" data-del-pfile="${p(q.id)}" title="X\xF3a t\u1EC7p">${_("x",10,2.2)}</button>
                            </div>`).join(""):'<div style="font-size:11px;color:var(--text-muted);padding:2px 4px;">Ch\u01B0a c\xF3 t\u1EC7p. Nh\u1EA5n n\xFAt t\u1EA3i l\xEAn \u0111\u1EC3 AI \u0111\u1ECDc & l\xE0m vi\u1EC7c.</div>':""}
                        </div>
                        ${h.length?h.map(q=>u(q,!0)).join(""):'<div style="font-size:11.5px;color:var(--text-muted);padding:4px 8px;">Ch\u01B0a c\xF3 chat con</div>'}
                      </div>`}
                  </div>`}).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 d\u1EF1 \xE1n. Nh\u1EA5n <b>+</b> \u0111\u1EC3 t\u1EA1o d\u1EF1 \xE1n & th\u01B0 m\u1EE5c t\u1EC7p ri\xEAng.</div>'}
            </div>

            <div class="sx-chat-pane-divider"></div>

            <!-- NG\u0102N 2: C\xC1C CU\u1ED8C TR\xD2 CHUY\u1EC6N (CHAT L\u1EBA) -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>C\xE1c cu\u1ED9c tr\xF2 chuy\u1EC7n (${c.length})</span>
              </div>
              ${c.length?c.map(e=>u(e,!1)).join(""):'<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Ch\u01B0a c\xF3 cu\u1ED9c tr\xF2 chuy\u1EC7n l\u1EBB n\xE0o.</div>'}
            </div>
          </div>

          <input type="file" id="projFolderUploadInput" multiple hidden />
        </aside>

        <section class="sx-chat-main">
          <div class="sx-chat-topbar">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;">
              <button type="button" class="mac-icon-btn" id="chatListToggle" title="Danh s\xE1ch h\u1ED9i tho\u1EA1i">${_("list",16,1.9)}</button>
              <b style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p(o?o.title:"ZEROXAI \u2014 by buitienthanhdev")}</b>
              ${o?d?`<span class="sx-ctx-banner" title="ZEROXAI \u0111ang tham chi\u1EBFu m\xF4 t\u1EA3 & t\u1EC7p c\u1EE7a d\u1EF1 \xE1n n\xE0y">${_("projects",12,2)} ${p(d.name)} \xB7 ${a.length} t\u1EC7p</span>`:'<span class="sx-ctx-banner standalone">Chat l\u1EBB \xB7 Kh\xF4ng tham chi\u1EBFu d\u1EF1 \xE1n</span>':""}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              ${o?`
                <select class="sx-composer-select" id="chatProjBind" aria-label="Chuy\u1EC3n d\u1EF1 \xE1n cho cu\u1ED9c tr\xF2 chuy\u1EC7n">
                  <option value="">\u2014 Chat l\u1EBB (khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n) \u2014</option>
                  ${i.map(e=>`<option value="${p(e.id)}" ${e.id===o.project_id?"selected":""}>D\u1EF1 \xE1n: ${p(e.name)}</option>`).join("")}
                </select>`:""}
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleSwarmSplit" title="M\u1EDF/\u0110\xF3ng kh\xF4ng gian l\xE0m vi\u1EC7c \u0110\u1ED9i Agent (Canvas \xB7 Browser \xB7 Code) ngay b\xEAn ph\u1EA3i" style="padding:4px 9px;font-size:11.5px;${this._swarmOpen?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${_("grid",13,2)} \u0110\u1ED9i Agent
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnOpenBrainStudio" title="Qu\u1EA3n l\xFD B\u1ED9 nh\u1EDB d\xE0i h\u1EA1n (Memory), Skill Studio v\xE0 L\u1ECBch t\u1EF1 \u0111\u1ED9ng" style="padding:4px 9px;font-size:11.5px;">
                ${_("sparkle",13,2)} Brain Studio
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleLiveStage" title="B\u1EADt/T\u1EAFt c\u1EEDa s\u1ED5 tr\u1EF1c quan & con tr\u1ECF AI con" style="padding:4px 9px;font-size:11.5px;${F.enabled?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                ${_("eye",13,2)} Live View
              </button>
              <span class="sx-ctx-banner" title="ZEROXAI \u0111\xE3 kh\xF3a c\u1ED1 \u0111\u1ECBnh m\xF4 h\xECnh qwen4:35b-a3b" style="font-size:11.5px;padding:4px 9px;">
                ${_("lock",12,2)} qwen4:35b-a3b
              </span>
            </div>
          </div>

          <div class="sx-chat-stream" id="chatStream">
            <div class="sx-chat-stream-inner">
              ${(O=o==null?void 0:o.messages)!=null&&O.length||this._pendingUserMsg?[...(o==null?void 0:o.messages)||[],...this._pendingUserMsg?[this._pendingUserMsg]:[]].map(e=>{var At,jt,Lt,qt,It;let h=e.error?p(e.error):e.role==="assistant"?K(e.content):p((e.content||"").trim()),g=(At=e.attachments)!=null&&At.length?`<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">${e.attachments.map($=>`<span class="sx-attach-chip">${_("file",12,2)} ${p($.name)}</span>`).join("")}</div>`:"",z=(jt=e.execution_steps)!=null&&jt.length?`<div class="sx-exec-steps">${e.execution_steps.map($=>`<div class="sx-exec-step">${_("check",13,2.4)}<span>${p($)}</span></div>`).join("")}</div>`:"",R=(Lt=e.artifacts)!=null&&Lt.length?`<div class="sx-artifacts">${e.artifacts.map($=>`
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
                      </div>`).join("")}</div>`:"",q=(()=>{let $=e.live_job;if(!$)return"";let P=this._liveJobStates[$.id]||{status:"queued",progress:0,message:"\u0110ang kh\u1EDFi t\u1EA1o t\xE1c v\u1EE5\u2026"};if(P.status==="completed")return`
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
                      </div>`;if(P.status==="failed"||P.status==="cancelled")return`<div class="sx-job-card" style="border-color:rgba(217,72,72,0.4);"><div style="color:var(--status-error);font-weight:600;font-size:13px;">T\xE1c v\u1EE5 ${p($.module_name)} th\u1EA5t b\u1EA1i: ${p(P.error_message||P.message||P.status)}</div></div>`;let J=typeof P.progress=="number"?P.progress<=1?Math.round(P.progress*100):Math.round(P.progress):0,G=Math.max(0,Math.min(100,J)),Xt=P.eta_s?` \xB7 c\xF2n ~${Math.round(P.eta_s)}s`:"";return`
                    <div class="sx-job-card">
                      <div class="sx-job-card-head">
                        <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                          ${p($.module_name)} <span class="mac-working-dots"><i></i><i></i><i></i></span>
                        </span>
                        <span class="sx-job-pct">${G}%</span>
                      </div>
                      <div class="sx-job-bar"><div class="sx-job-bar-fill ${G===0?"indeterminate":""}" style="${G>0?`width:${G}%`:""}"></div></div>
                      <div class="sx-job-foot">
                        <span>${p(P.message||P.stage||"\u0110ang x\u1EED l\xFD\u2026")}${Xt}</span>
                        <button type="button" class="btn btn-secondary btn-sm" data-open-tool="${p($.route)}" style="padding:3px 9px;font-size:11.5px;">${_("arrow",12,2)} M\u1EDF ${p($.module_name)}</button>
                      </div>
                    </div>`})(),X=e.role==="assistant"&&e.experience_id?`<div class="sx-rate" style="display:flex;gap:4px;margin-top:4px;opacity:.75;">${[[1,"\u{1F44D}","Tr\u1EA3 l\u1EDDi t\u1ED1t"],[-1,"\u{1F44E}","Ch\u01B0a t\u1ED1t \u2014 AI s\u1EBD r\xFAt kinh nghi\u1EC7m"]].map(([$,P,J])=>`<button type="button" class="mac-btn mac-btn-ghost" data-rate-msg="${p(e.experience_id)}" data-rating="${$}" title="${J}" style="font-size:12.5px;padding:2px 7px;${e.rating===$?"background:var(--bg-surface-secondary);opacity:1;":""}">${P}</button>`).join("")}</div>`:"",U=e.role==="assistant"&&(e.plan_steps||[]).length>=2&&!(e.recipe&&!e.recipe.startsWith("u-"))?`<div style="margin-top:4px;"><button type="button" class="btn btn-secondary btn-sm" data-save-recipe="${p(e.id)}" title="L\u01B0u chu\u1ED7i ${e.plan_steps.length} b\u01B0\u1EDBc n\xE0y \u0111\u1EC3 l\u1EA7n sau ch\u1EA1y l\u1EA1i b\u1EB1ng m\u1ED9t l\u1EA7n ch\u1ECDn" style="font-size:11.5px;padding:3px 9px;">\u{1F9E9} L\u01B0u th\xE0nh quy tr\xECnh</button></div>`:"",Z=e.role==="assistant"&&e.approval,Ht=Z?Z.status==="pending"?`<div style="margin-top:6px;display:flex;gap:6px;"><button type="button" class="btn btn-primary btn-sm" data-approve="${p(Z.id)}" data-ok="1">\u2705 Duy\u1EC7t</button><button type="button" class="btn btn-secondary btn-sm" data-approve="${p(Z.id)}" data-ok="0">\u2716 T\u1EEB ch\u1ED1i</button></div>`:`<div style="margin-top:4px;font-size:11.5px;opacity:.7;">${Z.status==="approved"?"\u2705 \u0110\xE3 duy\u1EC7t":Z.status==="rejected"?"\u2716 \u0110\xE3 t\u1EEB ch\u1ED1i":"\u231B H\u1EBFt h\u1EA1n duy\u1EC7t"}</div>`:"",Dt=e.role==="assistant"&&((qt=e.analysis)!=null&&qt.code)?`<details class="sx-analysis"><summary>\u{1F40D} M\xE3 Python \u0111\xE3 ch\u1EA1y \u0111\u1EC3 ra s\u1ED1 li\u1EC7u \xB7 \u0111\xE3 l\u01B0u v\xE0o B\u1ED9 n\xE3o \u203A Ph\xE2n t\xEDch (ch\u1EA1y l\u1EA1i khi c\xF3 s\u1ED1 li\u1EC7u m\u1EDBi)</summary><pre>${p(e.analysis.code)}</pre></details>`:"";return`<div class="sx-msg sx-msg-${e.role}">${z}<div class="sx-bubble ${e.error?"sx-msg-error":""}">${h}${g}${Ht}${Dt}</div>${q}${R}${(It=e.suggested_tools)!=null&&It.length?`<div class="sx-tool-recs">${e.suggested_tools.map($=>`<button type="button" class="sx-tool-pill" data-open-tool="${p($.route)}">${_("arrow",13,2)} M\u1EDF ${p($.name)}</button>`).join("")}</div>`:""}${X}${U}</div>`}).join(""):`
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
                      ${Ft(this._liveSteps.length?this._liveSteps:[{label:"\u0110ang ph\xE2n t\xEDch y\xEAu c\u1EA7u",status:"active"}])}
                    </div>
                    <div class="sx-stream-live" id="chatStreamLive" style="display:${this._streamText?"block":"none"};margin-top:10px;">${this._streamText?K(this._streamText)+'<span class="sx-stream-caret">\u258D</span>':""}</div>
                  </div>
                </div>`:""}
              ${y?`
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
                      ${((D=this._bg)==null?void 0:D.id)===(o==null?void 0:o.id)&&this._bg.steps.length?Ft(this._bg.steps):""}
                      <div class="sx-tstep"><span class="sx-tstep-dot"></span><span>C\xE2u tr\u1EA3 l\u1EDDi s\u1EBD t\u1EF1 hi\u1EC7n khi xong. C\xF3 th\u1EC3 \u0111\xF3ng trang, k\u1EBFt qu\u1EA3 kh\xF4ng m\u1EA5t.</span></div>
                    </div>
                    ${((V=this._bg)==null?void 0:V.id)===(o==null?void 0:o.id)&&this._bg.text?`<div class="sx-stream-live" style="margin-top:10px;">${K(this._bg.text)}<span class="sx-stream-caret">\u258D</span></div>`:""}
                  </div>
                </div>`:""}
            </div>
          </div>

          <div class="sx-chat-compose-wrap">
            <form class="sx-composer" id="chatComposer">
              <textarea id="chatInput" aria-label="Nh\u1EAFn cho ZEROXAI" placeholder="${d?`Nh\u1EAFn cho ZEROXAI trong d\u1EF1 \xE1n ${p(d.name)}\u2026`:"Nh\u1EAFn cho ZEROXAI\u2026"}" rows="2" ${this._sending||y?"disabled":""}></textarea>
              <div class="sx-composer-attachments" id="chatAttachList"></div>
              <div class="sx-voice-bar" id="chatVoiceBar" style="display:${(((st=this._voice)==null?void 0:st.state)||"idle")!=="idle"||(it=this._voice)!=null&&it.handsFree?"flex":"none"};">
                <span class="sx-voice-dot"></span>
                <span id="chatVoiceStatus">${p(et[((at=this._voice)==null?void 0:at.state)||"idle"]||((nt=this._voice)!=null&&nt.handsFree?"\u{1F3A7} R\u1EA3nh tay \u0111ang b\u1EADt":""))}</span>
                <select id="chatVoiceStt" class="sx-composer-select" title="C\xF4ng c\u1EE5 nghe v\xE0 ch\xE9p l\u1EDDi">
                  ${[["whisper","\u{1F442} Nghe: Whisper"],["tinyasr","\u{1F442} Nghe: TinyASR"]].map(([e,h])=>{var g;return`<option value="${e}" ${(((g=this._voice)==null?void 0:g.stt)||localStorage.getItem("zx_voice_stt")||"whisper")===e?"selected":""}>${h}</option>`}).join("")}
                </select>
                <select id="chatVoiceTts" class="sx-composer-select" title="C\xE1ch \u0111\u1ECDc c\xE2u tr\u1EA3 l\u1EDDi">
                  ${[["voxcpm","\u{1F50A} Gi\u1ECDng AI (VoxCPM)"],["browser","\u26A1 Gi\u1ECDng m\xE1y (nhanh)"],["off","\u{1F507} Kh\xF4ng \u0111\u1ECDc"]].map(([e,h])=>{var g;return`<option value="${e}" ${(((g=this._voice)==null?void 0:g.tts)||localStorage.getItem("zx_voice_tts")||"voxcpm")===e?"selected":""}>${h}</option>`}).join("")}
                </select>
                <button type="button" class="btn btn-secondary btn-sm" id="chatVoiceStop" style="padding:3px 9px;font-size:11.5px;">\u25A0 T\u1EAFt gi\u1ECDng n\xF3i</button>
              </div>
              <div class="sx-composer-bar">
                <div class="sx-composer-tools">
                  <input type="file" id="chatFileInput" multiple hidden />
                  <button type="button" class="mac-icon-btn" id="chatAttachBtn" title="\u0110\xEDnh k\xE8m t\u1EC7p">${_("paperclip",16,1.9)}</button>
                  ${W.supported()?`
                  <button type="button" class="mac-icon-btn sx-mic-btn ${((ot=this._voice)==null?void 0:ot.state)==="listening"?"is-live":""}" id="chatMicBtn" title="N\xF3i v\u1EDBi ZEROXAI \u2014 n\xF3i xong ng\u1EEBng m\u1ED9t nh\u1ECBp l\xE0 t\u1EF1 g\u1EEDi (Whisper nghe, VoxCPM \u0111\u1ECDc tr\u1EA3 l\u1EDDi)">${_("whisper",16,1.9)}</button>
                  <button type="button" class="btn btn-secondary btn-sm sx-handsfree-btn ${(rt=this._voice)!=null&&rt.handsFree?"is-on":""}" id="chatHandsFreeBtn" title="R\u1EA3nh tay: tr\xF2 chuy\u1EC7n b\u1EB1ng gi\u1ECDng n\xF3i li\xEAn t\u1EE5c, b\u1EA5m l\u1EA7n n\u1EEFa \u0111\u1EC3 t\u1EAFt" style="padding:4px 9px;font-size:11.5px;">\u{1F3A7} R\u1EA3nh tay</button>`:""}
                  <button type="button" class="btn btn-secondary btn-sm" id="chatSwarmModeBtn" title="B\u1EADt \u0111\u1EC3 giao m\u1EE5c ti\xEAu cho c\u1EA3 \u0111\u1ED9i Multi-Agent (Canvas \xB7 Browser \xB7 Code)" style="padding:4px 9px;font-size:11.5px;${this._swarmMode?"border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);":""}">
                    \u26A1 Ch\u1EBF \u0111\u1ED9 \u0110\u1ED9i Agent
                  </button>
                  <select id="chatExpertSel" class="sx-composer-select" title="Chuy\xEAn gia \u0111\u1EA3m nh\u1EADn c\xE2u tr\u1EA3 l\u1EDDi (T\u1EF1 \u0111\u1ED9ng = ZEROXAI t\u1EF1 ch\u1ECDn theo c\xE2u h\u1ECFi)">
                    <option value="">\u{1F9ED} Chuy\xEAn gia: T\u1EF1 \u0111\u1ED9ng</option>
                    ${(b.experts||[]).map(e=>`<option value="${p(e.slug)}" ${e.slug===this._expert?"selected":""}>${p(e.emoji)} ${p(e.name_vi)}</option>`).join("")}
                  </select>
                  <select id="chatRecipeSel" class="sx-composer-select" title="Ch\u1EA1y m\u1ED9t quy tr\xECnh nhi\u1EC1u b\u01B0\u1EDBc (n\u1ED1i c\xE1c Studio) cho l\u1EA7n g\u1EEDi n\xE0y">
                    <option value="">\u{1F9E9} Quy tr\xECnh: Kh\xF4ng</option>
                    ${(()=>{let e=b.recipes||{builtin:[],saved:[]},h=g=>`<option value="${p(g.slug)}" ${g.slug===this._recipe?"selected":""}>${p(g.emoji)} ${p(g.name)}</option>`;return`<optgroup label="C\xF3 s\u1EB5n">${e.builtin.map(h).join("")}</optgroup>${e.saved.length?`<optgroup label="C\u1EE7a t\xF4i">${e.saved.map(h).join("")}</optgroup>`:""}`})()}
                  </select>
                </div>
                ${this._sending?'<button type="button" class="sx-stop-btn" id="chatStopBtn" title="D\u1EEBng t\u1EA1o ph\u1EA3n h\u1ED3i">\u25A0 D\u1EEBng</button>':`<button type="submit" class="sx-send-btn" title="G\u1EEDi">${_("arrowUp",16,2.2)}</button>`}
              </div>
            </form>
          </div>
        </section>

        ${this._swarmOpen?'<aside class="sw-split-col" id="chatSwarmMount" aria-label="Kh\xF4ng gian l\xE0m vi\u1EC7c Multi-Agent"></aside>':'<aside class="ag-stage-col" id="agStageMount" aria-label="C\u1EEDa s\u1ED5 AI con tr\u1EF1c ti\u1EBFp"></aside>'}
      </div>
    `,this._swarmOpen){this._swarm||(this._swarm=new Q({compact:!0}));let e=n.querySelector("#chatSwarmMount");e&&(this._swarm.hostEl=e,!this._swarm.run&&!this._swarm.runs.length?this._swarm.loadRuns():this._swarm.render())}else F.attach(n.querySelector("#agStageMount"));(lt=n.querySelector("#btnToggleSwarmSplit"))==null||lt.addEventListener("click",()=>{this._swarmOpen=!this._swarmOpen,this._draw(n)}),(ct=n.querySelector("#chatSwarmModeBtn"))==null||ct.addEventListener("click",()=>{this._swarmMode=!this._swarmMode,this._swarmMode&&(this._swarmOpen=!0),this._draw(n)}),(dt=n.querySelector("#btnOpenBrainStudio"))==null||dt.addEventListener("click",()=>{Pt.open("memory")}),(ht=n.querySelector("#btnToggleLiveStage"))==null||ht.addEventListener("click",()=>{F.setEnabled(!F.enabled),this._draw(n)}),(pt=n.querySelector("#btnNewStandaloneConv"))==null||pt.addEventListener("click",async()=>{let e=await b.createConversation({project_id:null});this._activeId=e.id,this._draw(n)}),(ut=n.querySelector("#btnQuickNewProject"))==null||ut.addEventListener("click",async()=>{let e=window.prompt("Nh\u1EADp t\xEAn d\u1EF1 \xE1n m\u1EDBi:");if(!e||!e.trim())return;let h=await b.createProject({name:e.trim()});this._expandedFileFolders.add(h.id),N.setActiveProject(h.id),w.emit("toast:show",{message:`\u0110\xE3 t\u1EA1o d\u1EF1 \xE1n "${h.name}"`,type:"success"}),this._draw(n)}),n.querySelectorAll("[data-toggle-proj]").forEach(e=>{e.addEventListener("click",h=>{if(h.target.closest("button"))return;let g=e.dataset.toggleProj;this._collapsedProjects.has(g)?this._collapsedProjects.delete(g):this._collapsedProjects.add(g),this._draw(n)})}),n.querySelectorAll("[data-new-proj-chat]").forEach(e=>{e.addEventListener("click",async h=>{h.stopPropagation();let g=e.dataset.newProjChat,z=i.find(q=>q.id===g),R=await b.createConversation({title:`Chat \xB7 ${(z==null?void 0:z.name)||"D\u1EF1 \xE1n"}`,project_id:g});this._collapsedProjects.delete(g),this._activeId=R.id,this._draw(n)})}),n.querySelectorAll("[data-toggle-pfiles]").forEach(e=>{e.addEventListener("click",h=>{if(h.target.closest("button"))return;let g=e.dataset.togglePfiles;this._expandedFileFolders.has(g)?this._expandedFileFolders.delete(g):this._expandedFileFolders.add(g),this._draw(n)})});let S=n.querySelector("#projFolderUploadInput"),k=null;n.querySelectorAll("[data-upload-pfile]").forEach(e=>{e.addEventListener("click",h=>{h.stopPropagation(),k=e.dataset.uploadPfile,S==null||S.click()})}),S==null||S.addEventListener("change",async()=>{if(k){for(let e of Array.from(S.files||[]))try{await b.uploadFile(e,{project_id:k,source:"Project Folder"}),this._expandedFileFolders.add(k),w.emit("toast:show",{message:`\u0110\xE3 th\xEAm t\u1EC7p "${e.name}" v\xE0o th\u01B0 m\u1EE5c d\u1EF1 \xE1n`,type:"success"})}catch(h){w.emit("toast:show",{message:h.message,type:"error"})}S.value=""}}),n.querySelectorAll("[data-inspect-pfile]").forEach(e=>{e.addEventListener("click",h=>{if(h.target.closest("button"))return;let g=l.find(z=>z.id===e.dataset.inspectPfile);g&&(N.setInspectorContext({type:"file",file:g}),N.toggleInspector(!0))})}),n.querySelectorAll("[data-del-pfile]").forEach(e=>{e.addEventListener("click",async h=>{h.stopPropagation(),await b.deleteFile(e.dataset.delPfile),w.emit("toast:show",{message:"\u0110\xE3 x\xF3a t\u1EC7p kh\u1ECFi d\u1EF1 \xE1n",type:"info"})})});let f=n.querySelector("#chatSearchInput");f==null||f.addEventListener("input",()=>{this._search=f.value;let e=f.selectionStart;this._draw(n);let h=n.querySelector("#chatSearchInput");h&&(h.focus(),h.setSelectionRange(e,e))}),n.querySelectorAll(".sx-conv-item").forEach(e=>{e.addEventListener("click",h=>{h.target.closest("button")||(this._activeId=e.dataset.convId,this._movingConvId=null,this._draw(n))})}),n.querySelectorAll("[data-eject-conv]").forEach(e=>{e.addEventListener("click",async h=>{h.stopPropagation(),await b.updateConversation(e.dataset.ejectConv,{project_id:null}),w.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB chat kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})})}),n.querySelectorAll("[data-move-conv]").forEach(e=>{e.addEventListener("click",h=>{h.stopPropagation(),this._movingConvId=this._movingConvId===e.dataset.moveConv?null:e.dataset.moveConv,this._draw(n)})}),n.querySelectorAll("[data-move-select]").forEach(e=>{e.addEventListener("change",async()=>{let h=e.value;if(!h)return;let g=i.find(z=>z.id===h);await b.updateConversation(e.dataset.moveSelect,{project_id:h}),this._movingConvId=null,this._collapsedProjects.delete(h),w.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a chat v\xE0o d\u1EF1 \xE1n "${(g==null?void 0:g.name)||""}" \u2014 ZEROXAI \u0111\xE3 nh\u1EADn ng\u1EEF c\u1EA3nh & t\u1EC7p d\u1EF1 \xE1n`,type:"success"})})}),(gt=n.querySelector("[data-move-cancel]"))==null||gt.addEventListener("click",()=>{this._movingConvId=null,this._draw(n)}),n.querySelectorAll("[data-rename-conv]").forEach(e=>{e.addEventListener("click",async()=>{let h=s.find(z=>z.id===e.dataset.renameConv);if(!h)return;let g=window.prompt("\u0110\u1ED5i t\xEAn cu\u1ED9c tr\xF2 chuy\u1EC7n:",h.title);g&&g.trim()&&await b.updateConversation(h.id,{title:g.trim()})})}),n.querySelectorAll("[data-del-conv]").forEach(e=>{e.addEventListener("click",async()=>{var h;await b.deleteConversation(e.dataset.delConv),this._activeId===e.dataset.delConv&&(this._activeId=((h=b.conversations[0])==null?void 0:h.id)||null),this._draw(n)})}),(mt=n.querySelector("#chatListToggle"))==null||mt.addEventListener("click",()=>{var e;(e=n.querySelector("#chatListCol"))==null||e.classList.toggle("open-mobile")}),(yt=n.querySelector("#chatProjBind"))==null||yt.addEventListener("change",async e=>{if(!o)return;let h=e.target.value||null;if(await b.updateConversation(o.id,{project_id:h}),h){let g=i.find(z=>z.id===h);w.emit("toast:show",{message:`\u0110\xE3 \u0111\u01B0a v\xE0o d\u1EF1 \xE1n "${(g==null?void 0:g.name)||""}" \u2014 ZEROXAI s\u1EBD tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n`,type:"success"})}else w.emit("toast:show",{message:"\u0110\xE3 khai tr\u1EEB kh\u1ECFi d\u1EF1 \xE1n \u2014 ZEROXAI ng\u1EEBng tham chi\u1EBFu t\u1EC7p d\u1EF1 \xE1n",type:"info"})}),n.querySelectorAll("[data-open-tool]").forEach(e=>{e.addEventListener("click",()=>B.navigate(e.dataset.openTool))}),n.querySelectorAll("[data-rate-msg]").forEach(e=>{e.addEventListener("click",async()=>{let h=Number(e.dataset.rating),g=h<0&&window.prompt("C\xE2u tr\u1EA3 l\u1EDDi ch\u01B0a t\u1ED1t \u1EDF \u0111\xE2u? AI s\u1EBD ghi nh\u1EDB \u0111\u1EC3 l\u1EA7n sau l\xE0m \u0111\xFAng h\u01A1n.")||"";try{let z=await fetch("/api/brain/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experience_id:e.dataset.rateMsg,rating:h,note:g})});if(!z.ok)throw new Error((await z.json().catch(()=>({}))).error||`HTTP ${z.status}`);e.parentElement.querySelectorAll("button").forEach(R=>{R.style.background=""}),e.style.background="var(--bg-surface-secondary)",w.emit("toast:show",{message:h>0?"\u0110\xE3 ghi nh\u1EADn \u{1F44D}":"\u0110\xE3 ghi nh\u1EADn \u2014 AI \u0111ang r\xFAt kinh nghi\u1EC7m",type:"success"})}catch(z){w.emit("toast:show",{message:z.message,type:"error"})}})});let x=n.querySelector("#chatFileInput"),I=n.querySelector("#chatAttachList"),T=n.querySelector("#chatComposer"),M=()=>{I&&(I.innerHTML=this._attachments.map((e,h)=>`
        <span class="sx-attach-chip">
          ${_("file",12,2)}
          <span>${p(e.name)}</span>
          <button type="button" data-rm-chat-att="${h}" aria-label="X\xF3a t\u1EC7p ${p(e.name)}" title="X\xF3a t\u1EC7p kh\u1ECFi khung chat" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-size:14px;line-height:1;opacity:0.75;">\xD7</button>
        </span>
      `).join(""),I.querySelectorAll("[data-rm-chat-att]").forEach(e=>{e.onclick=()=>{this._attachments.splice(Number(e.dataset.rmChatAtt),1),M()}}))},L=e=>{Array.from(e||[]).forEach(h=>{this._attachments.length<8&&this._attachments.push(h)}),M()};M(),(vt=n.querySelector("#chatAttachBtn"))==null||vt.addEventListener("click",()=>x==null?void 0:x.click()),x==null||x.addEventListener("change",()=>{L(x.files),x.value=""}),T==null||T.addEventListener("dragover",e=>{e.preventDefault(),T.classList.add("drag-over")}),T==null||T.addEventListener("dragleave",()=>T.classList.remove("drag-over")),T==null||T.addEventListener("drop",e=>{var h;e.preventDefault(),T.classList.remove("drag-over"),L((h=e.dataTransfer)==null?void 0:h.files)});let A=n.querySelector("#chatInput");A==null||A.addEventListener("paste",e=>{var g;let h=Array.from(((g=e.clipboardData)==null?void 0:g.files)||[]);h.length&&L(h)});let H=async()=>{var R,q;let e=this._recipe?[...((R=b.recipes)==null?void 0:R.builtin)||[],...((q=b.recipes)==null?void 0:q.saved)||[]].find(X=>X.slug===this._recipe):null,h=((A==null?void 0:A.value)||"").trim()||(e&&this._attachments.length?`Ch\u1EA1y quy tr\xECnh: ${e.name}`:"");if(!h&&!this._attachments.length)return;if(this._swarmMode&&h){A&&(A.value=""),this._swarmOpen=!0,this._swarm||(this._swarm=new Q({compact:!0})),this._draw(n),await this._swarm.startRun({goal:h,projectId:(o==null?void 0:o.project_id)||null});return}let g=this._attachments.splice(0,this._attachments.length);M();let z=[];for(let X of g)if(b.isServerBacked())try{let U=await b.uploadFile(X,{project_id:(o==null?void 0:o.project_id)||null,source:"AI Chat"});z.push({id:U.id,name:U.name,url:U.url,kind:U.kind})}catch{z.push({name:X.name,kind:"file"})}else z.push({name:X.name,kind:"file"});await this._dispatchMessage(n,h,z)};if((bt=n.querySelector("#chatStopBtn"))==null||bt.addEventListener("click",()=>{var e;(e=this._abortCtrl)==null||e.abort(),this._activeId&&b.cancelRun(this._activeId)}),(ft=n.querySelector("#chatBgStop"))==null||ft.addEventListener("click",async()=>{await b.cancelRun(this._activeId),w.emit("toast:show",{message:"\u0110\xE3 y\xEAu c\u1EA7u d\u1EEBng, ZEROXAI s\u1EBD d\u1EEBng sau b\u01B0\u1EDBc \u0111ang ch\u1EA1y",type:"info"})}),y&&!this._bgPoll){let e=async()=>{var z;let h=this._activeId,g=await b.getRunProgress(h);if(g!=null&&g.running){let R=Date.now()/1e3-(g.now||Date.now()/1e3),q={steps:[],text:""};(g.events||[]).forEach(([X,U,Z])=>Bt(q,X,U,Z+R)),this._bg={id:h,steps:q.steps,text:g.text||""},((z=B.currentModule)==null?void 0:z.id)==="chat"&&this._container&&this._draw(this._container);return}await b.refreshConversations(),(b.runningIds||[]).includes(h)||(clearInterval(this._bgPoll),this._bgPoll=null,this._bg=null,await b.loadAll().catch(()=>{}))};this._bgPoll=setInterval(e,2500),e()}this._tick||(this._tick=setInterval(()=>{let e=Date.now()/1e3;document.querySelectorAll(".sx-tstep-time[data-since]").forEach(h=>{let g=Math.max(0,Math.round(e-Number(h.dataset.since)));h.textContent=g>=60?`${Math.floor(g/60)}p${String(g%60).padStart(2,"0")}`:`${g}s`})},1e3)),(xt=n.querySelector("#chatMicBtn"))==null||xt.addEventListener("click",()=>this._ensureVoice(n).toggleMic()),(_t=n.querySelector("#chatHandsFreeBtn"))==null||_t.addEventListener("click",()=>this._ensureVoice(n).toggleHandsFree()),(wt=n.querySelector("#chatVoiceStop"))==null||wt.addEventListener("click",()=>{var e;return(e=this._voice)==null?void 0:e.stop()}),($t=n.querySelector("#chatVoiceStt"))==null||$t.addEventListener("change",e=>this._ensureVoice(n).setStt(e.target.value)),(St=n.querySelector("#chatVoiceTts"))==null||St.addEventListener("change",e=>this._ensureVoice(n).setTts(e.target.value)),(kt=n.querySelector("#chatExpertSel"))==null||kt.addEventListener("change",e=>{this._expert=e.target.value}),(Ct=n.querySelector("#chatRecipeSel"))==null||Ct.addEventListener("change",e=>{var g,z;this._recipe=e.target.value;let h=[...((g=b.recipes)==null?void 0:g.builtin)||[],...((z=b.recipes)==null?void 0:z.saved)||[]].find(R=>R.slug===this._recipe);A&&(A.placeholder=h?`${h.emoji} ${h.hint||h.description}`:"Nh\u1EAFn cho ZEROXAI\u2026")}),b.recipes||b.loadRecipes().then(()=>{var e;((e=B.currentModule)==null?void 0:e.id)==="chat"&&this._draw(n)}),n.querySelectorAll("[data-approve]").forEach(e=>{e.addEventListener("click",async()=>{n.querySelectorAll(`[data-approve="${e.dataset.approve}"]`).forEach(h=>{h.disabled=!0});try{await b.decideApproval(this._activeId,e.dataset.approve,e.dataset.ok==="1"),this._draw(n)}catch(h){w.emit("toast:show",{message:h.message,type:"error"}),this._draw(n)}})}),n.querySelectorAll("[data-save-recipe]").forEach(e=>{e.addEventListener("click",async()=>{let h=window.prompt("\u0110\u1EB7t t\xEAn cho quy tr\xECnh (vd: Bi\xEAn b\u1EA3n h\u1ECDp giao ban):");if(h!==null)try{let g=await b.saveRecipe(this._activeId,e.dataset.saveRecipe,h);w.emit("toast:show",{message:`\u0110\xE3 l\u01B0u quy tr\xECnh "${g.name}" \u2014 ch\u1ECDn \u1EDF \xF4 \u{1F9E9} Quy tr\xECnh \u0111\u1EC3 ch\u1EA1y l\u1EA1i`,type:"success"}),this._draw(n)}catch(g){w.emit("toast:show",{message:g.message,type:"error"})}})}),b.experts||b.loadExperts().then(()=>{var e;((e=B.currentModule)==null?void 0:e.id)==="chat"&&this._draw(n)}),(zt=n.querySelector("#chatComposer"))==null||zt.addEventListener("submit",e=>{e.preventDefault(),H()}),A==null||A.addEventListener("keydown",e=>{e.key==="Enter"&&!e.shiftKey&&(e.preventDefault(),H())});let E=n.querySelector("#chatStream");E&&(E.scrollTop=E.scrollHeight),(Tt=o==null?void 0:o.messages)!=null&&Tt.length&&o.messages.forEach(e=>{e.live_job&&this._ensureLiveJobPoll(n,e.live_job)})},unmount(n){var t;document.body.classList.remove("route-chat"),(t=this._voice)==null||t.stop(),this._voice=null,this._container=null,this._unsub&&this._unsub(),this._unsub=null,Object.values(this._liveJobTimers).forEach(clearInterval),this._liveJobTimers={},this._bgPoll&&clearInterval(this._bgPoll),this._bgPoll=null,this._bg=null,this._tick&&clearInterval(this._tick),this._tick=null,this._swarm&&(this._swarm.unmount(),this._swarm=null),n&&(n.innerHTML="")}};export{de as chatModule};
