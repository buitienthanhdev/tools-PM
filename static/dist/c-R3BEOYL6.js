import{a as f,b as y}from"./c-LOG5GFPV.js";import{a as b}from"./c-T7IPFF7B.js";import{a as d}from"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as h}from"./c-7YCKE3SP.js";var x=[{label:"\u{1F399}\uFE0F MC Tin t\u1EE9c",prompt:"Gi\u1ECDng ph\xE1t thanh vi\xEAn truy\u1EC1n h\xECnh chuy\xEAn nghi\u1EC7p, r\xF5 ch\u1EEF, nh\u1ECBp \u0111i\u1EC7u chu\u1EA9n x\xE1c, \u0111\u0129nh \u0111\u1EA1c."},{label:"\u{1F3AC} Thuy\u1EBFt minh phim",prompt:"Gi\u1ECDng tr\u1EA7m \u1EA5m, s\xE2u l\u1EAFng, gi\xE0u c\u1EA3m x\xFAc \u0111i\u1EC7n \u1EA3nh, nh\u1ECBp \u0111\u1ECDc ch\u1EADm r\xE3i cu\u1ED1n h\xFAt."},{label:"\u{1F4D6} \u0110\u1ECDc s\xE1ch / Podcast",prompt:"Gi\u1ECDng \u0111\u1ECDc truy\u1EC1n c\u1EA3m, g\u1EA7n g\u0169i, \u1EA5m \xE1p, t\u1EF1 nhi\xEAn nh\u01B0 \u0111ang tr\xF2 chuy\u1EC7n t\xE2m t\xECnh."},{label:"\u26A1 Review / Tr\u1EBB trung",prompt:"Gi\u1ECDng tr\u1EBB trung, n\u0103ng l\u01B0\u1EE3ng t\xEDch c\u1EF1c, linh ho\u1EA1t, l\xF4i cu\u1ED1n ng\u01B0\u1EDDi nghe."},{label:"\u{1F91D} Tr\u1EE3 l\xFD CSKH",prompt:"Gi\u1ECDng nh\u1EB9 nh\xE0ng, l\u1ECBch s\u1EF1, \xE2n c\u1EA7n, t\u1EA1o c\u1EA3m gi\xE1c tin c\u1EADy v\xE0 th\xE2n thi\u1EC7n."},{label:"\u{1F393} Gi\u1EA3ng b\xE0i / \u0110\xE0o t\u1EA1o",prompt:"Gi\u1ECDng gi\u1EA3ng vi\xEAn r\xF5 r\xE0ng, m\u1EA1ch l\u1EA1c, nh\u1EA5n nh\xE1 \u0111\xFAng tr\u1ECDng t\xE2m ki\u1EBFn th\u1EE9c."}],$={id:"voxcpm",name:"VoxCPM Voice AI",route:"/VoxCPM",icon:"\u{1F50A}",category:"Speech AI",description:"VoxCPM2 (2B) \u2014 30 ng\xF4n ng\u1EEF, Voice Design, Thu \xE2m nh\xE2n b\u1EA3n gi\u1ECDng tr\u1EF1c ti\u1EBFp & 48kHz WAV.",status:"active",_state:{refFile:null,busy:!1,unsubscribe:null,history:[],recorder:null,recStream:null,recTimer:null,recSec:0},render(t){this._stopMic(),this._state.refFile=null,this._state.busy=!1;let e=sessionStorage.getItem("pm_vox_text")||"";e&&sessionStorage.removeItem("pm_vox_text"),t.innerHTML=`
    ${f(this,{title:'Thi\u1EBFt k\u1EBF <span class="thin">& nh\xE2n b\u1EA3n</span> gi\u1ECDng n\xF3i AI',sub:"T\u1EA1o gi\u1ECDng n\xF3i 48kHz cho 30 ng\xF4n ng\u1EEF. Ch\u1ECDn preset ph\xF2ng thu, m\xF4 t\u1EA3 ch\u1EA5t gi\u1ECDng ri\xEAng, ho\u1EB7c thu \xE2m 5\u201315 gi\xE2y gi\u1ECDng th\u1EADt ngay tr\xEAn tr\xECnh duy\u1EC7t \u0111\u1EC3 AI nh\xE2n b\u1EA3n.",word:"Voice",meta:["VoxCPM2 \xB7 2B","Thu m\u1EABu gi\u1ECDng tr\u1EF1c ti\u1EBFp","WAV 48kHz"]})}

    <div class="mp-body">
      <div class="mp-grid">

        <div class="mp-panel">
          ${y("01","C\xE0i \u0111\u1EB7t","gi\u1ECDng n\xF3i")}

          <div class="form-group">
            <label class="form-label">Ch\u1EBF \u0111\u1ED9</label>
            <select class="form-select" id="vox-mode">
              <option value="design" selected>Voice Design \u2014 t\u1EA1o gi\u1ECDng t\u1EEB m\xF4 t\u1EA3 / Preset</option>
              <option value="cloning">Voice Cloning \u2014 nh\xE2n b\u1EA3n t\u1EEB audio m\u1EABu</option>
              <option value="ultimate">Ultimate Clone \u2014 k\u1EBF th\u1EEBa ho\xE0n to\xE0n nh\u1ECBp & \xE2m s\u1EAFc</option>
            </select>
          </div>

          <div class="form-group" id="vox-group-prompt">
            <label class="form-label">Preset phong c\xE1ch ph\xF2ng thu</label>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;" id="vox-presets">
              ${x.map((a,c)=>`<button type="button" class="btn btn-secondary btn-sm" data-preset-idx="${c}" style="font-size:12px;">${a.label}</button>`).join("")}
            </div>
            <label class="form-label">M\xF4 t\u1EA3 gi\u1ECDng n\xF3i chi ti\u1EBFt</label>
            <textarea class="form-textarea" id="vox-prompt" rows="2"
              placeholder="V\xED d\u1EE5: Gi\u1ECDng nam tr\u1EBB, truy\u1EC1n c\u1EA3m, nh\u1ECBp nh\xE0ng, n\u0103ng l\u01B0\u1EE3ng t\xEDch c\u1EF1c...">${x[2].prompt}</textarea>
          </div>

          <div class="form-group" id="vox-group-ref-text" style="display:none">
            <label class="form-label">L\u1EDDi tho\u1EA1i trong audio tham chi\u1EBFu</label>
            <textarea class="form-textarea" id="vox-ref-text" rows="2"
              placeholder="Nh\u1EADp \u0111\xFAng l\u1EDDi n\xF3i trong file tham chi\u1EBFu (\u0111\u1EC3 tr\u1ED1ng \u0111\u1EC3 AI t\u1EF1 nh\u1EADn di\u1EC7n)..."></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">Audio tham chi\u1EBFu (T\u1EA3i file ho\u1EB7c Thu Micro 5\u201315s)</label>
            <input type="file" class="form-input" id="vox-ref-audio" accept=".mp3,.wav,.m4a,.flac,.ogg,.webm" />
            <div style="display:flex;gap:8px;align-items:center;margin-top:8px;">
              <button type="button" class="btn btn-secondary btn-sm" id="vox-rec-btn" style="flex:1;justify-content:center;">\u{1F399}\uFE0F Thu m\u1EABu gi\u1ECDng c\u1EE7a b\u1EA1n (5\u201315s)</button>
              <span id="vox-rec-timer" class="mac-nav-badge" style="display:none;color:var(--rose,#e11d48);font-weight:700;">\u25CF 00s</span>
            </div>
            <div id="vox-ref-name" style="font-size:12.5px;color:var(--primary);margin-top:8px;"></div>
            <audio id="vox-ref-preview" controls style="width:100%;display:none;margin-top:6px;"></audio>
            <div class="mp-hint">${h("bulb",15,2)}<span><b>M\u1EB9o:</b> \u0111o\u1EA1n 5\u201315 gi\xE2y <em>ch\u1EC9 c\xF3 ti\u1EBFng ng\u01B0\u1EDDi n\xF3i r\xF5 r\xE0ng</em>, kh\xF4ng nh\u1EA1c n\u1EC1n s\u1EBD cho ch\u1EA5t gi\u1ECDng nh\xE2n b\u1EA3n t\u1EF1 nhi\xEAn nh\u1EA5t.</span></div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
            <div class="form-group">
              <label class="form-label">CFG Scale</label>
              <input type="number" class="form-input" id="vox-cfg" value="3.0" step="0.5" min="1.0" max="5.0" />
            </div>
            <div class="form-group">
              <label class="form-label">Ch\u1EA5t l\u01B0\u1EE3ng</label>
              <select class="form-select" id="vox-steps">
                <option value="10">Nhanh \xB7 10 b\u01B0\u1EDBc</option>
                <option value="20" selected>Cao \xB7 20 b\u01B0\u1EDBc</option>
                <option value="32">R\u1EA5t cao \xB7 32 b\u01B0\u1EDBc (ch\u1EADm)</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">M\xF4 h\xECnh</label>
            <select class="form-select" id="vox-model">
              <option value="voxcpm2-2b" selected>VoxCPM2 \xB7 2B \xB7 48kHz</option>
              <option value="voxcpm1.5">VoxCPM1.5 \xB7 Expressive</option>
            </select>
          </div>
        </div>

        <div class="mp-panel flex">
          ${y("02","V\u0103n b\u1EA3n","c\u1EA7n \u0111\u1ECDc",`
            <span id="vox-char-count" style="font-size:12px;color:var(--text-muted);margin-right:6px;">0 k\xFD t\u1EF1</span>
            <button class="btn btn-secondary btn-sm" id="btnInsertSampleText">${h("bulb",14,2)} V\u0103n b\u1EA3n m\u1EABu</button>`)}

          <textarea class="form-textarea" id="vox-text" rows="7"
            placeholder="Nh\u1EADp \u0111o\u1EA1n v\u0103n b\u1EA3n b\u1EA1n mu\u1ED1n AI \u0111\u1ECDc (Ti\u1EBFng Vi\u1EC7t, Anh, Trung, Nh\u1EADt, H\xE0n...)">${e.replace(/</g,"&lt;")}</textarea>

          <button class="btn btn-primary btn-block btn-lg" id="vox-btn">${h("spark",18,2)} T\u1ED5ng h\u1EE3p gi\u1ECDng n\xF3i</button>

          <div class="mp-progress" id="vox-progress-wrap" style="display:none;">
            <div class="mp-progress-msg" id="vox-progress-msg">\u0110ang x\u1EED l\xFD...</div>
            <div class="progress-bar-bg"><div class="progress-bar-fill" id="vox-progress-bar" style="width:5%"></div></div>
          </div>

          <div>
            <div class="mp-label">K\u1EBFt qu\u1EA3 \xE2m thanh &amp; L\u1ECBch s\u1EED phi\xEAn</div>
            <div class="mp-output" id="vox-output">
              <div class="mp-empty" style="min-height:150px;">
                <div class="mp-drop-ic">${h("voxcpm",22)}</div>
                Ch\u01B0a c\xF3 \xE2m thanh. Nh\u1EADp v\u0103n b\u1EA3n v\xE0 b\u1EA5m \u201CT\u1ED5ng h\u1EE3p gi\u1ECDng n\xF3i\u201D.
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>`,this._bind(t),this._restoreLatestJob(t)},_stopMic(){if(this._state.recTimer&&(clearInterval(this._state.recTimer),this._state.recTimer=null),this._state.recorder&&this._state.recorder.state!=="inactive")try{this._state.recorder.stop()}catch{}this._state.recStream&&(this._state.recStream.getTracks().forEach(t=>t.stop()),this._state.recStream=null),this._state.recorder=null},_restoreLatestJob(t){let e=b.getLatestJobForModule("voxcpm"),a=t.querySelector("#vox-progress-wrap"),c=t.querySelector("#vox-progress-bar"),l=t.querySelector("#vox-progress-msg"),p=t.querySelector("#vox-output"),n=t.querySelector("#vox-btn");(e==null?void 0:e.status)==="completed"&&e.result?(this._pushHistory(e.result),this._renderAudioResult(e.result,p)):((e==null?void 0:e.status)==="queued"||(e==null?void 0:e.status)==="processing")&&(this._state.busy=!0,n&&(n.disabled=!0),a&&(a.style.display="block"),c&&(c.style.width=`${e.progress||10}%`),l&&(l.textContent=e.message||"\u0110ang sinh gi\u1ECDng ng\u1EA7m...")),this._state.unsubscribe&&this._state.unsubscribe(),this._state.unsubscribe=b.subscribe(o=>{(o==null?void 0:o.module)==="voxcpm"&&(o.status==="processing"||o.status==="queued"?(this._state.busy=!0,n&&(n.disabled=!0),a&&(a.style.display="block"),c&&(c.style.width=`${o.progress||10}%`),l&&(l.textContent=o.message||"\u0110ang sinh gi\u1ECDng n\xF3i...")):o.status==="completed"&&o.result?(this._state.busy=!1,n&&(n.disabled=!1),a&&(a.style.display="none"),this._pushHistory(o.result),this._renderAudioResult(o.result,p)):o.status==="failed"&&(this._state.busy=!1,n&&(n.disabled=!1),a&&(a.style.display="none"),p&&(p.innerHTML=`<div class="mp-error">${h("alert",18,2)} L\u1ED7i: ${o.message}</div>`)))})},_pushHistory(t){t!=null&&t.audio_url&&(this._state.history.some(e=>e.audio_url===t.audio_url)||(this._state.history.unshift(t),this._state.history=this._state.history.slice(0,6)))},_bind(t){var o;let e=t.querySelector("#vox-text"),a=t.querySelector("#vox-char-count"),c=()=>{let i=((e==null?void 0:e.value)||"").trim().length,s=Math.max(1,Math.ceil(i/220));a&&(a.textContent=`${i} k\xFD t\u1EF1${i>220?` (~${s} \u0111o\u1EA1n gh\xE9p t\u1EF1 \u0111\u1ED9ng)`:""}`)};e==null||e.addEventListener("input",c),c(),t.querySelectorAll("[data-preset-idx]").forEach(i=>{i.addEventListener("click",()=>{let s=x[Number(i.dataset.presetIdx)];s&&(t.querySelector("#vox-prompt").value=s.prompt,d.emit("toast:show",{message:`\u0110\xE3 ch\u1ECDn preset: ${s.label}`}))})}),(o=t.querySelector("#btnInsertSampleText"))==null||o.addEventListener("click",()=>{e.value="Ch\xE0o m\u1EEBng b\u1EA1n \u0111\u1EBFn v\u1EDBi tr\u1EA1m c\xF4ng c\u1EE5 tr\xED tu\u1EC7 nh\xE2n t\u1EA1o m\u1EDF ZEROXAI. M\u1ECDi m\xF4 h\xECnh \xE2m thanh, h\xECnh \u1EA3nh v\xE0 ng\xF4n ng\u1EEF \u0111\u1EC1u s\u1EB5n s\xE0ng ph\u1EE5c v\u1EE5 mi\u1EC5n ph\xED m\u1ED9t tr\u0103m ph\u1EA7n tr\u0103m.",c(),d.emit("toast:show",{message:"\u0110\xE3 \u0111i\u1EC1n v\u0103n b\u1EA3n m\u1EABu ph\xF2ng thu!"})}),t.querySelector("#vox-mode").addEventListener("change",i=>{let s=i.target.value;t.querySelector("#vox-group-prompt").style.display=s==="ultimate"?"none":"block",t.querySelector("#vox-group-ref-text").style.display=s==="ultimate"?"block":"none"});let l=i=>{this._state.refFile=i,t.querySelector("#vox-ref-name").textContent=`\u{1F3B5} ${i.name} (${(i.size/1048576).toFixed(2)} MB)`;let s=t.querySelector("#vox-ref-preview");s&&(s.dataset.url&&URL.revokeObjectURL(s.dataset.url),s.dataset.url=URL.createObjectURL(i),s.src=s.dataset.url,s.style.display="block"),t.querySelector("#vox-mode").value==="design"&&(t.querySelector("#vox-mode").value="cloning")};t.querySelector("#vox-ref-audio").addEventListener("change",i=>{i.target.files[0]&&l(i.target.files[0])});let p=t.querySelector("#vox-rec-btn"),n=t.querySelector("#vox-rec-timer");p==null||p.addEventListener("click",async()=>{var i;if(this._state.recorder&&this._state.recorder.state==="recording"){this._state.recorder.stop();return}if(!((i=navigator.mediaDevices)!=null&&i.getUserMedia))return d.emit("toast:show",{message:"Tr\xECnh duy\u1EC7t kh\xF4ng h\u1ED7 tr\u1EE3 thu \xE2m Micro.",type:"error"});try{let s=await navigator.mediaDevices.getUserMedia({audio:!0});this._state.recStream=s;let g=[],v=MediaRecorder.isTypeSupported("audio/webm")?"audio/webm":"",r=v?new MediaRecorder(s,{mimeType:v}):new MediaRecorder(s);this._state.recorder=r,this._state.recSec=0,p.textContent="\u23F9\uFE0F D\u1EEBng thu m\u1EABu gi\u1ECDng",n&&(n.style.display="inline-flex",n.textContent="\u25CF 00s / 15s"),this._state.recTimer=setInterval(()=>{this._state.recSec+=1,n&&(n.textContent=`\u25CF ${String(this._state.recSec).padStart(2,"0")}s / 15s`),this._state.recSec>=15&&r.state==="recording"&&r.stop()},1e3),r.ondataavailable=u=>{var m;((m=u.data)==null?void 0:m.size)>0&&g.push(u.data)},r.onstop=()=>{this._stopMic(),p.textContent="\u{1F399}\uFE0F Thu m\u1EABu gi\u1ECDng c\u1EE7a b\u1EA1n (5\u201315s)",n&&(n.style.display="none");let u=new Blob(g,{type:r.mimeType||"audio/webm"}),m=(r.mimeType||"").includes("ogg")?"ogg":"webm";l(new File([u],`voice_clone_ref_${Date.now()}.${m}`,{type:u.type})),d.emit("toast:show",{message:"\u0110\xE3 thu m\u1EABu gi\u1ECDng tham chi\u1EBFu! Ch\u1EBF \u0111\u1ED9 Voice Cloning \u0111\xE3 b\u1EADt.",type:"success"})},r.start()}catch(s){d.emit("toast:show",{message:`L\u1ED7i Micro: ${s.message}`,type:"error"})}}),t.querySelector("#vox-btn").addEventListener("click",()=>this._synthesize(t))},async _synthesize(t){if(this._state.busy)return;let e=t.querySelector("#vox-text").value.trim();if(!e){d.emit("toast:show",{message:"Vui l\xF2ng nh\u1EADp v\u0103n b\u1EA3n b\u1EA1n mu\u1ED1n AI \u0111\u1ECDc!",type:"error"}),t.querySelector("#vox-text").focus();return}let a=t.querySelector("#vox-prompt").value.trim(),c=t.querySelector("#vox-ref-text").value.trim(),l=parseFloat(t.querySelector("#vox-cfg").value)||3,p=t.querySelector("#vox-steps").value,n=t.querySelector("#vox-mode").value,o=t.querySelector("#vox-btn"),i=t.querySelector("#vox-progress-wrap"),s=t.querySelector("#vox-progress-bar"),g=t.querySelector("#vox-progress-msg"),v=t.querySelector("#vox-output");this._state.busy=!0,o.disabled=!0,i.style.display="block",s.style.width="5%",g.textContent="\u0110ang g\u1EEDi y\xEAu c\u1EA7u t\u1EDBi VoxCPM2 GPU Engine...";try{let r=new FormData;r.append("text",e),r.append("control",n==="ultimate"?"":a),r.append("prompt_text",n==="ultimate"?c:""),r.append("cfg",l),r.append("steps",p),this._state.refFile&&r.append("ref_audio",this._state.refFile);let u=await fetch("/api/voxcpm/generate",{method:"POST",body:r});if(!u.ok){let _=await u.json().catch(()=>({}));throw new Error(_.error||`HTTP ${u.status}`)}let{job_id:m}=await u.json();b.trackJob({id:m,module:"voxcpm",route:"/VoxCPM",title:`VoxCPM Gi\u1ECDng N\xF3i AI ("${e.slice(0,20)}...")`}),d.emit("toast:show",{message:"\u{1F680} T\xE1c v\u1EE5 sinh gi\u1ECDng \u0111ang ch\u1EA1y ng\u1EA7m! B\u1EA1n c\xF3 th\u1EC3 chuy\u1EC3n trang."})}catch(r){this._state.busy=!1,o.disabled=!1,i.style.display="none",v.innerHTML=`<div class="mp-error">${h("alert",18,2)} L\u1ED7i: ${r.message}</div>`,d.emit("toast:show",{message:`\u274C ${r.message}`,type:"error"})}},_renderAudioResult(t,e){if(!e||!t)return;let a=t.duration?`${t.duration}s`:"Ho\xE0n t\u1EA5t!",c=this._state.history.filter(l=>l.audio_url!==t.audio_url);e.innerHTML=`
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
        <div class="mp-meta" style="margin:0;"><span>B\u1EA3n m\u1EDBi nh\u1EA5t</span><span>${a}</span><span>${t.sample_rate||48e3}Hz</span></div>
        <a href="${t.audio_url}" download="voxcpm_output.wav" class="btn btn-primary btn-sm">${h("download",14,2)} T\u1EA3i WAV 48kHz</a>
      </div>
      <audio controls autoplay src="${t.audio_url}" style="width:100%;outline:none;"></audio>
      ${c.length?`
        <div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--border-primary);">
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">C\xE1c b\u1EA3n thu tr\u01B0\u1EDBc trong phi\xEAn (${c.length}):</div>
          ${c.map((l,p)=>`
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
              <span style="font-size:12px;color:var(--text-secondary);min-width:54px;">#${p+2} (${l.duration||"?"}s)</span>
              <audio controls src="${l.audio_url}" style="flex:1;height:32px;"></audio>
              <a href="${l.audio_url}" download="voxcpm_take_${p+2}.wav" class="btn btn-secondary btn-sm">T\u1EA3i</a>
            </div>`).join("")}
        </div>`:""}`},unmount(t){this._stopMic(),this._state.unsubscribe&&(this._state.unsubscribe(),this._state.unsubscribe=null),t&&(t.innerHTML="")}};export{$ as voxcpmModule};
