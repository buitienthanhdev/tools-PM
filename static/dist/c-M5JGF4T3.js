import{a}from"./c-7SQBCFL7.js";import{a as v}from"./c-MSZIOSMT.js";import{a as l}from"./c-4YVHA6KW.js";import"./c-M523RBZI.js";import{a as $}from"./c-UYIBINFJ.js";import{a as p}from"./c-2WLMTMHD.js";import{a as c,b as k}from"./c-3VUM7IAM.js";var n=e=>String(e!=null?e:"").replace(/[&<>"']/g,i=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[i]),I={id:"projects",name:"Projects",route:"/projects",icon:"\u{1F5C2}\uFE0F",category:"Workspace",description:"Qu\u1EA3n l\xFD kh\xF4ng gian d\u1EF1 \xE1n: h\u1ED9i tho\u1EA1i, t\u1EC7p, \u0111\u1EA7u vi\u1EC7c v\xE0 c\xF4ng c\u1EE5 AI li\xEAn k\u1EBFt",status:"active",_creating:!1,_unsub:null,async render(e){this.unmount(e),a.loaded||await a.loadAll();let i=p.on("workspace:updated",()=>this._draw(e)),d=p.on("projects:open-new",()=>{this._creating=!0,this._draw(e)});this._unsub=()=>{i==null||i(),d==null||d()},this._draw(e)},_draw(e){var g,h,x,b,y,f,j;let i=a.projects,d=l.getState().activeProjectId;(!d||!i.some(t=>t.id===d))&&(d=((g=i[0])==null?void 0:g.id)||null);let s=i.find(t=>t.id===d)||null,_=$.getAllModules().filter(t=>!["catalog","chat","projects","files","apps","login","admin"].includes(t.id)&&!t.hidden),m=s?a.conversations.filter(t=>t.project_id===s.id):[],u=s?a.files.filter(t=>t.project_id===s.id):[];e.innerHTML=`
      <div class="sx-page-header">
        <div>
          <h1>Projects</h1>
          <p>Kh\xF4ng gian l\xE0m vi\u1EC7c b\u1EC1n v\u1EEFng k\u1EBFt n\u1ED1i h\u1ED9i tho\u1EA1i AI, t\u1EC7p tin v\xE0 c\xE1c \u1EE9ng d\u1EE5ng chuy\xEAn s\xE2u.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btnNewProject">
          ${c("plus",15,2)} T\u1EA1o d\u1EF1 \xE1n m\u1EDBi
        </button>
      </div>

      ${this._creating?`
        <form class="sx-card" id="newProjectForm" style="display:flex;flex-direction:column;gap:12px;">
          <div style="font-weight:600;font-size:15px;">D\u1EF1 \xE1n m\u1EDBi</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div>
              <label class="form-label">T\xEAn d\u1EF1 \xE1n</label>
              <input class="form-input" name="name" required placeholder="VD: B\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 Q4" />
            </div>
            <div>
              <label class="form-label">M\xF4 t\u1EA3 ng\u1EAFn</label>
              <input class="form-input" name="description" placeholder="M\u1EE5c ti\xEAu ho\u1EB7c ph\u1EA1m vi c\xF4ng vi\u1EC7c\u2026" />
            </div>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="btn btn-secondary btn-sm" id="cancelNewProj">H\u1EE7y</button>
            <button type="submit" class="btn btn-primary btn-sm">T\u1EA1o d\u1EF1 \xE1n</button>
          </div>
        </form>`:""}

      <div style="display:grid;grid-template-columns:minmax(220px, 280px) 1fr;gap:16px;align-items:start;">
        <div class="sx-card" style="padding:10px;">
          <div class="mac-nav-group-label" style="margin-bottom:8px;">Danh s\xE1ch d\u1EF1 \xE1n (${i.length})</div>
          ${i.length?i.map(t=>`
            <button type="button" class="mac-nav-btn ${t.id===(s==null?void 0:s.id)?"active":""}" data-sel-proj="${n(t.id)}">
              <span class="mac-nav-ic">${c("projects",15,1.9)}</span>
              <span class="mac-nav-label">${n(t.name)}</span>
            </button>`).join(""):'<div style="padding:14px 10px;font-size:12.5px;color:var(--text-muted);">Ch\u01B0a c\xF3 d\u1EF1 \xE1n n\xE0o.</div>'}
        </div>

        <div style="display:flex;flex-direction:column;gap:14px;">
          ${s?`
            <div class="sx-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
                <div>
                  <h2 style="font-size:19px;font-weight:700;">${n(s.name)}</h2>
                  <p style="font-size:13.5px;color:var(--text-secondary);margin-top:4px;">${n(s.description||"Ch\u01B0a c\xF3 m\xF4 t\u1EA3 cho d\u1EF1 \xE1n n\xE0y.")}</p>
                </div>
                <div style="display:flex;gap:8px;">
                  <button type="button" class="btn btn-primary btn-sm" id="btnProjNewChat">${c("chat",14,2)} Chat trong d\u1EF1 \xE1n</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="btnDelProj" title="X\xF3a d\u1EF1 \xE1n">${c("trash",14,2)}</button>
                </div>
              </div>
            </div>

            <div class="sx-overview-grid">
              <div class="sx-card">
                <div class="sx-section-head">
                  <h2>\u0110\u1EA7u vi\u1EC7c (${(s.tasks||[]).length})</h2>
                </div>
                <form id="projTaskForm" style="display:flex;gap:6px;margin-bottom:10px;">
                  <input class="form-input" name="task" placeholder="Th\xEAm \u0111\u1EA7u vi\u1EC7c m\u1EDBi\u2026" style="height:34px;font-size:13px;" />
                  <button type="submit" class="btn btn-secondary btn-sm">Th\xEAm</button>
                </form>
                ${(s.tasks||[]).length?s.tasks.map((t,o)=>`
                  <label style="display:flex;align-items:center;gap:8px;padding:6px 4px;font-size:13px;cursor:pointer;">
                    <input type="checkbox" data-toggle-task="${o}" ${t.done?"checked":""} />
                    <span style="flex:1;${t.done?"text-decoration:line-through;color:var(--text-muted);":""}">${n(t.title)}</span>
                  </label>`).join(""):'<div style="font-size:12.5px;color:var(--text-muted);">Ch\u01B0a c\xF3 \u0111\u1EA7u vi\u1EC7c.</div>'}
              </div>

              <div class="sx-card">
                <div class="sx-section-head">
                  <h2>H\u1ED9i tho\u1EA1i li\xEAn k\u1EBFt (${m.length})</h2>
                </div>
                ${m.length?m.map(t=>`
                  <button type="button" class="sx-list-row" data-open-conv="${n(t.id)}">
                    <span>${n(t.title)}</span>
                    <small>${(t.messages||[]).length} tin</small>
                  </button>`).join(""):'<div style="font-size:12.5px;color:var(--text-muted);">Ch\u01B0a c\xF3 h\u1ED9i tho\u1EA1i g\u1EAFn v\u1EDBi d\u1EF1 \xE1n n\xE0y.</div>'}
              </div>
            </div>

            <div class="sx-card">
              <div class="sx-section-head">
                <h2>T\u1EC7p tin d\u1EF1 \xE1n (${u.length})</h2>
                <button type="button" class="sx-link-btn" data-go="/files">M\u1EDF Files & Assets \u2192</button>
              </div>
              ${u.length?u.map(t=>`
                <div class="sx-list-row">
                  <span>${n(t.name)}</span>
                  <small>${n(t.kind)}</small>
                </div>`).join(""):'<div style="font-size:12.5px;color:var(--text-muted);">Ch\u01B0a c\xF3 t\u1EC7p g\u1EAFn v\u1EDBi d\u1EF1 \xE1n n\xE0y.</div>'}
            </div>

            <div class="sx-card">
              <div class="sx-section-head">
                <h2>M\u1EDF nhanh c\xF4ng c\u1EE5 AI trong ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n</h2>
              </div>
              <div class="sx-apps-mini">
                ${_.slice(0,6).map(t=>`
                  <button type="button" class="sx-cap-card" data-go="${n(t.route)}">
                    <span class="sx-cap-ic">${k(t,16,1.9)}</span>
                    <div><b>${n(t.name)}</b><small>${n(t.category)}</small></div>
                  </button>`).join("")}
              </div>
            </div>
          `:`
            <div class="sx-card" style="text-align:center;padding:48px 16px;color:var(--text-muted);">
              <div style="margin-bottom:8px;">${c("projects",28,1.6)}</div>
              <div style="font-size:15px;font-weight:600;color:var(--text-primary);margin-bottom:4px;">T\u1EA1o d\u1EF1 \xE1n \u0111\u1EA7u ti\xEAn c\u1EE7a b\u1EA1n</div>
              <div style="font-size:13px;">D\u1EF1 \xE1n gi\xFAp gom nh\xF3m h\u1ED9i tho\u1EA1i AI, t\u1EC7p tin v\xE0 c\xF4ng vi\u1EC7c theo t\u1EEBng ch\u1EE7 \u0111\u1EC1.</div>
            </div>`}
        </div>
      </div>
    `,(h=e.querySelector("#btnNewProject"))==null||h.addEventListener("click",()=>{this._creating=!this._creating,this._draw(e)}),(x=e.querySelector("#cancelNewProj"))==null||x.addEventListener("click",()=>{this._creating=!1,this._draw(e)}),(b=e.querySelector("#newProjectForm"))==null||b.addEventListener("submit",async t=>{t.preventDefault();let o=new FormData(t.target),r=await a.createProject({name:String(o.get("name")||"").trim(),description:String(o.get("description")||"").trim()});l.setActiveProject(r.id),l.addNotification({title:`\u0110\xE3 t\u1EA1o d\u1EF1 \xE1n "${r.name}"`,route:"/projects"}),this._creating=!1,this._draw(e)}),e.querySelectorAll("[data-sel-proj]").forEach(t=>{t.onclick=()=>{l.setActiveProject(t.dataset.selProj),this._draw(e)}}),(y=e.querySelector("#btnProjNewChat"))==null||y.addEventListener("click",async()=>{if(!s)return;let t=await a.createConversation({title:`Chat \xB7 ${s.name}`,project_id:s.id});sessionStorage.setItem("sonxit_open_conv",t.id),v.navigate("/chat")}),(f=e.querySelector("#btnDelProj"))==null||f.addEventListener("click",async()=>{s&&(await a.deleteProject(s.id),l.getState().activeProjectId===s.id&&l.setActiveProject(null),p.emit("toast:show",{message:"\u0110\xE3 x\xF3a d\u1EF1 \xE1n",type:"info"}))}),(j=e.querySelector("#projTaskForm"))==null||j.addEventListener("submit",async t=>{if(t.preventDefault(),!s)return;let o=String(new FormData(t.target).get("task")||"").trim();if(!o)return;let r=[...s.tasks||[],{title:o,done:!1}];await a.updateProject(s.id,{tasks:r})}),e.querySelectorAll("[data-toggle-task]").forEach(t=>{t.onchange=async()=>{if(!s)return;let o=Number(t.dataset.toggleTask),r=(s.tasks||[]).map((w,P)=>P===o?{...w,done:t.checked}:w);await a.updateProject(s.id,{tasks:r})}}),e.querySelectorAll("[data-open-conv]").forEach(t=>{t.onclick=()=>{sessionStorage.setItem("sonxit_open_conv",t.dataset.openConv),v.navigate("/chat")}}),e.querySelectorAll("[data-go]").forEach(t=>{t.onclick=()=>v.navigate(t.dataset.go)})},unmount(e){this._unsub&&this._unsub(),this._unsub=null,e&&(e.innerHTML="")}};export{I as projectsModule};
