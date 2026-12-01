import{b as $,e as k,f as m}from"./c-A7EUOZAY.js";var p=a=>String(a!=null?a:"").replace(/[&<>"']/g,i=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[i]),w=(a,i="info")=>$.emit("toast:show",{message:a,type:i}),T="/api/worldview",H="worldview.history.v1";async function x(a,i={}){let e=await fetch(T+a,{credentials:"same-origin",...i,headers:i.body?{"Content-Type":"application/json"}:void 0}),r=await e.json().catch(()=>({}));if(!e.ok)throw new Error(r.error||`L\u1ED7i ${e.status}`);return r}function q(a){let i=v=>v.replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>').replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g,"$1<i>$2</i>"),e=p(a).split(`
`),r="",o=0;for(;o<e.length;){let v=e[o];if(/^```/.test(v)){let l=[];for(o++;o<e.length&&!/^```/.test(e[o]);)l.push(e[o++]);o++,r+=`<pre>${l.join(`
`)}</pre>`;continue}if(/^\s*\|.*\|\s*$/.test(v)&&/^\s*\|[\s:|-]+\|\s*$/.test(e[o+1]||"")){let l=(g,u)=>"<tr>"+g.trim().replace(/^\||\|$/g,"").split("|").map(b=>`<${u}>${i(b.trim())}</${u}>`).join("")+"</tr>";for(r+='<div class="wv-tbl"><table>'+l(v,"th"),o+=2;o<e.length&&/^\s*\|/.test(e[o]);)r+=l(e[o++],"td");r+="</table></div>";continue}if(/^&gt;\s?/.test(v)){let l=[];for(;o<e.length&&/^&gt;\s?/.test(e[o]);)l.push(i(e[o++].replace(/^&gt;\s?/,"")));r+=`<blockquote>${l.join("<br>")}</blockquote>`;continue}let h=v.match(/^(#{1,4})\s+(.*)/);if(h){r+=`<h${h[1].length+2}>${i(h[2])}</h${h[1].length+2}>`,o++;continue}if(/^\s*([-*]|\d+\.)\s+/.test(v)){let l=/^\s*\d+\./.test(v);for(r+=l?"<ol>":"<ul>";o<e.length&&/^\s*([-*]|\d+\.)\s+/.test(e[o]);)r+=`<li>${i(e[o++].replace(/^\s*([-*]|\d+\.)\s+/,""))}</li>`;r+=l?"</ol>":"</ul>";continue}if(/^\s*(---|\*\*\*)\s*$/.test(v)){r+="<hr>",o++;continue}v.trim()&&(r+=`<p>${i(v)}</p>`),o++}return r}var M=a=>Math.max(1,Math.round(String(a||"").split(/\s+/).length/200)),f=()=>{try{return JSON.parse(localStorage.getItem(H)||"[]")}catch{return[]}},z=a=>{try{localStorage.setItem(H,JSON.stringify(a.slice(0,12)))}catch{}},C=["C\xF3 n\xEAn \u0111\u1EC3 con d\xF9ng AI l\xE0m b\xE0i t\u1EADp kh\xF4ng?","T\xF4i 35 tu\u1ED5i, c\xF3 n\xEAn b\u1ECF vi\u1EC7c \u1ED5n \u0111\u1ECBnh \u0111\u1EC3 kh\u1EDFi nghi\u1EC7p?","AI c\xF3 l\u1EA5y m\u1EA5t vi\u1EC7c c\u1EE7a d\xE2n v\u0103n ph\xF2ng kh\xF4ng?","C\xF3 n\xEAn mua nh\xE0 hay thu\xEA nh\xE0 c\u1EA3 \u0111\u1EDDi?","L\xE0m vi\u1EC7c 996 c\xF3 ph\u1EA3i l\xE0 con \u0111\u01B0\u1EDDng th\xE0nh c\xF4ng?","M\u1EA1ng x\xE3 h\u1ED9i \u0111ang l\xE0m ng\u01B0\u1EDDi tr\u1EBB c\xF4 \u0111\u01A1n h\u01A1n?"],I=["Hi\u1EC3u v\u1EA5n \u0111\u1EC1","\u0110\u1ECDc th\u1EBF gi\u1EDBi 30 ng\xE0y","Vi\u1EBFt g\xF3c nh\xECn"],L=`
.wv-wrap{max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:26px}
.wv-ask textarea{width:100%;min-height:96px;resize:vertical;font-size:16px;line-height:1.55}
.wv-chips{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}
.wv-chip{font:inherit;font-size:12.5px;padding:5px 11px;border-radius:99px;border:1px solid var(--border-color);background:none;color:var(--text-muted);cursor:pointer}
.wv-chip:hover{border-color:var(--border-accent);color:var(--text-main)}
.wv-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px}
.wv-steps{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.wv-wrap [hidden]{display:none!important}
.wv-step{flex:1 1 160px;font-size:12.5px;padding:9px 12px;border-radius:10px;border:1px solid var(--border-color);color:var(--text-dim)}
.wv-step.on{border-color:var(--border-accent);color:var(--text-main);background:var(--bg-active)}
.wv-step.done{color:var(--text-muted)}
.wv-step b{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:2px}
.wv-wait{color:var(--text-muted);font-size:13.5px;margin-top:10px;min-height:1.2em}
.wv-read{font-size:16px;line-height:1.8;color:var(--text-main);overflow-wrap:anywhere}
.wv-read .wv-kicker{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-dim);margin-bottom:6px}
.wv-read .wv-title{font-size:26px;line-height:1.3;margin:0 0 18px;font-weight:600}
.wv-read h3,.wv-read h4{font-size:19px;margin:28px 0 10px}
.wv-read p{margin:0 0 14px}
.wv-read ul,.wv-read ol{margin:0 0 14px;padding-left:22px}.wv-read li{margin-bottom:8px}
.wv-read a{color:var(--accent, var(--amber));text-decoration:underline;text-underline-offset:3px}
.wv-read blockquote{margin:14px 0;padding:8px 16px;border-left:3px solid var(--border-accent);color:var(--text-muted);font-style:italic}
.wv-read pre{background:var(--bg-input);padding:10px;border-radius:8px;overflow:auto;font-size:13px}
.wv-tbl{overflow-x:auto}.wv-read table{border-collapse:collapse;font-size:14px;margin:8px 0}
.wv-read th,.wv-read td{border:1px solid var(--border-color);padding:5px 9px;text-align:left}
.wv-q{font-size:14px;color:var(--text-muted);border-left:3px solid var(--border-color);padding:4px 12px;margin:22px 0 10px;white-space:pre-wrap}
.wv-src summary{cursor:pointer;font-size:13.5px;color:var(--text-muted)}
.wv-src ul{list-style:none;padding:0;margin:10px 0 0;display:flex;flex-direction:column;gap:8px}
.wv-src li{font-size:13.5px;line-height:1.5}
.wv-src li small{color:var(--text-dim);display:block}
.wv-src .k{display:inline-block;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;padding:1px 7px;border-radius:99px;border:1px solid var(--border-color);color:var(--text-dim);margin-right:6px}
.wv-foot{white-space:pre;font-family:var(--font-mono);font-size:12px;color:var(--text-dim);overflow:auto;margin-top:10px}
.wv-hist{display:flex;flex-direction:column;gap:6px}
.wv-hist button{all:unset;cursor:pointer;font-size:13.5px;padding:7px 10px;border-radius:8px;color:var(--text-main)}
.wv-hist button:hover{background:var(--bg-card-hover)}
.wv-hist small{color:var(--text-dim);margin-left:8px}
.wv-note{font-size:12px;color:var(--text-dim);line-height:1.6}
@media (max-width:700px){.wv-read{font-size:15.5px}.wv-read .wv-title{font-size:22px}}
`,V={id:"worldview",name:"5 ph\xFAt chuy\u1EC7n th\u1EBF gi\u1EDBi",route:"/5-phut-chuyen-the-gioi",icon:"\u{1F30F}",category:"Thinking AI",description:"C\xF3 m\u1ED9t v\u1EA5n \u0111\u1EC1 m\xE0 ch\u01B0a c\xF3 ch\xEDnh ki\u1EBFn? \u0110\u1ECDc 5 ph\xFAt: th\u1EBF gi\u1EDBi 30 ng\xE0y qua \u0111ang n\xF3i g\xEC (Reddit, Hacker News, Polymarket, b\xE1o ch\xED) v\xE0 m\u1ED9t g\xF3c nh\xECn nh\xE2n sinh quan m\u1EDBi, ti\u1EBFn b\u1ED9.",status:"active",s:null,unmount(){this.s&&(clearTimeout(this.s.poll),this.s=null)},async render(a){if(this.unmount(),!document.querySelector("style[data-worldview-css]")){let t=document.createElement("style");t.dataset.worldviewCss="1",t.textContent=L,document.head.appendChild(t)}let i=this.s={el:a,busy:!1,job:null,history:[],cur:null};a.innerHTML=`
      ${k(this,{title:'5 ph\xFAt <span class="thin">chuy\u1EC7n th\u1EBF gi\u1EDBi</span>',sub:"C\xF3 m\u1ED9t v\u1EA5n \u0111\u1EC1 m\xE0 b\u1EA1n ch\u01B0a c\xF3 suy ngh\u0129, ch\xEDnh ki\u1EBFn? Vi\u1EBFt n\xF3 ra. Hub \u0111\u1ECDc xem th\u1EBF gi\u1EDBi 30 ng\xE0y qua \u0111ang b\xE0n g\xEC v\u1EC1 n\xF3 \u2014 Reddit, Hacker News, th\u1ECB tr\u01B0\u1EDDng d\u1EF1 \u0111o\xE1n Polymarket, b\xE1o ch\xED trong v\xE0 ngo\xE0i n\u01B0\u1EDBc \u2014 r\u1ED3i trao cho b\u1EA1n m\u1ED9t g\xF3c nh\xECn nh\xE2n sinh quan m\u1EDBi, ti\u1EBFn b\u1ED9. \u0110\u1ECDc trong kho\u1EA3ng 5 ph\xFAt.",word:"G\xF3c nh\xECn",meta:["D\u1EEF li\u1EC7u 30 ng\xE0y g\u1EA7n nh\u1EA5t","C\xF3 d\u1EABn ngu\u1ED3n","AI ch\u1EA1y tr\xEAn m\xE1y ch\u1EE7"]})}
      <div class="mp-body"><div class="wv-wrap">
        <div class="mp-panel wv-ask">
          ${m("01","V\u1EA5n \u0111\u1EC1","c\u1EE7a b\u1EA1n")}
          <textarea class="form-textarea" id="wv-q" maxlength="3000" placeholder="V\xED d\u1EE5: T\xF4i kh\xF4ng bi\u1EBFt n\xEAn ngh\u0129 g\xEC v\u1EC1 vi\u1EC7c ng\u01B0\u1EDDi tr\u1EBB ng\xE0y c\xE0ng ng\u1EA1i k\u1EBFt h\xF4n..."></textarea>
          <div class="wv-chips" id="wv-ex">${C.map(t=>`<button class="wv-chip">${p(t)}</button>`).join("")}</div>
          <div class="wv-row"><button class="btn btn-primary" id="wv-go">Cho t\xF4i 5 ph\xFAt</button>
            <span class="wv-note">M\u1ED7i b\xE0i \u0111\u1ECDc m\u1EA5t kho\u1EA3ng 1-3 ph\xFAt \u0111\u1EC3 thu th\u1EADp v\xE0 vi\u1EBFt.</span></div>
          <div class="wv-steps" id="wv-steps" hidden></div>
          <div class="wv-wait" id="wv-wait"></div>
        </div>
        <div class="mp-panel" id="wv-out" hidden>
          ${m("02","B\xE0i \u0111\u1ECDc","5 ph\xFAt",'<button class="btn btn-secondary btn-sm" id="wv-new">V\u1EA5n \u0111\u1EC1 kh\xE1c</button>')}
          <article class="wv-read" id="wv-read"></article>
          <div id="wv-thread"></div>
          <div class="wv-row" style="margin-top:20px">
            <textarea class="form-textarea" id="wv-fq" style="flex:1;min-height:60px" placeholder="H\u1ECFi s\xE2u th\xEAm (vd: \xC1p v\xE0o tr\u01B0\u1EDDng h\u1EE3p c\u1EE7a t\xF4i th\xEC sao? Ph\u1EA3n bi\u1EC7n g\xF3c nh\xECn n\xE0y gi\xFAp t\xF4i)"></textarea>
            <button class="btn btn-secondary" id="wv-fgo">H\u1ECFi ti\u1EBFp</button>
          </div>
          <details class="wv-src" id="wv-src" style="margin-top:22px"></details>
        </div>
        <div class="mp-panel" id="wv-histp">
          ${m("03","\u0110\xE3 \u0111\u1ECDc","g\u1EA7n \u0111\xE2y")}
          <div class="wv-hist" id="wv-hist"></div>
        </div>
        <div class="wv-note" id="wv-note"></div>
      </div></div>`;let e=t=>a.querySelector("#"+t),r=t=>{e("wv-steps").hidden=!1,e("wv-steps").innerHTML=I.map((n,s)=>{let c=s+1;return`<div class="wv-step ${t>c?"done":t===c?"on":""}"><b>${t>c?"\u2713":c}</b>${n}</div>`}).join("")},o=()=>{let t=f();e("wv-histp").hidden=!t.length,e("wv-hist").innerHTML=t.map((n,s)=>`<button data-i="${s}">${p(n.title||n.question)}<small>${p(n.date)}</small></button>`).join("")},v=t=>{let n=t.sources||[];e("wv-src").innerHTML=`<summary>Ngu\u1ED3n \u0111\xE3 \u0111\u1ECDc (${n.length})</summary>`+(n.length?`<ul>${n.map(s=>`<li><span class="k">${p(s.kind)}</span><a href="${p(s.url)}" target="_blank" rel="noopener noreferrer">${p(s.title)}</a><small>${p(s.meta)}</small></li>`).join("")}</ul>`:'<p class="wv-note">Kh\xF4ng thu \u0111\u01B0\u1EE3c ngu\u1ED3n n\xE0o trong 30 ng\xE0y qua.</p>')+(t.footer?`<div class="wv-foot">${p(t.footer)}</div>`:"")},h=t=>{i.cur=t,i.history=t.history||[],e("wv-out").hidden=!1,e("wv-read").innerHTML=`<div class="wv-kicker">B\xE0i \u0111\u1ECDc ~${M(t.answer)} ph\xFAt \xB7 ${p(t.date)}</div>
        <h2 class="wv-title">${p(t.title||t.question)}</h2>${q(t.answer)}`,e("wv-thread").innerHTML=(t.thread||[]).map(n=>`<div class="wv-q">${p(n.q)}</div><div class="wv-read">${q(n.a)}</div>`).join(""),v(t)},l=(t,n="")=>{i.busy=t,e("wv-go").disabled=t,e("wv-fgo").disabled=t,e("wv-wait").textContent=n},g=(t,n,s)=>{let c=async()=>{if(this.s===i){try{let d=await x("/jobs/"+t);if(d.status==="running"){d.stage&&r(d.stage),e("wv-wait").textContent=`${d.msg||"\u0110ang x\u1EED l\xFD"} \xB7 ${Math.round((Date.now()-n)/1e3)}s`,i.poll=setTimeout(c,2e3);return}d.status==="done"?s(d):w(d.error||"L\u1ED7i","error")}catch(d){w(d.message,"error")}l(!1)}};c()},u=async()=>{if(i.busy)return;let t=e("wv-q").value.trim();if(t.length<5)return w("H\xE3y vi\u1EBFt v\u1EA5n \u0111\u1EC1 c\u1EE7a b\u1EA1n tr\u01B0\u1EDBc","warning");l(!0,"\u0110ang g\u1EEDi..."),r(1);try{let{job:n}=await x("/ask",{method:"POST",body:JSON.stringify({question:t})});g(n,Date.now(),s=>{r(4),e("wv-steps").hidden=!0;let c={job:n,question:t,title:s.title,answer:s.answer,sources:s.sources,footer:s.footer,thread:[],history:[{role:"user",content:t},{role:"assistant",content:s.answer}],date:new Date().toLocaleDateString("vi-VN")},d=f();d.unshift(c),z(d),o(),h(c),e("wv-out").scrollIntoView({behavior:"smooth",block:"start"})})}catch(n){w(n.message,"error"),l(!1),e("wv-steps").hidden=!0}},b=async()=>{if(i.busy||!i.cur)return;let t=e("wv-fq").value.trim();if(t.length<5)return w("Nh\u1EADp c\xE2u h\u1ECFi ti\u1EBFp","warning");l(!0,"\u0110ang g\u1EEDi...");try{let{job:n}=await x("/ask",{method:"POST",body:JSON.stringify({question:t,followup:i.cur.job,history:i.history})});e("wv-fq").value="",g(n,Date.now(),s=>{let c=i.cur;c.thread=[...c.thread||[],{q:t,a:s.answer}],c.history=[...i.history,{role:"user",content:t},{role:"assistant",content:s.answer}];let d=f(),y=d.findIndex(S=>S.job===c.job);y>=0&&(d[y]=c,z(d)),h(c)})}catch(n){w(n.message,"error"),l(!1)}};e("wv-ex").onclick=t=>{let n=t.target.closest(".wv-chip");n&&(e("wv-q").value=n.textContent,e("wv-q").focus())},e("wv-go").onclick=u,e("wv-q").onkeydown=t=>{t.key==="Enter"&&(t.ctrlKey||t.metaKey)&&u()},e("wv-fgo").onclick=b,e("wv-new").onclick=()=>{e("wv-out").hidden=!0,i.cur=null,e("wv-q").value="",e("wv-q").focus(),a.scrollIntoView({behavior:"smooth"})},e("wv-hist").onclick=t=>{let n=t.target.closest("button");n&&(h(f()[+n.dataset.i]),e("wv-out").scrollIntoView({behavior:"smooth"}))},o();try{let t=await x("/status");if(this.s!==i)return;e("wv-note").innerHTML=`B\u1ED9 m\xE1y nghi\xEAn c\u1EE9u: <a href="${p(t.source)}" target="_blank" rel="noopener">mvanhorn/last30days-skill</a> (MIT, commit ${p(t.commit)}) \xB7 ngu\u1ED3n: ${p(t.sources)}${t.news?", Google News":""}${t.lemmy?", Lemmy":""} \xB7 Model: ${p(t.model)}${t.llm?"":` \xB7 <span style="color:var(--rose)">${p(t.error)}</span>`}<br>G\xF3c nh\xECn do AI vi\u1EBFt \u0111\u1EC3 b\u1EA1n tham kh\u1EA3o v\xE0 t\u1EF1 suy ng\u1EABm, kh\xF4ng ph\u1EA3i ch\xE2n l\xFD; h\xE3y m\u1EDF ngu\u1ED3n \u0111\u1EC3 ki\u1EC3m ch\u1EE9ng.`}catch(t){e("wv-note").textContent=t.message}}};export{V as worldviewModule};
