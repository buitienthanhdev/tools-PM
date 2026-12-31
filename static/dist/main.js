import{a as B}from"./c-T7IPFF7B.js";import{a as x}from"./c-OYXBYBGY.js";import{a as q}from"./c-4KIUYI4S.js";import{a as l,b}from"./c-BUFCSN43.js";import{a as U,b as V,c as G,d as X}from"./c-EXE2CDWE.js";import{a as u}from"./c-2WLMTMHD.js";import{a as v}from"./c-UYIBINFJ.js";import{a as g,b as H}from"./c-UDTOIZFL.js";var N=class{constructor(){this.container=document.createElement("div"),this.container.className="toast-container",document.body.appendChild(this.container),u.on("toast:show",e=>this.show(e))}show({message:e,type:s="info",duration:a=4e3,onClick:i=null}){let o=document.createElement("div");o.className=`toast ${s==="error"?"toast-error":""}`,i&&(o.style.cursor="pointer"),o.innerHTML=`<span>${e}</span>`,i&&o.addEventListener("click",()=>{try{i()}catch{}o.remove()}),this.container.appendChild(o),setTimeout(()=>{o.parentNode&&(o.style.opacity="0",o.style.transform="translateY(10px)",o.style.transition="all 0.3s ease",setTimeout(()=>o.remove(),300))},a)}};function Z(t){let e=null,s=()=>{let a=l.getState().systemHealth||{status:"ok",device:"CUDA"},i=a.status==="ok";if(e&&(e.status==="processing"||e.status==="queued")){let o=e.progress||10,p=e.message||"\u0110ang x\u1EED l\xFD...",r=e.module==="whisper"?"\u{1F399}\uFE0F":"\u{1F50A}";t.innerHTML=`
        <div class="status-pill status-pill-running" id="liveJobPill" style="cursor:pointer;" title="B\u1EA5m \u0111\u1EC3 m\u1EDF giao di\u1EC7n t\xE1c v\u1EE5 \u0111ang ch\u1EA1y">
          <span class="status-dot status-dot-active"></span>
          <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
            <div style="font-size:0.75rem; font-weight:800; color:var(--primary); display:flex; align-items:center; gap:0.35rem;">
              <span>${r} ${e.title}</span>
              <span class="pct-badge">${o}%</span>
            </div>
            <div style="font-size:0.68rem; color:var(--text-main); font-weight:500; text-overflow:ellipsis; overflow:hidden; max-width:260px; white-space:nowrap;">
              ${p}
            </div>
          </div>
        </div>
      `;let S=t.querySelector("#liveJobPill");S&&(S.onclick=()=>{window.router&&window.router.navigate(e.route)})}else{let o=i?`System Ready \xB7 ${a.device==="cpu"?"CPU":`${a.device.toUpperCase()} GPU`}`:"Connecting to AI Engine...";t.innerHTML=`
        <div class="status-pill">
          <span class="status-dot" style="${i?"":"background-color: var(--amber); box-shadow: 0 0 8px var(--amber);"}"></span>
          <span style="font-size:0.78rem; font-weight:600;">${o}</span>
        </div>
      `}};u.on("health:updated",s),B.subscribe(a=>{a.status==="processing"||a.status==="queued"?e=a:e&&e.id===a.id&&(e=null),s()}),s()}var _=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function Q(t){var L,h,y,m,c,w,I;let s=/Mac|iPhone|iPad/i.test(navigator.platform||navigator.userAgent)?"\u2318":"Ctrl+";t.innerHTML=`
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
              <button type="button" class="mac-dd-btn" data-act="new-chat"><span>Cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi</span><span class="mac-dd-kbd">${s}N</span></button>
              <button type="button" class="mac-dd-btn" data-act="new-project"><span>T\u1EA1o d\u1EF1 \xE1n m\u1EDBi</span></button>
              <button type="button" class="mac-dd-btn" data-act="open-files"><span>M\u1EDF T\u1EC7p & T\xE0i nguy\xEAn</span></button>
              <div class="mac-dd-sep"></div>
              <button type="button" class="mac-dd-btn" data-act="open-apps"><span>T\u1EA5t c\u1EA3 \u1EE9ng d\u1EE5ng AI</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="edit">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">Edit</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="spotlight"><span>T\xECm ki\u1EBFm nhanh (Spotlight)</span><span class="mac-dd-kbd">${s}K</span></button>
              <button type="button" class="mac-dd-btn" data-act="copy-url"><span>Sao ch\xE9p li\xEAn k\u1EBFt trang hi\u1EC7n t\u1EA1i</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="view">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">View</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="toggle-sidebar"><span>\u1EA8n / Hi\u1EC7n Thanh b\xEAn</span><span class="mac-dd-kbd">${s}\\</span></button>
              <button type="button" class="mac-dd-btn" data-act="toggle-inspector"><span>\u1EA8n / Hi\u1EC7n Inspector</span><span class="mac-dd-kbd">${s}I</span></button>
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
        <button type="button" class="mac-search-pill" id="macSpotlightBtn" title="T\xECm ki\u1EBFm nhanh (${s}K)">
          ${g("search",14,2)}
          <span>T\xECm ki\u1EBFm\u2026</span>
          <kbd>${s}K</kbd>
        </button>

        <div id="statusBadgeMount"></div>

        <button type="button" class="mac-icon-btn" id="macNotifBtn" title="Th\xF4ng b\xE1o & Ho\u1EA1t \u0111\u1ED9ng" aria-label="Th\xF4ng b\xE1o">
          ${g("bell",16,1.85)}
          <span class="mac-notif-dot" id="macNotifDot" style="display:none;"></span>
        </button>

        <button type="button" class="mac-icon-btn" id="macThemeBtn" title="Chuy\u1EC3n ch\u1EBF \u0111\u1ED9 S\xE1ng / T\u1ED1i" aria-label="\u0110\u1ED5i giao di\u1EC7n">
          ${g(l.getState().theme==="dark"?"sun":"moon",16,1.85)}
        </button>

        <button type="button" class="mac-icon-btn" id="macInspectorBtn" title="\u1EA8n / Hi\u1EC7n Inspector (${s}I)" aria-label="Inspector">
          ${g("inspector",16,1.85)}
        </button>

        <button type="button" class="mac-user-chip" id="macAiHubBtn" title="C\u1ED5ng cho AI & Bot m\u01B0\u1EE3n c\xF4ng c\u1EE5 mi\u1EC5n ph\xED 100% (MCP / OpenAPI / llms.txt)">
          <span class="mac-user-ava" style="background:rgba(16,185,129,0.16);color:var(--status-success);font-weight:700;">AI</span>
          <span class="mac-user-name">MCP &amp; API</span>
        </button>
      </div>
    </header>
  `,Z(t.querySelector("#statusBadgeMount"));let a=()=>{t.querySelectorAll(".mac-menu-item.open").forEach(n=>{var f;n.classList.remove("open"),(f=n.querySelector("button"))==null||f.setAttribute("aria-expanded","false")})};t.querySelectorAll(".mac-menu-item").forEach(n=>{let f=n.querySelector(":scope > button");f==null||f.addEventListener("click",C=>{C.stopPropagation();let E=n.classList.contains("open");a(),E||(n.classList.add("open"),f.setAttribute("aria-expanded","true"))})}),document.addEventListener("click",a);let i=async n=>{var f;if(a(),n==="spotlight")u.emit("spotlight:open");else if(n==="toggle-theme")l.toggleTheme();else if(n==="theme-light")l.setTheme("light");else if(n==="theme-dark")l.setTheme("dark");else if(n==="toggle-sidebar")l.toggleSidebar();else if(n==="toggle-inspector")l.toggleInspector();else if(n==="toggle-dock")l.toggleDock();else if(n==="open-files")b.navigate("/files");else if(n==="open-apps")b.navigate("/apps");else if(n==="new-chat")await x.createConversation({project_id:l.getState().activeProjectId}),b.navigate("/chat");else if(n==="new-project")b.navigate("/projects"),setTimeout(()=>u.emit("projects:open-new"),60);else if(n==="copy-url")(f=navigator.clipboard)==null||f.writeText(window.location.href).then(()=>{u.emit("toast:show",{message:"\u0110\xE3 sao ch\xE9p li\xEAn k\u1EBFt hi\u1EC7n t\u1EA1i",type:"success"})}).catch(()=>{});else if(n==="shortcuts")u.emit("shortcuts:open");else if(n==="about"){let C=l.getState().systemHealth;u.emit("toast:show",{message:`ZEROXAI \xB7 AI Tool Hub \xB7 Engine: ${C.status==="ok"?"S\u1EB5n s\xE0ng":"\u0110ang k\u1EBFt n\u1ED1i"} (${(C.device||"CPU").toUpperCase()})`,type:"info",duration:5e3})}};t.querySelectorAll("[data-act]").forEach(n=>{n.addEventListener("click",()=>i(n.dataset.act))}),t.querySelectorAll("[data-nav-go]").forEach(n=>{n.addEventListener("click",()=>{a(),b.navigate(n.dataset.navGo)})}),(L=t.querySelector("#macMobMenuBtn"))==null||L.addEventListener("click",()=>{l.setMobileSidebar(!l.getState().sidebarMobileOpen)}),(h=t.querySelector("#macSpotlightBtn"))==null||h.addEventListener("click",()=>u.emit("spotlight:open")),(y=t.querySelector("#macNotifBtn"))==null||y.addEventListener("click",n=>{n.stopPropagation(),u.emit("notif:toggle")}),(m=t.querySelector("#macThemeBtn"))==null||m.addEventListener("click",()=>l.toggleTheme()),(c=t.querySelector("#macInspectorBtn"))==null||c.addEventListener("click",()=>l.toggleInspector()),(w=t.querySelector("#macAiHubBtn"))==null||w.addEventListener("click",()=>b.navigate("/ai-hub")),(I=t.querySelector("#macActiveProjPill"))==null||I.addEventListener("click",()=>b.navigate("/projects"));let o=n=>{let f=v.getModuleByRoute(n),C=t.querySelector("#macBreadcrumb");C&&(!f||f.id==="catalog"?C.innerHTML='<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>HOME</b>':["chat","projects","files","apps"].includes(f.id)?C.innerHTML=`<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>${_(f.name.toUpperCase())}</b>`:["ai_hub","admin"].includes(f.id)?C.innerHTML=`<span>SYSTEM</span><span class="mac-breadcrumb-sep">/</span><b>${_(f.name)}</b>`:C.innerHTML=`<span>${_((f.category||"APPLICATIONS").toUpperCase())}</span><span class="mac-breadcrumb-sep">/</span><b>${_(f.name)}</b>`)},p=()=>{let n=t.querySelector("#macActiveProjPill");if(!n)return;let f=l.getState().activeProjectId,C=x.projects.find(E=>E.id===f);C?(n.style.display="inline-flex",n.innerHTML=`${g("projects",12,2)} <span>${_(C.name)}</span>`):n.style.display="none"},r=n=>{let f=t.querySelector("#macThemeBtn");f&&(f.innerHTML=g(n==="dark"?"sun":"moon",16,1.85))},S=n=>{var f;(f=t.querySelector("#macInspectorBtn"))==null||f.classList.toggle("active",!!n)},$=()=>{let n=(l.getState().notifications||[]).some(C=>!C.read),f=t.querySelector("#macNotifDot");f&&(f.style.display=n?"":"none")};u.on("route:changed",o),u.on("theme:changed",r),u.on("inspector:toggle",S),u.on("notifications:changed",$),u.on("project:active",p),u.on("workspace:updated",p),o(b.getCurrentRoute()),S(l.getState().inspectorOpen),$(),p()}document.addEventListener("click",t=>{let e=t.target.closest("a[data-link]");!e||t.ctrlKey||t.metaKey||t.shiftKey||t.button!==0||(t.preventDefault(),b.navigate(e.dataset.link||e.getAttribute("href")))});var D=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),ct=new Set(["catalog","chat","studio","projects","files","apps","system","ai_hub","admin","login"]);function rt(t){let e=v.categories||[],s=v.getAllModules().filter(i=>!i.hidden&&!ct.has(i.id)&&t(i)),a=new Map(e.map(i=>[i.id,{id:i.id,name:i.name,items:[]}]));for(let i of s)(a.get(i.categoryId)||a.get("other")||a.set("other",{id:"other",name:"Kh\xE1c",items:[]}).get("other")).items.push(i);return[...a.values()].filter(i=>i.items.length)}function J(t){let e="",s=()=>{let p=new Set(l.getWorkingModuleIds?l.getWorkingModuleIds():l.getState().activeWorkingModules||[]);for(let r of B.jobs.values())(r.status==="processing"||r.status==="queued")&&r.module&&p.add(r.module);return p},a=()=>{var E,d,j;let p=l.getState(),r=String(b.getCurrentRoute()||"/").toLowerCase(),S=s(),$=[{id:"catalog",name:"Home",route:"/",icon:"home"},{id:"chat",name:"AI Assistant",route:"/chat",icon:"chat",badge:x.conversations.length||""},{id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"grid"},{id:"projects",name:"Projects",route:"/projects",icon:"projects",badge:x.projects.length||""},{id:"files",name:"Files & Assets",route:"/files",icon:"files",badge:x.files.length||""}],L=[{id:"ai_hub",name:"AI & Bot (MCP/API)",route:"/ai-hub",icon:"ai_hub"},{id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"activity"},{id:"admin",name:"Th\u1ED1ng k\xEA & Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"admin"},{id:"login",name:(E=window.authStore)!=null&&E.signedIn?"T\xE0i kho\u1EA3n":"\u0110\u0103ng nh\u1EADp admin",route:"/login",icon:"admin"}],h=e.trim().toLowerCase(),y=k=>!h||k.name.toLowerCase().includes(h)||(k.category||"").toLowerCase().includes(h),m='<span class="mac-working-dots" title="AI \u0111ang l\xE0m vi\u1EC7c" aria-label="\u0110ang l\xE0m vi\u1EC7c"><i></i><i></i><i></i></span>',c=(k,P,O=!1)=>`
        <li>
          <button type="button" class="mac-nav-btn ${k.route.toLowerCase()===r?"active":""}" data-route="${D(k.route)}" title="${D(k.name)}">
            <span class="mac-nav-ic">${P}</span>
            <span class="mac-nav-label">${D(k.name)}</span>
            ${O?m:k.badge?`<span class="mac-nav-badge">${k.badge}</span>`:""}
          </button>
        </li>`,w=$.filter(y),I=rt(y),n=I.reduce((k,P)=>k+P.items.length,0),f=L.filter(y);t.innerHTML=`
      <aside class="mac-sidebar ${p.sidebarCollapsed?"collapsed":""} ${p.sidebarMobileOpen?"mobile-open":""}" id="appSidebar" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng ch\xEDnh">
        <div class="mac-sidebar-top">
          <div class="mac-sidebar-search-wrap">
            ${g("search",13,2)}
            <input type="search" class="mac-sidebar-search" id="sidebarFilterInput" placeholder="L\u1ECDc nhanh\u2026" value="${D(e)}" aria-label="L\u1ECDc \u0111i\u1EC1u h\u01B0\u1EDBng" />
          </div>
          <button type="button" class="mac-icon-btn" id="sidebarCollapseBtn" title="${p.sidebarCollapsed?"M\u1EDF r\u1ED9ng thanh b\xEAn":"Thu g\u1ECDn thanh b\xEAn"}">
            ${g("sidebar",16,1.85)}
          </button>
        </div>

        <nav class="mac-sidebar-nav">
          ${w.length?`
            <section class="mac-nav-group box-ws">
              <div class="mac-nav-group-label"><span>Workspace</span></div>
              <ul class="mac-nav-list">
                ${w.map(k=>c(k,g(k.icon,16,1.85),k.id==="chat"&&S.has("chat"))).join("")}
              </ul>
            </section>`:""}

          ${I.length?`
            <section class="mac-nav-group box-apps">
              <div class="mac-nav-group-label">
                <span>Applications</span>
                <span class="mac-nav-count">${n}</span>
              </div>
              ${I.map(k=>`
              <div class="mac-tree">
                <div class="mac-tree-cat">${g("projects",14,1.9)}<span>${D(k.name)}</span></div>
                <ul class="mac-nav-list mac-tree-list">
                  ${k.items.map(P=>c(P,H(P,16,1.85),S.has(P.id))).join("")}
                </ul>
              </div>`).join("")}
            </section>`:""}

          ${f.length?`
            <section class="mac-nav-group box-sys">
              <div class="mac-nav-group-label"><span>System</span></div>
              <ul class="mac-nav-list">
                ${f.map(k=>c(k,g(k.icon,16,1.85))).join("")}
              </ul>
            </section>`:""}
        </nav>

        <div class="mac-sidebar-footer">
          <span class="mac-sidebar-footer-text">ZEROXAI \xB7 buitienthanhdev</span>
          <span class="mac-nav-badge">${(((d=p.systemHealth)==null?void 0:d.device)||"CPU").toUpperCase()}</span>
        </div>
      </aside>
    `,t.querySelectorAll(".mac-nav-btn[data-route]").forEach(k=>{k.addEventListener("click",()=>b.navigate(k.dataset.route))}),(j=t.querySelector("#sidebarCollapseBtn"))==null||j.addEventListener("click",()=>{window.innerWidth<=768?l.setMobileSidebar(!1):l.toggleSidebar()});let C=t.querySelector("#sidebarFilterInput");C&&C.addEventListener("input",k=>{e=k.target.value;let P=C.selectionStart;a();let O=t.querySelector("#sidebarFilterInput");O&&(O.focus(),O.setSelectionRange(P,P))})},i=document.getElementById("sidebarBackdrop");i==null||i.addEventListener("click",()=>l.setMobileSidebar(!1));let o=p=>{var r;i==null||i.classList.toggle("open",!!p),(r=t.querySelector("#appSidebar"))==null||r.classList.toggle("mobile-open",!!p)};u.on("route:changed",a),u.on("sidebar:toggle",a),u.on("sidebar:mobile",o),u.on("auth:changed",a),u.on("workspace:updated",a),u.on("health:updated",a),u.on("working:changed",a),B.subscribe(a),a()}function Y(t){t.innerHTML=`
    <main class="workspace-container" id="mainWorkspaceViewport">
      <div class="workspace-content" id="workspaceContent">
        <!-- Dynamic Module Page Mounted Here -->
      </div>
    </main>
  `}var A=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function dt(t){return t?t<1024?`${t} B`:t<1048576?`${(t/1024).toFixed(1)} KB`:`${(t/1048576).toFixed(1)} MB`:"0 B"}function tt(t){let e=[],s=0,a=async()=>{let o=Date.now();if(!(o-s<3e3)){s=o;try{let p=await fetch("/api/ai/context");p.ok&&(e=((await p.json()).context_entries||[]).slice(0,5),i())}catch{}}},i=()=>{var y,m;let o=l.getState();if(!o.inspectorOpen){let c=t.querySelector("#macInspector");c?c.classList.add("closed"):t.innerHTML='<aside class="mac-inspector closed" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh"></aside>';return}let p=v.getModuleByRoute(b.getCurrentRoute()),r=o.systemHealth||{},S=Array.from(B.jobs.values()).slice(-5).reverse(),$=x.projects.find(c=>c.id===o.activeProjectId),L=o.inspectorContext,h="";if(L&&L.type==="file"&&L.file){let c=L.file;h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Thu\u1ED9c t\xEDnh t\u1EC7p</div>
          <div class="mac-insp-card">
            ${c.kind==="image"?`<img src="${A(c.url)}" alt="${A(c.name)}" style="width:100%;border-radius:8px;margin-bottom:10px;max-height:180px;object-fit:contain;background:var(--bg-app);" />`:""}
            <div style="font-weight:600;word-break:break-word;margin-bottom:8px;">${A(c.name)}</div>
            <div class="mac-insp-kv"><span>Lo\u1EA1i</span><b>${A(c.kind)}</b></div>
            <div class="mac-insp-kv"><span>K\xEDch th\u01B0\u1EDBc</span><b>${dt(c.size)}</b></div>
            <div class="mac-insp-kv"><span>Ngu\u1ED3n</span><b>${A(c.source||"Upload")}</b></div>
            <div class="mac-insp-kv"><span>Ch\u1EE7 s\u1EDF h\u1EEFu</span><b>${A(c.owner||"\u2014")}</b></div>
          </div>
          <div style="display:flex;gap:8px;">
            <a class="btn btn-primary btn-sm" style="flex:1;justify-content:center;" href="${A(c.url)}?download=1" download="${A(c.name)}">${g("download",14,2)} T\u1EA3i xu\u1ED1ng</a>
            <a class="btn btn-secondary btn-sm" href="${A(c.url)}" target="_blank" rel="noopener">${g("eye",14,2)} M\u1EDF</a>
          </div>
        </div>
      `}else if(p&&!["catalog","chat","projects","files","apps","login","admin"].includes(p.id)){let c=l.isFavorite(p.id);h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Th\xF4ng tin \u1EE9ng d\u1EE5ng</div>
          <div class="mac-insp-card">
            <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${A(p.name)}</div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px;">${A(p.description||"")}</div>
            <div class="mac-insp-kv"><span>Danh m\u1EE5c</span><b>${A(p.category||"AI Tool")}</b></div>
            <div class="mac-insp-kv"><span>\u0110\u01B0\u1EDDng d\u1EABn</span><code>${A(p.route)}</code></div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="inspFavBtn" style="width:100%;justify-content:center;">
            ${g("star",14,2)} ${c?"B\u1ECF ghim kh\u1ECFi Favorites":"Ghim v\xE0o Favorites"}
          </button>
        </div>
      `}h+=`
      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n</div>
        <div class="mac-insp-card">
          ${$?`
            <div style="font-weight:600;margin-bottom:4px;">${A($.name)}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">${A($.description||"Ch\u01B0a c\xF3 m\xF4 t\u1EA3")}</div>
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
          <div class="mac-insp-kv"><span>Thi\u1EBFt b\u1ECB</span><b>${A((r.device||"CPU").toUpperCase())}</b></div>
          <div class="mac-insp-kv"><span>Ollama Models</span><b>${x.ollamaModels.length}</b></div>
        </div>
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh AI li\xEAn k\u1EBFt (Context Bus)</div>
        ${e.length?e.map((c,w)=>`
          <div class="mac-insp-card" style="margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12px;">
              <span>${A(c.tool)}</span>
              <span class="mac-nav-badge">${A(c.module||"ai")}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${A(c.summary||"")}</div>
            <button type="button" class="btn btn-secondary btn-sm" data-handoff-idx="${w}" style="margin-top:6px;width:100%;justify-content:center;font-size:11.5px;">
              Ti\u1EBFp t\u1EE5c v\u1EDBi ZEROXAI \u2192
            </button>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);font-size:12px;">K\u1EBFt qu\u1EA3 t\u1EEB Whisper, Legal, Image, GenReport\u2026 s\u1EBD t\u1EF1 \u0111\u1ED9ng li\xEAn k\u1EBFt t\u1EA1i \u0111\xE2y.</div>'}
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">T\xE1c v\u1EE5 g\u1EA7n \u0111\xE2y</div>
        ${S.length?S.map(c=>`
          <div class="mac-insp-card" style="cursor:pointer;" data-insp-nav="${A(c.route||"/")}">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12.5px;">
              <span>${A(c.title||c.module)}</span>
              <span style="color:${c.status==="completed"?"var(--status-success)":c.status==="failed"?"var(--status-error)":"var(--accent-primary)"};">${A(c.status)}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${A(c.message||"")}</div>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 ch\u1EA1y n\u1EC1n.</div>'}
      </div>
    `,t.innerHTML=`
      <aside class="mac-inspector ${o.inspectorOpen?"":"closed"}" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh">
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
    `,(y=t.querySelector("#inspCloseBtn"))==null||y.addEventListener("click",()=>l.toggleInspector(!1)),(m=t.querySelector("#inspFavBtn"))==null||m.addEventListener("click",()=>{p&&l.toggleFavorite(p.id)}),t.querySelectorAll("[data-insp-nav]").forEach(c=>{c.addEventListener("click",()=>b.navigate(c.dataset.inspNav))}),t.querySelectorAll("[data-handoff-idx]").forEach(c=>{c.addEventListener("click",()=>{let w=e[Number(c.dataset.handoffIdx)];if(!w)return;let I=(w.artifacts||[]).filter(n=>n&&n.url);x.pendingPrompt={content:`D\u1EF1a v\xE0o k\u1EBFt qu\u1EA3 v\u1EEBa th\u1EF1c hi\u1EC7n t\u1EEB c\xF4ng c\u1EE5 \`${w.tool}\` (${w.summary||""}), h\xE3y ph\xE2n t\xEDch ti\u1EBFp v\xE0 \u0111\u1EC1 xu\u1EA5t b\u01B0\u1EDBc ti\u1EBFp theo.`,attachments:I,project_id:l.getState().activeProjectId||null},b.navigate("/chat")})})};u.on("inspector:toggle",o=>{i(),o&&a()}),u.on("inspector:context",i),u.on("route:changed",()=>{l.state.inspectorContext=null,i()}),u.on("health:updated",i),u.on("favorites:changed",i),u.on("project:active",i),u.on("workspace:updated",i),B.subscribe(i),i()}var W=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function et(t){let e=()=>{var L;let s=l.getState(),a=String(b.getCurrentRoute()||"/").toLowerCase();(L=document.getElementById("sonxitShell"))==null||L.classList.toggle("sonxit-dock-hidden",!s.dockVisible);let i=new Set(Array.from(B.jobs.values()).filter(h=>h.status==="processing"||h.status==="queued").map(h=>h.module)),o=[{id:"catalog",name:"Home",route:"/",icon:g("home",20,1.85)},{id:"chat",name:"AI Assistant",route:"/chat",icon:g("chat",20,1.85)},{id:"projects",name:"Projects",route:"/projects",icon:g("projects",20,1.85)},{id:"files",name:"Files",route:"/files",icon:g("files",20,1.85)}],p=s.favorites.slice(0,4).map(h=>v.getModuleById(h)).filter(h=>h&&!h.hidden).map(h=>({id:h.id,name:h.name,route:h.route,icon:H(h,20,1.85)})),r=[{id:"apps",name:"Applications",route:"/apps",icon:g("apps",20,1.85)},{id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:g("ai_hub",20,1.85)}],S=h=>{let y=h.route.toLowerCase()===a,m=i.has(h.id);return`
        <button type="button" class="mac-dock-item ${y?"active":""} ${m?"running":""}" data-dock-route="${W(h.route)}" aria-label="${W(h.name)}">
          ${h.icon}
          <span class="mac-dock-tip">${W(h.name)}</span>
        </button>`},$=[{name:"Home",route:"/",icon:"home"},{name:"AI Chat",route:"/chat",icon:"chat"},{name:"Projects",route:"/projects",icon:"projects"},{name:"Files",route:"/files",icon:"files"},{name:"Apps",route:"/apps",icon:"apps"}];t.innerHTML=`
      <nav class="mac-dock" aria-label="Application Dock">
        ${o.map(S).join("")}
        ${p.length?'<span class="mac-dock-sep" aria-hidden="true"></span>'+p.map(S).join(""):""}
        <span class="mac-dock-sep" aria-hidden="true"></span>
        ${r.map(S).join("")}
      </nav>

      <nav class="mac-mobile-tabs" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng di \u0111\u1ED9ng">
        ${$.map(h=>`
          <button type="button" class="mac-mob-tab ${h.route.toLowerCase()===a?"active":""}" data-dock-route="${h.route}">
            ${g(h.icon,19,1.9)}
            <span>${h.name}</span>
          </button>`).join("")}
      </nav>
    `,t.querySelectorAll("[data-dock-route]").forEach(h=>{h.addEventListener("click",()=>b.navigate(h.dataset.dockRoute))})};u.on("route:changed",e),u.on("dock:toggle",e),u.on("favorites:changed",e),B.subscribe(e),e()}var z=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function nt(t){let e=!1,s="",a=0,i=[];t.innerHTML=`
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
  `;let o=t.querySelector("#macCmdOverlay"),p=t.querySelector("#macCmdInput"),r=t.querySelector("#macCmdResults"),S=()=>{let m=s.trim().toLowerCase(),c=[];v.getAllModules().filter(n=>!n.hidden).forEach(n=>{let f=`${n.name} ${n.category||""} ${n.description||""} ${n.route}`.toLowerCase();(!m||f.includes(m))&&c.push({group:"Applications",label:n.name,meta:n.category||"Workspace",icon:H(n,16,1.85),run:()=>b.navigate(n.route)})}),x.projects.forEach(n=>{(!m||`${n.name} ${n.description||""}`.toLowerCase().includes(m))&&c.push({group:"Projects",label:n.name,meta:"Project",icon:g("projects",16,1.85),run:()=>{l.setActiveProject(n.id),b.navigate("/projects")}})}),x.conversations.forEach(n=>{(!m||(n.title||"").toLowerCase().includes(m))&&c.push({group:"Conversations",label:n.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n",meta:`${(n.messages||[]).length} tin nh\u1EAFn`,icon:g("chat",16,1.85),run:()=>{sessionStorage.setItem("sonxit_open_conv",n.id),b.navigate("/chat")}})}),x.files.forEach(n=>{(!m||(n.name||"").toLowerCase().includes(m))&&c.push({group:"Files",label:n.name,meta:n.kind||"file",icon:g("file",16,1.85),run:()=>{l.setInspectorContext({type:"file",file:n}),l.toggleInspector(!0),b.navigate("/files")}})}),[{label:"B\u1EAFt \u0111\u1EA7u cu\u1ED9c tr\xF2 chuy\u1EC7n AI m\u1EDBi",meta:"Command",icon:g("plus",16,2),run:async()=>{await x.createConversation({}),b.navigate("/chat")}},{label:"M\u1EDF C\u1ED5ng AI & Bot (MCP \xB7 OpenAPI \xB7 /v1 SDK)",meta:"AI Protocol",icon:g("ai_hub",16,1.85),run:()=>b.navigate("/ai-hub")},{label:"Sao ch\xE9p \u0111\u1ECBa ch\u1EC9 MCP Server (/mcp)",meta:"Copy URL",icon:g("copy",16,1.85),run:()=>{var n;return(n=navigator.clipboard)==null?void 0:n.writeText(`${location.origin}/mcp`).then(()=>u.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/mcp`,type:"success"}))}},{label:"Sao ch\xE9p OpenAI SDK Base URL (/v1)",meta:"Copy URL",icon:g("copy",16,1.85),run:()=>{var n;return(n=navigator.clipboard)==null?void 0:n.writeText(`${location.origin}/v1`).then(()=>u.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/v1`,type:"success"}))}},{label:"M\u1EDF Agent Studio (Multi-Agent DAG)",meta:"Workspace",icon:g("workflow",16,1.85),run:()=>b.navigate("/agent-studio")},{label:"T\u1EA1o d\u1EF1 \xE1n m\u1EDBi",meta:"Command",icon:g("projects",16,1.85),run:()=>{b.navigate("/projects"),setTimeout(()=>u.emit("projects:open-new"),60)}},{label:"Chuy\u1EC3n giao di\u1EC7n S\xE1ng / T\u1ED1i",meta:"View",icon:g("sun",16,1.85),run:()=>l.toggleTheme()},{label:"\u1EA8n / Hi\u1EC7n Thanh b\xEAn (Sidebar)",meta:"View",icon:g("sidebar",16,1.85),run:()=>l.toggleSidebar()},{label:"\u1EA8n / Hi\u1EC7n Inspector",meta:"View",icon:g("inspector",16,1.85),run:()=>l.toggleInspector()}].forEach(n=>{(!m||n.label.toLowerCase().includes(m))&&c.push({group:"Commands",...n})}),m&&c.push({group:"ZEROXAI",label:`H\u1ECFi ZEROXAI: "${s.trim()}"`,meta:"Run AI",icon:g("spark",16,1.9),run:()=>{x.pendingPrompt={content:s.trim(),attachments:[]},b.navigate("/chat")}}),i=c.slice(0,18),a>=i.length&&(a=0)},$=()=>{if(S(),!i.length){r.innerHTML='<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">Kh\xF4ng t\xECm th\u1EA5y k\u1EBFt qu\u1EA3 ph\xF9 h\u1EE3p.</div>';return}let m="",c="";i.forEach((w,I)=>{w.group!==c&&(m+=`<div class="mac-cmd-group">${z(w.group)}</div>`,c=w.group),m+=`
        <button type="button" class="mac-cmd-row ${I===a?"selected":""}" data-idx="${I}">
          <span style="display:inline-flex;color:var(--text-secondary);">${w.icon}</span>
          <span>${z(w.label)}</span>
          <small>${z(w.meta)}</small>
        </button>`}),r.innerHTML=m,r.querySelectorAll(".mac-cmd-row").forEach(w=>{w.addEventListener("click",()=>y(Number(w.dataset.idx)))})},L=()=>{e=!0,s="",a=0,p.value="",o.classList.add("open"),$(),requestAnimationFrame(()=>p.focus())},h=()=>{e=!1,o.classList.remove("open")},y=m=>{let c=i[m];c&&(h(),Promise.resolve(c.run()).catch(()=>{}))};p.addEventListener("input",()=>{s=p.value,a=0,$()}),p.addEventListener("keydown",m=>{m.key==="ArrowDown"?(m.preventDefault(),a=(a+1)%Math.max(i.length,1),$()):m.key==="ArrowUp"?(m.preventDefault(),a=(a-1+Math.max(i.length,1))%Math.max(i.length,1),$()):m.key==="Enter"?(m.preventDefault(),y(a)):m.key==="Escape"&&(m.preventDefault(),h())}),o.addEventListener("click",m=>{m.target===o&&h()}),u.on("spotlight:open",()=>e?h():L())}var R=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function lt(t){let e=Math.max(1,Math.floor((Date.now()-(t||Date.now()))/1e3));return e<60?`${e}s tr\u01B0\u1EDBc`:e<3600?`${Math.floor(e/60)}p tr\u01B0\u1EDBc`:e<86400?`${Math.floor(e/3600)}g tr\u01B0\u1EDBc`:new Date(t).toLocaleDateString("vi-VN")}function at(t){let e=!1,s=()=>{var o,p;let a=l.getState().notifications||[],i=Array.from(B.jobs.values()).filter(r=>r.status==="processing"||r.status==="queued");t.innerHTML=`
      <div class="mac-notif-panel ${e?"open":""}" id="macNotifPanel" role="dialog" aria-label="Trung t\xE2m th\xF4ng b\xE1o">
        <div class="mac-notif-head">
          <span>Th\xF4ng b\xE1o & Ho\u1EA1t \u0111\u1ED9ng</span>
          <div style="display:flex;gap:6px;">
            ${a.some(r=>!r.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifMarkAll" style="padding:3px 8px;font-size:11.5px;">\u0110\xE3 \u0111\u1ECDc h\u1EBFt</button>':""}
            ${a.some(r=>r.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifClearRead" style="padding:3px 8px;font-size:11.5px;">X\xF3a \u0111\xE3 \u0111\u1ECDc</button>':""}
          </div>
        </div>
        <div class="mac-notif-list">
          ${i.map(r=>`
            <div class="mac-notif-item unread" data-notif-route="${R(r.route||"/")}">
              <div style="display:flex;justify-content:space-between;font-weight:600;font-size:12.5px;">
                <span>\u0110ang ch\u1EA1y: ${R(r.title||r.module)}</span>
                <span style="color:var(--accent-primary);">${r.progress||0}%</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${R(r.message||"\u0110ang x\u1EED l\xFD\u2026")}</div>
            </div>`).join("")}

          ${a.length?a.map(r=>`
            <div class="mac-notif-item ${r.read?"":"unread"}" data-notif-id="${R(r.id)}" data-notif-route="${R(r.route||"")}" data-notif-conv="${R(r.conv||"")}">
              <div style="display:flex;justify-content:space-between;gap:8px;font-weight:600;font-size:12.5px;">
                <span>${R(r.title)}</span>
                <small style="color:var(--text-muted);font-weight:400;">${lt(r.created_at)}</small>
              </div>
              ${r.body?`<div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${R(r.body)}</div>`:""}
            </div>`).join(""):i.length?"":`
              <div style="padding:28px 16px;text-align:center;color:var(--text-muted);font-size:12.5px;">
                <div style="margin-bottom:6px;opacity:0.6;">${g("bell",22,1.6)}</div>
                Ch\u01B0a c\xF3 th\xF4ng b\xE1o n\xE0o.
              </div>`}
        </div>
      </div>
    `,(o=t.querySelector("#notifMarkAll"))==null||o.addEventListener("click",r=>{r.stopPropagation(),l.markAllNotificationsRead()}),(p=t.querySelector("#notifClearRead"))==null||p.addEventListener("click",r=>{r.stopPropagation(),l.clearReadNotifications()}),t.querySelectorAll(".mac-notif-item").forEach(r=>{r.addEventListener("click",()=>{r.dataset.notifId&&l.markNotificationRead(r.dataset.notifId),r.dataset.notifConv&&sessionStorage.setItem("sonxit_open_conv",r.dataset.notifConv),r.dataset.notifRoute&&b.navigate(r.dataset.notifRoute),e=!1,s()})})};u.on("notif:toggle",()=>{e=!e,s()}),u.on("notifications:changed",s),B.subscribe(s),document.addEventListener("click",a=>{e&&!t.contains(a.target)&&!a.target.closest("#macNotifBtn")&&(e=!1,s())}),s()}var T=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function pt(){let t=new Date().getHours();return t<12?"Ch\xE0o bu\u1ED5i s\xE1ng":t<18?"Ch\xE0o bu\u1ED5i chi\u1EC1u":"Ch\xE0o bu\u1ED5i t\u1ED1i"}var ot={id:"catalog",name:"Home",route:"/",icon:"\u{1F3E0}",category:"Workspace",description:"SONXIT AI Command Center \u2014 trung t\xE2m \u0111i\u1EC1u ph\u1ED1i AI, d\u1EF1 \xE1n v\xE0 c\xF4ng c\u1EE5",status:"active",_unsub:null,_attachments:[],render(t){this.unmount(t),this._attachments=[];let e=()=>{var E;let o=q.user,p=l.getState(),r=o&&!o.open_access?`, ${T(o.name||o.email.split("@")[0])}`:"",S=x.capabilities.length?x.capabilities.slice(0,4):[{id:"image",title:"Ch\u1EC9nh s\u1EEDa & n\xE2ng c\u1EA5p \u1EA3nh",subtitle:"Image Workspace",route:"/Image",icon:"image"},{id:"genreport",title:"T\u1EA1o b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9",subtitle:"GenReport (.docx)",route:"/genreport",icon:"genreport"},{id:"whisper",title:"B\xF3c b\u0103ng \xE2m thanh",subtitle:"Whisper Speech AI",route:"/Whisper",icon:"whisper"},{id:"legal",title:"Tra c\u1EE9u ph\xE1p lu\u1EADt",subtitle:"Legal RAG AI",route:"/legal",icon:"legal"}],$=x.conversations.slice(0,4),L=x.projects.slice(0,4),h=p.favorites.map(d=>v.getModuleById(d)).filter(d=>d&&!d.hidden).slice(0,6);t.innerHTML=`
        <div class="sx-home">
          <header class="sx-home-hero">
            <span class="sx-home-eyebrow">AI &amp; BOT TOOL HUB</span>
            <h1 class="sx-home-title">${pt()}${r}.</h1>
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
                  ${x.projects.map(d=>`<option value="${T(d.id)}" ${d.id===p.activeProjectId?"selected":""}>${T(d.name)}</option>`).join("")}
                </select>
              </div>
              <button type="submit" class="sx-send-btn" id="homeSendBtn" data-gpu="llm" title="G\u1EEDi cho SONXIT AI (Enter)" aria-label="G\u1EEDi">
                ${g("arrowUp",16,2.2)}
              </button>
            </div>
          </form>

          <section aria-label="T\xE1c v\u1EE5 g\u1EE3i \xFD">
            <div class="sx-cap-grid">
              ${S.map(d=>`
                <button type="button" class="sx-cap-card" data-cap-route="${T(d.route)}" data-cap-prompt="${T(d.prompt||"")}">
                  <span class="sx-cap-ic">${g(d.icon||d.id,18,1.85)}</span>
                  <div>
                    <b>${T(d.title)}</b>
                    <small>${T(d.subtitle||"")}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>

          <section class="sx-card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;" aria-label="C\u1ED5ng k\u1EBFt n\u1ED1i cho AI v\xE0 Bot">
            <div style="display:flex;align-items:center;gap:12px;min-width:0;">
              <span class="sx-cap-ic" style="flex-shrink:0;">${g("ai_hub",20,1.9)}</span>
              <div style="min-width:0;">
                <div style="font-weight:700;font-size:14px;">C\u1ED5ng cho AI &amp; Bot m\u01B0\u1EE3n c\xF4ng c\u1EE5 (MCP \xB7 OpenAPI 3.1 \xB7 llms.txt)</div>
                <div style="font-size:12.5px;color:var(--text-secondary);">C\u1EA7n \u0111\u0103ng nh\u1EADp admin \xB7 MCP: <code>${T(location.origin)}/mcp</code> \xB7 Invoke: <code>POST /api/ai/invoke</code></div>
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
              ${$.length?$.map(d=>`
                <button type="button" class="sx-list-row" data-open-conv="${T(d.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--text-muted);display:inline-flex;">${g("chat",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${T(d.title)}</span>
                  </span>
                  <small>${(d.messages||[]).length} tin</small>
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
              ${L.length?L.map(d=>`
                <button type="button" class="sx-list-row" data-open-proj="${T(d.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--accent-primary);display:inline-flex;">${g("projects",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${T(d.name)}</span>
                  </span>
                  <small>${T(d.status||"active")}</small>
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
              ${h.map(d=>`
                <button type="button" class="sx-cap-card" data-go="${T(d.route)}">
                  <span class="sx-cap-ic">${H(d,18,1.85)}</span>
                  <div style="min-width:0;">
                    <b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${T(d.name)}</b>
                    <small>${T(d.category)}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>
        </div>
      `;let y=t.querySelector("#homeComposer"),m=t.querySelector("#homePromptInput"),c=t.querySelector("#homeFileInput"),w=t.querySelector("#homeAttachList"),I=t.querySelector("#homeProjectSelect"),n=()=>{w.innerHTML=this._attachments.map((d,j)=>`
          <span class="sx-attach-chip">
            ${g("file",12,2)} <span>${T(d.name)}</span>
            <button type="button" data-rm-att="${j}" aria-label="X\xF3a t\u1EC7p">${g("x",12,2)}</button>
          </span>`).join(""),w.querySelectorAll("[data-rm-att]").forEach(d=>{d.onclick=()=>{this._attachments.splice(Number(d.dataset.rmAtt),1),n()}})},f=d=>{Array.from(d||[]).forEach(j=>{this._attachments.length<6&&this._attachments.push(j)}),n()};(E=t.querySelector("#homeAttachBtn"))==null||E.addEventListener("click",()=>c==null?void 0:c.click()),c==null||c.addEventListener("change",()=>{f(c.files),c.value=""}),I==null||I.addEventListener("change",()=>l.setActiveProject(I.value||null)),y==null||y.addEventListener("dragover",d=>{d.preventDefault(),y.classList.add("drag-over")}),y==null||y.addEventListener("dragleave",()=>y.classList.remove("drag-over")),y==null||y.addEventListener("drop",d=>{var j;d.preventDefault(),y.classList.remove("drag-over"),f((j=d.dataTransfer)==null?void 0:j.files)});let C=async()=>{if(V("chat"))return u.emit("toast:show",{message:U,type:"warning"});let d=((m==null?void 0:m.value)||"").trim();if(!d&&!this._attachments.length)return;let j=[];for(let k of this._attachments)if(x.isServerBacked())try{let P=await x.uploadFile(k,{project_id:(I==null?void 0:I.value)||null,source:"Home Composer"});j.push({id:P.id,name:P.name,url:P.url,kind:P.kind})}catch{j.push({name:k.name,kind:"file"})}else j.push({name:k.name,kind:"file"});x.pendingPrompt={content:d,attachments:j,project_id:(I==null?void 0:I.value)||null},b.navigate("/chat")};y==null||y.addEventListener("submit",d=>{d.preventDefault(),C()}),m==null||m.addEventListener("keydown",d=>{d.key==="Enter"&&!d.shiftKey&&(d.preventDefault(),C())}),t.querySelectorAll("[data-cap-route]").forEach(d=>{d.addEventListener("click",()=>b.navigate(d.dataset.capRoute))}),t.querySelectorAll("[data-go]").forEach(d=>{d.addEventListener("click",()=>b.navigate(d.dataset.go))}),t.querySelectorAll("[data-open-conv]").forEach(d=>{d.addEventListener("click",()=>{sessionStorage.setItem("sonxit_open_conv",d.dataset.openConv),b.navigate("/chat")})}),t.querySelectorAll("[data-open-proj]").forEach(d=>{d.addEventListener("click",()=>{l.setActiveProject(d.dataset.openProj),b.navigate("/projects")})})},s=u.on("workspace:updated",e),a=u.on("favorites:changed",e),i=u.on("auth:changed",e);this._unsub=()=>{s==null||s(),a==null||a(),i==null||i()},e()},unmount(t){this._unsub&&this._unsub(),this._unsub=null,t&&(t.innerHTML="")}};function M(t,e){let s=null,a=null,i={...t,async render(o){if(!s){o.innerHTML='<div class="lazy-loading"><span class="spinner"></span></div>';try{s=await(a||(a=e()))}catch(p){throw a=null,p}if(b.currentModule!==i)return}return s.render(o)},unmount(o){var p;(p=s==null?void 0:s.unmount)==null||p.call(s,o)},preload(){return!s&&!a&&(a=e().then(o=>s=o,o=>{throw a=null,o})),a}};return i}var ut=M({id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",status:"active",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5"},()=>import("./c-HYISGAKT.js").then(t=>t.chatModule)),mt=M({id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"\u26A1",category:"Workspace",status:"active",description:"M\xF4i tr\u01B0\u1EDDng Multi-Agent Hybrid (Visual Canvas \xB7 Playwright Browser \xB7 Code \xB7 Replay)"},()=>import("./c-EP7P6YDO.js").then(t=>t.studioModule)),gt=M({id:"projects",name:"Projects",route:"/projects",icon:"\u{1F5C2}\uFE0F",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD kh\xF4ng gian d\u1EF1 \xE1n: h\u1ED9i tho\u1EA1i, t\u1EC7p, \u0111\u1EA7u vi\u1EC7c v\xE0 c\xF4ng c\u1EE5 AI li\xEAn k\u1EBFt"},()=>import("./c-RF3HZDMX.js").then(t=>t.projectsModule)),ht=M({id:"files",name:"Files & Assets",route:"/files",icon:"\u{1F4C1}",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn, t\xE0i li\u1EC7u v\xE0 t\xE0i nguy\xEAn t\u1EA1o b\u1EDFi AI theo phong c\xE1ch Finder"},()=>import("./c-YESOSF3W.js").then(t=>t.filesModule)),vt=M({id:"apps",name:"Applications",route:"/apps",icon:"\u229E",category:"Workspace",status:"active",description:"Kh\xE1m ph\xE1 v\xE0 m\u1EDF nhanh to\xE0n b\u1ED9 \u1EE9ng d\u1EE5ng AI trong h\u1EC7 sinh th\xE1i ZEROXAI"},()=>import("./c-RUVGG7AT.js").then(t=>t.appsModule)),bt=M({id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"\u{1F4CA}",category:"System",status:"active",description:"Theo d\xF5i CPU, RAM, GPU, th\u1EE9 t\u1EF1 module AI \u0111ang ch\u1EA1y v\xE0 model \u0111ang chi\u1EBFm t\xE0i nguy\xEAn"},()=>import("./c-7MIGOUBX.js").then(t=>t.systemStatusModule)),ft=M({id:"whisper",name:"Whisper Speech AI",route:"/Whisper",icon:"\u{1F399}\uFE0F",category:"Speech AI",status:"active",description:"B\xF3c b\u0103ng \xE2m thanh, d\u1ECBch thu\u1EADt v\xE0 xu\u1EA5t ph\u1EE5 \u0111\u1EC1 t\u1EF1 \u0111\u1ED9ng b\u1EB1ng m\xF4 h\xECnh OpenAI Whisper GPU."},()=>import("./c-7DJZ5S3Z.js").then(t=>t.whisperModule)),yt=M({id:"voxcpm",name:"VoxCPM Voice AI",route:"/VoxCPM",icon:"\u{1F50A}",category:"Speech AI",status:"active",description:"VoxCPM2 (2B) \u2014 30 ng\xF4n ng\u1EEF, Voice Design & Cloning, 48kHz WAV. Ch\u1EA1y tr\u1EF1c ti\u1EBFp trong trang."},()=>import("./c-ZOACLVLW.js").then(t=>t.voxcpmModule)),kt=M({id:"image",name:"Image Workspace",route:"/Image",icon:"\u{1F5BC}\uFE0F",category:"Vision AI",status:"active",description:"Ch\u1EC9nh s\u1EEDa v\xE0 n\xE2ng c\u1EA5p \u1EA3nh b\u1EB1ng AI theo d\u1EF1 \xE1n: \u1EA3nh ngu\u1ED3n b\xEAn tr\xE1i, k\u1EBFt qu\u1EA3 b\xEAn ph\u1EA3i."},()=>import("./c-4QFB7FTA.js").then(t=>t.imageModule)),xt=M({id:"genreport",name:"B\xE1o C\xE1o Ti\u1EBFn \u0110\u1ED9 (GenReport)",route:"/genreport",icon:"\u{1F4C4}",category:"Automation AI",status:"active",description:"T\u1EF1 \u0111\u1ED9ng sinh b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 k\u1EF9 thu\u1EADt chuy\xEAn s\xE2u b\u1EB1ng AI local (Ollama) v\xE0 xu\u1EA5t file Word (.docx) chu\u1EA9n doanh nghi\u1EC7p."},()=>import("./c-X5KZCKAT.js").then(t=>t.genreportModule)),wt=M({id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal",icon:"\u2696\uFE0F",category:"Legal AI",status:"active",description:"H\u1ECFi \u0111\xE1p ph\xE1p lu\u1EADt b\u1EB1ng AI \u2014 tr\u1EA3 l\u1EDDi c\xF3 c\u0103n c\u1EE9 \u0111i\u1EC1u lu\u1EADt, th\xE2n thi\u1EC7n v\xE0 \u0111\u1EA7y \u0111\u1EE7."},()=>import("./c-KMNJZD34.js").then(t=>t.legalModule)),It=M({id:"reviewingcv",name:"Reviewing CV",route:"/reviewingCV",icon:"\u{1F4C4}",category:"Career AI",status:"active",description:"Ch\u1EA5m CV theo tin tuy\u1EC3n d\u1EE5ng: \u0111i\u1EC3m ph\xF9 h\u1EE3p, ATS, \u0111\u1EC1 xu\u1EA5t s\u1EEDa t\u1EEBng d\xF2ng (b\u1ED9 quy t\u1EAFc ai-job-search)."},()=>import("./c-G2RL5AML.js").then(t=>t.reviewingcvModule)),$t=M({id:"accounting",name:"K\u1EBF to\xE1n AI",route:"/accounting",icon:"\u{1F9FE}",category:"Finance AI",status:"active",description:"K\xE9o th\u1EA3 ch\u1EE9ng t\u1EEB, ra l\u1EC7nh b\u1EB1ng ti\u1EBFng Vi\u1EC7t: AI \u0111\u1ECDc ho\xE1 \u0111\u01A1n, sao k\xEA, Excel, \u0111\u1ED1i so\xE1t, \u0111\u1ECBnh kho\u1EA3n \u0111\u1EC1 xu\u1EA5t v\xE0 xu\u1EA5t b\xE1o c\xE1o c\xF3 ki\u1EC3m ch\u1EE9ng."},()=>import("./c-LNK4OZBB.js").then(t=>t.accountingModule)),St=M({id:"video",name:"Video Workspace",route:"/video",icon:"\u{1F3AC}",category:"Video AI",status:"active",description:"T\u0103ng \u0111\u1ED9 ph\xE2n gi\u1EA3i, kh\u1EED nhi\u1EC5u, ph\u1EE5c h\u1ED3i video n\xE9n v\xE0 n\u1ED9i suy fps b\u1EB1ng REAL-Video-Enhancer tr\xEAn GPU ri\xEAng; c\xF3 x\u1EED l\xFD th\u1EED v\xE0 so s\xE1nh tr\u01B0\u1EDBc/sau."},()=>import("./c-7GU5BI5B.js").then(t=>t.videoModule)),At=M({id:"trading",name:"Trading AI",route:"/trading",icon:"\u{1F4C8}",category:"Finance AI",status:"active",description:"Tr\u1EE3 l\xFD giao d\u1ECBch v\u1EDBi 74 skill c\u1EE7a claude-trading-skills: b\u1ED1i c\u1EA3nh th\u1ECB tr\u01B0\u1EDDng, s\xE0ng l\u1ECDc c\u1ED5 phi\u1EBFu, k\u1EBF ho\u1EA1ch l\u1EC7nh, qu\u1EA3n tr\u1ECB r\u1EE7i ro, nh\u1EADt k\xFD giao d\u1ECBch \u2014 ch\u1EA1y AI local."},()=>import("./c-55P556PM.js").then(t=>t.tradingModule)),Mt=M({id:"worldview",name:"5 ph\xFAt chuy\u1EC7n th\u1EBF gi\u1EDBi",route:"/5-phut-chuyen-the-gioi",icon:"\u{1F30F}",category:"Thinking AI",status:"active",description:"C\xF3 m\u1ED9t v\u1EA5n \u0111\u1EC1 m\xE0 ch\u01B0a c\xF3 ch\xEDnh ki\u1EBFn? \u0110\u1ECDc 5 ph\xFAt: th\u1EBF gi\u1EDBi 30 ng\xE0y qua \u0111ang n\xF3i g\xEC (Reddit, Hacker News, Polymarket, b\xE1o ch\xED) v\xE0 m\u1ED9t g\xF3c nh\xECn nh\xE2n sinh quan m\u1EDBi, ti\u1EBFn b\u1ED9."},()=>import("./c-72JZLPKR.js").then(t=>t.worldviewModule)),Ct=M({id:"photo_studio",name:"Photo Studio",route:"/photo-studio",icon:"\u{1F4F7}",category:"Vision AI",status:"active",description:"Ch\u1EC9nh m\xE0u \u1EA3nh realtime, kh\xF4ng ph\xE1 hu\u1EF7 \u1EA3nh g\u1ED1c"},()=>import("./c-K6R6XAQH.js").then(t=>t.photoStudioModule)),Lt=M({id:"webdesigner",name:"Web Designer",route:"/web-designer",icon:"\u{1F3A8}",category:"Design AI",status:"active",description:"\u0110\u01B0a link m\u1ED9t trang web, AI quan s\xE1t v\xE0 d\u1EF1ng l\u1EA1i th\xE0nh HTML c\xF3 th\u1EC3 s\u1EEDa: \u1EA3nh ch\u1EE5p, font, m\xE0u, t\xE0i s\u1EA3n th\u1EADt, so s\xE1nh song song; xu\u1EA5t g\xF3i Next.js cho Claude Code."},()=>import("./c-RZV3LAOG.js").then(t=>t.webdesignerModule)),Tt=M({id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:"\u{1F916}",category:"AI Protocol",status:"active",description:"C\u1ED5ng m\u1EDF cho AI Agent & Bot m\u01B0\u1EE3n to\xE0n b\u1ED9 c\xF4ng c\u1EE5 mi\u1EC5n ph\xED 100% qua MCP Server, OpenAPI 3.1, llms.txt v\xE0 REST API"},()=>import("./c-BIFTQ5WG.js").then(t=>t.aiHubModule)),Pt=M({id:"admin",name:"Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"\u{1F6E1}\uFE0F",category:"Platform",status:"active",hidden:!0,description:"Dashboard theo d\xF5i, qu\u1EA3n l\xFD t\xE0i kho\u1EA3n v\xE0 quy\u1EC1n truy c\u1EADp"},()=>import("./c-DZFY72PD.js").then(t=>t.adminModule)),jt=M({id:"login",name:"T\xE0i kho\u1EA3n",route:"/login",icon:"\u{1F464}",category:"Platform",status:"active",hidden:!0,description:"\u0110\u0103ng nh\u1EADp qu\u1EA3n tr\u1ECB (kh\xF4ng b\u1EAFt bu\u1ED9c)"},()=>import("./c-KJV4IGA5.js").then(t=>t.authModule));function Bt(t){let e=()=>{var i;t.innerHTML=`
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
      </div>`;let s=t.querySelector("#macShortcutsOverlay"),a=()=>{t.innerHTML=""};(i=t.querySelector("#closeShortcutsBtn"))==null||i.addEventListener("click",a),s==null||s.addEventListener("click",o=>{o.target===s&&a()})};u.on("shortcuts:open",e)}function qt(){document.addEventListener("keydown",t=>{var i,o;let e=t.metaKey||t.ctrlKey,s=(((i=t.target)==null?void 0:i.tagName)||"").toLowerCase(),a=s==="input"||s==="textarea"||((o=t.target)==null?void 0:o.isContentEditable);if(e&&t.key.toLowerCase()==="k")t.preventDefault(),u.emit("spotlight:open");else if(e&&t.key==="\\")t.preventDefault(),l.toggleSidebar();else if(e&&!t.shiftKey&&t.key.toLowerCase()==="i")t.preventDefault(),l.toggleInspector();else if(e&&t.shiftKey&&t.key.toLowerCase()==="d")t.preventDefault(),l.toggleDock();else if(!e&&!a&&t.key==="?")t.preventDefault(),u.emit("shortcuts:open");else if(t.key==="Escape"){let p=document.getElementById("shortcutsModalMount");p&&p.innerHTML&&(p.innerHTML="")}})}var it,st=((it=new URL(import.meta.url).pathname.match(/^\/v\/([^/]+)\//))==null?void 0:it[1])||String(Date.now());async function Et(){var t;if(q.locked()){v.register(M({id:"screen_translator",name:"Screen Translator",route:"/screen-translator",icon:"\u{1F22F}",category:"Kh\xE1c",categoryId:"language",status:"active",description:"Ch\u1ECDn m\u1ED9t v\xF9ng m\xE0n h\xECnh, \u0111\u1ECDc ch\u1EEF v\xE0 d\u1ECBch."},()=>import(`/modules/screen_translator/screenTranslatorModule.js?v=${st}`).then(e=>e.screenTranslatorModule)));return}try{let e=await fetch("/api/modules");if(!e.ok)return;let{categories:s=[],modules:a=[]}=await e.json(),i=new Map(s.map(o=>[o.id,o.name]));v.categories=s;for(let o of a){let p=i.get(o.category)||"Kh\xE1c",r=v.getModuleById(o.id);if(r){r.category=p,r.categoryId=o.category;continue}if(!o.autoload||!((t=o.frontend)!=null&&t.path))continue;let S=M({id:o.id,name:o.name,route:o.route,icon:o.icon||"\u{1F9E9}",category:p,categoryId:o.category,status:"active",description:o.description||""},()=>import(`${o.frontend.path}?v=${st}`).then($=>$[o.frontend.export]));v.register(S)}}catch(e){console.warn("[modules] kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c manifest:",e)}}var F="sonxit_srv_notif_since";async function K(){try{let t=localStorage.getItem(F),e=await(await fetch(`/api/workspace/notifications?since=${t||"9000000000000000"}`)).json();if(!t){localStorage.setItem(F,String(e.now||Date.now()));return}let s=(e.notifications||[]).slice().reverse();if(!s.length)return;s.forEach(a=>l.addNotification({title:a.title,body:a.body,type:a.kind==="error"?"error":"success",route:a.conv_id?"/chat":null,conv:a.conv_id||null})),localStorage.setItem(F,String(Math.max(...s.map(a=>a.created_at||0)))),u.emit("toast:show",{message:s.length>1?`${s.length} th\xF4ng b\xE1o m\u1EDBi t\u1EEB ZEROXAI`:s[0].title,type:"info"}),x.refreshConversations()}catch{}}function Ht(){K(),setInterval(()=>{document.hidden||K()},6e4),document.addEventListener("visibilitychange",()=>{document.hidden||K()})}async function Rt(){console.log("[SONXIT] Booting macOS-inspired AI Workspace..."),new N,v.register(ot),v.register(ut),v.register(mt),v.register(gt),v.register(ht),v.register(vt),v.register(bt),v.register(ft),v.register(yt),v.register(kt),v.register(Ct),v.register(xt),v.register(wt),v.register(It),v.register(Tt),v.register(Pt),v.register(jt),window.moduleRegistry=v,await q.refresh(),q.features.accounting&&v.register($t),q.features.video&&v.register(St),q.features.trading&&v.register(At),q.features.worldview&&v.register(Mt),q.features.webdesigner&&v.register(Lt),G(),await Et(),x.loadAll().catch(()=>{}),u.on("auth:changed",()=>x.loadAll().catch(()=>{}));let t=document.getElementById("topNavMount"),e=document.getElementById("sidebarMount"),s=document.getElementById("workspaceMount"),a=document.getElementById("inspectorMount"),i=document.getElementById("dockMount"),o=document.getElementById("commandPaletteMount"),p=document.getElementById("notifCenterMount"),r=document.getElementById("shortcutsModalMount");t&&Q(t),e&&J(e),s&&Y(s),a&&tt(a),i&&et(i),o&&nt(o),p&&at(p),Ht(),r&&Bt(r),qt();let S=document.getElementById("workspaceContent");S&&b.init(S),window.addEventListener("monali:job_completed",y=>{let m=y.detail;l.addNotification({title:`${m.title} \u0111\xE3 ho\xE0n th\xE0nh`,body:"Nh\u1EA5n \u0111\u1EC3 m\u1EDF k\u1EBFt qu\u1EA3 t\xE1c v\u1EE5.",type:"success",route:m.route}),u.emit("toast:show",{message:`${m.title} \u0111\xE3 ho\xE0n th\xE0nh! Nh\u1EA5n \u0111\u1EC3 xem k\u1EBFt qu\u1EA3.`,type:"success",duration:8e3,onClick:()=>b.navigate(m.route)})}),"serviceWorker"in navigator&&location.protocol==="https:"&&addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));async function $(){try{let y=await fetch("/api/health");if(y.ok){let m=await y.json();X(m.gpu),l.setSystemHealth(m)}}catch{l.setSystemHealth({status:"connecting",device:"CPU"})}}$(),u.on("gpu:changed",$),setInterval(()=>{document.hidden||$()},3e4),document.addEventListener("visibilitychange",()=>{document.hidden||$()});async function L(){try{let y=await fetch("/api/system/monitor");y.ok&&l.setSystemMonitor(await y.json())}catch{}}setTimeout(L,1200),setInterval(()=>{document.hidden||L()},8e3),document.addEventListener("visibilitychange",()=>{document.hidden||L()});let h=y=>{var w,I,n,f;let m=(I=(w=y.target).closest)==null?void 0:I.call(w,"a[href], [data-route], [data-dock-route]"),c=m&&(m.getAttribute("data-route")||m.getAttribute("data-dock-route")||m.getAttribute("href"));c&&c.startsWith("/")&&((f=(n=v.getModuleByRoute(c))==null?void 0:n.preload)==null||f.call(n).catch(()=>{}))};document.addEventListener("pointerover",h,{passive:!0}),document.addEventListener("touchstart",h,{passive:!0}),console.log("[SONXIT] Workspace ready.")}document.addEventListener("DOMContentLoaded",Rt);
