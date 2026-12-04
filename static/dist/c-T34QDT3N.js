import{a as v}from"./c-MSZIOSMT.js";import{a as g}from"./c-4YVHA6KW.js";import{a as x}from"./c-M523RBZI.js";import{a as h}from"./c-UYIBINFJ.js";import{a as p}from"./c-2WLMTMHD.js";import{a as M}from"./c-3VUM7IAM.js";var l=e=>String(e!=null?e:"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]);function d(e){return e==null?"\u2014":e>=1024?`${(e/1024).toFixed(2)} GB`:`${Math.round(e)} MB`}function T(e){let s=Math.max(0,Math.floor(e||0)),a=Math.floor(s/3600),r=Math.floor(s%3600/60);return a>0?`${a}g ${r}p`:`${r}p ${s%60}s`}function c(e){return e>=88?"crit":e>=70?"warn":""}var k={id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"\u{1F4CA}",category:"System",description:"Theo d\xF5i CPU, RAM, GPU, th\u1EE9 t\u1EF1 module AI \u0111ang ch\u1EA1y (1, 2, 3, 4) v\xE0 model \u0111ang chi\u1EBFm t\xE0i nguy\xEAn",status:"active",_timer:null,_data:null,async render(e){this.unmount(e),this._data=g.getState().systemMonitor,this._draw(e);let s=async()=>{try{let a=await fetch("/api/system/monitor");if(a.status===401||a.status===403){this._denied=a.status===401?"login":"admin",this._stop(),this._draw(e);return}a.ok&&(this._data=await a.json(),g.setSystemMonitor(this._data),this._data.restricted&&(this._denied="admin",this._stop()),this._draw(e))}catch{}};this._denied=null,await s(),this._denied||(this._timer=setInterval(()=>{document.hidden||s()},2500))},_stop(){this._timer&&clearInterval(this._timer),this._timer=null},_draw(e){var y,$,b,f,_;if(this._denied){let t=this._denied==="login";e.innerHTML=`
        <div class="sx-page-header"><div><h1>T\xECnh tr\u1EA1ng m\xE1y</h1>
          <p>Th\xF4ng s\u1ED1 m\xE1y ch\u1EE7, model \u0111ang ch\u1EA1y v\xE0 h\xE0ng \u0111\u1EE3i AI ch\u1EC9 d\xE0nh cho qu\u1EA3n tr\u1ECB vi\xEAn.</p></div></div>
        <div class="sx-card" style="padding:32px;text-align:center;color:var(--text-secondary);">
          ${t?"\u0110\u0103ng nh\u1EADp b\u1EB1ng t\xE0i kho\u1EA3n qu\u1EA3n tr\u1ECB \u0111\u1EC3 xem trang n\xE0y.":"T\xE0i kho\u1EA3n c\u1EE7a b\u1EA1n kh\xF4ng c\xF3 quy\u1EC1n xem trang n\xE0y."}
          ${t?'<div style="margin-top:16px;"><button type="button" class="btn btn-primary" data-tm-go="/login">\u0110\u0103ng nh\u1EADp</button></div>':""}
        </div>`,e.querySelectorAll("[data-tm-go]").forEach(n=>{n.onclick=()=>v.navigate(n.dataset.tmGo)});return}let s=this._data;if(!s){e.innerHTML='<div class="sx-card" style="padding:40px;text-align:center;color:var(--text-muted);">\u0110ang \u0111\u1ECDc th\xF4ng s\u1ED1 h\u1EC7 th\u1ED1ng\u2026</div>';return}let a=s.cpu||{},r=s.ram||{},i=s.gpu||{},o=s.active_modules||[],m=s.models||[],u=s.recent_calls||[],w=t=>{var n;return((n=h.getModuleById(t))==null?void 0:n.name)||t||"H\u1EC7 th\u1ED1ng"},A=t=>{var n;return((n=h.getModuleById(t))==null?void 0:n.route)||null};e.innerHTML=`
      <div class="sx-page-header">
        <div>
          <h1>T\xECnh tr\u1EA1ng m\xE1y</h1>
          <p>Gi\xE1m s\xE1t t\xE0i nguy\xEAn th\u1EDDi gian th\u1EF1c \xB7 Uptime ${T(s.uptime_seconds)} \xB7 T\u1EF1 l\xE0m m\u1EDBi m\u1ED7i 2.5 gi\xE2y</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          ${x.isAdmin()?`
            <button type="button" class="btn btn-secondary btn-sm" id="btnReleaseVram">
              ${M("refresh",14,2)} Gi\u1EA3i ph\xF3ng VRAM
            </button>`:""}
        </div>
      </div>

      <section class="tm-grid" aria-label="Th\xF4ng s\u1ED1 ph\u1EA7n c\u1EE9ng">
        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">CPU</span>
            <span class="tm-metric-val">${(y=a.percent)!=null?y:0}%</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${c(a.percent)}" style="width:${Math.min(100,a.percent||0)}%"></div></div>
          <div class="tm-metric-sub">${a.cores_physical||"?"} nh\xE2n v\u1EADt l\xFD \xB7 ${a.cores_logical||"?"} lu\u1ED3ng${a.freq_mhz?` \xB7 ${a.freq_mhz} MHz`:""}</div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">RAM</span>
            <span class="tm-metric-val">${($=r.percent)!=null?$:0}%</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${c(r.percent)}" style="width:${Math.min(100,r.percent||0)}%"></div></div>
          <div class="tm-metric-sub">${d(r.used_mb)} / ${d(r.total_mb)} (tr\u1ED1ng ${d(r.available_mb)})</div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">GPU Compute</span>
            <span class="tm-metric-val">${i.available?`${(b=i.utilization_percent)!=null?b:0}%`:"N/A"}</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${c(i.utilization_percent)}" style="width:${Math.min(100,i.utilization_percent||0)}%"></div></div>
          <div class="tm-metric-sub">${l(i.name||"Kh\xF4ng c\xF3 GPU")}${i.temperature_c!=null?` \xB7 ${i.temperature_c}\xB0C`:""}${i.power_w!=null?` \xB7 ${i.power_w}W`:""}</div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">GPU VRAM</span>
            <span class="tm-metric-val">${i.available?`${(f=i.vram_percent)!=null?f:0}%`:"N/A"}</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${c(i.vram_percent)}" style="width:${Math.min(100,i.vram_percent||0)}%"></div></div>
          <div class="tm-metric-sub">${i.available?`${d(i.vram_used_mb)} / ${d(i.vram_total_mb)}`:"Ch\u1EA1y CPU"}</div>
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
                ${o.map(t=>{let n=A(t.module_id);return`
                    <tr>
                      <td><span class="tm-order-pill">${t.order}</span></td>
                      <td style="font-weight:600;">${l(w(t.module_id))}</td>
                      <td style="color:var(--text-secondary);">${l(t.task)}</td>
                      <td>
                        ${t.status==="running"?'<span style="display:inline-flex;align-items:center;gap:6px;color:var(--accent-primary);font-weight:600;">\u0110ang ch\u1EA1y <span class="mac-working-dots"><i></i><i></i><i></i></span></span>':'<span class="mac-nav-badge">\u0110ang ch\u1EDD</span>'}
                      </td>
                      <td style="color:var(--text-secondary);">${t.elapsed_s?`${t.elapsed_s}s`:"\u2014"}</td>
                      <td style="text-align:right;">
                        ${n?`<button type="button" class="btn btn-secondary btn-sm" data-tm-go="${l(n)}">M\u1EDF</button>`:"\u2014"}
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
          <h2>Model \u0111ang chi\u1EBFm d\u1EE5ng t\xE0i nguy\xEAn (${m.length})</h2>
          <span style="font-size:12px;color:var(--text-muted);">Ollama VRAM \xB7 Whisper \xB7 GPU Families</span>
        </div>
        ${m.length?`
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
                ${m.map(t=>`
                  <tr>
                    <td style="font-weight:600;font-family:var(--font-mono);font-size:12.5px;">${l(t.name)}</td>
                    <td><span class="mac-nav-badge">${l(t.family)}</span></td>
                    <td style="font-weight:600;color:var(--accent-primary);">${d(t.vram_mb)}</td>
                    <td style="color:var(--text-secondary);">${d(t.ram_mb)}</td>
                    <td style="color:var(--text-secondary);">${d(t.size_mb)}</td>
                    <td>${l(t.status)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>`:`
          <div style="padding:18px 8px;font-size:13px;color:var(--text-muted);">
            Ch\u01B0a c\xF3 model AI n\xE0o \u0111ang chi\u1EBFm VRAM. VRAM \u0111ang \u1EDF tr\u1EA1ng th\xE1i nh\xE0n r\u1ED7i.
          </div>`}
      </section>

      ${u.length?`
        <section class="sx-card">
          <div class="sx-section-head">
            <h2>L\u1ECBch s\u1EED g\u1ECDi g\u1EA7n \u0111\xE2y</h2>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${u.map((t,n)=>`
              <div class="sx-list-row" style="cursor:default;">
                <span><span class="tm-order-pill" style="margin-right:8px;">${n+1}</span><b>${l(t.owner)}</b> <span class="mac-nav-badge" style="margin-left:6px;">${l(t.family)}</span></span>
                <small>${t.duration_s}s</small>
              </div>`).join("")}
          </div>
        </section>`:""}
    `,e.querySelectorAll("[data-tm-go]").forEach(t=>{t.onclick=()=>v.navigate(t.dataset.tmGo)}),(_=e.querySelector("#btnReleaseVram"))==null||_.addEventListener("click",async()=>{try{let t=await fetch("/api/gpu/release",{method:"POST"}),n=await t.json().catch(()=>({}));if(!t.ok)throw new Error(n.error||"Kh\xF4ng th\u1EC3 gi\u1EA3i ph\xF3ng VRAM");p.emit("toast:show",{message:"\u0110\xE3 gi\u1EA3i ph\xF3ng VRAM th\xE0nh c\xF4ng",type:"success"})}catch(t){p.emit("toast:show",{message:t.message,type:"error"})}})},unmount(e){this._timer&&clearInterval(this._timer),this._timer=null,e&&(e.innerHTML="")}};export{k as systemStatusModule};
