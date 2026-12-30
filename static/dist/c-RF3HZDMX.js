import{a}from"./c-OYXBYBGY.js";import"./c-4KIUYI4S.js";import{a as v,b as m}from"./c-BUFCSN43.js";import"./c-EXE2CDWE.js";import{a as d}from"./c-2WLMTMHD.js";import{a as C}from"./c-UYIBINFJ.js";import{a as c,b as I}from"./c-UDTOIZFL.js";var o=s=>String(s!=null?s:"").replace(/[&<>"']/g,r=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[r]),R={id:"projects",name:"Projects",route:"/projects",icon:"\u{1F5C2}\uFE0F",category:"Workspace",description:"Qu\u1EA3n l\xFD kh\xF4ng gian d\u1EF1 \xE1n: h\u1ED9i tho\u1EA1i, t\u1EC7p, \u0111\u1EA7u vi\u1EC7c v\xE0 c\xF4ng c\u1EE5 AI li\xEAn k\u1EBFt",status:"active",_creating:!1,_unsub:null,async render(s){this.unmount(s),a.loaded||await a.loadAll();let r=d.on("workspace:updated",()=>this._draw(s)),l=d.on("projects:open-new",()=>{this._creating=!0,this._draw(s)});this._unsub=()=>{r==null||r(),l==null||l()},this._draw(s)},_draw(s){var j,w,k,$,_,P,S,T,A,q;let r=a.projects,l=v.getState().activeProjectId;(!l||!r.some(t=>t.id===l))&&(l=((j=r[0])==null?void 0:j.id)||null);let e=r.find(t=>t.id===l)||null,z=C.getAllModules().filter(t=>!["catalog","chat","projects","files","apps","login","admin"].includes(t.id)&&!t.hidden),g=e?a.conversations.filter(t=>t.project_id===e.id):[],h=e?a.files.filter(t=>t.project_id===e.id):[],u=(e==null?void 0:e.tasks)||[],x=u.filter(t=>t.done).length,f=u.length?Math.round(x/u.length*100):0;s.innerHTML=`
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
          <div class="mac-nav-group-label" style="margin-bottom:8px;">Danh s\xE1ch d\u1EF1 \xE1n (${r.length})</div>
          ${r.length?r.map(t=>`
            <button type="button" class="mac-nav-btn ${t.id===(e==null?void 0:e.id)?"active":""}" data-sel-proj="${o(t.id)}">
              <span class="mac-nav-ic">${c("projects",15,1.9)}</span>
              <span class="mac-nav-label">${o(t.name)}</span>
            </button>`).join(""):'<div style="padding:14px 10px;font-size:12.5px;color:var(--text-muted);">Ch\u01B0a c\xF3 d\u1EF1 \xE1n n\xE0o.</div>'}
        </div>

        <div style="display:flex;flex-direction:column;gap:14px;">
          ${e?`
            <div class="sx-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
                <div>
                  <h2 style="font-size:19px;font-weight:700;">${o(e.name)}</h2>
                  <p style="font-size:13.5px;color:var(--text-secondary);margin-top:4px;">${o(e.description||"Ch\u01B0a c\xF3 m\xF4 t\u1EA3 cho d\u1EF1 \xE1n n\xE0y.")}</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-sm" id="btnProjToGenReport">${c("file",14,2)} G\u1EEDi sang GenReport</button>
                  <button type="button" class="btn btn-primary btn-sm" id="btnProjNewChat">${c("chat",14,2)} Chat trong d\u1EF1 \xE1n</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="btnDelProj" title="X\xF3a d\u1EF1 \xE1n">${c("trash",14,2)}</button>
                </div>
              </div>
              <div style="margin-top:12px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);margin-bottom:4px;">
                  <span>Ti\u1EBFn \u0111\u1ED9 ho\xE0n th\xE0nh</span>
                  <strong>${x}/${u.length} \u0111\u1EA7u vi\u1EC7c (${f}%)</strong>
                </div>
                <div style="height:7px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;">
                  <div style="height:100%;width:${f}%;background:var(--primary, #6366f1);border-radius:999px;transition:width .25s ease;"></div>
                </div>
              </div>
            </div>

            <div class="sx-overview-grid">
              <div class="sx-card">
                <div class="sx-section-head">
                  <h2>\u0110\u1EA7u vi\u1EC7c (${u.length})</h2>
                  <button type="button" class="btn btn-secondary btn-sm" id="btnAiTasks">${c("spark",13,2)} AI Chia nh\u1ECF \u0111\u1EA7u vi\u1EC7c</button>
                </div>
                <form id="projTaskForm" style="display:flex;gap:6px;margin-bottom:10px;">
                  <input class="form-input" name="task" placeholder="Th\xEAm \u0111\u1EA7u vi\u1EC7c m\u1EDBi\u2026" style="height:34px;font-size:13px;" />
                  <button type="submit" class="btn btn-secondary btn-sm">Th\xEAm</button>
                </form>
                ${u.length?u.map((t,n)=>`
                  <div style="display:flex;align-items:center;gap:8px;padding:6px 4px;font-size:13px;">
                    <label style="display:flex;align-items:center;gap:8px;flex:1;cursor:pointer;">
                      <input type="checkbox" data-toggle-task="${n}" ${t.done?"checked":""} />
                      <span style="${t.done?"text-decoration:line-through;color:var(--text-muted);":""}">${o(t.title)}</span>
                    </label>
                    <button type="button" class="mac-icon-btn" data-del-task="${n}" title="X\xF3a \u0111\u1EA7u vi\u1EC7c" style="opacity:0.75;">\xD7</button>
                  </div>`).join(""):'<div style="font-size:12.5px;color:var(--text-muted);">Ch\u01B0a c\xF3 \u0111\u1EA7u vi\u1EC7c. B\u1EA5m "AI Chia nh\u1ECF \u0111\u1EA7u vi\u1EC7c" \u0111\u1EC3 g\u1EE3i \xFD t\u1EF1 \u0111\u1ED9ng!</div>'}
              </div>

              <div class="sx-card">
                <div class="sx-section-head">
                  <h2>H\u1ED9i tho\u1EA1i li\xEAn k\u1EBFt (${g.length})</h2>
                </div>
                ${g.length?g.map(t=>`
                  <button type="button" class="sx-list-row" data-open-conv="${o(t.id)}">
                    <span>${o(t.title)}</span>
                    <small>${(t.messages||[]).length} tin</small>
                  </button>`).join(""):'<div style="font-size:12.5px;color:var(--text-muted);">Ch\u01B0a c\xF3 h\u1ED9i tho\u1EA1i g\u1EAFn v\u1EDBi d\u1EF1 \xE1n n\xE0y.</div>'}
              </div>
            </div>

            <div class="sx-card">
              <div class="sx-section-head">
                <h2>T\u1EC7p tin d\u1EF1 \xE1n (${h.length})</h2>
                <div style="display:flex;gap:8px;align-items:center;">
                  <input type="file" id="projUploadInput" multiple hidden />
                  <button type="button" class="btn btn-secondary btn-sm" id="btnProjUpload">${c("upload",13,2)} T\u1EA3i t\u1EC7p v\xE0o d\u1EF1 \xE1n</button>
                  <button type="button" class="sx-link-btn" data-go="/files">M\u1EDF Files & Assets \u2192</button>
                </div>
              </div>
              ${h.length?h.map(t=>`
                <div class="sx-list-row">
                  <a href="${o(t.url)}?download=1" download="${o(t.name)}" style="color:inherit;text-decoration:none;">${o(t.name)}</a>
                  <small>${o(t.kind)}</small>
                </div>`).join(""):'<div style="font-size:12.5px;color:var(--text-muted);">Ch\u01B0a c\xF3 t\u1EC7p g\u1EAFn v\u1EDBi d\u1EF1 \xE1n n\xE0y.</div>'}
            </div>

            <div class="sx-card">
              <div class="sx-section-head">
                <h2>M\u1EDF nhanh c\xF4ng c\u1EE5 AI trong ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n</h2>
              </div>
              <div class="sx-apps-mini">
                ${z.slice(0,6).map(t=>`
                  <button type="button" class="sx-cap-card" data-go="${o(t.route)}">
                    <span class="sx-cap-ic">${I(t,16,1.9)}</span>
                    <div><b>${o(t.name)}</b><small>${o(t.category)}</small></div>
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
    `,(w=s.querySelector("#btnNewProject"))==null||w.addEventListener("click",()=>{this._creating=!this._creating,this._draw(s)}),(k=s.querySelector("#cancelNewProj"))==null||k.addEventListener("click",()=>{this._creating=!1,this._draw(s)}),($=s.querySelector("#newProjectForm"))==null||$.addEventListener("submit",async t=>{t.preventDefault();let n=new FormData(t.target),i=await a.createProject({name:String(n.get("name")||"").trim(),description:String(n.get("description")||"").trim()});v.setActiveProject(i.id),v.addNotification({title:`\u0110\xE3 t\u1EA1o d\u1EF1 \xE1n "${i.name}"`,route:"/projects"}),this._creating=!1,this._draw(s)}),s.querySelectorAll("[data-sel-proj]").forEach(t=>{t.onclick=()=>{v.setActiveProject(t.dataset.selProj),this._draw(s)}}),(_=s.querySelector("#btnProjNewChat"))==null||_.addEventListener("click",async()=>{if(!e)return;let t=await a.createConversation({title:`Chat \xB7 ${e.name}`,project_id:e.id});sessionStorage.setItem("sonxit_open_conv",t.id),m.navigate("/chat")}),(P=s.querySelector("#btnDelProj"))==null||P.addEventListener("click",async()=>{e&&(await a.deleteProject(e.id),v.getState().activeProjectId===e.id&&v.setActiveProject(null),d.emit("toast:show",{message:"\u0110\xE3 x\xF3a d\u1EF1 \xE1n",type:"info"}))}),(S=s.querySelector("#projTaskForm"))==null||S.addEventListener("submit",async t=>{if(t.preventDefault(),!e)return;let n=String(new FormData(t.target).get("task")||"").trim();if(!n)return;let i=[...e.tasks||[],{title:n,done:!1}];await a.updateProject(e.id,{tasks:i})}),s.querySelectorAll("[data-toggle-task]").forEach(t=>{t.onchange=async()=>{if(!e)return;let n=Number(t.dataset.toggleTask),i=(e.tasks||[]).map((y,b)=>b===n?{...y,done:t.checked}:y);await a.updateProject(e.id,{tasks:i})}}),s.querySelectorAll("[data-del-task]").forEach(t=>{t.onclick=async()=>{if(!e)return;let n=Number(t.dataset.delTask),i=(e.tasks||[]).filter((y,b)=>b!==n);await a.updateProject(e.id,{tasks:i})}}),(T=s.querySelector("#btnAiTasks"))==null||T.addEventListener("click",async t=>{if(!e)return;let n=t.currentTarget;n.disabled=!0,n.textContent="\u0110ang chia nh\u1ECF...";try{let i=await a.aiBreakTasks(e.id);d.emit("toast:show",{message:`\u0110\xE3 g\u1EE3i \xFD th\xEAm ${((i==null?void 0:i.added)||[]).length} \u0111\u1EA7u vi\u1EC7c!`,type:"success"})}catch(i){d.emit("toast:show",{message:i.message,type:"error"})}finally{n.disabled=!1}}),(A=s.querySelector("#btnProjToGenReport"))==null||A.addEventListener("click",()=>{if(!e)return;let t=(e.tasks||[]).map(n=>`[${e.name}] ${n.title} (${n.done?"100%":"60%"})`);if(!t.length){d.emit("toast:show",{message:"D\u1EF1 \xE1n ch\u01B0a c\xF3 \u0111\u1EA7u vi\u1EC7c n\xE0o \u0111\u1EC3 g\u1EEDi sang GenReport.",type:"warning"});return}sessionStorage.setItem("pm_genreport_notes",t.join(`
`)),m.navigate("/genreport")});let p=s.querySelector("#projUploadInput");(q=s.querySelector("#btnProjUpload"))==null||q.addEventListener("click",()=>p==null?void 0:p.click()),p==null||p.addEventListener("change",async()=>{if(e){for(let t of Array.from(p.files||[]))try{await a.uploadFile(t,{project_id:e.id,source:`Project: ${e.name}`}),d.emit("toast:show",{message:`\u0110\xE3 t\u1EA3i ${t.name} v\xE0o d\u1EF1 \xE1n`,type:"success"})}catch(n){d.emit("toast:show",{message:n.message,type:"error"})}p.value=""}}),s.querySelectorAll("[data-open-conv]").forEach(t=>{t.onclick=()=>{sessionStorage.setItem("sonxit_open_conv",t.dataset.openConv),m.navigate("/chat")}}),s.querySelectorAll("[data-go]").forEach(t=>{t.onclick=()=>m.navigate(t.dataset.go)})},unmount(s){this._unsub&&this._unsub(),this._unsub=null,s&&(s.innerHTML="")}};export{R as projectsModule};
