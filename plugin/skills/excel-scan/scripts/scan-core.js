/* The checks behind the scanner. No page code and no Node code in here, so the web page and the Claude skill
   run the same file. X is SheetJS. Nothing is sent anywhere. */
(function(root){
"use strict";
var MAX_CELLS=400000,GAP=3;
var AGG=/\b(SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|MEDIAN|SUBTOTAL)\s*\(/i;
var AGG_RANGE=/\b(SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|MEDIAN)\(\s*(\$?[A-Z]{1,3}\$?\d+):(\$?[A-Z]{1,3}\$?\d+)\s*\)/gi;
var AGG_ROW=/\b(?:SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|MEDIAN)\([A-Z]{1,3}(\d+):[A-Z]{1,3}(\d+)\)/i;
var REF=/(^|[^A-Za-z0-9_.$'])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![A-Za-z0-9_(!])/g;
var NUMTEXT=/^\s*[-+]?(\d{1,3}(,\d{2,3})+|\d+)(\.\d+)?\s*%?\s*$/;

function fmt(n){return Number(n).toLocaleString("en-US");}
function plain(n){return Number(n).toLocaleString("en-US",{maximumSignificantDigits:12,maximumFractionDigits:20});}
function colNum(s){var n=0;for(var i=0;i<s.length;i++)n=n*26+s.charCodeAt(i)-64;return n-1;}
/* A formula rewritten as offsets from its own cell, so =B2*C2 in row 2 and =B3*C3 in row 3 read the same. */
function pattern(f,r,c){
  return String(f).replace(/^\s*\+/,"").replace(/"[^"]*"/g,'""').replace(REF,function(m,pre,ca,col,ra,row){
    var cc=colNum(col),rr=+row-1;
    return pre+(ca?"C"+cc:"C["+(cc-c)+"]")+(ra?"R"+rr:"R["+(rr-r)+"]");
  });
}
function isNum(cell){return !!cell&&cell.t==="n";}
function hasF(cell){return !!cell&&typeof cell.f==="string"&&cell.f.length>0;}
function isYear(v){return v>=1900&&v<=2100&&v===Math.floor(v);}
/* =(E2-F2)*C2 and =C2*(E2-F2) are the same sum, so factors are put in one order before comparing. */
function same(p){
  var out=[],d=0,cur="",i,ch;
  for(i=0;i<p.length;i++){ch=p[i];
    if(ch==="("||ch==="[")d++;else if(ch===")"||ch==="]")d--;
    if(d===0&&(ch==="+"||ch==="-"||ch==="/"||ch==="&"||ch==="<"||ch===">"||ch==="="||ch==="^"||ch===","))return p;
    if(d===0&&ch==="*"){out.push(cur);cur="";}else cur+=ch;}
  out.push(cur);
  return out.sort().join("*");
}
/* Neighbouring cells with the same formula pattern repeat one mistake, so they are listed once. */
function fold(X,list){
  var out=[],open={};
  list.forEach(function(f){
    if(f.r===undefined){out.push(f);return;}
    var k=f.kind+"|"+f.key,g=open[k];
    if(g&&Math.abs(f.r-g.r2)<=1&&Math.abs(f.c-g.c2)<=1){g.more++;g.r2=f.r;g.c2=f.c;return;}
    f.more=0;f.r2=f.r;f.c2=f.c;open[k]=f;out.push(f);
  });
  out.forEach(function(f){if(f.more)f.text+=" The same thing repeats in "+f.more+" more cell"+(f.more>1?"s":"")+", up to "+X.utils.encode_cell({r:f.r2,c:f.c2})+".";});
  return out;
}

/* Works out a plain formula (SUM, + - * / and brackets, cells of the same sheet) from the values saved in the file.
   Returns null for anything else: a wrong guess would be worse than no answer. `size` is the largest number that
   took part, so that rounding noise can be told from a real difference. */
function recalc(f,cellAt,budget,last,own){
  var T=String(f).replace(/[\s$]/g,"").toUpperCase(),i=0,size=0;
  if(T.length>400||/[^A-Z0-9().,:+\-*\/]/.test(T))return null;
  var bad=function(){throw null;};
  var see=function(v){if(!isFinite(v))bad();size=Math.max(size,Math.abs(v));return v;};
  var take=function(re){re.lastIndex=i;var m=re.exec(T);if(m)i+=m[0].length;return m;};
  var REFS=/([A-Z]{1,3})(\d{1,7})(?::([A-Z]{1,3})(\d{1,7}))?(?![A-Z0-9(])/y,NUM=/\d+(?:\.\d+)?|\.\d+/y;
  /* In a range SUM skips text. Outside one, text would be an error or a conversion, so give up. */
  var value=function(r,c,inRange){
    if(budget.left--<0||(r===own.r&&c===own.c))bad();   // a formula that reads itself has no fixed answer
    var x=cellAt(r,c);
    if(!x||(x.v===undefined&&!x.f&&x.t!=="e"))return 0;
    if(x.t==="n"&&x.v!==undefined)return see(x.v);
    if(inRange&&x.t==="s")return 0;
    return bad();
  };
  var ref=function(m,inSum){
    /* Old .xls files stop at column IV, so a name such as SCH812 there is a label, not a cell. */
    if([m[1],m[3]].some(function(k){return k&&colNum(k)>255&&colNum(k)>last.c;}))bad();
    if(+m[2]-1>last.r)bad();   // starts below the data: very old files read back with shifted rows look like this
    if(!m[3])return value(+m[2]-1,colNum(m[1]),inSum);
    if(!inSum)bad();
    var t=0;for(var r=+m[2]-1;r<=+m[4]-1;r++)for(var c=colNum(m[1]);c<=colNum(m[3]);c++)t+=value(r,c,true);
    return see(t);
  };
  var atom=function(){
    if(take(/-/y))return -atom();
    if(take(/\+/y))return atom();
    if(take(/SUM\(/y)){
      var t=0;
      do{var m=take(REFS);
        if(m&&/[,)]/.test(T[i]))t+=ref(m,true);
        else{if(m)i-=m[0].length;t+=sum();}
      }while(take(/,/y));
      if(!take(/\)/y))bad();
      return see(t);
    }
    if(take(/\(/y)){var v=sum();if(!take(/\)/y))bad();return v;}
    var q=take(REFS);if(q)return ref(q,false);
    q=take(NUM);return q?see(+q[0]):bad();
  };
  var product=function(){var v=atom(),o;while((o=take(/[*\/]/y)))v=see(o[0]==="*"?v*atom():v/atom());return v;};
  var sum=function(){var v=product(),o;while((o=take(/[+\-]/y)))v=see(o[0]==="+"?v+product():v-product());return v;};
  try{var v=sum();return i===T.length?{v:v,size:size}:null;}catch(e){if(e!==null)throw e;return null;}
}

function scanSheet(X,ws,name){
  var out={name:name,findings:[],cells:0,rows:0,cols:0,cut:false};
  if(!ws||!ws["!ref"])return out;
  var R=X.utils.decode_range(ws["!ref"]);
  out.rows=R.e.r+1;out.cols=R.e.c-R.s.c+1;
  var lastR=R.e.r;
  if((lastR-R.s.r+1)*out.cols>MAX_CELLS){lastR=R.s.r+Math.floor(MAX_CELLS/out.cols)-1;out.cut=true;}
  var A=function(r,c){return X.utils.encode_cell({r:r,c:c});};
  var get=function(r,c){return ws[A(r,c)];};
  var add=function(sev,kind,r,c,text,formula,key){out.findings.push({sev:sev,kind:kind,addr:A(r,c),text:text,formula:formula||"",r:r,c:c,key:key===undefined?A(r,c):key});};
  var pat=function(rr,cc){var x=rr<0||cc<0?null:get(rr,cc);return hasF(x)?same(pattern(x.f,rr,cc)):"";};
  /* True when the cell to the left or right is built the same way: the row is one line of the model, not a slip. */
  var rowAgrees=function(rr,cc,p){return pat(rr,cc-1)===p||pat(rr,cc+1)===p;};
  /* A typed number in a neighbouring column that is otherwise calculated: the whole row was filled in by hand. */
  var typedRow=function(rr,cc){var x=cc<0?null:get(rr,cc);return isNum(x)&&!hasF(x)&&(hasF(get(rr-1,cc))||hasF(get(rr+1,cc)));};
  var r,c,cell,passed=0,passedAt="";

  if(out.rows===65536||out.rows===1048576)
    out.findings.push({sev:"fix",kind:"Sheet is full",addr:"Row "+fmt(out.rows),formula:"",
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
            if(!s.p){
              /* Only a lone typed cell with the usual formula on both sides counts. Two or more in a row are a block of
                 inputs, a first or last one is an opening figure, and a row typed by hand right across is meant that way. */
              if(i===0||i===seg.length-1||typedRow(s.r,c-1)||typedRow(s.r,c+1))return;
              if(seg[i-1].p!==top||seg[i+1].p!==top)return;
              add(s.v===0?"check":"fix","Typed number among formulas",s.r,c,"Every neighbour in this column is calculated, but this cell holds a typed number ("+s.v+"). It will not update when its inputs change.");}
            else if(s.p!==top&&counts[top]/nF>=0.8){
              var edge=i===0||(i===seg.length-1&&AGG.test(s.f));   // the opening row and the total row differ on purpose
              if(!edge&&!rowAgrees(s.r,c,s.p))add("check","Formula differs from its neighbours",s.r,c,"Neighbours follow the pattern of "+A(ex.r,c)+" (="+ex.f+"). This one is built differently.","="+s.f);
            }
          });
        }
      }
      seg=[];
    };
    for(r=R.s.r;r<=lastR;r++){
      cell=get(r,c);
      if(cell)out.cells++;
      if(cell&&cell.t==="e"){
        /* An error copied from another cell is a symptom. Only the cell where it starts is listed. */
        var from=false;
        if(hasF(cell)&&cell.f.indexOf("#REF!")<0)cell.f.replace(REF,function(m,pre,ca,col,ra,row){var x=get(+row-1,colNum(col));if(x&&x!==cell&&x.t==="e")from=true;return m;});
        if(from){passed++;if(!passedAt)passedAt=A(r,c);}
        else add("fix","Error value",r,c,"This cell shows "+(cell.w||"an error")+". Any total that includes it is broken too.",hasF(cell)?"="+cell.f:"",(cell.w||"")+(hasF(cell)?pattern(cell.f,r,c):""));
      }
      if(isNum(cell)){nNum++;if(!hasF(cell))vals.push({r:r,v:cell.v});}
      if(cell&&(hasF(cell)||isNum(cell)))seg.push({r:r,f:cell.f,v:cell.v,p:hasF(cell)?same(pattern(cell.f,r,c)):""});
      else flush();
    }
    flush();
    if(nNum>=3){
      var texts=[];   // years are headings and 0042 is a code, so neither counts
      for(r=R.s.r;r<=lastR;r++){
        cell=get(r,c);
        if(cell&&cell.t==="s"&&NUMTEXT.test(cell.v)&&!isYear(+cell.v)&&!/^\s*0\d/.test(cell.v))texts.push({r:r,v:String(cell.v).trim()});
      }
      if(texts.length&&texts.length<=Math.max(3,nNum*0.2))texts.forEach(function(t){
        add("check","Number stored as text",t.r,c,"\""+t.v+"\" looks like a number but is stored as text. SUM and AVERAGE skip it without any warning.","","text");});
      else if(texts.length)add("note","Column mixes text and numbers",texts[0].r,c,texts.length+" cells in this column hold numbers stored as text, next to "+nNum+" real numbers. That is fine for codes. If the column is ever added up, the text ones are skipped.");
    }
    if(vals.length>=8){
      var uniq={},shown=0;vals.forEach(function(v){uniq[v.v]=1;});
      if(Object.keys(uniq).length/vals.length>=0.8)for(var i=1;i<vals.length&&shown<3;i++){
        if(vals[i].r===vals[i-1].r+1&&vals[i].v===vals[i-1].v&&Math.abs(vals[i].v)>=100){shown++;
          add("note","Same number twice in a row",vals[i].r,c,"This cell repeats the number directly above it ("+vals[i].v+") in a column where almost every value is different. A paste that landed one row off looks like this.");}
      }
    }
  }

  /* Where every range starts and ends. If another range picks up the next cell, nothing was forgotten. */
  var starts={},m,sumOf={};
  for(r=R.s.r;r<=lastR;r++)for(c=R.s.c;c<=R.e.c;c++){
    cell=get(r,c);
    if(!hasF(cell)||cell.f.indexOf(":")<0)continue;
    AGG_RANGE.lastIndex=0;
    while((m=AGG_RANGE.exec(cell.f))){starts[m[2].replace(/\$/g,"")]=1;}
    /* Single cells named next to a range, as in SUM(B2:B9)-B10 or AVERAGE(B2:B7,B24). */
    if(AGG.test(cell.f))cell.f.replace(/\$/g,"").replace(/[A-Z]{1,3}\d+:[A-Z]{1,3}\d+/g,"").replace(REF,function(x,pre,ca,col,ra,row){sumOf[col+row]=1;return x;});
  }
  /* The left-out cell is no slip if another total names it, or if it is itself the total of the range. */
  var explained=function(a,b,rr,cc){
    if(starts[A(rr,cc)]||sumOf[A(rr,cc)])return true;
    var t=0,i,j,x;for(i=a.r;i<=b.r;i++)for(j=a.c;j<=b.c;j++){x=get(i,j);if(isNum(x))t+=x.v;}
    return t!==0&&Math.abs(t-get(rr,cc).v)<=Math.abs(t)*1e-6;
  };
  for(r=R.s.r;r<=lastR;r++)for(c=R.s.c;c<=R.e.c;c++){
    cell=get(r,c);
    if(!hasF(cell)||cell.f.indexOf(":")<0)continue;
    AGG_RANGE.lastIndex=0;
    while((m=AGG_RANGE.exec(cell.f))){
      var a=X.utils.decode_cell(m[2].replace(/\$/g,"")),b=X.utils.decode_cell(m[3].replace(/\$/g,""));
      /* Same kind means typed next to typed, or the same formula carried on. A subtotal under a block is neither. */
      var data=function(rr,cc,er,ec){
        var x=rr<0||cc<0?null:get(rr,cc),e=get(er,ec);
        if(!isNum(x)||(rr===r&&cc===c)||isYear(x.v)||hasF(x)!==hasF(e))return false;
        return !hasF(x)||pattern(x.f,rr,cc)===pattern(e.f,er,ec);
      };
      var n=0,p=same(pattern(cell.f,r,c)),K=m[1].toUpperCase();
      if(a.c===b.c&&b.r-a.r>=2){
        if(c!==a.c||r<=b.r||r>b.r+GAP+3)continue;                           // only a total written under its own column
        if(!isNum(get(b.r,b.c))||pat(r-1,c)===p||pat(r+1,c)===p)continue;   // a moving window is meant to leave rows out
        while(n<=GAP&&data(b.r+1+n,a.c,b.r,b.c))n++;
        if(n>GAP)continue;                                                  // a long run after the range is another block
        if(n&&explained(a,b,b.r+1,b.c))continue;
        if(n)add(K==="SUM"?"fix":"check","Range stops early",r,c,"The range ends at "+A(b.r,a.c)+", but "+(n===1?"the next row holds a number":"the next "+n+" rows hold numbers")+" of the same kind. "+(n===1?"It is":"They are")+" left out of this "+K+".","="+cell.f,p);
        else if(a.r>0&&[c-1,c+1].some(function(k){var q=k<0?null:get(r,k),z;AGG_ROW.lastIndex=0;z=hasF(q)&&AGG_ROW.exec(q.f.replace(/\$/g,""));return z&&+z[1]===a.r&&+z[2]===b.r+1;})&&data(a.r-1,a.c,a.r,a.c))
          add("check","Range starts late",r,c,"The range starts at "+A(a.r,a.c)+", but the total next to it starts one row higher.","="+cell.f,p);
      }else if(a.r===b.r&&b.c-a.c>=2){
        if(r!==a.r||c<=b.c||c>b.c+GAP+3)continue;
        if(!isNum(get(b.r,b.c))||pat(r,c-1)===p||pat(r,c+1)===p)continue;
        if([-2,-1,1,2].some(function(d){return pat(r+d,c)===p;}))continue;  // every row stops at the same column: that is the design
        while(n<=GAP&&data(a.r,b.c+1+n,b.r,b.c))n++;
        if(n&&n<=GAP&&!explained(a,b,b.r,b.c+1))add(K==="SUM"?"fix":"check","Range stops early",r,c,"The range ends at "+A(a.r,b.c)+", but "+(n===1?"the next column holds a number":"the next "+n+" columns hold numbers")+" of the same kind. "+(n===1?"It is":"They are")+" left out of this "+K+".","="+cell.f,p);
      }
    }
  }

  /* Two totals in one row usually add the same rows. If one of them skips a part that the other includes, say so. */
  var partRows=function(rr,cc){
    var f=get(rr,cc).f.replace(/[$\s]/g,"").replace(/^\+/,"").toUpperCase(),set={},n=0,ok=true;
    if(f.length>400||!/^[A-Z]{1,3}\d+(\+[A-Z]{1,3}\d+)+$/.test(f))return null;   // only totals written as A+B+C
    f.split("+").forEach(function(t){
      var q=/^([A-Z]+)(\d+)$/.exec(t),x=+q[2]-1;
      if(colNum(q[1])!==cc)ok=false;else if(!set[x]){set[x]=1;n++;}
    });
    return ok&&n>1?{set:set,n:n}:null;
  };
  /* True when cell a already feeds cell b, directly or through other cells of the sheet. */
  var feeds=function(a,b){
    var seen={},q=[b],steps=0;
    while(q.length&&steps++<400){
      var k=q.pop(),x=ws[k];if(!hasF(x))continue;
      var f=x.f.replace(/\$/g,"").replace(/([A-Z]{1,3}\d+):([A-Z]{1,3}\d+)/g,function(m,u,v){
        var g=X.utils.decode_range(m),e=X.utils.decode_cell(a);
        if(e.r>=g.s.r&&e.r<=g.e.r&&e.c>=g.s.c&&e.c<=g.e.c)seen[a]=1;
        for(var i=g.s.r;i<=Math.min(g.e.r,g.s.r+80);i++)if(g.s.c===g.e.c&&hasF(get(i,g.s.c)))q.push(A(i,g.s.c));
        return "";});
      f.replace(REF,function(m,pre,ca,col,ra,row){var z=col+row;if(!seen[z]){seen[z]=1;q.push(z);}return m;});
      if(seen[a])return true;
    }
    return false;
  };
  for(r=R.s.r;r<=lastR;r++){
    var tot=[];
    for(c=R.s.c;c<=R.e.c;c++){cell=get(r,c);if(hasF(cell)&&isNum(cell)){var pr=partRows(r,c);if(pr)tot.push({c:c,set:pr.set,n:pr.n});}}
    if(tot.length<2)continue;
    tot.forEach(function(t){
      if(out.findings.some(function(f){return f.r===r&&f.c===t.c;}))return;
      var near=null;
      tot.forEach(function(u){
        if(u===t||u.n<=t.n)return;
        for(var k in t.set)if(!u.set[k])return;
        var miss=Object.keys(u.set).filter(function(k){var x=get(+k,t.c),y=get(+k,u.c);return !t.set[k]&&isNum(x)&&x.v!==0&&!isYear(x.v)&&!/[-\/][A-Z\d]/i.test(x.w||"")&&isNum(y);});
        if(miss.length&&miss.length<=GAP&&(!near||Math.abs(u.c-t.c)<Math.abs(near.c-t.c)))near={c:u.c,miss:miss};
      });
      if(!near)return;
      var known=Object.keys(t.set).map(function(k){return A(+k,t.c);});
      if(near.miss.some(function(k){var a=A(+k,t.c);return +k>=r||known.some(function(b){return feeds(a,b)||feeds(b,a);});}))return;
      var list=near.miss.map(function(k){return A(+k,t.c)+" ("+String(get(+k,t.c).w||get(+k,t.c).v).trim()+")";}).join(", ");
      add("check","Total skips a part",r,t.c,"The total beside it, "+A(r,near.c)+", includes row"+(near.miss.length>1?"s":"")+" "+near.miss.map(function(k){return +k+1;}).join(", ")+". This one leaves out "+list+".","="+get(r,t.c).f,near.miss.join()+"|"+t.n);
    });
  }

  /* A saved result that its own cells no longer give: the file was changed without being recalculated. */
  var budget={left:3e6};
  for(r=R.s.r;r<=lastR;r++)for(c=R.s.c;c<=R.e.c;c++){
    cell=get(r,c);
    if(!hasF(cell)||!isNum(cell)||cell.v===undefined||cell.F)continue;
    var now=recalc(cell.f,get,budget,R.e,{r:r,c:c});
    if(now&&Math.abs(now.v-cell.v)>Math.max(now.size,Math.abs(cell.v),1)*1e-9)
      add("fix","Saved result is out of date",r,c,"The file shows "+plain(cell.v)+", but the cells in the formula give "+plain(now.v)+". It looks like the file was saved without being recalculated. Recalculate everything (Ctrl+Alt+F9 in Excel on Windows) and see which numbers move.","="+cell.f,pattern(cell.f,r,c));
  }
  out.findings=fold(X,out.findings);
  if(passed)out.findings.push({sev:"note",kind:"Error passed on",addr:passedAt,formula:"",text:passed+" more cell"+(passed>1?"s show":" shows")+" an error only because "+(passed>1?"they read":"it reads")+" a broken cell. Fix the cells where the error starts and these clear up."});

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
  /* Revenue as the sheet shows it, planted mistakes included, so every saved result agrees with its cells. */
  var rev=units.map(function(u,i){return i===4?47000:u*price[i===7?i-1:i];}),tot=rev.reduce(function(a,b){return a+b;},0);
  regions.forEach(function(name,i){
    var n=i+2,D={t:"n",v:rev[i],f:"B"+n+"*C"+n};
    if(n===6)D={t:"n",v:rev[i]};                              // typed over a formula
    if(n===9)D={t:"n",v:rev[i],f:"B9*C8"};                   // points at the wrong row
    var B=n===7?{t:"s",v:"1,240"}:{t:"n",v:units[i]};         // number stored as text
    var F=lastq[i]?{t:"n",v:(rev[i]-lastq[i])/lastq[i],f:"(D"+n+"-G"+n+")/G"+n,z:"0.0%"}:{t:"e",v:7,w:"#DIV/0!",f:"(D"+n+"-G"+n+")/G"+n};
    rows.push([{t:"s",v:name},B,{t:"n",v:price[i]},D,{t:"n",v:rev[i]/tot,f:"D"+n+"/$D$12",z:"0.0%"},F,{t:"n",v:lastq[i]}]);
  });
  rows.push([{t:"s",v:"Total"},{t:"n",v:units.slice(0,9).reduce(function(a,b){return a+b;},0)-units[5],f:"SUM(B2:B10)"},null,{t:"n",v:tot,f:"SUM(D2:D11)"}]);
  var ws=X.utils.aoa_to_sheet(rows);
  ws["!rows"]=[];ws["!rows"][3]={hidden:true};
  var wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,"Sales Q3");
  return wb;
}

/* A file must really be the kind of workbook its name says, or SheetJS reads it as text and finds one odd cell. */
function looksRight(bytes,ext){
  var zip=bytes[0]===0x50&&bytes[1]===0x4B,ole=bytes[0]===0xD0&&bytes[1]===0xCF;
  return !((/^(xlsx|xlsm|ods)$/.test(ext)&&!zip)||(ext==="xls"&&!zip&&!ole));
}

var api={pattern:pattern,scanWorkbook:scanWorkbook,sample:sample,looksRight:looksRight,MAX_CELLS:MAX_CELLS};
if(typeof module==="object"&&module.exports)module.exports=api;else root.ScanCore=api;
})(typeof window==="object"?window:this);
