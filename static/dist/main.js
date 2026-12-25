import{a as B}from"./c-T7IPFF7B.js";import{a as w}from"./c-LGO73AHG.js";import{a as E}from"./c-GSRAOZJD.js";import{a as p,b as v}from"./c-MGI2ASWG.js";import{a as u}from"./c-2WLMTMHD.js";import{a as f}from"./c-UYIBINFJ.js";import{a as g,b as H}from"./c-7YCKE3SP.js";var W=class{constructor(){this.container=document.createElement("div"),this.container.className="toast-container",document.body.appendChild(this.container),u.on("toast:show",e=>this.show(e))}show({message:e,type:c="info",duration:o=4e3,onClick:s=null}){let a=document.createElement("div");a.className=`toast ${c==="error"?"toast-error":""}`,s&&(a.style.cursor="pointer"),a.innerHTML=`<span>${e}</span>`,s&&a.addEventListener("click",()=>{try{s()}catch{}a.remove()}),this.container.appendChild(a),setTimeout(()=>{a.parentNode&&(a.style.opacity="0",a.style.transform="translateY(10px)",a.style.transition="all 0.3s ease",setTimeout(()=>a.remove(),300))},o)}};function K(t){let e=null,c=()=>{let o=p.getState().systemHealth||{status:"ok",device:"CUDA"},s=o.status==="ok";if(e&&(e.status==="processing"||e.status==="queued")){let a=e.progress||10,l=e.message||"\u0110ang x\u1EED l\xFD...",d=e.module==="whisper"?"\u{1F399}\uFE0F":"\u{1F50A}";t.innerHTML=`
        <div class="status-pill status-pill-running" id="liveJobPill" style="cursor:pointer;" title="B\u1EA5m \u0111\u1EC3 m\u1EDF giao di\u1EC7n t\xE1c v\u1EE5 \u0111ang ch\u1EA1y">
          <span class="status-dot status-dot-active"></span>
          <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
            <div style="font-size:0.75rem; font-weight:800; color:var(--primary); display:flex; align-items:center; gap:0.35rem;">
              <span>${d} ${e.title}</span>
              <span class="pct-badge">${a}%</span>
            </div>
            <div style="font-size:0.68rem; color:var(--text-main); font-weight:500; text-overflow:ellipsis; overflow:hidden; max-width:260px; white-space:nowrap;">
              ${l}
            </div>
          </div>
        </div>
      `;let I=t.querySelector("#liveJobPill");I&&(I.onclick=()=>{window.router&&window.router.navigate(e.route)})}else{let a=s?`System Ready \xB7 ${o.device.toUpperCase()} GPU`:"Connecting to AI Engine...";t.innerHTML=`
        <div class="status-pill">
          <span class="status-dot" style="${s?"":"background-color: var(--amber); box-shadow: 0 0 8px var(--amber);"}"></span>
          <span style="font-size:0.78rem; font-weight:600;">${a}</span>
        </div>
      `}};u.on("health:updated",c),B.subscribe(o=>{o.status==="processing"||o.status==="queued"?e=o:e&&e.id===o.id&&(e=null),c()}),c()}var D=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function F(t){var L,h,y,m,i,x,$;let c=/Mac|iPhone|iPad/i.test(navigator.platform||navigator.userAgent)?"\u2318":"Ctrl+";t.innerHTML=`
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
          ${g(p.getState().theme==="dark"?"sun":"moon",16,1.85)}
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
  `,K(t.querySelector("#statusBadgeMount"));let o=()=>{t.querySelectorAll(".mac-menu-item.open").forEach(n=>{var b;n.classList.remove("open"),(b=n.querySelector("button"))==null||b.setAttribute("aria-expanded","false")})};t.querySelectorAll(".mac-menu-item").forEach(n=>{let b=n.querySelector(":scope > button");b==null||b.addEventListener("click",M=>{M.stopPropagation();let q=n.classList.contains("open");o(),q||(n.classList.add("open"),b.setAttribute("aria-expanded","true"))})}),document.addEventListener("click",o);let s=async n=>{var b;if(o(),n==="spotlight")u.emit("spotlight:open");else if(n==="toggle-theme")p.toggleTheme();else if(n==="theme-light")p.setTheme("light");else if(n==="theme-dark")p.setTheme("dark");else if(n==="toggle-sidebar")p.toggleSidebar();else if(n==="toggle-inspector")p.toggleInspector();else if(n==="toggle-dock")p.toggleDock();else if(n==="open-files")v.navigate("/files");else if(n==="open-apps")v.navigate("/apps");else if(n==="new-chat")await w.createConversation({project_id:p.getState().activeProjectId}),v.navigate("/chat");else if(n==="new-project")v.navigate("/projects"),setTimeout(()=>u.emit("projects:open-new"),60);else if(n==="copy-url")(b=navigator.clipboard)==null||b.writeText(window.location.href).then(()=>{u.emit("toast:show",{message:"\u0110\xE3 sao ch\xE9p li\xEAn k\u1EBFt hi\u1EC7n t\u1EA1i",type:"success"})}).catch(()=>{});else if(n==="shortcuts")u.emit("shortcuts:open");else if(n==="about"){let M=p.getState().systemHealth;u.emit("toast:show",{message:`ZEROXAI \xB7 Open AI Tool Hub (100% Free) \xB7 Engine: ${M.status==="ok"?"S\u1EB5n s\xE0ng":"\u0110ang k\u1EBFt n\u1ED1i"} (${(M.device||"CPU").toUpperCase()})`,type:"info",duration:5e3})}};t.querySelectorAll("[data-act]").forEach(n=>{n.addEventListener("click",()=>s(n.dataset.act))}),t.querySelectorAll("[data-nav-go]").forEach(n=>{n.addEventListener("click",()=>{o(),v.navigate(n.dataset.navGo)})}),(L=t.querySelector("#macMobMenuBtn"))==null||L.addEventListener("click",()=>{p.setMobileSidebar(!p.getState().sidebarMobileOpen)}),(h=t.querySelector("#macSpotlightBtn"))==null||h.addEventListener("click",()=>u.emit("spotlight:open")),(y=t.querySelector("#macNotifBtn"))==null||y.addEventListener("click",n=>{n.stopPropagation(),u.emit("notif:toggle")}),(m=t.querySelector("#macThemeBtn"))==null||m.addEventListener("click",()=>p.toggleTheme()),(i=t.querySelector("#macInspectorBtn"))==null||i.addEventListener("click",()=>p.toggleInspector()),(x=t.querySelector("#macAiHubBtn"))==null||x.addEventListener("click",()=>v.navigate("/ai-hub")),($=t.querySelector("#macActiveProjPill"))==null||$.addEventListener("click",()=>v.navigate("/projects"));let a=n=>{let b=f.getModuleByRoute(n),M=t.querySelector("#macBreadcrumb");M&&(!b||b.id==="catalog"?M.innerHTML='<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>HOME</b>':["chat","projects","files","apps"].includes(b.id)?M.innerHTML=`<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>${D(b.name.toUpperCase())}</b>`:["ai_hub","admin"].includes(b.id)?M.innerHTML=`<span>SYSTEM</span><span class="mac-breadcrumb-sep">/</span><b>${D(b.name)}</b>`:M.innerHTML=`<span>${D((b.category||"APPLICATIONS").toUpperCase())}</span><span class="mac-breadcrumb-sep">/</span><b>${D(b.name)}</b>`)},l=()=>{let n=t.querySelector("#macActiveProjPill");if(!n)return;let b=p.getState().activeProjectId,M=w.projects.find(q=>q.id===b);M?(n.style.display="inline-flex",n.innerHTML=`${g("projects",12,2)} <span>${D(M.name)}</span>`):n.style.display="none"},d=n=>{let b=t.querySelector("#macThemeBtn");b&&(b.innerHTML=g(n==="dark"?"sun":"moon",16,1.85))},I=n=>{var b;(b=t.querySelector("#macInspectorBtn"))==null||b.classList.toggle("active",!!n)},A=()=>{let n=(p.getState().notifications||[]).some(M=>!M.read),b=t.querySelector("#macNotifDot");b&&(b.style.display=n?"":"none")};u.on("route:changed",a),u.on("theme:changed",d),u.on("inspector:toggle",I),u.on("notifications:changed",A),u.on("project:active",l),u.on("workspace:updated",l),a(v.getCurrentRoute()),I(p.getState().inspectorOpen),A(),l()}document.addEventListener("click",t=>{let e=t.target.closest("a[data-link]");!e||t.ctrlKey||t.metaKey||t.shiftKey||t.button!==0||(t.preventDefault(),v.navigate(e.dataset.link||e.getAttribute("href")))});var N=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),tt=new Set(["catalog","chat","studio","projects","files","apps","system","ai_hub","admin","login"]);function et(t){let e=f.categories||[],c=f.getAllModules().filter(s=>!s.hidden&&!tt.has(s.id)&&t(s)),o=new Map(e.map(s=>[s.id,{id:s.id,name:s.name,items:[]}]));for(let s of c)(o.get(s.categoryId)||o.get("other")||o.set("other",{id:"other",name:"Kh\xE1c",items:[]}).get("other")).items.push(s);return[...o.values()].filter(s=>s.items.length)}function U(t){let e="",c=()=>{let l=new Set(p.getWorkingModuleIds?p.getWorkingModuleIds():p.getState().activeWorkingModules||[]);for(let d of B.jobs.values())(d.status==="processing"||d.status==="queued")&&d.module&&l.add(d.module);return l},o=()=>{var q,r,j;let l=p.getState(),d=String(v.getCurrentRoute()||"/").toLowerCase(),I=c(),A=[{id:"catalog",name:"Home",route:"/",icon:"home"},{id:"chat",name:"AI Assistant",route:"/chat",icon:"chat",badge:w.conversations.length||""},{id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"grid"},{id:"projects",name:"Projects",route:"/projects",icon:"projects",badge:w.projects.length||""},{id:"files",name:"Files & Assets",route:"/files",icon:"files",badge:w.files.length||""}],L=[{id:"ai_hub",name:"AI & Bot (MCP/API)",route:"/ai-hub",icon:"ai_hub"},{id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"activity"},{id:"admin",name:"Th\u1ED1ng k\xEA & Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"admin"},{id:"login",name:(q=window.authStore)!=null&&q.signedIn?"T\xE0i kho\u1EA3n":"\u0110\u0103ng nh\u1EADp admin",route:"/login",icon:"admin"}],h=e.trim().toLowerCase(),y=k=>!h||k.name.toLowerCase().includes(h)||(k.category||"").toLowerCase().includes(h),m='<span class="mac-working-dots" title="AI \u0111ang l\xE0m vi\u1EC7c" aria-label="\u0110ang l\xE0m vi\u1EC7c"><i></i><i></i><i></i></span>',i=(k,P,O=!1)=>`
        <li>
          <button type="button" class="mac-nav-btn ${k.route.toLowerCase()===d?"active":""}" data-route="${N(k.route)}" title="${N(k.name)}">
            <span class="mac-nav-ic">${P}</span>
            <span class="mac-nav-label">${N(k.name)}</span>
            ${O?m:k.badge?`<span class="mac-nav-badge">${k.badge}</span>`:""}
          </button>
        </li>`,x=A.filter(y),$=et(y),n=$.reduce((k,P)=>k+P.items.length,0),b=L.filter(y);t.innerHTML=`
      <aside class="mac-sidebar ${l.sidebarCollapsed?"collapsed":""} ${l.sidebarMobileOpen?"mobile-open":""}" id="appSidebar" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng ch\xEDnh">
        <div class="mac-sidebar-top">
          <div class="mac-sidebar-search-wrap">
            ${g("search",13,2)}
            <input type="search" class="mac-sidebar-search" id="sidebarFilterInput" placeholder="L\u1ECDc nhanh\u2026" value="${N(e)}" aria-label="L\u1ECDc \u0111i\u1EC1u h\u01B0\u1EDBng" />
          </div>
          <button type="button" class="mac-icon-btn" id="sidebarCollapseBtn" title="${l.sidebarCollapsed?"M\u1EDF r\u1ED9ng thanh b\xEAn":"Thu g\u1ECDn thanh b\xEAn"}">
            ${g("sidebar",16,1.85)}
          </button>
        </div>

        <nav class="mac-sidebar-nav">
          ${x.length?`
            <section class="mac-nav-group box-ws">
              <div class="mac-nav-group-label"><span>Workspace</span></div>
              <ul class="mac-nav-list">
                ${x.map(k=>i(k,g(k.icon,16,1.85),k.id==="chat"&&I.has("chat"))).join("")}
              </ul>
            </section>`:""}

          ${$.length?`
            <section class="mac-nav-group box-apps">
              <div class="mac-nav-group-label">
                <span>Applications</span>
                <span class="mac-nav-count">${n}</span>
              </div>
              ${$.map(k=>`
              <div class="mac-tree">
                <div class="mac-tree-cat">${g("projects",14,1.9)}<span>${N(k.name)}</span></div>
                <ul class="mac-nav-list mac-tree-list">
                  ${k.items.map(P=>i(P,H(P,16,1.85),I.has(P.id))).join("")}
                </ul>
              </div>`).join("")}
            </section>`:""}

          ${b.length?`
            <section class="mac-nav-group box-sys">
              <div class="mac-nav-group-label"><span>System</span></div>
              <ul class="mac-nav-list">
                ${b.map(k=>i(k,g(k.icon,16,1.85))).join("")}
              </ul>
            </section>`:""}
        </nav>

        <div class="mac-sidebar-footer">
          <span class="mac-sidebar-footer-text">ZEROXAI \xB7 buitienthanhdev</span>
          <span class="mac-nav-badge">${(((r=l.systemHealth)==null?void 0:r.device)||"CPU").toUpperCase()}</span>
        </div>
      </aside>
    `,t.querySelectorAll(".mac-nav-btn[data-route]").forEach(k=>{k.addEventListener("click",()=>v.navigate(k.dataset.route))}),(j=t.querySelector("#sidebarCollapseBtn"))==null||j.addEventListener("click",()=>{window.innerWidth<=768?p.setMobileSidebar(!1):p.toggleSidebar()});let M=t.querySelector("#sidebarFilterInput");M&&M.addEventListener("input",k=>{e=k.target.value;let P=M.selectionStart;o();let O=t.querySelector("#sidebarFilterInput");O&&(O.focus(),O.setSelectionRange(P,P))})},s=document.getElementById("sidebarBackdrop");s==null||s.addEventListener("click",()=>p.setMobileSidebar(!1));let a=l=>{var d;s==null||s.classList.toggle("open",!!l),(d=t.querySelector("#appSidebar"))==null||d.classList.toggle("mobile-open",!!l)};u.on("route:changed",o),u.on("sidebar:toggle",o),u.on("sidebar:mobile",a),u.on("auth:changed",o),u.on("workspace:updated",o),u.on("health:updated",o),u.on("working:changed",o),B.subscribe(o),o()}function V(t){t.innerHTML=`
    <main class="workspace-container" id="mainWorkspaceViewport">
      <div class="workspace-content" id="workspaceContent">
        <!-- Dynamic Module Page Mounted Here -->
      </div>
    </main>
  `}var S=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function nt(t){return t?t<1024?`${t} B`:t<1048576?`${(t/1024).toFixed(1)} KB`:`${(t/1048576).toFixed(1)} MB`:"0 B"}function G(t){let e=[],c=0,o=async()=>{let a=Date.now();if(!(a-c<3e3)){c=a;try{let l=await fetch("/api/ai/context");l.ok&&(e=((await l.json()).context_entries||[]).slice(0,5),s())}catch{}}},s=()=>{var y,m;let a=p.getState();if(!a.inspectorOpen){let i=t.querySelector("#macInspector");i?i.classList.add("closed"):t.innerHTML='<aside class="mac-inspector closed" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh"></aside>';return}let l=f.getModuleByRoute(v.getCurrentRoute()),d=a.systemHealth||{},I=Array.from(B.jobs.values()).slice(-5).reverse(),A=w.projects.find(i=>i.id===a.activeProjectId),L=a.inspectorContext,h="";if(L&&L.type==="file"&&L.file){let i=L.file;h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Thu\u1ED9c t\xEDnh t\u1EC7p</div>
          <div class="mac-insp-card">
            ${i.kind==="image"?`<img src="${S(i.url)}" alt="${S(i.name)}" style="width:100%;border-radius:8px;margin-bottom:10px;max-height:180px;object-fit:contain;background:var(--bg-app);" />`:""}
            <div style="font-weight:600;word-break:break-word;margin-bottom:8px;">${S(i.name)}</div>
            <div class="mac-insp-kv"><span>Lo\u1EA1i</span><b>${S(i.kind)}</b></div>
            <div class="mac-insp-kv"><span>K\xEDch th\u01B0\u1EDBc</span><b>${nt(i.size)}</b></div>
            <div class="mac-insp-kv"><span>Ngu\u1ED3n</span><b>${S(i.source||"Upload")}</b></div>
            <div class="mac-insp-kv"><span>Ch\u1EE7 s\u1EDF h\u1EEFu</span><b>${S(i.owner||"\u2014")}</b></div>
          </div>
          <div style="display:flex;gap:8px;">
            <a class="btn btn-primary btn-sm" style="flex:1;justify-content:center;" href="${S(i.url)}?download=1" download="${S(i.name)}">${g("download",14,2)} T\u1EA3i xu\u1ED1ng</a>
            <a class="btn btn-secondary btn-sm" href="${S(i.url)}" target="_blank" rel="noopener">${g("eye",14,2)} M\u1EDF</a>
          </div>
        </div>
      `}else if(l&&!["catalog","chat","projects","files","apps","login","admin"].includes(l.id)){let i=p.isFavorite(l.id);h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Th\xF4ng tin \u1EE9ng d\u1EE5ng</div>
          <div class="mac-insp-card">
            <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${S(l.name)}</div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px;">${S(l.description||"")}</div>
            <div class="mac-insp-kv"><span>Danh m\u1EE5c</span><b>${S(l.category||"AI Tool")}</b></div>
            <div class="mac-insp-kv"><span>\u0110\u01B0\u1EDDng d\u1EABn</span><code>${S(l.route)}</code></div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="inspFavBtn" style="width:100%;justify-content:center;">
            ${g("star",14,2)} ${i?"B\u1ECF ghim kh\u1ECFi Favorites":"Ghim v\xE0o Favorites"}
          </button>
        </div>
      `}h+=`
      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n</div>
        <div class="mac-insp-card">
          ${A?`
            <div style="font-weight:600;margin-bottom:4px;">${S(A.name)}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">${S(A.description||"Ch\u01B0a c\xF3 m\xF4 t\u1EA3")}</div>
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
          <div class="mac-insp-kv"><span>Thi\u1EBFt b\u1ECB</span><b>${S((d.device||"CPU").toUpperCase())}</b></div>
          <div class="mac-insp-kv"><span>Ollama Models</span><b>${w.ollamaModels.length}</b></div>
        </div>
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh AI li\xEAn k\u1EBFt (Context Bus)</div>
        ${e.length?e.map((i,x)=>`
          <div class="mac-insp-card" style="margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12px;">
              <span>${S(i.tool)}</span>
              <span class="mac-nav-badge">${S(i.module||"ai")}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${S(i.summary||"")}</div>
            <button type="button" class="btn btn-secondary btn-sm" data-handoff-idx="${x}" style="margin-top:6px;width:100%;justify-content:center;font-size:11.5px;">
              Ti\u1EBFp t\u1EE5c v\u1EDBi ZEROXAI \u2192
            </button>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);font-size:12px;">K\u1EBFt qu\u1EA3 t\u1EEB Whisper, Legal, Image, GenReport\u2026 s\u1EBD t\u1EF1 \u0111\u1ED9ng li\xEAn k\u1EBFt t\u1EA1i \u0111\xE2y.</div>'}
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">T\xE1c v\u1EE5 g\u1EA7n \u0111\xE2y</div>
        ${I.length?I.map(i=>`
          <div class="mac-insp-card" style="cursor:pointer;" data-insp-nav="${S(i.route||"/")}">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12.5px;">
              <span>${S(i.title||i.module)}</span>
              <span style="color:${i.status==="completed"?"var(--status-success)":i.status==="failed"?"var(--status-error)":"var(--accent-primary)"};">${S(i.status)}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${S(i.message||"")}</div>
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
    `,(y=t.querySelector("#inspCloseBtn"))==null||y.addEventListener("click",()=>p.toggleInspector(!1)),(m=t.querySelector("#inspFavBtn"))==null||m.addEventListener("click",()=>{l&&p.toggleFavorite(l.id)}),t.querySelectorAll("[data-insp-nav]").forEach(i=>{i.addEventListener("click",()=>v.navigate(i.dataset.inspNav))}),t.querySelectorAll("[data-handoff-idx]").forEach(i=>{i.addEventListener("click",()=>{let x=e[Number(i.dataset.handoffIdx)];if(!x)return;let $=(x.artifacts||[]).filter(n=>n&&n.url);w.pendingPrompt={content:`D\u1EF1a v\xE0o k\u1EBFt qu\u1EA3 v\u1EEBa th\u1EF1c hi\u1EC7n t\u1EEB c\xF4ng c\u1EE5 \`${x.tool}\` (${x.summary||""}), h\xE3y ph\xE2n t\xEDch ti\u1EBFp v\xE0 \u0111\u1EC1 xu\u1EA5t b\u01B0\u1EDBc ti\u1EBFp theo.`,attachments:$,project_id:p.getState().activeProjectId||null},v.navigate("/chat")})})};u.on("inspector:toggle",a=>{s(),a&&o()}),u.on("inspector:context",s),u.on("route:changed",()=>{p.state.inspectorContext=null,s()}),u.on("health:updated",s),u.on("favorites:changed",s),u.on("project:active",s),u.on("workspace:updated",s),B.subscribe(s),s()}var _=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function X(t){let e=()=>{var L;let c=p.getState(),o=String(v.getCurrentRoute()||"/").toLowerCase();(L=document.getElementById("sonxitShell"))==null||L.classList.toggle("sonxit-dock-hidden",!c.dockVisible);let s=new Set(Array.from(B.jobs.values()).filter(h=>h.status==="processing"||h.status==="queued").map(h=>h.module)),a=[{id:"catalog",name:"Home",route:"/",icon:g("home",20,1.85)},{id:"chat",name:"AI Assistant",route:"/chat",icon:g("chat",20,1.85)},{id:"projects",name:"Projects",route:"/projects",icon:g("projects",20,1.85)},{id:"files",name:"Files",route:"/files",icon:g("files",20,1.85)}],l=c.favorites.slice(0,4).map(h=>f.getModuleById(h)).filter(h=>h&&!h.hidden).map(h=>({id:h.id,name:h.name,route:h.route,icon:H(h,20,1.85)})),d=[{id:"apps",name:"Applications",route:"/apps",icon:g("apps",20,1.85)},{id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:g("ai_hub",20,1.85)}],I=h=>{let y=h.route.toLowerCase()===o,m=s.has(h.id);return`
        <button type="button" class="mac-dock-item ${y?"active":""} ${m?"running":""}" data-dock-route="${_(h.route)}" aria-label="${_(h.name)}">
          ${h.icon}
          <span class="mac-dock-tip">${_(h.name)}</span>
        </button>`},A=[{name:"Home",route:"/",icon:"home"},{name:"AI Chat",route:"/chat",icon:"chat"},{name:"Projects",route:"/projects",icon:"projects"},{name:"Files",route:"/files",icon:"files"},{name:"Apps",route:"/apps",icon:"apps"}];t.innerHTML=`
      <nav class="mac-dock" aria-label="Application Dock">
        ${a.map(I).join("")}
        ${l.length?'<span class="mac-dock-sep" aria-hidden="true"></span>'+l.map(I).join(""):""}
        <span class="mac-dock-sep" aria-hidden="true"></span>
        ${d.map(I).join("")}
      </nav>

      <nav class="mac-mobile-tabs" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng di \u0111\u1ED9ng">
        ${A.map(h=>`
          <button type="button" class="mac-mob-tab ${h.route.toLowerCase()===o?"active":""}" data-dock-route="${h.route}">
            ${g(h.icon,19,1.9)}
            <span>${h.name}</span>
          </button>`).join("")}
      </nav>
    `,t.querySelectorAll("[data-dock-route]").forEach(h=>{h.addEventListener("click",()=>v.navigate(h.dataset.dockRoute))})};u.on("route:changed",e),u.on("dock:toggle",e),u.on("favorites:changed",e),B.subscribe(e),e()}var z=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function Z(t){let e=!1,c="",o=0,s=[];t.innerHTML=`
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
  `;let a=t.querySelector("#macCmdOverlay"),l=t.querySelector("#macCmdInput"),d=t.querySelector("#macCmdResults"),I=()=>{let m=c.trim().toLowerCase(),i=[];f.getAllModules().filter(n=>!n.hidden).forEach(n=>{let b=`${n.name} ${n.category||""} ${n.description||""} ${n.route}`.toLowerCase();(!m||b.includes(m))&&i.push({group:"Applications",label:n.name,meta:n.category||"Workspace",icon:H(n,16,1.85),run:()=>v.navigate(n.route)})}),w.projects.forEach(n=>{(!m||`${n.name} ${n.description||""}`.toLowerCase().includes(m))&&i.push({group:"Projects",label:n.name,meta:"Project",icon:g("projects",16,1.85),run:()=>{p.setActiveProject(n.id),v.navigate("/projects")}})}),w.conversations.forEach(n=>{(!m||(n.title||"").toLowerCase().includes(m))&&i.push({group:"Conversations",label:n.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n",meta:`${(n.messages||[]).length} tin nh\u1EAFn`,icon:g("chat",16,1.85),run:()=>{sessionStorage.setItem("sonxit_open_conv",n.id),v.navigate("/chat")}})}),w.files.forEach(n=>{(!m||(n.name||"").toLowerCase().includes(m))&&i.push({group:"Files",label:n.name,meta:n.kind||"file",icon:g("file",16,1.85),run:()=>{p.setInspectorContext({type:"file",file:n}),p.toggleInspector(!0),v.navigate("/files")}})}),[{label:"B\u1EAFt \u0111\u1EA7u cu\u1ED9c tr\xF2 chuy\u1EC7n AI m\u1EDBi",meta:"Command",icon:g("plus",16,2),run:async()=>{await w.createConversation({}),v.navigate("/chat")}},{label:"M\u1EDF C\u1ED5ng AI & Bot (MCP \xB7 OpenAPI \xB7 /v1 SDK)",meta:"AI Protocol",icon:g("ai_hub",16,1.85),run:()=>v.navigate("/ai-hub")},{label:"Sao ch\xE9p \u0111\u1ECBa ch\u1EC9 MCP Server (/mcp)",meta:"Copy URL",icon:g("copy",16,1.85),run:()=>{var n;return(n=navigator.clipboard)==null?void 0:n.writeText(`${location.origin}/mcp`).then(()=>u.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/mcp`,type:"success"}))}},{label:"Sao ch\xE9p OpenAI SDK Base URL (/v1)",meta:"Copy URL",icon:g("copy",16,1.85),run:()=>{var n;return(n=navigator.clipboard)==null?void 0:n.writeText(`${location.origin}/v1`).then(()=>u.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/v1`,type:"success"}))}},{label:"M\u1EDF Agent Studio (Multi-Agent DAG)",meta:"Workspace",icon:g("workflow",16,1.85),run:()=>v.navigate("/agent-studio")},{label:"T\u1EA1o d\u1EF1 \xE1n m\u1EDBi",meta:"Command",icon:g("projects",16,1.85),run:()=>{v.navigate("/projects"),setTimeout(()=>u.emit("projects:open-new"),60)}},{label:"Chuy\u1EC3n giao di\u1EC7n S\xE1ng / T\u1ED1i",meta:"View",icon:g("sun",16,1.85),run:()=>p.toggleTheme()},{label:"\u1EA8n / Hi\u1EC7n Thanh b\xEAn (Sidebar)",meta:"View",icon:g("sidebar",16,1.85),run:()=>p.toggleSidebar()},{label:"\u1EA8n / Hi\u1EC7n Inspector",meta:"View",icon:g("inspector",16,1.85),run:()=>p.toggleInspector()}].forEach(n=>{(!m||n.label.toLowerCase().includes(m))&&i.push({group:"Commands",...n})}),m&&i.push({group:"ZEROXAI",label:`H\u1ECFi ZEROXAI: "${c.trim()}"`,meta:"Run AI",icon:g("spark",16,1.9),run:()=>{w.pendingPrompt={content:c.trim(),attachments:[]},v.navigate("/chat")}}),s=i.slice(0,18),o>=s.length&&(o=0)},A=()=>{if(I(),!s.length){d.innerHTML='<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">Kh\xF4ng t\xECm th\u1EA5y k\u1EBFt qu\u1EA3 ph\xF9 h\u1EE3p.</div>';return}let m="",i="";s.forEach((x,$)=>{x.group!==i&&(m+=`<div class="mac-cmd-group">${z(x.group)}</div>`,i=x.group),m+=`
        <button type="button" class="mac-cmd-row ${$===o?"selected":""}" data-idx="${$}">
          <span style="display:inline-flex;color:var(--text-secondary);">${x.icon}</span>
          <span>${z(x.label)}</span>
          <small>${z(x.meta)}</small>
        </button>`}),d.innerHTML=m,d.querySelectorAll(".mac-cmd-row").forEach(x=>{x.addEventListener("click",()=>y(Number(x.dataset.idx)))})},L=()=>{e=!0,c="",o=0,l.value="",a.classList.add("open"),A(),requestAnimationFrame(()=>l.focus())},h=()=>{e=!1,a.classList.remove("open")},y=m=>{let i=s[m];i&&(h(),Promise.resolve(i.run()).catch(()=>{}))};l.addEventListener("input",()=>{c=l.value,o=0,A()}),l.addEventListener("keydown",m=>{m.key==="ArrowDown"?(m.preventDefault(),o=(o+1)%Math.max(s.length,1),A()):m.key==="ArrowUp"?(m.preventDefault(),o=(o-1+Math.max(s.length,1))%Math.max(s.length,1),A()):m.key==="Enter"?(m.preventDefault(),y(o)):m.key==="Escape"&&(m.preventDefault(),h())}),a.addEventListener("click",m=>{m.target===a&&h()}),u.on("spotlight:open",()=>e?h():L())}var R=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function at(t){let e=Math.max(1,Math.floor((Date.now()-(t||Date.now()))/1e3));return e<60?`${e}s tr\u01B0\u1EDBc`:e<3600?`${Math.floor(e/60)}p tr\u01B0\u1EDBc`:e<86400?`${Math.floor(e/3600)}g tr\u01B0\u1EDBc`:new Date(t).toLocaleDateString("vi-VN")}function Q(t){let e=!1,c=()=>{var a,l;let o=p.getState().notifications||[],s=Array.from(B.jobs.values()).filter(d=>d.status==="processing"||d.status==="queued");t.innerHTML=`
      <div class="mac-notif-panel ${e?"open":""}" id="macNotifPanel" role="dialog" aria-label="Trung t\xE2m th\xF4ng b\xE1o">
        <div class="mac-notif-head">
          <span>Th\xF4ng b\xE1o & Ho\u1EA1t \u0111\u1ED9ng</span>
          <div style="display:flex;gap:6px;">
            ${o.some(d=>!d.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifMarkAll" style="padding:3px 8px;font-size:11.5px;">\u0110\xE3 \u0111\u1ECDc h\u1EBFt</button>':""}
            ${o.some(d=>d.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifClearRead" style="padding:3px 8px;font-size:11.5px;">X\xF3a \u0111\xE3 \u0111\u1ECDc</button>':""}
          </div>
        </div>
        <div class="mac-notif-list">
          ${s.map(d=>`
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
                <small style="color:var(--text-muted);font-weight:400;">${at(d.created_at)}</small>
              </div>
              ${d.body?`<div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${R(d.body)}</div>`:""}
            </div>`).join(""):s.length?"":`
              <div style="padding:28px 16px;text-align:center;color:var(--text-muted);font-size:12.5px;">
                <div style="margin-bottom:6px;opacity:0.6;">${g("bell",22,1.6)}</div>
                Ch\u01B0a c\xF3 th\xF4ng b\xE1o n\xE0o.
              </div>`}
        </div>
      </div>
    `,(a=t.querySelector("#notifMarkAll"))==null||a.addEventListener("click",d=>{d.stopPropagation(),p.markAllNotificationsRead()}),(l=t.querySelector("#notifClearRead"))==null||l.addEventListener("click",d=>{d.stopPropagation(),p.clearReadNotifications()}),t.querySelectorAll(".mac-notif-item").forEach(d=>{d.addEventListener("click",()=>{d.dataset.notifId&&p.markNotificationRead(d.dataset.notifId),d.dataset.notifRoute&&v.navigate(d.dataset.notifRoute),e=!1,c()})})};u.on("notif:toggle",()=>{e=!e,c()}),u.on("notifications:changed",c),B.subscribe(c),document.addEventListener("click",o=>{e&&!t.contains(o.target)&&!o.target.closest("#macNotifBtn")&&(e=!1,c())}),c()}var T=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function ot(){let t=new Date().getHours();return t<12?"Ch\xE0o bu\u1ED5i s\xE1ng":t<18?"Ch\xE0o bu\u1ED5i chi\u1EC1u":"Ch\xE0o bu\u1ED5i t\u1ED1i"}var J={id:"catalog",name:"Home",route:"/",icon:"\u{1F3E0}",category:"Workspace",description:"SONXIT AI Command Center \u2014 trung t\xE2m \u0111i\u1EC1u ph\u1ED1i AI, d\u1EF1 \xE1n v\xE0 c\xF4ng c\u1EE5",status:"active",_unsub:null,_attachments:[],render(t){this.unmount(t),this._attachments=[];let e=()=>{var q;let a=E.user,l=p.getState(),d=a&&!a.open_access?`, ${T(a.name||a.email.split("@")[0])}`:"",I=w.capabilities.length?w.capabilities.slice(0,4):[{id:"image",title:"Ch\u1EC9nh s\u1EEDa & n\xE2ng c\u1EA5p \u1EA3nh",subtitle:"Image Workspace",route:"/Image",icon:"image"},{id:"genreport",title:"T\u1EA1o b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9",subtitle:"GenReport (.docx)",route:"/genreport",icon:"genreport"},{id:"whisper",title:"B\xF3c b\u0103ng \xE2m thanh",subtitle:"Whisper Speech AI",route:"/Whisper",icon:"whisper"},{id:"legal",title:"Tra c\u1EE9u ph\xE1p lu\u1EADt",subtitle:"Legal RAG AI",route:"/legal",icon:"legal"}],A=w.conversations.slice(0,4),L=w.projects.slice(0,4),h=l.favorites.map(r=>f.getModuleById(r)).filter(r=>r&&!r.hidden).slice(0,6);t.innerHTML=`
        <div class="sx-home">
          <header class="sx-home-hero">
            <span class="sx-home-eyebrow">OPEN AI &amp; BOT TOOL HUB \xB7 FREE 100% \xB7 NO LOGIN</span>
            <h1 class="sx-home-title">${ot()}${d}.</h1>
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
                  ${w.projects.map(r=>`<option value="${T(r.id)}" ${r.id===l.activeProjectId?"selected":""}>${T(r.name)}</option>`).join("")}
                </select>
              </div>
              <button type="submit" class="sx-send-btn" id="homeSendBtn" title="G\u1EEDi cho SONXIT AI (Enter)" aria-label="G\u1EEDi">
                ${g("arrowUp",16,2.2)}
              </button>
            </div>
          </form>

          <section aria-label="T\xE1c v\u1EE5 g\u1EE3i \xFD">
            <div class="sx-cap-grid">
              ${I.map(r=>`
                <button type="button" class="sx-cap-card" data-cap-route="${T(r.route)}" data-cap-prompt="${T(r.prompt||"")}">
                  <span class="sx-cap-ic">${g(r.icon||r.id,18,1.85)}</span>
                  <div>
                    <b>${T(r.title)}</b>
                    <small>${T(r.subtitle||"")}</small>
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
              ${A.length?A.map(r=>`
                <button type="button" class="sx-list-row" data-open-conv="${T(r.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--text-muted);display:inline-flex;">${g("chat",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${T(r.title)}</span>
                  </span>
                  <small>${(r.messages||[]).length} tin</small>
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
              ${L.length?L.map(r=>`
                <button type="button" class="sx-list-row" data-open-proj="${T(r.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--accent-primary);display:inline-flex;">${g("projects",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${T(r.name)}</span>
                  </span>
                  <small>${T(r.status||"active")}</small>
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
              ${h.map(r=>`
                <button type="button" class="sx-cap-card" data-go="${T(r.route)}">
                  <span class="sx-cap-ic">${H(r,18,1.85)}</span>
                  <div style="min-width:0;">
                    <b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${T(r.name)}</b>
                    <small>${T(r.category)}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>
        </div>
      `;let y=t.querySelector("#homeComposer"),m=t.querySelector("#homePromptInput"),i=t.querySelector("#homeFileInput"),x=t.querySelector("#homeAttachList"),$=t.querySelector("#homeProjectSelect"),n=()=>{x.innerHTML=this._attachments.map((r,j)=>`
          <span class="sx-attach-chip">
            ${g("file",12,2)} <span>${T(r.name)}</span>
            <button type="button" data-rm-att="${j}" aria-label="X\xF3a t\u1EC7p">${g("x",12,2)}</button>
          </span>`).join(""),x.querySelectorAll("[data-rm-att]").forEach(r=>{r.onclick=()=>{this._attachments.splice(Number(r.dataset.rmAtt),1),n()}})},b=r=>{Array.from(r||[]).forEach(j=>{this._attachments.length<6&&this._attachments.push(j)}),n()};(q=t.querySelector("#homeAttachBtn"))==null||q.addEventListener("click",()=>i==null?void 0:i.click()),i==null||i.addEventListener("change",()=>{b(i.files),i.value=""}),$==null||$.addEventListener("change",()=>p.setActiveProject($.value||null)),y==null||y.addEventListener("dragover",r=>{r.preventDefault(),y.classList.add("drag-over")}),y==null||y.addEventListener("dragleave",()=>y.classList.remove("drag-over")),y==null||y.addEventListener("drop",r=>{var j;r.preventDefault(),y.classList.remove("drag-over"),b((j=r.dataTransfer)==null?void 0:j.files)});let M=async()=>{let r=((m==null?void 0:m.value)||"").trim();if(!r&&!this._attachments.length)return;let j=[];for(let k of this._attachments)if(w.isServerBacked())try{let P=await w.uploadFile(k,{project_id:($==null?void 0:$.value)||null,source:"Home Composer"});j.push({id:P.id,name:P.name,url:P.url,kind:P.kind})}catch{j.push({name:k.name,kind:"file"})}else j.push({name:k.name,kind:"file"});w.pendingPrompt={content:r,attachments:j,project_id:($==null?void 0:$.value)||null},v.navigate("/chat")};y==null||y.addEventListener("submit",r=>{r.preventDefault(),M()}),m==null||m.addEventListener("keydown",r=>{r.key==="Enter"&&!r.shiftKey&&(r.preventDefault(),M())}),t.querySelectorAll("[data-cap-route]").forEach(r=>{r.addEventListener("click",()=>v.navigate(r.dataset.capRoute))}),t.querySelectorAll("[data-go]").forEach(r=>{r.addEventListener("click",()=>v.navigate(r.dataset.go))}),t.querySelectorAll("[data-open-conv]").forEach(r=>{r.addEventListener("click",()=>{sessionStorage.setItem("sonxit_open_conv",r.dataset.openConv),v.navigate("/chat")})}),t.querySelectorAll("[data-open-proj]").forEach(r=>{r.addEventListener("click",()=>{p.setActiveProject(r.dataset.openProj),v.navigate("/projects")})})},c=u.on("workspace:updated",e),o=u.on("favorites:changed",e),s=u.on("auth:changed",e);this._unsub=()=>{c==null||c(),o==null||o(),s==null||s()},e()},unmount(t){this._unsub&&this._unsub(),this._unsub=null,t&&(t.innerHTML="")}};function C(t,e){let c=null,o=null,s={...t,async render(a){if(!c){a.innerHTML='<div class="lazy-loading"><span class="spinner"></span></div>';try{c=await(o||(o=e()))}catch(l){throw o=null,l}if(v.currentModule!==s)return}return c.render(a)},unmount(a){var l;(l=c==null?void 0:c.unmount)==null||l.call(c,a)},preload(){return!c&&!o&&(o=e().then(a=>c=a,a=>{throw o=null,a})),o}};return s}var st=C({id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",status:"active",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5"},()=>import("./c-MP7CEVIM.js").then(t=>t.chatModule)),it=C({id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"\u26A1",category:"Workspace",status:"active",description:"M\xF4i tr\u01B0\u1EDDng Multi-Agent Hybrid (Visual Canvas \xB7 Playwright Browser \xB7 Code \xB7 Replay)"},()=>import("./c-NMY757IG.js").then(t=>t.studioModule)),ct=C({id:"projects",name:"Projects",route:"/projects",icon:"\u{1F5C2}\uFE0F",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD kh\xF4ng gian d\u1EF1 \xE1n: h\u1ED9i tho\u1EA1i, t\u1EC7p, \u0111\u1EA7u vi\u1EC7c v\xE0 c\xF4ng c\u1EE5 AI li\xEAn k\u1EBFt"},()=>import("./c-HIQXMQAG.js").then(t=>t.projectsModule)),rt=C({id:"files",name:"Files & Assets",route:"/files",icon:"\u{1F4C1}",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn, t\xE0i li\u1EC7u v\xE0 t\xE0i nguy\xEAn t\u1EA1o b\u1EDFi AI theo phong c\xE1ch Finder"},()=>import("./c-ISTXCJAA.js").then(t=>t.filesModule)),dt=C({id:"apps",name:"Applications",route:"/apps",icon:"\u229E",category:"Workspace",status:"active",description:"Kh\xE1m ph\xE1 v\xE0 m\u1EDF nhanh to\xE0n b\u1ED9 \u1EE9ng d\u1EE5ng AI trong h\u1EC7 sinh th\xE1i ZEROXAI"},()=>import("./c-OXZ24ODZ.js").then(t=>t.appsModule)),lt=C({id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"\u{1F4CA}",category:"System",status:"active",description:"Theo d\xF5i CPU, RAM, GPU, th\u1EE9 t\u1EF1 module AI \u0111ang ch\u1EA1y v\xE0 model \u0111ang chi\u1EBFm t\xE0i nguy\xEAn"},()=>import("./c-KGTV4MDH.js").then(t=>t.systemStatusModule)),pt=C({id:"whisper",name:"Whisper Speech AI",route:"/Whisper",icon:"\u{1F399}\uFE0F",category:"Speech AI",status:"active",description:"B\xF3c b\u0103ng \xE2m thanh, d\u1ECBch thu\u1EADt v\xE0 xu\u1EA5t ph\u1EE5 \u0111\u1EC1 t\u1EF1 \u0111\u1ED9ng b\u1EB1ng m\xF4 h\xECnh OpenAI Whisper GPU."},()=>import("./c-4RP56S2H.js").then(t=>t.whisperModule)),ut=C({id:"voxcpm",name:"VoxCPM Voice AI",route:"/VoxCPM",icon:"\u{1F50A}",category:"Speech AI",status:"active",description:"VoxCPM2 (2B) \u2014 30 ng\xF4n ng\u1EEF, Voice Design & Cloning, 48kHz WAV. Ch\u1EA1y tr\u1EF1c ti\u1EBFp trong trang."},()=>import("./c-R3BEOYL6.js").then(t=>t.voxcpmModule)),mt=C({id:"image",name:"Image Workspace",route:"/Image",icon:"\u{1F5BC}\uFE0F",category:"Vision AI",status:"active",description:"Ch\u1EC9nh s\u1EEDa v\xE0 n\xE2ng c\u1EA5p \u1EA3nh b\u1EB1ng AI theo d\u1EF1 \xE1n: \u1EA3nh ngu\u1ED3n b\xEAn tr\xE1i, k\u1EBFt qu\u1EA3 b\xEAn ph\u1EA3i."},()=>import("./c-CDYLYFZX.js").then(t=>t.imageModule)),gt=C({id:"genreport",name:"B\xE1o C\xE1o Ti\u1EBFn \u0110\u1ED9 (GenReport)",route:"/genreport",icon:"\u{1F4C4}",category:"Automation AI",status:"active",description:"T\u1EF1 \u0111\u1ED9ng sinh b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 k\u1EF9 thu\u1EADt chuy\xEAn s\xE2u b\u1EB1ng AI local (Ollama) v\xE0 xu\u1EA5t file Word (.docx) chu\u1EA9n doanh nghi\u1EC7p."},()=>import("./c-RUYAHXNX.js").then(t=>t.genreportModule)),ht=C({id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal",icon:"\u2696\uFE0F",category:"Legal AI",status:"active",description:"H\u1ECFi \u0111\xE1p ph\xE1p lu\u1EADt b\u1EB1ng AI \u2014 tr\u1EA3 l\u1EDDi c\xF3 c\u0103n c\u1EE9 \u0111i\u1EC1u lu\u1EADt, th\xE2n thi\u1EC7n v\xE0 \u0111\u1EA7y \u0111\u1EE7."},()=>import("./c-NG35OVVD.js").then(t=>t.legalModule)),vt=C({id:"spacet",name:"SpaceT",route:"/SpaceT",icon:"\u{1F310}",category:"Geospatial",status:"active",description:"Qu\u1EA3 \u0111\u1ECBa c\u1EA7u 3D th\u1EDDi gian th\u1EF1c: m\xE1y bay, v\u1EC7 tinh, \u0111\u1ED9ng \u0111\u1EA5t, th\u1EDDi ti\u1EBFt (God's Eye View)."},()=>import("./c-575KZCZN.js").then(t=>t.spacetModule)),bt=C({id:"reviewingcv",name:"Reviewing CV",route:"/reviewingCV",icon:"\u{1F4C4}",category:"Career AI",status:"active",description:"Ch\u1EA5m CV theo tin tuy\u1EC3n d\u1EE5ng: \u0111i\u1EC3m ph\xF9 h\u1EE3p, ATS, \u0111\u1EC1 xu\u1EA5t s\u1EEDa t\u1EEBng d\xF2ng (b\u1ED9 quy t\u1EAFc ai-job-search)."},()=>import("./c-WAZA2KH3.js").then(t=>t.reviewingcvModule)),ft=C({id:"accounting",name:"K\u1EBF to\xE1n AI",route:"/accounting",icon:"\u{1F9FE}",category:"Finance AI",status:"active",description:"K\xE9o th\u1EA3 ch\u1EE9ng t\u1EEB, ra l\u1EC7nh b\u1EB1ng ti\u1EBFng Vi\u1EC7t: AI \u0111\u1ECDc ho\xE1 \u0111\u01A1n, sao k\xEA, Excel, \u0111\u1ED1i so\xE1t, \u0111\u1ECBnh kho\u1EA3n \u0111\u1EC1 xu\u1EA5t v\xE0 xu\u1EA5t b\xE1o c\xE1o c\xF3 ki\u1EC3m ch\u1EE9ng."},()=>import("./c-NINA73NE.js").then(t=>t.accountingModule)),yt=C({id:"video",name:"Video Workspace",route:"/video",icon:"\u{1F3AC}",category:"Video AI",status:"active",description:"T\u0103ng \u0111\u1ED9 ph\xE2n gi\u1EA3i, kh\u1EED nhi\u1EC5u, ph\u1EE5c h\u1ED3i video n\xE9n v\xE0 n\u1ED9i suy fps b\u1EB1ng REAL-Video-Enhancer tr\xEAn GPU ri\xEAng; c\xF3 x\u1EED l\xFD th\u1EED v\xE0 so s\xE1nh tr\u01B0\u1EDBc/sau."},()=>import("./c-POVPXWBX.js").then(t=>t.videoModule)),kt=C({id:"trading",name:"Trading AI",route:"/trading",icon:"\u{1F4C8}",category:"Finance AI",status:"active",description:"Tr\u1EE3 l\xFD giao d\u1ECBch v\u1EDBi 74 skill c\u1EE7a claude-trading-skills: b\u1ED1i c\u1EA3nh th\u1ECB tr\u01B0\u1EDDng, s\xE0ng l\u1ECDc c\u1ED5 phi\u1EBFu, k\u1EBF ho\u1EA1ch l\u1EC7nh, qu\u1EA3n tr\u1ECB r\u1EE7i ro, nh\u1EADt k\xFD giao d\u1ECBch \u2014 ch\u1EA1y AI local."},()=>import("./c-TL7UMXHD.js").then(t=>t.tradingModule)),xt=C({id:"worldview",name:"5 ph\xFAt chuy\u1EC7n th\u1EBF gi\u1EDBi",route:"/5-phut-chuyen-the-gioi",icon:"\u{1F30F}",category:"Thinking AI",status:"active",description:"C\xF3 m\u1ED9t v\u1EA5n \u0111\u1EC1 m\xE0 ch\u01B0a c\xF3 ch\xEDnh ki\u1EBFn? \u0110\u1ECDc 5 ph\xFAt: th\u1EBF gi\u1EDBi 30 ng\xE0y qua \u0111ang n\xF3i g\xEC (Reddit, Hacker News, Polymarket, b\xE1o ch\xED) v\xE0 m\u1ED9t g\xF3c nh\xECn nh\xE2n sinh quan m\u1EDBi, ti\u1EBFn b\u1ED9."},()=>import("./c-CEVEQ6BA.js").then(t=>t.worldviewModule)),wt=C({id:"webdesigner",name:"Web Designer",route:"/web-designer",icon:"\u{1F3A8}",category:"Design AI",status:"active",description:"\u0110\u01B0a link m\u1ED9t trang web, AI quan s\xE1t v\xE0 d\u1EF1ng l\u1EA1i th\xE0nh HTML c\xF3 th\u1EC3 s\u1EEDa: \u1EA3nh ch\u1EE5p, font, m\xE0u, t\xE0i s\u1EA3n th\u1EADt, so s\xE1nh song song; xu\u1EA5t g\xF3i Next.js cho Claude Code."},()=>import("./c-DFPSX3Q3.js").then(t=>t.webdesignerModule)),$t=C({id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:"\u{1F916}",category:"AI Protocol",status:"active",description:"C\u1ED5ng m\u1EDF cho AI Agent & Bot m\u01B0\u1EE3n to\xE0n b\u1ED9 c\xF4ng c\u1EE5 mi\u1EC5n ph\xED 100% qua MCP Server, OpenAPI 3.1, llms.txt v\xE0 REST API"},()=>import("./c-YGWH3XEQ.js").then(t=>t.aiHubModule)),It=C({id:"admin",name:"Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"\u{1F6E1}\uFE0F",category:"Platform",status:"active",hidden:!0,description:"Dashboard theo d\xF5i, qu\u1EA3n l\xFD t\xE0i kho\u1EA3n v\xE0 quy\u1EC1n truy c\u1EADp"},()=>import("./c-64BU7RH6.js").then(t=>t.adminModule)),At=C({id:"login",name:"T\xE0i kho\u1EA3n",route:"/login",icon:"\u{1F464}",category:"Platform",status:"active",hidden:!0,description:"\u0110\u0103ng nh\u1EADp qu\u1EA3n tr\u1ECB (kh\xF4ng b\u1EAFt bu\u1ED9c)"},()=>import("./c-Z2ZQJKHS.js").then(t=>t.authModule));function St(t){let e=()=>{var s;t.innerHTML=`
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
      </div>`;let c=t.querySelector("#macShortcutsOverlay"),o=()=>{t.innerHTML=""};(s=t.querySelector("#closeShortcutsBtn"))==null||s.addEventListener("click",o),c==null||c.addEventListener("click",a=>{a.target===c&&o()})};u.on("shortcuts:open",e)}function Mt(){document.addEventListener("keydown",t=>{var s,a;let e=t.metaKey||t.ctrlKey,c=(((s=t.target)==null?void 0:s.tagName)||"").toLowerCase(),o=c==="input"||c==="textarea"||((a=t.target)==null?void 0:a.isContentEditable);if(e&&t.key.toLowerCase()==="k")t.preventDefault(),u.emit("spotlight:open");else if(e&&t.key==="\\")t.preventDefault(),p.toggleSidebar();else if(e&&!t.shiftKey&&t.key.toLowerCase()==="i")t.preventDefault(),p.toggleInspector();else if(e&&t.shiftKey&&t.key.toLowerCase()==="d")t.preventDefault(),p.toggleDock();else if(!e&&!o&&t.key==="?")t.preventDefault(),u.emit("shortcuts:open");else if(t.key==="Escape"){let l=document.getElementById("shortcutsModalMount");l&&l.innerHTML&&(l.innerHTML="")}})}var Y,Ct=((Y=new URL(import.meta.url).pathname.match(/^\/v\/([^/]+)\//))==null?void 0:Y[1])||String(Date.now());async function Lt(){var t;try{let e=await fetch("/api/modules");if(!e.ok)return;let{categories:c=[],modules:o=[]}=await e.json(),s=new Map(c.map(a=>[a.id,a.name]));f.categories=c;for(let a of o){let l=s.get(a.category)||"Kh\xE1c",d=f.getModuleById(a.id);if(d){d.category=l,d.categoryId=a.category;continue}if(!a.autoload||!((t=a.frontend)!=null&&t.path))continue;let I=C({id:a.id,name:a.name,route:a.route,icon:a.icon||"\u{1F9E9}",category:l,categoryId:a.category,status:"active",description:a.description||""},()=>import(`${a.frontend.path}?v=${Ct}`).then(A=>A[a.frontend.export]));f.register(I)}}catch(e){console.warn("[modules] kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c manifest:",e)}}async function Tt(){console.log("[SONXIT] Booting macOS-inspired AI Workspace..."),new W,f.register(J),f.register(st),f.register(it),f.register(ct),f.register(rt),f.register(dt),f.register(lt),f.register(pt),f.register(ut),f.register(mt),f.register(gt),f.register(ht),f.register(vt),f.register(bt),f.register($t),f.register(It),f.register(At),window.moduleRegistry=f,await E.refresh(),E.features.accounting&&f.register(ft),E.features.video&&f.register(yt),E.features.trading&&f.register(kt),E.features.worldview&&f.register(xt),E.features.webdesigner&&f.register(wt),await Lt(),w.loadAll().catch(()=>{}),u.on("auth:changed",()=>w.loadAll().catch(()=>{}));let t=document.getElementById("topNavMount"),e=document.getElementById("sidebarMount"),c=document.getElementById("workspaceMount"),o=document.getElementById("inspectorMount"),s=document.getElementById("dockMount"),a=document.getElementById("commandPaletteMount"),l=document.getElementById("notifCenterMount"),d=document.getElementById("shortcutsModalMount");t&&F(t),e&&U(e),c&&V(c),o&&G(o),s&&X(s),a&&Z(a),l&&Q(l),d&&St(d),Mt();let I=document.getElementById("workspaceContent");I&&v.init(I),window.addEventListener("monali:job_completed",y=>{let m=y.detail;p.addNotification({title:`${m.title} \u0111\xE3 ho\xE0n th\xE0nh`,body:"Nh\u1EA5n \u0111\u1EC3 m\u1EDF k\u1EBFt qu\u1EA3 t\xE1c v\u1EE5.",type:"success",route:m.route}),u.emit("toast:show",{message:`${m.title} \u0111\xE3 ho\xE0n th\xE0nh! Nh\u1EA5n \u0111\u1EC3 xem k\u1EBFt qu\u1EA3.`,type:"success",duration:8e3,onClick:()=>v.navigate(m.route)})}),"serviceWorker"in navigator&&location.protocol==="https:"&&addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));async function A(){try{let y=await fetch("/api/health");y.ok&&p.setSystemHealth(await y.json())}catch{p.setSystemHealth({status:"connecting",device:"CPU"})}}A(),setInterval(()=>{document.hidden||A()},3e4),document.addEventListener("visibilitychange",()=>{document.hidden||A()});async function L(){try{let y=await fetch("/api/system/monitor");y.ok&&p.setSystemMonitor(await y.json())}catch{}}setTimeout(L,1200),setInterval(()=>{document.hidden||L()},8e3),document.addEventListener("visibilitychange",()=>{document.hidden||L()});let h=y=>{var x,$,n,b;let m=($=(x=y.target).closest)==null?void 0:$.call(x,"a[href], [data-route], [data-dock-route]"),i=m&&(m.getAttribute("data-route")||m.getAttribute("data-dock-route")||m.getAttribute("href"));i&&i.startsWith("/")&&((b=(n=f.getModuleByRoute(i))==null?void 0:n.preload)==null||b.call(n).catch(()=>{}))};document.addEventListener("pointerover",h,{passive:!0}),document.addEventListener("touchstart",h,{passive:!0}),console.log("[SONXIT] Workspace ready.")}document.addEventListener("DOMContentLoaded",Tt);
