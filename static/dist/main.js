import{a as P}from"./c-T7IPFF7B.js";import{a as w}from"./c-RXZS7EVM.js";import{a as q}from"./c-SU63WR5G.js";import{a as l,b}from"./c-IJWARXYM.js";import{a as m}from"./c-2WLMTMHD.js";import{a as k}from"./c-UYIBINFJ.js";import{a as g,b as H}from"./c-7YCKE3SP.js";var D=class{constructor(){this.container=document.createElement("div"),this.container.className="toast-container",document.body.appendChild(this.container),m.on("toast:show",e=>this.show(e))}show({message:e,type:c="info",duration:o=4e3,onClick:p=null}){let a=document.createElement("div");a.className=`toast ${c==="error"?"toast-error":""}`,p&&(a.style.cursor="pointer"),a.innerHTML=`<span>${e}</span>`,p&&a.addEventListener("click",()=>{try{p()}catch{}a.remove()}),this.container.appendChild(a),setTimeout(()=>{a.parentNode&&(a.style.opacity="0",a.style.transform="translateY(10px)",a.style.transition="all 0.3s ease",setTimeout(()=>a.remove(),300))},o)}};function z(t){let e=null,c=()=>{let o=l.getState().systemHealth||{status:"ok",device:"CUDA"},p=o.status==="ok";if(e&&(e.status==="processing"||e.status==="queued")){let a=e.progress||10,d=e.message||"\u0110ang x\u1EED l\xFD...",r=e.module==="whisper"?"\u{1F399}\uFE0F":"\u{1F50A}";t.innerHTML=`
        <div class="status-pill status-pill-running" id="liveJobPill" style="cursor:pointer;" title="B\u1EA5m \u0111\u1EC3 m\u1EDF giao di\u1EC7n t\xE1c v\u1EE5 \u0111ang ch\u1EA1y">
          <span class="status-dot status-dot-active"></span>
          <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
            <div style="font-size:0.75rem; font-weight:800; color:var(--primary); display:flex; align-items:center; gap:0.35rem;">
              <span>${r} ${e.title}</span>
              <span class="pct-badge">${a}%</span>
            </div>
            <div style="font-size:0.68rem; color:var(--text-main); font-weight:500; text-overflow:ellipsis; overflow:hidden; max-width:260px; white-space:nowrap;">
              ${d}
            </div>
          </div>
        </div>
      `;let $=t.querySelector("#liveJobPill");$&&($.onclick=()=>{window.router&&window.router.navigate(e.route)})}else{let a=p?`System Ready \xB7 ${o.device.toUpperCase()} GPU`:"Connecting to AI Engine...";t.innerHTML=`
        <div class="status-pill">
          <span class="status-dot" style="${p?"":"background-color: var(--amber); box-shadow: 0 0 8px var(--amber);"}"></span>
          <span style="font-size:0.78rem; font-weight:600;">${a}</span>
        </div>
      `}};m.on("health:updated",c),P.subscribe(o=>{o.status==="processing"||o.status==="queued"?e=o:e&&e.id===o.id&&(e=null),c()}),c()}var O=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function F(t){var C,h,y,u,s,x,I;let c=/Mac|iPhone|iPad/i.test(navigator.platform||navigator.userAgent)?"\u2318":"Ctrl+";t.innerHTML=`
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
          ${g(l.getState().theme==="dark"?"sun":"moon",16,1.85)}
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
  `,z(t.querySelector("#statusBadgeMount"));let o=()=>{t.querySelectorAll(".mac-menu-item.open").forEach(n=>{var f;n.classList.remove("open"),(f=n.querySelector("button"))==null||f.setAttribute("aria-expanded","false")})};t.querySelectorAll(".mac-menu-item").forEach(n=>{let f=n.querySelector(":scope > button");f==null||f.addEventListener("click",S=>{S.stopPropagation();let B=n.classList.contains("open");o(),B||(n.classList.add("open"),f.setAttribute("aria-expanded","true"))})}),document.addEventListener("click",o);let p=async n=>{var f;if(o(),n==="spotlight")m.emit("spotlight:open");else if(n==="toggle-theme")l.toggleTheme();else if(n==="theme-light")l.setTheme("light");else if(n==="theme-dark")l.setTheme("dark");else if(n==="toggle-sidebar")l.toggleSidebar();else if(n==="toggle-inspector")l.toggleInspector();else if(n==="toggle-dock")l.toggleDock();else if(n==="open-files")b.navigate("/files");else if(n==="open-apps")b.navigate("/apps");else if(n==="new-chat")await w.createConversation({project_id:l.getState().activeProjectId}),b.navigate("/chat");else if(n==="new-project")b.navigate("/projects"),setTimeout(()=>m.emit("projects:open-new"),60);else if(n==="copy-url")(f=navigator.clipboard)==null||f.writeText(window.location.href).then(()=>{m.emit("toast:show",{message:"\u0110\xE3 sao ch\xE9p li\xEAn k\u1EBFt hi\u1EC7n t\u1EA1i",type:"success"})}).catch(()=>{});else if(n==="shortcuts")m.emit("shortcuts:open");else if(n==="about"){let S=l.getState().systemHealth;m.emit("toast:show",{message:`ZEROXAI \xB7 Open AI Tool Hub (100% Free) \xB7 Engine: ${S.status==="ok"?"S\u1EB5n s\xE0ng":"\u0110ang k\u1EBFt n\u1ED1i"} (${(S.device||"CPU").toUpperCase()})`,type:"info",duration:5e3})}};t.querySelectorAll("[data-act]").forEach(n=>{n.addEventListener("click",()=>p(n.dataset.act))}),t.querySelectorAll("[data-nav-go]").forEach(n=>{n.addEventListener("click",()=>{o(),b.navigate(n.dataset.navGo)})}),(C=t.querySelector("#macMobMenuBtn"))==null||C.addEventListener("click",()=>{l.setMobileSidebar(!l.getState().sidebarMobileOpen)}),(h=t.querySelector("#macSpotlightBtn"))==null||h.addEventListener("click",()=>m.emit("spotlight:open")),(y=t.querySelector("#macNotifBtn"))==null||y.addEventListener("click",n=>{n.stopPropagation(),m.emit("notif:toggle")}),(u=t.querySelector("#macThemeBtn"))==null||u.addEventListener("click",()=>l.toggleTheme()),(s=t.querySelector("#macInspectorBtn"))==null||s.addEventListener("click",()=>l.toggleInspector()),(x=t.querySelector("#macAiHubBtn"))==null||x.addEventListener("click",()=>b.navigate("/ai-hub")),(I=t.querySelector("#macActiveProjPill"))==null||I.addEventListener("click",()=>b.navigate("/projects"));let a=n=>{let f=k.getModuleByRoute(n),S=t.querySelector("#macBreadcrumb");S&&(!f||f.id==="catalog"?S.innerHTML='<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>HOME</b>':["chat","projects","files","apps"].includes(f.id)?S.innerHTML=`<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>${O(f.name.toUpperCase())}</b>`:["ai_hub","admin"].includes(f.id)?S.innerHTML=`<span>SYSTEM</span><span class="mac-breadcrumb-sep">/</span><b>${O(f.name)}</b>`:S.innerHTML=`<span>${O((f.category||"APPLICATIONS").toUpperCase())}</span><span class="mac-breadcrumb-sep">/</span><b>${O(f.name)}</b>`)},d=()=>{let n=t.querySelector("#macActiveProjPill");if(!n)return;let f=l.getState().activeProjectId,S=w.projects.find(B=>B.id===f);S?(n.style.display="inline-flex",n.innerHTML=`${g("projects",12,2)} <span>${O(S.name)}</span>`):n.style.display="none"},r=n=>{let f=t.querySelector("#macThemeBtn");f&&(f.innerHTML=g(n==="dark"?"sun":"moon",16,1.85))},$=n=>{var f;(f=t.querySelector("#macInspectorBtn"))==null||f.classList.toggle("active",!!n)},A=()=>{let n=(l.getState().notifications||[]).some(S=>!S.read),f=t.querySelector("#macNotifDot");f&&(f.style.display=n?"":"none")};m.on("route:changed",a),m.on("theme:changed",r),m.on("inspector:toggle",$),m.on("notifications:changed",A),m.on("project:active",d),m.on("workspace:updated",d),a(b.getCurrentRoute()),$(l.getState().inspectorOpen),A(),d()}document.addEventListener("click",t=>{let e=t.target.closest("a[data-link]");!e||t.ctrlKey||t.metaKey||t.shiftKey||t.button!==0||(t.preventDefault(),b.navigate(e.dataset.link||e.getAttribute("href")))});var N=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),J=["whisper","voxcpm","image","genreport","legal","spacet","reviewingcv","accounting","video","trading","worldview","webdesigner"];function K(t){let e="",c=()=>{let d=new Set(l.getWorkingModuleIds?l.getWorkingModuleIds():l.getState().activeWorkingModules||[]);for(let r of P.jobs.values())(r.status==="processing"||r.status==="queued")&&r.module&&d.add(r.module);return d},o=()=>{var B,i;let d=l.getState(),r=String(b.getCurrentRoute()||"/").toLowerCase(),$=c(),A=[{id:"catalog",name:"Home",route:"/",icon:"home"},{id:"chat",name:"AI Assistant",route:"/chat",icon:"chat",badge:w.conversations.length||""},{id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"grid"},{id:"projects",name:"Projects",route:"/projects",icon:"projects",badge:w.projects.length||""},{id:"files",name:"Files & Assets",route:"/files",icon:"files",badge:w.files.length||""}],C=J.map(v=>k.getModuleById(v)).filter(v=>v&&!v.hidden),h=[{id:"ai_hub",name:"AI & Bot (MCP/API)",route:"/ai-hub",icon:"ai_hub"},{id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"activity"},{id:"admin",name:"Th\u1ED1ng k\xEA & Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"admin"}],y=e.trim().toLowerCase(),u=v=>!y||v.name.toLowerCase().includes(y)||(v.category||"").toLowerCase().includes(y),s='<span class="mac-working-dots" title="AI \u0111ang l\xE0m vi\u1EC7c" aria-label="\u0110ang l\xE0m vi\u1EC7c"><i></i><i></i><i></i></span>',x=(v,E,j=!1)=>`
        <li>
          <button type="button" class="mac-nav-btn ${v.route.toLowerCase()===r?"active":""}" data-route="${N(v.route)}" title="${N(v.name)}">
            <span class="mac-nav-ic">${E}</span>
            <span class="mac-nav-label">${N(v.name)}</span>
            ${j?s:v.badge?`<span class="mac-nav-badge">${v.badge}</span>`:""}
          </button>
        </li>`,I=A.filter(u),n=C.filter(u),f=h.filter(u);t.innerHTML=`
      <aside class="mac-sidebar ${d.sidebarCollapsed?"collapsed":""} ${d.sidebarMobileOpen?"mobile-open":""}" id="appSidebar" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng ch\xEDnh">
        <div class="mac-sidebar-top">
          <div class="mac-sidebar-search-wrap">
            ${g("search",13,2)}
            <input type="search" class="mac-sidebar-search" id="sidebarFilterInput" placeholder="L\u1ECDc nhanh\u2026" value="${N(e)}" aria-label="L\u1ECDc \u0111i\u1EC1u h\u01B0\u1EDBng" />
          </div>
          <button type="button" class="mac-icon-btn" id="sidebarCollapseBtn" title="${d.sidebarCollapsed?"M\u1EDF r\u1ED9ng thanh b\xEAn":"Thu g\u1ECDn thanh b\xEAn"}">
            ${g("sidebar",16,1.85)}
          </button>
        </div>

        <nav class="mac-sidebar-nav">
          ${I.length?`
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">Workspace</div>
              <ul class="mac-nav-list">
                ${I.map(v=>x(v,g(v.icon,16,1.85),v.id==="chat"&&$.has("chat"))).join("")}
              </ul>
            </div>`:""}

          ${n.length?`
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">
                <span>Applications</span>
                <span class="mac-nav-badge">${n.length}</span>
              </div>
              <ul class="mac-nav-list">
                ${n.map(v=>x(v,H(v,16,1.85),$.has(v.id))).join("")}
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
          <span class="mac-nav-badge">${(((B=d.systemHealth)==null?void 0:B.device)||"CPU").toUpperCase()}</span>
        </div>
      </aside>
    `,t.querySelectorAll(".mac-nav-btn[data-route]").forEach(v=>{v.addEventListener("click",()=>b.navigate(v.dataset.route))}),(i=t.querySelector("#sidebarCollapseBtn"))==null||i.addEventListener("click",()=>{window.innerWidth<=768?l.setMobileSidebar(!1):l.toggleSidebar()});let S=t.querySelector("#sidebarFilterInput");S&&S.addEventListener("input",v=>{e=v.target.value;let E=S.selectionStart;o();let j=t.querySelector("#sidebarFilterInput");j&&(j.focus(),j.setSelectionRange(E,E))})},p=document.getElementById("sidebarBackdrop");p==null||p.addEventListener("click",()=>l.setMobileSidebar(!1));let a=d=>{var r;p==null||p.classList.toggle("open",!!d),(r=t.querySelector("#appSidebar"))==null||r.classList.toggle("mobile-open",!!d)};m.on("route:changed",o),m.on("sidebar:toggle",o),m.on("sidebar:mobile",a),m.on("auth:changed",o),m.on("workspace:updated",o),m.on("health:updated",o),m.on("working:changed",o),P.subscribe(o),o()}function V(t){t.innerHTML=`
    <main class="workspace-container" id="mainWorkspaceViewport">
      <div class="workspace-content" id="workspaceContent">
        <!-- Dynamic Module Page Mounted Here -->
      </div>
    </main>
  `}var M=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function Y(t){return t?t<1024?`${t} B`:t<1048576?`${(t/1024).toFixed(1)} KB`:`${(t/1048576).toFixed(1)} MB`:"0 B"}function U(t){let e=[],c=0,o=async()=>{let a=Date.now();if(!(a-c<3e3)){c=a;try{let d=await fetch("/api/ai/context");d.ok&&(e=((await d.json()).context_entries||[]).slice(0,5),p())}catch{}}},p=()=>{var y,u;let a=l.getState();if(!a.inspectorOpen){let s=t.querySelector("#macInspector");s?s.classList.add("closed"):t.innerHTML='<aside class="mac-inspector closed" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh"></aside>';return}let d=k.getModuleByRoute(b.getCurrentRoute()),r=a.systemHealth||{},$=Array.from(P.jobs.values()).slice(-5).reverse(),A=w.projects.find(s=>s.id===a.activeProjectId),C=a.inspectorContext,h="";if(C&&C.type==="file"&&C.file){let s=C.file;h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Thu\u1ED9c t\xEDnh t\u1EC7p</div>
          <div class="mac-insp-card">
            ${s.kind==="image"?`<img src="${M(s.url)}" alt="${M(s.name)}" style="width:100%;border-radius:8px;margin-bottom:10px;max-height:180px;object-fit:contain;background:var(--bg-app);" />`:""}
            <div style="font-weight:600;word-break:break-word;margin-bottom:8px;">${M(s.name)}</div>
            <div class="mac-insp-kv"><span>Lo\u1EA1i</span><b>${M(s.kind)}</b></div>
            <div class="mac-insp-kv"><span>K\xEDch th\u01B0\u1EDBc</span><b>${Y(s.size)}</b></div>
            <div class="mac-insp-kv"><span>Ngu\u1ED3n</span><b>${M(s.source||"Upload")}</b></div>
            <div class="mac-insp-kv"><span>Ch\u1EE7 s\u1EDF h\u1EEFu</span><b>${M(s.owner||"\u2014")}</b></div>
          </div>
          <div style="display:flex;gap:8px;">
            <a class="btn btn-primary btn-sm" style="flex:1;justify-content:center;" href="${M(s.url)}?download=1" download="${M(s.name)}">${g("download",14,2)} T\u1EA3i xu\u1ED1ng</a>
            <a class="btn btn-secondary btn-sm" href="${M(s.url)}" target="_blank" rel="noopener">${g("eye",14,2)} M\u1EDF</a>
          </div>
        </div>
      `}else if(d&&!["catalog","chat","projects","files","apps","login","admin"].includes(d.id)){let s=l.isFavorite(d.id);h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Th\xF4ng tin \u1EE9ng d\u1EE5ng</div>
          <div class="mac-insp-card">
            <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${M(d.name)}</div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px;">${M(d.description||"")}</div>
            <div class="mac-insp-kv"><span>Danh m\u1EE5c</span><b>${M(d.category||"AI Tool")}</b></div>
            <div class="mac-insp-kv"><span>\u0110\u01B0\u1EDDng d\u1EABn</span><code>${M(d.route)}</code></div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="inspFavBtn" style="width:100%;justify-content:center;">
            ${g("star",14,2)} ${s?"B\u1ECF ghim kh\u1ECFi Favorites":"Ghim v\xE0o Favorites"}
          </button>
        </div>
      `}h+=`
      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n</div>
        <div class="mac-insp-card">
          ${A?`
            <div style="font-weight:600;margin-bottom:4px;">${M(A.name)}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">${M(A.description||"Ch\u01B0a c\xF3 m\xF4 t\u1EA3")}</div>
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
          <div class="mac-insp-kv"><span>AI Engine</span><b>${r.status==="ok"?"S\u1EB5n s\xE0ng":"\u0110ang k\u1EBFt n\u1ED1i"}</b></div>
          <div class="mac-insp-kv"><span>Thi\u1EBFt b\u1ECB</span><b>${M((r.device||"CPU").toUpperCase())}</b></div>
          <div class="mac-insp-kv"><span>Ollama Models</span><b>${w.ollamaModels.length}</b></div>
        </div>
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh AI li\xEAn k\u1EBFt (Context Bus)</div>
        ${e.length?e.map((s,x)=>`
          <div class="mac-insp-card" style="margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12px;">
              <span>${M(s.tool)}</span>
              <span class="mac-nav-badge">${M(s.module||"ai")}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${M(s.summary||"")}</div>
            <button type="button" class="btn btn-secondary btn-sm" data-handoff-idx="${x}" style="margin-top:6px;width:100%;justify-content:center;font-size:11.5px;">
              Ti\u1EBFp t\u1EE5c v\u1EDBi ZEROXAI \u2192
            </button>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);font-size:12px;">K\u1EBFt qu\u1EA3 t\u1EEB Whisper, Legal, Image, GenReport\u2026 s\u1EBD t\u1EF1 \u0111\u1ED9ng li\xEAn k\u1EBFt t\u1EA1i \u0111\xE2y.</div>'}
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">T\xE1c v\u1EE5 g\u1EA7n \u0111\xE2y</div>
        ${$.length?$.map(s=>`
          <div class="mac-insp-card" style="cursor:pointer;" data-insp-nav="${M(s.route||"/")}">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12.5px;">
              <span>${M(s.title||s.module)}</span>
              <span style="color:${s.status==="completed"?"var(--status-success)":s.status==="failed"?"var(--status-error)":"var(--accent-primary)"};">${M(s.status)}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${M(s.message||"")}</div>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 ch\u1EA1y n\u1EC1n.</div>'}
      </div>
    `,t.innerHTML=`
      <aside class="mac-inspector ${a.inspectorOpen?"":"closed"}" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh">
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
    `,(y=t.querySelector("#inspCloseBtn"))==null||y.addEventListener("click",()=>l.toggleInspector(!1)),(u=t.querySelector("#inspFavBtn"))==null||u.addEventListener("click",()=>{d&&l.toggleFavorite(d.id)}),t.querySelectorAll("[data-insp-nav]").forEach(s=>{s.addEventListener("click",()=>b.navigate(s.dataset.inspNav))}),t.querySelectorAll("[data-handoff-idx]").forEach(s=>{s.addEventListener("click",()=>{let x=e[Number(s.dataset.handoffIdx)];if(!x)return;let I=(x.artifacts||[]).filter(n=>n&&n.url);w.pendingPrompt={content:`D\u1EF1a v\xE0o k\u1EBFt qu\u1EA3 v\u1EEBa th\u1EF1c hi\u1EC7n t\u1EEB c\xF4ng c\u1EE5 \`${x.tool}\` (${x.summary||""}), h\xE3y ph\xE2n t\xEDch ti\u1EBFp v\xE0 \u0111\u1EC1 xu\u1EA5t b\u01B0\u1EDBc ti\u1EBFp theo.`,attachments:I,project_id:l.getState().activeProjectId||null},b.navigate("/chat")})})};m.on("inspector:toggle",a=>{p(),a&&o()}),m.on("inspector:context",p),m.on("route:changed",()=>{l.state.inspectorContext=null,p()}),m.on("health:updated",p),m.on("favorites:changed",p),m.on("project:active",p),m.on("workspace:updated",p),P.subscribe(p),p()}var W=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function G(t){let e=()=>{var C;let c=l.getState(),o=String(b.getCurrentRoute()||"/").toLowerCase();(C=document.getElementById("sonxitShell"))==null||C.classList.toggle("sonxit-dock-hidden",!c.dockVisible);let p=new Set(Array.from(P.jobs.values()).filter(h=>h.status==="processing"||h.status==="queued").map(h=>h.module)),a=[{id:"catalog",name:"Home",route:"/",icon:g("home",20,1.85)},{id:"chat",name:"AI Assistant",route:"/chat",icon:g("chat",20,1.85)},{id:"projects",name:"Projects",route:"/projects",icon:g("projects",20,1.85)},{id:"files",name:"Files",route:"/files",icon:g("files",20,1.85)}],d=c.favorites.slice(0,4).map(h=>k.getModuleById(h)).filter(h=>h&&!h.hidden).map(h=>({id:h.id,name:h.name,route:h.route,icon:H(h,20,1.85)})),r=[{id:"apps",name:"Applications",route:"/apps",icon:g("apps",20,1.85)},{id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:g("ai_hub",20,1.85)}],$=h=>{let y=h.route.toLowerCase()===o,u=p.has(h.id);return`
        <button type="button" class="mac-dock-item ${y?"active":""} ${u?"running":""}" data-dock-route="${W(h.route)}" aria-label="${W(h.name)}">
          ${h.icon}
          <span class="mac-dock-tip">${W(h.name)}</span>
        </button>`},A=[{name:"Home",route:"/",icon:"home"},{name:"AI Chat",route:"/chat",icon:"chat"},{name:"Projects",route:"/projects",icon:"projects"},{name:"Files",route:"/files",icon:"files"},{name:"Apps",route:"/apps",icon:"apps"}];t.innerHTML=`
      <nav class="mac-dock" aria-label="Application Dock">
        ${a.map($).join("")}
        ${d.length?'<span class="mac-dock-sep" aria-hidden="true"></span>'+d.map($).join(""):""}
        <span class="mac-dock-sep" aria-hidden="true"></span>
        ${r.map($).join("")}
      </nav>

      <nav class="mac-mobile-tabs" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng di \u0111\u1ED9ng">
        ${A.map(h=>`
          <button type="button" class="mac-mob-tab ${h.route.toLowerCase()===o?"active":""}" data-dock-route="${h.route}">
            ${g(h.icon,19,1.9)}
            <span>${h.name}</span>
          </button>`).join("")}
      </nav>
    `,t.querySelectorAll("[data-dock-route]").forEach(h=>{h.addEventListener("click",()=>b.navigate(h.dataset.dockRoute))})};m.on("route:changed",e),m.on("dock:toggle",e),m.on("favorites:changed",e),P.subscribe(e),e()}var _=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function X(t){let e=!1,c="",o=0,p=[];t.innerHTML=`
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
  `;let a=t.querySelector("#macCmdOverlay"),d=t.querySelector("#macCmdInput"),r=t.querySelector("#macCmdResults"),$=()=>{let u=c.trim().toLowerCase(),s=[];k.getAllModules().filter(n=>!n.hidden).forEach(n=>{let f=`${n.name} ${n.category||""} ${n.description||""} ${n.route}`.toLowerCase();(!u||f.includes(u))&&s.push({group:"Applications",label:n.name,meta:n.category||"Workspace",icon:H(n,16,1.85),run:()=>b.navigate(n.route)})}),w.projects.forEach(n=>{(!u||`${n.name} ${n.description||""}`.toLowerCase().includes(u))&&s.push({group:"Projects",label:n.name,meta:"Project",icon:g("projects",16,1.85),run:()=>{l.setActiveProject(n.id),b.navigate("/projects")}})}),w.conversations.forEach(n=>{(!u||(n.title||"").toLowerCase().includes(u))&&s.push({group:"Conversations",label:n.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n",meta:`${(n.messages||[]).length} tin nh\u1EAFn`,icon:g("chat",16,1.85),run:()=>{sessionStorage.setItem("sonxit_open_conv",n.id),b.navigate("/chat")}})}),w.files.forEach(n=>{(!u||(n.name||"").toLowerCase().includes(u))&&s.push({group:"Files",label:n.name,meta:n.kind||"file",icon:g("file",16,1.85),run:()=>{l.setInspectorContext({type:"file",file:n}),l.toggleInspector(!0),b.navigate("/files")}})}),[{label:"B\u1EAFt \u0111\u1EA7u cu\u1ED9c tr\xF2 chuy\u1EC7n AI m\u1EDBi",meta:"Command",icon:g("plus",16,2),run:async()=>{await w.createConversation({}),b.navigate("/chat")}},{label:"M\u1EDF C\u1ED5ng AI & Bot (MCP \xB7 OpenAPI \xB7 /v1 SDK)",meta:"AI Protocol",icon:g("ai_hub",16,1.85),run:()=>b.navigate("/ai-hub")},{label:"Sao ch\xE9p \u0111\u1ECBa ch\u1EC9 MCP Server (/mcp)",meta:"Copy URL",icon:g("copy",16,1.85),run:()=>{var n;return(n=navigator.clipboard)==null?void 0:n.writeText(`${location.origin}/mcp`).then(()=>m.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/mcp`,type:"success"}))}},{label:"Sao ch\xE9p OpenAI SDK Base URL (/v1)",meta:"Copy URL",icon:g("copy",16,1.85),run:()=>{var n;return(n=navigator.clipboard)==null?void 0:n.writeText(`${location.origin}/v1`).then(()=>m.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/v1`,type:"success"}))}},{label:"M\u1EDF Agent Studio (Multi-Agent DAG)",meta:"Workspace",icon:g("workflow",16,1.85),run:()=>b.navigate("/agent-studio")},{label:"T\u1EA1o d\u1EF1 \xE1n m\u1EDBi",meta:"Command",icon:g("projects",16,1.85),run:()=>{b.navigate("/projects"),setTimeout(()=>m.emit("projects:open-new"),60)}},{label:"Chuy\u1EC3n giao di\u1EC7n S\xE1ng / T\u1ED1i",meta:"View",icon:g("sun",16,1.85),run:()=>l.toggleTheme()},{label:"\u1EA8n / Hi\u1EC7n Thanh b\xEAn (Sidebar)",meta:"View",icon:g("sidebar",16,1.85),run:()=>l.toggleSidebar()},{label:"\u1EA8n / Hi\u1EC7n Inspector",meta:"View",icon:g("inspector",16,1.85),run:()=>l.toggleInspector()}].forEach(n=>{(!u||n.label.toLowerCase().includes(u))&&s.push({group:"Commands",...n})}),u&&s.push({group:"ZEROXAI",label:`H\u1ECFi ZEROXAI: "${c.trim()}"`,meta:"Run AI",icon:g("spark",16,1.9),run:()=>{w.pendingPrompt={content:c.trim(),attachments:[]},b.navigate("/chat")}}),p=s.slice(0,18),o>=p.length&&(o=0)},A=()=>{if($(),!p.length){r.innerHTML='<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">Kh\xF4ng t\xECm th\u1EA5y k\u1EBFt qu\u1EA3 ph\xF9 h\u1EE3p.</div>';return}let u="",s="";p.forEach((x,I)=>{x.group!==s&&(u+=`<div class="mac-cmd-group">${_(x.group)}</div>`,s=x.group),u+=`
        <button type="button" class="mac-cmd-row ${I===o?"selected":""}" data-idx="${I}">
          <span style="display:inline-flex;color:var(--text-secondary);">${x.icon}</span>
          <span>${_(x.label)}</span>
          <small>${_(x.meta)}</small>
        </button>`}),r.innerHTML=u,r.querySelectorAll(".mac-cmd-row").forEach(x=>{x.addEventListener("click",()=>y(Number(x.dataset.idx)))})},C=()=>{e=!0,c="",o=0,d.value="",a.classList.add("open"),A(),requestAnimationFrame(()=>d.focus())},h=()=>{e=!1,a.classList.remove("open")},y=u=>{let s=p[u];s&&(h(),Promise.resolve(s.run()).catch(()=>{}))};d.addEventListener("input",()=>{c=d.value,o=0,A()}),d.addEventListener("keydown",u=>{u.key==="ArrowDown"?(u.preventDefault(),o=(o+1)%Math.max(p.length,1),A()):u.key==="ArrowUp"?(u.preventDefault(),o=(o-1+Math.max(p.length,1))%Math.max(p.length,1),A()):u.key==="Enter"?(u.preventDefault(),y(o)):u.key==="Escape"&&(u.preventDefault(),h())}),a.addEventListener("click",u=>{u.target===a&&h()}),m.on("spotlight:open",()=>e?h():C())}var R=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function tt(t){let e=Math.max(1,Math.floor((Date.now()-(t||Date.now()))/1e3));return e<60?`${e}s tr\u01B0\u1EDBc`:e<3600?`${Math.floor(e/60)}p tr\u01B0\u1EDBc`:e<86400?`${Math.floor(e/3600)}g tr\u01B0\u1EDBc`:new Date(t).toLocaleDateString("vi-VN")}function Z(t){let e=!1,c=()=>{var a,d;let o=l.getState().notifications||[],p=Array.from(P.jobs.values()).filter(r=>r.status==="processing"||r.status==="queued");t.innerHTML=`
      <div class="mac-notif-panel ${e?"open":""}" id="macNotifPanel" role="dialog" aria-label="Trung t\xE2m th\xF4ng b\xE1o">
        <div class="mac-notif-head">
          <span>Th\xF4ng b\xE1o & Ho\u1EA1t \u0111\u1ED9ng</span>
          <div style="display:flex;gap:6px;">
            ${o.some(r=>!r.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifMarkAll" style="padding:3px 8px;font-size:11.5px;">\u0110\xE3 \u0111\u1ECDc h\u1EBFt</button>':""}
            ${o.some(r=>r.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifClearRead" style="padding:3px 8px;font-size:11.5px;">X\xF3a \u0111\xE3 \u0111\u1ECDc</button>':""}
          </div>
        </div>
        <div class="mac-notif-list">
          ${p.map(r=>`
            <div class="mac-notif-item unread" data-notif-route="${R(r.route||"/")}">
              <div style="display:flex;justify-content:space-between;font-weight:600;font-size:12.5px;">
                <span>\u0110ang ch\u1EA1y: ${R(r.title||r.module)}</span>
                <span style="color:var(--accent-primary);">${r.progress||0}%</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${R(r.message||"\u0110ang x\u1EED l\xFD\u2026")}</div>
            </div>`).join("")}

          ${o.length?o.map(r=>`
            <div class="mac-notif-item ${r.read?"":"unread"}" data-notif-id="${R(r.id)}" data-notif-route="${R(r.route||"")}">
              <div style="display:flex;justify-content:space-between;gap:8px;font-weight:600;font-size:12.5px;">
                <span>${R(r.title)}</span>
                <small style="color:var(--text-muted);font-weight:400;">${tt(r.created_at)}</small>
              </div>
              ${r.body?`<div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${R(r.body)}</div>`:""}
            </div>`).join(""):p.length?"":`
              <div style="padding:28px 16px;text-align:center;color:var(--text-muted);font-size:12.5px;">
                <div style="margin-bottom:6px;opacity:0.6;">${g("bell",22,1.6)}</div>
                Ch\u01B0a c\xF3 th\xF4ng b\xE1o n\xE0o.
              </div>`}
        </div>
      </div>
    `,(a=t.querySelector("#notifMarkAll"))==null||a.addEventListener("click",r=>{r.stopPropagation(),l.markAllNotificationsRead()}),(d=t.querySelector("#notifClearRead"))==null||d.addEventListener("click",r=>{r.stopPropagation(),l.clearReadNotifications()}),t.querySelectorAll(".mac-notif-item").forEach(r=>{r.addEventListener("click",()=>{r.dataset.notifId&&l.markNotificationRead(r.dataset.notifId),r.dataset.notifRoute&&b.navigate(r.dataset.notifRoute),e=!1,c()})})};m.on("notif:toggle",()=>{e=!e,c()}),m.on("notifications:changed",c),P.subscribe(c),document.addEventListener("click",o=>{e&&!t.contains(o.target)&&!o.target.closest("#macNotifBtn")&&(e=!1,c())}),c()}var T=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function et(){let t=new Date().getHours();return t<12?"Ch\xE0o bu\u1ED5i s\xE1ng":t<18?"Ch\xE0o bu\u1ED5i chi\u1EC1u":"Ch\xE0o bu\u1ED5i t\u1ED1i"}var Q={id:"catalog",name:"Home",route:"/",icon:"\u{1F3E0}",category:"Workspace",description:"SONXIT AI Command Center \u2014 trung t\xE2m \u0111i\u1EC1u ph\u1ED1i AI, d\u1EF1 \xE1n v\xE0 c\xF4ng c\u1EE5",status:"active",_unsub:null,_attachments:[],render(t){this.unmount(t),this._attachments=[];let e=()=>{var B;let a=q.user,d=l.getState(),r=a&&!a.open_access?`, ${T(a.name||a.email.split("@")[0])}`:"",$=w.capabilities.length?w.capabilities.slice(0,4):[{id:"image",title:"Ch\u1EC9nh s\u1EEDa & n\xE2ng c\u1EA5p \u1EA3nh",subtitle:"Image Workspace",route:"/Image",icon:"image"},{id:"genreport",title:"T\u1EA1o b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9",subtitle:"GenReport (.docx)",route:"/genreport",icon:"genreport"},{id:"whisper",title:"B\xF3c b\u0103ng \xE2m thanh",subtitle:"Whisper Speech AI",route:"/Whisper",icon:"whisper"},{id:"legal",title:"Tra c\u1EE9u ph\xE1p lu\u1EADt",subtitle:"Legal RAG AI",route:"/legal",icon:"legal"}],A=w.conversations.slice(0,4),C=w.projects.slice(0,4),h=d.favorites.map(i=>k.getModuleById(i)).filter(i=>i&&!i.hidden).slice(0,6);t.innerHTML=`
        <div class="sx-home">
          <header class="sx-home-hero">
            <span class="sx-home-eyebrow">OPEN AI &amp; BOT TOOL HUB \xB7 FREE 100% \xB7 NO LOGIN</span>
            <h1 class="sx-home-title">${et()}${r}.</h1>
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
                  ${w.projects.map(i=>`<option value="${T(i.id)}" ${i.id===d.activeProjectId?"selected":""}>${T(i.name)}</option>`).join("")}
                </select>
              </div>
              <button type="submit" class="sx-send-btn" id="homeSendBtn" title="G\u1EEDi cho SONXIT AI (Enter)" aria-label="G\u1EEDi">
                ${g("arrowUp",16,2.2)}
              </button>
            </div>
          </form>

          <section aria-label="T\xE1c v\u1EE5 g\u1EE3i \xFD">
            <div class="sx-cap-grid">
              ${$.map(i=>`
                <button type="button" class="sx-cap-card" data-cap-route="${T(i.route)}" data-cap-prompt="${T(i.prompt||"")}">
                  <span class="sx-cap-ic">${g(i.icon||i.id,18,1.85)}</span>
                  <div>
                    <b>${T(i.title)}</b>
                    <small>${T(i.subtitle||"")}</small>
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
              ${A.length?A.map(i=>`
                <button type="button" class="sx-list-row" data-open-conv="${T(i.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--text-muted);display:inline-flex;">${g("chat",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${T(i.title)}</span>
                  </span>
                  <small>${(i.messages||[]).length} tin</small>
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
              ${C.length?C.map(i=>`
                <button type="button" class="sx-list-row" data-open-proj="${T(i.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--accent-primary);display:inline-flex;">${g("projects",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${T(i.name)}</span>
                  </span>
                  <small>${T(i.status||"active")}</small>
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
              ${h.map(i=>`
                <button type="button" class="sx-cap-card" data-go="${T(i.route)}">
                  <span class="sx-cap-ic">${H(i,18,1.85)}</span>
                  <div style="min-width:0;">
                    <b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${T(i.name)}</b>
                    <small>${T(i.category)}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>
        </div>
      `;let y=t.querySelector("#homeComposer"),u=t.querySelector("#homePromptInput"),s=t.querySelector("#homeFileInput"),x=t.querySelector("#homeAttachList"),I=t.querySelector("#homeProjectSelect"),n=()=>{x.innerHTML=this._attachments.map((i,v)=>`
          <span class="sx-attach-chip">
            ${g("file",12,2)} <span>${T(i.name)}</span>
            <button type="button" data-rm-att="${v}" aria-label="X\xF3a t\u1EC7p">${g("x",12,2)}</button>
          </span>`).join(""),x.querySelectorAll("[data-rm-att]").forEach(i=>{i.onclick=()=>{this._attachments.splice(Number(i.dataset.rmAtt),1),n()}})},f=i=>{Array.from(i||[]).forEach(v=>{this._attachments.length<6&&this._attachments.push(v)}),n()};(B=t.querySelector("#homeAttachBtn"))==null||B.addEventListener("click",()=>s==null?void 0:s.click()),s==null||s.addEventListener("change",()=>{f(s.files),s.value=""}),I==null||I.addEventListener("change",()=>l.setActiveProject(I.value||null)),y==null||y.addEventListener("dragover",i=>{i.preventDefault(),y.classList.add("drag-over")}),y==null||y.addEventListener("dragleave",()=>y.classList.remove("drag-over")),y==null||y.addEventListener("drop",i=>{var v;i.preventDefault(),y.classList.remove("drag-over"),f((v=i.dataTransfer)==null?void 0:v.files)});let S=async()=>{let i=((u==null?void 0:u.value)||"").trim();if(!i&&!this._attachments.length)return;let v=[];for(let E of this._attachments)if(w.isServerBacked())try{let j=await w.uploadFile(E,{project_id:(I==null?void 0:I.value)||null,source:"Home Composer"});v.push({id:j.id,name:j.name,url:j.url,kind:j.kind})}catch{v.push({name:E.name,kind:"file"})}else v.push({name:E.name,kind:"file"});w.pendingPrompt={content:i,attachments:v,project_id:(I==null?void 0:I.value)||null},b.navigate("/chat")};y==null||y.addEventListener("submit",i=>{i.preventDefault(),S()}),u==null||u.addEventListener("keydown",i=>{i.key==="Enter"&&!i.shiftKey&&(i.preventDefault(),S())}),t.querySelectorAll("[data-cap-route]").forEach(i=>{i.addEventListener("click",()=>b.navigate(i.dataset.capRoute))}),t.querySelectorAll("[data-go]").forEach(i=>{i.addEventListener("click",()=>b.navigate(i.dataset.go))}),t.querySelectorAll("[data-open-conv]").forEach(i=>{i.addEventListener("click",()=>{sessionStorage.setItem("sonxit_open_conv",i.dataset.openConv),b.navigate("/chat")})}),t.querySelectorAll("[data-open-proj]").forEach(i=>{i.addEventListener("click",()=>{l.setActiveProject(i.dataset.openProj),b.navigate("/projects")})})},c=m.on("workspace:updated",e),o=m.on("favorites:changed",e),p=m.on("auth:changed",e);this._unsub=()=>{c==null||c(),o==null||o(),p==null||p()},e()},unmount(t){this._unsub&&this._unsub(),this._unsub=null,t&&(t.innerHTML="")}};function L(t,e){let c=null,o=null,p={...t,async render(a){if(!c){a.innerHTML='<div class="lazy-loading"><span class="spinner"></span></div>';try{c=await(o||(o=e()))}catch(d){throw o=null,d}if(b.currentModule!==p)return}return c.render(a)},unmount(a){var d;(d=c==null?void 0:c.unmount)==null||d.call(c,a)},preload(){return!c&&!o&&(o=e().then(a=>c=a,a=>{throw o=null,a})),o}};return p}var nt=L({id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",status:"active",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5"},()=>import("./c-OQCVOOAR.js").then(t=>t.chatModule)),at=L({id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"\u26A1",category:"Workspace",status:"active",description:"M\xF4i tr\u01B0\u1EDDng Multi-Agent Hybrid (Visual Canvas \xB7 Playwright Browser \xB7 Code \xB7 Replay)"},()=>import("./c-EOGOA5MT.js").then(t=>t.studioModule)),ot=L({id:"projects",name:"Projects",route:"/projects",icon:"\u{1F5C2}\uFE0F",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD kh\xF4ng gian d\u1EF1 \xE1n: h\u1ED9i tho\u1EA1i, t\u1EC7p, \u0111\u1EA7u vi\u1EC7c v\xE0 c\xF4ng c\u1EE5 AI li\xEAn k\u1EBFt"},()=>import("./c-K4DDCJWP.js").then(t=>t.projectsModule)),st=L({id:"files",name:"Files & Assets",route:"/files",icon:"\u{1F4C1}",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn, t\xE0i li\u1EC7u v\xE0 t\xE0i nguy\xEAn t\u1EA1o b\u1EDFi AI theo phong c\xE1ch Finder"},()=>import("./c-LVOJMHN4.js").then(t=>t.filesModule)),it=L({id:"apps",name:"Applications",route:"/apps",icon:"\u229E",category:"Workspace",status:"active",description:"Kh\xE1m ph\xE1 v\xE0 m\u1EDF nhanh to\xE0n b\u1ED9 \u1EE9ng d\u1EE5ng AI trong h\u1EC7 sinh th\xE1i ZEROXAI"},()=>import("./c-VQTTTDMD.js").then(t=>t.appsModule)),ct=L({id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"\u{1F4CA}",category:"System",status:"active",description:"Theo d\xF5i CPU, RAM, GPU, th\u1EE9 t\u1EF1 module AI \u0111ang ch\u1EA1y v\xE0 model \u0111ang chi\u1EBFm t\xE0i nguy\xEAn"},()=>import("./c-JEMJVLCK.js").then(t=>t.systemStatusModule)),rt=L({id:"whisper",name:"Whisper Speech AI",route:"/Whisper",icon:"\u{1F399}\uFE0F",category:"Speech AI",status:"active",description:"B\xF3c b\u0103ng \xE2m thanh, d\u1ECBch thu\u1EADt v\xE0 xu\u1EA5t ph\u1EE5 \u0111\u1EC1 t\u1EF1 \u0111\u1ED9ng b\u1EB1ng m\xF4 h\xECnh OpenAI Whisper GPU."},()=>import("./c-AOFVMC7O.js").then(t=>t.whisperModule)),dt=L({id:"voxcpm",name:"VoxCPM Voice AI",route:"/VoxCPM",icon:"\u{1F50A}",category:"Speech AI",status:"active",description:"VoxCPM2 (2B) \u2014 30 ng\xF4n ng\u1EEF, Voice Design & Cloning, 48kHz WAV. Ch\u1EA1y tr\u1EF1c ti\u1EBFp trong trang."},()=>import("./c-R3BEOYL6.js").then(t=>t.voxcpmModule)),lt=L({id:"image",name:"Image Workspace",route:"/Image",icon:"\u{1F5BC}\uFE0F",category:"Vision AI",status:"active",description:"Ch\u1EC9nh s\u1EEDa v\xE0 n\xE2ng c\u1EA5p \u1EA3nh b\u1EB1ng AI theo d\u1EF1 \xE1n: \u1EA3nh ngu\u1ED3n b\xEAn tr\xE1i, k\u1EBFt qu\u1EA3 b\xEAn ph\u1EA3i."},()=>import("./c-CDYLYFZX.js").then(t=>t.imageModule)),pt=L({id:"genreport",name:"B\xE1o C\xE1o Ti\u1EBFn \u0110\u1ED9 (GenReport)",route:"/genreport",icon:"\u{1F4C4}",category:"Automation AI",status:"active",description:"T\u1EF1 \u0111\u1ED9ng sinh b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 k\u1EF9 thu\u1EADt chuy\xEAn s\xE2u b\u1EB1ng AI local (Ollama) v\xE0 xu\u1EA5t file Word (.docx) chu\u1EA9n doanh nghi\u1EC7p."},()=>import("./c-CM2LMSGK.js").then(t=>t.genreportModule)),ut=L({id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal",icon:"\u2696\uFE0F",category:"Legal AI",status:"active",description:"H\u1ECFi \u0111\xE1p ph\xE1p lu\u1EADt b\u1EB1ng AI \u2014 tr\u1EA3 l\u1EDDi c\xF3 c\u0103n c\u1EE9 \u0111i\u1EC1u lu\u1EADt, th\xE2n thi\u1EC7n v\xE0 \u0111\u1EA7y \u0111\u1EE7."},()=>import("./c-PISBOSYE.js").then(t=>t.legalModule)),mt=L({id:"spacet",name:"SpaceT",route:"/SpaceT",icon:"\u{1F310}",category:"Geospatial",status:"active",description:"Qu\u1EA3 \u0111\u1ECBa c\u1EA7u 3D th\u1EDDi gian th\u1EF1c: m\xE1y bay, v\u1EC7 tinh, \u0111\u1ED9ng \u0111\u1EA5t, th\u1EDDi ti\u1EBFt (God's Eye View)."},()=>import("./c-KIYQIVW5.js").then(t=>t.spacetModule)),gt=L({id:"reviewingcv",name:"Reviewing CV",route:"/reviewingCV",icon:"\u{1F4C4}",category:"Career AI",status:"active",description:"Ch\u1EA5m CV theo tin tuy\u1EC3n d\u1EE5ng: \u0111i\u1EC3m ph\xF9 h\u1EE3p, ATS, \u0111\u1EC1 xu\u1EA5t s\u1EEDa t\u1EEBng d\xF2ng (b\u1ED9 quy t\u1EAFc ai-job-search)."},()=>import("./c-WAZA2KH3.js").then(t=>t.reviewingcvModule)),ht=L({id:"accounting",name:"K\u1EBF to\xE1n AI",route:"/accounting",icon:"\u{1F9FE}",category:"Finance AI",status:"active",description:"K\xE9o th\u1EA3 ch\u1EE9ng t\u1EEB, ra l\u1EC7nh b\u1EB1ng ti\u1EBFng Vi\u1EC7t: AI \u0111\u1ECDc ho\xE1 \u0111\u01A1n, sao k\xEA, Excel, \u0111\u1ED1i so\xE1t, \u0111\u1ECBnh kho\u1EA3n \u0111\u1EC1 xu\u1EA5t v\xE0 xu\u1EA5t b\xE1o c\xE1o c\xF3 ki\u1EC3m ch\u1EE9ng."},()=>import("./c-T4XUXQRQ.js").then(t=>t.accountingModule)),vt=L({id:"video",name:"Video Workspace",route:"/video",icon:"\u{1F3AC}",category:"Video AI",status:"active",description:"T\u0103ng \u0111\u1ED9 ph\xE2n gi\u1EA3i, kh\u1EED nhi\u1EC5u, ph\u1EE5c h\u1ED3i video n\xE9n v\xE0 n\u1ED9i suy fps b\u1EB1ng REAL-Video-Enhancer tr\xEAn GPU ri\xEAng; c\xF3 x\u1EED l\xFD th\u1EED v\xE0 so s\xE1nh tr\u01B0\u1EDBc/sau."},()=>import("./c-POVPXWBX.js").then(t=>t.videoModule)),bt=L({id:"trading",name:"Trading AI",route:"/trading",icon:"\u{1F4C8}",category:"Finance AI",status:"active",description:"Tr\u1EE3 l\xFD giao d\u1ECBch v\u1EDBi 74 skill c\u1EE7a claude-trading-skills: b\u1ED1i c\u1EA3nh th\u1ECB tr\u01B0\u1EDDng, s\xE0ng l\u1ECDc c\u1ED5 phi\u1EBFu, k\u1EBF ho\u1EA1ch l\u1EC7nh, qu\u1EA3n tr\u1ECB r\u1EE7i ro, nh\u1EADt k\xFD giao d\u1ECBch \u2014 ch\u1EA1y AI local."},()=>import("./c-TL7UMXHD.js").then(t=>t.tradingModule)),ft=L({id:"worldview",name:"5 ph\xFAt chuy\u1EC7n th\u1EBF gi\u1EDBi",route:"/5-phut-chuyen-the-gioi",icon:"\u{1F30F}",category:"Thinking AI",status:"active",description:"C\xF3 m\u1ED9t v\u1EA5n \u0111\u1EC1 m\xE0 ch\u01B0a c\xF3 ch\xEDnh ki\u1EBFn? \u0110\u1ECDc 5 ph\xFAt: th\u1EBF gi\u1EDBi 30 ng\xE0y qua \u0111ang n\xF3i g\xEC (Reddit, Hacker News, Polymarket, b\xE1o ch\xED) v\xE0 m\u1ED9t g\xF3c nh\xECn nh\xE2n sinh quan m\u1EDBi, ti\u1EBFn b\u1ED9."},()=>import("./c-HLEDNG7K.js").then(t=>t.worldviewModule)),yt=L({id:"webdesigner",name:"Web Designer",route:"/web-designer",icon:"\u{1F3A8}",category:"Design AI",status:"active",description:"\u0110\u01B0a link m\u1ED9t trang web, AI quan s\xE1t v\xE0 d\u1EF1ng l\u1EA1i th\xE0nh HTML c\xF3 th\u1EC3 s\u1EEDa: \u1EA3nh ch\u1EE5p, font, m\xE0u, t\xE0i s\u1EA3n th\u1EADt, so s\xE1nh song song; xu\u1EA5t g\xF3i Next.js cho Claude Code."},()=>import("./c-DFPSX3Q3.js").then(t=>t.webdesignerModule)),kt=L({id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:"\u{1F916}",category:"AI Protocol",status:"active",description:"C\u1ED5ng m\u1EDF cho AI Agent & Bot m\u01B0\u1EE3n to\xE0n b\u1ED9 c\xF4ng c\u1EE5 mi\u1EC5n ph\xED 100% qua MCP Server, OpenAPI 3.1, llms.txt v\xE0 REST API"},()=>import("./c-YGWH3XEQ.js").then(t=>t.aiHubModule)),xt=L({id:"admin",name:"Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"\u{1F6E1}\uFE0F",category:"Platform",status:"active",hidden:!0,description:"Dashboard theo d\xF5i, qu\u1EA3n l\xFD t\xE0i kho\u1EA3n v\xE0 quy\u1EC1n truy c\u1EADp"},()=>import("./c-DMKDJTTV.js").then(t=>t.adminModule));function wt(t){let e=()=>{var p;t.innerHTML=`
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
      </div>`;let c=t.querySelector("#macShortcutsOverlay"),o=()=>{t.innerHTML=""};(p=t.querySelector("#closeShortcutsBtn"))==null||p.addEventListener("click",o),c==null||c.addEventListener("click",a=>{a.target===c&&o()})};m.on("shortcuts:open",e)}function It(){document.addEventListener("keydown",t=>{var p,a;let e=t.metaKey||t.ctrlKey,c=(((p=t.target)==null?void 0:p.tagName)||"").toLowerCase(),o=c==="input"||c==="textarea"||((a=t.target)==null?void 0:a.isContentEditable);if(e&&t.key.toLowerCase()==="k")t.preventDefault(),m.emit("spotlight:open");else if(e&&t.key==="\\")t.preventDefault(),l.toggleSidebar();else if(e&&!t.shiftKey&&t.key.toLowerCase()==="i")t.preventDefault(),l.toggleInspector();else if(e&&t.shiftKey&&t.key.toLowerCase()==="d")t.preventDefault(),l.toggleDock();else if(!e&&!o&&t.key==="?")t.preventDefault(),m.emit("shortcuts:open");else if(t.key==="Escape"){let d=document.getElementById("shortcutsModalMount");d&&d.innerHTML&&(d.innerHTML="")}})}async function $t(){var t;try{let e=await fetch("/api/modules");if(!e.ok)return;let{categories:c=[],modules:o=[]}=await e.json(),p=new Map(c.map(a=>[a.id,a.name]));k.categories=c;for(let a of o){let d=p.get(a.category)||"Kh\xE1c",r=k.getModuleById(a.id);if(r){r.category=d,r.categoryId=a.category;continue}if(!a.autoload||!((t=a.frontend)!=null&&t.path))continue;let $=L({id:a.id,name:a.name,route:a.route,icon:a.icon||"\u{1F9E9}",category:d,categoryId:a.category,status:"active",description:a.description||""},()=>import(a.frontend.path).then(A=>A[a.frontend.export]));k.register($)}}catch(e){console.warn("[modules] kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c manifest:",e)}}async function At(){console.log("[SONXIT] Booting macOS-inspired AI Workspace..."),new D,k.register(Q),k.register(nt),k.register(at),k.register(ot),k.register(st),k.register(it),k.register(ct),k.register(rt),k.register(dt),k.register(lt),k.register(pt),k.register(ut),k.register(mt),k.register(gt),k.register(kt),k.register(xt),window.moduleRegistry=k,await q.refresh(),q.features.accounting&&k.register(ht),q.features.video&&k.register(vt),q.features.trading&&k.register(bt),q.features.worldview&&k.register(ft),q.features.webdesigner&&k.register(yt),await $t(),w.loadAll().catch(()=>{}),m.on("auth:changed",()=>w.loadAll().catch(()=>{}));let t=document.getElementById("topNavMount"),e=document.getElementById("sidebarMount"),c=document.getElementById("workspaceMount"),o=document.getElementById("inspectorMount"),p=document.getElementById("dockMount"),a=document.getElementById("commandPaletteMount"),d=document.getElementById("notifCenterMount"),r=document.getElementById("shortcutsModalMount");t&&F(t),e&&K(e),c&&V(c),o&&U(o),p&&G(p),a&&X(a),d&&Z(d),r&&wt(r),It();let $=document.getElementById("workspaceContent");$&&b.init($),window.addEventListener("monali:job_completed",y=>{let u=y.detail;l.addNotification({title:`${u.title} \u0111\xE3 ho\xE0n th\xE0nh`,body:"Nh\u1EA5n \u0111\u1EC3 m\u1EDF k\u1EBFt qu\u1EA3 t\xE1c v\u1EE5.",type:"success",route:u.route}),m.emit("toast:show",{message:`${u.title} \u0111\xE3 ho\xE0n th\xE0nh! Nh\u1EA5n \u0111\u1EC3 xem k\u1EBFt qu\u1EA3.`,type:"success",duration:8e3,onClick:()=>b.navigate(u.route)})}),"serviceWorker"in navigator&&location.protocol==="https:"&&addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));async function A(){try{let y=await fetch("/api/health");y.ok&&l.setSystemHealth(await y.json())}catch{l.setSystemHealth({status:"connecting",device:"CPU"})}}A(),setInterval(()=>{document.hidden||A()},3e4),document.addEventListener("visibilitychange",()=>{document.hidden||A()});async function C(){try{let y=await fetch("/api/system/monitor");y.ok&&l.setSystemMonitor(await y.json())}catch{}}setTimeout(C,1200),setInterval(()=>{document.hidden||C()},8e3),document.addEventListener("visibilitychange",()=>{document.hidden||C()});let h=y=>{var x,I,n,f;let u=(I=(x=y.target).closest)==null?void 0:I.call(x,"a[href], [data-route], [data-dock-route]"),s=u&&(u.getAttribute("data-route")||u.getAttribute("data-dock-route")||u.getAttribute("href"));s&&s.startsWith("/")&&((f=(n=k.getModuleByRoute(s))==null?void 0:n.preload)==null||f.call(n).catch(()=>{}))};document.addEventListener("pointerover",h,{passive:!0}),document.addEventListener("touchstart",h,{passive:!0}),console.log("[SONXIT] Workspace ready.")}document.addEventListener("DOMContentLoaded",At);
