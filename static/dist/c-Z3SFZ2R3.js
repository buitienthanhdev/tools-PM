import{a as d}from"./c-E7XPMWDL.js";import"./c-HM5XNZ6V.js";import{a as h,b as $}from"./c-3V2LNFBT.js";import"./c-EXE2CDWE.js";import{a as c}from"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as r}from"./c-QNE7PSOT.js";var i=e=>String(e!=null?e:"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]);function g(e){return e?e<1024?`${e} B`:e<1048576?`${(e/1024).toFixed(1)} KB`:`${(e/1048576).toFixed(1)} MB`:"0 B"}function j(e){return e?new Date(e).toLocaleString("vi-VN",{dateStyle:"short",timeStyle:"short"}):"\u2014"}function k(e){let s=String(e||"").match(/\.([a-z0-9]{1,5})$/i);return s?s[1].toUpperCase():""}function _(e){let s=k(e.name);return e.kind==="audio"?{cls:"t-audio",icon:"music",ext:s||"AUD"}:e.kind==="video"?{cls:"t-video",icon:"video",ext:s||"VID"}:s==="PDF"?{cls:"t-pdf",icon:"file",ext:"PDF"}:["DOC","DOCX"].includes(s)?{cls:"t-doc",icon:"file",ext:s}:["XLS","XLSX","CSV"].includes(s)?{cls:"t-sheet",icon:"grid",ext:s}:{cls:"",icon:"file",ext:s||"FILE"}}function S(e){if(e.kind==="image"&&e.url)return`<span class="sx-mini-thumb"><img src="${i(e.url)}" alt="${i(e.name)}" loading="lazy" /></span>`;if(e.kind==="video"&&e.url)return`<span class="sx-mini-thumb t-video"><video src="${i(e.url)}#t=0.5" muted playsinline preload="metadata"></video><span class="sx-thumb-play">${r("video",14,2)}</span></span>`;let s=_(e);return`<span class="sx-mini-thumb ${s.cls}">${r(s.icon,15,1.9)}<span class="sx-thumb-ext">${i(s.ext)}</span></span>`}function I(e){if(e.kind==="image"&&e.url)return`<img src="${i(e.url)}" alt="${i(e.name)}" loading="lazy" />`;if(e.kind==="video"&&e.url)return`<video src="${i(e.url)}#t=0.5" muted playsinline preload="metadata"></video><span class="sx-thumb-play">${r("video",24,1.8)}</span>`;let s=_(e);return`<div class="sx-mini-thumb ${s.cls}" style="width:58px;height:58px;border-radius:14px;">${r(s.icon,24,1.8)}<span class="sx-thumb-ext" style="font-size:10px;margin-top:4px;">${i(s.ext)}</span></div>`}var z={id:"files",name:"Files & Assets",route:"/files",icon:"\u{1F4C1}",category:"Workspace",description:"Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn, t\xE0i li\u1EC7u v\xE0 t\xE0i nguy\xEAn t\u1EA1o b\u1EDFi AI theo phong c\xE1ch Finder",status:"active",_view:"list",_kind:"all",_projectId:"all",_query:"",_unsub:null,async render(e){this.unmount(e),d.loaded||await d.loadAll(),this._unsub=c.on("workspace:updated",()=>this._draw(e)),this._draw(e)},_draw(e){var x,b;let s=this._query.trim().toLowerCase(),m=d.projects||[],y=new Map(m.map(t=>[t.id,t.name])),v=d.files.filter(t=>!(this._kind!=="all"&&t.kind!==this._kind||this._projectId==="__none__"&&t.project_id||this._projectId!=="all"&&this._projectId!=="__none__"&&t.project_id!==this._projectId||s&&!(t.name||"").toLowerCase().includes(s))),w=[{id:"all",label:"T\u1EA5t c\u1EA3"},{id:"image",label:"H\xECnh \u1EA3nh"},{id:"document",label:"T\xE0i li\u1EC7u"},{id:"audio",label:"\xC2m thanh"},{id:"video",label:"Video"}];e.innerHTML=`
      <div class="sx-page-header">
        <div>
          <h1>Files & Assets</h1>
          <p>Qu\u1EA3n l\xFD t\u1EC7p t\u1EA3i l\xEAn v\xE0 t\xE0i nguy\xEAn d\xF9ng chung gi\u1EEFa c\xE1c d\u1EF1 \xE1n v\xE0 c\xF4ng c\u1EE5 AI.</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <input type="file" id="finderUploadInput" multiple hidden />
          <button type="button" class="btn btn-primary btn-sm" id="btnFinderUpload">
            ${r("upload",15,2)} T\u1EA3i t\u1EC7p l\xEAn
          </button>
        </div>
      </div>

      <div class="sx-toolbar">
        <div class="sx-toolbar-group">
          <div class="sx-seg">
            ${w.map(t=>`<button type="button" data-kind="${t.id}" class="${this._kind===t.id?"active":""}">${t.label}</button>`).join("")}
          </div>
          <select id="finderProjectFilter" class="sx-composer-select" style="height:32px;font-size:12.5px;max-width:190px;" title="L\u1ECDc theo d\u1EF1 \xE1n">
            <option value="all" ${this._projectId==="all"?"selected":""}>T\u1EA5t c\u1EA3 d\u1EF1 \xE1n</option>
            <option value="__none__" ${this._projectId==="__none__"?"selected":""}>Ch\u01B0a g\u1EAFn d\u1EF1 \xE1n</option>
            ${m.map(t=>`<option value="${i(t.id)}" ${this._projectId===t.id?"selected":""}>${i(t.name)}</option>`).join("")}
          </select>
        </div>
        <div class="sx-toolbar-group">
          <input type="search" class="mac-sidebar-search" id="finderSearch" placeholder="T\xECm t\xEAn t\u1EC7p\u2026" value="${i(this._query)}" style="width:200px;padding-left:10px;" />
          <div class="sx-seg">
            <button type="button" data-view="list" class="${this._view==="list"?"active":""}" title="Danh s\xE1ch">${r("list",14,2)}</button>
            <button type="button" data-view="grid" class="${this._view==="grid"?"active":""}" title="L\u01B0\u1EDBi">${r("grid",14,2)}</button>
          </div>
        </div>
      </div>

      <div id="finderDropZone" style="border:1.5px dashed var(--border-color);border-radius:12px;padding:12px 16px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;color:var(--text-secondary);transition:border-color .15s, background .15s;">
        <span>\u{1F4E5} K\xE9o & th\u1EA3 nhi\u1EC1u t\u1EC7p b\u1EA5t k\u1EF3 v\xE0o \u0111\xE2y \u0111\u1EC3 t\u1EA3i l\xEAn nhanh (Word, Excel, PDF, \u1EA2nh, Audio, CSV...)</span>
        <span style="font-size:12px;color:var(--text-muted);">${v.length} t\u1EC7p \u0111ang hi\u1EC3n th\u1ECB</span>
      </div>

      ${v.length?this._view==="list"?`
        <div style="overflow-x:auto;">
          <table class="sx-files-table">
            <thead>
              <tr>
                <th>T\xEAn t\u1EC7p</th>
                <th>Lo\u1EA1i</th>
                <th>D\u1EF1 \xE1n</th>
                <th>K\xEDch th\u01B0\u1EDBc</th>
                <th>Ngu\u1ED3n</th>
                <th>C\u1EADp nh\u1EADt</th>
                <th style="text-align:right;">Thao t\xE1c</th>
              </tr>
            </thead>
            <tbody>
              ${v.map(t=>`
                <tr data-file-id="${i(t.id)}">
                  <td style="font-weight:500;">
                    <div class="sx-file-name-cell">
                      ${S(t)}
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${i(t.name)}">${i(t.name)}</span>
                    </div>
                  </td>
                  <td><span class="mac-nav-badge">${i(t.kind)}</span></td>
                  <td>
                    <select class="sx-composer-select" data-assign-proj="${i(t.id)}" style="height:28px;font-size:12px;max-width:150px;" title="G\u1EAFn t\u1EC7p v\xE0o d\u1EF1 \xE1n">
                      <option value="">\u2014 T\u1EF1 do \u2014</option>
                      ${m.map(a=>`<option value="${i(a.id)}" ${t.project_id===a.id?"selected":""}>${i(a.name)}</option>`).join("")}
                    </select>
                  </td>
                  <td style="color:var(--text-secondary);">${g(t.size)}</td>
                  <td style="color:var(--text-secondary);">${i(t.source||"Upload")}</td>
                  <td style="color:var(--text-secondary);">${j(t.modified_at)}</td>
                  <td style="text-align:right;white-space:nowrap;">
                    <button type="button" class="mac-icon-btn" data-ai-file="${i(t.id)}" title="Ph\xE2n t\xEDch t\u1EC7p n\xE0y v\u1EDBi ZEROXAI">${r("spark",15,1.9)}</button>
                    <a class="mac-icon-btn" href="${i(t.url)}?download=1" download="${i(t.name)}" title="T\u1EA3i xu\u1ED1ng">${r("download",15,1.9)}</a>
                    <button type="button" class="mac-icon-btn" data-del-file="${i(t.id)}" title="X\xF3a t\u1EC7p">${r("trash",15,1.9)}</button>
                  </td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>`:`
        <div class="sx-files-grid">
          ${v.map(t=>`
            <div class="sx-file-tile" data-file-id="${i(t.id)}">
              <div class="sx-file-thumb">
                ${I(t)}
              </div>
              <div style="font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${i(t.name)}">${i(t.name)}</div>
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--text-muted);">
                <span>${g(t.size)}${t.project_id&&y.get(t.project_id)?` \xB7 ${i(y.get(t.project_id))}`:""}</span>
                <button type="button" class="mac-icon-btn" data-ai-file="${i(t.id)}" title="Ph\xE2n t\xEDch v\u1EDBi AI">${r("spark",13,1.9)}</button>
              </div>
            </div>`).join("")}
        </div>`:`
        <div class="sx-card" style="text-align:center;padding:48px 16px;color:var(--text-muted);">
          <div style="margin-bottom:8px;">${r("files",28,1.6)}</div>
          <div style="font-size:14px;font-weight:500;color:var(--text-primary);margin-bottom:4px;">Ch\u01B0a c\xF3 t\u1EC7p n\xE0o</div>
          <div style="font-size:13px;">T\u1EA3i t\u1EC7p l\xEAn b\u1EB1ng n\xFAt "T\u1EA3i t\u1EC7p l\xEAn" ho\u1EB7c \u0111\xEDnh k\xE8m trong AI Assistant.</div>
        </div>`}
    `;let f=async t=>{let a=this._projectId&&!["all","__none__"].includes(this._projectId)?this._projectId:h.getState().activeProjectId;for(let n of Array.from(t||[]))try{await d.uploadFile(n,{project_id:a,source:"Finder"}),h.addNotification({title:`\u0110\xE3 t\u1EA3i l\xEAn ${n.name}`,body:g(n.size),route:"/files"})}catch(u){c.emit("toast:show",{message:u.message,type:"error"})}},l=e.querySelector("#finderUploadInput");(x=e.querySelector("#btnFinderUpload"))==null||x.addEventListener("click",()=>l==null?void 0:l.click()),l==null||l.addEventListener("change",async()=>{await f(l.files),l.value=""});let o=e.querySelector("#finderDropZone");o==null||o.addEventListener("dragover",t=>{t.preventDefault(),o.style.borderColor="var(--primary, #6366f1)",o.style.background="rgba(99,102,241,0.08)"}),o==null||o.addEventListener("dragleave",()=>{o.style.borderColor="var(--border-color)",o.style.background="transparent"}),o==null||o.addEventListener("drop",async t=>{var a,n;t.preventDefault(),o.style.borderColor="var(--border-color)",o.style.background="transparent",(n=(a=t.dataTransfer)==null?void 0:a.files)!=null&&n.length&&await f(t.dataTransfer.files)}),(b=e.querySelector("#finderProjectFilter"))==null||b.addEventListener("change",t=>{this._projectId=t.target.value,this._draw(e)}),e.querySelectorAll("[data-assign-proj]").forEach(t=>{t.addEventListener("change",async()=>{try{await d.updateFile(t.dataset.assignProj,{project_id:t.value||null}),c.emit("toast:show",{message:"\u0110\xE3 c\u1EADp nh\u1EADt d\u1EF1 \xE1n cho t\u1EC7p",type:"success"})}catch(a){c.emit("toast:show",{message:a.message,type:"error"})}})}),e.querySelectorAll("[data-ai-file]").forEach(t=>{t.addEventListener("click",a=>{a.stopPropagation();let n=d.files.find(u=>u.id===t.dataset.aiFile);n&&(d.pendingPrompt={content:`H\xE3y \u0111\u1ECDc, ph\xE2n t\xEDch chi ti\u1EBFt t\u1EC7p "${n.name}" v\xE0 t\xF3m t\u1EAFt c\xE1c \u0111i\u1EC3m quan tr\u1ECDng c\xF9ng \u0111\u1EC1 xu\u1EA5t b\u01B0\u1EDBc x\u1EED l\xFD ti\u1EBFp theo.`,attachments:[{id:n.id,name:n.name,url:n.url,kind:n.kind}],project_id:n.project_id||null},$.navigate("/chat"))})}),e.querySelectorAll("[data-kind]").forEach(t=>{t.onclick=()=>{this._kind=t.dataset.kind,this._draw(e)}}),e.querySelectorAll("[data-view]").forEach(t=>{t.onclick=()=>{this._view=t.dataset.view,this._draw(e)}});let p=e.querySelector("#finderSearch");p==null||p.addEventListener("input",()=>{this._query=p.value;let t=p.selectionStart;this._draw(e);let a=e.querySelector("#finderSearch");a&&(a.focus(),a.setSelectionRange(t,t))}),e.querySelectorAll("[data-file-id]").forEach(t=>{t.addEventListener("click",a=>{if(a.target.closest("button, a, select"))return;let n=d.files.find(u=>u.id===t.dataset.fileId);n&&(h.setInspectorContext({type:"file",file:n}),h.toggleInspector(!0))})}),e.querySelectorAll("[data-del-file]").forEach(t=>{t.addEventListener("click",async()=>{await d.deleteFile(t.dataset.delFile),c.emit("toast:show",{message:"\u0110\xE3 x\xF3a t\u1EC7p",type:"info"})})})},unmount(e){this._unsub&&this._unsub(),this._unsub=null,e&&(e.innerHTML="")}};export{z as filesModule};
