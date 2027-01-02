import{a as T,b as $}from"./c-BRS3PIR3.js";import{a as x}from"./c-T7IPFF7B.js";import{a as k}from"./c-OYXBYBGY.js";import"./c-4KIUYI4S.js";import"./c-EXE2CDWE.js";import{a as _}from"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as b}from"./c-G6TMIGHJ.js";var w="pm_genreport_draft_v1",N={id:"genreport",name:"B\xE1o C\xE1o Ti\u1EBFn \u0110\u1ED9 (GenReport)",route:"/genreport",icon:"\u{1F4C4}",category:"Automation AI",description:"T\u1EF1 \u0111\u1ED9ng sinh b\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 k\u1EF9 thu\u1EADt chuy\xEAn s\xE2u b\u1EB1ng AI local (Ollama) v\xE0 xu\u1EA5t file Word (.docx) chu\u1EA9n doanh nghi\u1EC7p.",status:"active",_state:{busy:!1,unsubscribe:null,dailyData:[]},render(t){this._state.busy=!1;let e=new Date,s=e.getDay(),r=s===0?-6:1-s,a=new Date(e);a.setDate(e.getDate()+r);let i=new Date(a);i.setDate(a.getDate()+5);let d=this._formatDate(a),n=this._formatDate(i),h=this._ddmmToISO(d),u=this._ddmmToISO(n);this._state.dailyData=[{day_idx:1,day_name:"Th\u1EE9 2",date_str:d,subtasks:[{content:"",progress:"100%"}]},{day_idx:2,day_name:"Th\u1EE9 3",date_str:this._addDaysStr(a,1),subtasks:[{content:"",progress:"100%"}]},{day_idx:3,day_name:"Th\u1EE9 4",date_str:this._addDaysStr(a,2),subtasks:[{content:"",progress:"100%"}]},{day_idx:4,day_name:"Th\u1EE9 5",date_str:this._addDaysStr(a,3),subtasks:[{content:"",progress:"100%"}]},{day_idx:5,day_name:"Th\u1EE9 6",date_str:this._addDaysStr(a,4),subtasks:[{content:"",progress:"100%"}]},{day_idx:6,day_name:"Th\u1EE9 7",date_str:n,subtasks:[{content:"",progress:"100%"}]}];let p=this._loadDraft();p&&Array.isArray(p.dailyData)&&this._state.dailyData.forEach(o=>{let m=p.dailyData.find(l=>Number(l.day_idx)===o.day_idx);m&&Array.isArray(m.subtasks)&&m.subtasks.length>0&&(o.subtasks=m.subtasks.map(l=>({content:String((l==null?void 0:l.content)||""),progress:String((l==null?void 0:l.progress)||"100%")})))});let g="";try{g=sessionStorage.getItem("pm_genreport_notes")||"",g&&sessionStorage.removeItem("pm_genreport_notes")}catch{}!g&&(p!=null&&p.rawNotes)&&(g=p.rawNotes);let c=(o,m,l,y,v)=>`
      <div class="form-group">
        <label class="form-label">${v}</label>
        <div style="position:relative;display:flex;align-items:center;">
          <input type="text" class="form-input" id="${o}" value="${l}" placeholder="DD/MM/YYYY" style="padding-right:2.8rem;" />
          <input type="date" class="date-picker-overlay" id="${m}" value="${y}" style="position:absolute;right:0.5rem;opacity:0;width:2rem;height:2rem;cursor:pointer;z-index:2;" title="Ch\u1ECDn t\u1EEB l\u1ECBch" />
          <span style="position:absolute;right:0.85rem;pointer-events:none;color:var(--primary);display:flex;z-index:1;">${b("calendar",17,2)}</span>
        </div>
      </div>`;t.innerHTML=`
    ${T(this,{title:'B\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 <span class="thin">t\u1EF1 vi\u1EBFt</span> b\u1EB1ng AI',sub:"\u0110i\u1EC1n th\xF4ng tin v\xE0 ghi v\u1EAFn t\u1EAFt vi\u1EC7c t\u1EEBng ng\xE0y. AI local s\u1EBD l\xE0m r\xF5 thu\u1EADt ng\u1EEF, vi\u1EBFt \u0111\u1EE7 4 ph\u1EA7n b\xE1o c\xE1o v\xE0 xu\u1EA5t file Word chu\u1EA9n doanh nghi\u1EC7p.",word:"Report",meta:["Ollama \xB7 Qwen","Xu\u1EA5t .docx","4 ph\u1EA7n b\xE1o c\xE1o"]})}

    <div class="mp-body">

      <div class="mp-panel">
        ${$("01","Th\xF4ng tin","h\xE0nh ch\xEDnh")}
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));column-gap:18px;">
          <div class="form-group">
            <label class="form-label">T\xEAn c\xF4ng ty</label>
            <input type="text" class="form-input" id="rep-company" value="${this._escAttr((p==null?void 0:p.company)||"C\xD4NG TY C\u1ED4 PH\u1EA6N PAINT & MORE")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Ph\xF2ng ban</label>
            <input type="text" class="form-input" id="rep-dept" value="${this._escAttr((p==null?void 0:p.department)||"Ph\xF2ng IT-AI")}" />
          </div>
          <div class="form-group">
            <label class="form-label">H\u1ECD v\xE0 t\xEAn</label>
            <input type="text" class="form-input" id="rep-name" value="${this._escAttr((p==null?void 0:p.full_name)||"B\xD9I TI\u1EBEN TH\xC0NH")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Ch\u1EE9c v\u1EE5</label>
            <input type="text" class="form-input" id="rep-pos" value="${this._escAttr((p==null?void 0:p.position)||"Nh\xE2n vi\xEAn AI-IT")}" />
          </div>
          ${c("rep-start-date","picker-start-date",d,h,"T\u1EEB ng\xE0y (th\u1EE9 2)")}
          ${c("rep-end-date","picker-end-date",n,u,"\u0110\u1EBFn ng\xE0y (th\u1EE9 7)")}
          ${c("rep-date","picker-rep-date",n,u,"Ng\xE0y vi\u1EBFt b\xE1o c\xE1o")}
        </div>
      </div>

      <div class="mp-panel">
        ${$("02","C\xF4ng vi\u1EC7c","trong tu\u1EA7n",`
          <button class="btn btn-secondary btn-sm" id="btnEmptySheet">${b("trash",14,2)} Xo\xE1 tr\u1ED1ng</button>
          <button class="btn btn-secondary btn-sm" id="btnFillSampleSheet">${b("bulb",14,2)} N\u1EA1p m\u1EABu</button>`)}

        <div class="mp-hint" style="margin:-8px 0 18px;">${b("bulb",15,2)}<span>Ng\xE0y th\xE1ng \u0111\xE3 kho\xE1 theo tu\u1EA7n \u0111ang ch\u1ECDn. D\u1EEF li\u1EC7u \u0111\u01B0\u1EE3c t\u1EF1 \u0111\u1ED9ng l\u01B0u nh\xE1p tr\xEAn tr\xECnh duy\u1EC7t.</span></div>

        <div style="background:rgba(255,255,255,0.03);border:1px solid var(--border);border-radius:14px;padding:16px;margin-bottom:22px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <div style="font-size:13px;font-weight:700;display:flex;align-items:center;gap:6px;">
              ${b("spark",15,2)} AI T\u1EF1 \u0111i\u1EC1n b\u1EA3ng tu\u1EA7n t\u1EEB Ghi ch\xFA th\xF4 / Transcript / D\u1EF1 \xE1n
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" id="btnImportProjectTasks">${b("folder",14,2)} L\u1EA5y t\u1EEB D\u1EF1 \xE1n \u0111ang m\u1EDF</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnAiParseNotes">${b("spark",14,2)} AI Ph\xE2n b\u1ED5 v\xE0o Th\u1EE9 2 \u2192 Th\u1EE9 7</button>
            </div>
          </div>
          <textarea class="form-textarea" id="gen-raw-notes" rows="3" placeholder="D\xE1n ghi ch\xFA h\u1ECDp, transcript t\u1EEB Whisper ho\u1EB7c danh s\xE1ch \u0111\u1EA7u vi\u1EC7c t\u1EF1 do... AI s\u1EBD t\u1EF1 chia \u0111\u1EC1u v\xE0o Th\u1EE9 2 \u2192 Th\u1EE9 7.">${this._escText(g)}</textarea>
        </div>

        <div id="sheetGridContainer" class="gr-days">
          ${this._renderSheetGridHTML()}
        </div>

        <button class="btn btn-primary btn-block btn-lg" id="btnGenerateReport" style="margin-top:28px;">
          ${b("spark",18,2)} AI vi\u1EBFt b\xE1o c\xE1o & xu\u1EA5t Word (.docx)
        </button>

        <div class="mp-progress" id="gen-progress-wrap" style="display:none;margin-top:18px;">
          <div class="mp-progress-msg" id="gen-progress-msg">\u0110ang kh\u1EDFi t\u1EA1o...</div>
          <div class="progress-bar-bg"><div class="progress-bar-fill" id="gen-progress-bar" style="width:10%"></div></div>
        </div>
      </div>

      <div id="gen-output-result"></div>

    </div>`,this._bind(t),this._restoreLatestJob(t)},_renderSheetGridHTML(){return Array.isArray(this._state.dailyData)?this._state.dailyData.map((t,e)=>{let s=t.day_idx||e+1,r=t.day_name||`Th\u1EE9 ${s+1}`,a=t.date_str||"",i=Array.isArray(t.subtasks)&&t.subtasks.length>0?t.subtasks:[{content:"",progress:"100%"}],d=i.map((n,h)=>`
        <div class="sheet-subtask-row gr-row" data-day-idx="${s}" data-sub-idx="${h}">
          <span class="gr-bullet">${String(h+1).padStart(2,"0")}</span>
          <textarea class="form-textarea st-content" rows="2" placeholder="Ghi v\u1EAFn t\u1EAFt c\xF4ng vi\u1EC7c...">${n.content||""}</textarea>
          <div class="gr-pct">
            <input type="text" class="form-input st-progress" value="${n.progress||"100%"}" title="Ti\u1EBFn \u0111\u1ED9" />
          </div>
          ${i.length>1?`
            <button type="button" class="btn-del-sheet-subtask gr-del" data-day-idx="${s}" data-sub-idx="${h}" title="Xo\xE1 d\xF2ng n\xE0y">${b("trash",16,2)}</button>
          `:'<div class="gr-del-ph"></div>'}
        </div>
      `).join("");return`
        <div class="sheet-day-card gr-day" data-day-idx="${s}">
          <div class="gr-day-head">
            <div><b>${r}</b><span>${a}</span></div>
            <button type="button" class="btn btn-secondary btn-sm btn-add-sheet-subtask" data-day-idx="${s}" title="Th\xEAm vi\u1EC7c cho ng\xE0y n\xE0y">${b("plus",14,2)} Th\xEAm vi\u1EC7c</button>
          </div>
          <div class="sheet-subtasks-list">
            ${d}
          </div>
        </div>
      `}).join(""):""},_updateSheetGridDOM(t){let e=t.querySelector("#sheetGridContainer");e&&(e.innerHTML=this._renderSheetGridHTML(),this._bindSheetGridEvents(t))},_syncStateFromDOM(t){let e={};t.querySelectorAll(".sheet-day-card").forEach(s=>{let r=parseInt(s.getAttribute("data-day-idx"),10);isNaN(r)&&(r=1);let a=[];s.querySelectorAll(".sheet-subtask-row").forEach(i=>{var h,u;let d=((h=i.querySelector(".st-content"))==null?void 0:h.value.trim())||"",n=((u=i.querySelector(".st-progress"))==null?void 0:u.value.trim())||"100%";a.push({content:d,progress:n})}),e[r]=a}),this._state.dailyData.forEach(s=>{e[s.day_idx]&&(s.subtasks=e[s.day_idx])})},_bindSheetGridEvents(t){t.querySelectorAll(".st-content, .st-progress").forEach(e=>{e.addEventListener("input",()=>this._saveDraft(t))}),t.querySelectorAll(".btn-add-sheet-subtask").forEach(e=>{e.addEventListener("click",()=>{let s=parseInt(e.getAttribute("data-day-idx"),10);if(isNaN(s))return;this._syncStateFromDOM(t);let r=this._state.dailyData.find(a=>a.day_idx===s);r&&(r.subtasks.push({content:"",progress:"100%"}),this._updateSheetGridDOM(t),this._saveDraft(t),_.emit("toast:show",{message:`\u0110\xE3 th\xEAm d\xF2ng c\xF4ng vi\u1EC7c m\u1EDBi cho ${r.day_name}!`}))})}),t.querySelectorAll(".btn-del-sheet-subtask").forEach(e=>{e.addEventListener("click",()=>{let s=parseInt(e.getAttribute("data-day-idx"),10),r=parseInt(e.getAttribute("data-sub-idx"),10);if(isNaN(s)||isNaN(r))return;this._syncStateFromDOM(t);let a=this._state.dailyData.find(i=>i.day_idx===s);a&&a.subtasks.length>1&&(a.subtasks.splice(r,1),this._updateSheetGridDOM(t),this._saveDraft(t))})})},_updateWeeklyDatesFromStart(t,e){let s=this._parseDDMMYYYY(e);if(!s)return;let r=new Date(s);r.setDate(s.getDate()+5);let a=this._formatDate(r),i=t.querySelector("#rep-end-date"),d=t.querySelector("#rep-date"),n=t.querySelector("#picker-start-date"),h=t.querySelector("#picker-end-date"),u=t.querySelector("#picker-rep-date");i&&(i.value=a),d&&(d.value=a),n&&(n.value=this._ddmmToISO(e)),h&&(h.value=this._ddmmToISO(a)),u&&(u.value=this._ddmmToISO(a)),this._syncStateFromDOM(t),this._state.dailyData.forEach((p,g)=>{if(g<6){let c=new Date(s);c.setDate(s.getDate()+g),p.date_str=this._formatDate(c)}}),this._updateSheetGridDOM(t)},_updateWeeklyDatesFromEnd(t,e){let s=this._parseDDMMYYYY(e);if(!s)return;let r=new Date(s);r.setDate(s.getDate()-5);let a=this._formatDate(r),i=t.querySelector("#rep-start-date"),d=t.querySelector("#rep-date"),n=t.querySelector("#picker-start-date"),h=t.querySelector("#picker-end-date"),u=t.querySelector("#picker-rep-date");i&&(i.value=a),d&&(d.value=e),n&&(n.value=this._ddmmToISO(a)),h&&(h.value=this._ddmmToISO(e)),u&&(u.value=this._ddmmToISO(e)),this._syncStateFromDOM(t),this._state.dailyData.forEach((p,g)=>{if(g<6){let c=new Date(r);c.setDate(r.getDate()+g),p.date_str=this._formatDate(c)}}),this._updateSheetGridDOM(t)},_bind(t){var n,h,u,p,g;let e=t.querySelector("#rep-start-date"),s=t.querySelector("#rep-end-date"),r=t.querySelector("#rep-date"),a=t.querySelector("#picker-start-date"),i=t.querySelector("#picker-end-date"),d=t.querySelector("#picker-rep-date");e==null||e.addEventListener("input",c=>{this._updateWeeklyDatesFromStart(t,c.target.value)}),s==null||s.addEventListener("input",c=>{this._updateWeeklyDatesFromEnd(t,c.target.value)}),a==null||a.addEventListener("change",c=>{let o=this._isoToDDMMYYYY(c.target.value);e&&(e.value=o),this._updateWeeklyDatesFromStart(t,o)}),i==null||i.addEventListener("change",c=>{let o=this._isoToDDMMYYYY(c.target.value);s&&(s.value=o),this._updateWeeklyDatesFromEnd(t,o)}),d==null||d.addEventListener("change",c=>{let o=this._isoToDDMMYYYY(c.target.value);r&&(r.value=o)}),(n=t.querySelector("#btnEmptySheet"))==null||n.addEventListener("click",()=>{this._state.dailyData.forEach(c=>{c.subtasks=[{content:"",progress:"100%"}]}),this._updateSheetGridDOM(t),this._saveDraft(t),_.emit("toast:show",{message:"\u0110\xE3 x\xF3a t\u1EA5t c\u1EA3 \xF4 nh\u1EADp v\u1EC1 khung tr\u1ED1ng!"})}),["#rep-company","#rep-dept","#rep-name","#rep-pos","#gen-raw-notes"].forEach(c=>{var o;(o=t.querySelector(c))==null||o.addEventListener("input",()=>this._saveDraft(t))}),(h=t.querySelector("#btnImportProjectTasks"))==null||h.addEventListener("click",async()=>{let c=t.querySelector("#gen-raw-notes");if(!c)return;k.loaded||await k.loadAll().catch(()=>{});let o=[];if((k.projects||[]).forEach(m=>{(Array.isArray(m.tasks)?m.tasks:[]).forEach(y=>{let v=y.done?"100%":"60%";o.push(`[${m.name}] ${y.title||""} (${v})`)})}),!o.length){_.emit("toast:show",{message:"Ch\u01B0a c\xF3 \u0111\u1EA7u vi\u1EC7c n\xE0o trong D\u1EF1 \xE1n \u0111ang m\u1EDF.",type:"error"});return}c.value=o.join(`
`),this._saveDraft(t),_.emit("toast:show",{message:`\u0110\xE3 n\u1EA1p ${o.length} \u0111\u1EA7u vi\u1EC7c t\u1EEB D\u1EF1 \xE1n!`})}),(u=t.querySelector("#btnAiParseNotes"))==null||u.addEventListener("click",async()=>{let c=t.querySelector("#gen-raw-notes"),o=t.querySelector("#btnAiParseNotes"),m=((c==null?void 0:c.value)||"").trim();if(m.length<5){_.emit("toast:show",{message:"Vui l\xF2ng d\xE1n ghi ch\xFA ho\u1EB7c n\u1EA1p \u0111\u1EA7u vi\u1EC7c tr\u01B0\u1EDBc.",type:"error"});return}o&&(o.disabled=!0,o.textContent="\u0110ang ph\xE2n b\u1ED5 AI...");try{let l=await fetch("/api/genreport/parse-notes",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({notes:m})}),y=await l.json().catch(()=>({}));if(!l.ok)throw new Error(y.error||`HTTP ${l.status}`);let v=Array.isArray(y.days)?y.days:[];this._state.dailyData.forEach(f=>{let D=v.find(S=>Number(S.day_idx)===f.day_idx);D&&Array.isArray(D.subtasks)&&D.subtasks.length>0?f.subtasks=D.subtasks.map(S=>({content:String((S==null?void 0:S.content)||""),progress:String((S==null?void 0:S.progress)||"100%")})):f.subtasks=[{content:"",progress:"100%"}]}),this._updateSheetGridDOM(t),this._saveDraft(t),_.emit("toast:show",{message:"\u0110\xE3 t\u1EF1 \u0111\u1ED9ng ph\xE2n b\u1ED5 c\xF4ng vi\u1EC7c v\xE0o Th\u1EE9 2 \u2192 Th\u1EE9 7!"})}catch(l){_.emit("toast:show",{message:`L\u1ED7i ph\xE2n b\u1ED5 AI: ${l.message}`,type:"error"})}finally{o&&(o.disabled=!1,o.innerHTML=`${b("spark",14,2)} AI Ph\xE2n b\u1ED5 v\xE0o Th\u1EE9 2 \u2192 Th\u1EE9 7`)}}),(p=t.querySelector("#btnFillSampleSheet"))==null||p.addEventListener("click",()=>{let c=e?e.value:"03/08/2026",o=this._parseDDMMYYYY(c)||new Date;this._state.dailyData=[{day_idx:1,day_name:"Th\u1EE9 2",date_str:this._formatDate(o),subtasks:[{content:"ph\u1EE5 l\u1EAFp m\xE1y t\xEDnh, l\xE0m AFP",progress:"100%"},{content:"s\u1EEDa logic t\xEDnh di\u1EC7n t\xEDch object, nh\u1EEFng \u0111\u1ED1i t\u01B0\u1EE3ng kh\xF4ng c\xF3 h\u1EA1ng m\u1EE5c category AI n\u1ED9i suy n\xEAn kh\xF4ng ch\u1EAFc \u0111\xFAng 100%",progress:"80%"}]},{day_idx:2,day_name:"Th\u1EE9 3",date_str:this._addDaysStr(o,1),subtasks:[{content:"H\u1ECDp, \u0111i kh\u1EA3o s\xE1t Ba Son",progress:"100%"},{content:"Chi\u1EC1u g\u1EB7p ch\u1ECB KTS Ph\u1EE5ng",progress:"100%"}]},{day_idx:3,day_name:"Th\u1EE9 4",date_str:this._addDaysStr(o,2),subtasks:[{content:"study nh\u1EEFng vi\u1EC7c m\xE0 l\xE2u n\xE0y h\u1ECDc v\u1EC1 AI, c\xE1c Model t\xECm hi\u1EC3u m\xE0 ch\xFAng ta n\xEAn quan t\xE2m, c\xE1ch t\u1EA1o Database, t\u1EA7m quan tr\u1ECDng c\u1EE7a Object Model, Rule Engine & Knowledge Graph c\xF3 li\xEAn quan \u0111\u1EBFn AFP",progress:"100%"}]},{day_idx:4,day_name:"Th\u1EE9 5",date_str:this._addDaysStr(o,3),subtasks:[{content:"AFP, n\xE2ng c\u1EA5p m\xF4 h\xECnh RAG, d\xF9ng AI local Qwen 3.6 c\u1EE7a ollama l\xE0m AI ch\xEDnh \u0111\u1EC3 th\u1EED nghi\u1EC7m, cho h\u1ECDc data s\u01A1n l\u01B0u d\u1EA1ng json, k\u1EBFt h\u1EE3p v\u1EDBi rule engine, knowledge graph v\xE0 thu\u1EADt to\xE1n BM25(vector search+ranking) \u0111\u1EC3 xem \u0111\u1ED9 th\xF4ng minh khi tr\u1EA3 v\u1EC1 s\u01A1n g\u1EE3i \xFD",progress:"40%"},{content:"C\u1EA7n th\xEAm nhi\u1EC1u r\xE0ng bu\u1ED9c n\u1EEFa n\u1EBFu mu\u1ED1n tinh vi h\u01A1n",progress:"50%"}]},{day_idx:5,day_name:"Th\u1EE9 6",date_str:this._addDaysStr(o,4),subtasks:[{content:"l\xE0m flowchart \u1EA3nh h\u01B0\u1EDFng c\u1EE7a ch\xEDnh ph\u1EE7/h\u1ECDc thu\u1EADt/c\xF4ng ngh\u1EC7/ th\u1EDDi ti\u1EBFt \u0111\u1EBFn d\u1EF1 \xE1n AFP",progress:"100%"}]},{day_idx:6,day_name:"Th\u1EE9 7",date_str:this._addDaysStr(o,5),subtasks:[{content:"h\u1ECDp anh T\xFA, v\u1EBD r\xF5 h\u01A1n v\u1EC1 b\u1EE9c tranh h\u1EC7 th\u1ED1ng \u0111\u1EC3 kh\u1EA3 thi cho x\xE2y d\u1EF1ng d\u1EF1 \xE1n AFP",progress:"100%"},{content:"h\u1ECDp v\u1EC1 chi\u1EBFn d\u1ECBch m\u1EDBi c\u1EE7a Marketing",progress:"100%"}]}],this._updateSheetGridDOM(t),this._saveDraft(t),_.emit("toast:show",{message:"\u0110\xE3 n\u1EA1p m\u1EABu c\xF4ng vi\u1EC7c m\u1EB7c \u0111\u1ECBnh v\xE0o b\u1EA3ng Sheet!"})}),this._bindSheetGridEvents(t),(g=t.querySelector("#btnGenerateReport"))==null||g.addEventListener("click",()=>this._generate(t))},_escAttr(t){return String(t!=null?t:"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")},_escText(t){return String(t!=null?t:"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")},_loadDraft(){try{let t=localStorage.getItem(w);return t?JSON.parse(t):null}catch{return null}},_saveDraft(t){var e,s,r,a,i;try{t&&this._syncStateFromDOM(t);let d={company:((e=t==null?void 0:t.querySelector("#rep-company"))==null?void 0:e.value)||"",department:((s=t==null?void 0:t.querySelector("#rep-dept"))==null?void 0:s.value)||"",full_name:((r=t==null?void 0:t.querySelector("#rep-name"))==null?void 0:r.value)||"",position:((a=t==null?void 0:t.querySelector("#rep-pos"))==null?void 0:a.value)||"",rawNotes:((i=t==null?void 0:t.querySelector("#gen-raw-notes"))==null?void 0:i.value)||"",dailyData:this._state.dailyData.map(n=>({day_idx:n.day_idx,subtasks:n.subtasks}))};localStorage.setItem(w,JSON.stringify(d))}catch{}},_formatDate(t){(!t||isNaN(t.getTime()))&&(t=new Date);let e=String(t.getDate()).padStart(2,"0"),s=String(t.getMonth()+1).padStart(2,"0"),r=t.getFullYear();return`${e}/${s}/${r}`},_addDaysStr(t,e){(!t||isNaN(t.getTime()))&&(t=new Date);let s=new Date(t);return s.setDate(s.getDate()+e),this._formatDate(s)},_parseDDMMYYYY(t){if(!t)return null;let e=t.trim().split(/[\/\.\-]/);if(e.length>=2){let s=parseInt(e[0],10),r=parseInt(e[1],10)-1,a=e.length>=3?parseInt(e[2],10):new Date().getFullYear();if(!isNaN(s)&&!isNaN(r)&&!isNaN(a)){let i=new Date(a,r,s);if(i.getDate()===s&&i.getMonth()===r)return i}}return null},_isoToDDMMYYYY(t){if(!t)return"";let e=t.split("-");return e.length===3?`${e[2]}/${e[1]}/${e[0]}`:t},_ddmmToISO(t){let e=this._parseDDMMYYYY(t);if(!e)return"";let s=e.getFullYear(),r=String(e.getMonth()+1).padStart(2,"0"),a=String(e.getDate()).padStart(2,"0");return`${s}-${r}-${a}`},async _generate(t){if(this._state.busy)return;this._syncStateFromDOM(t);let e=t.querySelector("#rep-company").value.trim(),s=t.querySelector("#rep-dept").value.trim(),r=t.querySelector("#rep-name").value.trim(),a=t.querySelector("#rep-pos").value.trim(),i=t.querySelector("#rep-start-date").value.trim(),d=t.querySelector("#rep-end-date").value.trim(),n=t.querySelector("#rep-date").value.trim(),h=[],u=0;this._state.dailyData.forEach(y=>{let v=`${y.day_name} (${y.date_str}):`;h.push(v),Array.isArray(y.subtasks)&&y.subtasks.forEach(f=>{f.content&&f.content.trim()&&(u++,h.push(`  - ${f.content.trim()}                                       (%): ${f.progress||"100%"}`))})});let p=h.join(`
`);if(u===0){_.emit("toast:show",{message:"Vui l\xF2ng nh\u1EADp \xEDt nh\u1EA5t 1 n\u1ED9i dung c\xF4ng vi\u1EC7c trong b\u1EA3ng Sheet!",type:"error"});return}let g=t.querySelector("#btnGenerateReport"),c=t.querySelector("#gen-progress-wrap"),o=t.querySelector("#gen-progress-bar"),m=t.querySelector("#gen-progress-msg"),l=t.querySelector("#gen-output-result");this._state.busy=!0,g.disabled=!0,c.style.display="block",o.style.width="10%",m.textContent="\u0110ang n\u1EA1p d\u1EEF li\u1EC7u & kh\u1EDFi t\u1EA1o AI local (Ollama)...",l.innerHTML="";try{let v=await fetch("/api/genreport/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({company:e,department:s,full_name:r,position:a,start_date:i,end_date:d,report_date:n,raw_text:p})});if(!v.ok){let D=await v.json().catch(()=>({}));throw new Error(D.error||`HTTP ${v.status}`)}let{job_id:f}=await v.json();x.trackJob({id:f,module:"genreport",route:"/genreport",title:`B\xE1o C\xE1o Ti\u1EBFn \u0110\u1ED9 (${r})`}),_.emit("toast:show",{message:"\u{1F680} T\xE1c v\u1EE5 \u0111ang ch\u1EA1y ng\u1EA7m b\u1EB1ng AI local! B\u1EA1n c\xF3 th\u1EC3 chuy\u1EC3n trang."})}catch(y){this._state.busy=!1,g.disabled=!1,c.style.display="none",l.innerHTML=`<div class="mp-error">${b("alert",18,2)} L\u1ED7i: ${y.message}</div>`,_.emit("toast:show",{message:`\u274C ${y.message}`,type:"error"})}},_restoreLatestJob(t){let e=x.getLatestJobForModule("genreport"),s=t.querySelector("#gen-progress-wrap"),r=t.querySelector("#gen-progress-bar"),a=t.querySelector("#gen-progress-msg"),i=t.querySelector("#gen-output-result"),d=t.querySelector("#btnGenerateReport");(e==null?void 0:e.status)==="completed"&&e.result?this._renderReportResult(e.result,i):((e==null?void 0:e.status)==="queued"||(e==null?void 0:e.status)==="processing")&&(this._state.busy=!0,d&&(d.disabled=!0),s&&(s.style.display="block"),r&&(r.style.width=`${e.progress||15}%`),a&&(a.textContent=e.message||"\u0110ang sinh b\xE1o c\xE1o ng\u1EA7m...")),this._state.unsubscribe&&this._state.unsubscribe(),this._state.unsubscribe=x.subscribe(n=>{(n==null?void 0:n.module)==="genreport"&&(n.status==="processing"||n.status==="queued"?(this._state.busy=!0,d&&(d.disabled=!0),s&&(s.style.display="block"),r&&(r.style.width=`${n.progress||15}%`),a&&(a.textContent=n.message||"\u0110ang suy lu\u1EADn Ollama AI...")):n.status==="completed"&&n.result?(this._state.busy=!1,d&&(d.disabled=!1),s&&(s.style.display="none"),this._renderReportResult(n.result,i)):n.status==="failed"&&(this._state.busy=!1,d&&(d.disabled=!1),s&&(s.style.display="none"),i.innerHTML=`<div class="mp-error">${b("alert",18,2)} L\u1ED7i: ${n.message}</div>`))})},_renderReportResult(t,e){if(!e||!t)return;let s="";Array.isArray(t.daily_tasks)&&t.daily_tasks.forEach((a,i)=>{let d=a.subtasks&&a.subtasks.length>0?a.subtasks:[a];d.forEach((n,h)=>{s+=`
            <tr>
              ${h===0?`<td rowspan="${d.length}" style="font-weight:600;white-space:nowrap;">${a.day||`Th\u1EE9 ${i+2}`}</td>`:""}
              <td>${n.content||""}</td>
              <td style="color:var(--secondary);">${n.result||""}</td>
              <td style="text-align:center;font-weight:600;color:var(--primary);">${n.progress||"100%"}</td>
              <td>${n.note||"Ho\xE0n th\xE0nh"}</td>
            </tr>
          `})});let r=(a,i,d,n)=>`
      <div class="mp-panel">
        ${$(a,i,d)}
        ${n}
      </div>`;e.innerHTML=`
      <div style="display:flex;flex-direction:column;gap:30px;">
        <div class="mp-success">
          <div>
            <span class="mp-eyebrow">\u0110\xE3 t\u1EA1o xong</span>
            <h4>B\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9 Word \u0111\xE3 s\u1EB5n s\xE0ng</h4>
            <p>H\u1ECD v\xE0 t\xEAn: <b>${t.full_name||""}</b> \xB7 Ng\xE0y vi\u1EBFt: <b>${t.report_date||""}</b></p>
          </div>
          <a href="${t.download_url}" download="${t.filename}" class="btn btn-primary btn-lg">${b("download",18,2)} T\u1EA3i file .docx</a>
        </div>

        ${r("I","T\xECnh h\xECnh","chung",`<div class="mp-output">${t.general_summary||"Ch\u01B0a c\xF3 th\xF4ng tin."}</div>`)}

        ${r("II","C\xF4ng vi\u1EC7c","h\u1EB1ng ng\xE0y",`
          <div style="overflow-x:auto;">
            <table class="mp-table data-table">
              <thead>
                <tr>
                  <th style="width:120px;">Th\u1EE9 / Ng\xE0y</th>
                  <th>N\u1ED9i dung c\xF4ng vi\u1EC7c</th>
                  <th>K\u1EBFt qu\u1EA3 th\u1EF1c hi\u1EC7n</th>
                  <th style="width:90px;text-align:center;">Ti\u1EBFn \u0111\u1ED9</th>
                  <th style="width:120px;">Ghi ch\xFA</th>
                </tr>
              </thead>
              <tbody>${s}</tbody>
            </table>
          </div>`)}

        ${r("III","\u0110\xE1nh gi\xE1","ng\u1EAFn",`<div class="mp-output" style="white-space:pre-line;">${t.eval_short||"Ch\u01B0a c\xF3 \u0111\xE1nh gi\xE1."}</div>`)}

        ${r("IV","K\u1EBF ho\u1EA1ch","tu\u1EA7n ti\u1EBFp theo",`<div class="mp-output">${t.next_plan_ideas||"Ch\u01B0a c\xF3 k\u1EBF ho\u1EA1ch."}</div>`)}
      </div>
    `},unmount(t){this._state.unsubscribe&&(this._state.unsubscribe(),this._state.unsubscribe=null),t.innerHTML=""}};export{N as genreportModule};
