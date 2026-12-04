import{a as h}from"./c-MSZIOSMT.js";import{a as n}from"./c-4YVHA6KW.js";import{a as l}from"./c-M523RBZI.js";import{a as v}from"./c-UYIBINFJ.js";import{a as g}from"./c-2WLMTMHD.js";import{a as r,b as d}from"./c-3VUM7IAM.js";var s=e=>String(e!=null?e:"").replace(/[&<>"']/g,i=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[i]),_={id:"apps",name:"Applications",route:"/apps",icon:"\u229E",category:"Workspace",description:"Kh\xE1m ph\xE1 v\xE0 m\u1EDF nhanh to\xE0n b\u1ED9 \u1EE9ng d\u1EE5ng AI trong h\u1EC7 sinh th\xE1i SONXIT",status:"active",_category:"All",_query:"",_view:"grid",_unsub:null,render(e){this.unmount(e),this._unsub=g.on("favorites:changed",()=>this._draw(e)),this._draw(e)},_draw(e){let i=v.getAllModules().filter(t=>!["catalog","chat","projects","files","apps","login","admin"].includes(t.id)&&!t.hidden),y=["All","Favorites",...Array.from(new Set(i.map(t=>t.category||"AI")))],c=this._query.trim().toLowerCase(),p=i.filter(t=>this._category==="Favorites"&&!n.isFavorite(t.id)?!1:!(this._category!=="All"&&this._category!=="Favorites"&&t.category!==this._category||c&&!`${t.name} ${t.category} ${t.description}`.toLowerCase().includes(c)));e.innerHTML=`
      <div class="sx-page-header">
        <div>
          <h1>Applications</h1>
          <p>${i.length} \u1EE9ng d\u1EE5ng AI chuy\xEAn d\u1EE5ng s\u1EB5n s\xE0ng trong kh\xF4ng gian l\xE0m vi\u1EC7c SONXIT.</p>
        </div>
      </div>

      <div class="sx-toolbar">
        <div class="sx-toolbar-group">
          <div class="sx-seg" style="flex-wrap:wrap;">
            ${y.map(t=>`<button type="button" data-cat="${s(t)}" class="${this._category===t?"active":""}">${s(t)}</button>`).join("")}
          </div>
        </div>
        <div class="sx-toolbar-group">
          <input type="search" class="mac-sidebar-search" id="appsSearch" placeholder="T\xECm \u1EE9ng d\u1EE5ng\u2026" value="${s(this._query)}" style="width:200px;padding-left:10px;" />
          <div class="sx-seg">
            <button type="button" data-view="grid" class="${this._view==="grid"?"active":""}" title="L\u01B0\u1EDBi">${r("grid",14,2)}</button>
            <button type="button" data-view="list" class="${this._view==="list"?"active":""}" title="Danh s\xE1ch">${r("list",14,2)}</button>
          </div>
        </div>
      </div>

      ${this._view==="grid"?`
        <div class="sx-apps-grid">
          ${p.map(t=>{let a=n.isFavorite(t.id),u=l.can(t.id);return`
              <article class="sx-app-card">
                <div class="sx-app-card-top">
                  <span class="sx-app-icon">${d(t,20,1.85)}</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span class="mac-nav-badge">${s(t.category)}</span>
                    <button type="button" class="mac-icon-btn" data-fav="${s(t.id)}" title="${a?"B\u1ECF y\xEAu th\xEDch":"Th\xEAm y\xEAu th\xEDch"}" style="color:${a?"var(--status-warning)":"var(--text-muted)"};">
                      ${r("star",15,2)}
                    </button>
                  </div>
                </div>
                <h3>${s(t.name)}</h3>
                <p>${s(t.description||"")}</p>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">
                  <span style="font-size:11.5px;color:${u?"var(--status-success)":"var(--text-muted)"};">
                    ${u?"S\u1EB5n s\xE0ng":l.user?"Ch\u01B0a c\u1EA5p quy\u1EC1n":"C\u1EA7n \u0111\u0103ng nh\u1EADp"}
                  </span>
                  <button type="button" class="btn btn-primary btn-sm" data-open="${s(t.route)}">M\u1EDF \u1EE9ng d\u1EE5ng</button>
                </div>
              </article>`}).join("")}
        </div>`:`
        <div class="sx-card" style="padding:8px;">
          ${p.map(t=>{let a=n.isFavorite(t.id);return`
              <div class="sx-list-row" style="cursor:default;">
                <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                  <span class="sx-app-icon" style="width:34px;height:34px;flex-shrink:0;">${d(t,17,1.85)}</span>
                  <div style="min-width:0;">
                    <div style="font-weight:600;font-size:14px;">${s(t.name)} <span class="mac-nav-badge" style="margin-left:6px;">${s(t.category)}</span></div>
                    <div style="font-size:12.5px;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${s(t.description||"")}</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button type="button" class="mac-icon-btn" data-fav="${s(t.id)}" style="color:${a?"var(--status-warning)":"var(--text-muted)"};">${r("star",15,2)}</button>
                  <button type="button" class="btn btn-primary btn-sm" data-open="${s(t.route)}">M\u1EDF</button>
                </div>
              </div>`}).join("")}
        </div>`}
    `,e.querySelectorAll("[data-cat]").forEach(t=>{t.onclick=()=>{this._category=t.dataset.cat,this._draw(e)}}),e.querySelectorAll("[data-view]").forEach(t=>{t.onclick=()=>{this._view=t.dataset.view,this._draw(e)}});let o=e.querySelector("#appsSearch");o==null||o.addEventListener("input",()=>{this._query=o.value;let t=o.selectionStart;this._draw(e);let a=e.querySelector("#appsSearch");a&&(a.focus(),a.setSelectionRange(t,t))}),e.querySelectorAll("[data-fav]").forEach(t=>{t.onclick=()=>n.toggleFavorite(t.dataset.fav)}),e.querySelectorAll("[data-open]").forEach(t=>{t.onclick=()=>h.navigate(t.dataset.open)})},unmount(e){this._unsub&&this._unsub(),this._unsub=null,e&&(e.innerHTML="")}};export{_ as appsModule};
