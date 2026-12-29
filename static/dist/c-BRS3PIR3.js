import{a as t}from"./c-UYIBINFJ.js";var p=["whisper","voxcpm","image","genreport","legal","reviewingcv","accounting","video","trading","worldview","webdesigner","photo_studio"];function d(i){let n=p.indexOf(i.id);if(n>=0)return String(n+1).padStart(2,"0");let e=t.getAllModules().filter(a=>!["catalog","chat","projects","files","apps","system"].includes(a.id)&&!a.hidden);return String(Math.max(1,e.findIndex(a=>a.id===i.id)+1)).padStart(2,"0")}function m(i,{title:n,sub:e="",word:a="",meta:s=[]}){return`
    <section class="mp-hero">
      <div class="mp-hero-in">
        <nav class="mp-crumb">
          <a href="/" data-link>Trang ch\u1EE7</a><i>/</i><a href="/#wfl-tools" data-link="/">C\xF4ng c\u1EE5</a><i>/</i><span>${i.name}</span>
        </nav>
        <span class="mp-eyebrow">${i.hidden?"":d(i)+" \xB7 "}${i.category}</span>
        <h1>${n}</h1>
        ${e?`<p>${e}</p>`:""}
        ${s.length?`<div class="mp-meta">${s.map(r=>`<span>${r}</span>`).join("")}</div>`:""}
      </div>
      ${a?`<div class="mp-word" aria-hidden="true">${a}</div>`:""}
    </section>`}function g(i,n,e="",a=""){return`
    <div class="mp-head">
      <span class="mp-num">${i}</span>
      <h3>${n}${e?` <span class="thin">${e}</span>`:""}</h3>
      ${a?`<div class="mp-actions">${a}</div>`:""}
    </div>`}export{m as a,g as b};
