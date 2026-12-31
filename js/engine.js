/* Case engine. A case gives its story, its exhibit and two puzzle steps;
   the engine supplies the page frame, scoring, hints, the verdict and the case-closed file. */
(function(){
"use strict";
XL.makeCase=function(cfg){
  var p=cfg.key,id=function(s){return p+"-"+s;},$=function(s){return document.getElementById(id(s));};
  var fresh=function(){return {step:1,score:100,tried:[],hints:0,x:cfg.fresh()};};
  var S=fresh();
  var view=document.createElement("div");
  view.className="view";view.id="v-case-"+cfg.n;view.hidden=true;view.style.setProperty("--tag",cfg.color);
  view.innerHTML=
  "<section class='hero'><div class='wrap'><div><p class='caseno'>Case "+cfg.n+"</p><h1>"+cfg.title+"</h1><p class='lede'>"+cfg.lede+"</p></div>"+
  "<aside class='tagcard' aria-label='Evidence tag'><h2>Evidence tag</h2><dl>"+cfg.tag.map(function(t){
    var reveal=t[0]==="Error"?" data-reveal hidden":"";
    return "<dt"+reveal+">"+t[0]+"</dt><dd"+reveal+">"+t[1]+"</dd>";
  }).join("")+"</dl></aside></div></section>"+
  "<main class='lab'><div class='wrap'><section class='exhibit' aria-labelledby='"+id("exh")+"'>"+
    "<div class='exhead'><h2 id='"+id("exh")+"'>"+cfg.exTitle+"</h2><small>"+cfg.exSmall+"</small></div>"+
    "<div class='tools'>"+cfg.tools+"</div>"+
    (cfg.fbar?"<div class='fbar' aria-label='Formula bar'><div class='addr' id='"+id("addr")+"'>&nbsp;</div><div class='fx'>fx</div><div id='"+id("fval")+"'>Select a cell</div></div>":"")+
    "<div class='note' id='"+id("note")+"' role='status' aria-live='polite'><i>Lab</i><span id='"+id("noteText")+"'>"+cfg.opening+"</span></div>"+
    cfg.body+
    "<div class='verdict' id='"+id("verdict")+"' hidden><h3>"+(cfg.verdictTitle||"Your verdict: what happened?")+"</h3><p>"+cfg.verdictLead+"</p><div class='choices' id='"+id("choices")+"'></div></div>"+
    "<p class='recon'>"+cfg.recon+"</p></section>"+
  "<aside class='panel' aria-label='Investigation'><h2>Your investigation</h2><p class='rule'>"+cfg.rule+"</p>"+
    "<ol class='steps' id='"+id("steps")+"'>"+cfg.steps.map(function(s){return "<li data-s='todo'>"+s+"</li>";}).join("")+"</ol>"+
    "<button class='btn' id='"+id("hintBtn")+"' type='button'>Ask the lab for a hint (−15)</button>"+
    "<div class='hintout' id='"+id("hintOut")+"' role='status' aria-live='polite'></div>"+
    "<div class='scorebox'><div><span>Score</span><b id='"+id("score")+"'>100</b></div><div style='text-align:right'><span>Best on this device</span><b id='"+id("best")+"' style='font-size:26px'>–</b></div></div>"+
  "</aside></div></main>"+
  "<section class='closed' id='"+id("closed")+"' hidden aria-labelledby='"+id("cc")+"'><div class='wrap'><div>"+
    "<div class='stamp' id='"+id("cc")+"'>Case closed</div>"+
    "<p class='rank'>Final score <span id='"+id("finalScore")+"'>0</span> of 100<b id='"+id("rankName")+"'>Field analyst</b></p>"+
    "<button class='btn go' id='"+id("copyBtn")+"' type='button'>Copy my result</button><button class='btn' id='"+id("againBtn")+"' type='button'>Play again</button>"+
    (cfg.n==="07"?"<a class='btn' href='#scanner'>Scan your sheet</a>":
      "<a class='btn' href='#case-0"+(Number(cfg.n)+1)+"'>Next case</a>")+
    "<p class='rank' id='"+id("copyMsg")+"' role='status' aria-live='polite' style='margin-top:12px'></p></div>"+
    "<div class='file'>"+cfg.story+"<p class='src'>Sources: "+cfg.sources+"</p></div></div></section>";
  document.getElementById("more-views").appendChild(view);

  var api={
    $:$,view:view,
    get S(){return S;},get x(){return S.x;},
    say:function(kind,text){var n=$("note");n.dataset.k=kind;n.firstElementChild.textContent=kind==="bad"?"No":kind==="good"?"Yes":"Lab";$("noteText").textContent=text;},
    miss:function(text,pts){pts=pts||5;S.score=Math.max(10,S.score-pts);api.say("bad",text+" (−"+pts+")");render();},
    pass:function(text){S.step++;api.say("good",text);render();
      if(S.step===3)$("verdict").scrollIntoView({behavior:XL.reduced()?"auto":"smooth",block:"nearest"});},
    render:function(){render();}
  };
  function render(){
    var li=$("steps").children;
    for(var k=0;k<3;k++)li[k].dataset.s=S.step>k+1?"done":S.step===k+1?"now":"todo";
    $("score").textContent=S.score;
    $("verdict").hidden=S.step!==3;
    $("hintBtn").hidden=S.step>3;
    $("choices").innerHTML=cfg.causes.map(function(c){var no=S.tried.indexOf(c.id)>-1;return "<button class='btn' type='button' data-id='"+c.id+"'"+(no?" data-x='no' disabled":"")+">"+c.t+"</button>";}).join("");
    $("closed").hidden=S.step<4;
    view.querySelectorAll("[data-reveal]").forEach(function(el){el.hidden=S.step<4;});
    if(S.step>=4){$("finalScore").textContent=S.score;$("rankName").textContent=XL.rank(S.score);XL.best("case"+cfg.n,S.score,$("best"));}
    cfg.draw(api);
    XL.save();
  }
  $("hintBtn").addEventListener("click",function(){if(S.step>3)return;S.hints++;S.score=Math.max(10,S.score-15);$("hintOut").textContent=cfg.hints[S.step-1];render();});
  $("choices").addEventListener("click",function(e){
    var b=e.target.closest("button");if(!b||b.disabled||S.step!==3)return;
    var c=cfg.causes.filter(function(x){return x.id===b.dataset.id;})[0];
    if(c.ok){S.step=4;api.say("good",cfg.solved);render();
      setTimeout(function(){$("closed").scrollIntoView({behavior:XL.reduced()?"auto":"smooth",block:"start"});},cfg.revealMs||1200);}
    else{if(S.tried.indexOf(c.id)<0){S.tried.push(c.id);S.score=Math.max(10,S.score-10);}api.say("bad",c.why+" (−10)");render();}
  });
  $("againBtn").addEventListener("click",function(){S=fresh();$("hintOut").textContent="";api.say("lab",cfg.opening);render();view.querySelector(".lab").scrollIntoView({block:"start"});});
  $("copyBtn").addEventListener("click",function(){XL.copy("Excel Crime Lab, Case "+cfg.n+": "+cfg.plain+". Solved with "+S.score+"/100. Rank: "+XL.rank(S.score)+".",$("copyMsg"),"case-"+cfg.n);});
  cfg.init(api);
  XL.reg(p,function(d){
    if(d&&d.step){S.step=d.step;S.score=d.score;S.tried=d.tried||[];S.hints=d.hints||0;if(d.x)for(var k in d.x)S.x[k]=d.x[k];}
    render();XL.best("case"+cfg.n,0,$("best"));
  },function(){return S;});
  return api;
};
})();
