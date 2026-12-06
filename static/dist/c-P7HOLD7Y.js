import{a as v,b as f}from"./c-LOG5GFPV.js";import"./c-UYIBINFJ.js";import{a as x}from"./c-2WLMTMHD.js";import"./c-3VUM7IAM.js";var a=d=>String(d!=null?d:"").replace(/[&<>"']/g,i=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[i]),u=(d,i="info")=>x.emit("toast:show",{message:d,type:i}),b="/api/trading";async function g(d,i={}){let r=await fetch(b+d,{credentials:"same-origin",...i,headers:i.body?{"Content-Type":"application/json"}:void 0}),n=await r.json().catch(()=>({}));if(!r.ok)throw new Error(n.error||`L\u1ED7i ${r.status}`);return n}function y(d){let i=c=>c.replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g,"$1<i>$2</i>"),r=a(d).split(`
`),n="",s=0;for(;s<r.length;){let c=r[s];if(/^```/.test(c)){let e=[];for(s++;s<r.length&&!/^```/.test(r[s]);)e.push(r[s++]);s++,n+=`<pre>${e.join(`
`)}</pre>`;continue}if(/^\s*\|.*\|\s*$/.test(c)&&/^\s*\|[\s:|-]+\|\s*$/.test(r[s+1]||"")){let e=(o,l)=>"<tr>"+o.trim().replace(/^\||\|$/g,"").split("|").map(h=>`<${l}>${i(h.trim())}</${l}>`).join("")+"</tr>";for(n+='<div class="tr-tbl"><table>'+e(c,"th"),s+=2;s<r.length&&/^\s*\|/.test(r[s]);)n+=e(r[s++],"td");n+="</table></div>";continue}let t=c.match(/^(#{1,4})\s+(.*)/);if(t){n+=`<h${t[1].length+2}>${i(t[2])}</h${t[1].length+2}>`,s++;continue}if(/^\s*([-*]|\d+\.)\s+/.test(c)){let e=/^\s*\d+\./.test(c);for(n+=e?"<ol>":"<ul>";s<r.length&&/^\s*([-*]|\d+\.)\s+/.test(r[s]);)n+=`<li>${i(r[s++].replace(/^\s*([-*]|\d+\.)\s+/,""))}</li>`;n+=e?"</ol>":"</ul>";continue}if(/^\s*(---|\*\*\*)\s*$/.test(c)){n+="<hr>",s++;continue}c.trim()&&(n+=`<p>${i(c)}</p>`),s++}return n}var w=`
.tr-wrap{display:grid;grid-template-columns:340px 1fr;gap:30px;align-items:start}
.tr-search{width:100%;margin-bottom:12px}
.tr-cats{display:flex;flex-direction:column;gap:14px;max-height:70vh;overflow:auto;padding-right:4px}
.tr-cat h4{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--text-dim);margin:0 0 6px}
.tr-skill{display:block;width:100%;text-align:left;background:none;border:1px solid transparent;border-radius:8px;padding:7px 10px;color:var(--text-main);cursor:pointer;font:inherit;font-size:13.5px}
.tr-skill:hover{background:var(--bg-card-hover)}
.tr-skill.on{border-color:var(--border-accent);background:var(--bg-active)}
.tr-skill small{display:block;color:var(--text-dim);font-size:11.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tr-info{font-size:13.5px;color:var(--text-muted);line-height:1.6;margin-bottom:16px}
.tr-tag{display:inline-block;font-size:11px;padding:2px 8px;border-radius:99px;border:1px solid var(--border-color);margin:6px 6px 0 0;color:var(--text-muted)}
.tr-tag.warn{border-color:var(--amber);color:var(--amber)}
.tr-form{display:flex;flex-direction:column;gap:12px}
.tr-form textarea{width:100%;min-height:90px;resize:vertical}
.tr-form textarea.data{min-height:120px;font-family:var(--font-mono);font-size:12.5px}
.tr-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.tr-msgs{display:flex;flex-direction:column;gap:14px;margin-top:22px}
.tr-msg{border:1px solid var(--border-color);border-radius:12px;padding:14px 18px;line-height:1.65;font-size:14px;overflow-wrap:anywhere}
.tr-msg.user{background:var(--bg-elevated);white-space:pre-wrap}
.tr-msg.ai h3,.tr-msg.ai h4,.tr-msg.ai h5,.tr-msg.ai h6{margin:14px 0 6px}
.tr-msg.ai pre{background:var(--bg-input);padding:10px;border-radius:8px;overflow:auto;font-size:12.5px}
.tr-msg.ai code{font-family:var(--font-mono);font-size:.92em}
.tr-tbl{overflow-x:auto}.tr-msg table{border-collapse:collapse;font-size:13px;margin:8px 0}
.tr-msg th,.tr-msg td{border:1px solid var(--border-color);padding:5px 9px;text-align:left}
.tr-msg .who{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--text-dim);margin-bottom:6px}
.tr-wait{color:var(--text-muted);font-size:13.5px}
.tr-note{font-size:12px;color:var(--text-dim);margin-top:14px}
@media (max-width:900px){.tr-wrap{grid-template-columns:1fr}.tr-cats{max-height:40vh}}
`,T={id:"trading",name:"Trading AI",route:"/trading",icon:"\u{1F4C8}",category:"Finance AI",description:"Tr\u1EE3 l\xFD giao d\u1ECBch v\u1EDBi 74 skill c\u1EE7a claude-trading-skills: b\u1ED1i c\u1EA3nh th\u1ECB tr\u01B0\u1EDDng, s\xE0ng l\u1ECDc c\u1ED5 phi\u1EBFu, k\u1EBF ho\u1EA1ch l\u1EC7nh, qu\u1EA3n tr\u1ECB r\u1EE7i ro, nh\u1EADt k\xFD giao d\u1ECBch \u2014 ch\u1EA1y AI local.",status:"active",s:null,unmount(){this.s&&(clearTimeout(this.s.poll),this.s=null)},async render(d){if(this.unmount(),!document.querySelector("style[data-trading-css]")){let t=document.createElement("style");t.dataset.tradingCss="1",t.textContent=w,document.head.appendChild(t)}let i=this.s={el:d,skills:[],cur:null,history:[],busy:!1,status:null};d.innerHTML=`
      ${v(this,{title:'Trading <span class="thin">AI</span>',sub:"Ch\u1ECDn m\u1ED9t skill ph\xE2n t\xEDch (b\u1ED1i c\u1EA3nh th\u1ECB tr\u01B0\u1EDDng, s\xE0ng l\u1ECDc, k\u1EBF ho\u1EA1ch l\u1EC7nh, qu\u1EA3n tr\u1ECB r\u1EE7i ro, nh\u1EADt k\xFD giao d\u1ECBch...), \u0111\u1EB7t c\xE2u h\u1ECFi v\xE0 d\xE1n s\u1ED1 li\u1EC7u c\u1EE7a b\u1EA1n. AI local l\xE0m theo ph\u01B0\u01A1ng ph\xE1p c\u1EE7a b\u1ED9 skill claude-trading-skills.",word:"Trading",meta:["74 skill","AI ch\u1EA1y tr\xEAn m\xE1y ch\u1EE7","Kh\xF4ng g\u1EEDi d\u1EEF li\u1EC7u ra ngo\xE0i"]})}
      <div class="mp-body"><div class="tr-wrap">
        <div class="mp-panel">
          ${f("01","Skill","ph\xE2n t\xEDch")}
          <input class="form-input tr-search" id="tr-q" placeholder="T\xECm skill (vd: vcp, dividend, position)..." />
          <div class="tr-cats" id="tr-cats"><div class="mp-empty">\u0110ang t\u1EA3i...</div></div>
        </div>
        <div class="mp-panel">
          ${f("02","H\u1ECFi","AI",'<button class="btn btn-secondary btn-sm" id="tr-reset">Cu\u1ED9c tr\xF2 chuy\u1EC7n m\u1EDBi</button>')}
          <div id="tr-info" class="tr-info"></div>
          <div class="tr-form">
            <textarea class="form-textarea" id="tr-question" placeholder="V\xED d\u1EE5: \u0110\xE1nh gi\xE1 thi\u1EBFt l\u1EADp VCP c\u1EE7a m\xE3 n\xE0y v\xE0 l\u1EADp k\u1EBF ho\u1EA1ch v\xE0o l\u1EC7nh v\u1EDBi r\u1EE7i ro 1% t\xE0i kho\u1EA3n 500 tri\u1EC7u."></textarea>
            <textarea class="form-textarea data" id="tr-data" placeholder="(Tu\u1EF3 ch\u1ECDn) D\xE1n d\u1EEF li\u1EC7u: b\u1EA3ng gi\xE1 OHLCV, danh m\u1EE5c, nh\u1EADt k\xFD l\u1EC7nh, ch\u1EC9 s\u1ED1... d\u1EA1ng CSV ho\u1EB7c v\u0103n b\u1EA3n"></textarea>
            <div class="tr-row"><button class="btn btn-primary" id="tr-send">Ph\xE2n t\xEDch</button><span class="tr-wait" id="tr-wait"></span></div>
          </div>
          <div class="tr-msgs" id="tr-msgs"></div>
          <div class="tr-note" id="tr-note"></div>
        </div>
      </div></div>`;let r=t=>d.querySelector("#"+t),n=()=>{var o;let t=r("tr-q").value.trim().toLowerCase(),e={};for(let l of i.skills)t&&!`${l.id} ${l.name} ${l.summary}`.toLowerCase().includes(t)||(e[o=l.category_vi]||(e[o]=[])).push(l);r("tr-cats").innerHTML=Object.entries(e).map(([l,h])=>`<div class="tr-cat"><h4>${a(l)}</h4>${h.map(m=>{var p;return`<button class="tr-skill${((p=i.cur)==null?void 0:p.id)===m.id?" on":""}" data-id="${a(m.id)}" title="${a(m.summary)}">${a(m.name)}<small>${a(m.summary)}</small></button>`}).join("")}</div>`).join("")||'<div class="mp-empty">Kh\xF4ng th\u1EA5y skill ph\xF9 h\u1EE3p</div>'},s=t=>{i.cur=t,i.history=[],r("tr-msgs").innerHTML="",r("tr-info").innerHTML=`<b style="color:var(--text-main)">${a(t.name)}</b> \u2014 ${a(t.description||t.summary)}<br>
        ${t.timeframe?`<span class="tr-tag">${a(t.timeframe)}</span>`:""}${t.difficulty?`<span class="tr-tag">${a(t.difficulty)}</span>`:""}
        ${t.needs_data.length?`<span class="tr-tag warn" title="Skill g\u1ED1c l\u1EA5y d\u1EEF li\u1EC7u qua API; \u1EDF \u0111\xE2y h\xE3y d\xE1n s\u1ED1 li\u1EC7u v\xE0o \xF4 d\u1EEF li\u1EC7u">C\u1EA7n b\u1EA1n d\xE1n d\u1EEF li\u1EC7u: ${a(t.needs_data.join(", "))}</span>`:""}`,n()},c=(t,e)=>{var l;let o=document.createElement("div");o.className=`tr-msg ${t==="user"?"user":"ai"}`,o.innerHTML=`<div class="who">${t==="user"?"B\u1EA1n":"Trading AI \xB7 "+a((l=i.cur)==null?void 0:l.name)}</div>`+(t==="user"?a(e):y(e)),r("tr-msgs").appendChild(o),o.scrollIntoView({behavior:"smooth",block:"nearest"})};r("tr-q").oninput=n,r("tr-cats").onclick=t=>{let e=t.target.closest(".tr-skill");e&&s(i.skills.find(o=>o.id===e.dataset.id))},r("tr-reset").onclick=()=>{i.history=[],r("tr-msgs").innerHTML=""},r("tr-send").onclick=async()=>{if(i.busy)return;if(!i.cur)return u("Ch\u1ECDn m\u1ED9t skill \u1EDF b\xEAn tr\xE1i tr\u01B0\u1EDBc","warning");let t=r("tr-question").value.trim(),e=r("tr-data").value;if(t.length<3)return u("Nh\u1EADp c\xE2u h\u1ECFi / y\xEAu c\u1EA7u","warning");i.busy=!0,r("tr-send").disabled=!0,r("tr-wait").textContent="\u0110ang g\u1EEDi...";try{let{job:o}=await g("/ask",{method:"POST",body:JSON.stringify({skill:i.cur.id,question:t,data:e,history:i.history})});c("user",t+(e.trim()?`

[+ ${e.trim().length.toLocaleString("vi-VN")} k\xFD t\u1EF1 d\u1EEF li\u1EC7u]`:""));let l=t+(e.trim()?`

${e.trim().slice(0,4e3)}`:"");r("tr-question").value="";let h=Date.now(),m=async()=>{if(this.s===i){try{let p=await g("/jobs/"+o);if(p.status==="running"){r("tr-wait").textContent=`${p.msg||"\u0110ang x\u1EED l\xFD"} \xB7 ${Math.round((Date.now()-h)/1e3)}s`,i.poll=setTimeout(m,2e3);return}p.status==="done"?(c("ai",p.answer),i.history.push({role:"user",content:l},{role:"assistant",content:p.answer})):u(p.error||"L\u1ED7i","error")}catch(p){u(p.message,"error")}i.busy=!1,r("tr-send").disabled=!1,r("tr-wait").textContent=""}};m()}catch(o){u(o.message,"error"),i.busy=!1,r("tr-send").disabled=!1,r("tr-wait").textContent=""}};try{let[t,e]=await Promise.all([g("/status"),g("/skills")]);if(this.s!==i)return;i.skills=e.skills,i.status=t,r("tr-note").innerHTML=`B\u1ED9 skill: <a href="${a(t.source)}" target="_blank" rel="noopener">tradermonty/claude-trading-skills</a> (MIT, commit ${a(t.commit)}) \xB7 Model: ${a(t.model)}${t.llm?"":` \xB7 <span style="color:var(--rose)">${a(t.error)}</span>`}<br>Ph\xE2n t\xEDch ch\u1EC9 mang t\xEDnh tham kh\u1EA3o, kh\xF4ng ph\u1EA3i khuy\u1EBFn ngh\u1ECB \u0111\u1EA7u t\u01B0.`,n(),s(i.skills.find(o=>o.id==="trading-skills-navigator")||i.skills[0])}catch(t){r("tr-cats").innerHTML=`<div class="mp-error">${a(t.message)}</div>`}}};export{T as tradingModule};
