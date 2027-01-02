import{a as j}from"./c-T7IPFF7B.js";import{a as I}from"./c-OYXBYBGY.js";import{a as _}from"./c-4KIUYI4S.js";import{a as g,b as k}from"./c-DJZV44X7.js";import{a as tt,b as et,c as nt,d as at}from"./c-EXE2CDWE.js";import{a as m}from"./c-2WLMTMHD.js";import{a as $}from"./c-UYIBINFJ.js";import{a as u,b as O}from"./c-G6TMIGHJ.js";var F=class{constructor(){this.container=document.createElement("div"),this.container.className="toast-container",document.body.appendChild(this.container),m.on("toast:show",e=>this.show(e))}show({message:e,type:a="info",duration:s=4e3,onClick:n=null}){let o=document.createElement("div");o.className=`toast ${a==="error"?"toast-error":""}`,n&&(o.style.cursor="pointer"),o.innerHTML=`<span>${e}</span>`,n&&o.addEventListener("click",()=>{try{n()}catch{}o.remove()}),this.container.appendChild(o),setTimeout(()=>{o.parentNode&&(o.style.opacity="0",o.style.transform="translateY(10px)",o.style.transition="all 0.3s ease",setTimeout(()=>o.remove(),300))},s)}};function ot(t){let e=null,a=()=>{let s=g.getState().systemHealth||{status:"ok",device:"CUDA"},n=s.status==="ok";if(e&&(e.status==="processing"||e.status==="queued")){let o=e.progress||10,d=e.message||"\u0110ang x\u1EED l\xFD...",r=e.module==="whisper"?"\u{1F399}\uFE0F":"\u{1F50A}";t.innerHTML=`
        <div class="status-pill status-pill-running" id="liveJobPill" style="cursor:pointer;" title="B\u1EA5m \u0111\u1EC3 m\u1EDF giao di\u1EC7n t\xE1c v\u1EE5 \u0111ang ch\u1EA1y">
          <span class="status-dot status-dot-active"></span>
          <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
            <div style="font-size:0.75rem; font-weight:800; color:var(--primary); display:flex; align-items:center; gap:0.35rem;">
              <span>${r} ${e.title}</span>
              <span class="pct-badge">${o}%</span>
            </div>
            <div style="font-size:0.68rem; color:var(--text-main); font-weight:500; text-overflow:ellipsis; overflow:hidden; max-width:260px; white-space:nowrap;">
              ${d}
            </div>
          </div>
        </div>
      `;let f=t.querySelector("#liveJobPill");f&&(f.onclick=()=>{window.router&&window.router.navigate(e.route)})}else{let o=n?`System Ready \xB7 ${s.device==="cpu"?"CPU":`${s.device.toUpperCase()} GPU`}`:"Connecting to AI Engine...";t.innerHTML=`
        <div class="status-pill">
          <span class="status-dot" style="${n?"":"background-color: var(--amber); box-shadow: 0 0 8px var(--amber);"}"></span>
          <span style="font-size:0.78rem; font-weight:600;">${o}</span>
        </div>
      `}};m.on("health:updated",a),j.subscribe(s=>{s.status==="processing"||s.status==="queued"?e=s:e&&e.id===s.id&&(e=null),a()}),a()}var z=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function st(t){var w,h,y,l,i,v,b;let a=/Mac|iPhone|iPad/i.test(navigator.platform||navigator.userAgent)?"\u2318":"Ctrl+";t.innerHTML=`
    <header class="mac-menubar" id="macMenubar" role="banner">
      <div class="mac-menu-left">
        <button type="button" class="mac-mobile-menu-btn" id="macMobMenuBtn" aria-label="M\u1EDF thanh \u0111i\u1EC1u h\u01B0\u1EDBng">
          ${u("menu",18,1.9)}
        </button>

        <div class="mac-menu-item" data-menu="sonxit">
          <button type="button" class="mac-brand-btn" aria-haspopup="true" aria-expanded="false">
            <span class="mac-brand-mark">${u("command",15,2.2)}</span>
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
              <button type="button" class="mac-dd-btn" data-act="new-chat"><span>Cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi</span><span class="mac-dd-kbd">${a}N</span></button>
              <button type="button" class="mac-dd-btn" data-act="new-project"><span>T\u1EA1o d\u1EF1 \xE1n m\u1EDBi</span></button>
              <button type="button" class="mac-dd-btn" data-act="open-files"><span>M\u1EDF T\u1EC7p & T\xE0i nguy\xEAn</span></button>
              <div class="mac-dd-sep"></div>
              <button type="button" class="mac-dd-btn" data-act="open-apps"><span>T\u1EA5t c\u1EA3 \u1EE9ng d\u1EE5ng AI</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="edit">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">Edit</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="spotlight"><span>T\xECm ki\u1EBFm nhanh (Spotlight)</span><span class="mac-dd-kbd">${a}K</span></button>
              <button type="button" class="mac-dd-btn" data-act="copy-url"><span>Sao ch\xE9p li\xEAn k\u1EBFt trang hi\u1EC7n t\u1EA1i</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="view">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">View</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="toggle-sidebar"><span>\u1EA8n / Hi\u1EC7n Thanh b\xEAn</span><span class="mac-dd-kbd">${a}\\</span></button>
              <button type="button" class="mac-dd-btn" data-act="toggle-inspector"><span>\u1EA8n / Hi\u1EC7n Inspector</span><span class="mac-dd-kbd">${a}I</span></button>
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
        <button type="button" class="mac-search-pill" id="macSpotlightBtn" title="T\xECm ki\u1EBFm nhanh (${a}K)">
          ${u("search",14,2)}
          <span>T\xECm ki\u1EBFm\u2026</span>
          <kbd>${a}K</kbd>
        </button>

        <div id="statusBadgeMount"></div>

        <button type="button" class="mac-icon-btn" id="macNotifBtn" title="Th\xF4ng b\xE1o & Ho\u1EA1t \u0111\u1ED9ng" aria-label="Th\xF4ng b\xE1o">
          ${u("bell",16,1.85)}
          <span class="mac-notif-dot" id="macNotifDot" style="display:none;"></span>
        </button>

        <button type="button" class="mac-icon-btn" id="macThemeBtn" title="Chuy\u1EC3n ch\u1EBF \u0111\u1ED9 S\xE1ng / T\u1ED1i" aria-label="\u0110\u1ED5i giao di\u1EC7n">
          ${u(g.getState().theme==="dark"?"sun":"moon",16,1.85)}
        </button>

        <button type="button" class="mac-icon-btn" id="macInspectorBtn" title="\u1EA8n / Hi\u1EC7n Inspector (${a}I)" aria-label="Inspector">
          ${u("inspector",16,1.85)}
        </button>

        <button type="button" class="mac-user-chip" id="macAiHubBtn" title="C\u1ED5ng cho AI & Bot m\u01B0\u1EE3n c\xF4ng c\u1EE5 mi\u1EC5n ph\xED 100% (MCP / OpenAPI / llms.txt)">
          <span class="mac-user-ava" style="background:rgba(16,185,129,0.16);color:var(--status-success);font-weight:700;">AI</span>
          <span class="mac-user-name">MCP &amp; API</span>
        </button>
      </div>
    </header>
  `,ot(t.querySelector("#statusBadgeMount"));let s=()=>{t.querySelectorAll(".mac-menu-item.open").forEach(c=>{var x;c.classList.remove("open"),(x=c.querySelector("button"))==null||x.setAttribute("aria-expanded","false")})};t.querySelectorAll(".mac-menu-item").forEach(c=>{let x=c.querySelector(":scope > button");x==null||x.addEventListener("click",M=>{M.stopPropagation();let T=c.classList.contains("open");s(),T||(c.classList.add("open"),x.setAttribute("aria-expanded","true"))})}),document.addEventListener("click",s);let n=async c=>{var x;if(s(),c==="spotlight")m.emit("spotlight:open");else if(c==="toggle-theme")g.toggleTheme();else if(c==="theme-light")g.setTheme("light");else if(c==="theme-dark")g.setTheme("dark");else if(c==="toggle-sidebar")g.toggleSidebar();else if(c==="toggle-inspector")g.toggleInspector();else if(c==="toggle-dock")g.toggleDock();else if(c==="open-files")k.navigate("/files");else if(c==="open-apps")k.navigate("/apps");else if(c==="new-chat")await I.createConversation({project_id:g.getState().activeProjectId}),k.navigate("/chat");else if(c==="new-project")k.navigate("/projects"),setTimeout(()=>m.emit("projects:open-new"),60);else if(c==="copy-url")(x=navigator.clipboard)==null||x.writeText(window.location.href).then(()=>{m.emit("toast:show",{message:"\u0110\xE3 sao ch\xE9p li\xEAn k\u1EBFt hi\u1EC7n t\u1EA1i",type:"success"})}).catch(()=>{});else if(c==="shortcuts")m.emit("shortcuts:open");else if(c==="about"){let M=g.getState().systemHealth;m.emit("toast:show",{message:`ZEROXAI \xB7 AI Tool Hub \xB7 Engine: ${M.status==="ok"?"S\u1EB5n s\xE0ng":"\u0110ang k\u1EBFt n\u1ED1i"} (${(M.device||"CPU").toUpperCase()})`,type:"info",duration:5e3})}};t.querySelectorAll("[data-act]").forEach(c=>{c.addEventListener("click",()=>n(c.dataset.act))}),t.querySelectorAll("[data-nav-go]").forEach(c=>{c.addEventListener("click",()=>{s(),k.navigate(c.dataset.navGo)})}),(w=t.querySelector("#macMobMenuBtn"))==null||w.addEventListener("click",()=>{g.setMobileSidebar(!g.getState().sidebarMobileOpen)}),(h=t.querySelector("#macSpotlightBtn"))==null||h.addEventListener("click",()=>m.emit("spotlight:open")),(y=t.querySelector("#macNotifBtn"))==null||y.addEventListener("click",c=>{c.stopPropagation(),m.emit("notif:toggle")}),(l=t.querySelector("#macThemeBtn"))==null||l.addEventListener("click",()=>g.toggleTheme()),(i=t.querySelector("#macInspectorBtn"))==null||i.addEventListener("click",()=>g.toggleInspector()),(v=t.querySelector("#macAiHubBtn"))==null||v.addEventListener("click",()=>k.navigate("/ai-hub")),(b=t.querySelector("#macActiveProjPill"))==null||b.addEventListener("click",()=>k.navigate("/projects"));let o=c=>{let x=$.getModuleByRoute(c),M=t.querySelector("#macBreadcrumb");M&&(!x||x.id==="catalog"?M.innerHTML='<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>HOME</b>':["chat","projects","files","apps"].includes(x.id)?M.innerHTML=`<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>${z(x.name.toUpperCase())}</b>`:["ai_hub","admin"].includes(x.id)?M.innerHTML=`<span>SYSTEM</span><span class="mac-breadcrumb-sep">/</span><b>${z(x.name)}</b>`:M.innerHTML=`<span>${z((x.category||"APPLICATIONS").toUpperCase())}</span><span class="mac-breadcrumb-sep">/</span><b>${z(x.name)}</b>`)},d=()=>{let c=t.querySelector("#macActiveProjPill");if(!c)return;let x=g.getState().activeProjectId,M=I.projects.find(T=>T.id===x);M?(c.style.display="inline-flex",c.innerHTML=`${u("projects",12,2)} <span>${z(M.name)}</span>`):c.style.display="none"},r=c=>{let x=t.querySelector("#macThemeBtn");x&&(x.innerHTML=u(c==="dark"?"sun":"moon",16,1.85))},f=c=>{var x;(x=t.querySelector("#macInspectorBtn"))==null||x.classList.toggle("active",!!c)},S=()=>{let c=(g.getState().notifications||[]).some(M=>!M.read),x=t.querySelector("#macNotifDot");x&&(x.style.display=c?"":"none")};m.on("route:changed",o),m.on("theme:changed",r),m.on("inspector:toggle",f),m.on("notifications:changed",S),m.on("project:active",d),m.on("workspace:updated",d),o(k.getCurrentRoute()),f(g.getState().inspectorOpen),S(),d()}document.addEventListener("click",t=>{let e=t.target.closest("a[data-link]");!e||t.ctrlKey||t.metaKey||t.shiftKey||t.button!==0||(t.preventDefault(),k.navigate(e.dataset.link||e.getAttribute("href")))});var W=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),kt=new Set(["catalog","chat","studio","projects","files","apps","system","ai_hub","admin","login"]);function $t(t){let e=$.categories||[],a=$.getAllModules().filter(n=>!n.hidden&&!kt.has(n.id)&&t(n)),s=new Map(e.map(n=>[n.id,{id:n.id,name:n.name,items:[]}]));for(let n of a)(s.get(n.categoryId)||s.get("other")||s.set("other",{id:"other",name:"Kh\xE1c",items:[]}).get("other")).items.push(n);return[...s.values()].filter(n=>n.items.length)}function it(t){let e="",a=()=>{let d=new Set(g.getWorkingModuleIds?g.getWorkingModuleIds():g.getState().activeWorkingModules||[]);for(let r of j.jobs.values())(r.status==="processing"||r.status==="queued")&&r.module&&d.add(r.module);return d},s=()=>{var T,p,P;let d=g.getState(),r=String(k.getCurrentRoute()||"/").toLowerCase(),f=a(),S=[{id:"catalog",name:"Home",route:"/",icon:"home"},{id:"chat",name:"AI Assistant",route:"/chat",icon:"chat",badge:I.conversations.length||""},{id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"grid"},{id:"projects",name:"Projects",route:"/projects",icon:"projects",badge:I.projects.length||""},{id:"files",name:"Files & Assets",route:"/files",icon:"files",badge:I.files.length||""}],w=[{id:"ai_hub",name:"AI & Bot (MCP/API)",route:"/ai-hub",icon:"ai_hub"},{id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"activity"},{id:"admin",name:"Th\u1ED1ng k\xEA & Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"admin"},{id:"login",name:(T=window.authStore)!=null&&T.signedIn?"T\xE0i kho\u1EA3n":"\u0110\u0103ng nh\u1EADp admin",route:"/login",icon:"admin"}],h=e.trim().toLowerCase(),y=q=>!h||q.name.toLowerCase().includes(h)||(q.category||"").toLowerCase().includes(h),l='<span class="mac-working-dots" title="AI \u0111ang l\xE0m vi\u1EC7c" aria-label="\u0110ang l\xE0m vi\u1EC7c"><i></i><i></i><i></i></span>',i=(q,E,D=!1)=>`
        <li>
          <button type="button" class="mac-nav-btn ${q.route.toLowerCase()===r?"active":""}" data-route="${W(q.route)}" title="${W(q.name)}">
            <span class="mac-nav-ic">${E}</span>
            <span class="mac-nav-label">${W(q.name)}</span>
            ${D?l:q.badge?`<span class="mac-nav-badge">${q.badge}</span>`:""}
          </button>
        </li>`,v=S.filter(y),b=$t(y),c=b.reduce((q,E)=>q+E.items.length,0),x=w.filter(y);t.innerHTML=`
      <aside class="mac-sidebar ${d.sidebarCollapsed?"collapsed":""} ${d.sidebarMobileOpen?"mobile-open":""}" id="appSidebar" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng ch\xEDnh">
        <div class="mac-sidebar-top">
          <div class="mac-sidebar-search-wrap">
            ${u("search",13,2)}
            <input type="search" class="mac-sidebar-search" id="sidebarFilterInput" placeholder="L\u1ECDc nhanh\u2026" value="${W(e)}" aria-label="L\u1ECDc \u0111i\u1EC1u h\u01B0\u1EDBng" />
          </div>
          <button type="button" class="mac-icon-btn" id="sidebarCollapseBtn" title="${d.sidebarCollapsed?"M\u1EDF r\u1ED9ng thanh b\xEAn":"Thu g\u1ECDn thanh b\xEAn"}">
            ${u("sidebar",16,1.85)}
          </button>
        </div>

        <nav class="mac-sidebar-nav">
          ${v.length?`
            <section class="mac-nav-group box-ws">
              <div class="mac-nav-group-label"><span>Workspace</span></div>
              <ul class="mac-nav-list">
                ${v.map(q=>i(q,u(q.icon,16,1.85),q.id==="chat"&&f.has("chat"))).join("")}
              </ul>
            </section>`:""}

          ${b.length?`
            <section class="mac-nav-group box-apps">
              <div class="mac-nav-group-label">
                <span>Applications</span>
                <span class="mac-nav-count">${c}</span>
              </div>
              ${b.map(q=>`
              <div class="mac-tree">
                <div class="mac-tree-cat">${u("projects",14,1.9)}<span>${W(q.name)}</span></div>
                <ul class="mac-nav-list mac-tree-list">
                  ${q.items.map(E=>i(E,O(E,16,1.85),f.has(E.id))).join("")}
                </ul>
              </div>`).join("")}
            </section>`:""}

          ${x.length?`
            <section class="mac-nav-group box-sys">
              <div class="mac-nav-group-label"><span>System</span></div>
              <ul class="mac-nav-list">
                ${x.map(q=>i(q,u(q.icon,16,1.85))).join("")}
              </ul>
            </section>`:""}
        </nav>

        <div class="mac-sidebar-footer">
          <span class="mac-sidebar-footer-text">ZEROXAI \xB7 buitienthanhdev</span>
          <span class="mac-nav-badge">${(((p=d.systemHealth)==null?void 0:p.device)||"CPU").toUpperCase()}</span>
        </div>
      </aside>
    `,t.querySelectorAll(".mac-nav-btn[data-route]").forEach(q=>{q.addEventListener("click",()=>k.navigate(q.dataset.route))}),(P=t.querySelector("#sidebarCollapseBtn"))==null||P.addEventListener("click",()=>{window.innerWidth<=768?g.setMobileSidebar(!1):g.toggleSidebar()});let M=t.querySelector("#sidebarFilterInput");M&&M.addEventListener("input",q=>{e=q.target.value;let E=M.selectionStart;s();let D=t.querySelector("#sidebarFilterInput");D&&(D.focus(),D.setSelectionRange(E,E))})},n=document.getElementById("sidebarBackdrop");n==null||n.addEventListener("click",()=>g.setMobileSidebar(!1));let o=d=>{var r;n==null||n.classList.toggle("open",!!d),(r=t.querySelector("#appSidebar"))==null||r.classList.toggle("mobile-open",!!d)};m.on("route:changed",s),m.on("sidebar:toggle",s),m.on("sidebar:mobile",o),m.on("auth:changed",s),m.on("workspace:updated",s),m.on("health:updated",s),m.on("working:changed",s),j.subscribe(s),s()}function rt(t){t.innerHTML=`
    <main class="workspace-container" id="mainWorkspaceViewport">
      <div class="workspace-content" id="workspaceContent">
        <!-- Dynamic Module Page Mounted Here -->
      </div>
    </main>
  `}var C=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function St(t){return t?t<1024?`${t} B`:t<1048576?`${(t/1024).toFixed(1)} KB`:`${(t/1048576).toFixed(1)} MB`:"0 B"}function ct(t){let e=[],a=0,s=async()=>{let o=Date.now();if(!(o-a<3e3)){a=o;try{let d=await fetch("/api/ai/context");d.ok&&(e=((await d.json()).context_entries||[]).slice(0,5),n())}catch{}}},n=()=>{var y,l;let o=g.getState();if(!o.inspectorOpen){let i=t.querySelector("#macInspector");i?i.classList.add("closed"):t.innerHTML='<aside class="mac-inspector closed" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh"></aside>';return}let d=$.getModuleByRoute(k.getCurrentRoute()),r=o.systemHealth||{},f=Array.from(j.jobs.values()).slice(-5).reverse(),S=I.projects.find(i=>i.id===o.activeProjectId),w=o.inspectorContext,h="";if(w&&w.type==="file"&&w.file){let i=w.file;h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Thu\u1ED9c t\xEDnh t\u1EC7p</div>
          <div class="mac-insp-card">
            ${i.kind==="image"?`<img src="${C(i.url)}" alt="${C(i.name)}" style="width:100%;border-radius:8px;margin-bottom:10px;max-height:180px;object-fit:contain;background:var(--bg-app);" />`:""}
            <div style="font-weight:600;word-break:break-word;margin-bottom:8px;">${C(i.name)}</div>
            <div class="mac-insp-kv"><span>Lo\u1EA1i</span><b>${C(i.kind)}</b></div>
            <div class="mac-insp-kv"><span>K\xEDch th\u01B0\u1EDBc</span><b>${St(i.size)}</b></div>
            <div class="mac-insp-kv"><span>Ngu\u1ED3n</span><b>${C(i.source||"Upload")}</b></div>
            <div class="mac-insp-kv"><span>Ch\u1EE7 s\u1EDF h\u1EEFu</span><b>${C(i.owner||"\u2014")}</b></div>
          </div>
          <div style="display:flex;gap:8px;">
            <a class="btn btn-primary btn-sm" style="flex:1;justify-content:center;" href="${C(i.url)}?download=1" download="${C(i.name)}">${u("download",14,2)} T\u1EA3i xu\u1ED1ng</a>
            <a class="btn btn-secondary btn-sm" href="${C(i.url)}" target="_blank" rel="noopener">${u("eye",14,2)} M\u1EDF</a>
          </div>
        </div>
      `}else if(d&&!["catalog","chat","projects","files","apps","login","admin"].includes(d.id)){let i=g.isFavorite(d.id);h=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Th\xF4ng tin \u1EE9ng d\u1EE5ng</div>
          <div class="mac-insp-card">
            <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${C(d.name)}</div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px;">${C(d.description||"")}</div>
            <div class="mac-insp-kv"><span>Danh m\u1EE5c</span><b>${C(d.category||"AI Tool")}</b></div>
            <div class="mac-insp-kv"><span>\u0110\u01B0\u1EDDng d\u1EABn</span><code>${C(d.route)}</code></div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="inspFavBtn" style="width:100%;justify-content:center;">
            ${u("star",14,2)} ${i?"B\u1ECF ghim kh\u1ECFi Favorites":"Ghim v\xE0o Favorites"}
          </button>
        </div>
      `}h+=`
      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n</div>
        <div class="mac-insp-card">
          ${S?`
            <div style="font-weight:600;margin-bottom:4px;">${C(S.name)}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">${C(S.description||"Ch\u01B0a c\xF3 m\xF4 t\u1EA3")}</div>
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
          <div class="mac-insp-kv"><span>Thi\u1EBFt b\u1ECB</span><b>${C((r.device||"CPU").toUpperCase())}</b></div>
          <div class="mac-insp-kv"><span>Ollama Models</span><b>${I.ollamaModels.length}</b></div>
        </div>
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh AI li\xEAn k\u1EBFt (Context Bus)</div>
        ${e.length?e.map((i,v)=>`
          <div class="mac-insp-card" style="margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12px;">
              <span>${C(i.tool)}</span>
              <span class="mac-nav-badge">${C(i.module||"ai")}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${C(i.summary||"")}</div>
            <button type="button" class="btn btn-secondary btn-sm" data-handoff-idx="${v}" style="margin-top:6px;width:100%;justify-content:center;font-size:11.5px;">
              Ti\u1EBFp t\u1EE5c v\u1EDBi ZEROXAI \u2192
            </button>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);font-size:12px;">K\u1EBFt qu\u1EA3 t\u1EEB Whisper, Legal, Image, GenReport\u2026 s\u1EBD t\u1EF1 \u0111\u1ED9ng li\xEAn k\u1EBFt t\u1EA1i \u0111\xE2y.</div>'}
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">T\xE1c v\u1EE5 g\u1EA7n \u0111\xE2y</div>
        ${f.length?f.map(i=>`
          <div class="mac-insp-card" style="cursor:pointer;" data-insp-nav="${C(i.route||"/")}">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12.5px;">
              <span>${C(i.title||i.module)}</span>
              <span style="color:${i.status==="completed"?"var(--status-success)":i.status==="failed"?"var(--status-error)":"var(--accent-primary)"};">${C(i.status)}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${C(i.message||"")}</div>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 ch\u1EA1y n\u1EC1n.</div>'}
      </div>
    `,t.innerHTML=`
      <aside class="mac-inspector ${o.inspectorOpen?"":"closed"}" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh">
        <div class="mac-insp-head">
          <span>Inspector</span>
          <button type="button" class="mac-icon-btn" id="inspCloseBtn" title="\u0110\xF3ng Inspector" aria-label="\u0110\xF3ng Inspector">
            ${u("x",15,2)}
          </button>
        </div>
        <div class="mac-insp-body">
          ${h}
        </div>
      </aside>
    `,(y=t.querySelector("#inspCloseBtn"))==null||y.addEventListener("click",()=>g.toggleInspector(!1)),(l=t.querySelector("#inspFavBtn"))==null||l.addEventListener("click",()=>{d&&g.toggleFavorite(d.id)}),t.querySelectorAll("[data-insp-nav]").forEach(i=>{i.addEventListener("click",()=>k.navigate(i.dataset.inspNav))}),t.querySelectorAll("[data-handoff-idx]").forEach(i=>{i.addEventListener("click",()=>{let v=e[Number(i.dataset.handoffIdx)];if(!v)return;let b=(v.artifacts||[]).filter(c=>c&&c.url);I.pendingPrompt={content:`D\u1EF1a v\xE0o k\u1EBFt qu\u1EA3 v\u1EEBa th\u1EF1c hi\u1EC7n t\u1EEB c\xF4ng c\u1EE5 \`${v.tool}\` (${v.summary||""}), h\xE3y ph\xE2n t\xEDch ti\u1EBFp v\xE0 \u0111\u1EC1 xu\u1EA5t b\u01B0\u1EDBc ti\u1EBFp theo.`,attachments:b,project_id:g.getState().activeProjectId||null},k.navigate("/chat")})})};m.on("inspector:toggle",o=>{n(),o&&s()}),m.on("inspector:context",n),m.on("route:changed",()=>{g.state.inspectorContext=null,n()}),m.on("health:updated",n),m.on("favorites:changed",n),m.on("project:active",n),m.on("workspace:updated",n),j.subscribe(n),n()}var Q=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function dt(t){let e=()=>{var w;let a=g.getState(),s=String(k.getCurrentRoute()||"/").toLowerCase();(w=document.getElementById("sonxitShell"))==null||w.classList.toggle("sonxit-dock-hidden",!a.dockVisible);let n=new Set(Array.from(j.jobs.values()).filter(h=>h.status==="processing"||h.status==="queued").map(h=>h.module)),o=[{id:"catalog",name:"Home",route:"/",icon:u("home",20,1.85)},{id:"chat",name:"AI Assistant",route:"/chat",icon:u("chat",20,1.85)},{id:"projects",name:"Projects",route:"/projects",icon:u("projects",20,1.85)},{id:"files",name:"Files",route:"/files",icon:u("files",20,1.85)}],d=a.favorites.slice(0,4).map(h=>$.getModuleById(h)).filter(h=>h&&!h.hidden).map(h=>({id:h.id,name:h.name,route:h.route,icon:O(h,20,1.85)})),r=[{id:"apps",name:"Applications",route:"/apps",icon:u("apps",20,1.85)},{id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:u("ai_hub",20,1.85)}],f=h=>{let y=h.route.toLowerCase()===s,l=n.has(h.id);return`
        <button type="button" class="mac-dock-item ${y?"active":""} ${l?"running":""}" data-dock-route="${Q(h.route)}" aria-label="${Q(h.name)}">
          ${h.icon}
          <span class="mac-dock-tip">${Q(h.name)}</span>
        </button>`},S=[{name:"Home",route:"/",icon:"home"},{name:"AI Chat",route:"/chat",icon:"chat"},{name:"Projects",route:"/projects",icon:"projects"},{name:"Files",route:"/files",icon:"files"},{name:"Apps",route:"/apps",icon:"apps"}];t.innerHTML=`
      <nav class="mac-dock" aria-label="Application Dock">
        ${o.map(f).join("")}
        ${d.length?'<span class="mac-dock-sep" aria-hidden="true"></span>'+d.map(f).join(""):""}
        <span class="mac-dock-sep" aria-hidden="true"></span>
        ${r.map(f).join("")}
      </nav>

      <nav class="mac-mobile-tabs" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng di \u0111\u1ED9ng">
        ${S.map(h=>`
          <button type="button" class="mac-mob-tab ${h.route.toLowerCase()===s?"active":""}" data-dock-route="${h.route}">
            ${u(h.icon,19,1.9)}
            <span>${h.name}</span>
          </button>`).join("")}
      </nav>
    `,t.querySelectorAll("[data-dock-route]").forEach(h=>{h.addEventListener("click",()=>k.navigate(h.dataset.dockRoute))})};m.on("route:changed",e),m.on("dock:toggle",e),m.on("favorites:changed",e),j.subscribe(e),e()}var V=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function lt(t){let e=!1,a="",s=0,n=[];t.innerHTML=`
    <div class="mac-cmd-overlay" id="macCmdOverlay" role="dialog" aria-modal="true" aria-label="Spotlight Command Palette">
      <div class="mac-cmd-box">
        <div class="mac-cmd-input-row">
          ${u("search",18,2)}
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
  `;let o=t.querySelector("#macCmdOverlay"),d=t.querySelector("#macCmdInput"),r=t.querySelector("#macCmdResults"),f=()=>{let l=a.trim().toLowerCase(),i=[];$.getAllModules().filter(c=>!c.hidden).forEach(c=>{let x=`${c.name} ${c.category||""} ${c.description||""} ${c.route}`.toLowerCase();(!l||x.includes(l))&&i.push({group:"Applications",label:c.name,meta:c.category||"Workspace",icon:O(c,16,1.85),run:()=>k.navigate(c.route)})}),I.projects.forEach(c=>{(!l||`${c.name} ${c.description||""}`.toLowerCase().includes(l))&&i.push({group:"Projects",label:c.name,meta:"Project",icon:u("projects",16,1.85),run:()=>{g.setActiveProject(c.id),k.navigate("/projects")}})}),I.conversations.forEach(c=>{(!l||(c.title||"").toLowerCase().includes(l))&&i.push({group:"Conversations",label:c.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n",meta:`${(c.messages||[]).length} tin nh\u1EAFn`,icon:u("chat",16,1.85),run:()=>{sessionStorage.setItem("sonxit_open_conv",c.id),k.navigate("/chat")}})}),I.files.forEach(c=>{(!l||(c.name||"").toLowerCase().includes(l))&&i.push({group:"Files",label:c.name,meta:c.kind||"file",icon:u("file",16,1.85),run:()=>{g.setInspectorContext({type:"file",file:c}),g.toggleInspector(!0),k.navigate("/files")}})}),[{label:"B\u1EAFt \u0111\u1EA7u cu\u1ED9c tr\xF2 chuy\u1EC7n AI m\u1EDBi",meta:"Command",icon:u("plus",16,2),run:async()=>{await I.createConversation({}),k.navigate("/chat")}},{label:"M\u1EDF C\u1ED5ng AI & Bot (MCP \xB7 OpenAPI \xB7 /v1 SDK)",meta:"AI Protocol",icon:u("ai_hub",16,1.85),run:()=>k.navigate("/ai-hub")},{label:"Sao ch\xE9p \u0111\u1ECBa ch\u1EC9 MCP Server (/mcp)",meta:"Copy URL",icon:u("copy",16,1.85),run:()=>{var c;return(c=navigator.clipboard)==null?void 0:c.writeText(`${location.origin}/mcp`).then(()=>m.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/mcp`,type:"success"}))}},{label:"Sao ch\xE9p OpenAI SDK Base URL (/v1)",meta:"Copy URL",icon:u("copy",16,1.85),run:()=>{var c;return(c=navigator.clipboard)==null?void 0:c.writeText(`${location.origin}/v1`).then(()=>m.emit("toast:show",{message:`\u0110\xE3 sao ch\xE9p: ${location.origin}/v1`,type:"success"}))}},{label:"M\u1EDF Agent Studio (Multi-Agent DAG)",meta:"Workspace",icon:u("workflow",16,1.85),run:()=>k.navigate("/agent-studio")},{label:"T\u1EA1o d\u1EF1 \xE1n m\u1EDBi",meta:"Command",icon:u("projects",16,1.85),run:()=>{k.navigate("/projects"),setTimeout(()=>m.emit("projects:open-new"),60)}},{label:"Chuy\u1EC3n giao di\u1EC7n S\xE1ng / T\u1ED1i",meta:"View",icon:u("sun",16,1.85),run:()=>g.toggleTheme()},{label:"\u1EA8n / Hi\u1EC7n Thanh b\xEAn (Sidebar)",meta:"View",icon:u("sidebar",16,1.85),run:()=>g.toggleSidebar()},{label:"\u1EA8n / Hi\u1EC7n Inspector",meta:"View",icon:u("inspector",16,1.85),run:()=>g.toggleInspector()}].forEach(c=>{(!l||c.label.toLowerCase().includes(l))&&i.push({group:"Commands",...c})}),l&&i.push({group:"ZEROXAI",label:`H\u1ECFi ZEROXAI: "${a.trim()}"`,meta:"Run AI",icon:u("spark",16,1.9),run:()=>{I.pendingPrompt={content:a.trim(),attachments:[]},k.navigate("/chat")}}),n=i.slice(0,18),s>=n.length&&(s=0)},S=()=>{if(f(),!n.length){r.innerHTML='<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">Kh\xF4ng t\xECm th\u1EA5y k\u1EBFt qu\u1EA3 ph\xF9 h\u1EE3p.</div>';return}let l="",i="";n.forEach((v,b)=>{v.group!==i&&(l+=`<div class="mac-cmd-group">${V(v.group)}</div>`,i=v.group),l+=`
        <button type="button" class="mac-cmd-row ${b===s?"selected":""}" data-idx="${b}">
          <span style="display:inline-flex;color:var(--text-secondary);">${v.icon}</span>
          <span>${V(v.label)}</span>
          <small>${V(v.meta)}</small>
        </button>`}),r.innerHTML=l,r.querySelectorAll(".mac-cmd-row").forEach(v=>{v.addEventListener("click",()=>y(Number(v.dataset.idx)))})},w=()=>{e=!0,a="",s=0,d.value="",o.classList.add("open"),S(),requestAnimationFrame(()=>d.focus())},h=()=>{e=!1,o.classList.remove("open")},y=l=>{let i=n[l];i&&(h(),Promise.resolve(i.run()).catch(()=>{}))};d.addEventListener("input",()=>{a=d.value,s=0,S()}),d.addEventListener("keydown",l=>{l.key==="ArrowDown"?(l.preventDefault(),s=(s+1)%Math.max(n.length,1),S()):l.key==="ArrowUp"?(l.preventDefault(),s=(s-1+Math.max(n.length,1))%Math.max(n.length,1),S()):l.key==="Enter"?(l.preventDefault(),y(s)):l.key==="Escape"&&(l.preventDefault(),h())}),o.addEventListener("click",l=>{l.target===o&&h()}),m.on("spotlight:open",()=>e?h():w())}var N=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function Mt(t){let e=Math.max(1,Math.floor((Date.now()-(t||Date.now()))/1e3));return e<60?`${e}s tr\u01B0\u1EDBc`:e<3600?`${Math.floor(e/60)}p tr\u01B0\u1EDBc`:e<86400?`${Math.floor(e/3600)}g tr\u01B0\u1EDBc`:new Date(t).toLocaleDateString("vi-VN")}function pt(t){let e=!1,a=()=>{var o,d;let s=g.getState().notifications||[],n=Array.from(j.jobs.values()).filter(r=>r.status==="processing"||r.status==="queued");t.innerHTML=`
      <div class="mac-notif-panel ${e?"open":""}" id="macNotifPanel" role="dialog" aria-label="Trung t\xE2m th\xF4ng b\xE1o">
        <div class="mac-notif-head">
          <span>Th\xF4ng b\xE1o & Ho\u1EA1t \u0111\u1ED9ng</span>
          <div style="display:flex;gap:6px;">
            ${s.some(r=>!r.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifMarkAll" style="padding:3px 8px;font-size:11.5px;">\u0110\xE3 \u0111\u1ECDc h\u1EBFt</button>':""}
            ${s.some(r=>r.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifClearRead" style="padding:3px 8px;font-size:11.5px;">X\xF3a \u0111\xE3 \u0111\u1ECDc</button>':""}
          </div>
        </div>
        <div class="mac-notif-list">
          ${n.map(r=>`
            <div class="mac-notif-item unread" data-notif-route="${N(r.route||"/")}">
              <div style="display:flex;justify-content:space-between;font-weight:600;font-size:12.5px;">
                <span>\u0110ang ch\u1EA1y: ${N(r.title||r.module)}</span>
                <span style="color:var(--accent-primary);">${r.progress||0}%</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${N(r.message||"\u0110ang x\u1EED l\xFD\u2026")}</div>
            </div>`).join("")}

          ${s.length?s.map(r=>`
            <div class="mac-notif-item ${r.read?"":"unread"}" data-notif-id="${N(r.id)}" data-notif-route="${N(r.route||"")}" data-notif-conv="${N(r.conv||"")}">
              <div style="display:flex;justify-content:space-between;gap:8px;font-weight:600;font-size:12.5px;">
                <span>${N(r.title)}</span>
                <small style="color:var(--text-muted);font-weight:400;">${Mt(r.created_at)}</small>
              </div>
              ${r.body?`<div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${N(r.body)}</div>`:""}
            </div>`).join(""):n.length?"":`
              <div style="padding:28px 16px;text-align:center;color:var(--text-muted);font-size:12.5px;">
                <div style="margin-bottom:6px;opacity:0.6;">${u("bell",22,1.6)}</div>
                Ch\u01B0a c\xF3 th\xF4ng b\xE1o n\xE0o.
              </div>`}
        </div>
      </div>
    `,(o=t.querySelector("#notifMarkAll"))==null||o.addEventListener("click",r=>{r.stopPropagation(),g.markAllNotificationsRead()}),(d=t.querySelector("#notifClearRead"))==null||d.addEventListener("click",r=>{r.stopPropagation(),g.clearReadNotifications()}),t.querySelectorAll(".mac-notif-item").forEach(r=>{r.addEventListener("click",()=>{r.dataset.notifId&&g.markNotificationRead(r.dataset.notifId),r.dataset.notifConv&&sessionStorage.setItem("sonxit_open_conv",r.dataset.notifConv),r.dataset.notifRoute&&k.navigate(r.dataset.notifRoute),e=!1,a()})})};m.on("notif:toggle",()=>{e=!e,a()}),m.on("notifications:changed",a),j.subscribe(a),document.addEventListener("click",s=>{e&&!t.contains(s.target)&&!s.target.closest("#macNotifBtn")&&(e=!1,a())}),a()}var vt="/api/qr-scanner",bt="pm_qr_fab_pos",K="pm_qr_fab_hidden",ft="pm_qr_auto_open",ut="pm_qr_history_v1",B=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),G=t=>typeof t=="string"&&/^https?:\/\//i.test(t),R=(t,e="info")=>m.emit("toast:show",{message:t,type:e}),qt=`
.qrf-fab{position:fixed;z-index:9200;width:50px;height:50px;border-radius:var(--radius-full);border:1px solid var(--border-primary);background:var(--bg-dock);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);color:var(--accent-primary);box-shadow:var(--shadow-dock);display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none;touch-action:none;transition:transform var(--transition-fast),background var(--transition-fast),border-color var(--transition-fast),box-shadow var(--transition-fast)}
.qrf-fab:hover{background:var(--bg-surface);border-color:var(--border-accent);transform:translateY(-1px) scale(1.04);box-shadow:var(--shadow-md),0 0 0 5px var(--accent-tint)}
.qrf-fab:active{transform:scale(.96)}
.qrf-fab.hidden{display:none!important}
.qrf-fab-tip{position:fixed;z-index:9201;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-primary);border-radius:var(--radius-sm);padding:6px 10px;font-size:12px;font-weight:500;white-space:nowrap;pointer-events:none;box-shadow:var(--shadow-md)}
.qrf-menu{position:fixed;z-index:9400;min-width:236px;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-primary);border-radius:var(--radius-md);padding:6px;box-shadow:var(--shadow-lg);display:flex;flex-direction:column;gap:2px}
.qrf-menu button{border:0;background:transparent;color:var(--text-primary);text-align:left;padding:8px 10px;border-radius:var(--radius-xs);font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;display:flex;align-items:center;gap:8px;transition:background var(--transition-fast),color var(--transition-fast)}
.qrf-menu button:hover{background:var(--bg-hover);color:var(--accent-primary)}
.qrf-menu button svg{flex:none;color:var(--text-secondary)}
.qrf-menu button:hover svg{color:var(--accent-primary)}
.qrf-menu hr{border:0;border-top:1px solid var(--border-subtle);margin:4px 6px}
.qrf-overlay{position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;cursor:crosshair;user-select:none;touch-action:none}
.qrf-overlay img{max-width:100vw;max-height:100vh;display:block;pointer-events:none}
.qrf-img-wrap{position:relative;line-height:0;overflow:hidden;border-radius:var(--radius-xs);box-shadow:var(--shadow-lg)}
.qrf-top-bar{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:9505;display:flex;align-items:center;gap:10px;background:var(--bg-glass);color:var(--text-primary);border:1px solid var(--border-primary);border-radius:var(--radius-full);padding:6px 10px 6px 14px;font-size:12.5px;font-weight:500;box-shadow:var(--shadow-lg);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.qrf-top-bar button{border:1px solid var(--border-primary);background:var(--bg-surface);color:var(--text-primary);border-radius:var(--radius-full);padding:4px 11px;font:inherit;font-size:12px;font-weight:500;cursor:pointer;transition:all var(--transition-fast)}
.qrf-top-bar button:hover{border-color:var(--accent-primary);color:var(--accent-primary)}
.qrf-sel{position:absolute;border:2px solid var(--accent-primary);box-shadow:0 0 0 9999px rgba(0,0,0,.55);pointer-events:none;z-index:2}
.qrf-sel-dim{position:absolute;top:-24px;left:0;background:var(--bg-surface);color:var(--accent-primary);border:1px solid var(--border-accent);font-size:11px;font-weight:600;padding:2px 7px;border-radius:var(--radius-xs);white-space:nowrap;line-height:1.3;box-shadow:var(--shadow-xs)}
.qrf-modal-bg{position:fixed;inset:0;z-index:9600;background:rgba(0,0,0,.42);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}
.qrf-modal{width:min(520px,100%);background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-primary);border-radius:var(--radius-lg);padding:20px;box-shadow:var(--shadow-lg);display:flex;flex-direction:column;gap:12px}
.qrf-mhead{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--border-subtle)}
.qrf-mhead strong{font-size:15px;font-weight:600}
.qrf-badge{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:var(--radius-full);background:var(--accent-tint);color:var(--accent-primary)}
.qrf-badge.ok{background:var(--status-success-tint);color:var(--status-success)}
.qrf-badge.warn{background:var(--status-warning-tint);color:var(--status-warning)}
.qrf-badge.bad{background:var(--status-error-tint);color:var(--status-error)}
.qrf-card{background:var(--bg-surface-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.qrf-url{font-family:var(--font-mono);font-size:12.5px;line-height:1.5;word-break:break-all;color:var(--text-primary);background:var(--bg-input);padding:8px 10px;border-radius:var(--radius-sm);border:1px solid var(--border-primary)}
.qrf-note{font-size:12px;line-height:1.45;padding:7px 10px;border-radius:var(--radius-sm);background:var(--status-warning-tint);color:var(--status-warning)}
.qrf-note.bad{background:var(--status-error-tint);color:var(--status-error)}
.qrf-note.ok{background:var(--status-success-tint);color:var(--status-success);font-weight:500}
.qrf-btns{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.qrf-auto{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-secondary);cursor:pointer}
.qrf-auto input{accent-color:var(--accent-primary);cursor:pointer}
`;function It(){try{let t=JSON.parse(localStorage.getItem(bt)||"null");if(t&&typeof t.left=="number"&&typeof t.top=="number")return t}catch{}return null}function At(t,e){try{localStorage.setItem(bt,JSON.stringify({left:t,top:e}))}catch{}}function mt(){try{return localStorage.getItem(ft)==="1"}catch{return!1}}function Ct(t){try{localStorage.setItem(ft,t?"1":"0")}catch{}}function Lt(t){try{let e=JSON.parse(localStorage.getItem(ut)||"[]"),a=Array.isArray(e)?[...e]:[],s=new Date().toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});for(let n of t)a=a.filter(o=>o.text!==n.text),a.unshift({text:n.text,kind:n.kind,domain:n.domain||null,safe_url:G(n.safe_url)?n.safe_url:null,at:s});localStorage.setItem(ut,JSON.stringify(a.slice(0,20)))}catch{}}function X(t,e,a=50){return{left:Math.max(8,Math.min(window.innerWidth-a-8,t)),top:Math.max(8,Math.min(window.innerHeight-a-8,e))}}var H=null,ht=!1;async function Tt({snip:t=!1}={}){try{let e=await fetch(`${vt}/launch-desktop`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({snip:t})}),a=await e.json().catch(()=>({}));return e.ok&&a.ok?(R("\u0110\xE3 b\u1EADt n\xFAt n\u1ED5i QR tr\xEAn m\xE0n h\xECnh Windows! (Ph\xEDm t\u1EAFt: Ctrl+Alt+Q)","success"),!0):e.status===403?(R(a.error||"\u0110ang th\u1EED m\u1EDF \u1EE9ng d\u1EE5ng desktop qua zeroxai-qr://\u2026","warning"),window.location.href=t?"zeroxai-qr://snip":"zeroxai-qr://open",!1):(R(a.error||`L\u1ED7i m\u1EDF app Windows (${e.status})`,"error"),!1)}catch(e){return R("Kh\xF4ng m\u1EDF \u0111\u01B0\u1EE3c n\xFAt n\u1ED5i Windows: "+e.message,"error"),!1}}function Et(){try{localStorage.removeItem(K)}catch{}H&&H.classList.remove("hidden")}function Pt(t,e,a){var S,w,h,y,l;(S=document.querySelector(".qrf-modal-bg"))==null||S.remove();let s=t.map(i=>i.safe_url).filter(G),n=null;mt()&&s.length===1&&(window.open(s[0],"_blank","noopener,noreferrer"),n=s[0]),t.length&&Lt(t);let o=document.createElement("div");o.className="qrf-modal-bg";let d=t.length?t.slice(0,4).map(i=>{let v=G(i.safe_url)?i.safe_url:null,b=String(i.scheme||"").toUpperCase(),c="";i.domain?(c+=`<span class="qrf-badge">${u("worldview",12,2)} ${B(i.domain)}</span>`,c+=`<span class="qrf-badge ${b==="HTTPS"?"ok":"warn"}">${B(b)}</span>`):i.kind==="wifi"?c+=`<span class="qrf-badge">${u("activity",12,2)} Wi-Fi</span>`:i.kind==="unsafe"?c+=`<span class="qrf-badge bad">${u("alert",12,2)} Giao th\u1EE9c b\u1ECB ch\u1EB7n</span>`:c+=`<span class="qrf-badge">${B((i.kind||"text").toUpperCase())}</span>`;let x=i.kind==="wifi"&&i.parsed?`<div class="qrf-url"><b>Wi-Fi:</b> ${B(i.parsed.ssid)}<br><b>B\u1EA3o m\u1EADt:</b> ${B(i.parsed.security)}<br><b>M\u1EADt kh\u1EA9u:</b> ${B(i.parsed.password||"(kh\xF4ng)")}</div>`:`<div class="qrf-url">${B(i.text)}</div>`,M=i.warning?`<div class="qrf-note ${i.kind==="unsafe"?"bad":""}">${B(i.warning)}</div>`:"";return`
          <div class="qrf-card">
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">${c}</div>
            ${x}
            ${M}
            <div class="qrf-btns">
              ${v?`<a class="btn btn-primary btn-sm" href="${B(v)}" target="_blank" rel="noopener noreferrer">${u("arrow",13,2)} M\u1EDF link ngay</a>`:""}
              <button type="button" class="btn btn-secondary btn-sm" data-qrf-copy="${B(i.text)}">${u("copy",13,2)} Sao ch\xE9p</button>
            </div>
          </div>`}).join(""):'<div class="qrf-card"><div style="font-size:13px;color:var(--text-secondary);line-height:1.55;">Kh\xF4ng t\xECm th\u1EA5y m\xE3 QR trong v\xF9ng v\u1EEBa ch\u1ECDn. H\xE3y th\u1EED k\xE9o r\u1ED9ng th\xEAm vi\u1EC1n tr\u1EAFng quanh m\xE3 QR r\u1ED3i qu\xE9t l\u1EA1i.</div></div>';o.innerHTML=`
    <div class="qrf-modal" role="dialog" aria-modal="true" aria-label="K\u1EBFt qu\u1EA3 qu\xE9t m\xE3 QR">
      <div class="qrf-mhead">
        <strong>K\u1EBFt qu\u1EA3 qu\xE9t QR</strong>
        <span class="qrf-badge ${t.length?"ok":"warn"}">${t.length?`${t.length} m\xE3 \xB7 ${e!=null?e:0}ms`:"Ch\u01B0a th\u1EA5y QR"}</span>
      </div>
      ${n?`<div class="qrf-note ok">\u0110\xE3 t\u1EF1 \u0111\u1ED9ng m\u1EDF li\xEAn k\u1EBFt: ${B(n)}</div>`:""}
      ${d}
      <label class="qrf-auto">
        <input type="checkbox" id="qrf-auto-chk" ${mt()?"checked":""} />
        <span>T\u1EF1 \u0111\u1ED9ng m\u1EDF link (<code>http/https</code>) ngay khi qu\xE9t ra 1 URL</span>
      </label>
      <div class="qrf-btns" style="justify-content:space-between;padding-top:4px;border-top:1px solid var(--border-subtle);">
        <div class="qrf-btns">
          <button type="button" class="btn btn-secondary btn-sm" id="qrf-rescan">${u("refresh",13,2)} Qu\xE9t v\xF9ng kh\xE1c</button>
          <button type="button" class="btn btn-secondary btn-sm" id="qrf-open-page">M\u1EDF trang QR</button>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="qrf-close">\u0110\xF3ng (Esc)</button>
      </div>
    </div>`,document.body.appendChild(o);let r=()=>{document.removeEventListener("keydown",f),o.remove()},f=i=>{i.key==="Escape"&&r()};document.addEventListener("keydown",f),o.addEventListener("click",i=>{i.target===o&&r()}),(w=o.querySelector("#qrf-close"))==null||w.addEventListener("click",r),(h=o.querySelector("#qrf-rescan"))==null||h.addEventListener("click",()=>{r(),a==null||a()}),(y=o.querySelector("#qrf-open-page"))==null||y.addEventListener("click",()=>{r(),k.navigate("/qr-scanner")}),(l=o.querySelector("#qrf-auto-chk"))==null||l.addEventListener("change",i=>Ct(!!i.target.checked)),o.querySelectorAll("[data-qrf-copy]").forEach(i=>{i.addEventListener("click",async()=>{await navigator.clipboard.writeText(i.getAttribute("data-qrf-copy")||"").catch(()=>{}),R("\u0110\xE3 sao ch\xE9p n\u1ED9i dung QR!","success")})})}async function gt(t,e,a){try{let s=await fetch(`${vt}/scan`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image_base64:t,rect:e})}),n=await s.json().catch(()=>({}));if(!s.ok||!n.ok)throw new Error(n.error||`HTTP ${s.status}`);Pt(Array.isArray(n.items)?n.items:[],n.elapsed_ms,a)}catch(s){R("L\u1ED7i qu\xE9t QR: "+s.message,"error")}}function jt(t,e,a,s){var y,l,i;(y=document.querySelector(".qrf-overlay"))==null||y.remove(),H&&H.classList.add("hidden");let n=document.createElement("div");n.className="qrf-overlay",n.innerHTML=`
    <div class="qrf-top-bar">
      <span>K\xE9o ch\u1ECDn v\xF9ng ch\u1EE9a m\xE3 QR \xB7 ESC h\u1EE7y</span>
      <button type="button" id="qrf-scan-all">Qu\xE9t to\xE0n \u1EA3nh</button>
      <button type="button" id="qrf-cancel">H\u1EE7y</button>
    </div>
    <div class="qrf-img-wrap" id="qrf-wrap">
      <img src="${t}" alt="Snipping QR" draggable="false" />
      <div class="qrf-sel" id="qrf-sel" style="display:none;"><span class="qrf-sel-dim" id="qrf-dim"></span></div>
    </div>`,document.body.appendChild(n);let o=n.querySelector("#qrf-wrap"),d=n.querySelector("#qrf-sel"),r=n.querySelector("#qrf-dim"),f=()=>{document.removeEventListener("keydown",S),n.remove();let v=!1;try{v=localStorage.getItem(K)==="1"}catch{}H&&!v&&H.classList.remove("hidden")},S=v=>{v.key==="Escape"&&f()};document.addEventListener("keydown",S),(l=n.querySelector("#qrf-cancel"))==null||l.addEventListener("click",v=>{v.stopPropagation(),f()}),(i=n.querySelector("#qrf-scan-all"))==null||i.addEventListener("click",v=>{v.stopPropagation(),f(),gt(t,null,s)});let w=null,h=v=>{let b=o.getBoundingClientRect();return{x:Math.max(0,Math.min(b.width,v.clientX-b.left)),y:Math.max(0,Math.min(b.height,v.clientY-b.top)),rw:b.width,rh:b.height}};o.addEventListener("pointerdown",v=>{v.button===0&&(v.preventDefault(),o.setPointerCapture(v.pointerId),w=h(v),d.style.display="block",d.style.left=`${w.x}px`,d.style.top=`${w.y}px`,d.style.width="0px",d.style.height="0px")}),o.addEventListener("pointermove",v=>{if(!w)return;let b=h(v),c=Math.min(w.x,b.x),x=Math.min(w.y,b.y),M=Math.abs(b.x-w.x),T=Math.abs(b.y-w.y);d.style.left=`${c}px`,d.style.top=`${x}px`,d.style.width=`${M}px`,d.style.height=`${T}px`,r.textContent=`${Math.round(M/Math.max(1,b.rw)*e)} \xD7 ${Math.round(T/Math.max(1,b.rh)*a)} px`,r.style.top=x>28?"-24px":`${T+4}px`}),o.addEventListener("pointerup",v=>{if(!w)return;let b=h(v),c=Math.min(w.x,b.x),x=Math.min(w.y,b.y),M=Math.abs(b.x-w.x),T=Math.abs(b.y-w.y);if(w=null,M<12||T<12||!b.rw||!b.rh){d.style.display="none";return}let p={x:Math.max(0,Math.min(1,c/b.rw)),y:Math.max(0,Math.min(1,x/b.rh)),w:Math.max(.01,Math.min(1,M/b.rw)),h:Math.max(.01,Math.min(1,T/b.rh))};f(),gt(t,p,s)})}async function U(){var e;if(!((e=navigator.mediaDevices)!=null&&e.getDisplayMedia)){R("Tr\xECnh duy\u1EC7t kh\xF4ng h\u1ED7 tr\u1EE3 ch\u1EE5p m\xE0n h\xECnh \u2014 chuy\u1EC3n sang /qr-scanner \u0111\u1EC3 d\xE1n Ctrl+V!","warning"),k.navigate("/qr-scanner");return}let t=null;try{H&&H.classList.add("hidden"),t=await navigator.mediaDevices.getDisplayMedia({video:{cursor:"never"},audio:!1});let a=document.createElement("video");a.srcObject=t,a.muted=!0,await a.play(),await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));let s=a.videoWidth,n=a.videoHeight;if(!s||!n)throw new Error("Kh\xF4ng l\u1EA5y \u0111\u01B0\u1EE3c khung h\xECnh m\xE0n h\xECnh.");let o=document.createElement("canvas");o.width=s,o.height=n,o.getContext("2d").drawImage(a,0,0,s,n);let d=o.toDataURL("image/png");t.getTracks().forEach(r=>r.stop()),t=null,jt(d,s,n,U)}catch(a){let s=!1;try{s=localStorage.getItem(K)==="1"}catch{}H&&!s&&H.classList.remove("hidden"),(a==null?void 0:a.name)!=="AbortError"&&(a==null?void 0:a.name)!=="NotAllowedError"&&R("Kh\xF4ng ch\u1EE5p \u0111\u01B0\u1EE3c m\xE0n h\xECnh: "+(a.message||a),"error")}finally{t&&t.getTracks().forEach(a=>a.stop())}}function yt(){if(ht)return;if(ht=!0,!document.getElementById("qrf-css")){let r=document.createElement("style");r.id="qrf-css",r.textContent=qt,document.head.appendChild(r)}let t=document.createElement("button");t.type="button",t.className="qrf-fab",t.setAttribute("aria-label","Qu\xE9t m\xE3 QR b\u1EA5t k\u1EF3 \u0111\xE2u"),t.innerHTML=u("qr_scanner",22,1.95);let e=!1;try{e=localStorage.getItem(K)==="1"}catch{}e&&t.classList.add("hidden");let a=It(),s=a?X(a.left,a.top):{left:Math.max(12,window.innerWidth-74),top:Math.max(12,window.innerHeight-134)};t.style.left=`${s.left}px`,t.style.top=`${s.top}px`,document.body.appendChild(t),H=t;let n=null,o=()=>{n&&(n.remove(),n=null)};t.addEventListener("pointerenter",()=>{if(n||document.querySelector(".qrf-menu"))return;n=document.createElement("div"),n.className="qrf-fab-tip",n.textContent="Qu\xE9t QR (b\u1EA5m \u0111\u1EC3 c\u1EAFt v\xF9ng \xB7 chu\u1ED9t ph\u1EA3i: menu)",document.body.appendChild(n);let r=t.getBoundingClientRect(),f=n.getBoundingClientRect();n.style.left=`${Math.max(8,r.left-f.width-10)}px`,n.style.top=`${Math.max(8,r.top+(r.height-f.height)/2)}px`}),t.addEventListener("pointerleave",o);let d=null;t.addEventListener("pointerdown",r=>{r.button===0&&(o(),d={sx:r.clientX,sy:r.clientY,ox:t.offsetLeft,oy:t.offsetTop,moved:!1},t.setPointerCapture(r.pointerId))}),t.addEventListener("pointermove",r=>{if(!d)return;let f=r.clientX-d.sx,S=r.clientY-d.sy;if(Math.abs(f)+Math.abs(S)>5&&(d.moved=!0),d.moved){let w=X(d.ox+f,d.oy+S);t.style.left=`${w.left}px`,t.style.top=`${w.top}px`}}),t.addEventListener("pointerup",r=>{if(!d)return;let f=d.moved;d=null,f?At(t.offsetLeft,t.offsetTop):r.button===0&&U()}),t.addEventListener("contextmenu",r=>{var h;r.preventDefault(),o(),(h=document.querySelector(".qrf-menu"))==null||h.remove();let f=document.createElement("div");f.className="qrf-menu",f.innerHTML=`
      <button type="button" data-act="snip">${u("qr_scanner",15,1.9)} Qu\xE9t v\xF9ng m\xE0n h\xECnh</button>
      <button type="button" data-act="win">${u("pin",15,1.9)} B\u1EADt n\xFAt n\u1ED5i Windows</button>
      <button type="button" data-act="page">${u("arrow",15,1.9)} M\u1EDF trang QR Screen Snip</button>
      <hr>
      <button type="button" data-act="hide">${u("x",15,1.9)} \u1EA8n n\xFAt n\u1ED5i (b\u1EADt l\u1EA1i \u1EDF /qr-scanner)</button>`,document.body.appendChild(f);let S=f.getBoundingClientRect();f.style.left=`${Math.max(8,Math.min(window.innerWidth-S.width-8,r.clientX-S.width))}px`,f.style.top=`${Math.max(8,Math.min(window.innerHeight-S.height-8,r.clientY-S.height))}px`;let w=()=>{document.removeEventListener("click",w),f.remove()};setTimeout(()=>document.addEventListener("click",w),0),f.addEventListener("click",y=>{var i,v;let l=(v=(i=y.target.closest("button"))==null?void 0:i.dataset)==null?void 0:v.act;if(w(),l==="snip")U();else if(l==="win")Tt({snip:!1});else if(l==="page")k.navigate("/qr-scanner");else if(l==="hide"){try{localStorage.setItem(K,"1")}catch{}t.classList.add("hidden"),R("\u0110\xE3 \u1EA9n n\xFAt n\u1ED5i QR. B\u1EA1n c\xF3 th\u1EC3 b\u1EADt l\u1EA1i trong trang /qr-scanner.","info")}})}),window.addEventListener("resize",()=>{let r=X(t.offsetLeft,t.offsetTop);t.style.left=`${r.left}px`,t.style.top=`${r.top}px`}),m.on("qr-fab:show",Et),m.on("qr-fab:snip",U)}var L=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function Bt(){let t=new Date().getHours();return t<12?"Ch\xE0o bu\u1ED5i s\xE1ng":t<18?"Ch\xE0o bu\u1ED5i chi\u1EC1u":"Ch\xE0o bu\u1ED5i t\u1ED1i"}var xt={id:"catalog",name:"Home",route:"/",icon:"\u{1F3E0}",category:"Workspace",description:"SONXIT AI Command Center \u2014 trung t\xE2m \u0111i\u1EC1u ph\u1ED1i AI, d\u1EF1 \xE1n v\xE0 c\xF4ng c\u1EE5",status:"active",_unsub:null,_attachments:[],render(t){this.unmount(t),this._attachments=[];let e=()=>{var T;let o=_.user,d=g.getState(),r=o&&!o.open_access?`, ${L(o.name||o.email.split("@")[0])}`:"",f=I.capabilities.length?I.capabilities.slice(0,4):[{id:"image",title:"Ch\u1EC9nh s\u1EEDa & n\xE2ng c\u1EA5p \u1EA3nh",subtitle:"Image Workspace",route:"/Image",icon:"image"},{id:"genreport",title:"T\u1EA1o b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9",subtitle:"GenReport (.docx)",route:"/genreport",icon:"genreport"},{id:"whisper",title:"B\xF3c b\u0103ng \xE2m thanh",subtitle:"Whisper Speech AI",route:"/Whisper",icon:"whisper"},{id:"legal",title:"Tra c\u1EE9u ph\xE1p lu\u1EADt",subtitle:"Legal RAG AI",route:"/legal",icon:"legal"}],S=I.conversations.slice(0,4),w=I.projects.slice(0,4),h=d.favorites.map(p=>$.getModuleById(p)).filter(p=>p&&!p.hidden).slice(0,6);t.innerHTML=`
        <div class="sx-home">
          <header class="sx-home-hero">
            <span class="sx-home-eyebrow">AI &amp; BOT TOOL HUB</span>
            <h1 class="sx-home-title">${Bt()}${r}.</h1>
            <p class="sx-home-sub">To\xE0n b\u1ED9 c\xF4ng c\u1EE5 AI m\u1EDF mi\u1EC5n ph\xED 100% \u2014 d\xF9ng tr\u1EF1c ti\u1EBFp tr\xEAn Web ho\u1EB7c cho AI Agent &amp; Bot m\u01B0\u1EE3n t\u1EF1 do qua MCP / OpenAPI.</p>
          </header>

          <form class="sx-composer" id="homeComposer">
            <textarea id="homePromptInput" placeholder="H\u1ECFi ZEROXAI (c\u1EE7a buitienthanhdev) b\u1EA5t c\u1EE9 \u0111i\u1EC1u g\xEC, ho\u1EB7c m\xF4 t\u1EA3 t\xE1c v\u1EE5 b\u1EA1n c\u1EA7n th\u1EF1c hi\u1EC7n\u2026" rows="2" aria-label="Nh\u1EADp y\xEAu c\u1EA7u cho ZEROXAI"></textarea>
            <div class="sx-composer-attachments" id="homeAttachList"></div>
            <div class="sx-composer-bar">
              <div class="sx-composer-tools">
                <input type="file" id="homeFileInput" multiple hidden />
                <button type="button" class="mac-icon-btn" id="homeAttachBtn" title="\u0110\xEDnh k\xE8m t\u1EC7p ho\u1EB7c \u1EA3nh" aria-label="\u0110\xEDnh k\xE8m t\u1EC7p">
                  ${u("paperclip",16,1.9)}
                </button>
                <select class="sx-composer-select" id="homeProjectSelect" aria-label="Ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n">
                  <option value="">Kh\xF4ng g\u1EAFn d\u1EF1 \xE1n</option>
                  ${I.projects.map(p=>`<option value="${L(p.id)}" ${p.id===d.activeProjectId?"selected":""}>${L(p.name)}</option>`).join("")}
                </select>
              </div>
              <button type="submit" class="sx-send-btn" id="homeSendBtn" data-gpu="llm" title="G\u1EEDi cho SONXIT AI (Enter)" aria-label="G\u1EEDi">
                ${u("arrowUp",16,2.2)}
              </button>
            </div>
          </form>

          <section aria-label="T\xE1c v\u1EE5 g\u1EE3i \xFD">
            <div class="sx-cap-grid">
              ${f.map(p=>`
                <button type="button" class="sx-cap-card" data-cap-route="${L(p.route)}" data-cap-prompt="${L(p.prompt||"")}">
                  <span class="sx-cap-ic">${u(p.icon||p.id,18,1.85)}</span>
                  <div>
                    <b>${L(p.title)}</b>
                    <small>${L(p.subtitle||"")}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>

          <section class="sx-card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;" aria-label="C\u1ED5ng k\u1EBFt n\u1ED1i cho AI v\xE0 Bot">
            <div style="display:flex;align-items:center;gap:12px;min-width:0;">
              <span class="sx-cap-ic" style="flex-shrink:0;">${u("ai_hub",20,1.9)}</span>
              <div style="min-width:0;">
                <div style="font-weight:700;font-size:14px;">C\u1ED5ng cho AI &amp; Bot m\u01B0\u1EE3n c\xF4ng c\u1EE5 (MCP \xB7 OpenAPI 3.1 \xB7 llms.txt)</div>
                <div style="font-size:12.5px;color:var(--text-secondary);">C\u1EA7n \u0111\u0103ng nh\u1EADp admin \xB7 MCP: <code>${L(location.origin)}/mcp</code> \xB7 Invoke: <code>POST /api/ai/invoke</code></div>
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
              ${S.length?S.map(p=>`
                <button type="button" class="sx-list-row" data-open-conv="${L(p.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--text-muted);display:inline-flex;">${u("chat",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${L(p.title)}</span>
                  </span>
                  <small>${(p.messages||[]).length} tin</small>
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
              ${w.length?w.map(p=>`
                <button type="button" class="sx-list-row" data-open-proj="${L(p.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--accent-primary);display:inline-flex;">${u("projects",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${L(p.name)}</span>
                  </span>
                  <small>${L(p.status||"active")}</small>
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
              ${h.map(p=>`
                <button type="button" class="sx-cap-card" data-go="${L(p.route)}">
                  <span class="sx-cap-ic">${O(p,18,1.85)}</span>
                  <div style="min-width:0;">
                    <b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${L(p.name)}</b>
                    <small>${L(p.category)}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>
        </div>
      `;let y=t.querySelector("#homeComposer"),l=t.querySelector("#homePromptInput"),i=t.querySelector("#homeFileInput"),v=t.querySelector("#homeAttachList"),b=t.querySelector("#homeProjectSelect"),c=()=>{v.innerHTML=this._attachments.map((p,P)=>`
          <span class="sx-attach-chip">
            ${u("file",12,2)} <span>${L(p.name)}</span>
            <button type="button" data-rm-att="${P}" aria-label="X\xF3a t\u1EC7p">${u("x",12,2)}</button>
          </span>`).join(""),v.querySelectorAll("[data-rm-att]").forEach(p=>{p.onclick=()=>{this._attachments.splice(Number(p.dataset.rmAtt),1),c()}})},x=p=>{Array.from(p||[]).forEach(P=>{this._attachments.length<6&&this._attachments.push(P)}),c()};(T=t.querySelector("#homeAttachBtn"))==null||T.addEventListener("click",()=>i==null?void 0:i.click()),i==null||i.addEventListener("change",()=>{x(i.files),i.value=""}),b==null||b.addEventListener("change",()=>g.setActiveProject(b.value||null)),y==null||y.addEventListener("dragover",p=>{p.preventDefault(),y.classList.add("drag-over")}),y==null||y.addEventListener("dragleave",()=>y.classList.remove("drag-over")),y==null||y.addEventListener("drop",p=>{var P;p.preventDefault(),y.classList.remove("drag-over"),x((P=p.dataTransfer)==null?void 0:P.files)});let M=async()=>{if(et("chat"))return m.emit("toast:show",{message:tt,type:"warning"});let p=((l==null?void 0:l.value)||"").trim();if(!p&&!this._attachments.length)return;let P=[];for(let q of this._attachments)if(I.isServerBacked())try{let E=await I.uploadFile(q,{project_id:(b==null?void 0:b.value)||null,source:"Home Composer"});P.push({id:E.id,name:E.name,url:E.url,kind:E.kind})}catch{P.push({name:q.name,kind:"file"})}else P.push({name:q.name,kind:"file"});I.pendingPrompt={content:p,attachments:P,project_id:(b==null?void 0:b.value)||null},k.navigate("/chat")};y==null||y.addEventListener("submit",p=>{p.preventDefault(),M()}),l==null||l.addEventListener("keydown",p=>{p.key==="Enter"&&!p.shiftKey&&(p.preventDefault(),M())}),t.querySelectorAll("[data-cap-route]").forEach(p=>{p.addEventListener("click",()=>k.navigate(p.dataset.capRoute))}),t.querySelectorAll("[data-go]").forEach(p=>{p.addEventListener("click",()=>k.navigate(p.dataset.go))}),t.querySelectorAll("[data-open-conv]").forEach(p=>{p.addEventListener("click",()=>{sessionStorage.setItem("sonxit_open_conv",p.dataset.openConv),k.navigate("/chat")})}),t.querySelectorAll("[data-open-proj]").forEach(p=>{p.addEventListener("click",()=>{g.setActiveProject(p.dataset.openProj),k.navigate("/projects")})})},a=m.on("workspace:updated",e),s=m.on("favorites:changed",e),n=m.on("auth:changed",e);this._unsub=()=>{a==null||a(),s==null||s(),n==null||n()},e()},unmount(t){this._unsub&&this._unsub(),this._unsub=null,t&&(t.innerHTML="")}};function A(t,e){let a=null,s=null,n={...t,async render(o){if(!a){o.innerHTML='<div class="lazy-loading"><span class="spinner"></span></div>';try{a=await(s||(s=e()))}catch(d){throw s=null,d}if(k.currentModule!==n)return}return a.render(o)},unmount(o){var d;(d=a==null?void 0:a.unmount)==null||d.call(a,o)},preload(){return!a&&!s&&(s=e().then(o=>a=o,o=>{throw s=null,o})),s}};return n}var Ht=A({id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",status:"active",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5"},()=>import("./c-LSOOLGFR.js").then(t=>t.chatModule)),_t=A({id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"\u26A1",category:"Workspace",status:"active",description:"M\xF4i tr\u01B0\u1EDDng Multi-Agent Hybrid (Visual Canvas \xB7 Playwright Browser \xB7 Code \xB7 Replay)"},()=>import("./c-RDTNWWTN.js").then(t=>t.studioModule)),Rt=A({id:"projects",name:"Projects",route:"/projects",icon:"\u{1F5C2}\uFE0F",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD kh\xF4ng gian d\u1EF1 \xE1n: h\u1ED9i tho\u1EA1i, t\u1EC7p, \u0111\u1EA7u vi\u1EC7c v\xE0 c\xF4ng c\u1EE5 AI li\xEAn k\u1EBFt"},()=>import("./c-LXMOCWTT.js").then(t=>t.projectsModule)),Ot=A({id:"files",name:"Files & Assets",route:"/files",icon:"\u{1F4C1}",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn, t\xE0i li\u1EC7u v\xE0 t\xE0i nguy\xEAn t\u1EA1o b\u1EDFi AI theo phong c\xE1ch Finder"},()=>import("./c-WYQ5SUXD.js").then(t=>t.filesModule)),Nt=A({id:"apps",name:"Applications",route:"/apps",icon:"\u229E",category:"Workspace",status:"active",description:"Kh\xE1m ph\xE1 v\xE0 m\u1EDF nhanh to\xE0n b\u1ED9 \u1EE9ng d\u1EE5ng AI trong h\u1EC7 sinh th\xE1i ZEROXAI"},()=>import("./c-HIFIMXPV.js").then(t=>t.appsModule)),Dt=A({id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"\u{1F4CA}",category:"System",status:"active",description:"Theo d\xF5i CPU, RAM, GPU, th\u1EE9 t\u1EF1 module AI \u0111ang ch\u1EA1y v\xE0 model \u0111ang chi\u1EBFm t\xE0i nguy\xEAn"},()=>import("./c-OK6AOJEK.js").then(t=>t.systemStatusModule)),zt=A({id:"whisper",name:"Whisper Speech AI",route:"/Whisper",icon:"\u{1F399}\uFE0F",category:"Speech AI",status:"active",description:"B\xF3c b\u0103ng \xE2m thanh, d\u1ECBch thu\u1EADt v\xE0 xu\u1EA5t ph\u1EE5 \u0111\u1EC1 t\u1EF1 \u0111\u1ED9ng b\u1EB1ng m\xF4 h\xECnh OpenAI Whisper GPU."},()=>import("./c-A3MNHBM5.js").then(t=>t.whisperModule)),Wt=A({id:"voxcpm",name:"VoxCPM Voice AI",route:"/VoxCPM",icon:"\u{1F50A}",category:"Speech AI",status:"active",description:"VoxCPM2 (2B) \u2014 30 ng\xF4n ng\u1EEF, Voice Design & Cloning, 48kHz WAV. Ch\u1EA1y tr\u1EF1c ti\u1EBFp trong trang."},()=>import("./c-TT45TSDX.js").then(t=>t.voxcpmModule)),Kt=A({id:"image",name:"Image Workspace",route:"/Image",icon:"\u{1F5BC}\uFE0F",category:"Vision AI",status:"active",description:"Ch\u1EC9nh s\u1EEDa v\xE0 n\xE2ng c\u1EA5p \u1EA3nh b\u1EB1ng AI theo d\u1EF1 \xE1n: \u1EA3nh ngu\u1ED3n b\xEAn tr\xE1i, k\u1EBFt qu\u1EA3 b\xEAn ph\u1EA3i."},()=>import("./c-EN422AQW.js").then(t=>t.imageModule)),Ft=A({id:"genreport",name:"B\xE1o C\xE1o Ti\u1EBFn \u0110\u1ED9 (GenReport)",route:"/genreport",icon:"\u{1F4C4}",category:"Automation AI",status:"active",description:"T\u1EF1 \u0111\u1ED9ng sinh b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 k\u1EF9 thu\u1EADt chuy\xEAn s\xE2u b\u1EB1ng AI local (Ollama) v\xE0 xu\u1EA5t file Word (.docx) chu\u1EA9n doanh nghi\u1EC7p."},()=>import("./c-OAX7UMNT.js").then(t=>t.genreportModule)),Ut=A({id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal",icon:"\u2696\uFE0F",category:"Legal AI",status:"active",description:"H\u1ECFi \u0111\xE1p ph\xE1p lu\u1EADt b\u1EB1ng AI \u2014 tr\u1EA3 l\u1EDDi c\xF3 c\u0103n c\u1EE9 \u0111i\u1EC1u lu\u1EADt, th\xE2n thi\u1EC7n v\xE0 \u0111\u1EA7y \u0111\u1EE7."},()=>import("./c-TYHB3FR6.js").then(t=>t.legalModule)),Qt=A({id:"reviewingcv",name:"Reviewing CV",route:"/reviewingCV",icon:"\u{1F4C4}",category:"Career AI",status:"active",description:"Ch\u1EA5m CV theo tin tuy\u1EC3n d\u1EE5ng: \u0111i\u1EC3m ph\xF9 h\u1EE3p, ATS, \u0111\u1EC1 xu\u1EA5t s\u1EEDa t\u1EEBng d\xF2ng (b\u1ED9 quy t\u1EAFc ai-job-search)."},()=>import("./c-PCIDLYHQ.js").then(t=>t.reviewingcvModule)),Vt=A({id:"accounting",name:"K\u1EBF to\xE1n AI",route:"/accounting",icon:"\u{1F9FE}",category:"Finance AI",status:"active",description:"K\xE9o th\u1EA3 ch\u1EE9ng t\u1EEB, ra l\u1EC7nh b\u1EB1ng ti\u1EBFng Vi\u1EC7t: AI \u0111\u1ECDc ho\xE1 \u0111\u01A1n, sao k\xEA, Excel, \u0111\u1ED1i so\xE1t, \u0111\u1ECBnh kho\u1EA3n \u0111\u1EC1 xu\u1EA5t v\xE0 xu\u1EA5t b\xE1o c\xE1o c\xF3 ki\u1EC3m ch\u1EE9ng."},()=>import("./c-M64KH4W4.js").then(t=>t.accountingModule)),Xt=A({id:"video",name:"Video Workspace",route:"/video",icon:"\u{1F3AC}",category:"Video AI",status:"active",description:"T\u0103ng \u0111\u1ED9 ph\xE2n gi\u1EA3i, kh\u1EED nhi\u1EC5u, ph\u1EE5c h\u1ED3i video n\xE9n v\xE0 n\u1ED9i suy fps b\u1EB1ng REAL-Video-Enhancer tr\xEAn GPU ri\xEAng; c\xF3 x\u1EED l\xFD th\u1EED v\xE0 so s\xE1nh tr\u01B0\u1EDBc/sau."},()=>import("./c-E53KHQ3W.js").then(t=>t.videoModule)),Gt=A({id:"trading",name:"Trading AI",route:"/trading",icon:"\u{1F4C8}",category:"Finance AI",status:"active",description:"Tr\u1EE3 l\xFD giao d\u1ECBch v\u1EDBi 74 skill c\u1EE7a claude-trading-skills: b\u1ED1i c\u1EA3nh th\u1ECB tr\u01B0\u1EDDng, s\xE0ng l\u1ECDc c\u1ED5 phi\u1EBFu, k\u1EBF ho\u1EA1ch l\u1EC7nh, qu\u1EA3n tr\u1ECB r\u1EE7i ro, nh\u1EADt k\xFD giao d\u1ECBch \u2014 ch\u1EA1y AI local."},()=>import("./c-JRXEA3I4.js").then(t=>t.tradingModule)),Zt=A({id:"worldview",name:"5 ph\xFAt chuy\u1EC7n th\u1EBF gi\u1EDBi",route:"/5-phut-chuyen-the-gioi",icon:"\u{1F30F}",category:"Thinking AI",status:"active",description:"C\xF3 m\u1ED9t v\u1EA5n \u0111\u1EC1 m\xE0 ch\u01B0a c\xF3 ch\xEDnh ki\u1EBFn? \u0110\u1ECDc 5 ph\xFAt: th\u1EBF gi\u1EDBi 30 ng\xE0y qua \u0111ang n\xF3i g\xEC (Reddit, Hacker News, Polymarket, b\xE1o ch\xED) v\xE0 m\u1ED9t g\xF3c nh\xECn nh\xE2n sinh quan m\u1EDBi, ti\u1EBFn b\u1ED9."},()=>import("./c-PCFBGOEZ.js").then(t=>t.worldviewModule)),Yt=A({id:"photo_studio",name:"Photo Studio",route:"/photo-studio",icon:"\u{1F4F7}",category:"Vision AI",status:"active",description:"Ch\u1EC9nh m\xE0u \u1EA3nh realtime, kh\xF4ng ph\xE1 hu\u1EF7 \u1EA3nh g\u1ED1c"},()=>import("./c-6CDMQFQC.js").then(t=>t.photoStudioModule)),Jt=A({id:"webdesigner",name:"Web Designer",route:"/web-designer",icon:"\u{1F3A8}",category:"Design AI",status:"active",description:"\u0110\u01B0a link m\u1ED9t trang web, AI quan s\xE1t v\xE0 d\u1EF1ng l\u1EA1i th\xE0nh HTML c\xF3 th\u1EC3 s\u1EEDa: \u1EA3nh ch\u1EE5p, font, m\xE0u, t\xE0i s\u1EA3n th\u1EADt, so s\xE1nh song song; xu\u1EA5t g\xF3i Next.js cho Claude Code."},()=>import("./c-KE3CTT6M.js").then(t=>t.webdesignerModule)),te=A({id:"ai_hub",name:"AI & Bot Access (MCP / API)",route:"/ai-hub",icon:"\u{1F916}",category:"AI Protocol",status:"active",description:"C\u1ED5ng m\u1EDF cho AI Agent & Bot m\u01B0\u1EE3n to\xE0n b\u1ED9 c\xF4ng c\u1EE5 mi\u1EC5n ph\xED 100% qua MCP Server, OpenAPI 3.1, llms.txt v\xE0 REST API"},()=>import("./c-VZVAYETY.js").then(t=>t.aiHubModule)),ee=A({id:"admin",name:"Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"\u{1F6E1}\uFE0F",category:"Platform",status:"active",hidden:!0,description:"Dashboard theo d\xF5i, qu\u1EA3n l\xFD t\xE0i kho\u1EA3n v\xE0 quy\u1EC1n truy c\u1EADp"},()=>import("./c-OQIZ24M4.js").then(t=>t.adminModule)),ne=A({id:"login",name:"T\xE0i kho\u1EA3n",route:"/login",icon:"\u{1F464}",category:"Platform",status:"active",hidden:!0,description:"\u0110\u0103ng nh\u1EADp qu\u1EA3n tr\u1ECB (kh\xF4ng b\u1EAFt bu\u1ED9c)"},()=>import("./c-4FV57NHK.js").then(t=>t.authModule));function ae(t){let e=()=>{var n;t.innerHTML=`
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
      </div>`;let a=t.querySelector("#macShortcutsOverlay"),s=()=>{t.innerHTML=""};(n=t.querySelector("#closeShortcutsBtn"))==null||n.addEventListener("click",s),a==null||a.addEventListener("click",o=>{o.target===a&&s()})};m.on("shortcuts:open",e)}function oe(){document.addEventListener("keydown",t=>{var n,o;let e=t.metaKey||t.ctrlKey,a=(((n=t.target)==null?void 0:n.tagName)||"").toLowerCase(),s=a==="input"||a==="textarea"||((o=t.target)==null?void 0:o.isContentEditable);if(e&&t.key.toLowerCase()==="k")t.preventDefault(),m.emit("spotlight:open");else if(e&&t.key==="\\")t.preventDefault(),g.toggleSidebar();else if(e&&!t.shiftKey&&t.key.toLowerCase()==="i")t.preventDefault(),g.toggleInspector();else if(e&&t.shiftKey&&t.key.toLowerCase()==="d")t.preventDefault(),g.toggleDock();else if(!e&&!s&&t.key==="?")t.preventDefault(),m.emit("shortcuts:open");else if(t.key==="Escape"){let d=document.getElementById("shortcutsModalMount");d&&d.innerHTML&&(d.innerHTML="")}})}var wt,Z=((wt=new URL(import.meta.url).pathname.match(/^\/v\/([^/]+)\//))==null?void 0:wt[1])||String(Date.now());async function se(){var t;if(_.locked()){$.register(A({id:"screen_translator",name:"Screen Translator",route:"/screen-translator",icon:"\u{1F22F}",category:"Kh\xE1c",categoryId:"language",status:"active",description:"Ch\u1ECDn m\u1ED9t v\xF9ng m\xE0n h\xECnh, \u0111\u1ECDc ch\u1EEF v\xE0 d\u1ECBch."},()=>import(`/modules/screen_translator/screenTranslatorModule.js?v=${Z}`).then(e=>e.screenTranslatorModule))),$.register(A({id:"qr_scanner",name:"QR Screen Snip",route:"/qr-scanner",icon:"\u{1F4F7}",category:"\u1EA2nh",categoryId:"image",status:"active",description:"Ch\u1EE5p ho\u1EB7c k\xE9o ch\u1ECDn m\u1ED9t v\xF9ng m\xE0n h\xECnh nh\u01B0 Snipping Tool \u0111\u1EC3 qu\xE9t m\xE3 QR v\xE0 m\u1EDF link an to\xE0n."},()=>import(`/modules/qr_scanner/qrScannerModule.js?v=${Z}`).then(e=>e.qrScannerModule)));return}try{let e=await fetch("/api/modules");if(!e.ok)return;let{categories:a=[],modules:s=[]}=await e.json(),n=new Map(a.map(o=>[o.id,o.name]));$.categories=a;for(let o of s){let d=n.get(o.category)||"Kh\xE1c",r=$.getModuleById(o.id);if(r){r.category=d,r.categoryId=o.category;continue}if(!o.autoload||!((t=o.frontend)!=null&&t.path))continue;let f=A({id:o.id,name:o.name,route:o.route,icon:o.icon||"\u{1F9E9}",category:d,categoryId:o.category,status:"active",description:o.description||""},()=>import(`${o.frontend.path}?v=${Z}`).then(S=>S[o.frontend.export]));$.register(f)}}catch(e){console.warn("[modules] kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c manifest:",e)}}var Y="sonxit_srv_notif_since";async function J(){try{let t=localStorage.getItem(Y),e=await(await fetch(`/api/workspace/notifications?since=${t||"9000000000000000"}`)).json();if(!t){localStorage.setItem(Y,String(e.now||Date.now()));return}let a=(e.notifications||[]).slice().reverse();if(!a.length)return;a.forEach(s=>g.addNotification({title:s.title,body:s.body,type:s.kind==="error"?"error":"success",route:s.conv_id?"/chat":null,conv:s.conv_id||null})),localStorage.setItem(Y,String(Math.max(...a.map(s=>s.created_at||0)))),m.emit("toast:show",{message:a.length>1?`${a.length} th\xF4ng b\xE1o m\u1EDBi t\u1EEB ZEROXAI`:a[0].title,type:"info"}),I.refreshConversations()}catch{}}function ie(){J(),setInterval(()=>{document.hidden||J()},6e4),document.addEventListener("visibilitychange",()=>{document.hidden||J()})}async function re(){console.log("[SONXIT] Booting macOS-inspired AI Workspace..."),new F,$.register(xt),$.register(Ht),$.register(_t),$.register(Rt),$.register(Ot),$.register(Nt),$.register(Dt),$.register(zt),$.register(Wt),$.register(Kt),$.register(Yt),$.register(Ft),$.register(Ut),$.register(Qt),$.register(te),$.register(ee),$.register(ne),window.moduleRegistry=$,await _.refresh(),_.features.accounting&&$.register(Vt),_.features.video&&$.register(Xt),_.features.trading&&$.register(Gt),_.features.worldview&&$.register(Zt),_.features.webdesigner&&$.register(Jt),nt(),await se(),I.loadAll().catch(()=>{}),m.on("auth:changed",()=>I.loadAll().catch(()=>{}));let t=document.getElementById("topNavMount"),e=document.getElementById("sidebarMount"),a=document.getElementById("workspaceMount"),s=document.getElementById("inspectorMount"),n=document.getElementById("dockMount"),o=document.getElementById("commandPaletteMount"),d=document.getElementById("notifCenterMount"),r=document.getElementById("shortcutsModalMount");t&&st(t),e&&it(e),a&&rt(a),s&&ct(s),n&&dt(n),o&&lt(o),d&&pt(d),ie(),r&&ae(r),yt(),oe();let f=document.getElementById("workspaceContent");f&&k.init(f),window.addEventListener("monali:job_completed",y=>{let l=y.detail;g.addNotification({title:`${l.title} \u0111\xE3 ho\xE0n th\xE0nh`,body:"Nh\u1EA5n \u0111\u1EC3 m\u1EDF k\u1EBFt qu\u1EA3 t\xE1c v\u1EE5.",type:"success",route:l.route}),m.emit("toast:show",{message:`${l.title} \u0111\xE3 ho\xE0n th\xE0nh! Nh\u1EA5n \u0111\u1EC3 xem k\u1EBFt qu\u1EA3.`,type:"success",duration:8e3,onClick:()=>k.navigate(l.route)})}),"serviceWorker"in navigator&&location.protocol==="https:"&&addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));async function S(){try{let y=await fetch("/api/health");if(y.ok){let l=await y.json();at(l.gpu),g.setSystemHealth(l)}}catch{g.setSystemHealth({status:"connecting",device:"CPU"})}}S(),m.on("gpu:changed",S),setInterval(()=>{document.hidden||S()},3e4),document.addEventListener("visibilitychange",()=>{document.hidden||S()});async function w(){try{let y=await fetch("/api/system/monitor");y.ok&&g.setSystemMonitor(await y.json())}catch{}}setTimeout(w,1200),setInterval(()=>{document.hidden||w()},8e3),document.addEventListener("visibilitychange",()=>{document.hidden||w()});let h=y=>{var v,b,c,x;let l=(b=(v=y.target).closest)==null?void 0:b.call(v,"a[href], [data-route], [data-dock-route]"),i=l&&(l.getAttribute("data-route")||l.getAttribute("data-dock-route")||l.getAttribute("href"));i&&i.startsWith("/")&&((x=(c=$.getModuleByRoute(i))==null?void 0:c.preload)==null||x.call(c).catch(()=>{}))};document.addEventListener("pointerover",h,{passive:!0}),document.addEventListener("touchstart",h,{passive:!0}),console.log("[SONXIT] Workspace ready.")}document.addEventListener("DOMContentLoaded",re);
