import{a as h}from"./c-GSRAOZJD.js";import{a as g,b as _}from"./c-Q2AZIFGP.js";import{a as c}from"./c-2WLMTMHD.js";import{a as v}from"./c-UYIBINFJ.js";import{a as w}from"./c-7YCKE3SP.js";var l=t=>String(t!=null?t:"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]);function d(t){return t==null?"\u2014":t>=1024?`${(t/1024).toFixed(2)} GB`:`${Math.round(t)} MB`}function T(t){let s=Math.max(0,Math.floor(t||0)),i=Math.floor(s/3600),n=Math.floor(s%3600/60);return i>0?`${i}g ${n}p`:`${n}p ${s%60}s`}function m(t){return t>=88?"crit":t>=70?"warn":""}var U={id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"\u{1F4CA}",category:"System",description:"Theo d\xF5i CPU, RAM, GPU, th\u1EE9 t\u1EF1 module AI \u0111ang ch\u1EA1y (1, 2, 3, 4) v\xE0 model \u0111ang chi\u1EBFm t\xE0i nguy\xEAn",status:"active",_timer:null,_data:null,_procs:null,async render(t){this.unmount(t),this._data=g.getState().systemMonitor,this._draw(t);let s=async()=>{if(!t.querySelector("#gpuProcs:hover"))try{h.realAdmin&&await this._loadProcs();let i=await fetch("/api/system/monitor");if(i.status===401||i.status===403){this._denied=i.status===401?"login":"admin",this._stop(),this._draw(t);return}i.ok&&(this._data=await i.json(),g.setSystemMonitor(this._data),this._data.restricted&&(this._denied="admin",this._stop()),this._draw(t))}catch{}};this._denied=null,await s(),this._denied||(this._timer=setInterval(()=>{document.hidden||s()},2500))},async _loadProcs(){let t=await fetch("/api/gpu/processes");this._procs=t.ok?(await t.json()).processes:null},_procsHtml(){if(!h.realAdmin)return`
        <section class="sx-card">
          <div class="sx-section-head">
            <h2>Ti\u1EBFn tr\xECnh \u0111ang chi\u1EBFm GPU</h2>
            <button type="button" class="btn btn-secondary btn-sm" data-tm-go="/login">\u0110\u0103ng nh\u1EADp admin</button>
          </div>
          <div style="padding:18px 8px;font-size:13px;color:var(--text-muted);">\u0110\u0103ng nh\u1EADp t\xE0i kho\u1EA3n admin \u0111\u1EC3 xem v\xE0 bu\u1ED9c t\u1EAFt ti\u1EBFn tr\xECnh.</div>
        </section>`;let t=this._procs;return t?`
      <section class="sx-card" id="gpuProcs">
        <div class="sx-section-head">
          <h2>Ti\u1EBFn tr\xECnh \u0111ang chi\u1EBFm GPU (${t.length})</h2>
          <span style="font-size:12px;color:var(--text-muted);">B\u1EA5m l\xE0 t\u1EAFt ngay, k\u1EC3 c\u1EA3 khi \u0111ang c\xF3 t\xE1c v\u1EE5</span>
        </div>
        ${t.length?`
          <div style="overflow-x:auto;">
            <table class="sx-files-table" style="border:none;min-width:0;table-layout:fixed;">
              <thead>
                <tr><th>Ti\u1EBFn tr\xECnh</th><th style="width:92px;">VRAM</th><th style="width:88px;text-align:right;">T\u1EAFt</th></tr>
              </thead>
              <tbody>
                ${t.map(s=>`
                  <tr>
                    <td>
                      <div style="font-weight:600;">${l(s.name)}${s.is_server?' <span class="mac-nav-badge">M\xE1y ch\u1EE7 ZEROXAI \xB7 t\u1EF1 ch\u1EA1y l\u1EA1i</span>':""}</div>
                      <div style="font-size:12px;color:var(--text-muted);word-break:break-all;">PID ${s.pid}${s.detail?` \xB7 ${l(s.detail)}`:""}</div>
                    </td>
                    <td style="font-weight:600;color:var(--accent-primary);white-space:nowrap;">${d(s.vram_mb)}</td>
                    <td style="text-align:right;white-space:nowrap;">
                      ${s.critical?'<span style="font-size:12px;color:var(--text-muted);white-space:normal;">L\xF5i Windows</span>':`<button type="button" class="btn btn-secondary btn-sm" style="color:var(--status-error);" data-kill="${s.pid}" data-created="${s.created}" aria-label="Bu\u1ED9c t\u1EAFt ${l(s.name)} (PID ${s.pid})">T\u1EAFt</button>`}
                    </td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>`:`
          <div style="padding:18px 8px;font-size:13px;color:var(--text-muted);">Kh\xF4ng c\xF3 ti\u1EBFn tr\xECnh n\xE0o \u0111ang gi\u1EEF VRAM.</div>`}
      </section>`:""},async _kill(t){var n;t.disabled=!0;let s=Number(t.dataset.kill),i=(n=this._procs.find(a=>a.pid===s))==null?void 0:n.name;try{let a=await fetch("/api/gpu/processes/kill",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pid:s,created:Number(t.dataset.created)})}),o=await a.json().catch(()=>({}));if(!a.ok)throw new Error(o.error||"Kh\xF4ng t\u1EAFt \u0111\u01B0\u1EE3c ti\u1EBFn tr\xECnh");c.emit("toast:show",{message:`\u0110\xE3 t\u1EAFt ${i} (PID ${s})`,type:"success"}),t.closest("tr").remove()}catch(a){t.disabled=!1,c.emit("toast:show",{message:a.message,type:"error"})}},_stop(){this._timer&&clearInterval(this._timer),this._timer=null},_draw(t){var y,b,f,$,x;if(this._denied){t.innerHTML=`
        <div class="sx-page-header"><div><h1>T\xECnh tr\u1EA1ng m\xE1y</h1>
          <p>Th\xF4ng s\u1ED1 m\xE1y ch\u1EE7, model \u0111ang ch\u1EA1y v\xE0 h\xE0ng \u0111\u1EE3i AI th\u1EDDi gian th\u1EF1c.</p></div></div>
        <div class="sx-card" style="padding:32px;text-align:center;color:var(--text-secondary);">
          \u0110ang k\u1EBFt n\u1ED1i l\u1EA1i t\u1EDBi b\u1ED9 gi\xE1m s\xE1t t\xE0i nguy\xEAn m\xE1y ch\u1EE7\u2026
        </div>`;return}let s=this._data;if(!s){t.innerHTML='<div class="sx-card" style="padding:40px;text-align:center;color:var(--text-muted);">\u0110ang \u0111\u1ECDc th\xF4ng s\u1ED1 h\u1EC7 th\u1ED1ng\u2026</div>';return}let i=s.cpu||{},n=s.ram||{},a=s.gpu||{},o=s.active_modules||[],p=s.models||[],u=s.recent_calls||[],M=e=>{var r;return((r=v.getModuleById(e))==null?void 0:r.name)||e||"H\u1EC7 th\u1ED1ng"},A=e=>{var r;return((r=v.getModuleById(e))==null?void 0:r.route)||null};t.innerHTML=`
      <div class="sx-page-header">
        <div>
          <h1>T\xECnh tr\u1EA1ng m\xE1y</h1>
          <p>Gi\xE1m s\xE1t t\xE0i nguy\xEAn th\u1EDDi gian th\u1EF1c \xB7 Uptime ${T(s.uptime_seconds)} \xB7 T\u1EF1 l\xE0m m\u1EDBi m\u1ED7i 2.5 gi\xE2y</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          ${h.isAdmin()?`
            <button type="button" class="btn btn-secondary btn-sm" id="btnReleaseVram">
              ${w("refresh",14,2)} Gi\u1EA3i ph\xF3ng VRAM
            </button>`:""}
        </div>
      </div>

      <section class="tm-grid" aria-label="Th\xF4ng s\u1ED1 ph\u1EA7n c\u1EE9ng">
        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">CPU</span>
            <span class="tm-metric-val">${(y=i.percent)!=null?y:0}%</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${m(i.percent)}" style="width:${Math.min(100,i.percent||0)}%"></div></div>
          <div class="tm-metric-sub">${i.cores_physical||"?"} nh\xE2n v\u1EADt l\xFD \xB7 ${i.cores_logical||"?"} lu\u1ED3ng${i.freq_mhz?` \xB7 ${i.freq_mhz} MHz`:""}</div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">RAM</span>
            <span class="tm-metric-val">${(b=n.percent)!=null?b:0}%</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${m(n.percent)}" style="width:${Math.min(100,n.percent||0)}%"></div></div>
          <div class="tm-metric-sub">${d(n.used_mb)} / ${d(n.total_mb)} (tr\u1ED1ng ${d(n.available_mb)})</div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">GPU Compute</span>
            <span class="tm-metric-val">${a.available?`${(f=a.utilization_percent)!=null?f:0}%`:"N/A"}</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${m(a.utilization_percent)}" style="width:${Math.min(100,a.utilization_percent||0)}%"></div></div>
          <div class="tm-metric-sub">${l(a.name||"Kh\xF4ng c\xF3 GPU")}${a.temperature_c!=null?` \xB7 ${a.temperature_c}\xB0C`:""}${a.power_w!=null?` \xB7 ${a.power_w}W`:""}</div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">GPU VRAM</span>
            <span class="tm-metric-val">${a.available?`${($=a.vram_percent)!=null?$:0}%`:"N/A"}</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${m(a.vram_percent)}" style="width:${Math.min(100,a.vram_percent||0)}%"></div></div>
          <div class="tm-metric-sub">${a.available?`${d(a.vram_used_mb)} / ${d(a.vram_total_mb)}`:"Ch\u1EA1y CPU"}</div>
        </div>
      </section>

      <section class="sx-card">
        <div class="sx-section-head">
          <h2>Th\u1EE9 t\u1EF1 Module AI \u0111ang \u0111\u01B0\u1EE3c g\u1ECDi (${o.length})</h2>
          <span style="font-size:12px;color:var(--text-muted);">H\xE0ng \u0111\u1EE3i \u0111i\u1EC1u ph\u1ED1i GPU & t\xE1c v\u1EE5 n\u1EC1n</span>
        </div>
        ${o.length?`
          <div style="overflow-x:auto;">
            <table class="sx-files-table" style="border:none;">
              <thead>
                <tr>
                  <th style="width:64px;">Th\u1EE9 t\u1EF1</th>
                  <th>Module AI</th>
                  <th>T\xE1c v\u1EE5</th>
                  <th>Tr\u1EA1ng th\xE1i</th>
                  <th>Th\u1EDDi gian</th>
                  <th style="text-align:right;">M\u1EDF</th>
                </tr>
              </thead>
              <tbody>
                ${o.map(e=>{let r=A(e.module_id);return`
                    <tr>
                      <td><span class="tm-order-pill">${e.order}</span></td>
                      <td style="font-weight:600;">${l(M(e.module_id))}</td>
                      <td style="color:var(--text-secondary);">${l(e.task)}</td>
                      <td>
                        ${e.status==="running"?'<span style="display:inline-flex;align-items:center;gap:6px;color:var(--accent-primary);font-weight:600;">\u0110ang ch\u1EA1y <span class="mac-working-dots"><i></i><i></i><i></i></span></span>':'<span class="mac-nav-badge">\u0110ang ch\u1EDD</span>'}
                      </td>
                      <td style="color:var(--text-secondary);">${e.elapsed_s?`${e.elapsed_s}s`:"\u2014"}</td>
                      <td style="text-align:right;">
                        ${r?`<button type="button" class="btn btn-secondary btn-sm" data-tm-go="${l(r)}">M\u1EDF</button>`:"\u2014"}
                      </td>
                    </tr>`}).join("")}
              </tbody>
            </table>
          </div>`:`
          <div style="padding:18px 8px;font-size:13px;color:var(--text-muted);">
            Hi\u1EC7n ch\u01B0a c\xF3 module AI n\xE0o \u0111ang ch\u1EA1y ho\u1EB7c x\u1EBFp h\xE0ng. Khi AI ch\u1EE7 ho\u1EB7c ng\u01B0\u1EDDi d\xF9ng g\u1ECDi c\xF4ng c\u1EE5, th\u1EE9 t\u1EF1 1, 2, 3, 4 s\u1EBD hi\u1EC3n th\u1ECB tr\u1EF1c ti\u1EBFp t\u1EA1i \u0111\xE2y.
          </div>`}
      </section>

      <section class="sx-card">
        <div class="sx-section-head">
          <h2>Model \u0111ang chi\u1EBFm d\u1EE5ng t\xE0i nguy\xEAn (${p.length})</h2>
          <span style="font-size:12px;color:var(--text-muted);">Ollama VRAM \xB7 Whisper \xB7 GPU Families</span>
        </div>
        ${p.length?`
          <div style="overflow-x:auto;">
            <table class="sx-files-table" style="border:none;">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Nh\xF3m</th>
                  <th>Chi\u1EBFm VRAM</th>
                  <th>Chi\u1EBFm RAM</th>
                  <th>T\u1ED5ng dung l\u01B0\u1EE3ng</th>
                  <th>Tr\u1EA1ng th\xE1i</th>
                </tr>
              </thead>
              <tbody>
                ${p.map(e=>`
                  <tr>
                    <td style="font-weight:600;font-family:var(--font-mono);font-size:12.5px;">${l(e.name)}</td>
                    <td><span class="mac-nav-badge">${l(e.family)}</span></td>
                    <td style="font-weight:600;color:var(--accent-primary);">${d(e.vram_mb)}</td>
                    <td style="color:var(--text-secondary);">${d(e.ram_mb)}</td>
                    <td style="color:var(--text-secondary);">${d(e.size_mb)}</td>
                    <td>${l(e.status)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>`:`
          <div style="padding:18px 8px;font-size:13px;color:var(--text-muted);">
            Ch\u01B0a c\xF3 model AI n\xE0o \u0111ang chi\u1EBFm VRAM. VRAM \u0111ang \u1EDF tr\u1EA1ng th\xE1i nh\xE0n r\u1ED7i.
          </div>`}
      </section>

      ${this._procsHtml()}

      ${u.length?`
        <section class="sx-card">
          <div class="sx-section-head">
            <h2>L\u1ECBch s\u1EED g\u1ECDi g\u1EA7n \u0111\xE2y</h2>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${u.map((e,r)=>`
              <div class="sx-list-row" style="cursor:default;">
                <span><span class="tm-order-pill" style="margin-right:8px;">${r+1}</span><b>${l(e.owner)}</b> <span class="mac-nav-badge" style="margin-left:6px;">${l(e.family)}</span></span>
                <small>${e.duration_s}s</small>
              </div>`).join("")}
          </div>
        </section>`:""}
    `,t.querySelectorAll("[data-tm-go]").forEach(e=>{e.onclick=()=>_.navigate(e.dataset.tmGo)}),t.querySelectorAll("[data-kill]").forEach(e=>{e.onclick=()=>this._kill(e)}),(x=t.querySelector("#btnReleaseVram"))==null||x.addEventListener("click",async()=>{try{let e=await fetch("/api/gpu/release",{method:"POST"}),r=await e.json().catch(()=>({}));if(!e.ok)throw new Error(r.error||"Kh\xF4ng th\u1EC3 gi\u1EA3i ph\xF3ng VRAM");c.emit("toast:show",{message:"\u0110\xE3 gi\u1EA3i ph\xF3ng VRAM th\xE0nh c\xF4ng",type:"success"})}catch(e){c.emit("toast:show",{message:e.message,type:"error"})}})},unmount(t){this._timer&&clearInterval(this._timer),this._timer=null,t&&(t.innerHTML="")}};export{U as systemStatusModule};
