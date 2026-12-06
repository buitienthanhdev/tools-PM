import{a as T,b as f}from"./c-LOG5GFPV.js";import"./c-UYIBINFJ.js";import{a as k}from"./c-2WLMTMHD.js";import"./c-3VUM7IAM.js";var d=r=>String(r!=null?r:"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]),g=(r,n="info")=>k.emit("toast:show",{message:r,type:n}),y="/api/webdesigner";async function u(r,n={}){let i=await fetch(y+r,{credentials:"same-origin",...n,headers:n.body?{"Content-Type":"application/json"}:void 0}),s=await i.json().catch(()=>({}));if(!i.ok)throw new Error(s.error||`L\u1ED7i ${i.status}`);return s}function M(r){let n=p=>p.replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>').replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>"),i=d(r).split(`
`),s="",c=0;for(;c<i.length;){let p=i[c];if(/^\s*\|.*\|\s*$/.test(p)&&/^\s*\|[\s:|-]+\|\s*$/.test(i[c+1]||"")){let w=(v,h)=>"<tr>"+v.trim().replace(/^\||\|$/g,"").split("|").map(x=>`<${h}>${n(x.trim())}</${h}>`).join("")+"</tr>";for(s+='<div class="wd-tbl"><table>'+w(p,"th"),c+=2;c<i.length&&/^\s*\|/.test(i[c]);)s+=w(i[c++],"td");s+="</table></div>";continue}let m=p.match(/^(#{1,4})\s+(.*)/);if(m){s+=`<h${m[1].length+2}>${n(m[2])}</h${m[1].length+2}>`,c++;continue}if(/^\s*-\s+/.test(p)){for(s+="<ul>";c<i.length&&/^\s*-\s+/.test(i[c]);)s+=`<li>${n(i[c++].replace(/^\s*-\s+/,""))}</li>`;s+="</ul>";continue}p.trim()&&(s+=`<p>${n(p)}</p>`),c++}return s}var S=["L\u1EADp b\u1EA3n \u0111\u1ED3","Quan s\xE1t trang","AI d\u1EF1ng l\u1EA1i","So s\xE1nh"],D=`
.wd-wrap{max-width:1180px;width:100%;min-width:0;margin:0 auto;display:flex;flex-direction:column;gap:26px}
.wd-wrap [hidden]{display:none!important}
.wd-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px}
.wd-url{flex:1 1 320px;font-size:16px}
.wd-notes{width:100%;min-height:64px;resize:vertical;margin-top:12px}
.wd-consent{display:flex;gap:9px;align-items:flex-start;font-size:13px;color:var(--text-muted);margin-top:12px;line-height:1.5}
.wd-consent input{margin-top:3px}
.wd-steps{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.wd-step{flex:1 1 140px;font-size:12.5px;padding:9px 12px;border-radius:10px;border:1px solid var(--border-color);color:var(--text-dim)}
.wd-step.on{border-color:var(--border-accent);color:var(--text-main);background:var(--bg-active)}
.wd-step.done{color:var(--text-muted)}
.wd-step b{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:2px}
.wd-wait{color:var(--text-muted);font-size:13.5px;margin-top:10px;min-height:1.2em}
.wd-bar{height:4px;border-radius:4px;background:var(--bg-input);margin-top:8px;overflow:hidden}
.wd-bar i{display:block;height:100%;background:var(--border-accent);transition:width .4s}
.wd-title{font-size:20px;line-height:1.35;margin:4px 0 0;font-weight:600;overflow-wrap:anywhere}
.wd-wrap .mp-panel{min-width:0}
.wd-tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--border-color);margin:14px 0 16px}
.wd-tabs button{all:unset;cursor:pointer;font-size:13.5px;padding:8px 12px;color:var(--text-muted);border-bottom:2px solid transparent;margin-bottom:-1px}
.wd-tabs button.on{color:var(--text-main);border-bottom-color:var(--border-accent)}
.wd-seg{display:inline-flex;border:1px solid var(--border-color);border-radius:8px;overflow:hidden}
.wd-seg button{all:unset;cursor:pointer;font-size:12.5px;padding:5px 11px;color:var(--text-muted)}
.wd-seg button.on{background:var(--bg-active);color:var(--text-main)}
.wd-cmp{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
.wd-cmp.mobile{grid-template-columns:repeat(2,minmax(0,300px));justify-content:center}
.wd-cmp figure{margin:0;min-width:0}
.wd-cmp figcaption{font-size:12px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.07em;margin-bottom:6px}
.wd-scroll{height:70vh;overflow:auto;border:1px solid var(--border-color);border-radius:10px;background:var(--bg-input)}
.wd-scroll img{display:block;width:100%;height:auto}
.wd-frame{display:flex;justify-content:center;background:var(--bg-input);border:1px solid var(--border-color);border-radius:10px;padding:10px}
.wd-frame iframe{width:100%;height:75vh;border:0;border-radius:6px;background:#fff;transition:width .25s}
.wd-frame.mobile iframe{width:390px;max-width:100%}
.wd-secs{display:flex;flex-direction:column;gap:14px}
.wd-sec{display:grid;grid-template-columns:260px 1fr;gap:14px;border:1px solid var(--border-color);border-radius:10px;padding:12px}
.wd-sec img{width:100%;max-height:180px;object-fit:cover;object-position:top;border-radius:6px;border:1px solid var(--border-color)}
.wd-sec h4{margin:0 0 4px;font-size:14px}
.wd-sec small{color:var(--text-dim);font-size:12px}
.wd-sec textarea{width:100%;min-height:54px;margin-top:8px}
.wd-brief{font-size:14px;line-height:1.65;overflow-wrap:anywhere}
.wd-brief h3,.wd-brief h4{margin:20px 0 8px}
.wd-brief code{font-size:12px;background:var(--bg-input);padding:1px 5px;border-radius:4px}
.wd-brief a{color:var(--accent, var(--amber))}
.wd-tbl{overflow-x:auto}.wd-brief table{border-collapse:collapse;font-size:12.5px;margin:6px 0}
.wd-brief th,.wd-brief td{border:1px solid var(--border-color);padding:4px 8px;text-align:left;vertical-align:top}
.wd-code{max-height:70vh;overflow:auto;background:var(--bg-input);border-radius:10px;padding:12px;font-family:var(--font-mono);font-size:12px;white-space:pre;margin:0}
.wd-gaps{margin:0 0 6px;padding-left:20px;font-size:13.5px;color:var(--text-muted);line-height:1.6}
.wd-list{display:flex;flex-direction:column;gap:4px}
.wd-list .it{display:flex;gap:10px;align-items:center;padding:7px 10px;border-radius:8px;cursor:pointer;font-size:13.5px}
.wd-list .it:hover{background:var(--bg-card-hover)}
.wd-list .it span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wd-list small{color:var(--text-dim)}
.wd-note{font-size:12px;color:var(--text-dim);line-height:1.6}
.wd-warn{font-size:13px;color:var(--rose);margin-top:8px}
@media (max-width:760px){.wd-cmp,.wd-cmp.mobile{grid-template-columns:1fr}.wd-scroll{height:55vh}.wd-sec{grid-template-columns:1fr}}
`,E={id:"webdesigner",name:"Web Designer",route:"/web-designer",icon:"\u{1F3A8}",category:"Design AI",description:"\u0110\u01B0a link m\u1ED9t trang web, AI quan s\xE1t v\xE0 d\u1EF1ng l\u1EA1i th\xE0nh HTML c\xF3 th\u1EC3 s\u1EEDa: \u1EA3nh ch\u1EE5p, font, m\xE0u, t\xE0i s\u1EA3n th\u1EADt, so s\xE1nh song song; xu\u1EA5t g\xF3i Next.js cho Claude Code.",status:"active",s:null,unmount(){this.s&&(clearTimeout(this.s.poll),this.s=null)},async render(r){if(this.unmount(),!document.querySelector("style[data-webdesigner-css]")){let t=document.createElement("style");t.dataset.webdesignerCss="1",t.textContent=D,document.head.appendChild(t)}let n=this.s={el:r,job:null,tab:"cmp",view:"desktop",v:Date.now()};r.innerHTML=`
      ${T(this,{title:'Web <span class="thin">Designer</span>',sub:"D\xE1n link m\u1ED9t trang web. Hub m\u1EDF trang b\u1EB1ng Chrome \u1EDF kh\u1ED5 desktop v\xE0 mobile, \u0111o b\u1ED1 c\u1EE5c, font, m\xE0u, t\u1EA3i \u1EA3nh v\xE0 SVG th\u1EADt, r\u1ED3i AI d\u1EF1ng l\u1EA1i t\u1EEBng ph\u1EA7n th\xE0nh HTML s\u1EEDa \u0111\u01B0\u1EE3c. K\u1EBFt qu\u1EA3 c\xF3 so s\xE1nh song song v\u1EDBi b\u1EA3n g\u1ED1c, s\u1EEDa \u0111\u01B0\u1EE3c t\u1EEBng ph\u1EA7n, v\xE0 xu\u1EA5t \u0111\u01B0\u1EE3c g\xF3i Next.js \u0111\u1EC3 l\xE0m ti\u1EBFp b\u1EB1ng Claude Code.",word:"D\u1EF1ng l\u1EA1i",meta:["Quy tr\xECnh ai-website-cloner-template","\u1EA2nh, font, m\xE0u th\u1EADt","AI ch\u1EA1y tr\xEAn m\xE1y ch\u1EE7"]})}
      <div class="mp-body"><div class="wd-wrap">
        <div class="mp-panel">
          ${f("01","Trang","ngu\u1ED3n")}
          <div class="wd-row" style="margin-top:0">
            <input class="form-input wd-url" id="wd-url" type="url" inputmode="url" placeholder="https://trang-cua-ban.vn" autocomplete="off">
            <button class="btn btn-primary" id="wd-go">D\u1EF1ng l\u1EA1i trang</button>
          </div>
          <textarea class="form-textarea wd-notes" id="wd-notes" maxlength="1500" placeholder="Y\xEAu c\u1EA7u ri\xEAng (kh\xF4ng b\u1EAFt bu\u1ED9c), vd: gi\u1EEF b\u1ED1 c\u1EE5c nh\u01B0ng \u0111\u1ED5i m\xE0u ch\u1EE7 \u0111\u1EA1o sang xanh l\xE1; d\u1ECBch ch\u1EEF sang ti\u1EBFng Vi\u1EC7t; b\u1ECF ph\u1EA7n b\u1EA3ng gi\xE1"></textarea>
          <label class="wd-consent"><input type="checkbox" id="wd-ok"><span>T\xF4i s\u1EDF h\u1EEFu trang n\xE0y ho\u1EB7c \u0111\u01B0\u1EE3c ph\xE9p d\u1EF1ng l\u1EA1i (chuy\u1EC3n n\u1EC1n t\u1EA3ng, kh\xF4i ph\u1EE5c m\xE3 ngu\u1ED3n, h\u1ECDc b\u1ED1 c\u1EE5c). Kh\xF4ng d\xF9ng \u0111\u1EC3 m\u1EA1o danh, l\u1EEBa \u0111\u1EA3o; logo, th\u01B0\u01A1ng hi\u1EC7u v\xE0 n\u1ED9i dung g\u1ED1c thu\u1ED9c v\u1EC1 ch\u1EE7 s\u1EDF h\u1EEFu.</span></label>
          <div class="wd-steps" id="wd-steps" hidden></div>
          <div class="wd-bar" id="wd-bar" hidden><i style="width:0"></i></div>
          <div class="wd-wait" id="wd-wait"></div>
        </div>
        <div class="mp-panel" id="wd-out" hidden>
          <div id="wd-head"></div>
          <div class="wd-tabs" id="wd-tabs">
            <button data-t="cmp">So s\xE1nh</button><button data-t="live">Xem th\u1EED</button><button data-t="secs">T\u1EEBng ph\u1EA7n</button>
            <button data-t="brief">Page brief</button><button data-t="code">M\xE3 HTML</button>
          </div>
          <div id="wd-tab"></div>
        </div>
        <div class="mp-panel" id="wd-listp" hidden>
          ${f("03","B\u1EA3n d\u1EF1ng","c\u1EE7a t\xF4i")}
          <div class="wd-list" id="wd-list"></div>
        </div>
        <div class="wd-note" id="wd-note"></div>
      </div></div>`;let i=t=>r.querySelector("#"+t),s=t=>`${y}/jobs/${n.job.id}/file/${t}?v=${n.v}`,c=(t,e)=>{i("wd-steps").hidden=!1,i("wd-steps").innerHTML=S.map((a,l)=>{let b=l+1;return`<div class="wd-step ${t>b?"done":t===b?"on":""}"><b>${t>b?"\u2713":b}</b>${a}</div>`}).join(""),i("wd-bar").hidden=!e,e&&(i("wd-bar").firstElementChild.style.width=`${Math.round(e[0]/e[1]*100)}%`)},p=async()=>{try{let t=await u("/jobs");if(this.s!==n)return;i("wd-listp").hidden=!t.length,i("wd-list").innerHTML=t.map(e=>`<div class="it" data-id="${d(e.id)}"><span>${d(e.title||e.url)}</span>
          <small>${e.status==="running"?"\u0111ang d\u1EF1ng":e.status==="error"?"l\u1ED7i":new Date(e.created*1e3).toLocaleDateString("vi-VN")}</small></div>`).join("")}catch{}},m={cmp:t=>{var e;return`
        <div class="wd-row" style="margin-top:0;justify-content:space-between">
          <div class="wd-seg" id="wd-view"><button data-v="desktop" class="${n.view==="desktop"?"on":""}">Desktop 1440px</button><button data-v="mobile" class="${n.view==="mobile"?"on":""}">Mobile 390px</button></div>
          <span class="wd-note">Cu\u1ED9n m\u1ED9t b\xEAn, b\xEAn kia cu\u1ED9n theo</span></div>
        <div class="wd-cmp ${n.view==="mobile"?"mobile":""}">
          <figure><figcaption>Trang g\u1ED1c</figcaption><div class="wd-scroll" data-sync><img src="${s(`shots/source-${n.view}.jpg`)}" alt="\u1EA2nh ch\u1EE5p trang g\u1ED1c" loading="lazy"></div></figure>
          <figure><figcaption>B\u1EA3n d\u1EF1ng</figcaption><div class="wd-scroll" data-sync><img src="${s(`shots/clone-${n.view}.jpg`)}" alt="\u1EA2nh ch\u1EE5p b\u1EA3n d\u1EF1ng" loading="lazy"></div></figure>
        </div>
        ${(e=t.gaps)!=null&&e.length?`<h4 style="margin:18px 0 6px;font-size:14px">C\xF2n kh\xE1c bi\u1EC7t</h4><ul class="wd-gaps">${t.gaps.map(a=>`<li>${d(a)}</li>`).join("")}</ul>`:""}`},live:t=>`
        <div class="wd-row" style="margin-top:0;margin-bottom:10px;justify-content:space-between">
          <div class="wd-seg" id="wd-view"><button data-v="desktop" class="${n.view==="desktop"?"on":""}">Desktop</button><button data-v="mobile" class="${n.view==="mobile"?"on":""}">Mobile</button></div>
          <a class="btn btn-secondary btn-sm" href="${d(t.preview)}?v=${n.v}" target="_blank" rel="noopener">M\u1EDF tab m\u1EDBi \u2197</a></div>
        <div class="wd-frame ${n.view==="mobile"?"mobile":""}"><iframe src="${d(t.preview)}?v=${n.v}" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" title="Xem th\u1EED b\u1EA3n d\u1EF1ng"></iframe></div>`,secs:t=>`<p class="wd-note" style="margin-top:0">Ph\u1EA7n n\xE0o ch\u01B0a gi\u1ED1ng, vi\u1EBFt y\xEAu c\u1EA7u r\u1ED3i b\u1EA5m "D\u1EF1ng l\u1EA1i ph\u1EA7n n\xE0y" (\u0111\u1EC3 tr\u1ED1ng = AI t\u1EF1 d\u1EF1ng l\u1EA1i cho kh\u1EDBp \u1EA3nh h\u01A1n). M\u1EA5t kho\u1EA3ng 1 ph\xFAt m\u1ED7i ph\u1EA7n.</p>
        <div class="wd-secs">${(t.sections||[]).map(e=>`
          <div class="wd-sec"><img src="${s(`shots/sec-${String(e.n).padStart(2,"0")}.jpg`)}" alt="Ph\u1EA7n ${e.n} c\u1EE7a trang g\u1ED1c" loading="lazy">
            <div><h4>${e.n}. ${d(e.title)}</h4><small>&lt;${d(e.tag)}&gt; \xB7 cao ${e.h}px</small>
              <textarea class="form-textarea" data-n="${e.n}" maxlength="1500" placeholder="vd: ch\u1EEF ti\xEAu \u0111\u1EC1 to h\u01A1n, ba th\u1EBB n\u1EB1m ngang, n\u1EC1n t\u1ED1i nh\u01B0 \u1EA3nh"></textarea>
              <div class="wd-row" style="margin-top:8px"><button class="btn btn-secondary btn-sm" data-redo="${e.n}" ${t.busy?"disabled":""}>${t.busy===e.n?"\u0110ang d\u1EF1ng l\u1EA1i\u2026":"D\u1EF1ng l\u1EA1i ph\u1EA7n n\xE0y"}</button></div>
            </div></div>`).join("")}</div>`,brief:t=>`<div class="wd-brief">${M(t.brief||"")}</div>`,code:()=>'<div class="wd-row" style="margin-top:0;margin-bottom:10px"><button class="btn btn-secondary btn-sm" id="wd-copy">Sao ch\xE9p m\xE3</button></div><pre class="wd-code" id="wd-code">\u0110ang t\u1EA3i\u2026</pre>'},w=async()=>{let t=n.job;if(t){if(r.querySelectorAll("#wd-tabs button").forEach(e=>e.classList.toggle("on",e.dataset.t===n.tab)),i("wd-tab").innerHTML=m[n.tab](t),n.tab==="code")try{let a=await(await fetch(s("code"),{credentials:"same-origin"})).text();this.s===n&&i("wd-code")&&(i("wd-code").textContent=a)}catch(e){i("wd-code").textContent=e.message}if(n.tab==="cmp"){let e=[...r.querySelectorAll("[data-sync]")],a=!1;e.forEach(l=>l.addEventListener("scroll",()=>{if(a)return;a=!0;let b=l.scrollTop/Math.max(1,l.scrollHeight-l.clientHeight);e.filter(o=>o!==l).forEach(o=>{o.scrollTop=b*(o.scrollHeight-o.clientHeight)}),requestAnimationFrame(()=>{a=!1})}))}}},v=t=>{n.job=t,i("wd-out").hidden=!1;let e=t.status==="running";i("wd-head").innerHTML=f("02","B\u1EA3n","d\u1EF1ng")+`<h2 class="wd-title">${d(t.title||t.url)}</h2>
        <div class="wd-row" style="margin-top:6px;margin-bottom:8px">
          <a class="btn btn-secondary btn-sm" href="${d(t.finalUrl||t.url)}" target="_blank" rel="noopener noreferrer">Trang g\u1ED1c \u2197</a>
          <a class="btn btn-secondary btn-sm" href="${y}/jobs/${t.id}/download/html" ${e&&!t.busy?"hidden":""}>T\u1EA3i HTML (.zip)</a>
          <a class="btn btn-primary btn-sm" href="${y}/jobs/${t.id}/download/nextjs" ${e&&!t.busy?"hidden":""} title="Template Next.js + page brief + \u1EA3nh ch\u1EE5p + t\xE0i s\u1EA3n, m\u1EDF b\u1EB1ng Claude Code v\xE0 ch\u1EA1y /clone-website">G\xF3i Next.js cho Claude Code</a>
          <button class="btn btn-secondary btn-sm" id="wd-del" ${e?"disabled":""}>Xo\xE1</button>
        </div><div class="wd-note" style="overflow-wrap:anywhere">${d(t.finalUrl||t.url)} \xB7 ${(t.sections||[]).length} ph\u1EA7n${t.notes?` \xB7 y\xEAu c\u1EA7u ri\xEAng: ${d(t.notes)}`:""}</div>`+(t.passwordFields?'<div class="wd-warn">Trang g\u1ED1c c\xF3 \xF4 m\u1EADt kh\u1EA9u: b\u1EA3n d\u1EF1ng \u0111\xE3 v\xF4 hi\u1EC7u ho\xE1 \xF4 m\u1EADt kh\u1EA9u v\xE0 ch\u1EB7n g\u1EEDi form.</div>':"")+(t.lastError?`<div class="wd-warn">L\u1EA7n d\u1EF1ng l\u1EA1i g\u1EA7n nh\u1EA5t l\u1ED7i: ${d(t.lastError)}</div>`:""),i("wd-del").onclick=async()=>{if(confirm("Xo\xE1 b\u1EA3n d\u1EF1ng n\xE0y (\u1EA3nh ch\u1EE5p, t\xE0i s\u1EA3n, m\xE3)?"))try{await u("/jobs/"+t.id,{method:"DELETE"}),i("wd-out").hidden=!0,n.job=null,p()}catch(a){g(a.message,"error")}},t.status==="done"||t.busy?w():i("wd-tab").innerHTML="",r.querySelector("#wd-tabs").hidden=!(t.status==="done"||t.busy)},h=(t,e="")=>{i("wd-go").disabled=t,i("wd-wait").textContent=e},x=(t,e,a)=>{let l=async()=>{var b;if(this.s===n){try{let o=await u("/jobs/"+t);if(o.status==="running"){o.busy||c(o.stage,o.progress),i("wd-wait").textContent=`${o.msg||"\u0110ang x\u1EED l\xFD"} \xB7 ${Math.round((Date.now()-e)/1e3)}s`,o.busy&&((b=n.job)==null?void 0:b.id)===t&&!n.job.busy&&(n.job=o,w()),n.poll=setTimeout(l,2500);return}n.v=Date.now(),a(o)}catch(o){g(o.message,"error")}h(!1),i("wd-bar").hidden=!0}};l()},C=async t=>{try{let e=await u("/jobs/"+t);n.v=Date.now(),n.tab="cmp",v(e),e.status==="running"&&(h(!0),x(t,Date.now(),a=>{i("wd-steps").hidden=!0,v(a),p()})),e.status==="error"&&g(e.error||"B\u1EA3n d\u1EF1ng l\u1ED7i","error"),i("wd-out").scrollIntoView({behavior:"smooth",block:"start"})}catch(e){g(e.message,"error")}},$=async()=>{let t=i("wd-url").value.trim();if(!t)return g("D\xE1n link trang c\u1EA7n d\u1EF1ng l\u1EA1i","warning");if(!i("wd-ok").checked)return g("H\xE3y tick x\xE1c nh\u1EADn quy\u1EC1n d\u1EF1ng l\u1EA1i trang","warning");h(!0,"\u0110ang g\u1EEDi\u2026"),c(1);try{let{job:e}=await u("/jobs",{method:"POST",body:JSON.stringify({url:t,notes:i("wd-notes").value.trim(),consent:!0})});p(),x(e,Date.now(),a=>{i("wd-steps").hidden=!0,n.tab="cmp",v(a),p(),a.status==="error"?g(a.error||"Kh\xF4ng d\u1EF1ng \u0111\u01B0\u1EE3c","error"):(g("\u0110\xE3 d\u1EF1ng xong \u2014 xem so s\xE1nh b\xEAn d\u01B0\u1EDBi","success"),i("wd-out").scrollIntoView({behavior:"smooth",block:"start"}))})}catch(e){g(e.message,"error"),h(!1),i("wd-steps").hidden=!0}};i("wd-go").onclick=$,i("wd-url").onkeydown=t=>{t.key==="Enter"&&$()},i("wd-tabs").onclick=t=>{let e=t.target.closest("button[data-t]");e&&(n.tab=e.dataset.t,w())},i("wd-tab").onclick=async t=>{let e=t.target.closest("#wd-view button");if(e){n.view=e.dataset.v,w();return}if(t.target.id==="wd-copy"){try{await navigator.clipboard.writeText(i("wd-code").textContent),g("\u0110\xE3 sao ch\xE9p","success")}catch{g("Tr\xECnh duy\u1EC7t ch\u1EB7n sao ch\xE9p","warning")}return}let a=t.target.closest("[data-redo]");if(a&&n.job){let l=+a.dataset.redo,b=r.querySelector(`textarea[data-n="${l}"]`).value.trim();try{await u(`/jobs/${n.job.id}/sections/${l}`,{method:"POST",body:JSON.stringify({instruction:b})}),n.job.busy=l,w(),h(!0,`AI \u0111ang d\u1EF1ng l\u1EA1i ph\u1EA7n ${l}\u2026`),x(n.job.id,Date.now(),o=>{let z=n.tab;v(o),n.tab=z,w(),g(o.lastError?`Kh\xF4ng d\u1EF1ng l\u1EA1i \u0111\u01B0\u1EE3c: ${o.lastError}`:`\u0110\xE3 d\u1EF1ng l\u1EA1i ph\u1EA7n ${l}`,o.lastError?"error":"success")})}catch(o){g(o.message,"error")}}},i("wd-list").onclick=t=>{let e=t.target.closest(".it");e&&C(e.dataset.id)},p();try{let t=await u("/status");if(this.s!==n)return;i("wd-note").innerHTML=`Quy tr\xECnh & template: <a href="${d(t.source)}" target="_blank" rel="noopener">JCodesMore/ai-website-cloner-template</a> (MIT, commit ${d(t.commit)}) \xB7 Model: ${d(t.model)}${t.llm?"":` \xB7 <span style="color:var(--rose)">${d(t.error)}</span>`} \xB7 t\u1ED1i \u0111a ${t.maxSections} ph\u1EA7n/trang \xB7 l\u01B0u ${t.retentionDays} ng\xE0y<br>B\u1EA3n d\u1EF1ng HTML l\xE0 b\u1EA3n nh\xE1p do AI local vi\u1EBFt: kh\u1EDBp b\u1ED1 c\u1EE5c, ch\u1EEF, m\xE0u v\xE0 \u1EA3nh th\u1EADt; hover, menu th\u1EA3, slider, ho\u1EA1t \u1EA3nh c\u1EA7n l\xE0m ti\u1EBFp b\u1EB1ng g\xF3i Next.js + Claude Code.`}catch(t){i("wd-note").textContent=t.message}}};export{E as webdesignerModule};
