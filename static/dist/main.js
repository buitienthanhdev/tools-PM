import{a as P}from"./c-T7IPFF7B.js";import{a as w}from"./c-RXZS7EVM.js";import{a as q}from"./c-SU63WR5G.js";import{a as r,b}from"./c-IJWARXYM.js";import{a as m}from"./c-2WLMTMHD.js";import{a as k}from"./c-UYIBINFJ.js";import{a as g,b as H}from"./c-7YCKE3SP.js";var D=class{constructor(){this.container=document.createElement("div"),this.container.className="toast-container",document.body.appendChild(this.container),m.on("toast:show",n=>this.show(n))}show({message:n,type:c="info",duration:o=4e3,onClick:u=null}){let i=document.createElement("div");i.className=`toast ${c==="error"?"toast-error":""}`,u&&(i.style.cursor="pointer"),i.innerHTML=`<span>${n}</span>`,u&&i.addEventListener("click",()=>{try{u()}catch{}i.remove()}),this.container.appendChild(i),setTimeout(()=>{i.parentNode&&(i.style.opacity="0",i.style.transform="translateY(10px)",i.style.transition="all 0.3s ease",setTimeout(()=>i.remove(),300))},o)}};function z(t){let n=null,c=()=>{let o=r.getState().systemHealth||{status:"ok",device:"CUDA"},u=o.status==="ok";if(n&&(n.status==="processing"||n.status==="queued")){let i=n.progress||10,l=n.message||"\u0110ang x\u1EED l\xFD...",d=n.module==="whisper"?"\u{1F399}\uFE0F":"\u{1F50A}";t.innerHTML=`
        <div class="status-pill status-pill-running" id="liveJobPill" style="cursor:pointer;" title="B\u1EA5m \u0111\u1EC3 m\u1EDF giao di\u1EC7n t\xE1c v\u1EE5 \u0111ang ch\u1EA1y">
          <span class="status-dot status-dot-active"></span>
          <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
            <div style="font-size:0.75rem; font-weight:800; color:var(--primary); display:flex; align-items:center; gap:0.35rem;">
              <span>${d} ${n.title}</span>
              <span class="pct-badge">${i}%</span>
            </div>
            <div style="font-size:0.68rem; color:var(--text-main); font-weight:500; text-overflow:ellipsis; overflow:hidden; max-width:260px; white-space:nowrap;">
              ${l}
            </div>
          </div>
        </div>
      `;let A=t.querySelector("#liveJobPill");A&&(A.onclick=()=>{window.router&&window.router.navigate(n.route)})}else{let i=u?`System Ready \xB7 ${o.device.toUpperCase()} GPU`:"Connecting to AI Engine...";t.innerHTML=`
        <div class="status-pill">
          <span class="status-dot" style="${u?"":"background-color: var(--amber); box-shadow: 0 0 8px var(--amber);"}"></span>
          <span style="font-size:0.78rem; font-weight:600;">${i}</span>
        </div>
      `}};m.on("health:updated",c),P.subscribe(o=>{o.status==="processing"||o.status==="queued"?n=o:n&&n.id===o.id&&(n=null),c()}),c()}var O=t=>String(t!=null?t:"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function F(t){var C,h,y,p,a,x,$;let c=/Mac|iPhone|iPad/i.test(navigator.platform||navigator.userAgent)?"\u2318":"Ctrl+";t.innerHTML=`
    <header class="mac-menubar" id="macMenubar" role="banner">
      <div class="mac-menu-left">
        <button type="button" class="mac-mobile-menu-btn" id="macMobMenuBtn" aria-label="M\u1EDF thanh \u0111i\u1EC1u h\u01B0\u1EDBng">
          ${g("menu",18,1.9)}
        </button>

        <div class="mac-menu-item" data-menu="sonxit">
          <button type="button" class="mac-brand-btn" aria-haspopup="true" aria-expanded="false">
            <span class="mac-brand-mark">${g("command",15,2.2)}</span>
            <span>ZEROXAI</span>
          </button>
          <div class="mac-dropdown" role="menu">
            <button type="button" class="mac-dd-btn" data-act="about"><span>V\u1EC1 ZEROXAI \xB7 buitienthanhdev</span></button>
            <div class="mac-dd-sep"></div>
            <button type="button" class="mac-dd-btn" data-act="toggle-theme"><span>Chuy\u1EC3n giao di\u1EC7n S\xE1ng / T\u1ED1i</span></button>
            <button type="button" class="mac-dd-btn" data-act="shortcuts"><span>Ph\xEDm t\u1EAFt b\xE0n ph\xEDm</span><span class="mac-dd-kbd">?</span></button>
            <div class="mac-dd-sep"></div>
            <button type="button" class="mac-dd-btn" data-nav-go="/ai-hub"><span>AI &amp; Bot Access (MCP / API)</span></button>
          </div>
        </div>

        <nav class="mac-menu-list" aria-label="Menu \u1EE9ng d\u1EE5ng">
          <div class="mac-menu-item" data-menu="file">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">File</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="new-chat"><span>Cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi</span><span class="mac-dd-kbd">${c}N</span></button>
              <button type="button" class="mac-dd-btn" data-act="new-project"><span>T\u1EA1o d\u1EF1 \xE1n m\u1EDBi</span></button>
              <button type="button" class="mac-dd-btn" data-act="open-files"><span>M\u1EDF T\u1EC7p & T\xE0i nguy\xEAn</span></button>
              <div class="mac-dd-sep"></div>
              <button type="button" class="mac-dd-btn" data-act="open-apps"><span>T\u1EA5t c\u1EA3 \u1EE9ng d\u1EE5ng AI</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="edit">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">Edit</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="spotlight"><span>T\xECm ki\u1EBFm nhanh (Spotlight)</span><span class="mac-dd-kbd">${c}K</span></button>
              <button type="button" class="mac-dd-btn" data-act="copy-url"><span>Sao ch\xE9p li\xEAn k\u1EBFt trang hi\u1EC7n t\u1EA1i</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="view">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">View</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="toggle-sidebar"><span>\u1EA8n / Hi\u1EC7n Thanh b\xEAn</span><span class="mac-dd-kbd">${c}\\</span></button>
              <button type="button" class="mac-dd-btn" data-act="toggle-inspector"><span>\u1EA8n / Hi\u1EC7n Inspector</span><span class="mac-dd-kbd">${c}I</span></button>
              <div class="mac-dd-sep"></div>
              <button type="button" class="mac-dd-btn" data-act="theme-light"><span>Giao di\u1EC7n S\xE1ng (Light)</span></button>
              <button type="button" class="mac-dd-btn" data-act="theme-dark"><span>Giao di\u1EC7n T\u1ED1i (Dark)</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="window">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">Window</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-nav-go="/"><span>Home \u2014 AI Command Center</span></button>
              <button type="button" class="mac-dd-btn" data-nav-go="/chat"><span>AI Assistant</span></button>
              <button type="button" class="mac-dd-btn" data-nav-go="/projects"><span>Projects</span></button>
              <button type="button" class="mac-dd-btn" data-nav-go="/files"><span>Files & Assets</span></button>
              <button type="button" class="mac-dd-btn" data-nav-go="/apps"><span>Applications</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="help">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">Help</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-nav-go="/ai-hub"><span>AI &amp; Bot Access (MCP / OpenAPI)</span></button>
              <button type="button" class="mac-dd-btn" data-act="shortcuts"><span>Ph\xEDm t\u1EAFt b\xE0n ph\xEDm</span><span class="mac-dd-kbd">?</span></button>
              <button type="button" class="mac-dd-btn" data-act="about"><span>Tr\u1EA1ng th\xE1i h\u1EC7 th\u1ED1ng</span></button>
            </div>
          </div>
        </nav>
      </div>

      <div class="mac-menu-center">
        <div class="mac-breadcrumb" id="macBreadcrumb">
          <span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>HOME</b>
        </div>
        <button type="button" class="mac-project-pill" id="macActiveProjPill" style="display:none;" title="Chuy\u1EC3n d\u1EF1 \xE1n \u0111ang l\xE0m vi\u1EC7c"></button>
      </div>

      <div class="mac-menu-right">
        <button type="button" class="mac-search-pill" id="macSpotlightBtn" title="T\xECm ki\u1EBFm nhanh (${c}K)">
          ${g("search",14,2)}
          <span>T\xECm ki\u1EBFm\u2026</span>
          <kbd>${c}K</kbd>
        </button>

        <div id="statusBadgeMount"></div>

        <button type="button" class="mac-icon-btn" id="macNotifBtn" title="Th\xF4ng b\xE1o & Ho\u1EA1t \u0111\u1ED9ng" aria-label="Th\xF4ng b\xE1o">
          ${g("bell",16,1.85)}
          <span class="mac-notif-dot" id="macNotifDot" style="display:none;"></span>
        </button>

        <button type="button" class="mac-icon-btn" id="macThemeBtn" title="Chuy\u1EC3n ch\u1EBF \u0111\u1ED9 S\xE1ng / T\u1ED1i" aria-label="\u0110\u1ED5i giao di\u1EC7n">
          ${g(r.getState().theme==="dark"?"sun":"moon",16,1.85)}
        </button>

        <button type="button" class="mac-icon-btn" id="macInspectorBtn" title="\u1EA8n / Hi\u1EC7n Inspector (${c}I)" aria-label="Inspector">
          ${g("inspector",16,1.85)}
        </button>

        <button type="button" class="mac-user-chip" id="macAiHubBtn" title="C\u1ED5ng cho AI & Bot m\u01B0\u1EE3n c\xF4ng c\u1EE5 mi\u1EC5n ph\xED 100% (MCP / OpenAPI / llms.txt)">
          <span class="mac-user-ava" style="background:rgba(16,185,129,0.16);color:var(--status-success);font-weight:700;">AI</span>
          <span class="mac-user-name">MCP &amp; API \xB7 Free</span>
        </button>
      </div>
    </header>
  `,z(t.querySelector("#statusBadgeMount"));let o=()=>{t.querySelectorAll(".mac-menu-item.open").forEach(e=>{var f;e.classList.remove("open"),(f=e.querySelector("button"))==null||f.setAttribute("aria-expanded","false")})};t.querySelectorAll(".mac-menu-item").forEach(e=>{let f=e.querySelector(":scope > button");f==null||f.addEventListener("click",M=>{M.stopPropagation();let B=e.classList.contains("open");o(),B||(e.classList.add("open"),f.setAttribute("aria-expanded","true"))})}),document.addEventListener("click",o);let u=async e=>{var f;if(o(),e==="spotlight")m.emit("spotlight:open");else if(e==="toggle-theme")r.toggleTheme();else if(e==="theme-light")r.setTheme("light");else if(e==="theme-dark")r.setTheme("dark");else if(e==="toggle-sidebar")r.toggleSidebar();else if(e==="toggle-inspector")r.toggleInspector();else if(e==="toggle-dock")r.toggleDock();else if(e==="open-files")b.navigate("/files");else if(e==="open-apps")b.navigate("/apps");else if(e==="new-chat")await w.createConversation({project_id:r.getState().activeProjectId}),b.navigate("/chat");else if(e==="new-project")b.navigate("/projects"),setTimeout(()=>m.emit("projects:open-new"),60);else if(e==="copy-url")(f=navigator.clipboard)==null||f.writeText(window.location.href).then(()=>{m.emit("toast:show",{message:"\u0110\xE3 sao ch\xE9p li\xEAn k\u1EBFt hi\u1EC7n t\u1EA1i",type:"success"})}).catch(()=>{});else if(e==="shortcuts")m.emit("shortcuts:open");else if(e==="about"){let M=r.getState().systemHealth;m.emit("toast:show",{message:`ZEROXAI \xB7 Open AI Tool Hub (100% Free) \xB7 Engine: ${M.status==="ok"?"S\u1EB5n s\xE0ng":"\u0110ang k\u1EBFt n\u1ED1i"} (${(M.device||"CPU").toUpperCase()})`,type:"info",duration:5e3})}};t.querySelectorAll("[data-act]").forEach(e=>{e.addEventListener("click",()=>u(e.dataset.act))}),t.querySelectorAll("[data-nav-go]").forEach(e=>{e.addEventListener("click",()=>{o(),b.navigate(e.dataset.navGo)})}),(C=t.querySelector("#macMobMenuBtn"))==null||C.addEventListener("click",()=>{r.setMobileSidebar(!r.getState().sidebarMobileOpen)}),(h=t.querySelector("#macSpotlightBtn"))==null||h.addEventListener("click",()=>m.emit("spotlight:open")),(y=t.querySelector("#macNotifBtn"))==null||y.addEventListener("click",e=>{e.stopPropagation(),m.emit("notif:toggle")}),(p=t.querySelector("#macThemeBtn"))==null||p.addEventListener("click",()=>r.toggleTheme()),(a=t.querySelector("#macInspectorBtn"))==null||a.addEventListener("click",()=>r.toggleInspector()),(x=t.querySelector("#macAiHubBtn"))==null||x.addEventListener("click",()=>b.navigate("/ai-hub")),($=t.querySelector("#macActiveProjPill"))==null||$.addEventListener("click",()=>b.navigate("/projects"));let i=e=>{let f=k.getModuleByRoute(e),M=t.querySelector("#macBreadcrumb");M&&(!f||f.id==="catalog"?M.innerHTML='<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>HOME</b>':["chat","projects","files","apps"].includes(f.id)?M.innerHTML=`<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>${O(f.name.toUpperCase())}</b>`:["ai_hub","admin"].includes(f.id)?M.innerHTML=`<span>SYSTEM</span><span class="mac-breadcrumb-sep">/</span><b>${O(f.name)}</b>`:M.innerHTML=`<span>${O((f.category||"APPLICATIONS").toUpperCase())}</span><span class="mac-breadcrumb-sep">/</span><b>${O(f.name)}</b>`)},l=()=>{let e=t.querySelector("#macActiveProjPill");if(!e)return;let f=r.getState().activeProjectId,M=w.projects.find(B=>B.id===f);M?(e.style.display="inline-flex",e.innerHTML=`${g("projects",12,2)} <span>${O(M.name)}</span>`):e.style.display="none"},d=e=>{let f=t.querySelector("#macThemeBtn");f&&(f.innerHTML=g(e==="dark"?"sun":"moon",16,1.85))},A=e=>{var f;(f=t.querySelector("#macInspectorBtn"))==null||f.classList.toggle("active",!!e)},S=()=>{let e=(r.getState().notifications||[]).some(M=>!M.read),f=t.querySelector("#macNotifDot");f&&(f.style.display=e?"":"none")};m.on("route:changed",i),m.on("theme:changed",d),m.on("inspector:toggle",A),m.on("notifications:changed",S),m.on("project:active",l),m.on("workspace:updated",l),i(b.getCurrentRoute()),A(r.getState().inspectorOpen),S(),l()}document.addEventListener("click",t=>{let n=t.target.closest("a[data-link]");!n||t.ctrlKey||t.metaKey||t.shiftKey||t.button!==0||(t.preventDefault(),b.navigate(n.dataset.link||n.getAttribute("href")))});var N=t=>String(t!=null?t:"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]),J=["whisper","voxcpm","image","genreport","legal","spacet","reviewingcv","accounting","video","trading","worldview","webdesigner"];function K(t){let n="",c=()=>{let l=new Set(r.getWorkingModuleIds?r.getWorkingModuleIds():r.getState().activeWorkingModules||[]);for(let d of P.jobs.values())(d.status==="processing"||d.status==="queued")&&d.module&&l.add(d.module);return l},o=()=>{var B,s;let l=r.getState(),d=String(b.getCurrentRoute()||"/").toLowerCase(),A=c(),S=[{id:"catalog",name:"Home",route:"/",icon:"home"},{id:"chat",name:"AI Assistant",route:"/chat",icon:"chat",badge:w.conversations.length||""},{id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"grid"},{id:"projects",name:"Projects",route:"/projects",icon:"projects",badge:w.projects.length||""},{id:"files",name:"Files & Assets",route:"/files",icon:"files",badge:w.files.length||""}],C=J.map(v=>k.getModuleById(v)).filter(v=>v&&!v.hidden),h=[{id:"ai_hub",name:"AI & Bot (MCP/API)",route:"/ai-hub",icon:"ai_hub"},{id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"activity"},{id:"admin",name:"Th\u1ED1ng k\xEA & Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"admin"}],y=n.trim().toLowerCase(),p=v=>!y||v.name.toLowerCase().includes(y)||(v.category||"").toLowerCase().includes(y),a='<span class="mac-working-dots" title="AI \u0111ang l\xE0m vi\u1EC7c" aria-label="\u0110ang l\xE0m vi\u1EC7c"><i></i><i></i><i></i></span>',x=(v,E,j=!1)=>`
        <li>
          <button type="button" class="mac-nav-btn ${v.route.toLowerCase()===d?"active":""}" data-route="${N(v.route)}" title="${N(v.name)}">
            <span class="mac-nav-ic">${E}</span>
            <span class="mac-nav-label">${N(v.name)}</span>
            ${j?a:v.badge?`<span class="mac-nav-badge">${v.badge}</span>`:""}
          </button>
        </li>`,$=S.filter(p),e=C.filter(p),f=h.filter(p);t.innerHTML=`
      <aside class="mac-sidebar ${l.sidebarCollapsed?"collapsed":""} ${l.sidebarMobileOpen?"mobile-open":""}" id="appSidebar" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng ch\xEDnh">
        <div class="mac-sidebar-top">
          <div class="mac-sidebar-search-wrap">
            ${g("search",13,2)}
            <input type="search" class="mac-sidebar-search" id="sidebarFilterInput" placeholder="L\u1ECDc nhanh\u2026" value="${N(n)}" aria-label="L\u1ECDc \u0111i\u1EC1u h\u01B0\u1EDBng" />
          </div>
          <button type="button" class="mac-icon-btn" id="sidebarCollapseBtn" title="${l.sidebarCollapsed?"M\u1EDF r\u1ED9ng thanh b\xEAn":"Thu g\u1ECDn thanh b\xEAn"}">
            ${g("sidebar",16,1.85)}
          </button>
        </div>

        <nav class="mac-sidebar-nav">
          ${$.length?`
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">Workspace</div>
              <ul class="mac-nav-list">
                ${$.map(v=>x(v,g(v.icon,16,1.85),v.id==="chat"&&A.has("chat"))).join("")}
              </ul>
            </div>`:""}

          ${e.length?`
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">
                <span>Applications</span>
                <span class="mac-nav-badge">${e.length}</span>
              </div>
              <ul class="mac-nav-list">
                ${e.map(v=>x(v,H(v,16,1.85),A.has(v.id))).join("")}
              </ul>
            </div>`:""}

          ${f.length?`
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">System</div>
              <ul class="mac-nav-list">
                ${f.map(v=>x(v,g(v.icon,16,1.85))).join("")}
              </ul>
            </div>`:""}
        </nav>

        <div class="mac-sidebar-footer">
          <span class="mac-sidebar-footer-text">ZEROXAI \xB7 buitienthanhdev</span>
          <span class="mac-nav-badge">${(((B=l.systemHealth)==null?void 0:B.device)||"CPU").toUpperCase()}</span>
        </div>
      </aside>
    `,t.querySelectorAll(".mac-nav-btn[data-route]").forEach(v=>{v.addEventListener("click",()=>b.navigate(v.dataset.route))}),(s=t.querySelector("#sidebarCollapseBtn"))==null||s.addEventListener("click",()=>{window.innerWidth<=768?r.setMobileSidebar(!1):r.toggleSidebar()});let M=t.querySelector("#sidebarFilterInput");M&&M.addEventListener("input",v=>{n=v.target.value;let E=M.selectionStart;o();let j=t.querySelector("#sidebarFilterInput");j&&(j.focus(),j.setSelectionRange(E,E))})},u=document.getElementById("sidebarBackdrop");u==null||u.addEventListener("click",()=>r.setMobileSidebar(!1));let i=l=>{var d;u==null||u.classList.toggle("open",!!l),(d=t.querySelector("#appSidebar"))==null||d.classList.toggle("mobile-open",!!l)};m.on("route:changed",o),m.on("sidebar:toggle",o),m.on("sidebar:mobile",i),m.on("auth:changed",o),m.on("workspace:updated",o),m.on("health:updated",o),m.on("working:changed",o),P.subscribe(o),o()}function V(t){t.innerHTML=`
    <main class="workspace-container" id="mainWorkspaceViewport">
      <div class="workspace-content" id="workspaceContent">
        <!-- Dynamic Module Page Mounted Here -->
      </div>
    </main>
  `}var I=t=>String(t!=null?t:"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function Y(t){return t?t<1024?`${t} B`:t<1048576?`${(t/1024).toFixed(1)} KB`:`${(t/1048576).toFixed(1)} MB`:"0 B"}function U(t){let n=[],c=0,o=async()=>{let i=Date.now();if(!(i-c<3e3)){c=i;try{let l=await fetch("/api/ai/context");l.ok&&(n=((await l.json()).context_entries||[]).slice(0,5),u())}catch{}}},u=()=>{var y,p;let i=r.getState();if(!i.inspectorOpen){let a=t.querySelector("#macInspector");a?a.classList.add("closed"):t.innerHTML='<aside class="mac-inspector closed" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh"></aside>';return}let l=k.getModuleByRoute(b.getCurrentRoute()),d=i.systemHealth||{},A=Array.from(P.jobs.values()).slice(-5).reverse(),S=w.projects.find(a=>a.id===i.activeProjectId),C=i.inspectorContext,h="";if(C&&C.type==="file"&&C.file){let a=C.file;h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Thu\u1ED9c t\xEDnh t\u1EC7p</div>
          <div class="mac-insp-card">
            ${a.kind==="image"?`<img src="${I(a.url)}" alt="${I(a.name)}" style="width:100%;border-radius:8px;margin-bottom:10px;max-height:180px;object-fit:contain;background:var(--bg-app);" />`:""}
            <div style="font-weight:600;word-break:break-word;margin-bottom:8px;">${I(a.name)}</div>
            <div class="mac-insp-kv"><span>Lo\u1EA1i</span><b>${I(a.kind)}</b></div>
            <div class="mac-insp-kv"><span>K\xEDch th\u01B0\u1EDBc</span><b>${Y(a.size)}</b></div>
            <div class="mac-insp-kv"><span>Ngu\u1ED3n</span><b>${I(a.source||"Upload")}</b></div>
            <div class="mac-insp-kv"><span>Ch\u1EE7 s\u1EDF h\u1EEFu</span><b>${I(a.owner||"\u2014")}</b></div>
          </div>
          <div style="display:flex;gap:8px;">
            <a class="btn btn-primary btn-sm" style="flex:1;justify-content:center;" href="${I(a.url)}?download=1" download="${I(a.name)}">${g("download",14,2)} T\u1EA3i xu\u1ED1ng</a>
            <a class="btn btn-secondary btn-sm" href="${I(a.url)}" target="_blank" rel="noopener">${g("eye",14,2)} M\u1EDF</a>
          </div>
        </div>
      `}else if(l&&!["catalog","chat","projects","files","apps","login","admin"].includes(l.id)){let a=r.isFavorite(l.id);h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Th\xF4ng tin \u1EE9ng d\u1EE5ng</div>
          <div class="mac-insp-card">
            <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${I(l.name)}</div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px;">${I(l.description||"")}</div>
            <div class="mac-insp-kv"><span>Danh m\u1EE5c</span><b>${I(l.category||"AI Tool")}</b></div>
            <div class="mac-insp-kv"><span>\u0110\u01B0\u1EDDng d\u1EABn</span><code>${I(l.route)}</code></div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="inspFavBtn" style="width:100%;justify-content:center;">
            ${g("star",14,2)} ${a?"B\u1ECF ghim kh\u1ECFi Favorites":"Ghim v\xE0o Favorites"}
          </button>
        </div>
      `}h+=`
      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n</div>
        <div class="mac-insp-card">
          ${S?`
            <div style="font-weight:600;margin-bottom:4px;">${I(S.name)}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">${I(S.description||"Ch\u01B0a c\xF3 m\xF4 t\u1EA3")}</div>
            <button type="button" class="btn btn-secondary btn-sm" data-insp-nav="/projects" style="width:100%;justify-content:center;">M\u1EDF kh\xF4ng gian d\u1EF1 \xE1n</button>
          `:`
            <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:8px;">Ch\u01B0a ch\u1ECDn d\u1EF1 \xE1n l\xE0m vi\u1EC7c.</div>
            <button type="button" class="btn btn-secondary btn-sm" data-insp-nav="/projects" style="width:100%;justify-content:center;">Ch\u1ECDn ho\u1EB7c t\u1EA1o d\u1EF1 \xE1n</button>
          `}
        </div>
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">Tr\u1EA1ng th\xE1i h\u1EC7 th\u1ED1ng</div>
        <div class="mac-insp-card">
          <div class="mac-insp-kv"><span>AI Engine</span><b>${d.status==="ok"?"S\u1EB5n s\xE0ng":"\u0110ang k\u1EBFt n\u1ED1i"}</b></div>
          <div class="mac-insp-kv"><span>Thi\u1EBFt b\u1ECB</span><b>${I((d.device||"CPU").toUpperCase())}</b></div>
          <div class="mac-insp-kv"><span>Ollama Models</span><b>${w.ollamaModels.length}</b></div>
        </div>
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh AI li\xEAn k\u1EBFt (Context Bus)</div>
        ${n.length?n.map((a,x)=>`
          <div class="mac-insp-card" style="margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12px;">
              <span>${I(a.tool)}</span>
              <span class="mac-nav-badge">${I(a.module||"ai")}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${I(a.summary||"")}</div>
            <button type="button" class="btn btn-secondary btn-sm" data-handoff-idx="${x}" style="margin-top:6px;width:100%;justify-content:center;font-size:11.5px;">
              Ti\u1EBFp t\u1EE5c v\u1EDBi ZEROXAI \u2192
            </button>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);font-size:12px;">K\u1EBFt qu\u1EA3 t\u1EEB Whisper, Legal, Image, GenReport\u2026 s\u1EBD t\u1EF1 \u0111\u1ED9ng li\xEAn k\u1EBFt t\u1EA1i \u0111\xE2y.</div>'}
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">T\xE1c v\u1EE5 g\u1EA7n \u0111\xE2y</div>
        ${A.length?A.map(a=>`
          <div class="mac-insp-card" style="cursor:pointer;" data-insp-nav="${I(a.route||"/")}">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12.5px;">
              <span>${I(a.title||a.module)}</span>
              <span style="color:${a.status==="completed"?"var(--status-success)":a.status==="failed"?"var(--status-error)":"var(--accent-primary)"};">${I(a.status)}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${I(a.message||"")}</div>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 ch\u1EA1y n\u1EC1n.</div>'}
      </div>
    `,t.innerHTML=`
      <aside class="mac-inspector ${i.inspectorOpen?"":"closed"}" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh">
        <div class="mac-insp-head">
          <span>Inspector</span>
          <button type="button" class="mac-icon-btn" id="inspCloseBtn" title="\u0110\xF3ng Inspector" aria-label="\u0110\xF3ng Inspector">
            ${g("x",15,2)}
          </button>
        </div>
        <div class="mac-insp-body">
          ${h}
        </div>
      </aside>
    `,(y=t.querySelector("#inspCloseBtn"))==null||y.addEventListener("click",()=>r.toggleInspector(!1)),(p=t.querySelector("#inspFavBtn"))==null||p.addEventListener("click",()=>{l&&r.toggleFavorite(l.id)}),t.querySelectorAll("[data-insp-nav]").forEach(a=>{a.addEventListener("click",()=>b.navigate(a.dataset.inspNav))}),t.querySelectorAll("[data-handoff-idx]").forEach(a=>{a.addEventListener("click",()=>{let x=n[Number(a.dataset.handoffIdx)];if(!x)return;let $=(x.artifacts||[]).filter(e=>e&&e.url);w.pendingPrompt={content:`D\u1EF1a v\xE0o k\u1EBFt qu\u1EA3 v\u1EEBa th\u1EF1c hi\u1EC7n t\u1EEB c\xF4ng c\u1EE5 \`${x.tool}\` (${x.summary||""}), h\xE3y ph\xE2n t\xEDch ti\u1EBFp v\xE0 \u0111\u1EC1 xu\u1EA5t b\u01B0\u1EDBc ti\u1EBFp theo.`,attachments:$,project_id:r.getState().activeProjectId||null},b.navigate("/chat")})})};m.on("inspector:toggle",i=>{u(),i&&o()}),m.on("inspector:context",u),m.on("route:changed",()=>{r.state.inspectorContext=null,u()}),m.on("health:updated",u),m.on("favorites:changed",u),m.on("project:active",u),m.on("workspace:updated",u),P.subscribe(u),u()}var W=t=>String(t!=null?t:"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function G(t){let n=()=>{var C;let c=r.getState(),o=String(b.getCurrentRoute()||"/").toLowerCase();(C=document.getElementById("sonxitShell"))==null||C.classList.toggle("sonxit-dock-hidden",!c.dockVisible);let u=new Set(Array.from(P.jobs.values()).filter(h=>h.status==="processing"||h.status==="queued").map(h=>h.module)),i=[{id:"catalog",name:"Home",route:"/",icon:g("home",20,1.85)},{id:"chat",name:"AI Assistant",route:"/chat",icon:g("chat",20,1.85)},{id:"projects",name:"Projects",route:"/projects",icon:g("projects",20,1.85)},{id:"files",name:"Files",route:"/files",icon:g("files",20,1.85)}],l=c.favorites.slice(0,4).map(h=>k.getModuleById(h)).filter(h=>h&&!h.hidden).map(h=>({id:h.id,name:h.name,route:h.route,icon:H(h,20,1.85)})),d=[{id:"apps",name:"Applications",route:"/apps",icon:g("apps",20,1.85)},{id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:g("ai_hub",20,1.85)}],A=h=>{let y=h.route.toLowerCase()===o,p=u.has(h.id);return`
        <button type="button" class="mac-dock-item ${y?"active":""} ${p?"running":""}" data-dock-route="${W(h.route)}" aria-label="${W(h.name)}">
          ${h.icon}
          <span class="mac-dock-tip">${W(h.name)}</span>
        </button>`},S=[{name:"Home",route:"/",icon:"home"},{name:"AI Chat",route:"/chat",icon:"chat"},{name:"Projects",route:"/projects",icon:"projects"},{name:"Files",route:"/files",icon:"files"},{name:"Apps",route:"/apps",icon:"apps"}];t.innerHTML=`
      <nav class="mac-dock" aria-label="Application Dock">
        ${i.map(A).join("")}
        ${l.length?'<span class="mac-dock-sep" aria-hidden="true"></span>'+l.map(A).join(""):""}
        <span class="mac-dock-sep" aria-hidden="true"></span>
        ${d.map(A).join("")}
      </nav>

      <nav class="mac-mobile-tabs" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng di \u0111\u1ED9ng">
        ${S.map(h=>`
          <button type="button" class="mac-mob-tab ${h.route.toLowerCase()===o?"active":""}" data-dock-route="${h.route}">
            ${g(h.icon,19,1.9)}
            <span>${h.name}</span>
          </button>`).join("")}
      </nav>
    `,t.querySelectorAll("[data-dock-route]").forEach(h=>{h.addEventListener("click",()=>b.navigate(h.dataset.dockRoute))})};m.on("route:changed",n),m.on("dock:toggle",n),m.on("favorites:changed",n),P.subscribe(n),n()}var _=t=>String(t!=null?t:"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function X(t){let n=!1,c="",o=0,u=[];t.innerHTML=`
    <div class="mac-cmd-overlay" id="macCmdOverlay" role="dialog" aria-modal="true" aria-label="Spotlight Command Palette">
      <div class="mac-cmd-box">
        <div class="mac-cmd-input-row">
          ${g("search",18,2)}
          <input type="text" class="mac-cmd-input" id="macCmdInput" placeholder="T\xECm \u1EE9ng d\u1EE5ng, d\u1EF1 \xE1n, h\u1ED9i tho\u1EA1i, t\u1EC7p ho\u1EB7c g\xF5 l\u1EC7nh\u2026" autocomplete="off" />
          <kbd style="font-size:11px;padding:2px 6px;border-radius:5px;border:1px solid var(--border-primary);color:var(--text-muted);">ESC</kbd>
        </div>
        <div class="mac-cmd-results" id="macCmdResults"></div>
        <div class="mac-cmd-foot">
          <span>\u2191\u2193 Di chuy\u1EC3n \xB7 Enter M\u1EDF</span>
          <span>ZEROXAI Spotlight \xB7 buitienthanhdev</span>
        </div>
      </div>
    </div>
  `;let i=t.querySelector("#macCmdOverlay"),l=t.querySelector("#macCmdInput"),d=t.querySelector("#macCmdResults"),A=()=>{let p=c.trim().toLowerCase(),a=[];k.getAllModules().filter(e=>!e.hidden).forEach(e=>{let f=`${e.name} ${e.category||""} ${e.description||""} ${e.route}`.toLowerCase();(!p||f.includes(p))&&a.push({group:"Applications",label:e.name,meta:e.category||"Workspace",icon:H(e,16,1.85),run:()=>b.navigate(e.route)})}),w.projects.forEach(e=>{(!p||`${e.name} ${e.description||""}`.toLowerCase().includes(p))&&a.push({group:"Projects",label:e.name,meta:"Project",icon:g("projects",16,1.85),run:()=>{r.setActiveProject(e.id),b.navigate("/projects")}})}),w.conversations.forEach(e=>{(!p||(e.title||"").toLowerCase().includes(p))&&a.push({group:"Conversations",label:e.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n",meta:`${(e.messages||[]).length} tin nh\u1EAFn`,icon:g("chat",16,1.85),run:()=>{sessionStorage.setItem("sonxit_open_conv",e.id),b.navigate("/chat")}})}),w.files.forEach(e=>{(!p||(e.name||"").toLowerCase().includes(p))&&a.push({group:"Files",label:e.name,meta:e.kind||"file",icon:g("file",16,1.85),run:()=>{r.setInspectorContext({type:"file",file:e}),r.toggleInspector(!0),b.navigate("/files")}})}),[{label:"B\u1EAFt \u0111\u1EA7u cu\u1ED9c tr\xF2 chuy\u1EC7n AI m\u1EDBi",meta:"Command",icon:g("plus",16,2),run:async()=>{await w.createConversation({}),b.navigate("/chat")}},{label:"M\u1EDF C\u1ED5ng AI & Bot (MCP \xB7 OpenAPI \xB7 /v1 SDK)",meta:"AI Protocol",icon:g("ai_hub",16,1.85),run:()=>b.navigate("/ai-hub")},{label:"Sao ch\xE9p \u0111\u1ECBa ch\u1EC9 MCP Server (/mcp)",meta:"Copy URL",icon:g("copy",16,1.85),run:()=>{var e;return(e=navigator.clipboard)==null?void 0:e.writeText(`${location.origin}/mcp`).then(()=>m.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/mcp`,type:"success"}))}},{label:"Sao ch\xE9p OpenAI SDK Base URL (/v1)",meta:"Copy URL",icon:g("copy",16,1.85),run:()=>{var e;return(e=navigator.clipboard)==null?void 0:e.writeText(`${location.origin}/v1`).then(()=>m.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/v1`,type:"success"}))}},{label:"M\u1EDF Agent Studio (Multi-Agent DAG)",meta:"Workspace",icon:g("workflow",16,1.85),run:()=>b.navigate("/agent-studio")},{label:"T\u1EA1o d\u1EF1 \xE1n m\u1EDBi",meta:"Command",icon:g("projects",16,1.85),run:()=>{b.navigate("/projects"),setTimeout(()=>m.emit("projects:open-new"),60)}},{label:"Chuy\u1EC3n giao di\u1EC7n S\xE1ng / T\u1ED1i",meta:"View",icon:g("sun",16,1.85),run:()=>r.toggleTheme()},{label:"\u1EA8n / Hi\u1EC7n Thanh b\xEAn (Sidebar)",meta:"View",icon:g("sidebar",16,1.85),run:()=>r.toggleSidebar()},{label:"\u1EA8n / Hi\u1EC7n Inspector",meta:"View",icon:g("inspector",16,1.85),run:()=>r.toggleInspector()}].forEach(e=>{(!p||e.label.toLowerCase().includes(p))&&a.push({group:"Commands",...e})}),p&&a.push({group:"ZEROXAI",label:`H\u1ECFi ZEROXAI: "${c.trim()}"`,meta:"Run AI",icon:g("spark",16,1.9),run:()=>{w.pendingPrompt={content:c.trim(),attachments:[]},b.navigate("/chat")}}),u=a.slice(0,18),o>=u.length&&(o=0)},S=()=>{if(A(),!u.length){d.innerHTML='<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">Kh\xF4ng t\xECm th\u1EA5y k\u1EBFt qu\u1EA3 ph\xF9 h\u1EE3p.</div>';return}let p="",a="";u.forEach((x,$)=>{x.group!==a&&(p+=`<div class="mac-cmd-group">${_(x.group)}</div>`,a=x.group),p+=`
        <button type="button" class="mac-cmd-row ${$===o?"selected":""}" data-idx="${$}">
          <span style="display:inline-flex;color:var(--text-secondary);">${x.icon}</span>
          <span>${_(x.label)}</span>
          <small>${_(x.meta)}</small>
        </button>`}),d.innerHTML=p,d.querySelectorAll(".mac-cmd-row").forEach(x=>{x.addEventListener("click",()=>y(Number(x.dataset.idx)))})},C=()=>{n=!0,c="",o=0,l.value="",i.classList.add("open"),S(),requestAnimationFrame(()=>l.focus())},h=()=>{n=!1,i.classList.remove("open")},y=p=>{let a=u[p];a&&(h(),Promise.resolve(a.run()).catch(()=>{}))};l.addEventListener("input",()=>{c=l.value,o=0,S()}),l.addEventListener("keydown",p=>{p.key==="ArrowDown"?(p.preventDefault(),o=(o+1)%Math.max(u.length,1),S()):p.key==="ArrowUp"?(p.preventDefault(),o=(o-1+Math.max(u.length,1))%Math.max(u.length,1),S()):p.key==="Enter"?(p.preventDefault(),y(o)):p.key==="Escape"&&(p.preventDefault(),h())}),i.addEventListener("click",p=>{p.target===i&&h()}),m.on("spotlight:open",()=>n?h():C())}var R=t=>String(t!=null?t:"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function tt(t){let n=Math.max(1,Math.floor((Date.now()-(t||Date.now()))/1e3));return n<60?`${n}s tr\u01B0\u1EDBc`:n<3600?`${Math.floor(n/60)}p tr\u01B0\u1EDBc`:n<86400?`${Math.floor(n/3600)}g tr\u01B0\u1EDBc`:new Date(t).toLocaleDateString("vi-VN")}function Z(t){let n=!1,c=()=>{var i,l;let o=r.getState().notifications||[],u=Array.from(P.jobs.values()).filter(d=>d.status==="processing"||d.status==="queued");t.innerHTML=`
      <div class="mac-notif-panel ${n?"open":""}" id="macNotifPanel" role="dialog" aria-label="Trung t\xE2m th\xF4ng b\xE1o">
        <div class="mac-notif-head">
          <span>Th\xF4ng b\xE1o & Ho\u1EA1t \u0111\u1ED9ng</span>
          <div style="display:flex;gap:6px;">
            ${o.some(d=>!d.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifMarkAll" style="padding:3px 8px;font-size:11.5px;">\u0110\xE3 \u0111\u1ECDc h\u1EBFt</button>':""}
            ${o.some(d=>d.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifClearRead" style="padding:3px 8px;font-size:11.5px;">X\xF3a \u0111\xE3 \u0111\u1ECDc</button>':""}
          </div>
        </div>
        <div class="mac-notif-list">
          ${u.map(d=>`
            <div class="mac-notif-item unread" data-notif-route="${R(d.route||"/")}">
              <div style="display:flex;justify-content:space-between;font-weight:600;font-size:12.5px;">
                <span>\u0110ang ch\u1EA1y: ${R(d.title||d.module)}</span>
                <span style="color:var(--accent-primary);">${d.progress||0}%</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${R(d.message||"\u0110ang x\u1EED l\xFD\u2026")}</div>
            </div>`).join("")}

          ${o.length?o.map(d=>`
            <div class="mac-notif-item ${d.read?"":"unread"}" data-notif-id="${R(d.id)}" data-notif-route="${R(d.route||"")}">
              <div style="display:flex;justify-content:space-between;gap:8px;font-weight:600;font-size:12.5px;">
                <span>${R(d.title)}</span>
                <small style="color:var(--text-muted);font-weight:400;">${tt(d.created_at)}</small>
              </div>
              ${d.body?`<div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${R(d.body)}</div>`:""}
            </div>`).join(""):u.length?"":`
              <div style="padding:28px 16px;text-align:center;color:var(--text-muted);font-size:12.5px;">
                <div style="margin-bottom:6px;opacity:0.6;">${g("bell",22,1.6)}</div>
                Ch\u01B0a c\xF3 th\xF4ng b\xE1o n\xE0o.
              </div>`}
        </div>
      </div>
    `,(i=t.querySelector("#notifMarkAll"))==null||i.addEventListener("click",d=>{d.stopPropagation(),r.markAllNotificationsRead()}),(l=t.querySelector("#notifClearRead"))==null||l.addEventListener("click",d=>{d.stopPropagation(),r.clearReadNotifications()}),t.querySelectorAll(".mac-notif-item").forEach(d=>{d.addEventListener("click",()=>{d.dataset.notifId&&r.markNotificationRead(d.dataset.notifId),d.dataset.notifRoute&&b.navigate(d.dataset.notifRoute),n=!1,c()})})};m.on("notif:toggle",()=>{n=!n,c()}),m.on("notifications:changed",c),P.subscribe(c),document.addEventListener("click",o=>{n&&!t.contains(o.target)&&!o.target.closest("#macNotifBtn")&&(n=!1,c())}),c()}var T=t=>String(t!=null?t:"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function et(){let t=new Date().getHours();return t<12?"Ch\xE0o bu\u1ED5i s\xE1ng":t<18?"Ch\xE0o bu\u1ED5i chi\u1EC1u":"Ch\xE0o bu\u1ED5i t\u1ED1i"}var Q={id:"catalog",name:"Home",route:"/",icon:"\u{1F3E0}",category:"Workspace",description:"SONXIT AI Command Center \u2014 trung t\xE2m \u0111i\u1EC1u ph\u1ED1i AI, d\u1EF1 \xE1n v\xE0 c\xF4ng c\u1EE5",status:"active",_unsub:null,_attachments:[],render(t){this.unmount(t),this._attachments=[];let n=()=>{var B;let i=q.user,l=r.getState(),d=i&&!i.open_access?`, ${T(i.name||i.email.split("@")[0])}`:"",A=w.capabilities.length?w.capabilities.slice(0,4):[{id:"image",title:"Ch\u1EC9nh s\u1EEDa & n\xE2ng c\u1EA5p \u1EA3nh",subtitle:"Image Workspace",route:"/Image",icon:"image"},{id:"genreport",title:"T\u1EA1o b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9",subtitle:"GenReport (.docx)",route:"/genreport",icon:"genreport"},{id:"whisper",title:"B\xF3c b\u0103ng \xE2m thanh",subtitle:"Whisper Speech AI",route:"/Whisper",icon:"whisper"},{id:"legal",title:"Tra c\u1EE9u ph\xE1p lu\u1EADt",subtitle:"Legal RAG AI",route:"/legal",icon:"legal"}],S=w.conversations.slice(0,4),C=w.projects.slice(0,4),h=l.favorites.map(s=>k.getModuleById(s)).filter(s=>s&&!s.hidden).slice(0,6);t.innerHTML=`
        <div class="sx-home">
          <header class="sx-home-hero">
            <span class="sx-home-eyebrow">OPEN AI &amp; BOT TOOL HUB \xB7 FREE 100% \xB7 NO LOGIN</span>
            <h1 class="sx-home-title">${et()}${d}.</h1>
            <p class="sx-home-sub">To\xE0n b\u1ED9 c\xF4ng c\u1EE5 AI m\u1EDF mi\u1EC5n ph\xED 100% \u2014 d\xF9ng tr\u1EF1c ti\u1EBFp tr\xEAn Web ho\u1EB7c cho AI Agent &amp; Bot m\u01B0\u1EE3n t\u1EF1 do qua MCP / OpenAPI.</p>
          </header>

          <form class="sx-composer" id="homeComposer">
            <textarea id="homePromptInput" placeholder="H\u1ECFi ZEROXAI (c\u1EE7a buitienthanhdev) b\u1EA5t c\u1EE9 \u0111i\u1EC1u g\xEC, ho\u1EB7c m\xF4 t\u1EA3 t\xE1c v\u1EE5 b\u1EA1n c\u1EA7n th\u1EF1c hi\u1EC7n\u2026" rows="2" aria-label="Nh\u1EADp y\xEAu c\u1EA7u cho ZEROXAI"></textarea>
            <div class="sx-composer-attachments" id="homeAttachList"></div>
            <div class="sx-composer-bar">
              <div class="sx-composer-tools">
                <input type="file" id="homeFileInput" multiple hidden />
                <button type="button" class="mac-icon-btn" id="homeAttachBtn" title="\u0110\xEDnh k\xE8m t\u1EC7p ho\u1EB7c \u1EA3nh" aria-label="\u0110\xEDnh k\xE8m t\u1EC7p">
                  ${g("paperclip",16,1.9)}
                </button>
                <select class="sx-composer-select" id="homeProjectSelect" aria-label="Ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n">
                  <option value="">Kh\xF4ng g\u1EAFn d\u1EF1 \xE1n</option>
                  ${w.projects.map(s=>`<option value="${T(s.id)}" ${s.id===l.activeProjectId?"selected":""}>${T(s.name)}</option>`).join("")}
                </select>
              </div>
              <button type="submit" class="sx-send-btn" id="homeSendBtn" title="G\u1EEDi cho SONXIT AI (Enter)" aria-label="G\u1EEDi">
                ${g("arrowUp",16,2.2)}
              </button>
            </div>
          </form>

          <section aria-label="T\xE1c v\u1EE5 g\u1EE3i \xFD">
            <div class="sx-cap-grid">
              ${A.map(s=>`
                <button type="button" class="sx-cap-card" data-cap-route="${T(s.route)}" data-cap-prompt="${T(s.prompt||"")}">
                  <span class="sx-cap-ic">${g(s.icon||s.id,18,1.85)}</span>
                  <div>
                    <b>${T(s.title)}</b>
                    <small>${T(s.subtitle||"")}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>

          <section class="sx-card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;" aria-label="C\u1ED5ng k\u1EBFt n\u1ED1i cho AI v\xE0 Bot">
            <div style="display:flex;align-items:center;gap:12px;min-width:0;">
              <span class="sx-cap-ic" style="flex-shrink:0;">${g("ai_hub",20,1.9)}</span>
              <div style="min-width:0;">
                <div style="font-weight:700;font-size:14px;">C\u1ED5ng cho AI &amp; Bot m\u01B0\u1EE3n c\xF4ng c\u1EE5 (MCP \xB7 OpenAPI 3.1 \xB7 llms.txt)</div>
                <div style="font-size:12.5px;color:var(--text-secondary);">Kh\xF4ng c\u1EA7n \u0111\u0103ng nh\u1EADp \xB7 Kh\xF4ng ch\u1EB7n bot \xB7 Kh\xF4ng gi\u1EDBi h\u1EA1n t\u1ED1c \u0111\u1ED9 \xB7 MCP: <code>${T(location.origin)}/mcp</code> \xB7 Invoke: <code>POST /api/ai/invoke</code></div>
              </div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <a class="btn btn-secondary btn-sm" href="/llms.txt" target="_blank" rel="noopener">/llms.txt \u2197</a>
              <a class="btn btn-secondary btn-sm" href="/openapi.json" target="_blank" rel="noopener">/openapi.json \u2197</a>
              <button type="button" class="btn btn-primary btn-sm" data-go="/ai-hub">M\u1EDF h\u01B0\u1EDBng d\u1EABn MCP &amp; API \u2192</button>
            </div>
          </section>

          <section class="sx-overview-grid" aria-label="T\u1ED5ng quan kh\xF4ng gian l\xE0m vi\u1EC7c">
            <div class="sx-card">
              <div class="sx-section-head">
                <h2>H\u1ED9i tho\u1EA1i g\u1EA7n \u0111\xE2y</h2>
                <button type="button" class="sx-link-btn" data-go="/chat">M\u1EDF AI Assistant \u2192</button>
              </div>
              ${S.length?S.map(s=>`
                <button type="button" class="sx-list-row" data-open-conv="${T(s.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--text-muted);display:inline-flex;">${g("chat",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${T(s.title)}</span>
                  </span>
                  <small>${(s.messages||[]).length} tin</small>
                </button>`).join(""):`
                <div style="padding:12px 6px;font-size:13px;color:var(--text-muted);">
                  Ch\u01B0a c\xF3 h\u1ED9i tho\u1EA1i n\xE0o. Nh\u1EADp c\xE2u h\u1ECFi \u1EDF khung tr\xEAn \u0111\u1EC3 b\u1EAFt \u0111\u1EA7u.
                </div>`}
            </div>

            <div class="sx-card">
              <div class="sx-section-head">
                <h2>D\u1EF1 \xE1n \u0111ang m\u1EDF</h2>
                <button type="button" class="sx-link-btn" data-go="/projects">Qu\u1EA3n l\xFD d\u1EF1 \xE1n \u2192</button>
              </div>
              ${C.length?C.map(s=>`
                <button type="button" class="sx-list-row" data-open-proj="${T(s.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--accent-primary);display:inline-flex;">${g("projects",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${T(s.name)}</span>
                  </span>
                  <small>${T(s.status||"active")}</small>
                </button>`).join(""):`
                <div style="padding:12px 6px;font-size:13px;color:var(--text-muted);">
                  Ch\u01B0a c\xF3 d\u1EF1 \xE1n n\xE0o. <button type="button" class="sx-link-btn" data-go="/projects">T\u1EA1o d\u1EF1 \xE1n \u0111\u1EA7u ti\xEAn</button>
                </div>`}
            </div>
          </section>

          <section aria-label="\u1EE8ng d\u1EE5ng y\xEAu th\xEDch">
            <div class="sx-section-head">
              <h2>\u1EE8ng d\u1EE5ng y\xEAu th\xEDch</h2>
              <button type="button" class="sx-link-btn" data-go="/apps">Xem t\u1EA5t c\u1EA3 c\xF4ng c\u1EE5 \u2192</button>
            </div>
            <div class="sx-apps-mini">
              ${h.map(s=>`
                <button type="button" class="sx-cap-card" data-go="${T(s.route)}">
                  <span class="sx-cap-ic">${H(s,18,1.85)}</span>
                  <div style="min-width:0;">
                    <b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${T(s.name)}</b>
                    <small>${T(s.category)}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>
        </div>
      `;let y=t.querySelector("#homeComposer"),p=t.querySelector("#homePromptInput"),a=t.querySelector("#homeFileInput"),x=t.querySelector("#homeAttachList"),$=t.querySelector("#homeProjectSelect"),e=()=>{x.innerHTML=this._attachments.map((s,v)=>`
          <span class="sx-attach-chip">
            ${g("file",12,2)} <span>${T(s.name)}</span>
            <button type="button" data-rm-att="${v}" aria-label="X\xF3a t\u1EC7p">${g("x",12,2)}</button>
          </span>`).join(""),x.querySelectorAll("[data-rm-att]").forEach(s=>{s.onclick=()=>{this._attachments.splice(Number(s.dataset.rmAtt),1),e()}})},f=s=>{Array.from(s||[]).forEach(v=>{this._attachments.length<6&&this._attachments.push(v)}),e()};(B=t.querySelector("#homeAttachBtn"))==null||B.addEventListener("click",()=>a==null?void 0:a.click()),a==null||a.addEventListener("change",()=>{f(a.files),a.value=""}),$==null||$.addEventListener("change",()=>r.setActiveProject($.value||null)),y==null||y.addEventListener("dragover",s=>{s.preventDefault(),y.classList.add("drag-over")}),y==null||y.addEventListener("dragleave",()=>y.classList.remove("drag-over")),y==null||y.addEventListener("drop",s=>{var v;s.preventDefault(),y.classList.remove("drag-over"),f((v=s.dataTransfer)==null?void 0:v.files)});let M=async()=>{let s=((p==null?void 0:p.value)||"").trim();if(!s&&!this._attachments.length)return;let v=[];for(let E of this._attachments)if(w.isServerBacked())try{let j=await w.uploadFile(E,{project_id:($==null?void 0:$.value)||null,source:"Home Composer"});v.push({id:j.id,name:j.name,url:j.url,kind:j.kind})}catch{v.push({name:E.name,kind:"file"})}else v.push({name:E.name,kind:"file"});w.pendingPrompt={content:s,attachments:v,project_id:($==null?void 0:$.value)||null},b.navigate("/chat")};y==null||y.addEventListener("submit",s=>{s.preventDefault(),M()}),p==null||p.addEventListener("keydown",s=>{s.key==="Enter"&&!s.shiftKey&&(s.preventDefault(),M())}),t.querySelectorAll("[data-cap-route]").forEach(s=>{s.addEventListener("click",()=>b.navigate(s.dataset.capRoute))}),t.querySelectorAll("[data-go]").forEach(s=>{s.addEventListener("click",()=>b.navigate(s.dataset.go))}),t.querySelectorAll("[data-open-conv]").forEach(s=>{s.addEventListener("click",()=>{sessionStorage.setItem("sonxit_open_conv",s.dataset.openConv),b.navigate("/chat")})}),t.querySelectorAll("[data-open-proj]").forEach(s=>{s.addEventListener("click",()=>{r.setActiveProject(s.dataset.openProj),b.navigate("/projects")})})},c=m.on("workspace:updated",n),o=m.on("favorites:changed",n),u=m.on("auth:changed",n);this._unsub=()=>{c==null||c(),o==null||o(),u==null||u()},n()},unmount(t){this._unsub&&this._unsub(),this._unsub=null,t&&(t.innerHTML="")}};function L(t,n){let c=null,o=null,u={...t,async render(i){if(!c){i.innerHTML='<div class="lazy-loading"><span class="spinner"></span></div>';try{c=await(o||(o=n()))}catch(l){throw o=null,l}if(b.currentModule!==u)return}return c.render(i)},unmount(i){var l;(l=c==null?void 0:c.unmount)==null||l.call(c,i)},preload(){return!c&&!o&&(o=n().then(i=>c=i,i=>{throw o=null,i})),o}};return u}var nt=L({id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",status:"active",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5"},()=>import("./c-OQCVOOAR.js").then(t=>t.chatModule)),at=L({id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"\u26A1",category:"Workspace",status:"active",description:"M\xF4i tr\u01B0\u1EDDng Multi-Agent Hybrid (Visual Canvas \xB7 Playwright Browser \xB7 Code \xB7 Replay)"},()=>import("./c-EOGOA5MT.js").then(t=>t.studioModule)),ot=L({id:"projects",name:"Projects",route:"/projects",icon:"\u{1F5C2}\uFE0F",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD kh\xF4ng gian d\u1EF1 \xE1n: h\u1ED9i tho\u1EA1i, t\u1EC7p, \u0111\u1EA7u vi\u1EC7c v\xE0 c\xF4ng c\u1EE5 AI li\xEAn k\u1EBFt"},()=>import("./c-K4DDCJWP.js").then(t=>t.projectsModule)),st=L({id:"files",name:"Files & Assets",route:"/files",icon:"\u{1F4C1}",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn, t\xE0i li\u1EC7u v\xE0 t\xE0i nguy\xEAn t\u1EA1o b\u1EDFi AI theo phong c\xE1ch Finder"},()=>import("./c-LVOJMHN4.js").then(t=>t.filesModule)),it=L({id:"apps",name:"Applications",route:"/apps",icon:"\u229E",category:"Workspace",status:"active",description:"Kh\xE1m ph\xE1 v\xE0 m\u1EDF nhanh to\xE0n b\u1ED9 \u1EE9ng d\u1EE5ng AI trong h\u1EC7 sinh th\xE1i ZEROXAI"},()=>import("./c-IYWWHMWP.js").then(t=>t.appsModule)),ct=L({id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"\u{1F4CA}",category:"System",status:"active",description:"Theo d\xF5i CPU, RAM, GPU, th\u1EE9 t\u1EF1 module AI \u0111ang ch\u1EA1y v\xE0 model \u0111ang chi\u1EBFm t\xE0i nguy\xEAn"},()=>import("./c-JEMJVLCK.js").then(t=>t.systemStatusModule)),rt=L({id:"whisper",name:"Whisper Speech AI",route:"/Whisper",icon:"\u{1F399}\uFE0F",category:"Speech AI",status:"active",description:"B\xF3c b\u0103ng \xE2m thanh, d\u1ECBch thu\u1EADt v\xE0 xu\u1EA5t ph\u1EE5 \u0111\u1EC1 t\u1EF1 \u0111\u1ED9ng b\u1EB1ng m\xF4 h\xECnh OpenAI Whisper GPU."},()=>import("./c-AOFVMC7O.js").then(t=>t.whisperModule)),dt=L({id:"voxcpm",name:"VoxCPM Voice AI",route:"/VoxCPM",icon:"\u{1F50A}",category:"Speech AI",status:"active",description:"VoxCPM2 (2B) \u2014 30 ng\xF4n ng\u1EEF, Voice Design & Cloning, 48kHz WAV. Ch\u1EA1y tr\u1EF1c ti\u1EBFp trong trang."},()=>import("./c-R3BEOYL6.js").then(t=>t.voxcpmModule)),lt=L({id:"image",name:"Image Workspace",route:"/Image",icon:"\u{1F5BC}\uFE0F",category:"Vision AI",status:"active",description:"Ch\u1EC9nh s\u1EEDa v\xE0 n\xE2ng c\u1EA5p \u1EA3nh b\u1EB1ng AI theo d\u1EF1 \xE1n: \u1EA3nh ngu\u1ED3n b\xEAn tr\xE1i, k\u1EBFt qu\u1EA3 b\xEAn ph\u1EA3i."},()=>import("./c-CDYLYFZX.js").then(t=>t.imageModule)),pt=L({id:"genreport",name:"B\xE1o C\xE1o Ti\u1EBFn \u0110\u1ED9 (GenReport)",route:"/genreport",icon:"\u{1F4C4}",category:"Automation AI",status:"active",description:"T\u1EF1 \u0111\u1ED9ng sinh b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 k\u1EF9 thu\u1EADt chuy\xEAn s\xE2u b\u1EB1ng AI local (Ollama) v\xE0 xu\u1EA5t file Word (.docx) chu\u1EA9n doanh nghi\u1EC7p."},()=>import("./c-CM2LMSGK.js").then(t=>t.genreportModule)),ut=L({id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal",icon:"\u2696\uFE0F",category:"Legal AI",status:"active",description:"H\u1ECFi \u0111\xE1p ph\xE1p lu\u1EADt b\u1EB1ng AI \u2014 tr\u1EA3 l\u1EDDi c\xF3 c\u0103n c\u1EE9 \u0111i\u1EC1u lu\u1EADt, th\xE2n thi\u1EC7n v\xE0 \u0111\u1EA7y \u0111\u1EE7."},()=>import("./c-PISBOSYE.js").then(t=>t.legalModule)),mt=L({id:"spacet",name:"SpaceT",route:"/SpaceT",icon:"\u{1F310}",category:"Geospatial",status:"active",description:"Qu\u1EA3 \u0111\u1ECBa c\u1EA7u 3D th\u1EDDi gian th\u1EF1c: m\xE1y bay, v\u1EC7 tinh, \u0111\u1ED9ng \u0111\u1EA5t, th\u1EDDi ti\u1EBFt (God's Eye View)."},()=>import("./c-KIYQIVW5.js").then(t=>t.spacetModule)),gt=L({id:"reviewingcv",name:"Reviewing CV",route:"/reviewingCV",icon:"\u{1F4C4}",category:"Career AI",status:"active",description:"Ch\u1EA5m CV theo tin tuy\u1EC3n d\u1EE5ng: \u0111i\u1EC3m ph\xF9 h\u1EE3p, ATS, \u0111\u1EC1 xu\u1EA5t s\u1EEDa t\u1EEBng d\xF2ng (b\u1ED9 quy t\u1EAFc ai-job-search)."},()=>import("./c-WAZA2KH3.js").then(t=>t.reviewingcvModule)),ht=L({id:"accounting",name:"K\u1EBF to\xE1n AI",route:"/accounting",icon:"\u{1F9FE}",category:"Finance AI",status:"active",description:"K\xE9o th\u1EA3 ch\u1EE9ng t\u1EEB, ra l\u1EC7nh b\u1EB1ng ti\u1EBFng Vi\u1EC7t: AI \u0111\u1ECDc ho\xE1 \u0111\u01A1n, sao k\xEA, Excel, \u0111\u1ED1i so\xE1t, \u0111\u1ECBnh kho\u1EA3n \u0111\u1EC1 xu\u1EA5t v\xE0 xu\u1EA5t b\xE1o c\xE1o c\xF3 ki\u1EC3m ch\u1EE9ng."},()=>import("./c-T4XUXQRQ.js").then(t=>t.accountingModule)),vt=L({id:"video",name:"Video Workspace",route:"/video",icon:"\u{1F3AC}",category:"Video AI",status:"active",description:"T\u0103ng \u0111\u1ED9 ph\xE2n gi\u1EA3i, kh\u1EED nhi\u1EC5u, ph\u1EE5c h\u1ED3i video n\xE9n v\xE0 n\u1ED9i suy fps b\u1EB1ng REAL-Video-Enhancer tr\xEAn GPU ri\xEAng; c\xF3 x\u1EED l\xFD th\u1EED v\xE0 so s\xE1nh tr\u01B0\u1EDBc/sau."},()=>import("./c-POVPXWBX.js").then(t=>t.videoModule)),bt=L({id:"trading",name:"Trading AI",route:"/trading",icon:"\u{1F4C8}",category:"Finance AI",status:"active",description:"Tr\u1EE3 l\xFD giao d\u1ECBch v\u1EDBi 74 skill c\u1EE7a claude-trading-skills: b\u1ED1i c\u1EA3nh th\u1ECB tr\u01B0\u1EDDng, s\xE0ng l\u1ECDc c\u1ED5 phi\u1EBFu, k\u1EBF ho\u1EA1ch l\u1EC7nh, qu\u1EA3n tr\u1ECB r\u1EE7i ro, nh\u1EADt k\xFD giao d\u1ECBch \u2014 ch\u1EA1y AI local."},()=>import("./c-TL7UMXHD.js").then(t=>t.tradingModule)),ft=L({id:"worldview",name:"5 ph\xFAt chuy\u1EC7n th\u1EBF gi\u1EDBi",route:"/5-phut-chuyen-the-gioi",icon:"\u{1F30F}",category:"Thinking AI",status:"active",description:"C\xF3 m\u1ED9t v\u1EA5n \u0111\u1EC1 m\xE0 ch\u01B0a c\xF3 ch\xEDnh ki\u1EBFn? \u0110\u1ECDc 5 ph\xFAt: th\u1EBF gi\u1EDBi 30 ng\xE0y qua \u0111ang n\xF3i g\xEC (Reddit, Hacker News, Polymarket, b\xE1o ch\xED) v\xE0 m\u1ED9t g\xF3c nh\xECn nh\xE2n sinh quan m\u1EDBi, ti\u1EBFn b\u1ED9."},()=>import("./c-HLEDNG7K.js").then(t=>t.worldviewModule)),yt=L({id:"webdesigner",name:"Web Designer",route:"/web-designer",icon:"\u{1F3A8}",category:"Design AI",status:"active",description:"\u0110\u01B0a link m\u1ED9t trang web, AI quan s\xE1t v\xE0 d\u1EF1ng l\u1EA1i th\xE0nh HTML c\xF3 th\u1EC3 s\u1EEDa: \u1EA3nh ch\u1EE5p, font, m\xE0u, t\xE0i s\u1EA3n th\u1EADt, so s\xE1nh song song; xu\u1EA5t g\xF3i Next.js cho Claude Code."},()=>import("./c-DFPSX3Q3.js").then(t=>t.webdesignerModule)),kt=L({id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:"\u{1F916}",category:"AI Protocol",status:"active",description:"C\u1ED5ng m\u1EDF cho AI Agent & Bot m\u01B0\u1EE3n to\xE0n b\u1ED9 c\xF4ng c\u1EE5 mi\u1EC5n ph\xED 100% qua MCP Server, OpenAPI 3.1, llms.txt v\xE0 REST API"},()=>import("./c-YGWH3XEQ.js").then(t=>t.aiHubModule)),xt=L({id:"admin",name:"Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"\u{1F6E1}\uFE0F",category:"Platform",status:"active",hidden:!0,description:"Dashboard theo d\xF5i, qu\u1EA3n l\xFD t\xE0i kho\u1EA3n v\xE0 quy\u1EC1n truy c\u1EADp"},()=>import("./c-DMKDJTTV.js").then(t=>t.adminModule));function wt(t){let n=()=>{var u;t.innerHTML=`
      <div class="mac-cmd-overlay open" id="macShortcutsOverlay" role="dialog" aria-modal="true" aria-label="Ph\xEDm t\u1EAFt b\xE0n ph\xEDm">
        <div class="mac-cmd-box" style="max-width:440px;">
          <div class="mac-notif-head">
            <span>Ph\xEDm t\u1EAFt b\xE0n ph\xEDm</span>
            <button type="button" class="mac-icon-btn" id="closeShortcutsBtn">\u2715</button>
          </div>
          <div style="padding:14px 16px;display:flex;flex-direction:column;gap:8px;font-size:13px;">
            <div class="mac-insp-kv"><span>Spotlight Command Palette</span><kbd class="mac-dd-kbd">Cmd/Ctrl + K</kbd></div>
            <div class="mac-insp-kv"><span>\u1EA8n / Hi\u1EC7n Thanh b\xEAn (Sidebar)</span><kbd class="mac-dd-kbd">Cmd/Ctrl + \\</kbd></div>
            <div class="mac-insp-kv"><span>\u1EA8n / Hi\u1EC7n Inspector</span><kbd class="mac-dd-kbd">Cmd/Ctrl + I</kbd></div>
            <div class="mac-insp-kv"><span>\u1EA8n / Hi\u1EC7n Dock n\u1ED5i</span><kbd class="mac-dd-kbd">Cmd/Ctrl + Shift + D</kbd></div>
            <div class="mac-insp-kv"><span>\u0110\xF3ng h\u1ED9p tho\u1EA1i / Menu</span><kbd class="mac-dd-kbd">Esc</kbd></div>
          </div>
        </div>
      </div>`;let c=t.querySelector("#macShortcutsOverlay"),o=()=>{t.innerHTML=""};(u=t.querySelector("#closeShortcutsBtn"))==null||u.addEventListener("click",o),c==null||c.addEventListener("click",i=>{i.target===c&&o()})};m.on("shortcuts:open",n)}function $t(){document.addEventListener("keydown",t=>{var u,i;let n=t.metaKey||t.ctrlKey,c=(((u=t.target)==null?void 0:u.tagName)||"").toLowerCase(),o=c==="input"||c==="textarea"||((i=t.target)==null?void 0:i.isContentEditable);if(n&&t.key.toLowerCase()==="k")t.preventDefault(),m.emit("spotlight:open");else if(n&&t.key==="\\")t.preventDefault(),r.toggleSidebar();else if(n&&!t.shiftKey&&t.key.toLowerCase()==="i")t.preventDefault(),r.toggleInspector();else if(n&&t.shiftKey&&t.key.toLowerCase()==="d")t.preventDefault(),r.toggleDock();else if(!n&&!o&&t.key==="?")t.preventDefault(),m.emit("shortcuts:open");else if(t.key==="Escape"){let l=document.getElementById("shortcutsModalMount");l&&l.innerHTML&&(l.innerHTML="")}})}async function It(){console.log("[SONXIT] Booting macOS-inspired AI Workspace..."),new D,k.register(Q),k.register(nt),k.register(at),k.register(ot),k.register(st),k.register(it),k.register(ct),k.register(rt),k.register(dt),k.register(lt),k.register(pt),k.register(ut),k.register(mt),k.register(gt),k.register(kt),k.register(xt),window.moduleRegistry=k,await q.refresh(),q.features.accounting&&k.register(ht),q.features.video&&k.register(vt),q.features.trading&&k.register(bt),q.features.worldview&&k.register(ft),q.features.webdesigner&&k.register(yt),w.loadAll().catch(()=>{}),m.on("auth:changed",()=>w.loadAll().catch(()=>{}));let t=document.getElementById("topNavMount"),n=document.getElementById("sidebarMount"),c=document.getElementById("workspaceMount"),o=document.getElementById("inspectorMount"),u=document.getElementById("dockMount"),i=document.getElementById("commandPaletteMount"),l=document.getElementById("notifCenterMount"),d=document.getElementById("shortcutsModalMount");t&&F(t),n&&K(n),c&&V(c),o&&U(o),u&&G(u),i&&X(i),l&&Z(l),d&&wt(d),$t();let A=document.getElementById("workspaceContent");A&&b.init(A),window.addEventListener("monali:job_completed",y=>{let p=y.detail;r.addNotification({title:`${p.title} \u0111\xE3 ho\xE0n th\xE0nh`,body:"Nh\u1EA5n \u0111\u1EC3 m\u1EDF k\u1EBFt qu\u1EA3 t\xE1c v\u1EE5.",type:"success",route:p.route}),m.emit("toast:show",{message:`${p.title} \u0111\xE3 ho\xE0n th\xE0nh! Nh\u1EA5n \u0111\u1EC3 xem k\u1EBFt qu\u1EA3.`,type:"success",duration:8e3,onClick:()=>b.navigate(p.route)})}),"serviceWorker"in navigator&&location.protocol==="https:"&&addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));async function S(){try{let y=await fetch("/api/health");y.ok&&r.setSystemHealth(await y.json())}catch{r.setSystemHealth({status:"connecting",device:"CPU"})}}S(),setInterval(()=>{document.hidden||S()},3e4),document.addEventListener("visibilitychange",()=>{document.hidden||S()});async function C(){try{let y=await fetch("/api/system/monitor");y.ok&&r.setSystemMonitor(await y.json())}catch{}}setTimeout(C,1200),setInterval(()=>{document.hidden||C()},8e3),document.addEventListener("visibilitychange",()=>{document.hidden||C()});let h=y=>{var x,$,e,f;let p=($=(x=y.target).closest)==null?void 0:$.call(x,"a[href], [data-route], [data-dock-route]"),a=p&&(p.getAttribute("data-route")||p.getAttribute("data-dock-route")||p.getAttribute("href"));a&&a.startsWith("/")&&((f=(e=k.getModuleByRoute(a))==null?void 0:e.preload)==null||f.call(e).catch(()=>{}))};document.addEventListener("pointerover",h,{passive:!0}),document.addEventListener("touchstart",h,{passive:!0}),console.log("[SONXIT] Workspace ready.")}document.addEventListener("DOMContentLoaded",It);
