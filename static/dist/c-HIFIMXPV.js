import{a as r,b as f}from"./c-DJZV44X7.js";import"./c-EXE2CDWE.js";import{a as y}from"./c-2WLMTMHD.js";import{a as u}from"./c-UYIBINFJ.js";import{a as n,b as g}from"./c-G6TMIGHJ.js";var a=e=>String(e!=null?e:"").replace(/[&<>"']/g,i=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[i]),A={id:"apps",name:"Applications",route:"/apps",icon:"\u229E",category:"Workspace",description:"Kh\xE1m ph\xE1 v\xE0 m\u1EDF nhanh to\xE0n b\u1ED9 \u1EE9ng d\u1EE5ng AI trong h\u1EC7 sinh th\xE1i SONXIT",status:"active",_category:"All",_query:"",_view:"grid",_unsub:null,render(e){this.unmount(e),this._unsub=y.on("favorites:changed",()=>this._draw(e)),this._draw(e)},_draw(e){let i=u.getAllModules().filter(t=>!["catalog","chat","projects","files","apps","login","admin"].includes(t.id)&&!t.hidden),c=(u.categories||[]).map(t=>t.name),v=Array.from(new Set(i.map(t=>t.category||"AI")));v.sort((t,s)=>(c.indexOf(t)+1||99)-(c.indexOf(s)+1||99));let x=["All","Favorites",...v],p=this._query.trim().toLowerCase(),l=i.filter(t=>this._category==="Favorites"&&!r.isFavorite(t.id)?!1:!(this._category!=="All"&&this._category!=="Favorites"&&t.category!==this._category||p&&!`${t.name} ${t.category} ${t.description}`.toLowerCase().includes(p)));l.sort((t,s)=>(c.indexOf(t.category)+1||99)-(c.indexOf(s.category)+1||99));let b=this._category==="All"&&!p,h=(t,s)=>b&&(s===0||l[s-1].category!==t.category)?`<h2 class="sx-apps-cat" style="grid-column:1/-1;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--text-muted);margin:${s?"14px":"0"} 0 2px;">${a(t.category)}</h2>`:"";e.innerHTML=`
      <div class="sx-page-header">
        <div>
          <h1>Applications</h1>
          <p>${i.length} \u1EE9ng d\u1EE5ng AI chuy\xEAn d\u1EE5ng s\u1EB5n s\xE0ng trong kh\xF4ng gian l\xE0m vi\u1EC7c SONXIT.</p>
        </div>
      </div>

      <div class="sx-toolbar">
        <div class="sx-toolbar-group">
          <div class="sx-seg" style="flex-wrap:wrap;">
            ${x.map(t=>`<button type="button" data-cat="${a(t)}" class="${this._category===t?"active":""}">${a(t)}</button>`).join("")}
          </div>
        </div>
        <div class="sx-toolbar-group">
          <input type="search" class="mac-sidebar-search" id="appsSearch" placeholder="T\xECm \u1EE9ng d\u1EE5ng\u2026" value="${a(this._query)}" style="width:200px;padding-left:10px;" />
          <div class="sx-seg">
            <button type="button" data-view="grid" class="${this._view==="grid"?"active":""}" title="L\u01B0\u1EDBi">${n("grid",14,2)}</button>
            <button type="button" data-view="list" class="${this._view==="list"?"active":""}" title="Danh s\xE1ch">${n("list",14,2)}</button>
          </div>
        </div>
      </div>

      ${this._view==="grid"?`
        <div class="sx-apps-grid">
          ${l.map((t,s)=>{let d=r.isFavorite(t.id);return`${h(t,s)}
              <article class="sx-app-card">
                <div class="sx-app-card-top">
                  <span class="sx-app-icon">${g(t,20,1.85)}</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span class="mac-nav-badge">${a(t.category)}</span>
                    <button type="button" class="mac-icon-btn" data-fav="${a(t.id)}" title="${d?"B\u1ECF y\xEAu th\xEDch":"Th\xEAm y\xEAu th\xEDch"}" style="color:${d?"var(--status-warning)":"var(--text-muted)"};">
                      ${n("star",15,2)}
                    </button>
                  </div>
                </div>
                <h3>${a(t.name)}</h3>
                <p>${a(t.description||"")}</p>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">
                  <span style="font-size:11.5px;color:var(--status-success);">
                    Mi\u1EC5n ph\xED 100% \xB7 S\u1EB5n s\xE0ng
                  </span>
                  <button type="button" class="btn btn-primary btn-sm" data-open="${a(t.route)}">M\u1EDF \u1EE9ng d\u1EE5ng</button>
                </div>
              </article>`}).join("")}
        </div>`:`
        <div class="sx-card" style="padding:8px;">
          ${l.map((t,s)=>{let d=r.isFavorite(t.id);return`${h(t,s)}
              <div class="sx-list-row" style="cursor:default;">
                <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                  <span class="sx-app-icon" style="width:34px;height:34px;flex-shrink:0;">${g(t,17,1.85)}</span>
                  <div style="min-width:0;">
                    <div style="font-weight:600;font-size:14px;">${a(t.name)} <span class="mac-nav-badge" style="margin-left:6px;">${a(t.category)}</span></div>
                    <div style="font-size:12.5px;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${a(t.description||"")}</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button type="button" class="mac-icon-btn" data-fav="${a(t.id)}" style="color:${d?"var(--status-warning)":"var(--text-muted)"};">${n("star",15,2)}</button>
                  <button type="button" class="btn btn-primary btn-sm" data-open="${a(t.route)}">M\u1EDF</button>
                </div>
              </div>`}).join("")}
        </div>`}
    `,e.querySelectorAll("[data-cat]").forEach(t=>{t.onclick=()=>{this._category=t.dataset.cat,this._draw(e)}}),e.querySelectorAll("[data-view]").forEach(t=>{t.onclick=()=>{this._view=t.dataset.view,this._draw(e)}});let o=e.querySelector("#appsSearch");o==null||o.addEventListener("input",()=>{this._query=o.value;let t=o.selectionStart;this._draw(e);let s=e.querySelector("#appsSearch");s&&(s.focus(),s.setSelectionRange(t,t))}),e.querySelectorAll("[data-fav]").forEach(t=>{t.onclick=()=>r.toggleFavorite(t.dataset.fav)}),e.querySelectorAll("[data-open]").forEach(t=>{t.onclick=()=>f.navigate(t.dataset.open)})},unmount(e){this._unsub&&this._unsub(),this._unsub=null,e&&(e.innerHTML="")}};export{A as appsModule};
