import{a as R,b as x}from"./c-BRS3PIR3.js";import{a as T}from"./c-T7IPFF7B.js";import{a as M}from"./c-OYXBYBGY.js";import"./c-4KIUYI4S.js";import{b as S}from"./c-DJZV44X7.js";import"./c-EXE2CDWE.js";import{a as p}from"./c-2WLMTMHD.js";import"./c-UYIBINFJ.js";import{a as f}from"./c-G6TMIGHJ.js";var D=new Set([502,503,504,520,521,522,523,524]),B=t=>new Promise(e=>setTimeout(e,t));async function P(t,e){let r=(e.method||"GET").toUpperCase(),a=r==="GET"||r==="HEAD"?4:1;for(let s=1;;s++)try{let o=await fetch(t,e);if(s<a&&D.has(o.status)){await B(1500*s);continue}return o}catch(o){if(o.name==="AbortError"||s>=a)throw o;await B(1500*s)}}async function I(t,e={}){try{let r=await P(t,e);if(!r.ok){let a=await r.json().catch(()=>({})),s=a.error||a.message||(D.has(r.status)?"M\xE1y ch\u1EE7 \u0111ang b\u1EADn ho\u1EB7c kh\u1EDFi \u0111\u1ED9ng l\u1EA1i, vui l\xF2ng th\u1EED l\u1EA1i sau \xEDt gi\xE2y":`HTTP Error ${r.status}`);throw p.emit("toast:show",{message:`\u274C ${s}`,type:"error"}),new Error(s)}return await r.json()}catch(r){throw r.name!=="AbortError"&&console.error(`[API Error] ${t}:`,r.message),r}}var w={async transcribeAudio(t,e,r,a){let s=new FormData;return s.append("audio",t),s.append("model",e),s.append("language",r),s.append("task",a),await I("/api/transcribe",{method:"POST",body:s})},createJobStream(t,e,r,a){let s=new EventSource(`/api/job/${t}/stream`);return s.onmessage=o=>{try{let i=JSON.parse(o.data);e&&e(i),i.status==="completed"?(s.close(),r&&r(i.result)):i.status==="failed"&&(s.close(),a&&a(new Error(i.message||"Job failed")))}catch(i){s.close(),a&&a(i)}},s.onerror=o=>{s.close(),a&&a(new Error("M\u1EA5t k\u1EBFt n\u1ED1i v\u1EDBi server"))},s},async exportResult(t,e){let r=await fetch(`/api/export/${t}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({result:e})});if(!r.ok)throw new Error("Export error");let a=await r.blob(),s=URL.createObjectURL(a),o=document.createElement("a");o.href=s,o.download=`transcription.${t}`,o.click(),URL.revokeObjectURL(s)}};var N={id:"whisper",name:"Whisper Speech AI",route:"/Whisper",icon:"\u{1F399}\uFE0F",category:"Speech AI",description:"B\xF3c b\u0103ng \xE2m thanh, thu \xE2m tr\u1EF1c ti\u1EBFp, t\xF3m t\u1EAFt bi\xEAn b\u1EA3n h\u1ECDp AI v\xE0 xu\u1EA5t ph\u1EE5 \u0111\u1EC1 / Word b\u1EB1ng OpenAI Whisper GPU.",status:"active",state:{selectedFile:null,resultData:null,aiSummary:"",searchQuery:"",isProcessing:!1,isSummarizing:!1,recorder:null,recStream:null,recChunks:[],recTimer:null,recSec:0,unsubscribe:null},render(t){this._stopRecording(!0),this.state.selectedFile=null,this.state.searchQuery="",t.innerHTML=`
      ${R(this,{title:'B\xF3c b\u0103ng <span class="thin">gi\u1ECDng n\xF3i</span> & Bi\xEAn b\u1EA3n h\u1ECDp AI',sub:"T\u1EA3i file \xE2m thanh/video ho\u1EB7c thu \xE2m tr\u1EF1c ti\u1EBFp t\u1EEB Micro. Whisper GPU ch\xE9p l\u1EDDi k\xE8m m\u1ED1c th\u1EDDi gian, AI t\xF3m t\u1EAFt bi\xEAn b\u1EA3n h\u1ECDp v\xE0 xu\u1EA5t DOCX, SRT, VTT, TXT.",word:"Whisper",meta:["GPU CUDA","Thu \xE2m tr\u1EF1c ti\u1EBFp","AI Bi\xEAn b\u1EA3n h\u1ECDp & DOCX"]})}

      <div class="mp-body">
        <div class="mp-grid">
          <div class="mp-panel">
            ${x("01","Ngu\u1ED3n \xE2m","& C\u1EA5u h\xECnh")}

            <div class="form-group">
              <label class="form-label">T\u1EA3i file ho\u1EB7c Thu \xE2m tr\u1EF1c ti\u1EBFp</label>
              <div class="mp-drop" id="whisperDropzone">
                <div class="mp-drop-ic">${f("music",22)}</div>
                <div class="mp-drop-title" id="dropzoneTitle">K\xE9o th\u1EA3 file v\xE0o \u0111\xE2y ho\u1EB7c <u>ch\u1ECDn file</u></div>
                <div class="mp-drop-sub">MP3, WAV, M4A, FLAC, OGG, MP4, WebM</div>
                <input type="file" id="whisperFileInput" hidden accept=".mp3,.wav,.m4a,.flac,.ogg,.mp4,.webm" />
              </div>
              <div style="display:flex;gap:8px;align-items:center;margin-top:10px;">
                <button type="button" class="btn btn-secondary btn-sm" id="btnMicRecord" style="flex:1;justify-content:center;">
                  \u{1F399}\uFE0F Thu \xE2m tr\u1EF1c ti\u1EBFp t\u1EEB Micro
                </button>
                <span id="micTimerBadge" class="mac-nav-badge" style="display:none;color:var(--rose,#e11d48);font-weight:700;">\u25CF 00:00</span>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="whisperEngine">C\xF4ng c\u1EE5 ch\xE9p l\u1EDDi</label>
              <select class="form-select" id="whisperEngine">
                <option value="tinyasr">TinyASR \u2014 t\u1ED1t nh\u1EA5t cho ti\u1EBFng Vi\u1EC7t, kh\xF4ng c\u1EA7n GPU</option>
                <option value="whisper">Whisper \u2014 nhi\u1EC1u ng\xF4n ng\u1EEF, d\u1ECBch \u0111\u01B0\u1EE3c sang ti\u1EBFng Anh</option>
              </select>
            </div>

            <div class="form-group" id="whisperModelGroup">
              <label class="form-label">M\xF4 h\xECnh AI</label>
              <select class="form-select" id="whisperModel">
                <option value="turbo" selected>Turbo \u2014 nhanh & ch\xEDnh x\xE1c nh\u1EA5t (khuy\xEAn d\xF9ng)</option>
                <option value="tiny">Tiny \u2014 r\u1EA5t nhanh, nh\u1EB9 nh\u1EA5t</option>
                <option value="base">Base \u2014 c\xE2n b\u1EB1ng cho b\xE0i test nhanh</option>
                <option value="small">Small \u2014 \u0111\u1ED9 ch\xEDnh x\xE1c t\u1ED1t</option>
                <option value="medium">Medium \u2014 ch\xEDnh x\xE1c cao, d\u1ECBch t\u1ED1t</option>
                <option value="large">Large \u2014 ch\xEDnh x\xE1c cao nh\u1EA5t</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Ng\xF4n ng\u1EEF</label>
              <select class="form-select" id="whisperLang">
                <option value="vi" selected>Ti\u1EBFng Vi\u1EC7t</option>
                <option value="auto">T\u1EF1 nh\u1EADn di\u1EC7n</option>
                <option value="en">Ti\u1EBFng Anh</option>
                <option value="zh">Ti\u1EBFng Trung</option>
                <option value="ja">Ti\u1EBFng Nh\u1EADt</option>
                <option value="ko">Ti\u1EBFng H\xE0n</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">T\xE1c v\u1EE5</label>
              <select class="form-select" id="whisperTask">
                <option value="transcribe" selected>Transcribe \u2014 ch\xE9p l\u1EA1i \u0111\xFAng ng\xF4n ng\u1EEF g\u1ED1c</option>
                <option value="translate">Translate \u2014 d\u1ECBch th\u1EB3ng sang ti\u1EBFng Anh</option>
              </select>
            </div>

            <button class="btn btn-primary btn-block btn-lg" id="btnStartTranscribe" disabled>
              ${f("spark",18,2)} B\u1EAFt \u0111\u1EA7u b\xF3c b\u0103ng
            </button>
          </div>

          <div class="mp-panel flex">
            ${x("02","K\u1EBFt qu\u1EA3","& X\u1EED l\xFD th\xF4ng minh",`
              <span id="exportGroup" style="display:contents">
                <button class="btn btn-secondary btn-sm" id="btnCopyText">${f("copy",14,2)} Copy</button>
                <button class="btn btn-secondary btn-sm" id="btnExportDocx">${f("file",14,2)} Word (.docx)</button>
                <button class="btn btn-secondary btn-sm" id="btnExportTxt">TXT</button>
                <button class="btn btn-secondary btn-sm" id="btnExportSrt">SRT</button>
                <button class="btn btn-secondary btn-sm" id="btnExportVtt">VTT</button>
              </span>`)}

            <div id="whisperAiToolbar" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;">
              <select class="form-select" id="whisperSumMode" style="width:auto;min-width:190px;height:32px;padding:0 10px;font-size:12.5px;">
                <option value="meeting_minutes">\u{1F4CB} Bi\xEAn b\u1EA3n h\u1ECDp & Action Items</option>
                <option value="bullet_summary">\u2728 T\xF3m t\u1EAFt \xFD ch\xEDnh ng\u1EAFn g\u1ECDn</option>
                <option value="translate_vi">\u{1F1FB}\u{1F1F3} D\u1ECBch to\xE0n b\u1ED9 sang Ti\u1EBFng Vi\u1EC7t</option>
                <option value="translate_en">\u{1F1EC}\u{1F1E7} D\u1ECBch to\xE0n b\u1ED9 sang Ti\u1EBFng Anh</option>
              </select>
              <button type="button" class="btn btn-primary btn-sm" id="btnAiSummarize" data-gpu="llm">\u2728 Ch\u1EA1y AI T\u1ED5ng h\u1EE3p</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnSendToVox" data-gpu="voxcpm" title="Chuy\u1EC3n v\u0103n b\u1EA3n sang VoxCPM \u0111\u1EC3 l\u1ED3ng ti\u1EBFng">\u{1F50A} \u0110\u1ECDc gi\u1ECDng AI</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnSendToGenReport" title="\u0110\u01B0a n\u1ED9i dung sang B\xE1o c\xE1o ti\u1EBFn \u0111\u1ED9">\u{1F4C4} L\u1EADp GenReport</button>
              <input type="search" class="form-input" id="whisperSegSearch" placeholder="T\xECm t\u1EEB kh\xF3a trong ph\u1EE5 \u0111\u1EC1\u2026" style="flex:1;min-width:160px;height:32px;font-size:12.5px;" />
            </div>

            <div class="mp-progress" id="progressArea" style="display:none;">
              <div class="mp-progress-msg" id="progressText">\u0110ang x\u1EED l\xFD...</div>
              <div class="progress-bar-bg"><div class="progress-bar-fill" id="progressBar"></div></div>
            </div>

            <audio id="whisperAudio" controls style="width:100%;display:none;margin-bottom:10px;"></audio>

            <div id="whisperAiSummaryBox" style="display:none;margin-bottom:12px;padding:12px 14px;border-radius:10px;border:1px solid var(--border-accent,var(--border-primary));background:var(--bg-subtle,rgba(36,99,235,0.05));font-size:13.5px;line-height:1.6;white-space:pre-wrap;"></div>

            <div class="mp-output result-box" id="resultText" style="min-height:380px;max-height:580px;">
              <div class="mp-empty">
                <div class="mp-drop-ic">${f("text",22)}</div>
                Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u. Ch\u1ECDn file ho\u1EB7c b\u1EA5m \u201CThu \xE2m tr\u1EF1c ti\u1EBFp t\u1EEB Micro\u201D.
              </div>
            </div>
          </div>
        </div>
      </div>
    `,this.bindEvents(t),this.restoreLatestJob(t)},_stopRecording(t=!1){if(this.state.recTimer&&(clearInterval(this.state.recTimer),this.state.recTimer=null),this.state.recorder&&this.state.recorder.state!=="inactive")try{this.state.recorder.stop()}catch{}this.state.recStream&&(this.state.recStream.getTracks().forEach(e=>e.stop()),this.state.recStream=null),this.state.recorder=null,t||(this.state.recSec=0)},restoreLatestJob(t){let e=T.getLatestJobForModule("whisper"),r=t.querySelector("#progressArea"),a=t.querySelector("#progressBar"),s=t.querySelector("#progressText"),o=t.querySelector("#resultText");(e==null?void 0:e.status)==="completed"&&e.result?(this.state.resultData=e.result,this.renderResult(e.result,o)):((e==null?void 0:e.status)==="queued"||(e==null?void 0:e.status)==="processing")&&(this.state.isProcessing=!0,r&&(r.style.display="block"),a&&(a.style.width=`${e.progress||10}%`),s&&(s.textContent=e.message||"\u0110ang b\xF3c b\u0103ng ng\u1EA7m...")),this.state.unsubscribe&&this.state.unsubscribe(),this.state.unsubscribe=T.subscribe(i=>{if((i==null?void 0:i.module)==="whisper"){if(i.status==="processing"||i.status==="queued")r&&(r.style.display="block"),a&&(a.style.width=`${i.progress||10}%`),s&&(s.textContent=i.message||"\u0110ang b\xF3c b\u0103ng...");else if(i.status==="completed"&&i.result){this.state.isProcessing=!1,r&&(r.style.display="none");let l=t.querySelector("#btnStartTranscribe");l&&(l.disabled=!1),this.state.resultData=i.result,this.state.aiSummary="";let u=t.querySelector("#whisperAiSummaryBox");u&&(u.style.display="none"),this.renderResult(i.result,o)}else if(i.status==="failed"){this.state.isProcessing=!1,r&&(r.style.display="none");let l=t.querySelector("#btnStartTranscribe");l&&(l.disabled=!1),o&&(o.textContent=`\u274C L\u1ED7i: ${i.message}`)}}})},bindEvents(t){var k,q,C,L,$;let e=t.querySelector("#whisperDropzone"),r=t.querySelector("#whisperFileInput"),a=t.querySelector("#btnStartTranscribe"),s=t.querySelector("#dropzoneTitle"),o=t.querySelector("#btnMicRecord"),i=t.querySelector("#micTimerBadge");e&&r&&(e.addEventListener("click",()=>r.click()),e.addEventListener("dragover",n=>{n.preventDefault(),e.classList.add("drag-over")}),e.addEventListener("dragleave",()=>e.classList.remove("drag-over")),e.addEventListener("drop",n=>{n.preventDefault(),e.classList.remove("drag-over"),n.dataTransfer.files.length>0&&this.handleFile(n.dataTransfer.files[0],s,a)}),r.addEventListener("change",n=>{n.target.files[0]&&this.handleFile(n.target.files[0],s,a)})),o==null||o.addEventListener("click",async()=>{var n;if(this.state.recorder&&this.state.recorder.state==="recording"){this.state.recorder.stop();return}if(!((n=navigator.mediaDevices)!=null&&n.getUserMedia)){p.emit("toast:show",{message:"Tr\xECnh duy\u1EC7t kh\xF4ng h\u1ED7 tr\u1EE3 thu \xE2m Micro (c\u1EA7n HTTPS ho\u1EB7c localhost).",type:"error"});return}try{let c=await navigator.mediaDevices.getUserMedia({audio:!0});this.state.recStream=c,this.state.recChunks=[];let b=MediaRecorder.isTypeSupported("audio/webm")?"audio/webm":"",h=b?new MediaRecorder(c,{mimeType:b}):new MediaRecorder(c);this.state.recorder=h,this.state.recSec=0,o.textContent="\u23F9\uFE0F D\u1EEBng thu \xE2m & N\u1EA1p file",i&&(i.style.display="inline-flex",i.textContent="\u25CF 00:00"),this.state.recTimer=setInterval(()=>{this.state.recSec+=1;let d=String(Math.floor(this.state.recSec/60)).padStart(2,"0"),y=String(this.state.recSec%60).padStart(2,"0");i&&(i.textContent=`\u25CF ${d}:${y}`)},1e3),h.ondataavailable=d=>{d.data&&d.data.size>0&&this.state.recChunks.push(d.data)},h.onstop=()=>{this.state.recTimer&&clearInterval(this.state.recTimer),this.state.recTimer=null,this.state.recStream&&(this.state.recStream.getTracks().forEach(v=>v.stop()),this.state.recStream=null),o.textContent="\u{1F399}\uFE0F Thu \xE2m tr\u1EF1c ti\u1EBFp t\u1EEB Micro",i&&(i.style.display="none");let d=new Blob(this.state.recChunks,{type:h.mimeType||"audio/webm"}),y=(h.mimeType||"").includes("ogg")?"ogg":"webm",m=new File([d],`mic_recording_${Date.now()}.${y}`,{type:d.type});this.handleFile(m,s,a),p.emit("toast:show",{message:'\u0110\xE3 thu \xE2m xong! B\u1EA5m "B\u1EAFt \u0111\u1EA7u b\xF3c b\u0103ng" \u0111\u1EC3 x\u1EED l\xFD.',type:"success"})},h.start()}catch(c){p.emit("toast:show",{message:`Kh\xF4ng truy c\u1EADp \u0111\u01B0\u1EE3c Micro: ${c.message}`,type:"error"})}}),a==null||a.addEventListener("click",()=>this.startTranscribe(t));let l=t.querySelector("#whisperEngine"),u=()=>{let n=l.value==="tinyasr",c=t.querySelector("#whisperTask");t.querySelector("#whisperModelGroup").style.display=n?"none":"",c.querySelector('option[value="translate"]').disabled=n,n&&(c.value="transcribe")},g=t.querySelector("#whisperLang"),A=()=>{l.value=localStorage.getItem("zx_stt_choice")||(g.value==="vi"?"tinyasr":"whisper"),u()};A(),g.addEventListener("change",A),l.addEventListener("change",()=>{localStorage.setItem("zx_stt_choice",l.value),u()}),(k=t.querySelector("#whisperSegSearch"))==null||k.addEventListener("input",n=>{this.state.searchQuery=n.target.value,this.state.resultData&&this.renderResult(this.state.resultData,t.querySelector("#resultText"))}),(q=t.querySelector("#btnAiSummarize"))==null||q.addEventListener("click",async()=>{var d,y;let n=(d=this.state.resultData)==null?void 0:d.text;if(!n){p.emit("toast:show",{message:"Ch\u01B0a c\xF3 v\u0103n b\u1EA3n b\xF3c b\u0103ng \u0111\u1EC3 t\xF3m t\u1EAFt.",type:"warning"});return}let c=t.querySelector("#btnAiSummarize"),b=((y=t.querySelector("#whisperSumMode"))==null?void 0:y.value)||"meeting_minutes",h=t.querySelector("#whisperAiSummaryBox");c.disabled=!0,c.textContent="\u0110ang t\u1ED5ng h\u1EE3p AI\u2026";try{let m=await fetch("/api/speech/summarize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:n,mode:b})}),v=await m.json();if(!m.ok)throw new Error(v.error||`HTTP ${m.status}`);this.state.aiSummary=v.summary||"",this.state.resultData.ai_summary=this.state.aiSummary,h&&(h.style.display="block",h.textContent=`\u2728 K\u1EBFt qu\u1EA3 AI T\u1ED5ng h\u1EE3p:

${this.state.aiSummary}`),p.emit("toast:show",{message:"\u0110\xE3 t\u1ED5ng h\u1EE3p bi\xEAn b\u1EA3n AI!",type:"success"})}catch(m){p.emit("toast:show",{message:`L\u1ED7i AI T\u1ED5ng h\u1EE3p: ${m.message}`,type:"error"})}finally{c.disabled=!1,c.textContent="\u2728 Ch\u1EA1y AI T\u1ED5ng h\u1EE3p"}}),(C=t.querySelector("#btnSendToVox"))==null||C.addEventListener("click",()=>{var c;let n=this.state.aiSummary||((c=this.state.resultData)==null?void 0:c.text);if(!n)return p.emit("toast:show",{message:"Ch\u01B0a c\xF3 n\u1ED9i dung \u0111\u1EC3 chuy\u1EC3n sang VoxCPM.",type:"warning"});sessionStorage.setItem("pm_vox_text",n.slice(0,2e3)),S.navigate("/VoxCPM")}),(L=t.querySelector("#btnSendToGenReport"))==null||L.addEventListener("click",()=>{var c;let n=this.state.aiSummary||((c=this.state.resultData)==null?void 0:c.text);if(!n)return p.emit("toast:show",{message:"Ch\u01B0a c\xF3 n\u1ED9i dung \u0111\u1EC3 \u0111\u01B0a sang GenReport.",type:"warning"});sessionStorage.setItem("pm_genreport_notes",n),S.navigate("/genreport")}),($=t.querySelector("#btnCopyText"))==null||$.addEventListener("click",()=>{var c;let n=[this.state.aiSummary,(c=this.state.resultData)==null?void 0:c.text].filter(Boolean).join(`

---

`);n&&(navigator.clipboard.writeText(n),p.emit("toast:show",{message:"\u0110\xE3 sao ch\xE9p v\u0103n b\u1EA3n v\xE0o b\u1ED9 nh\u1EDB t\u1EA1m!"}))}),["txt","srt","vtt","docx"].forEach(n=>{var c;(c=t.querySelector(`#btnExport${n.charAt(0).toUpperCase()+n.slice(1)}`))==null||c.addEventListener("click",()=>{this.state.resultData?w.exportResult(n,this.state.resultData).catch(b=>{p.emit("toast:show",{message:`L\u1ED7i xu\u1EA5t file: ${b.message}`,type:"error"})}):p.emit("toast:show",{message:"Ch\u01B0a c\xF3 k\u1EBFt qu\u1EA3 b\xF3c b\u0103ng \u0111\u1EC3 xu\u1EA5t file.",type:"warning"})})})},handleFile(t,e,r){this.state.selectedFile=t;let a=(t.size/(1024*1024)).toFixed(2);e&&(e.innerHTML=`<strong>${this.escapeHtml(t.name)}</strong> (${a} MB)`);let s=document.getElementById("whisperAudio");s&&(s.dataset.url&&URL.revokeObjectURL(s.dataset.url),s.dataset.url=URL.createObjectURL(t),s.src=s.dataset.url,s.style.display="block"),r&&(r.disabled=!1)},async startTranscribe(t){if(!this.state.selectedFile||this.state.isProcessing)return;let e=t.querySelector("#btnStartTranscribe"),r=t.querySelector("#progressArea"),a=t.querySelector("#progressBar"),s=t.querySelector("#progressText"),o=t.querySelector("#resultText");this.state.isProcessing=!0,e&&(e.disabled=!0),r&&(r.style.display="block"),a&&(a.style.width="10%"),s&&(s.textContent="\u0110ang t\u1EA3i file l\xEAn server..."),o&&(o.textContent="\u0110ang ti\u1EBFn h\xE0nh b\xF3c b\u0103ng \xE2m thanh...");let i=t.querySelector("#whisperEngine").value==="tinyasr"?"tinyasr":t.querySelector("#whisperModel").value,l=t.querySelector("#whisperLang").value,u=t.querySelector("#whisperTask").value;try{let g=await w.transcribeAudio(this.state.selectedFile,i,l,u);T.trackJob({id:g.job_id,module:"whisper",route:"/Whisper",title:`${i==="tinyasr"?"TinyASR":"Whisper"} B\xF3c B\u0103ng (${this.state.selectedFile.name})`}),p.emit("toast:show",{message:"\u{1F680} T\xE1c v\u1EE5 \u0111\xE3 ch\u1EA1y ng\u1EA7m! B\u1EA1n c\xF3 th\u1EC3 chuy\u1EC3n trang tho\u1EA3i m\xE1i."})}catch(g){this.state.isProcessing=!1,e&&(e.disabled=!1),r&&(r.style.display="none"),o&&(o.textContent=`\u274C L\u1ED7i: ${g.message}`)}},renderResult(t,e){var o;if(!e)return;if(!t||!t.segments){e.textContent=(t==null?void 0:t.text)||"Kh\xF4ng ph\xE1t hi\u1EC7n th\u1EA5y gi\u1ECDng n\xF3i.";return}let r=(this.state.searchQuery||"").trim().toLowerCase(),a=r?t.segments.filter(i=>(i.text||"").toLowerCase().includes(r)):t.segments,s='<div class="mp-meta" style="margin:0 0 1rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">';s+=`<div><span>Ng\xF4n ng\u1EEF: ${(t.language||"vi").toUpperCase()}</span> \xB7 <span>Th\u1EDDi l\u01B0\u1EE3ng: ${t.duration}s</span> \xB7 <span>Model: ${t.model}</span> \xB7 <span>${a.length}/${t.segments.length} c\xE2u</span></div>`,s+='<button type="button" class="btn btn-secondary btn-sm" id="btnWhisperToChat">\u{1F4AC} H\u1ECFi ZEROXAI v\u1EC1 n\u1ED9i dung n\xE0y \u2192</button>',s+="</div>",a.forEach(i=>{let l=this.formatTime(i.start),u=this.formatTime(i.end);s+=`
        <div class="segment-row" data-start="${i.start}" style="cursor:pointer;" title="B\u1EA5m \u0111\u1EC3 nghe \u0111o\u1EA1n n\xE0y">
          <div class="segment-time">${l} \u2192 ${u}</div>
          <div class="segment-text">${this.escapeHtml(i.text)}</div>
        </div>
      `}),e.innerHTML=s,e.querySelectorAll(".segment-row[data-start]").forEach(i=>{i.addEventListener("click",()=>{let l=document.getElementById("whisperAudio");l&&l.src&&(l.currentTime=parseFloat(i.dataset.start),l.play().catch(()=>{}))})}),(o=e.querySelector("#btnWhisperToChat"))==null||o.addEventListener("click",()=>{M.pendingPrompt={content:`D\u1EF1a tr\xEAn b\u1EA3n b\xF3c b\u0103ng \xE2m thanh sau, h\xE3y t\xF3m t\u1EAFt c\xE1c quy\u1EBFt \u0111\u1ECBnh quan tr\u1ECDng v\xE0 danh s\xE1ch vi\u1EC7c c\u1EA7n l\xE0m:

${(t.text||"").slice(0,6e3)}`,attachments:[]},S.navigate("/chat")})},formatTime(t){let e=Math.floor(t/60),r=Math.floor(t%60),a=Math.floor(t%1*10);return`${String(e).padStart(2,"0")}:${String(r).padStart(2,"0")}.${a}`},escapeHtml(t){return String(t!=null?t:"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")},unmount(t){this._stopRecording(!0),this.state.unsubscribe&&(this.state.unsubscribe(),this.state.unsubscribe=null),t&&(t.innerHTML="")}};export{N as whisperModule};
