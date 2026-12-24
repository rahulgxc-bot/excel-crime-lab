/* Scanner: reads a workbook inside this browser tab and lists cells worth a second look.
   Nothing is sent anywhere. Reading is done by SheetJS (window.XLSX). */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var MAX_CELLS=400000,MAX_SHOWN=60;
var AGG=/\b(SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|MEDIAN|SUBTOTAL)\s*\(/i;
var AGG_RANGE=/\b(SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|MEDIAN)\(\s*(\$?[A-Z]{1,3}\$?\d+):(\$?[A-Z]{1,3}\$?\d+)\s*\)/gi;
var REF=/(^|[^A-Za-z0-9_.$'])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![A-Za-z0-9_(!])/g;
var NUMTEXT=/^\s*[-+]?(\d{1,3}(,\d{2,3})+|\d+)(\.\d+)?\s*%?\s*$/;

function colNum(s){var n=0;for(var i=0;i<s.length;i++)n=n*26+s.charCodeAt(i)-64;return n-1;}
/* A formula rewritten as offsets from its own cell, so =B2*C2 in row 2 and =B3*C3 in row 3 read the same. */
function pattern(f,r,c){
  return String(f).replace(/"[^"]*"/g,'""').replace(REF,function(m,pre,ca,col,ra,row){
    var cc=colNum(col),rr=+row-1;
    return pre+(ca?"C"+cc:"C["+(cc-c)+"]")+(ra?"R"+rr:"R["+(rr-r)+"]");
  });
}
function isNum(cell){return !!cell&&cell.t==="n";}
function hasF(cell){return !!cell&&typeof cell.f==="string"&&cell.f.length>0;}

function scanSheet(X,ws,name){
  var out={name:name,findings:[],cells:0,rows:0,cols:0,cut:false};
  if(!ws||!ws["!ref"])return out;
  var R=X.utils.decode_range(ws["!ref"]);
  out.rows=R.e.r+1;out.cols=R.e.c-R.s.c+1;
  var lastR=R.e.r;
  if((lastR-R.s.r+1)*out.cols>MAX_CELLS){lastR=R.s.r+Math.floor(MAX_CELLS/out.cols)-1;out.cut=true;}
  var A=function(r,c){return X.utils.encode_cell({r:r,c:c});};
  var get=function(r,c){return ws[A(r,c)];};
  var add=function(sev,kind,r,c,text,formula){out.findings.push({sev:sev,kind:kind,addr:A(r,c),text:text,formula:formula||""});};
  var r,c,cell;

  if(out.rows===65536||out.rows===1048576)
    out.findings.push({sev:"fix",kind:"Sheet is full",addr:"Row "+XL.fmt(out.rows),formula:"",
      text:"The data runs to the very last row this file format can hold. Rows after it may have been cut off when the file was made. Compare the row count with the source."});

  for(c=R.s.c;c<=R.e.c;c++){
    var nNum=0,vals=[],seg=[];
    var flush=function(){
      if(seg.length>=4){
        var counts={},nF=0,top=null,k;
        seg.forEach(function(s){if(s.p){nF++;counts[s.p]=(counts[s.p]||0)+1;}});
        for(k in counts)if(top===null||counts[k]>counts[top])top=k;
        if(top!==null&&nF/seg.length>=0.6&&counts[top]>=3){
          var ex=seg.filter(function(s){return s.p===top;})[0];
          seg.forEach(function(s,i){
            if(!s.p){add("fix","Typed number among formulas",s.r,c,"Every neighbour in this column is calculated, but this cell holds a typed number ("+s.v+"). It will not update when its inputs change.");}
            else if(s.p!==top&&counts[top]/nF>=0.7){
              var edge=(i===0||i===seg.length-1)&&AGG.test(s.f);
              if(!edge)add("check","Formula differs from its neighbours",s.r,c,"Neighbours follow the pattern of "+A(ex.r,c)+" (="+ex.f+"). This one points somewhere else.","="+s.f);
            }
          });
        }
      }
      seg=[];
    };
    for(r=R.s.r;r<=lastR;r++){
      cell=get(r,c);
      if(cell)out.cells++;
      if(cell&&cell.t==="e")add("fix","Error value",r,c,"This cell shows "+(cell.w||"an error")+". Any total that includes it is wrong or broken too.",hasF(cell)?"="+cell.f:"");
      if(isNum(cell)){nNum++;if(!hasF(cell))vals.push({r:r,v:cell.v});}
      if(cell&&(hasF(cell)||isNum(cell)))seg.push({r:r,f:cell.f,v:cell.v,p:hasF(cell)?pattern(cell.f,r,c):""});
      else flush();
    }
    flush();
    if(nNum>=3)for(r=R.s.r;r<=lastR;r++){
      cell=get(r,c);
      if(cell&&cell.t==="s"&&NUMTEXT.test(cell.v))add("check","Number stored as text",r,c,"\""+String(cell.v).trim()+"\" looks like a number but is stored as text. SUM and AVERAGE skip it without any warning.");
    }
    if(vals.length>=8){
      var uniq={},shown=0;vals.forEach(function(v){uniq[v.v]=1;});
      if(Object.keys(uniq).length/vals.length>=0.8)for(var i=1;i<vals.length&&shown<3;i++){
        if(vals[i].r===vals[i-1].r+1&&vals[i].v===vals[i-1].v&&Math.abs(vals[i].v)>=100){shown++;
          add("note","Same number twice in a row",vals[i].r,c,"This cell repeats the number directly above it ("+vals[i].v+") in a column where almost every value is different. A paste that landed one row off looks like this.");}
      }
    }
  }

  for(r=R.s.r;r<=lastR;r++)for(c=R.s.c;c<=R.e.c;c++){
    cell=get(r,c);
    if(!hasF(cell))continue;
    var m;AGG_RANGE.lastIndex=0;
    while((m=AGG_RANGE.exec(cell.f))){
      var a=X.utils.decode_cell(m[2].replace(/\$/g,"")),b=X.utils.decode_cell(m[3].replace(/\$/g,""));
      var data=function(rr,cc){var x=get(rr,cc);return isNum(x)&&!(rr===r&&cc===c)&&!(hasF(x)&&AGG.test(x.f));};
      var n=0;
      if(a.c===b.c&&b.r-a.r>=2){
        while(data(b.r+1+n,a.c))n++;
        if(n)add("fix","Range stops early",r,c,"The range ends at "+A(b.r,a.c)+", but "+(n===1?"the next row holds":"the next "+n+" rows hold")+" numbers too. They are left out of this "+m[1].toUpperCase()+".","="+cell.f);
        else if(a.r-1>R.s.r&&data(a.r-1,a.c))add("check","Range starts late",r,c,"The range starts at "+A(a.r,a.c)+", but the cell above it also holds a number.","="+cell.f);
      }else if(a.r===b.r&&b.c-a.c>=2){
        while(data(a.r,b.c+1+n))n++;
        if(n)add("fix","Range stops early",r,c,"The range ends at "+A(a.r,b.c)+", but "+(n===1?"the next column holds a number":"the next "+n+" columns hold numbers")+" too.","="+cell.f);
      }
    }
  }

  var hr=0,hc=0;
  (ws["!rows"]||[]).forEach(function(x,i){if(x&&x.hidden&&i<=R.e.r)hr++;});
  (ws["!cols"]||[]).forEach(function(x,i){if(x&&x.hidden&&i<=R.e.c)hc++;});
  if(hr||hc)out.findings.push({sev:"note",kind:"Hidden rows or columns",addr:name,formula:"",
    text:(hr?hr+" hidden row"+(hr>1?"s":""):"")+(hr&&hc?" and ":"")+(hc?hc+" hidden column"+(hc>1?"s":""):"")+" inside the data. Hidden cells are still counted by formulas and still travel with the file."});
  return out;
}
function scanWorkbook(X,wb){
  var meta=(wb.Workbook&&wb.Workbook.Sheets)||[];
  return wb.SheetNames.map(function(n,i){
    var s=scanSheet(X,wb.Sheets[n],n);
    if(meta[i]&&meta[i].Hidden)s.findings.push({sev:"note",kind:"Hidden sheet",addr:n,formula:"",text:"This whole sheet is hidden. Check what it holds before you send the file to anyone."});
    return s;
  });
}

/* A small workbook with planted mistakes, so the scanner can be tried without a file. */
function sample(X){
  var regions=["North","South","East","West","Central","Coastal","Highlands","Metro","Border","Islands"];
  var units=[1320,980,1510,760,1105,1240,645,2210,530,415],price=[42,42,45,40,42,44,39,48,38,36],lastq=[51200,39800,66100,0,45900,52300,24100,99800,19600,14100];
  var rows=[[{t:"s",v:"Region"},{t:"s",v:"Units"},{t:"s",v:"Price"},{t:"s",v:"Revenue"},{t:"s",v:"Share"},{t:"s",v:"Growth"},{t:"s",v:"Last quarter"}]];
  var rev=units.map(function(u,i){return u*price[i];}),tot=rev.reduce(function(a,b){return a+b;},0);
  regions.forEach(function(name,i){
    var n=i+2,D={t:"n",v:rev[i],f:"B"+n+"*C"+n};
    if(n===6)D={t:"n",v:47000};                               // typed over a formula
    if(n===9)D={t:"n",v:units[i]*price[i-1],f:"B9*C8"};      // points at the wrong row
    var B=n===7?{t:"s",v:"1,240"}:{t:"n",v:units[i]};         // number stored as text
    var F=lastq[i]?{t:"n",v:(rev[i]-lastq[i])/lastq[i],f:"(D"+n+"-G"+n+")/G"+n,z:"0.0%"}:{t:"e",v:7,w:"#DIV/0!",f:"(D"+n+"-G"+n+")/G"+n};
    rows.push([{t:"s",v:name},B,{t:"n",v:price[i]},D,{t:"n",v:rev[i]/tot,f:"D"+n+"/$D$12",z:"0.0%"},F,{t:"n",v:lastq[i]}]);
  });
  rows.push([{t:"s",v:"Total"},{t:"n",v:units.slice(0,9).reduce(function(a,b){return a+b;},0),f:"SUM(B2:B10)"},null,{t:"n",v:tot,f:"SUM(D2:D11)"}]);
  var ws=X.utils.aoa_to_sheet(rows);
  ws["!rows"]=[];ws["!rows"][3]={hidden:true};
  var wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,"Sales Q3");
  return wb;
}

var LABEL={fix:"Fix",check:"Check",note:"Note"};
function esc(s){return String(s).replace(/[&<>"']/g,function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];});}
function show(title,sheets){
  var all=[],cells=0;
  sheets.forEach(function(s){cells+=s.cells;s.findings.forEach(function(f){all.push(f);});});
  var n={fix:0,check:0,note:0};all.forEach(function(f){n[f.sev]++;});
  var h="<div class='sum'><h2>"+esc(title)+"</h2><p>"+sheets.length+" sheet"+(sheets.length>1?"s":"")+" · "+XL.fmt(cells)+" cells read</p>"+
    "<ul class='chips'><li class='fix'><b>"+n.fix+"</b> to fix</li><li class='check'><b>"+n.check+"</b> to check</li><li class='note'><b>"+n.note+"</b> "+(n.note===1?"note":"notes")+"</li></ul></div>";
  if(!all.length)h+="<p class='clean'>These checks found nothing. That is a good sign, but it does not prove the sheet is right. A wrong number typed into the right cell looks fine to any scanner.</p>";
  var order={fix:0,check:1,note:2};
  sheets.forEach(function(s){
    if(!s.findings.length&&!s.cut)return;
    var list=s.findings.slice().sort(function(a,b){return order[a.sev]-order[b.sev];});
    h+="<section class='sheetres'><h3>"+esc(s.name)+"</h3>";
    if(s.cut)h+="<p class='cut'>This sheet is very large. Only the first "+XL.fmt(MAX_CELLS)+" cells were checked.</p>";
    h+="<ol>"+list.slice(0,MAX_SHOWN).map(function(f){
      return "<li class='"+f.sev+"'><span class='sev'>"+LABEL[f.sev]+"</span><span class='addr'>"+esc(f.addr)+"</span><div><strong>"+esc(f.kind)+"</strong><p>"+esc(f.text)+"</p>"+(f.formula?"<code>"+esc(f.formula)+"</code>":"")+"</div></li>";
    }).join("")+"</ol>";
    if(list.length>MAX_SHOWN)h+="<p class='cut'>"+(list.length-MAX_SHOWN)+" more findings in this sheet are not shown.</p>";
    h+="</section>";
  });
  $("s-results").innerHTML=h;$("s-results").hidden=false;
  status("Done. "+all.length+" finding"+(all.length===1?"":"s")+".");
}
function status(t,bad){var e=$("s-status");e.textContent=t;e.dataset.k=bad?"bad":"";}
function lib(){ if(window.XLSX)return window.XLSX; status("The spreadsheet reader did not load. Check your connection and reload the page.",true);return null; }
function readFile(file){
  var X=lib();if(!X||!file)return;
  if(file.size>40*1024*1024){status("This file is larger than 40 MB. Save a smaller copy and try again.",true);return;}
  status("Reading "+file.name+" …");
  var fr=new FileReader();
  fr.onerror=function(){status("The browser could not read this file.",true);};
  fr.onload=function(){
    try{
      var bytes=new Uint8Array(fr.result),ext=(file.name.split(".").pop()||"").toLowerCase();
      var zip=bytes[0]===0x50&&bytes[1]===0x4B,ole=bytes[0]===0xD0&&bytes[1]===0xCF;
      if((/^(xlsx|xlsm|ods)$/.test(ext)&&!zip)||(ext==="xls"&&!zip&&!ole))throw new Error("not a workbook");
      var wb=X.read(bytes,{type:"array",cellFormula:true,cellStyles:true});show(file.name,scanWorkbook(X,wb));}
    catch(e){$("s-results").hidden=true;status("Could not open this file as a spreadsheet. Use .xlsx, .xls, .ods or .csv. A password-protected file must be unlocked first.",true);}
  };
  fr.readAsArrayBuffer(file);
}
$("s-file").addEventListener("change",function(e){readFile(e.target.files[0]);e.target.value="";});
var dz=$("s-drop");
["dragenter","dragover"].forEach(function(t){dz.addEventListener(t,function(e){e.preventDefault();dz.classList.add("over");});});
["dragleave","drop"].forEach(function(t){dz.addEventListener(t,function(e){e.preventDefault();dz.classList.remove("over");});});
dz.addEventListener("drop",function(e){if(e.dataTransfer&&e.dataTransfer.files[0])readFile(e.dataTransfer.files[0]);});
$("s-sampleBtn").addEventListener("click",function(){var X=lib();if(X)show("Sample: Sales Q3 (invented, with planted mistakes)",scanWorkbook(X,sample(X)));});

XL.reg("scan",function(){},function(){return null;});
XL.scan={pattern:pattern,scanWorkbook:scanWorkbook,sample:sample};
})();
