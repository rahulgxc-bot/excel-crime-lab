/* Shared helpers, saved state and the three-view router. */
(function(){
"use strict";
/* The spreadsheet reader loads after this file. If it fails before the scanner is listening, remember that.
   Load errors do not bubble, so this listens in the capture phase. */
addEventListener("error",function(e){var t=e.target;if(t&&t.id==="xlsxLib")t.dataset.failed="1";},true);
var CASES=[
 {n:"01",c:"#f2c230",t:"The $24 million paste",b:"TransAlta, 2003. A bid column lands one row out of place."},
 {n:"02",c:"#ff9a4a",t:"The 65,536th row",b:"Public Health England, 2020. The sheet was full and nobody was told."},
 {n:"03",c:"#46d39a",t:"Rows nobody could see",b:"Barclays and Lehman, 2008. Hidden is not the same as deleted."},
 {n:"04",c:"#5cc8ff",t:"Five countries missing",b:"Reinhart and Rogoff, 2010. An average that stopped five rows early."},
 {n:"05",c:"#ff7eb6",t:"Divide by the sum",b:"JPMorgan, 2012. A risk model that divided by the wrong thing."},
 {n:"06",c:"#b9a2ff",t:"One minus sign",b:"Fidelity Magellan, 1994. A loss that was entered as a gain."},
 {n:"07",c:"#c6e24d",t:"The $60 million gap",b:"Enron, 2002. Not a reconstruction. This is the real sheet, and this lab's own scanner found the first mistake in it."}
];
var views=function(){return [].map.call(document.querySelectorAll(".view"),function(v){return v.id.slice(2);});};
var XL=window.XL={
  mods:{},
  reg:function(key,start,get){this.mods[key]={start:start,get:get};},
  fmt:function(n){return Number(n).toLocaleString("en-US");},
  rank:function(s){return s>=90?"Chief examiner":s>=70?"Forensic auditor":s>=50?"Field analyst":"Trainee";},
  save:function(){
    var hot=window.claude&&window.claude.hot;
    if(!hot||!hot.snapshot)return;
    hot.snapshot(function(){var o={};for(var k in XL.mods)o[k]=XL.mods[k].get();return o;});
  },
  best:function(key,score,el){
    try{var k="xlcl."+key+".best",o=+localStorage.getItem(k)||0;if(score&&score>o){localStorage.setItem(k,score);o=score;}el.textContent=o||"–";}catch(e){}
  },
  copy:function(text,msgEl,view){
    text+=" https://rahulgxc-bot.github.io/excel-crime-lab/#"+view;
    var done=function(ok){msgEl.textContent=ok?"Copied. Paste it anywhere.":text;};
    try{navigator.clipboard.writeText(text).then(function(){done(true);},function(){done(false);});}catch(e){done(false);}
  },
  reduced:function(){return matchMedia("(prefers-reduced-motion:reduce)").matches;},
  route:function(){
    var h=location.hash.replace("#","");
    var V=views();
    if(V.indexOf(h)<0)h="case-01";
    V.forEach(function(v){document.getElementById("v-"+v).hidden=v!==h;});
    XL.cards();
    [].forEach.call(document.querySelectorAll(".nav a"),function(a){
      if(a.dataset.v===h)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
    });
    return h;
  },
  cards:function(){
    document.getElementById("cards").innerHTML=CASES.map(function(k){
      var best=0;try{best=+localStorage.getItem("xlcl.case"+k.n+".best")||0;}catch(e){}
      return "<li class='open' style='--tag:"+k.c+"'><div class='n'>Case "+k.n+" <em>"+(best?"Solved · "+best:"Open")+"</em></div><h3><a href='#case-"+k.n+"'>"+k.t+"</a></h3><p>"+k.b+"</p></li>";
    }).join("");
  },
  /* Keeps the note, and the buttons directly above it, together in one bar that can stay in sight. */
  dock:function(){
    [].forEach.call(document.querySelectorAll(".exhibit>.note"),function(note){
      var bar=document.createElement("div"),many=note.parentNode.querySelector(".filelist"),up;
      bar.className="dock";note.parentNode.insertBefore(bar,note);
      while(!many&&(up=bar.previousElementSibling)&&/^(tools|fbar)$/.test(up.className))bar.insertBefore(up,bar.firstChild);
      bar.appendChild(note);
    });
  },
  boot:function(){
    XL.dock();
    document.getElementById("nav").innerHTML="<span>Case</span>"+CASES.map(function(k){
      return "<a href='#case-"+k.n+"' data-v='case-"+k.n+"' style='--c:"+k.c+"' aria-label='Case "+k.n+": "+k.t+"'>"+k.n+"</a>";}).join("")+"<a href='#scanner' data-v='scanner'>Scan your sheet</a>";
    CASES.forEach(function(k){var v=document.getElementById("v-case-"+k.n);if(v)v.style.setProperty("--tag",k.c);});
    var go=function(d){
      d=d||{};
      for(var k in XL.mods)XL.mods[k].start(d[k]);
      XL.route();
      addEventListener("hashchange",function(){XL.route();scrollTo(0,0);});
    };
    var hot=window.claude&&window.claude.hot;
    if(hot&&hot.ready)hot.ready(go);else go(hot&&hot.data);
  }
};
})();
