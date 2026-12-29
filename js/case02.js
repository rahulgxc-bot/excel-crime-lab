/* Case 02: the 65,536th row. A reconstruction: file names, labs and rows are invented. */
(function(){
"use strict";
var LIMIT=65536,WIN=9,BAD=3;
var FILES=[
 {n:"lab1_results.csv",lab:"Lab 1",sent:41208},
 {n:"lab2_results.csv",lab:"Lab 2",sent:58930},
 {n:"lab3_results.csv",lab:"Lab 3",sent:12774},
 {n:"lab4_results.csv",lab:"Lab 4",sent:91204},
 {n:"lab5_results.csv",lab:"Lab 5",sent:63112}
];
var CAUSES=[
 {id:"dup",t:"The lab sent the same results twice",why:"Duplicates would make the sheet longer than the lab's count. This sheet is shorter."},
 {id:"filter",t:"A filter is hiding the other rows",why:"Hidden rows still exist and you can go to them. Here nothing exists past row 65,536."},
 {id:"limit",t:"The old .xls sheet ends at row 65,536 and the rest was cut off",ok:true},
 {id:"empty",t:"The lab's file was empty after that point",why:"The lab's own count says it sent 91,204 results."}
];
var HINTS=[
 "Open each file and press Jump to last row. Compare that row number with the rows the lab sent. The header uses one row, so a healthy sheet ends one row after the lab's count.",
 "In the Lab 4 sheet, press Jump to last row. Then type 70000 in Go to row and see what happens.",
 "Five files, five different lengths. Only one of them ends on the very last row an old Excel sheet can have."
];
var fresh=function(){return {step:1,score:100,file:0,top:1,row:null,flagged:false,tried:[],hints:0};};
var S=fresh();
var $=function(id){return document.getElementById(id);};
var fmt=XL.fmt;
var dataRows=function(i){return Math.min(FILES[i].sent,LIMIT-1);};
var lastRow=function(i){return dataRows(i)+1;};
var pad=function(n){return ("00000"+n).slice(-6);};
function result(fi,r){return (((r*2654435761)+(fi*97))>>>0)%100<7?"Positive":"Negative";}
function say(kind,text){var n=$("b-note");n.dataset.k=kind;n.firstElementChild.textContent=kind==="bad"?"No":kind==="good"?"Yes":"Lab";$("b-noteText").textContent=text;}
function penalty(n){S.score=Math.max(10,S.score-n);}

function files(){
  $("b-files").innerHTML=FILES.map(function(f,i){
    var miss=S.flagged&&i===BAD;
    return "<button type='button' class='filebtn"+(miss?" miss":"")+"' data-i='"+i+"' aria-pressed='"+(S.file===i)+"'>"+
      "<b>"+f.n+"</b><span>"+f.lab+" sent <strong>"+fmt(f.sent)+"</strong> results"+(miss?" · rows missing":"")+"</span></button>";
  }).join("");
}
function grid(){
  var fi=S.file,last=lastRow(fi),h="";
  var top=Math.max(1,Math.min(S.top,LIMIT-WIN+1));S.top=top;
  for(var r=top;r<top+WIN&&r<=LIMIT;r++){
    var cls=(S.row===r?"sel ":"")+(S.step>2&&fi===BAD&&r===LIMIT?"origin ":"");
    var cells;
    if(r===1)cells="<td class='hd'>Specimen ID</td><td class='hd labc'>Lab</td><td class='hd'>Date</td><td class='hd'>Result</td>";
    else if(r<=last){var res=result(fi,r);cells="<td>SP"+(fi+1)+"-"+pad(r-1)+"</td><td class='labc'>"+FILES[fi].lab+"</td><td>30 Sep 2020</td><td class='"+(res==="Positive"?"pos":"")+"'>"+res+"</td>";}
    else cells="<td class='mt' colspan='4'>empty</td>";
    h+="<tr class='"+cls+"' data-r='"+r+"'><th class='rn' scope='row'><button type='button' data-r='"+r+"' aria-label='Row "+fmt(r)+"'>"+fmt(r)+"</button></th>"+cells+"</tr>";
  }
  if(top+WIN-1>=LIMIT)h+="<tr class='endrow'><td colspan='5'>End of the sheet. An .xls file has no row "+fmt(LIMIT+1)+".</td></tr>";
  $("b-tbody").innerHTML=h;
  $("b-status").textContent=FILES[fi].n+" opened in the .xls template · "+(S.row?"row "+fmt(S.row)+" selected":"no row selected");
}
function render(){
  files();grid();
  var li=$("b-steps").children;
  for(var k=0;k<3;k++)li[k].dataset.s=S.step>k+1?"done":S.step===k+1?"now":"todo";
  $("b-score").textContent=S.score;
  var fb=$("b-flagBtn");
  fb.hidden=S.step>2;fb.textContent=S.step===1?"Flag this file":"Flag selected row";
  fb.disabled=S.step===2&&!S.row;
  $("b-verdict").hidden=S.step!==3;
  $("b-hintBtn").hidden=S.step>3;
  $("b-choices").innerHTML=CAUSES.map(function(c){var no=S.tried.indexOf(c.id)>-1;return "<button class='btn' type='button' data-id='"+c.id+"'"+(no?" data-x='no' disabled":"")+">"+c.t+"</button>";}).join("");
  $("b-closed").hidden=S.step<4;
  if(S.step>=4){$("b-finalScore").textContent=S.score;$("b-rankName").textContent=XL.rank(S.score);XL.best("case02",S.score,$("b-best"));}
  XL.save();
}
function openFile(i){S.file=i;S.top=1;S.row=null;render();
  say("lab",FILES[i].n+" is open. The lab says it sent "+fmt(FILES[i].sent)+" results. Check that the sheet agrees.");}
function goTo(n){
  if(!(n>=1)){say("lab","Type a row number first, for example 70000.");return;}
  n=Math.floor(n);
  if(n>LIMIT){S.top=LIMIT-WIN+1;S.row=null;render();
    say("bad","Row "+fmt(n)+" does not exist. This file format ends at row "+fmt(LIMIT)+". Anything after that had nowhere to go.");return;}
  S.row=n;S.top=n-Math.floor(WIN/2);render();
  say("lab","Row "+fmt(n)+(n>lastRow(S.file)?" is empty. The data in this sheet ended at row "+fmt(lastRow(S.file))+".":n===1?" is the header.":" holds one test result."));
}
function jumpLast(){
  var l=lastRow(S.file);S.row=l;S.top=l-WIN+1;render();
  say("lab","Last row with data: "+fmt(l)+". That is the header plus "+fmt(l-1)+" results. The lab sent "+fmt(FILES[S.file].sent)+".");
}
function flag(){
  if(S.step===1){
    var f=FILES[S.file];
    if(S.file===BAD){S.flagged=true;S.step=2;
      say("good","Lab 4 sent "+fmt(f.sent)+" results and this sheet holds "+fmt(dataRows(BAD))+". "+fmt(f.sent-dataRows(BAD))+" results are missing. Now find the exact row where the sheet stops.");
    }else{penalty(5);say("bad",f.n+" is complete: "+fmt(f.sent)+" results plus the header ends at row "+fmt(lastRow(S.file))+", and that is where this sheet ends. (−5)");}
  }else if(S.step===2){
    if(S.file!==BAD){say("lab","The missing rows are in lab4_results.csv. Open that file again.");return;}
    if(!S.row)return;
    if(S.row===LIMIT){S.step=3;
      say("good","Row 65,536 is the last row this sheet can have. 65,536 is 2 to the power 16, the hard limit of the old .xls format. Now name the cause.");
    }else{penalty(5);say("bad","Row "+fmt(S.row)+" is not the last one. There are more rows below it. (−5)");}
  }
  render();
  if(S.step===3)$("b-verdict").scrollIntoView({behavior:XL.reduced()?"auto":"smooth",block:"nearest"});
}
function choose(id){
  if(S.step!==3)return;
  var c=CAUSES.filter(function(x){return x.id===id;})[0];
  if(c.ok){S.step=4;render();
    say("good","Correct. The sheet was full, so Excel kept the first 65,536 rows and dropped the rest without a warning.");
    $("b-closed").scrollIntoView({behavior:XL.reduced()?"auto":"smooth",block:"start"});
  }else{ if(S.tried.indexOf(id)<0){S.tried.push(id);penalty(10);} say("bad",c.why+" (−10)");render(); }
}

$("b-files").addEventListener("click",function(e){var b=e.target.closest("button");if(b)openFile(+b.dataset.i);});
$("b-tbody").addEventListener("click",function(e){var tr=e.target.closest("tr[data-r]");if(!tr)return;S.row=+tr.dataset.r;render();
  var b=$("b-tbody").querySelector("button[data-r='"+S.row+"']");if(b&&e.target.closest("button"))b.focus();});
$("b-topBtn").addEventListener("click",function(){S.top=1;S.row=null;render();});
$("b-upBtn").addEventListener("click",function(){S.top-=WIN;render();});
$("b-downBtn").addEventListener("click",function(){S.top+=WIN;render();});
$("b-lastBtn").addEventListener("click",jumpLast);
$("b-goForm").addEventListener("submit",function(e){e.preventDefault();goTo(+$("b-goRow").value);});
$("b-flagBtn").addEventListener("click",flag);
$("b-hintBtn").addEventListener("click",function(){if(S.step>3)return;S.hints++;penalty(15);$("b-hintOut").textContent=HINTS[S.step-1];render();});
$("b-choices").addEventListener("click",function(e){var b=e.target.closest("button");if(b&&!b.disabled)choose(b.dataset.id);});
$("b-againBtn").addEventListener("click",function(){S=fresh();$("b-hintOut").textContent="";$("b-goRow").value="";render();
  say("lab","New run. Five labs sent their results today. Open each file and check that nothing is missing.");
  document.querySelector("#v-case-02 .lab").scrollIntoView({block:"start"});});
$("b-copyBtn").addEventListener("click",function(){
  XL.copy("Excel Crime Lab, Case 02: The 65,536th row. Solved with "+S.score+"/100. Rank: "+XL.rank(S.score)+".",$("b-copyMsg"),"case-02");});

XL.reg("c2",function(d){
  if(d&&d.step){for(var k in S)if(k in d)S[k]=d[k];}
  render();XL.best("case02",0,$("b-best"));
},function(){return S;});
})();
