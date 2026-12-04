import{a as l}from"./c-7SQBCFL7.js";import{a as o}from"./c-4YVHA6KW.js";import"./c-M523RBZI.js";import{a as c}from"./c-2WLMTMHD.js";import{a as n}from"./c-3VUM7IAM.js";var s=t=>String(t!=null?t:"").replace(/[&<>"']/g,i=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[i]);function p(t){return t?t<1024?`${t} B`:t<1048576?`${(t/1024).toFixed(1)} KB`:`${(t/1048576).toFixed(1)} MB`:"0 B"}function x(t){return t?new Date(t).toLocaleString("vi-VN",{dateStyle:"short",timeStyle:"short"}):"\u2014"}function g(t){let i=String(t||"").match(/\.([a-z0-9]{1,5})$/i);return i?i[1].toUpperCase():""}function m(t){let i=g(t.name);return t.kind==="audio"?{cls:"t-audio",icon:"music",ext:i||"AUD"}:t.kind==="video"?{cls:"t-video",icon:"video",ext:i||"VID"}:i==="PDF"?{cls:"t-pdf",icon:"file",ext:"PDF"}:["DOC","DOCX"].includes(i)?{cls:"t-doc",icon:"file",ext:i}:["XLS","XLSX","CSV"].includes(i)?{cls:"t-sheet",icon:"grid",ext:i}:{cls:"",icon:"file",ext:i||"FILE"}}function b(t){if(t.kind==="image"&&t.url)return`<span class="sx-mini-thumb"><img src="${s(t.url)}" alt="${s(t.name)}" loading="lazy" /></span>`;if(t.kind==="video"&&t.url)return`<span class="sx-mini-thumb t-video"><video src="${s(t.url)}#t=0.5" muted playsinline preload="metadata"></video><span class="sx-thumb-play">${n("video",14,2)}</span></span>`;let i=m(t);return`<span class="sx-mini-thumb ${i.cls}">${n(i.icon,15,1.9)}<span class="sx-thumb-ext">${s(i.ext)}</span></span>`}function $(t){if(t.kind==="image"&&t.url)return`<img src="${s(t.url)}" alt="${s(t.name)}" loading="lazy" />`;if(t.kind==="video"&&t.url)return`<video src="${s(t.url)}#t=0.5" muted playsinline preload="metadata"></video><span class="sx-thumb-play">${n("video",24,1.8)}</span>`;let i=m(t);return`<div class="sx-mini-thumb ${i.cls}" style="width:58px;height:58px;border-radius:14px;">${n(i.icon,24,1.8)}<span class="sx-thumb-ext" style="font-size:10px;margin-top:4px;">${s(i.ext)}</span></div>`}var L={id:"files",name:"Files & Assets",route:"/files",icon:"\u{1F4C1}",category:"Workspace",description:"Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn, t\xE0i li\u1EC7u v\xE0 t\xE0i nguy\xEAn t\u1EA1o b\u1EDFi AI theo phong c\xE1ch Finder",status:"active",_view:"list",_kind:"all",_query:"",_unsub:null,async render(t){this.unmount(t),l.loaded||await l.loadAll(),this._unsub=c.on("workspace:updated",()=>this._draw(t)),this._draw(t)},_draw(t){var h;let i=this._query.trim().toLowerCase(),u=l.files.filter(e=>!(this._kind!=="all"&&e.kind!==this._kind||i&&!(e.name||"").toLowerCase().includes(i))),y=[{id:"all",label:"T\u1EA5t c\u1EA3"},{id:"image",label:"H\xECnh \u1EA3nh"},{id:"document",label:"T\xE0i li\u1EC7u"},{id:"audio",label:"\xC2m thanh"},{id:"video",label:"Video"}];t.innerHTML=`
      <div class="sx-page-header">
        <div>
          <h1>Files & Assets</h1>
          <p>Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn v\xE0 t\xE0i nguy\xEAn d\xF9ng chung gi\u1EEFa c\xE1c d\u1EF1 \xE1n v\xE0 c\xF4ng c\u1EE5 AI.</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <input type="file" id="finderUploadInput" multiple hidden />
          <button type="button" class="btn btn-primary btn-sm" id="btnFinderUpload">
            ${n("upload",15,2)} T\u1EA3i t\u1EC7p l\xEAn
          </button>
        </div>
      </div>

      <div class="sx-toolbar">
        <div class="sx-toolbar-group">
          <div class="sx-seg">
            ${y.map(e=>`<button type="button" data-kind="${e.id}" class="${this._kind===e.id?"active":""}">${e.label}</button>`).join("")}
          </div>
        </div>
        <div class="sx-toolbar-group">
          <input type="search" class="mac-sidebar-search" id="finderSearch" placeholder="T\xECm t\xEAn t\u1EC7p\u2026" value="${s(this._query)}" style="width:200px;padding-left:10px;" />
          <div class="sx-seg">
            <button type="button" data-view="list" class="${this._view==="list"?"active":""}" title="Danh s\xE1ch">${n("list",14,2)}</button>
            <button type="button" data-view="grid" class="${this._view==="grid"?"active":""}" title="L\u01B0\u1EDBi">${n("grid",14,2)}</button>
          </div>
        </div>
      </div>

      ${l.isServerBacked()?"":`
        <div class="sx-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <span style="font-size:13px;color:var(--text-secondary);">\u0110\u0103ng nh\u1EADp t\xE0i kho\u1EA3n SONXIT \u0111\u1EC3 t\u1EA3i l\xEAn, l\u01B0u tr\u1EEF v\xE0 \u0111\u1ED3ng b\u1ED9 t\u1EC7p tr\xEAn m\xE1y ch\u1EE7.</span>
          <a class="btn btn-primary btn-sm" href="/login" data-link>\u0110\u0103ng nh\u1EADp</a>
        </div>`}

      ${u.length?this._view==="list"?`
        <div style="overflow-x:auto;">
          <table class="sx-files-table">
            <thead>
              <tr>
                <th>T\xEAn t\u1EC7p</th>
                <th>Lo\u1EA1i</th>
                <th>K\xEDch th\u01B0\u1EDBc</th>
                <th>Ngu\u1ED3n</th>
                <th>C\u1EADp nh\u1EADt</th>
                <th style="text-align:right;">Thao t\xE1c</th>
              </tr>
            </thead>
            <tbody>
              ${u.map(e=>`
                <tr data-file-id="${s(e.id)}">
                  <td style="font-weight:500;">
                    <div class="sx-file-name-cell">
                      ${b(e)}
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${s(e.name)}">${s(e.name)}</span>
                    </div>
                  </td>
                  <td><span class="mac-nav-badge">${s(e.kind)}</span></td>
                  <td style="color:var(--text-secondary);">${p(e.size)}</td>
                  <td style="color:var(--text-secondary);">${s(e.source||"Upload")}</td>
                  <td style="color:var(--text-secondary);">${x(e.modified_at)}</td>
                  <td style="text-align:right;white-space:nowrap;">
                    <a class="mac-icon-btn" href="${s(e.url)}?download=1" download="${s(e.name)}" title="T\u1EA3i xu\u1ED1ng">${n("download",15,1.9)}</a>
                    <button type="button" class="mac-icon-btn" data-del-file="${s(e.id)}" title="X\xF3a t\u1EC7p">${n("trash",15,1.9)}</button>
                  </td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>`:`
        <div class="sx-files-grid">
          ${u.map(e=>`
            <div class="sx-file-tile" data-file-id="${s(e.id)}">
              <div class="sx-file-thumb">
                ${$(e)}
              </div>
              <div style="font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${s(e.name)}">${s(e.name)}</div>
              <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-muted);">
                <span>${p(e.size)}</span>
                <span>${s(e.kind)}</span>
              </div>
            </div>`).join("")}
        </div>`:`
        <div class="sx-card" style="text-align:center;padding:48px 16px;color:var(--text-muted);">
          <div style="margin-bottom:8px;">${n("files",28,1.6)}</div>
          <div style="font-size:14px;font-weight:500;color:var(--text-primary);margin-bottom:4px;">Ch\u01B0a c\xF3 t\u1EC7p n\xE0o</div>
          <div style="font-size:13px;">T\u1EA3i t\u1EC7p l\xEAn b\u1EB1ng n\xFAt "T\u1EA3i t\u1EC7p l\xEAn" ho\u1EB7c \u0111\xEDnh k\xE8m trong AI Assistant.</div>
        </div>`}
    `;let a=t.querySelector("#finderUploadInput");(h=t.querySelector("#btnFinderUpload"))==null||h.addEventListener("click",()=>a==null?void 0:a.click()),a==null||a.addEventListener("change",async()=>{for(let e of Array.from(a.files||[]))try{await l.uploadFile(e,{project_id:o.getState().activeProjectId,source:"Finder"}),o.addNotification({title:`\u0110\xE3 t\u1EA3i l\xEAn ${e.name}`,body:p(e.size),route:"/files"})}catch(d){c.emit("toast:show",{message:d.message,type:"error"})}a.value=""}),t.querySelectorAll("[data-kind]").forEach(e=>{e.onclick=()=>{this._kind=e.dataset.kind,this._draw(t)}}),t.querySelectorAll("[data-view]").forEach(e=>{e.onclick=()=>{this._view=e.dataset.view,this._draw(t)}});let r=t.querySelector("#finderSearch");r==null||r.addEventListener("input",()=>{this._query=r.value;let e=r.selectionStart;this._draw(t);let d=t.querySelector("#finderSearch");d&&(d.focus(),d.setSelectionRange(e,e))}),t.querySelectorAll("[data-file-id]").forEach(e=>{e.addEventListener("click",d=>{if(d.target.closest("button, a"))return;let v=l.files.find(f=>f.id===e.dataset.fileId);v&&(o.setInspectorContext({type:"file",file:v}),o.toggleInspector(!0))})}),t.querySelectorAll("[data-del-file]").forEach(e=>{e.addEventListener("click",async()=>{await l.deleteFile(e.dataset.delFile),c.emit("toast:show",{message:"\u0110\xE3 x\xF3a t\u1EC7p",type:"info"})})})},unmount(t){this._unsub&&this._unsub(),this._unsub=null,t&&(t.innerHTML="")}};export{L as filesModule};
