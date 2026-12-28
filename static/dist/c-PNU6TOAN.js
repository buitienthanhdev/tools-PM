import{a as t}from"./c-UYIBINFJ.js";var p=["whisper","voxcpm","image","genreport","legal","spacet","reviewingcv","accounting","video","trading","worldview","webdesigner","photo_studio"];function d(e){let n=p.indexOf(e.id);if(n>=0)return String(n+1).padStart(2,"0");let i=t.getAllModules().filter(a=>!["catalog","chat","projects","files","apps","system"].includes(a.id)&&!a.hidden);return String(Math.max(1,i.findIndex(a=>a.id===e.id)+1)).padStart(2,"0")}function m(e,{title:n,sub:i="",word:a="",meta:s=[]}){return`
    <section class="mp-hero">
      <div class="mp-hero-in">
        <nav class="mp-crumb">
          <a href="/" data-link>Trang ch\u1EE7</a><i>/</i><a href="/#wfl-tools" data-link="/">C\xF4ng c\u1EE5</a><i>/</i><span>${e.name}</span>
        </nav>
        <span class="mp-eyebrow">${e.hidden?"":d(e)+" \xB7 "}${e.category}</span>
        <h1>${n}</h1>
        ${i?`<p>${i}</p>`:""}
        ${s.length?`<div class="mp-meta">${s.map(r=>`<span>${r}</span>`).join("")}</div>`:""}
      </div>
      ${a?`<div class="mp-word" aria-hidden="true">${a}</div>`:""}
    </section>`}function g(e,n,i="",a=""){return`
    <div class="mp-head">
      <span class="mp-num">${e}</span>
      <h3>${n}${i?` <span class="thin">${i}</span>`:""}</h3>
      ${a?`<div class="mp-actions">${a}</div>`:""}
    </div>`}export{m as a,g as b};
