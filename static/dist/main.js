import{a as x}from"./c-7SQBCFL7.js";import{a as h}from"./c-MSZIOSMT.js";import{a as l}from"./c-4YVHA6KW.js";import{a as S}from"./c-M523RBZI.js";import{a as B}from"./c-T7IPFF7B.js";import{a as W,b as _}from"./c-LOG5GFPV.js";import{a as k}from"./c-UYIBINFJ.js";import{a as p}from"./c-2WLMTMHD.js";import{a as g,b as H}from"./c-3VUM7IAM.js";var N=class{constructor(){this.container=document.createElement("div"),this.container.className="toast-container",document.body.appendChild(this.container),p.on("toast:show",e=>this.show(e))}show({message:e,type:s="info",duration:n=4e3,onClick:a=null}){let r=document.createElement("div");r.className=`toast ${s==="error"?"toast-error":""}`,a&&(r.style.cursor="pointer"),r.innerHTML=`<span>${e}</span>`,a&&r.addEventListener("click",()=>{try{a()}catch{}r.remove()}),this.container.appendChild(r),setTimeout(()=>{r.parentNode&&(r.style.opacity="0",r.style.transform="translateY(10px)",r.style.transition="all 0.3s ease",setTimeout(()=>r.remove(),300))},n)}};function K(t){let e=null,s=()=>{let n=l.getState().systemHealth||{status:"ok",device:"CUDA"},a=n.status==="ok";if(e&&(e.status==="processing"||e.status==="queued")){let r=e.progress||10,u=e.message||"\u0110ang x\u1EED l\xFD...",c=e.module==="whisper"?"\u{1F399}\uFE0F":"\u{1F50A}";t.innerHTML=`
        <div class="status-pill status-pill-running" id="liveJobPill" style="cursor:pointer;" title="B\u1EA5m \u0111\u1EC3 m\u1EDF giao di\u1EC7n t\xE1c v\u1EE5 \u0111ang ch\u1EA1y">
          <span class="status-dot status-dot-active"></span>
          <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
            <div style="font-size:0.75rem; font-weight:800; color:var(--primary); display:flex; align-items:center; gap:0.35rem;">
              <span>${c} ${e.title}</span>
              <span class="pct-badge">${r}%</span>
            </div>
            <div style="font-size:0.68rem; color:var(--text-main); font-weight:500; text-overflow:ellipsis; overflow:hidden; max-width:260px; white-space:nowrap;">
              ${u}
            </div>
          </div>
        </div>
      `;let $=t.querySelector("#liveJobPill");$&&($.onclick=()=>{window.router&&window.router.navigate(e.route)})}else{let r=a?`System Ready \xB7 ${n.device.toUpperCase()} GPU`:"Connecting to AI Engine...";t.innerHTML=`
        <div class="status-pill">
          <span class="status-dot" style="${a?"":"background-color: var(--amber); box-shadow: 0 0 8px var(--amber);"}"></span>
          <span style="font-size:0.78rem; font-weight:600;">${r}</span>
        </div>
      `}};p.on("health:updated",s),B.subscribe(n=>{n.status==="processing"||n.status==="queued"?e=n:e&&e.id===n.id&&(e=null),s()}),s()}var D=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function G(t){var o,y,m,w,A,I,b;let s=/Mac|iPhone|iPad/i.test(navigator.platform||navigator.userAgent)?"\u2318":"Ctrl+";t.innerHTML=`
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
            <button type="button" class="mac-dd-btn" data-act="account"><span>T\xE0i kho\u1EA3n & Quy\u1EC1n truy c\u1EADp</span></button>
            <button type="button" class="mac-dd-btn" data-act="signout" id="menuSignoutBtn"><span>\u0110\u0103ng xu\u1EA5t</span></button>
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

        <button type="button" class="mac-user-chip" id="macUserBtn" title="T\xE0i kho\u1EA3n">
          <span class="mac-user-ava" id="macUserAva">?</span>
          <span class="mac-user-name" id="macUserName">\u0110\u0103ng nh\u1EADp</span>
        </button>
      </div>
    </header>
  `,K(t.querySelector("#statusBadgeMount"));let n=()=>{t.querySelectorAll(".mac-menu-item.open").forEach(d=>{var f;d.classList.remove("open"),(f=d.querySelector("button"))==null||f.setAttribute("aria-expanded","false")})};t.querySelectorAll(".mac-menu-item").forEach(d=>{let f=d.querySelector(":scope > button");f==null||f.addEventListener("click",M=>{M.stopPropagation();let i=d.classList.contains("open");n(),i||(d.classList.add("open"),f.setAttribute("aria-expanded","true"))})}),document.addEventListener("click",n);let a=async d=>{var f;if(n(),d==="spotlight")p.emit("spotlight:open");else if(d==="toggle-theme")l.toggleTheme();else if(d==="theme-light")l.setTheme("light");else if(d==="theme-dark")l.setTheme("dark");else if(d==="toggle-sidebar")l.toggleSidebar();else if(d==="toggle-inspector")l.toggleInspector();else if(d==="toggle-dock")l.toggleDock();else if(d==="account")h.navigate("/login");else if(d==="open-files")h.navigate("/files");else if(d==="open-apps")h.navigate("/apps");else if(d==="new-chat")await x.createConversation({project_id:l.getState().activeProjectId}),h.navigate("/chat");else if(d==="new-project")h.navigate("/projects"),setTimeout(()=>p.emit("projects:open-new"),60);else if(d==="copy-url")(f=navigator.clipboard)==null||f.writeText(window.location.href).then(()=>{p.emit("toast:show",{message:"\u0110\xE3 sao ch\xE9p li\xEAn k\u1EBFt hi\u1EC7n t\u1EA1i",type:"success"})}).catch(()=>{});else if(d==="shortcuts")p.emit("shortcuts:open");else if(d==="about"){let M=l.getState().systemHealth;p.emit("toast:show",{message:`ZEROXAI by buitienthanhdev \xB7 Engine: ${M.status==="ok"?"S\u1EB5n s\xE0ng":"\u0110ang k\u1EBFt n\u1ED1i"} (${(M.device||"CPU").toUpperCase()})`,type:"info",duration:5e3})}else if(d==="signout"){if(!S.user)return;await S.logout(),await x.loadAll(),p.emit("toast:show",{message:"\u0110\xE3 \u0111\u0103ng xu\u1EA5t",type:"info"}),h.navigate("/")}};t.querySelectorAll("[data-act]").forEach(d=>{d.addEventListener("click",()=>a(d.dataset.act))}),t.querySelectorAll("[data-nav-go]").forEach(d=>{d.addEventListener("click",()=>{n(),h.navigate(d.dataset.navGo)})}),(o=t.querySelector("#macMobMenuBtn"))==null||o.addEventListener("click",()=>{l.setMobileSidebar(!l.getState().sidebarMobileOpen)}),(y=t.querySelector("#macSpotlightBtn"))==null||y.addEventListener("click",()=>p.emit("spotlight:open")),(m=t.querySelector("#macNotifBtn"))==null||m.addEventListener("click",d=>{d.stopPropagation(),p.emit("notif:toggle")}),(w=t.querySelector("#macThemeBtn"))==null||w.addEventListener("click",()=>l.toggleTheme()),(A=t.querySelector("#macInspectorBtn"))==null||A.addEventListener("click",()=>l.toggleInspector()),(I=t.querySelector("#macUserBtn"))==null||I.addEventListener("click",()=>h.navigate("/login")),(b=t.querySelector("#macActiveProjPill"))==null||b.addEventListener("click",()=>h.navigate("/projects"));let r=d=>{let f=t.querySelector("#macUserAva"),M=t.querySelector("#macUserName"),i=t.querySelector("#menuSignoutBtn");if(d){let v=d.name||d.email||"User";f.textContent=v.slice(0,1).toUpperCase(),M.textContent=d.status==="active"?v:"Ch\u1EDD duy\u1EC7t",i&&(i.disabled=!1)}else f.textContent="?",M.textContent="\u0110\u0103ng nh\u1EADp",i&&(i.disabled=!0)},u=d=>{let f=k.getModuleByRoute(d),M=t.querySelector("#macBreadcrumb");M&&(!f||f.id==="catalog"?M.innerHTML='<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>HOME</b>':["chat","projects","files","apps"].includes(f.id)?M.innerHTML=`<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>${D(f.name.toUpperCase())}</b>`:["login","admin"].includes(f.id)?M.innerHTML=`<span>SYSTEM</span><span class="mac-breadcrumb-sep">/</span><b>${D(f.name)}</b>`:M.innerHTML=`<span>${D((f.category||"APPLICATIONS").toUpperCase())}</span><span class="mac-breadcrumb-sep">/</span><b>${D(f.name)}</b>`)},c=()=>{let d=t.querySelector("#macActiveProjPill");if(!d)return;let f=l.getState().activeProjectId,M=x.projects.find(i=>i.id===f);M?(d.style.display="inline-flex",d.innerHTML=`${g("projects",12,2)} <span>${D(M.name)}</span>`):d.style.display="none"},$=d=>{let f=t.querySelector("#macThemeBtn");f&&(f.innerHTML=g(d==="dark"?"sun":"moon",16,1.85))},C=d=>{var f;(f=t.querySelector("#macInspectorBtn"))==null||f.classList.toggle("active",!!d)},q=()=>{let d=(l.getState().notifications||[]).some(M=>!M.read),f=t.querySelector("#macNotifDot");f&&(f.style.display=d?"":"none")};p.on("auth:changed",r),p.on("route:changed",u),p.on("theme:changed",$),p.on("inspector:toggle",C),p.on("notifications:changed",q),p.on("project:active",c),p.on("workspace:updated",c),r(S.user),u(h.getCurrentRoute()),C(l.getState().inspectorOpen),q(),c()}document.addEventListener("click",t=>{let e=t.target.closest("a[data-link]");!e||t.ctrlKey||t.metaKey||t.shiftKey||t.button!==0||(t.preventDefault(),h.navigate(e.dataset.link||e.getAttribute("href")))});var O=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),at=["whisper","voxcpm","image","genreport","legal","spacet","reviewingcv","accounting","video","trading","worldview","webdesigner"];function X(t){let e="",s=()=>{let u=new Set(l.getWorkingModuleIds?l.getWorkingModuleIds():l.getState().activeWorkingModules||[]);for(let c of B.jobs.values())(c.status==="processing"||c.status==="queued")&&c.module&&u.add(c.module);return u},n=()=>{var M,i;let u=l.getState(),c=String(h.getCurrentRoute()||"/").toLowerCase(),$=s(),C=[{id:"catalog",name:"Home",route:"/",icon:"home"},{id:"chat",name:"AI Assistant",route:"/chat",icon:"chat",badge:x.conversations.length||""},{id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"grid"},{id:"projects",name:"Projects",route:"/projects",icon:"projects",badge:x.projects.length||""},{id:"files",name:"Files & Assets",route:"/files",icon:"files",badge:x.files.length||""}],q=at.map(v=>k.getModuleById(v)).filter(v=>v&&!v.hidden),o=[{id:"login",name:"T\xE0i kho\u1EA3n",route:"/login",icon:"login"},...S.isAdmin()?[{id:"admin",name:"Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"admin"}]:[],{id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"activity"}],y=e.trim().toLowerCase(),m=v=>!y||v.name.toLowerCase().includes(y)||(v.category||"").toLowerCase().includes(y),w='<span class="mac-working-dots" title="AI \u0111ang l\xE0m vi\u1EC7c" aria-label="\u0110ang l\xE0m vi\u1EC7c"><i></i><i></i><i></i></span>',A=(v,P,E=!1)=>`
        <li>
          <button type="button" class="mac-nav-btn ${v.route.toLowerCase()===c?"active":""}" data-route="${O(v.route)}" title="${O(v.name)}">
            <span class="mac-nav-ic">${P}</span>
            <span class="mac-nav-label">${O(v.name)}</span>
            ${E?w:v.badge?`<span class="mac-nav-badge">${v.badge}</span>`:""}
          </button>
        </li>`,I=C.filter(m),b=q.filter(m),d=o.filter(m);t.innerHTML=`
      <aside class="mac-sidebar ${u.sidebarCollapsed?"collapsed":""} ${u.sidebarMobileOpen?"mobile-open":""}" id="appSidebar" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng ch\xEDnh">
        <div class="mac-sidebar-top">
          <div class="mac-sidebar-search-wrap">
            ${g("search",13,2)}
            <input type="search" class="mac-sidebar-search" id="sidebarFilterInput" placeholder="L\u1ECDc nhanh\u2026" value="${O(e)}" aria-label="L\u1ECDc \u0111i\u1EC1u h\u01B0\u1EDBng" />
          </div>
          <button type="button" class="mac-icon-btn" id="sidebarCollapseBtn" title="${u.sidebarCollapsed?"M\u1EDF r\u1ED9ng thanh b\xEAn":"Thu g\u1ECDn thanh b\xEAn"}">
            ${g("sidebar",16,1.85)}
          </button>
        </div>

        <nav class="mac-sidebar-nav">
          ${I.length?`
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">Workspace</div>
              <ul class="mac-nav-list">
                ${I.map(v=>A(v,g(v.icon,16,1.85),v.id==="chat"&&$.has("chat"))).join("")}
              </ul>
            </div>`:""}

          ${b.length?`
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">
                <span>Applications</span>
                <span class="mac-nav-badge">${b.length}</span>
              </div>
              <ul class="mac-nav-list">
                ${b.map(v=>A(v,H(v,16,1.85),$.has(v.id))).join("")}
              </ul>
            </div>`:""}

          ${d.length?`
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">System</div>
              <ul class="mac-nav-list">
                ${d.map(v=>A(v,g(v.icon,16,1.85))).join("")}
              </ul>
            </div>`:""}
        </nav>

        <div class="mac-sidebar-footer">
          <span class="mac-sidebar-footer-text">ZEROXAI \xB7 buitienthanhdev</span>
          <span class="mac-nav-badge">${(((M=u.systemHealth)==null?void 0:M.device)||"CPU").toUpperCase()}</span>
        </div>
      </aside>
    `,t.querySelectorAll(".mac-nav-btn[data-route]").forEach(v=>{v.addEventListener("click",()=>h.navigate(v.dataset.route))}),(i=t.querySelector("#sidebarCollapseBtn"))==null||i.addEventListener("click",()=>{window.innerWidth<=768?l.setMobileSidebar(!1):l.toggleSidebar()});let f=t.querySelector("#sidebarFilterInput");f&&f.addEventListener("input",v=>{e=v.target.value;let P=f.selectionStart;n();let E=t.querySelector("#sidebarFilterInput");E&&(E.focus(),E.setSelectionRange(P,P))})},a=document.getElementById("sidebarBackdrop");a==null||a.addEventListener("click",()=>l.setMobileSidebar(!1));let r=u=>{var c;a==null||a.classList.toggle("open",!!u),(c=t.querySelector("#appSidebar"))==null||c.classList.toggle("mobile-open",!!u)};p.on("route:changed",n),p.on("sidebar:toggle",n),p.on("sidebar:mobile",r),p.on("auth:changed",n),p.on("workspace:updated",n),p.on("health:updated",n),p.on("working:changed",n),B.subscribe(n),n()}function Q(t){t.innerHTML=`
    <main class="workspace-container" id="mainWorkspaceViewport">
      <div class="workspace-content" id="workspaceContent">
        <!-- Dynamic Module Page Mounted Here -->
      </div>
    </main>
  `}var L=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function ot(t){return t?t<1024?`${t} B`:t<1048576?`${(t/1024).toFixed(1)} KB`:`${(t/1048576).toFixed(1)} MB`:"0 B"}function Z(t){let e=()=>{var C,q;let s=l.getState();if(!s.inspectorOpen){let o=t.querySelector("#macInspector");o?o.classList.add("closed"):t.innerHTML='<aside class="mac-inspector closed" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh"></aside>';return}let n=k.getModuleByRoute(h.getCurrentRoute()),a=s.systemHealth||{},r=Array.from(B.jobs.values()).slice(-5).reverse(),u=x.projects.find(o=>o.id===s.activeProjectId),c=s.inspectorContext,$="";if(c&&c.type==="file"&&c.file){let o=c.file;$=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Thu\u1ED9c t\xEDnh t\u1EC7p</div>
          <div class="mac-insp-card">
            ${o.kind==="image"?`<img src="${L(o.url)}" alt="${L(o.name)}" style="width:100%;border-radius:8px;margin-bottom:10px;max-height:180px;object-fit:contain;background:var(--bg-app);" />`:""}
            <div style="font-weight:600;word-break:break-word;margin-bottom:8px;">${L(o.name)}</div>
            <div class="mac-insp-kv"><span>Lo\u1EA1i</span><b>${L(o.kind)}</b></div>
            <div class="mac-insp-kv"><span>K\xEDch th\u01B0\u1EDBc</span><b>${ot(o.size)}</b></div>
            <div class="mac-insp-kv"><span>Ngu\u1ED3n</span><b>${L(o.source||"Upload")}</b></div>
            <div class="mac-insp-kv"><span>Ch\u1EE7 s\u1EDF h\u1EEFu</span><b>${L(o.owner||"\u2014")}</b></div>
          </div>
          <div style="display:flex;gap:8px;">
            <a class="btn btn-primary btn-sm" style="flex:1;justify-content:center;" href="${L(o.url)}?download=1" download="${L(o.name)}">${g("download",14,2)} T\u1EA3i xu\u1ED1ng</a>
            <a class="btn btn-secondary btn-sm" href="${L(o.url)}" target="_blank" rel="noopener">${g("eye",14,2)} M\u1EDF</a>
          </div>
        </div>
      `}else if(n&&!["catalog","chat","projects","files","apps","login","admin"].includes(n.id)){let o=l.isFavorite(n.id);$=`
        <div class="mac-insp-section">
          <div class="mac-insp-title">Th\xF4ng tin \u1EE9ng d\u1EE5ng</div>
          <div class="mac-insp-card">
            <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${L(n.name)}</div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px;">${L(n.description||"")}</div>
            <div class="mac-insp-kv"><span>Danh m\u1EE5c</span><b>${L(n.category||"AI Tool")}</b></div>
            <div class="mac-insp-kv"><span>\u0110\u01B0\u1EDDng d\u1EABn</span><code>${L(n.route)}</code></div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="inspFavBtn" style="width:100%;justify-content:center;">
            ${g("star",14,2)} ${o?"B\u1ECF ghim kh\u1ECFi Favorites":"Ghim v\xE0o Favorites"}
          </button>
        </div>
      `}$+=`
      <div class="mac-insp-section">
        <div class="mac-insp-title">Ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n</div>
        <div class="mac-insp-card">
          ${u?`
            <div style="font-weight:600;margin-bottom:4px;">${L(u.name)}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">${L(u.description||"Ch\u01B0a c\xF3 m\xF4 t\u1EA3")}</div>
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
          <div class="mac-insp-kv"><span>AI Engine</span><b>${a.status==="ok"?"S\u1EB5n s\xE0ng":"\u0110ang k\u1EBFt n\u1ED1i"}</b></div>
          <div class="mac-insp-kv"><span>Thi\u1EBFt b\u1ECB</span><b>${L((a.device||"CPU").toUpperCase())}</b></div>
          <div class="mac-insp-kv"><span>Ollama Models</span><b>${x.ollamaModels.length}</b></div>
        </div>
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">T\xE1c v\u1EE5 g\u1EA7n \u0111\xE2y</div>
        ${r.length?r.map(o=>`
          <div class="mac-insp-card" style="cursor:pointer;" data-insp-nav="${L(o.route||"/")}">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12.5px;">
              <span>${L(o.title||o.module)}</span>
              <span style="color:${o.status==="completed"?"var(--status-success)":o.status==="failed"?"var(--status-error)":"var(--accent-primary)"};">${L(o.status)}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${L(o.message||"")}</div>
          </div>`).join(""):'<div class="mac-insp-card" style="color:var(--text-muted);">Ch\u01B0a c\xF3 t\xE1c v\u1EE5 ch\u1EA1y n\u1EC1n.</div>'}
      </div>
    `,t.innerHTML=`
      <aside class="mac-inspector ${s.inspectorOpen?"":"closed"}" id="macInspector" aria-label="Inspector ng\u1EEF c\u1EA3nh">
        <div class="mac-insp-head">
          <span>Inspector</span>
          <button type="button" class="mac-icon-btn" id="inspCloseBtn" title="\u0110\xF3ng Inspector" aria-label="\u0110\xF3ng Inspector">
            ${g("x",15,2)}
          </button>
        </div>
        <div class="mac-insp-body">
          ${$}
        </div>
      </aside>
    `,(C=t.querySelector("#inspCloseBtn"))==null||C.addEventListener("click",()=>l.toggleInspector(!1)),(q=t.querySelector("#inspFavBtn"))==null||q.addEventListener("click",()=>{n&&l.toggleFavorite(n.id)}),t.querySelectorAll("[data-insp-nav]").forEach(o=>{o.addEventListener("click",()=>h.navigate(o.dataset.inspNav))})};p.on("inspector:toggle",e),p.on("inspector:context",e),p.on("route:changed",()=>{l.state.inspectorContext=null,e()}),p.on("health:updated",e),p.on("favorites:changed",e),p.on("project:active",e),p.on("workspace:updated",e),B.subscribe(e),e()}var V=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function J(t){let e=()=>{var q;let s=l.getState(),n=String(h.getCurrentRoute()||"/").toLowerCase();(q=document.getElementById("sonxitShell"))==null||q.classList.toggle("sonxit-dock-hidden",!s.dockVisible);let a=new Set(Array.from(B.jobs.values()).filter(o=>o.status==="processing"||o.status==="queued").map(o=>o.module)),r=[{id:"catalog",name:"Home",route:"/",icon:g("home",20,1.85)},{id:"chat",name:"AI Assistant",route:"/chat",icon:g("chat",20,1.85)},{id:"projects",name:"Projects",route:"/projects",icon:g("projects",20,1.85)},{id:"files",name:"Files",route:"/files",icon:g("files",20,1.85)}],u=s.favorites.slice(0,4).map(o=>k.getModuleById(o)).filter(o=>o&&!o.hidden).map(o=>({id:o.id,name:o.name,route:o.route,icon:H(o,20,1.85)})),c=[{id:"apps",name:"Applications",route:"/apps",icon:g("apps",20,1.85)},{id:"login",name:"Settings & Account",route:"/login",icon:g("settings",20,1.85)}],$=o=>{let y=o.route.toLowerCase()===n,m=a.has(o.id);return`
        <button type="button" class="mac-dock-item ${y?"active":""} ${m?"running":""}" data-dock-route="${V(o.route)}" aria-label="${V(o.name)}">
          ${o.icon}
          <span class="mac-dock-tip">${V(o.name)}</span>
        </button>`},C=[{name:"Home",route:"/",icon:"home"},{name:"AI Chat",route:"/chat",icon:"chat"},{name:"Projects",route:"/projects",icon:"projects"},{name:"Files",route:"/files",icon:"files"},{name:"Apps",route:"/apps",icon:"apps"}];t.innerHTML=`
      <nav class="mac-dock" aria-label="Application Dock">
        ${r.map($).join("")}
        ${u.length?'<span class="mac-dock-sep" aria-hidden="true"></span>'+u.map($).join(""):""}
        <span class="mac-dock-sep" aria-hidden="true"></span>
        ${c.map($).join("")}
      </nav>

      <nav class="mac-mobile-tabs" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng di \u0111\u1ED9ng">
        ${C.map(o=>`
          <button type="button" class="mac-mob-tab ${o.route.toLowerCase()===n?"active":""}" data-dock-route="${o.route}">
            ${g(o.icon,19,1.9)}
            <span>${o.name}</span>
          </button>`).join("")}
      </nav>
    `,t.querySelectorAll("[data-dock-route]").forEach(o=>{o.addEventListener("click",()=>h.navigate(o.dataset.dockRoute))})};p.on("route:changed",e),p.on("dock:toggle",e),p.on("favorites:changed",e),B.subscribe(e),e()}var U=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function Y(t){let e=!1,s="",n=0,a=[];t.innerHTML=`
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
  `;let r=t.querySelector("#macCmdOverlay"),u=t.querySelector("#macCmdInput"),c=t.querySelector("#macCmdResults"),$=()=>{let m=s.trim().toLowerCase(),w=[];k.getAllModules().filter(b=>!b.hidden).forEach(b=>{let d=`${b.name} ${b.category||""} ${b.description||""} ${b.route}`.toLowerCase();(!m||d.includes(m))&&w.push({group:"Applications",label:b.name,meta:b.category||"Workspace",icon:H(b,16,1.85),run:()=>h.navigate(b.route)})}),x.projects.forEach(b=>{(!m||`${b.name} ${b.description||""}`.toLowerCase().includes(m))&&w.push({group:"Projects",label:b.name,meta:"Project",icon:g("projects",16,1.85),run:()=>{l.setActiveProject(b.id),h.navigate("/projects")}})}),x.conversations.forEach(b=>{(!m||(b.title||"").toLowerCase().includes(m))&&w.push({group:"Conversations",label:b.title||"Cu\u1ED9c tr\xF2 chuy\u1EC7n",meta:`${(b.messages||[]).length} tin nh\u1EAFn`,icon:g("chat",16,1.85),run:()=>{sessionStorage.setItem("sonxit_open_conv",b.id),h.navigate("/chat")}})}),x.files.forEach(b=>{(!m||(b.name||"").toLowerCase().includes(m))&&w.push({group:"Files",label:b.name,meta:b.kind||"file",icon:g("file",16,1.85),run:()=>{l.setInspectorContext({type:"file",file:b}),l.toggleInspector(!0),h.navigate("/files")}})}),[{label:"B\u1EAFt \u0111\u1EA7u cu\u1ED9c tr\xF2 chuy\u1EC7n AI m\u1EDBi",meta:"Command",icon:g("plus",16,2),run:async()=>{await x.createConversation({}),h.navigate("/chat")}},{label:"T\u1EA1o d\u1EF1 \xE1n m\u1EDBi",meta:"Command",icon:g("projects",16,1.85),run:()=>{h.navigate("/projects"),setTimeout(()=>p.emit("projects:open-new"),60)}},{label:"Chuy\u1EC3n giao di\u1EC7n S\xE1ng / T\u1ED1i",meta:"View",icon:g("sun",16,1.85),run:()=>l.toggleTheme()},{label:"\u1EA8n / Hi\u1EC7n Thanh b\xEAn (Sidebar)",meta:"View",icon:g("sidebar",16,1.85),run:()=>l.toggleSidebar()},{label:"\u1EA8n / Hi\u1EC7n Inspector",meta:"View",icon:g("inspector",16,1.85),run:()=>l.toggleInspector()}].forEach(b=>{(!m||b.label.toLowerCase().includes(m))&&w.push({group:"Commands",...b})}),m&&w.push({group:"ZEROXAI",label:`H\u1ECFi ZEROXAI: "${s.trim()}"`,meta:"Run AI",icon:g("spark",16,1.9),run:()=>{x.pendingPrompt={content:s.trim(),attachments:[]},h.navigate("/chat")}}),a=w.slice(0,18),n>=a.length&&(n=0)},C=()=>{if($(),!a.length){c.innerHTML='<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">Kh\xF4ng t\xECm th\u1EA5y k\u1EBFt qu\u1EA3 ph\xF9 h\u1EE3p.</div>';return}let m="",w="";a.forEach((A,I)=>{A.group!==w&&(m+=`<div class="mac-cmd-group">${U(A.group)}</div>`,w=A.group),m+=`
        <button type="button" class="mac-cmd-row ${I===n?"selected":""}" data-idx="${I}">
          <span style="display:inline-flex;color:var(--text-secondary);">${A.icon}</span>
          <span>${U(A.label)}</span>
          <small>${U(A.meta)}</small>
        </button>`}),c.innerHTML=m,c.querySelectorAll(".mac-cmd-row").forEach(A=>{A.addEventListener("click",()=>y(Number(A.dataset.idx)))})},q=()=>{e=!0,s="",n=0,u.value="",r.classList.add("open"),C(),requestAnimationFrame(()=>u.focus())},o=()=>{e=!1,r.classList.remove("open")},y=m=>{let w=a[m];w&&(o(),Promise.resolve(w.run()).catch(()=>{}))};u.addEventListener("input",()=>{s=u.value,n=0,C()}),u.addEventListener("keydown",m=>{m.key==="ArrowDown"?(m.preventDefault(),n=(n+1)%Math.max(a.length,1),C()):m.key==="ArrowUp"?(m.preventDefault(),n=(n-1+Math.max(a.length,1))%Math.max(a.length,1),C()):m.key==="Enter"?(m.preventDefault(),y(n)):m.key==="Escape"&&(m.preventDefault(),o())}),r.addEventListener("click",m=>{m.target===r&&o()}),p.on("spotlight:open",()=>e?o():q())}var R=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function st(t){let e=Math.max(1,Math.floor((Date.now()-(t||Date.now()))/1e3));return e<60?`${e}s tr\u01B0\u1EDBc`:e<3600?`${Math.floor(e/60)}p tr\u01B0\u1EDBc`:e<86400?`${Math.floor(e/3600)}g tr\u01B0\u1EDBc`:new Date(t).toLocaleDateString("vi-VN")}function tt(t){let e=!1,s=()=>{var r,u;let n=l.getState().notifications||[],a=Array.from(B.jobs.values()).filter(c=>c.status==="processing"||c.status==="queued");t.innerHTML=`
      <div class="mac-notif-panel ${e?"open":""}" id="macNotifPanel" role="dialog" aria-label="Trung t\xE2m th\xF4ng b\xE1o">
        <div class="mac-notif-head">
          <span>Th\xF4ng b\xE1o & Ho\u1EA1t \u0111\u1ED9ng</span>
          <div style="display:flex;gap:6px;">
            ${n.some(c=>!c.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifMarkAll" style="padding:3px 8px;font-size:11.5px;">\u0110\xE3 \u0111\u1ECDc h\u1EBFt</button>':""}
            ${n.some(c=>c.read)?'<button type="button" class="btn btn-secondary btn-sm" id="notifClearRead" style="padding:3px 8px;font-size:11.5px;">X\xF3a \u0111\xE3 \u0111\u1ECDc</button>':""}
          </div>
        </div>
        <div class="mac-notif-list">
          ${a.map(c=>`
            <div class="mac-notif-item unread" data-notif-route="${R(c.route||"/")}">
              <div style="display:flex;justify-content:space-between;font-weight:600;font-size:12.5px;">
                <span>\u0110ang ch\u1EA1y: ${R(c.title||c.module)}</span>
                <span style="color:var(--accent-primary);">${c.progress||0}%</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${R(c.message||"\u0110ang x\u1EED l\xFD\u2026")}</div>
            </div>`).join("")}

          ${n.length?n.map(c=>`
            <div class="mac-notif-item ${c.read?"":"unread"}" data-notif-id="${R(c.id)}" data-notif-route="${R(c.route||"")}">
              <div style="display:flex;justify-content:space-between;gap:8px;font-weight:600;font-size:12.5px;">
                <span>${R(c.title)}</span>
                <small style="color:var(--text-muted);font-weight:400;">${st(c.created_at)}</small>
              </div>
              ${c.body?`<div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${R(c.body)}</div>`:""}
            </div>`).join(""):a.length?"":`
              <div style="padding:28px 16px;text-align:center;color:var(--text-muted);font-size:12.5px;">
                <div style="margin-bottom:6px;opacity:0.6;">${g("bell",22,1.6)}</div>
                Ch\u01B0a c\xF3 th\xF4ng b\xE1o n\xE0o.
              </div>`}
        </div>
      </div>
    `,(r=t.querySelector("#notifMarkAll"))==null||r.addEventListener("click",c=>{c.stopPropagation(),l.markAllNotificationsRead()}),(u=t.querySelector("#notifClearRead"))==null||u.addEventListener("click",c=>{c.stopPropagation(),l.clearReadNotifications()}),t.querySelectorAll(".mac-notif-item").forEach(c=>{c.addEventListener("click",()=>{c.dataset.notifId&&l.markNotificationRead(c.dataset.notifId),c.dataset.notifRoute&&h.navigate(c.dataset.notifRoute),e=!1,s()})})};p.on("notif:toggle",()=>{e=!e,s()}),p.on("notifications:changed",s),B.subscribe(s),document.addEventListener("click",n=>{e&&!t.contains(n.target)&&!n.target.closest("#macNotifBtn")&&(e=!1,s())}),s()}var j=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function it(){let t=new Date().getHours();return t<12?"Ch\xE0o bu\u1ED5i s\xE1ng":t<18?"Ch\xE0o bu\u1ED5i chi\u1EC1u":"Ch\xE0o bu\u1ED5i t\u1ED1i"}var et={id:"catalog",name:"Home",route:"/",icon:"\u{1F3E0}",category:"Workspace",description:"SONXIT AI Command Center \u2014 trung t\xE2m \u0111i\u1EC1u ph\u1ED1i AI, d\u1EF1 \xE1n v\xE0 c\xF4ng c\u1EE5",status:"active",_unsub:null,_attachments:[],render(t){this.unmount(t),this._attachments=[];let e=()=>{var M;let r=S.user,u=l.getState(),c=r?`, ${j(r.name||r.email.split("@")[0])}`:"",$=x.capabilities.length?x.capabilities.slice(0,4):[{id:"image",title:"Ch\u1EC9nh s\u1EEDa & n\xE2ng c\u1EA5p \u1EA3nh",subtitle:"Image Workspace",route:"/Image",icon:"image"},{id:"genreport",title:"T\u1EA1o b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9",subtitle:"GenReport (.docx)",route:"/genreport",icon:"genreport"},{id:"whisper",title:"B\xF3c b\u0103ng \xE2m thanh",subtitle:"Whisper Speech AI",route:"/Whisper",icon:"whisper"},{id:"legal",title:"Tra c\u1EE9u ph\xE1p lu\u1EADt",subtitle:"Legal RAG AI",route:"/legal",icon:"legal"}],C=x.conversations.slice(0,4),q=x.projects.slice(0,4),o=u.favorites.map(i=>k.getModuleById(i)).filter(i=>i&&!i.hidden).slice(0,6);t.innerHTML=`
        <div class="sx-home">
          <header class="sx-home-hero">
            <span class="sx-home-eyebrow">WORKSPACE / HOME</span>
            <h1 class="sx-home-title">${it()}${c}.</h1>
            <p class="sx-home-sub">B\u1EA1n mu\u1ED1n ho\xE0n th\xE0nh c\xF4ng vi\u1EC7c g\xEC h\xF4m nay?</p>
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
                  ${x.projects.map(i=>`<option value="${j(i.id)}" ${i.id===u.activeProjectId?"selected":""}>${j(i.name)}</option>`).join("")}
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
                <button type="button" class="sx-cap-card" data-cap-route="${j(i.route)}" data-cap-prompt="${j(i.prompt||"")}">
                  <span class="sx-cap-ic">${g(i.icon||i.id,18,1.85)}</span>
                  <div>
                    <b>${j(i.title)}</b>
                    <small>${j(i.subtitle||"")}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>

          <section class="sx-overview-grid" aria-label="T\u1ED5ng quan kh\xF4ng gian l\xE0m vi\u1EC7c">
            <div class="sx-card">
              <div class="sx-section-head">
                <h2>H\u1ED9i tho\u1EA1i g\u1EA7n \u0111\xE2y</h2>
                <button type="button" class="sx-link-btn" data-go="/chat">M\u1EDF AI Assistant \u2192</button>
              </div>
              ${C.length?C.map(i=>`
                <button type="button" class="sx-list-row" data-open-conv="${j(i.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--text-muted);display:inline-flex;">${g("chat",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${j(i.title)}</span>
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
              ${q.length?q.map(i=>`
                <button type="button" class="sx-list-row" data-open-proj="${j(i.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--accent-primary);display:inline-flex;">${g("projects",15,1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${j(i.name)}</span>
                  </span>
                  <small>${j(i.status||"active")}</small>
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
              ${o.map(i=>`
                <button type="button" class="sx-cap-card" data-go="${j(i.route)}">
                  <span class="sx-cap-ic">${H(i,18,1.85)}</span>
                  <div style="min-width:0;">
                    <b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${j(i.name)}</b>
                    <small>${j(i.category)}</small>
                  </div>
                </button>`).join("")}
            </div>
          </section>
        </div>
      `;let y=t.querySelector("#homeComposer"),m=t.querySelector("#homePromptInput"),w=t.querySelector("#homeFileInput"),A=t.querySelector("#homeAttachList"),I=t.querySelector("#homeProjectSelect"),b=()=>{A.innerHTML=this._attachments.map((i,v)=>`
          <span class="sx-attach-chip">
            ${g("file",12,2)} <span>${j(i.name)}</span>
            <button type="button" data-rm-att="${v}" aria-label="X\xF3a t\u1EC7p">${g("x",12,2)}</button>
          </span>`).join(""),A.querySelectorAll("[data-rm-att]").forEach(i=>{i.onclick=()=>{this._attachments.splice(Number(i.dataset.rmAtt),1),b()}})},d=i=>{Array.from(i||[]).forEach(v=>{this._attachments.length<6&&this._attachments.push(v)}),b()};(M=t.querySelector("#homeAttachBtn"))==null||M.addEventListener("click",()=>w==null?void 0:w.click()),w==null||w.addEventListener("change",()=>{d(w.files),w.value=""}),I==null||I.addEventListener("change",()=>l.setActiveProject(I.value||null)),y==null||y.addEventListener("dragover",i=>{i.preventDefault(),y.classList.add("drag-over")}),y==null||y.addEventListener("dragleave",()=>y.classList.remove("drag-over")),y==null||y.addEventListener("drop",i=>{var v;i.preventDefault(),y.classList.remove("drag-over"),d((v=i.dataTransfer)==null?void 0:v.files)});let f=async()=>{let i=((m==null?void 0:m.value)||"").trim();if(!i&&!this._attachments.length)return;let v=[];for(let P of this._attachments)if(x.isServerBacked())try{let E=await x.uploadFile(P,{project_id:(I==null?void 0:I.value)||null,source:"Home Composer"});v.push({id:E.id,name:E.name,url:E.url,kind:E.kind})}catch{v.push({name:P.name,kind:"file"})}else v.push({name:P.name,kind:"file"});x.pendingPrompt={content:i,attachments:v,project_id:(I==null?void 0:I.value)||null},h.navigate("/chat")};y==null||y.addEventListener("submit",i=>{i.preventDefault(),f()}),m==null||m.addEventListener("keydown",i=>{i.key==="Enter"&&!i.shiftKey&&(i.preventDefault(),f())}),t.querySelectorAll("[data-cap-route]").forEach(i=>{i.addEventListener("click",()=>h.navigate(i.dataset.capRoute))}),t.querySelectorAll("[data-go]").forEach(i=>{i.addEventListener("click",()=>h.navigate(i.dataset.go))}),t.querySelectorAll("[data-open-conv]").forEach(i=>{i.addEventListener("click",()=>{sessionStorage.setItem("sonxit_open_conv",i.dataset.openConv),h.navigate("/chat")})}),t.querySelectorAll("[data-open-proj]").forEach(i=>{i.addEventListener("click",()=>{l.setActiveProject(i.dataset.openProj),h.navigate("/projects")})})},s=p.on("workspace:updated",e),n=p.on("favorites:changed",e),a=p.on("auth:changed",e);this._unsub=()=>{s==null||s(),n==null||n(),a==null||a()},e()},unmount(t){this._unsub&&this._unsub(),this._unsub=null,t&&(t.innerHTML="")}};var F=t=>String(t!=null?t:"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),z=(t,e="info")=>p.emit("toast:show",{message:t,type:e}),ct={whisper:"Whisper Speech AI",voxcpm:"VoxCPM Voice AI",image:"N\xE9t \u1EA2nh AI",genreport:"B\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9",legal:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",spacet:"SpaceT",reviewingcv:"Reviewing CV",accounting:"K\u1EBF to\xE1n AI",video:"Video Workspace",trading:"Trading AI",worldview:"5 ph\xFAt chuy\u1EC7n th\u1EBF gi\u1EDBi",webdesigner:"Web Designer",image3d:"Image 3D"},nt={id:"login",name:"T\xE0i kho\u1EA3n",route:"/login",icon:"\u{1F464}",category:"Platform",description:"\u0110\u0103ng nh\u1EADp v\xE0 qu\u1EA3n l\xFD t\xE0i kho\u1EA3n",status:"active",hidden:!0,_tab:"login",async render(t){await S.refresh();let e=S.user;if(e)return this._account(t,e);t.innerHTML=`
      ${W(this,{title:'\u0110\u0103ng nh\u1EADp <span class="thin">\u0111\u1EC3 d\xF9ng</span> c\xF4ng c\u1EE5 AI',sub:"T\xE0i kho\u1EA3n m\u1EDBi c\u1EA7n \u0111\u01B0\u1EE3c qu\u1EA3n tr\u1ECB vi\xEAn duy\u1EC7t v\xE0 c\u1EA5p quy\u1EC1n t\u1EEBng c\xF4ng c\u1EE5 tr\u01B0\u1EDBc khi s\u1EED d\u1EE5ng.",word:"Login",meta:["B\u1EA3o m\u1EADt","Admin c\u1EA5p quy\u1EC1n","D\u1EEF li\u1EC7u ri\xEAng t\u01B0"]})}
      <div class="mp-body" style="max-width:560px;">
        <div class="mp-panel">
          <div class="au-tabs">
            <button type="button" data-tab="login" class="${this._tab==="login"?"on":""}">\u0110\u0103ng nh\u1EADp</button>
            <button type="button" data-tab="register" class="${this._tab==="register"?"on":""}">\u0110\u0103ng k\xFD</button>
          </div>
          <form id="au-form" autocomplete="on"></form>
        </div>
      </div>`;let s=t.querySelector("#au-form"),n=()=>{let a=this._tab==="register";s.innerHTML=`
        ${a?'<div class="form-group"><label class="form-label" for="au-name">H\u1ECD t\xEAn</label><input class="form-input" id="au-name" name="name" autocomplete="name" placeholder="Nguy\u1EC5n V\u0103n A" /></div>':""}
        <div class="form-group"><label class="form-label" for="au-email">${a?"Email":"Email / T\xEAn \u0111\u0103ng nh\u1EADp"}</label><input class="form-input" id="au-email" type="${a?"email":"text"}" name="email" autocomplete="${a?"email":"username"}" required placeholder="${a?"ban@example.com":"Email ho\u1EB7c t\xEAn \u0111\u0103ng nh\u1EADp"}" /></div>
        <div class="form-group"><label class="form-label" for="au-password">M\u1EADt kh\u1EA9u</label><input class="form-input" id="au-password" type="password" name="password" required minlength="${a?8:1}" autocomplete="${a?"new-password":"current-password"}" placeholder="${a?"T\u1ED1i thi\u1EC3u 8 k\xFD t\u1EF1":""}" /></div>
        ${a&&S.needsAdminSetup?'<div class="form-group"><label class="form-label" for="au-setup">M\xE3 c\xE0i \u0111\u1EB7t admin <span style="text-transform:none;letter-spacing:0;color:var(--text-dim)">(ch\u1EC9 d\xF9ng cho email qu\u1EA3n tr\u1ECB l\u1EA7n \u0111\u1EA7u)</span></label><input class="form-input" id="au-setup" name="setup_code" autocomplete="off" /></div>':""}
        <div id="au-err" class="mp-error" role="alert" style="display:none;margin-bottom:16px;"></div>
        <button class="btn btn-primary btn-block btn-lg" type="submit">${a?"T\u1EA1o t\xE0i kho\u1EA3n":"\u0110\u0103ng nh\u1EADp"}</button>
        ${a?'<div class="mp-hint" style="margin-top:14px;">'+g("bulb",15,2)+"<span>Sau khi \u0111\u0103ng k\xFD, qu\u1EA3n tr\u1ECB vi\xEAn s\u1EBD duy\u1EC7t v\xE0 c\u1EA5p quy\u1EC1n cho b\u1EA1n.</span></div>":'<div class="mp-hint" style="margin-top:14px;">'+g("lock",15,2)+"<span>Qu\xEAn m\u1EADt kh\u1EA9u? Li\xEAn h\u1EC7 qu\u1EA3n tr\u1ECB vi\xEAn \u0111\u1EC3 \u0111\u01B0\u1EE3c \u0111\u1EB7t l\u1EA1i.</span></div>"}`};n(),t.querySelectorAll("[data-tab]").forEach(a=>{a.onclick=()=>{this._tab=a.dataset.tab,t.querySelectorAll("[data-tab]").forEach(r=>r.classList.toggle("on",r===a)),n()}}),s.onsubmit=async a=>{a.preventDefault();let r=Object.fromEntries(new FormData(s)),u=s.querySelector("#au-err"),c=s.querySelector("button[type=submit]");u.style.display="none",c.disabled=!0;try{this._tab==="register"?await S.register(r):await S.login(r.email,r.password);let $=sessionStorage.getItem("pm_next");sessionStorage.removeItem("pm_next"),z("\u0110\u0103ng nh\u1EADp th\xE0nh c\xF4ng","success"),h.navigate(S.isActive()?$||"/":"/login")}catch($){u.textContent=$.message,u.style.display="flex",c.disabled=!1}}},_account(t,e){var n;let s=e.status!=="active";t.innerHTML=`
      ${W(this,{title:s?'T\xE0i kho\u1EA3n <span class="thin">\u0111ang ch\u1EDD</span> duy\u1EC7t':`Xin ch\xE0o, <span class="thin">${F(e.name||e.email)}</span>`,sub:s?"Qu\u1EA3n tr\u1ECB vi\xEAn s\u1EBD duy\u1EC7t t\xE0i kho\u1EA3n v\xE0 c\u1EA5p quy\u1EC1n c\xF4ng c\u1EE5 cho b\u1EA1n. B\u1EA1n c\xF3 th\u1EC3 quay l\u1EA1i trang n\xE0y sau.":"\u0110\xE2y l\xE0 c\xE1c c\xF4ng c\u1EE5 b\u1EA1n \u0111\u01B0\u1EE3c ph\xE9p s\u1EED d\u1EE5ng.",word:"Account",meta:[e.role==="admin"?"Qu\u1EA3n tr\u1ECB vi\xEAn":"Th\xE0nh vi\xEAn",F(e.email)]})}
      <div class="mp-body" style="max-width:900px;">
        <div class="mp-panel">
          ${_("01","Quy\u1EC1n","truy c\u1EADp")}
          ${s?`<div class="mp-empty"><div class="mp-drop-ic">${g("lock",22)}</div>Ch\u01B0a c\xF3 quy\u1EC1n n\xE0o. Vui l\xF2ng ch\u1EDD qu\u1EA3n tr\u1ECB vi\xEAn duy\u1EC7t.</div>`:`<div class="au-mods">${e.modules.map(a=>`<a class="au-mod" href="#" data-go="${a}">${F(ct[a]||a)}</a>`).join("")||'<span style="color:var(--text-dim)">Ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5p c\xF4ng c\u1EE5 n\xE0o.</span>'}</div>`}
          ${e.role==="admin"?`<div style="margin-top:22px;"><button class="btn btn-primary" id="au-admin">${g("grid",16,2)} M\u1EDF trang qu\u1EA3n tr\u1ECB</button></div>`:""}
        </div>
        <div class="mp-panel">
          ${_("02","\u0110\u1ED5i","m\u1EADt kh\u1EA9u")}
          <form id="au-pw" style="max-width:420px;">
            <div class="form-group"><label class="form-label" for="au-pw-old">M\u1EADt kh\u1EA9u c\u0169</label><input class="form-input" id="au-pw-old" type="password" name="old" required autocomplete="current-password" /></div>
            <div class="form-group"><label class="form-label" for="au-pw-new">M\u1EADt kh\u1EA9u m\u1EDBi</label><input class="form-input" id="au-pw-new" type="password" name="new" required minlength="8" autocomplete="new-password" /></div>
            <button class="btn btn-secondary" type="submit">C\u1EADp nh\u1EADt m\u1EADt kh\u1EA9u</button>
          </form>
        </div>
        <div><button class="btn btn-secondary" id="au-out">\u0110\u0103ng xu\u1EA5t</button></div>
      </div>`,t.querySelectorAll("[data-go]").forEach(a=>{a.onclick=r=>{var c;r.preventDefault();let u=(c=window.moduleRegistry)==null?void 0:c.getModuleById(a.dataset.go);h.navigate(u?u.route:"/")}}),(n=t.querySelector("#au-admin"))==null||n.addEventListener("click",()=>h.navigate("/admin")),t.querySelector("#au-out").onclick=async()=>{await S.logout(),h.navigate("/")},t.querySelector("#au-pw").onsubmit=async a=>{a.preventDefault();let r=a.target;try{await S.changePassword(r.old.value,r.new.value),r.reset(),z("\u0110\xE3 \u0111\u1ED5i m\u1EADt kh\u1EA9u","success")}catch(u){z(u.message,"error")}}},unmount(){}};function T(t,e){let s=null,n=null,a={...t,async render(r){if(!s){r.innerHTML='<div class="lazy-loading"><span class="spinner"></span></div>';try{s=await(n||(n=e()))}catch(u){throw n=null,u}if(h.currentModule!==a)return}return s.render(r)},unmount(r){var u;(u=s==null?void 0:s.unmount)==null||u.call(s,r)},preload(){return!s&&!n&&(n=e().then(r=>s=r,r=>{throw n=null,r})),n}};return a}var rt=T({id:"chat",name:"AI Assistant",route:"/chat",icon:"\u{1F4AC}",category:"Workspace",status:"active",description:"Tr\xF2 chuy\u1EC7n v\u1EDBi ZEROXAI (c\u1EE7a buitienthanhdev), qu\u1EA3n l\xFD d\u1EF1 \xE1n, th\u01B0 m\u1EE5c t\u1EC7p v\xE0 \u0111i\u1EC1u ph\u1ED1i c\xF4ng c\u1EE5"},()=>import("./c-XE5DL2OF.js").then(t=>t.chatModule)),dt=T({id:"studio",name:"Agent Studio",route:"/agent-studio",icon:"\u26A1",category:"Workspace",status:"active",description:"M\xF4i tr\u01B0\u1EDDng Multi-Agent Hybrid (Visual Canvas \xB7 Playwright Browser \xB7 Code \xB7 Replay)"},()=>import("./c-LL64SA27.js").then(t=>t.studioModule)),lt=T({id:"projects",name:"Projects",route:"/projects",icon:"\u{1F5C2}\uFE0F",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD kh\xF4ng gian d\u1EF1 \xE1n: h\u1ED9i tho\u1EA1i, t\u1EC7p, \u0111\u1EA7u vi\u1EC7c v\xE0 c\xF4ng c\u1EE5 AI li\xEAn k\u1EBFt"},()=>import("./c-M5JGF4T3.js").then(t=>t.projectsModule)),pt=T({id:"files",name:"Files & Assets",route:"/files",icon:"\u{1F4C1}",category:"Workspace",status:"active",description:"Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn, t\xE0i li\u1EC7u v\xE0 t\xE0i nguy\xEAn t\u1EA1o b\u1EDFi AI theo phong c\xE1ch Finder"},()=>import("./c-VSQWGB7D.js").then(t=>t.filesModule)),ut=T({id:"apps",name:"Applications",route:"/apps",icon:"\u229E",category:"Workspace",status:"active",description:"Kh\xE1m ph\xE1 v\xE0 m\u1EDF nhanh to\xE0n b\u1ED9 \u1EE9ng d\u1EE5ng AI trong h\u1EC7 sinh th\xE1i ZEROXAI"},()=>import("./c-RPNBHCHX.js").then(t=>t.appsModule)),mt=T({id:"system",name:"T\xECnh tr\u1EA1ng m\xE1y",route:"/system-status",icon:"\u{1F4CA}",category:"System",status:"active",description:"Theo d\xF5i CPU, RAM, GPU, th\u1EE9 t\u1EF1 module AI \u0111ang ch\u1EA1y v\xE0 model \u0111ang chi\u1EBFm t\xE0i nguy\xEAn"},()=>import("./c-T34QDT3N.js").then(t=>t.systemStatusModule)),gt=T({id:"whisper",name:"Whisper Speech AI",route:"/Whisper",icon:"\u{1F399}\uFE0F",category:"Speech AI",status:"active",description:"B\xF3c b\u0103ng \xE2m thanh, d\u1ECBch thu\u1EADt v\xE0 xu\u1EA5t ph\u1EE5 \u0111\u1EC1 t\u1EF1 \u0111\u1ED9ng b\u1EB1ng m\xF4 h\xECnh OpenAI Whisper GPU."},()=>import("./c-HOS52JNP.js").then(t=>t.whisperModule)),ht=T({id:"voxcpm",name:"VoxCPM Voice AI",route:"/VoxCPM",icon:"\u{1F50A}",category:"Speech AI",status:"active",description:"VoxCPM2 (2B) \u2014 30 ng\xF4n ng\u1EEF, Voice Design & Cloning, 48kHz WAV. Ch\u1EA1y tr\u1EF1c ti\u1EBFp trong trang."},()=>import("./c-K4UEYBOA.js").then(t=>t.voxcpmModule)),vt=T({id:"image",name:"Image Workspace",route:"/Image",icon:"\u{1F5BC}\uFE0F",category:"Vision AI",status:"active",description:"Ch\u1EC9nh s\u1EEDa v\xE0 n\xE2ng c\u1EA5p \u1EA3nh b\u1EB1ng AI theo d\u1EF1 \xE1n: \u1EA3nh ngu\u1ED3n b\xEAn tr\xE1i, k\u1EBFt qu\u1EA3 b\xEAn ph\u1EA3i."},()=>import("./c-S2OHA3LQ.js").then(t=>t.imageModule)),bt=T({id:"genreport",name:"B\xE1o C\xE1o Ti\u1EBFn \u0110\u1ED9 (GenReport)",route:"/genreport",icon:"\u{1F4C4}",category:"Automation AI",status:"active",description:"T\u1EF1 \u0111\u1ED9ng sinh b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 k\u1EF9 thu\u1EADt chuy\xEAn s\xE2u b\u1EB1ng AI local (Ollama) v\xE0 xu\u1EA5t file Word (.docx) chu\u1EA9n doanh nghi\u1EC7p."},()=>import("./c-WKWRHD5Q.js").then(t=>t.genreportModule)),ft=T({id:"legal",name:"AI T\u01B0 v\u1EA5n ph\xE1p lu\u1EADt",route:"/legal",icon:"\u2696\uFE0F",category:"Legal AI",status:"active",description:"H\u1ECFi \u0111\xE1p ph\xE1p lu\u1EADt b\u1EB1ng AI \u2014 tr\u1EA3 l\u1EDDi c\xF3 c\u0103n c\u1EE9 \u0111i\u1EC1u lu\u1EADt, th\xE2n thi\u1EC7n v\xE0 \u0111\u1EA7y \u0111\u1EE7."},()=>import("./c-25X57ATV.js").then(t=>t.legalModule)),yt=T({id:"spacet",name:"SpaceT",route:"/SpaceT",icon:"\u{1F310}",category:"Geospatial",status:"active",description:"Qu\u1EA3 \u0111\u1ECBa c\u1EA7u 3D th\u1EDDi gian th\u1EF1c: m\xE1y bay, v\u1EC7 tinh, \u0111\u1ED9ng \u0111\u1EA5t, th\u1EDDi ti\u1EBFt (God's Eye View)."},()=>import("./c-VD4U2HYO.js").then(t=>t.spacetModule)),kt=T({id:"reviewingcv",name:"Reviewing CV",route:"/reviewingCV",icon:"\u{1F4C4}",category:"Career AI",status:"active",description:"Ch\u1EA5m CV theo tin tuy\u1EC3n d\u1EE5ng: \u0111i\u1EC3m ph\xF9 h\u1EE3p, ATS, \u0111\u1EC1 xu\u1EA5t s\u1EEDa t\u1EEBng d\xF2ng (b\u1ED9 quy t\u1EAFc ai-job-search)."},()=>import("./c-GAHEIHJR.js").then(t=>t.reviewingcvModule)),wt=T({id:"accounting",name:"K\u1EBF to\xE1n AI",route:"/accounting",icon:"\u{1F9FE}",category:"Finance AI",status:"active",description:"K\xE9o th\u1EA3 ch\u1EE9ng t\u1EEB, ra l\u1EC7nh b\u1EB1ng ti\u1EBFng Vi\u1EC7t: AI \u0111\u1ECDc ho\xE1 \u0111\u01A1n, sao k\xEA, Excel, \u0111\u1ED1i so\xE1t, \u0111\u1ECBnh kho\u1EA3n \u0111\u1EC1 xu\u1EA5t v\xE0 xu\u1EA5t b\xE1o c\xE1o c\xF3 ki\u1EC3m ch\u1EE9ng."},()=>import("./c-BH6UTI5O.js").then(t=>t.accountingModule)),xt=T({id:"video",name:"Video Workspace",route:"/video",icon:"\u{1F3AC}",category:"Video AI",status:"active",description:"T\u0103ng \u0111\u1ED9 ph\xE2n gi\u1EA3i, kh\u1EED nhi\u1EC5u, ph\u1EE5c h\u1ED3i video n\xE9n v\xE0 n\u1ED9i suy fps b\u1EB1ng REAL-Video-Enhancer tr\xEAn GPU ri\xEAng; c\xF3 x\u1EED l\xFD th\u1EED v\xE0 so s\xE1nh tr\u01B0\u1EDBc/sau."},()=>import("./c-T4TP6KMK.js").then(t=>t.videoModule)),$t=T({id:"trading",name:"Trading AI",route:"/trading",icon:"\u{1F4C8}",category:"Finance AI",status:"active",description:"Tr\u1EE3 l\xFD giao d\u1ECBch v\u1EDBi 74 skill c\u1EE7a claude-trading-skills: b\u1ED1i c\u1EA3nh th\u1ECB tr\u01B0\u1EDDng, s\xE0ng l\u1ECDc c\u1ED5 phi\u1EBFu, k\u1EBF ho\u1EA1ch l\u1EC7nh, qu\u1EA3n tr\u1ECB r\u1EE7i ro, nh\u1EADt k\xFD giao d\u1ECBch \u2014 ch\u1EA1y AI local."},()=>import("./c-P7HOLD7Y.js").then(t=>t.tradingModule)),St=T({id:"worldview",name:"5 ph\xFAt chuy\u1EC7n th\u1EBF gi\u1EDBi",route:"/5-phut-chuyen-the-gioi",icon:"\u{1F30F}",category:"Thinking AI",status:"active",description:"C\xF3 m\u1ED9t v\u1EA5n \u0111\u1EC1 m\xE0 ch\u01B0a c\xF3 ch\xEDnh ki\u1EBFn? \u0110\u1ECDc 5 ph\xFAt: th\u1EBF gi\u1EDBi 30 ng\xE0y qua \u0111ang n\xF3i g\xEC (Reddit, Hacker News, Polymarket, b\xE1o ch\xED) v\xE0 m\u1ED9t g\xF3c nh\xECn nh\xE2n sinh quan m\u1EDBi, ti\u1EBFn b\u1ED9."},()=>import("./c-ASYTQYWB.js").then(t=>t.worldviewModule)),Mt=T({id:"webdesigner",name:"Web Designer",route:"/web-designer",icon:"\u{1F3A8}",category:"Design AI",status:"active",description:"\u0110\u01B0a link m\u1ED9t trang web, AI quan s\xE1t v\xE0 d\u1EF1ng l\u1EA1i th\xE0nh HTML c\xF3 th\u1EC3 s\u1EEDa: \u1EA3nh ch\u1EE5p, font, m\xE0u, t\xE0i s\u1EA3n th\u1EADt, so s\xE1nh song song; xu\u1EA5t g\xF3i Next.js cho Claude Code."},()=>import("./c-BGGU4YWY.js").then(t=>t.webdesignerModule)),At=T({id:"image3d",name:"Image 3D",route:"/image-3D",icon:"\u{1F9CA}",category:"Design AI",status:"active",description:"T\u1EA3i m\u1ED9t ho\u1EB7c nhi\u1EC1u \u1EA3nh c\u1EE7a c\xF9ng m\u1ED9t c\u1EA3nh, VGGT (Meta AI) d\u1EF1ng l\u1EA1i th\xE0nh \u0111\xE1m m\xE2y \u0111i\u1EC3m 3D m\xE0u, \u0111\u1ED9 s\xE2u v\xE0 v\u1ECB tr\xED m\xE1y \u1EA3nh; xoay xem ngay tr\xEAn web, xu\u1EA5t PLY."},()=>import("./c-QML7AQJQ.js").then(t=>t.image3dModule)),It=T({id:"admin",name:"Qu\u1EA3n tr\u1ECB",route:"/admin",icon:"\u{1F6E1}\uFE0F",category:"Platform",status:"active",hidden:!0,description:"Dashboard theo d\xF5i, qu\u1EA3n l\xFD t\xE0i kho\u1EA3n v\xE0 quy\u1EC1n truy c\u1EADp"},()=>import("./c-BRYSDCXM.js").then(t=>t.adminModule));function Ct(t){let e=()=>{var a;t.innerHTML=`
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
      </div>`;let s=t.querySelector("#macShortcutsOverlay"),n=()=>{t.innerHTML=""};(a=t.querySelector("#closeShortcutsBtn"))==null||a.addEventListener("click",n),s==null||s.addEventListener("click",r=>{r.target===s&&n()})};p.on("shortcuts:open",e)}function Lt(){document.addEventListener("keydown",t=>{var a,r;let e=t.metaKey||t.ctrlKey,s=(((a=t.target)==null?void 0:a.tagName)||"").toLowerCase(),n=s==="input"||s==="textarea"||((r=t.target)==null?void 0:r.isContentEditable);if(e&&t.key.toLowerCase()==="k")t.preventDefault(),p.emit("spotlight:open");else if(e&&t.key==="\\")t.preventDefault(),l.toggleSidebar();else if(e&&!t.shiftKey&&t.key.toLowerCase()==="i")t.preventDefault(),l.toggleInspector();else if(e&&t.shiftKey&&t.key.toLowerCase()==="d")t.preventDefault(),l.toggleDock();else if(!e&&!n&&t.key==="?")t.preventDefault(),p.emit("shortcuts:open");else if(t.key==="Escape"){let u=document.getElementById("shortcutsModalMount");u&&u.innerHTML&&(u.innerHTML="")}})}async function Tt(){console.log("[SONXIT] Booting macOS-inspired AI Workspace..."),new N,k.register(et),k.register(rt),k.register(dt),k.register(lt),k.register(pt),k.register(ut),k.register(mt),k.register(gt),k.register(ht),k.register(vt),k.register(bt),k.register(ft),k.register(yt),k.register(kt),k.register(nt),k.register(It),window.moduleRegistry=k,await S.refresh(),S.features.accounting&&k.register(wt),S.features.video&&k.register(xt),S.features.trading&&k.register($t),S.features.worldview&&k.register(St),S.features.webdesigner&&k.register(Mt),S.features.image3d&&k.register(At),x.loadAll().catch(()=>{}),p.on("auth:changed",()=>x.loadAll().catch(()=>{}));let t=document.getElementById("topNavMount"),e=document.getElementById("sidebarMount"),s=document.getElementById("workspaceMount"),n=document.getElementById("inspectorMount"),a=document.getElementById("dockMount"),r=document.getElementById("commandPaletteMount"),u=document.getElementById("notifCenterMount"),c=document.getElementById("shortcutsModalMount");t&&G(t),e&&X(e),s&&Q(s),n&&Z(n),a&&J(a),r&&Y(r),u&&tt(u),c&&Ct(c),Lt();let $=document.getElementById("workspaceContent");$&&h.init($),window.addEventListener("monali:job_completed",y=>{let m=y.detail;l.addNotification({title:`${m.title} \u0111\xE3 ho\xE0n th\xE0nh`,body:"Nh\u1EA5n \u0111\u1EC3 m\u1EDF k\u1EBFt qu\u1EA3 t\xE1c v\u1EE5.",type:"success",route:m.route}),p.emit("toast:show",{message:`${m.title} \u0111\xE3 ho\xE0n th\xE0nh! Nh\u1EA5n \u0111\u1EC3 xem k\u1EBFt qu\u1EA3.`,type:"success",duration:8e3,onClick:()=>h.navigate(m.route)})}),"serviceWorker"in navigator&&location.protocol==="https:"&&addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));async function C(){try{let y=await fetch("/api/health");y.ok&&l.setSystemHealth(await y.json())}catch{l.setSystemHealth({status:"connecting",device:"CPU"})}}C(),setInterval(()=>{document.hidden||C()},3e4),document.addEventListener("visibilitychange",()=>{document.hidden||C()});async function q(){if(S.user)try{let y=await fetch("/api/system/monitor");y.ok&&l.setSystemMonitor(await y.json())}catch{}}setTimeout(q,1200),setInterval(()=>{document.hidden||q()},8e3),document.addEventListener("visibilitychange",()=>{document.hidden||q()});let o=y=>{var A,I,b,d;let m=(I=(A=y.target).closest)==null?void 0:I.call(A,"a[href], [data-route], [data-dock-route]"),w=m&&(m.getAttribute("data-route")||m.getAttribute("data-dock-route")||m.getAttribute("href"));w&&w.startsWith("/")&&((d=(b=k.getModuleByRoute(w))==null?void 0:b.preload)==null||d.call(b).catch(()=>{}))};document.addEventListener("pointerover",o,{passive:!0}),document.addEventListener("touchstart",o,{passive:!0}),console.log("[SONXIT] Workspace ready.")}document.addEventListener("DOMContentLoaded",Tt);
