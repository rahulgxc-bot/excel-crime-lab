/* Scanner: reads a workbook inside this browser tab and lists cells worth a second look.
   Nothing is sent anywhere. Reading is done by SheetJS (window.XLSX), the checks are in scan-core.js. */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var core=window.ScanCore,scanWorkbook=core.scanWorkbook,sample=core.sample,MAX_SHOWN=60;
var LABEL={fix:"Fix",check:"Check",note:"Note"};
function esc(s){return String(s).replace(/[&<>"']/g,function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];});}
function show(title,sheets,wb){
  var own=window.OwnCase,all=[],cells=0;
  own.start(window.XLSX,title,wb,function(){show(title,sheets,wb);});
  sheets.forEach(function(s){cells+=s.cells;s.findings.forEach(function(f){if(!own.isFine(s,f))all.push(f);});});
  var n={fix:0,check:0,note:0};all.forEach(function(f){n[f.sev]++;});
  var h="<div class='sum'><h2>"+esc(title)+"</h2><p>"+sheets.length+" sheet"+(sheets.length>1?"s":"")+" · "+XL.fmt(cells)+" cells read</p>"+
    "<ul class='chips'><li class='fix'><b>"+n.fix+"</b> to fix</li><li class='check'><b>"+n.check+"</b> to check</li><li class='note'><b>"+n.note+"</b> "+(n.note===1?"note":"notes")+"</li></ul></div>";
  if(!sheets.some(function(s){return s.findings.length;}))h+="<p class='clean'>These checks found nothing. That is a good sign, but it does not prove the sheet is right. A wrong number typed into the right cell looks fine to any scanner.</p>";
  var order={fix:0,check:1,note:2};
  sheets.forEach(function(s){
    if(!s.findings.length&&!s.cut)return;
    var list=s.findings.slice().sort(function(a,b){return order[a.sev]-order[b.sev];});
    h+="<section class='sheetres'><h3>"+esc(s.name)+"</h3>";
    if(s.cut)h+="<p class='cut'>This sheet is very large. Only the first "+XL.fmt(core.MAX_CELLS)+" cells were checked.</p>";
    h+="<ol>"+list.slice(0,MAX_SHOWN).map(function(f){
      return "<li class='"+f.sev+(own.isFine(s,f)?" isfine":"")+"'><span class='sev'>"+LABEL[f.sev]+"</span><span class='addr'>"+esc(f.addr)+"</span><div><strong>"+esc(f.kind)+"</strong><p>"+esc(f.text)+"</p>"+(f.formula?"<code>"+esc(f.formula)+"</code>":"")+own.line(s,f)+"</div></li>";
    }).join("")+"</ol>";
    if(list.length>MAX_SHOWN)h+="<p class='cut'>"+(list.length-MAX_SHOWN)+" more findings in this sheet are not shown.</p>";
    h+="</section>";
  });
  $("s-results").innerHTML=h;$("s-results").hidden=false;
  status("Done. "+all.length+" finding"+(all.length===1?"":"s")+".");
}
function status(t,bad){var e=$("s-status");e.textContent=t;e.dataset.k=bad?"bad":"";}
/* The reader is a large file that loads after the game, so a quick click may have to wait for it. */
function lib(then){
  if(window.XLSX){then(window.XLSX);return;}
  var tag=document.getElementById("xlsxLib"),gone=function(){status("The spreadsheet reader did not load. Check your connection and reload the page.",true);};
  if(!tag||tag.dataset.failed){gone();return;}
  status("Loading the spreadsheet reader …");
  waiting=then;
  if(!lib.wired){lib.wired=true;
    tag.addEventListener("load",function(){var f=waiting;waiting=null;if(f)lib(f);});
    tag.addEventListener("error",function(){tag.dataset.failed="1";gone();});}
}
var waiting=null;
function readFile(file){
  if(!file)return;
  if(file.size>40*1024*1024){status("This file is larger than 40 MB. Save a smaller copy and try again.",true);return;}
  lib(function(X){
  status("Reading "+file.name+" …");
  var fr=new FileReader();
  fr.onerror=function(){status("The browser could not read this file.",true);};
  fr.onload=function(){
    try{
      var bytes=new Uint8Array(fr.result),ext=(file.name.split(".").pop()||"").toLowerCase();
      if(!core.looksRight(bytes,ext))throw new Error("not a workbook");
      var wb=X.read(bytes,{type:"array",cellFormula:true,cellStyles:true});show(file.name,scanWorkbook(X,wb),wb);}
    catch(e){$("s-results").hidden=true;status("Could not open this file as a spreadsheet. Use .xlsx, .xls, .ods or .csv. A password-protected file must be unlocked first.",true);}
  };
  fr.readAsArrayBuffer(file);
  });
}
$("s-file").addEventListener("change",function(e){readFile(e.target.files[0]);e.target.value="";});
var dz=$("s-drop");
["dragenter","dragover"].forEach(function(t){dz.addEventListener(t,function(e){e.preventDefault();dz.classList.add("over");});});
["dragleave","drop"].forEach(function(t){dz.addEventListener(t,function(e){e.preventDefault();dz.classList.remove("over");});});
dz.addEventListener("drop",function(e){if(e.dataTransfer&&e.dataTransfer.files[0])readFile(e.dataTransfer.files[0]);});
window.OwnCase.wire($("s-results"));
$("s-sampleBtn").addEventListener("click",function(){lib(function(X){var wb=sample(X);show("Sample: Sales Q3 (invented, with planted mistakes)",scanWorkbook(X,wb),wb);});});

XL.reg("scan",function(){},function(){return null;});
XL.scan=core;
})();
