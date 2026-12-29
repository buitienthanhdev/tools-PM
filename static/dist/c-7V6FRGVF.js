import{a as p}from"./c-GPA7SXIH.js";import{a as i}from"./c-CVGPMXSC.js";import"./c-E3WSAWX2.js";import"./c-3V2LNFBT.js";import"./c-EXE2CDWE.js";import"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as c}from"./c-UDTOIZFL.js";var m=t=>String(t!=null?t:"").replace(/[&<>"']/g,a=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[a]),S={id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"\u26A1",category:"Workspace",description:"M\xF4i tr\u01B0\u1EDDng Multi-Agent Hybrid (Visual Canvas \xB7 Playwright Browser \xB7 Code \xB7 Replay)",status:"active",_swarm:null,async render(t){var r;document.body.classList.add("route-studio"),i.loaded||await i.loadAll().catch(()=>{});let a=i.projects||[],n=sessionStorage.getItem("zeroxai_studio_run")||null;n&&sessionStorage.removeItem("zeroxai_studio_run"),t.innerHTML=`
      <div class="sw-studio-page">
        <form class="sw-launch-bar" id="swStudioLaunchForm">
          <div style="display:flex;align-items:center;gap:8px;">
            <strong style="font-size:14px;white-space:nowrap;">${c("spark",15,2)} Agent Studio</strong>
            <select id="swStudioProj" class="sx-composer-select" style="max-width:170px;">
              <option value="">Kh\xF4ng g\u1EAFn d\u1EF1 \xE1n</option>
              ${a.map(e=>`<option value="${m(e.id)}">${m(e.name)}</option>`).join("")}
            </select>
            <select id="swStudioMode" class="sx-composer-select" style="max-width:175px;" title="Ch\u1EBF \u0111\u1ED9 \u0111i\u1EC1u ph\u1ED1i Multi-Agent">
              <option value="auto">T\u1EF1 \u0111\u1ED9ng (Auto)</option>
              <option value="build_project">X\xE2y d\u1EF1ng \u1EE8ng d\u1EE5ng</option>
              <option value="research_deliverable">Nghi\xEAn c\u1EE9u & T\xE0i li\u1EC7u</option>
              <option value="pm_report">B\xE1o c\xE1o PM & S\u1ED1 li\u1EC7u</option>
            </select>
          </div>
          <input id="swStudioGoal" class="zs-input" placeholder="Giao m\u1EE5c ti\xEAu cho \u0111\u1ED9i Agent (vd: X\xE2y d\u1EF1ng website qu\u1EA3n l\xFD ti\u1EBFn \u0111\u1ED9 d\u1EF1 \xE1n v\u1EDBi \u0111\u1EA7y \u0111\u1EE7 giao di\u1EC7n, API & ki\u1EC3m th\u1EED)\u2026" required />
          <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--text-secondary);white-space:nowrap;">
            <input type="checkbox" id="swStudioApprove" /> Duy\u1EC7t tr\u01B0\u1EDBc khi nghi\u1EC7m thu
          </label>
          <button type="submit" class="mac-btn mac-btn-primary" style="white-space:nowrap;">Kh\u1EDFi ch\u1EA1y \u0110\u1ED9i Agent</button>
        </form>
        <div style="display:flex;gap:8px;flex-wrap:wrap;padding:6px 14px;border-bottom:1px solid var(--border-color);background:rgba(255,255,255,0.02);font-size:12px;align-items:center;">
          <span style="color:var(--text-dim);">Nhi\u1EC7m v\u1EE5 m\u1EABu:</span>
          <button type="button" class="btn btn-secondary btn-sm" data-studio-preset="auto" data-goal="X\xE2y d\u1EF1ng dashboard qu\u1EA3n l\xFD ti\u1EBFn \u0111\u1ED9 d\u1EF1 \xE1n & chi ph\xED ho\xE0n ch\u1EC9nh (HTML/JS/CSS) v\xE0 ki\u1EC3m th\u1EED tr\u1EF1c quan b\u1EB1ng tr\xECnh duy\u1EC7t">\u{1F310} D\u1EF1ng Web Dashboard</button>
          <button type="button" class="btn btn-secondary btn-sm" data-studio-preset="research_deliverable" data-goal="Nghi\xEAn c\u1EE9u xu h\u01B0\u1EDBng AI Agent 2026 t\u1EEB nhi\u1EC1u ngu\u1ED3n, \u0111\u1ED1i chi\u1EBFu s\u1ED1 li\u1EC7u v\xE0 xu\u1EA5t b\xE1o c\xE1o Word + b\u1EA3ng t\xEDnh Excel t\u1ED5ng h\u1EE3p">\u{1F4CA} Nghi\xEAn c\u1EE9u & Xu\u1EA5t Word/Excel</button>
          <button type="button" class="btn btn-secondary btn-sm" data-studio-preset="pm_report" data-goal="T\u1ED5ng h\u1EE3p ng\u1EEF c\u1EA3nh Workspace & d\u1EEF li\u1EC7u c\xE1c c\xF4ng c\u1EE5 hi\u1EC7n c\xF3, ph\xE2n t\xEDch ti\u1EBFn \u0111\u1ED9 v\xE0 xu\u1EA5t b\xE1o c\xE1o PM chuy\xEAn nghi\u1EC7p">\u{1F4D1} B\xE1o c\xE1o PM T\u1ED5ng h\u1EE3p</button>
        </div>
        <div id="swStudioMount" style="flex:1;min-height:0;display:flex;"></div>
      </div>
    `,this._swarm=new p({compact:!1}),this._swarm.mount(t.querySelector("#swStudioMount"),{runId:n}),t.querySelectorAll("[data-studio-preset]").forEach(e=>{e.addEventListener("click",()=>{let o=t.querySelector("#swStudioGoal"),s=t.querySelector("#swStudioMode");o&&(o.value=e.dataset.goal||"",o.focus()),s&&e.dataset.studioPreset&&(s.value=e.dataset.studioPreset)})}),(r=t.querySelector("#swStudioLaunchForm"))==null||r.addEventListener("submit",async e=>{var u,d,l;e.preventDefault();let o=t.querySelector("#swStudioGoal"),s=((o==null?void 0:o.value)||"").trim();if(!s)return;let g=((u=t.querySelector("#swStudioProj"))==null?void 0:u.value)||null,h=((d=t.querySelector("#swStudioMode"))==null?void 0:d.value)||"auto",y=!!((l=t.querySelector("#swStudioApprove"))!=null&&l.checked);o.value="",await this._swarm.startRun({goal:s,projectId:g,requireApproval:y,mode:h})})},unmount(t){document.body.classList.remove("route-studio"),this._swarm&&(this._swarm.unmount(),this._swarm=null),t&&(t.innerHTML="")}};export{S as studioModule};
