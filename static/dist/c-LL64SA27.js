import{a as c}from"./c-ACOCB25U.js";import{a as s}from"./c-7SQBCFL7.js";import"./c-MSZIOSMT.js";import"./c-4YVHA6KW.js";import"./c-M523RBZI.js";import"./c-UYIBINFJ.js";import"./c-2WLMTMHD.js";import{a as l}from"./c-3VUM7IAM.js";var p=t=>String(t!=null?t:"").replace(/[&<>"']/g,i=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[i]),v={id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"\u26A1",category:"Workspace",description:"M\xF4i tr\u01B0\u1EDDng Multi-Agent Hybrid (Visual Canvas \xB7 Playwright Browser \xB7 Code \xB7 Replay)",status:"active",_swarm:null,async render(t){var a;document.body.classList.add("route-studio"),s.loaded||await s.loadAll().catch(()=>{});let i=s.projects||[],r=sessionStorage.getItem("zeroxai_studio_run")||null;r&&sessionStorage.removeItem("zeroxai_studio_run"),t.innerHTML=`
      <div class="sw-studio-page">
        <form class="sw-launch-bar" id="swStudioLaunchForm">
          <div style="display:flex;align-items:center;gap:8px;">
            <strong style="font-size:14px;white-space:nowrap;">${l("sparkle",15,2)} Agent Studio</strong>
            <select id="swStudioProj" class="sx-composer-select" style="max-width:190px;">
              <option value="">Kh\xF4ng g\u1EAFn d\u1EF1 \xE1n</option>
              ${i.map(e=>`<option value="${p(e.id)}">${p(e.name)}</option>`).join("")}
            </select>
          </div>
          <input id="swStudioGoal" class="zs-input" placeholder="Giao m\u1EE5c ti\xEAu cho \u0111\u1ED9i Agent (vd: X\xE2y d\u1EF1ng website qu\u1EA3n l\xFD ti\u1EBFn \u0111\u1ED9 d\u1EF1 \xE1n v\u1EDBi \u0111\u1EA7y \u0111\u1EE7 giao di\u1EC7n, API & ki\u1EC3m th\u1EED)\u2026" required />
          <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--text-secondary);white-space:nowrap;">
            <input type="checkbox" id="swStudioApprove" /> Duy\u1EC7t tr\u01B0\u1EDBc khi nghi\u1EC7m thu
          </label>
          <button type="submit" class="mac-btn mac-btn-primary" style="white-space:nowrap;">Kh\u1EDFi ch\u1EA1y \u0110\u1ED9i Agent</button>
        </form>
        <div id="swStudioMount" style="flex:1;min-height:0;display:flex;"></div>
      </div>
    `,this._swarm=new c({compact:!1}),this._swarm.mount(t.querySelector("#swStudioMount"),{runId:r}),(a=t.querySelector("#swStudioLaunchForm"))==null||a.addEventListener("submit",async e=>{var u,d;e.preventDefault();let o=t.querySelector("#swStudioGoal"),n=((o==null?void 0:o.value)||"").trim();if(!n)return;let m=((u=t.querySelector("#swStudioProj"))==null?void 0:u.value)||null,w=!!((d=t.querySelector("#swStudioApprove"))!=null&&d.checked);o.value="",await this._swarm.startRun({goal:n,projectId:m,requireApproval:w})})},unmount(t){document.body.classList.remove("route-studio"),this._swarm&&(this._swarm.unmount(),this._swarm=null),t&&(t.innerHTML="")}};export{v as studioModule};
