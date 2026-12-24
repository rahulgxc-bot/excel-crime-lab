(function(){
"use strict";
var WORTH=[9400,8150,7700,6900,6250,5800,4100,3900,3300,2450,2300,1750,1200,980,640,410];
var MW=[40,25,60,30,45,20,35,50,15,40,25,30,20,45,10,35];
var PATH=["Capital → NYC","Hudson Valley → Long Island","Millwood → NYC","Dunwoodie → Long Island","Central → NYC","Capital → Hudson Valley","Mohawk Valley → Capital","West → Central","Genesee → Central","North → Capital","Central → Mohawk Valley","West → Genesee","North → Mohawk Valley","Genesee → Mohawk Valley","Central → Capital","West → North"];
var FIRST_BAD=6;                       // index of the first shifted row (sheet row 8)
var GOOD=WORTH.map(function(w){return Math.round(w*0.8);});
var BROKEN=GOOD.map(function(g,i){return i>=FIRST_BAD?GOOD[i-1]:g;});
var CAUSES=[
 {id:"pct",t:"A formula used the wrong percentage",why:"A wrong percentage would give the same wrong ratio in every row. Here every bad ratio is different."},
 {id:"shift",t:"The bid column was pasted one row too low",ok:true},
 {id:"typo",t:"Someone typed the bids by hand and made typos",why:"Typos are random. Every bad bid here is exactly 80% of the Worth one row above it."},
 {id:"sort",t:"The Worth column was sorted the wrong way",why:"Worth runs cleanly from high to low. The Worth column is fine."}
];
var HINTS=[
 "Desk rule: a bid is 80% of Worth. Look for a bid that is higher than the Worth in its own row. The Ratio lens does the division for you.",
 "Two bids, one above the other, are exactly the same number. The lower one is where the damage starts.",
 "Turn on the Fingerprint tool and tap a bad bid. Its number belongs to a different row. Which one, every time?"
];
var S={step:1,score:100,lens:false,print:false,flags:[],origin:false,tried:[],hints:0,view:"broken"};
var sel=null;
var $=function(id){return document.getElementById(id);};
var fmt=XL.fmt;
var pct=function(x){return (Math.round(x*1000)/10).toFixed(1).replace(".0","")+"%";};
var bids=function(){return S.view==="fixed"?GOOD:BROKEN;};
var isBad=function(i){return i>=FIRST_BAD;};

function head(){
  var cols=["A","B","C","D"].concat(S.lens?["E"]:[]);
  var names=["Path","MW","Worth $/MW","Bid $/MW"].concat(S.lens?["Bid ÷ Worth"]:[]);
  $("thead").innerHTML="<tr><th class='rn'></th>"+cols.map(function(c){return "<th scope='col'>"+c+"</th>";}).join("")+"</tr>"+
   "<tr class='names'><th class='rn' style='background:var(--grid-soft);color:var(--grid)'>1</th>"+names.map(function(n){return "<th scope='col'>"+n+"</th>";}).join("")+"</tr>";
}
function body(){
  var b=bids(),h="";
  for(var i=0;i<WORTH.length;i++){
    var r=i+2,ratio=b[i]/WORTH[i],off=Math.abs(ratio-0.8)>0.0005;
    var dcl=[];
    if(S.view==="fixed"&&isBad(i))dcl.push("fixed");
    else{ if(S.flags.indexOf(i)>-1)dcl.push("flag"); if(S.origin&&i===FIRST_BAD)dcl.push("flag","origin"); }
    h+="<tr><th class='rn' scope='row'>"+r+"</th>"+
      cell("A",i,PATH[i],"txt")+cell("B",i,fmt(MW[i]),"")+cell("C",i,fmt(WORTH[i]),"")+
      cell("D",i,fmt(b[i]),dcl.join(" "),"--i:"+(i-FIRST_BAD))+
      (S.lens?cell("E",i,pct(ratio)+(off?" !":" ✓"),"lens "+(off?"off":"on")):"")+"</tr>";
  }
  $("tbody").innerHTML=h;
  if(sel)mark();
}
function cell(c,i,txt,cls,style){
  var a=c+(i+2);
  return "<td class='"+cls+"' data-a='"+a+"'"+(style?" style='"+style+"'":"")+"><button type='button' data-c='"+c+"' data-i='"+i+"' aria-label='"+a+", "+txt.replace(/'/g,"")+"'>"+txt+"</button></td>";
}
function td(c,i){return $("tbody").querySelector("td[data-a='"+c+(i+2)+"']");}
function mark(){
  [].forEach.call($("tbody").querySelectorAll("td.sel,td.match"),function(e){e.classList.remove("sel","match");});
  if(!sel)return;
  var t=td(sel.c,sel.i); if(t)t.classList.add("sel");
}
function say(kind,text){$("note").dataset.k=kind;$("note").firstElementChild.textContent=kind==="bad"?"No":kind==="good"?"Yes":"Lab";$("noteText").textContent=text;}
function penalty(n){S.score=Math.max(10,S.score-n);}

function select(c,i,focus){
  sel={c:c,i:i};mark();
  var r=i+2,b=bids();
  $("addr").textContent=c+r;
  $("fval").textContent=c==="A"?PATH[i]:c==="B"?MW[i]:c==="C"?WORTH[i]:c==="D"?b[i]:"=D"+r+"/C"+r;
  $("flagBtn").disabled=S.step>2;
  if(S.print&&c==="D"&&S.step>=3)fingerprint(i);
  if(focus){var t=td(c,i);if(t)t.firstChild.focus();}
  save();
}
function fingerprint(i){
  var b=bids()[i],j=(GOOD[i]===b)?i:GOOD.indexOf(b);
  var t=td("C",j);if(t)t.classList.add("match");
  if(j===i)say("lab","Fingerprint: "+fmt(b)+" is 80% of "+fmt(WORTH[j])+", the Worth in its own row. This bid is where it belongs.");
  else say("lab","Fingerprint: "+fmt(b)+" is 80% of "+fmt(WORTH[j])+". That Worth is in row "+(j+2)+", one row above this bid.");
}
function flag(){
  if(!sel||S.step>2)return;
  var i=sel.i,r=i+2,b=BROKEN[i];
  if(sel.c!=="D"){say("lab","Flag a cell in the Bid column (D). That is the column that went to the auction.");return;}
  if(S.step===1){
    if(isBad(i)){S.flags.push(i);S.step=2;
      say("good","Row "+r+" breaks the rule. The bid is "+pct(b/WORTH[i])+" of Worth and the rule says 80%. One bad cell is rarely alone. Now find where the damage starts.");
    }else{penalty(5);say("bad","D"+r+" follows the rule: "+fmt(b)+" is exactly 80% of "+fmt(WORTH[i])+". Keep looking. (−5)");}
  }else{
    if(i===FIRST_BAD){S.origin=true;S.step=3;S.print=true;
      say("good","Row 8 is where it starts. Its bid is the same number as the bid in row 7. New tool unlocked: Fingerprint. Tap a bad bid to see where its number came from.");
      $("verdict").hidden=false;
    }else if(isBad(i)){penalty(5);if(S.flags.indexOf(i)<0)S.flags.push(i);say("bad","Row "+r+" is wrong too, but the damage starts higher up. (−5)");}
    else if(i===FIRST_BAD-1){penalty(5);say("bad","D7 is correct: "+fmt(b)+" is 80% of "+fmt(WORTH[i])+". But look closely at the bid right below it. (−5)");}
    else{penalty(5);say("bad","Row "+r+" follows the rule. The damage starts lower down. (−5)");}
  }
  render();
}
function choose(id){
  if(S.step!==3)return;
  var c=CAUSES.filter(function(x){return x.id===id;})[0];
  if(c.ok){S.step=4;S.view="fixed";sel=null;render();
    say("good","Correct. From row 8 down, every bid is the right number for the row above it. Watch the column slide back into place.");
    var el=$("closed");el.hidden=false;
    setTimeout(function(){el.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth",block:"start"});},1700);
  }else{ if(S.tried.indexOf(id)<0){S.tried.push(id);penalty(10);} say("bad",c.why+" (−10)");render(); }
}
var rank=XL.rank;

function render(){
  head();body();
  var li=$("steps").children;
  for(var k=0;k<3;k++)li[k].dataset.s=S.step>k+1?"done":S.step===k+1?"now":"todo";
  $("score").textContent=S.score;
  $("lensBtn").setAttribute("aria-pressed",S.lens);
  $("printBtn").hidden=S.step<3;$("printBtn").setAttribute("aria-pressed",S.print);
  $("flagBtn").hidden=S.step>2;$("flagBtn").disabled=!sel||S.step>2;
  $("viewBtn").hidden=S.step<4;$("viewBtn").textContent=S.view==="fixed"?"Show the broken sheet":"Show the fixed sheet";
  $("verdict").hidden=S.step!==3;
  $("hintBtn").hidden=S.step>3;
  $("choices").innerHTML=CAUSES.map(function(c){var no=S.tried.indexOf(c.id)>-1;return "<button class='btn' type='button' data-id='"+c.id+"'"+(no?" data-x='no' disabled":"")+">"+c.t+"</button>";}).join("");
  $("closed").hidden=S.step<4;
  if(S.step>=4){$("finalScore").textContent=S.score;$("rankName").textContent=rank(S.score);best(S.score);}
  save();
}
function best(s){
  try{var k="xlcl.case01.best",o=+localStorage.getItem(k)||0;if(s&&s>o){localStorage.setItem(k,s);o=s;}$("best").textContent=o||"–";}catch(e){}
}
function save(){XL.save();}

$("tbody").addEventListener("click",function(e){var b=e.target.closest("button");if(b)select(b.dataset.c,+b.dataset.i);});
$("tbody").addEventListener("keydown",function(e){
  var b=e.target.closest("button");if(!b)return;
  var cols=["A","B","C","D"].concat(S.lens?["E"]:[]),ci=cols.indexOf(b.dataset.c),i=+b.dataset.i;
  if(e.key==="ArrowDown")i=Math.min(WORTH.length-1,i+1);else if(e.key==="ArrowUp")i=Math.max(0,i-1);
  else if(e.key==="ArrowRight")ci=Math.min(cols.length-1,ci+1);else if(e.key==="ArrowLeft")ci=Math.max(0,ci-1);else return;
  e.preventDefault();select(cols[ci],i,true);
});
$("flagBtn").addEventListener("click",flag);
$("lensBtn").addEventListener("click",function(){S.lens=!S.lens;if(sel&&sel.c==="E"&&!S.lens)sel=null;render();
  say("lab",S.lens?"Ratio lens on. Column E divides each bid by its Worth. The desk rule says every row should read 80%.":"Ratio lens off.");});
$("printBtn").addEventListener("click",function(){S.print=!S.print;render();say("lab",S.print?"Fingerprint tool on. Tap any bid to see which Worth it was made from.":"Fingerprint tool off.");});
$("viewBtn").addEventListener("click",function(){S.view=S.view==="fixed"?"broken":"fixed";sel=null;render();});
$("hintBtn").addEventListener("click",function(){
  if(S.step>3)return;S.hints++;penalty(15);$("hintOut").textContent=HINTS[S.step-1];render();});
$("choices").addEventListener("click",function(e){var b=e.target.closest("button");if(b&&!b.disabled)choose(b.dataset.id);});
$("againBtn").addEventListener("click",function(){S={step:1,score:100,lens:false,print:false,flags:[],origin:false,tried:[],hints:0,view:"broken"};sel=null;$("hintOut").textContent="";
  $("addr").innerHTML="&nbsp;";$("fval").textContent="Select a cell";say("lab","New run. Tap any cell to inspect it. Looking is free. Flagging the wrong cell costs points.");render();
  document.querySelector("#v-case-01 .lab").scrollIntoView({block:"start"});});
$("copyBtn").addEventListener("click",function(){
  var t="Excel Crime Lab, Case 01: The $24 million paste. Solved with "+S.score+"/100. Rank: "+rank(S.score)+".";
  var done=function(ok){$("copyMsg").textContent=ok?"Copied. Paste it anywhere.":t;};
  try{navigator.clipboard.writeText(t).then(function(){done(true);},function(){done(false);});}catch(e){done(false);}
});

function start(d){
  if(d&&d.step){for(var k in S)if(k in d)S[k]=d[k];}
  render();best(0);
}
XL.reg("c1",start,function(){return S;});
})();
