/* Your own case: turns one scanner finding into a playable case about the user's own sheet.
   build() is plain logic and also runs in Node, for the tests. The page part is below it.
   Nothing from the file is saved, sent, or put in the address bar. This case is not registered with XL.reg and never
   calls XL.save or XL.best, because both would store what they are given. */
(function(root){
"use strict";
var inNode=typeof module==="object"&&!!module.exports;
var core=inNode?require("./scan-core.js"):root.ScanCore;
var MAX_ROWS=12,MAX_COLS=6,MAX_FORMULA=160;
var REF=/(^|[^A-Za-z0-9_.$'])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![A-Za-z0-9_(!])/g;
var RANGE=/\b(SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|MEDIAN)\(\s*(\$?[A-Z]{1,3}\$?\d+):(\$?[A-Z]{1,3}\$?\d+)\s*\)/gi;
var NUMTEXT=/^\s*[-+]?(\d{1,3}(,\d{2,3})+|\d+)(\.\d+)?\s*%?\s*$/;
var ERR={0:"#NULL!",7:"#DIV/0!",15:"#VALUE!",23:"#REF!",29:"#NAME?",36:"#NUM!",42:"#N/A"};
var NOUN={SUM:"total",AVERAGE:"average",COUNT:"count",COUNTA:"count",MIN:"minimum",MAX:"maximum",MEDIAN:"median"};

function isNum(x){return !!x&&x.t==="n"&&typeof x.v==="number";}
function hasF(x){return !!x&&typeof x.f==="string"&&x.f.length>0;}
function isText(x){return !!x&&x.t==="s"&&String(x.v)!=="";}
function isEmpty(x){return !x||(!hasF(x)&&x.t!=="e"&&(x.v===undefined||x.v===null||x.v===""));}
function isYear(v){return v>=1900&&v<=2100&&v===Math.floor(v);}
function num(n){return Number(Number(n).toPrecision(12)).toLocaleString("en-US",{maximumFractionDigits:10});}
function colNum(s){var n=0;for(var i=0;i<s.length;i++)n=n*26+s.charCodeAt(i)-64;return n-1;}
function colName(c){var s="";for(c++;c>0;c=Math.floor((c-1)/26))s=String.fromCharCode(65+(c-1)%26)+s;return s;}
function A(r,c){return colName(c)+(r+1);}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1);}
function clean(f){return String(f).replace(/^\s*\+/,"");}
function norm(f){return clean(f).replace(/[$\s]/g,"").toUpperCase();}
function near(a,b){return Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b),1)*1e-9;}

/* Runs fn on the parts of a formula that are not inside quotes. */
function outside(f,fn){return String(f).split(/("(?:[^"]|"")*"|'(?:[^']|'')*')/).map(function(s,i){return i%2?s:fn(s);}).join("");}
/* The same formula copied from row a to row b. Null when that cannot be done safely. */
function copyTo(f,a,b){
  var ok=true;
  var out=outside(clean(f),function(s){
    if(/(^|[^A-Za-z0-9$])\$?\d+:\$?\d+/.test(s))ok=false;               // whole rows, as in 3:3
    return s.replace(REF,function(m,pre,ca,col,ra,row){var n=ra?+row:+row+b-a;if(n<1)ok=false;return pre+ca+col+ra+n;});
  });
  return ok?out:null;
}
/* Every cell or range a formula reads, as rectangles. sheet is "" for the formula's own sheet. */
function reads(f){
  var out=[],re=/(^|[^A-Za-z0-9_.$'#])((?:'(?:[^']|'')*'|[A-Za-z0-9_.]+)!)?\$?([A-Z]{1,3})\$?(\d{1,7})(?::\$?([A-Z]{1,3})\$?(\d{1,7}))?(?![A-Za-z0-9_(!])/g,m;
  var s=String(f).replace(/"(?:[^"]|"")*"/g,'""');
  while((m=re.exec(s))){
    var c1=colNum(m[3]),r1=+m[4]-1,c2=m[5]?colNum(m[5]):c1,r2=m[5]?+m[6]-1:r1;
    out.push({sheet:m[2]||"",one:!m[5],r:Math.min(r1,r2),c:Math.min(c1,c2),r2:Math.max(r1,r2),c2:Math.max(c1,c2)});
  }
  return out;
}
function covers(q,r,c){return !q.sheet&&r>=q.r&&r<=q.r2&&c>=q.c&&c<=q.c2;}

/* A small calculator for + - * / ^ % brackets, SUM, AVERAGE, MIN and MAX. Null for anything else.
   at(r,c) gives a number, undefined for an empty cell, or a string for a cell that holds text. */
function calc(f,at){
  var T=norm(f),i=0,left=20000;
  var stop=function(){throw null;};
  var take=function(re){re.lastIndex=i;var m=re.exec(T);if(m)i+=m[0].length;return m;};
  var CELL=/([A-Z]{1,3})(\d{1,7})(?![A-Z0-9_(!.])/y,SPAN=/([A-Z]{1,3})(\d{1,7}):([A-Z]{1,3})(\d{1,7})(?=[,)])/y;
  var cell=function(r,c){if(left--<0)stop();return at(r,c);};
  var args=function(){
    var all=[],m;
    do{
      if((m=take(SPAN))){for(var r=+m[2]-1;r<+m[4];r++)for(var c=colNum(m[1]);c<=colNum(m[3]);c++){var v=cell(r,c);if(v===null)stop();if(typeof v==="number")all.push(v);}}
      else all.push(sum());
    }while(take(/,/y));
    if(!take(/\)/y))stop();
    return all;
  };
  var atom=function(){
    var m,v;
    if(take(/-/y))return -atom();
    if(take(/\+/y))return atom();
    if((m=take(/(SUM|AVERAGE|MIN|MAX)\(/y))){
      var a=args(),s=a.reduce(function(x,y){return x+y;},0);
      v=m[1]==="SUM"?s:!a.length?stop():m[1]==="AVERAGE"?s/a.length:Math[m[1].toLowerCase()].apply(null,a);
    }else if(take(/\(/y)){v=sum();if(!take(/\)/y))stop();}
    else if((m=take(CELL))){v=cell(+m[2]-1,colNum(m[1]));if(v===undefined)v=0;if(typeof v!=="number")stop();}
    else if((m=take(/\d+(?:\.\d+)?|\.\d+/y)))v=+m[0];
    else stop();
    while(take(/%/y))v/=100;
    return v;
  };
  var power=function(){var v=atom();while(take(/\^/y))v=Math.pow(v,atom());return v;};
  var product=function(){var v=power(),o;while((o=take(/[*\/]/y)))v=o[0]==="*"?v*power():v/power();return v;};
  var sum=function(){var v=product(),o;while((o=take(/[+\-]/y)))v=o[0]==="+"?v+product():v-product();return v;};
  try{var v=sum();return i===T.length&&isFinite(v)?v:null;}catch(e){if(e!==null)throw e;return null;}
}
/* True only when two formulas certainly mean different things: they read different cells, or give different answers
   on made-up numbers. =A1+B1 and =B1+A1 look different and are not, so they must never be two options. */
function differ(f,g){
  if(norm(f)===norm(g))return false;
  var cells=function(x){
    var set={};
    reads(x).forEach(function(q){
      if((q.r2-q.r+1)*(q.c2-q.c+1)>2000){set[q.sheet+A(q.r,q.c)+":"+A(q.r2,q.c2)]=1;return;}
      for(var r=q.r;r<=q.r2;r++)for(var c=q.c;c<=q.c2;c++)set[q.sheet+A(r,c)]=1;
    });
    return Object.keys(set).sort().join();
  };
  if(cells(f)!==cells(g))return true;
  for(var k=1;k<4;k++){
    var at=function(r,c){return 1+((r*7919+c*104729+k*1299709)%9973)/97;};
    var a=calc(f,at),b=calc(g,at);
    if(a===null||b===null)return false;
    if(!near(a,b))return true;
  }
  return false;
}

/* ---- one maker for each kind of finding. Each returns the parts of a case, or null when no fair question exists. ---- */
function cause(t,why,usable){return {t:t,why:why,use:usable!==false};}
function typedOver(at){return cause("A typed number replaced the formula in "+at,at+" still holds a formula. The formula bar shows it.");}

function rangeCase(g,f){
  var x=f.x,late=f.kind==="Range starts late",m,all=[];
  if(!hasF(x)||!isNum(x))return null;
  RANGE.lastIndex=0;while((m=RANGE.exec(x.f)))all.push(m);
  if(all.length!==1)return null;
  m=all[0];
  /* Nothing else in the formula may read a cell, or the "missing" one could be added somewhere else in it. */
  var rest=(x.f.slice(0,m.index)+x.f.slice(m.index+m[0].length)).replace(/[A-Za-z.]+\(/g,"(");
  if(/[A-Za-z_!"'\[]/.test(rest))return null;
  var q=reads(m[0])[0],down=q.c===q.c2,K=m[1].toUpperCase(),noun=NOUN[K],me=A(f.r,f.c);
  if(!down&&q.r!==q.r2)return null;
  var lo=down?q.r:q.c,hi=down?q.r2:q.c2,own=down?f.r:f.c;
  var cell=function(i){return down?g.get(i,q.c):g.get(q.r,i);},addr=function(i){return down?A(i,q.c):A(q.r,i);};
  var word=down?"row":"column",name=function(i){return down?String(i+1):colName(i);};
  var gone=late?lo-1:hi+1,missed=[gone],i;
  if(gone<0||gone===own||!isNum(cell(gone)))return null;
  var alike=function(i){var a=cell(i),b=cell(hi),p=function(y,k){return down?core.pattern(y.f,k,q.c):core.pattern(y.f,q.r,k);};
    return i!==own&&isNum(a)&&!isYear(a.v)&&hasF(a)===hasF(b)&&(!hasF(a)||p(a,i)===p(b,hi));};
  if(!late)for(i=hi+2;i<=hi+3&&alike(i);i++)missed.push(i);
  /* A text cell inside the range is skipped too, so it can never be a wrong option. */
  var wrong=[],textIn=[];
  [late?lo:hi,late?hi:lo,late?lo+1:hi-1,late?lo+2:hi-2,Math.floor((lo+hi)/2)].forEach(function(k){if(k>=lo&&k<=hi&&wrong.indexOf(k)<0&&isNum(cell(k))&&wrong.length<3)wrong.push(k);});
  if(wrong.length<2)return null;
  for(i=lo;i<=Math.min(hi,lo+20000);i++)if(cell(i)&&cell(i).t==="s"&&NUMTEXT.test(cell(i).v))textIn.push(addr(i));
  /* The repaired range is only certain when nothing unexplained stands between the list and the total. */
  var last=missed[missed.length-1],sure=true;
  if(!late)for(i=last+1;i<own;i++)if(!isEmpty(cell(i)))sure=false;
  var beside=null;
  if(late)[f.c-1,f.c+1].forEach(function(k){
    var y=k<0?null:g.get(f.r,k);if(beside!==null||!hasF(y))return;
    if(reads(y.f).some(function(z){return !z.sheet&&!z.one&&z.r===gone&&z.r2===hi;}))beside=k;});
  if(late&&beside===null)return null;
  var swap=function(ref,k){return down?ref.replace(/\d+$/,k+1):ref.replace(/[A-Z]+/i,colName(k));};
  var fixed=x.f.slice(0,m.index)+m[1]+"("+(late?swap(m[2],gone):m[2])+":"+(late?m[3]:swap(m[3],last))+")"+x.f.slice(m.index+m[0].length);
  var list=missed.map(addr).join(", "),many=missed.length>1,before=lo>0?cell(lo-1):null,after=cell(hi+1);
  var now=sure&&near(calc(x.f,g.val)===null?NaN:calc(x.f,g.val),x.v)?calc(fixed,g.val):null;
  var span=word+"s "+name(lo)+" to "+name(hi);
  return {
    need:[[f.r,f.c],down?[gone,q.c]:[q.r,gone]].concat(wrong.map(function(k){return down?[k,q.c]:[q.r,k];})).concat(late?[[f.r,beside]]:[]),
    want:missed.map(function(k){return down?[k,q.c]:[q.r,k];}),top:Math.min(q.r,gone<0?0:down?gone:q.r),
    same:function(r,c){var y=g.get(r,c);return hasF(y)&&core.pattern(y.f,r,c)===core.pattern(x.f,f.r,f.c);},
    found:me+" is the one. It reads "+span+". Now compare that with the list it stands for.",
    ask:"Which of these "+word+"s does the "+noun+" in "+me+" miss?",
    askNote:"Tap "+me+" to colour the cells it reads.",
    options:[{t:cap(word)+" "+name(gone),ok:true}].concat(wrong.map(function(k){return {t:cap(word)+" "+name(k),why:cap(word)+" "+name(k)+" is inside the range, so it is counted."};})),
    solved2:"Right. "+addr(gone)+" holds "+num(cell(gone).v)+", and the "+noun+" never reads it. Now name the cause.",
    mark:missed.map(addr),
    cause:cause(late?"The range starts one row too low":"The range stops before the list does"),
    causes:[
      cause("A number inside the range is stored as text","Every number inside the range is a real number.",!textIn.length),
      late?cause("The range stops before the list does","The range runs right to the end of the list. Look at its other end.",isEmpty(after)||hi+1===own)
          :cause("The range starts too late and misses the first "+word,"The range starts where the list starts. Look at its other end.",!before||isText(before)&&!NUMTEXT.test(before.v)),
      typedOver(me),
      cause("The range counts the "+noun+" itself","The range ends at "+addr(hi)+", before "+me+"."),
      cause("The formula reads the same "+word+" twice","There is one range in it, and it reads each "+word+" once.")],
    hints:["Tap the cells that add up a list and look at which cells turn yellow. Does the colour cover the whole list?",
           "The formula names the first and the last "+word+" it reads. Look for a number just outside them.",
           "Every number in the list can be right and the "+noun+" still wrong. Compare the two ends of the range with the two ends of the list."],
    story:{wrong:me+" reads "+span+". "+(many?"The numbers in "+list+" are":"The number in "+list+" is")+" left out.",
      easy:"A "+noun+" that misses a line looks exactly like one that does not. The cell shows one tidy figure and says nothing about how far it reaches.",
      fix:sure?"Change the formula in "+me+" to:":"Open "+me+" and compare the range with the list, line by line. Other cells stand between the list and the "+noun+", so the right end is yours to decide.",
      code:sure?"="+fixed:"",
      after:(now!==null?"With the values saved in the file, it then shows "+num(now)+" instead of "+num(x.v)+". ":"")+(textIn.length?"One more thing: "+textIn.slice(0,3).join(", ")+(textIn.length>1?" are":" is")+" stored as text inside this range, so the "+noun+" still skips "+(textIn.length>1?"them":"it")+". Repair that as well.":""),
      check:["Click every total and look at the coloured outline of its range. It should start and end where the list does.",down?"Leave an empty row above the total and include it in the range. New lines then fall inside.":"Leave an empty column before the total and include it in the range. New columns then fall inside.","Put a COUNT beside the total and compare it with the number of lines you expect."]}
  };
}

function skipCase(g,f){
  var x=f.x,me=A(f.r,f.c),FORM=/^[A-Z]{1,3}\d+(\+[A-Z]{1,3}\d+)+$/;
  if(!hasF(x)||!isNum(x))return null;
  var parts=function(c){var y=g.get(f.r,c);if(!hasF(y)||!FORM.test(norm(y.f)))return null;var q=reads(y.f);return q.every(function(z){return z.c===c;})?q.map(function(z){return z.r;}):null;};
  var mine=parts(f.c),miss=String(f.key).split("|")[0].split(",").map(Number);
  if(!mine||!miss.length||miss.some(function(r){return !(r>=0)||mine.indexOf(r)>=0||!isNum(g.get(r,f.c));}))return null;
  var other=null,theirs=null;
  for(var c=g.R.s.c;c<=g.R.e.c;c++){
    if(c===f.c)continue;
    var p=parts(c);
    if(p&&mine.concat(miss).every(function(r){return p.indexOf(r)>=0;})&&(other===null||Math.abs(c-f.c)<Math.abs(other-f.c))){other=c;theirs=p;}
  }
  if(other===null)return null;
  var uniq=mine.filter(function(r,i){return mine.indexOf(r)===i;});
  var wrong=uniq.filter(function(r){return isNum(g.get(r,f.c));}).slice(-3);
  if(wrong.length<2)return null;
  var you=A(f.r,other),sure=x.f.indexOf("$")<0&&theirs.every(function(r){return uniq.indexOf(r)>=0||miss.indexOf(r)>=0;})&&uniq.length===mine.length;
  var fixed=mine.concat(miss).sort(function(a,b){return a-b;}).map(function(r){return A(r,f.c);}).join("+");
  var was=calc(x.f,g.val),now=sure&&was!==null&&near(was,x.v)?calc(fixed,g.val):null;
  var list=miss.map(function(r){return A(r,f.c);}).join(", ");
  return {
    need:[[f.r,f.c],[f.r,other],[miss[0],f.c]].concat(wrong.map(function(r){return [r,f.c];})),want:miss.map(function(r){return [r,f.c];}),top:Math.min.apply(null,theirs),
    same:function(r,c){var y=g.get(r,c);return hasF(y)&&core.pattern(y.f,r,c)===core.pattern(x.f,f.r,f.c);},
    found:me+" is the one. It adds its parts one by one. Now compare it with "+you+" in the same row.",
    ask:"Which of these rows does "+you+" include and "+me+" leave out?",askNote:"Tap each of the two totals to colour the cells it adds.",
    options:[{t:"Row "+(miss[0]+1),ok:true}].concat(wrong.map(function(r){return {t:"Row "+(r+1),why:"Both totals add row "+(r+1)+"."};})),
    solved2:"Right. "+A(miss[0],f.c)+" holds "+num(g.get(miss[0],f.c).v)+", and "+me+" does not add it. Now name the cause.",
    mark:miss.map(function(r){return A(r,f.c);}),
    cause:cause("The total leaves out one of its parts"),
    causes:[
      cause("One of the parts it adds is stored as text","Every part it adds is a real number.",uniq.every(function(r){return isNum(g.get(r,f.c));})),
      cause("The total adds the same part twice","Each part appears once in the formula.",uniq.length===mine.length),
      typedOver(me),
      cause("The total adds cells from the wrong column","Every part comes from column "+colName(f.c)+", its own column.")],
    hints:["Two totals in one row usually add the same rows. Tap each one and compare the yellow cells.",
           "Read the two formulas side by side and tick off the row numbers.",
           "Nothing is wrong with the parts. Count how many there are in each of the two formulas."],
    story:{wrong:me+" leaves out "+list+". The total beside it, "+you+", includes "+(miss.length>1?"those rows":"that row")+".",
      easy:"Both formulas are long lists of cells, and both give a believable number. Nobody reads the two lists side by side.",
      fix:sure?"Change the formula in "+me+" to:":"Read the formulas in "+me+" and "+you+" side by side and add the parts that belong in both.",code:sure?"="+fixed:"",
      after:now!==null?"With the values saved in the file, it then shows "+num(now)+" instead of "+num(x.v)+".":"",
      check:["Write one total and copy it across, so that every column adds the same rows.","Count the parts in totals that stand side by side. The counts should match.","Add the whole column once more in a separate cell and compare."]}
  };
}

/* The formula most of the column uses, looked up around row r. */
function habit(g,r,c){
  var run=[],a=r,b=r,ok=function(i){var y=g.get(i,c);return !!y&&(hasF(y)||y.t==="n");};
  while(a>g.R.s.r&&r-a<300&&ok(a-1))a--;                                 // 300 rows each way are plenty, and quick
  while(b<g.R.e.r&&b-r<300&&ok(b+1))b++;
  var count={},n=0,top=null;
  for(var i=a;i<=b;i++){var y=g.get(i,c);if(!hasF(y))continue;var p=core.pattern(y.f,i,c);n++;(count[p]=count[p]||[]).push(i);if(top===null||count[p].length>count[top].length)top=p;}
  if(top===null||count[top].length<3||count[top].length*2<=n)return null;
  run=count[top].sort(function(p,q){return Math.abs(p-r)-Math.abs(q-r);});
  return run;                                                            // rows that follow the habit, nearest first
}
function patternCase(g,f){
  var x=f.x,me=A(f.r,f.c),typed=f.kind==="Typed number among formulas";
  if(!isNum(x)||hasF(x)===typed)return null;
  var rows=habit(g,f.r,f.c);if(!rows)return null;
  var from=rows[0],model=g.get(from,f.c).f,right=copyTo(model,from+1,f.r+1);
  if(right===null||right.length>MAX_FORMULA)return null;
  if(!typed&&!differ(x.f,right))return null;                             // written another way, but the same sum
  var wrong=[];
  var offer=function(t,why){if(t!==null&&wrong.length<3&&differ(t,right)&&wrong.every(function(w){return norm(w.f)!==norm(t);}))wrong.push({f:t,t:"="+t,why:why});};
  if(!typed)offer(clean(x.f),"That is what "+me+" holds now. The cells around it are built another way.");
  [-1,1].forEach(function(d){var t=copyTo(model,from+1,f.r+1+d);offer(t,"That formula belongs in row "+(f.r+1+d)+". It reads the cells of another row.");});
  if(wrong.length<2)return null;
  var trust=calc(model,g.val),saved=g.get(from,f.c).v,now=trust!==null&&isNum(g.get(from,f.c))&&near(trust,saved)?calc(right,g.val):null;
  var inputs=[];reads(right).forEach(function(q){if(!q.sheet)inputs.push([q.r,q.c]);});
  return {
    need:[[f.r,f.c],[from,f.c]].concat(rows[1]!==undefined?[[rows[1],f.c]]:[]),want:inputs,top:f.r,
    same:function(){return false;},
    found:typed?me+" is the one. It holds a typed number, and the cells above and below it are calculated.":me+" is the one. Its formula is not built like the others in column "+colName(f.c)+".",
    ask:"What would "+me+" hold if it followed the rest of its column?",askNote:"Tap the cells above and below "+me+" and read their formulas.",
    options:[{t:"="+right,ok:true}].concat(wrong),
    solved2:"Right. That is the formula the rest of the column would put there. Now name the cause.",mark:[],
    cause:cause(typed?"A typed number took the place of a formula":"The formula in "+me+" does not follow its column"),
    causes:typed?[
      cause("The formula in "+me+" reads the wrong row","There is no formula in "+me+" at all. The formula bar shows a plain number."),
      cause("The number in "+me+" is stored as text","It is a real number, and a total will count it."),
      cause(me+" repeats an error from another cell",me+" shows a number, not an error.")]:[
      typedOver(me),
      cause("The result in "+me+" is stored as text","The result is a real number, and a total will count it."),
      cause(me+" repeats an error from another cell",me+" shows a number, not an error.")],
    hints:typed?["Tap down a column of calculated cells and watch the formula bar. One cell has no formula.",
      "Read the formula one row up and one row down. Only the row numbers change.",
      "Ask what happens to this cell when the numbers beside it change."]:
     ["Tap down a column of calculated cells and read each formula. One is not built like the others.",
      "Read the formulas around it. Which cells do they read, compared with their own row?",
      "The cell calculates, and its result is a real number. Look at which cells it calculates from."],
    story:{wrong:typed?me+" holds the typed number "+num(x.v)+". The cells around it are calculated.":me+" holds ="+clean(x.f)+". The rest of the column is built another way.",
      easy:typed?"A typed number and a calculated one look the same in the sheet. The difference only shows when you click the cell, or when the inputs change and this one stays still.":"The sheet shows results, not formulas. One odd formula among many gives a number that looks as good as the rest.",
      fix:"To follow the rest of the column, "+me+" should hold:",code:"="+right,
      after:now===null?"":near(now,x.v)?"With the values saved in the file, that gives the same "+num(x.v)+" today. It will differ as soon as an input changes.":"With the values saved in the file, that gives "+num(now)+". The cell shows "+num(x.v)+" now.",
      check:["Show all formulas at once (Ctrl+` in Excel) and read down the column. The odd one stands out.","Copy the first formula down the whole column instead of editing single cells.",typed?"If a number must be typed in, give it its own column and a note that says why.":"If a row really needs a different formula, leave a note beside it that says why."]}
  };
}

function textCase(g,f){
  var x=f.x,me=A(f.r,f.c),s=x&&String(x.v).trim();
  if(!x||x.t!=="s"||hasF(x)||!NUMTEXT.test(s))return null;
  if(/,/.test(s)&&!/,\d{3}(\.\d+)?\s*%?$/.test(s))return null;           // 12,50 may be twelve and a half
  var v=parseFloat(s.replace(/[,\s]/g,""))/(/%$/.test(s)?100:1);
  if(!v)return null;                                                     // skipping a zero changes nothing
  /* What the sheet shows must be the number itself, or the sum below could not be done by eye. */
  var plain=function(r){var y=r<g.R.s.r?null:g.get(r,f.c);if(!isNum(y))return false;var t=g.text(y).replace(/[,$€£₹\s]/g,"");return /^-?\d*\.?\d+$/.test(t)&&Math.abs(+t-y.v)<0.0051;};
  var set=[[-1,0,1],[-2,-1,0],[0,1,2]].map(function(o){return o.map(function(d){return f.r+d;});}).filter(function(o){return o.every(function(r){return r===f.r||plain(r);});})[0];
  if(!set)return null;
  var others=set.filter(function(r){return r!==f.r;}).map(function(r){return g.get(r,f.c).v;});
  var two=function(n){return num(Math.round(n*100)/100);};
  var skip=two(others[0]+others[1]),full=two(others[0]+others[1]+v),formula="=SUM("+A(set[0],f.c)+":"+A(set[2],f.c)+")";
  if(skip===full)return null;
  var hidden=g.hiddenRow(f.r);
  return {
    need:set.map(function(r){return [r,f.c];}),want:[],top:f.r,
    same:function(r,c){var y=g.get(r,c);return !!y&&y.t==="s"&&!hasF(y)&&NUMTEXT.test(y.v);},
    found:me+" is the one. It looks like a number, but the cell holds text.",
    ask:"What would "+formula+" show?",askNote:"Think about what SUM does with each of the three cells.",
    options:[{t:skip,ok:true},{t:full,why:"That adds all three cells. SUM only adds real numbers, and "+me+" is not one."},{t:"#VALUE!",why:"SUM gives no error for text in a range. It gives no warning at all."}],
    solved2:"Right. SUM adds the two real numbers and passes over "+me+" without a word. Now name the cause.",mark:[],
    cause:cause("The number in "+me+" is stored as text"),
    causes:[
      cause(me+" sits in a hidden row, and SUM leaves hidden rows out","The row is not hidden, and SUM counts hidden rows anyway.",!hidden),
      cause(me+" holds a formula that was not recalculated","There is no formula in "+me+"."),
      cause(me+" repeats an error from another cell",me+" shows no error."),
      cause(me+" is empty and only looks filled","The formula bar shows its content.")],
    hints:["Excel puts numbers on the right side of a cell and text on the left, unless someone changed it. Tap the cells and read what the lab says they hold.",
           "SUM adds the real numbers in its range and ignores everything else.",
           "The digits are right. Ask what kind of content the cell holds."],
    story:{wrong:me+" shows "+s+", but the cell holds text. SUM and AVERAGE pass over it.",
      easy:"The digits look like any other number, and Excel gives no error. The total is simply too small, or the average is off.",
      fix:/,/.test(s)?"Type the number into "+me+" again. If the comma in it separates thousands, the number is:":"Type the number into "+me+" again as a real number:",code:s.replace(/[,\s]/g,""),
      after:/,/.test(s)?"In some countries a comma marks decimals. If your files come from there, check the source first.":"If the cell was formatted as text, change its format to General first.",
      check:["Clear the alignment of the column. Real numbers go to the right, text stays on the left.","Compare COUNT with COUNTA for the column. COUNT leaves the text cells out.","Look for the small green triangle that Excel puts in the corner of such cells."]}
  };
}

function errorCase(g,f){
  var x=f.x,me=A(f.r,f.c);
  if(!x||x.t!=="e"||!hasF(x)||x.f.length>MAX_FORMULA)return null;
  var code=x.w||ERR[x.v],q=reads(x.f),bare=norm(x.f).replace(/"[^"]*"/g,'""');
  var mine=q.filter(function(z){return z.one&&!z.sheet;}).filter(function(z,i,all){return all.findIndex(function(y){return y.r===z.r&&y.c===z.c;})===i;});
  var at=function(z){return g.get(z.r,z.c);},nm=function(z){return A(z.r,z.c);};
  if(q.some(function(z){return z.one&&!z.sheet&&at(z)&&at(z).t==="e";}))return null;
  var shows="="+clean(x.f);
  var LIST={
    div:cause("The formula divides by zero or by an empty cell","That shows #DIV/0!. This cell shows "+code+"."),
    ref:cause("The formula points to a cell that no longer exists","That shows #REF!. This cell shows "+code+"."),
    text:cause("The formula calculates with a cell that holds words","That shows #VALUE!. This cell shows "+code+"."),
    wide:cause("The column is too narrow to show the number","That shows a row of # signs, not "+code+".")};
  var base=function(right,o){
    o.top=f.r;o.want=[];o.same=function(r,c){var y=g.get(r,c);return !!y&&y.t==="e"&&hasF(y)&&core.pattern(y.f,r,c)===core.pattern(x.f,f.r,f.c);};
    o.cause=LIST[right];o.causes=Object.keys(LIST).filter(function(k){return k!==right;}).map(function(k){return LIST[k];});
    o.hints=["Look for a cell that shows a code instead of a number. If there are several, find the one where it starts.",o.hint2,"The code itself is the clue. "+code+" always means the same thing."];
    return o;
  };
  /* Cells the formula does not read, one row up or down from the culprit, make up the numbers when it reads few. */
  var fill=function(bad,good){
    var out=good.map(function(z){return {z:z,why:nm(z)+" holds "+g.text(at(z))+", a normal number."};});
    [-1,1].forEach(function(d){var z={r:bad.r+d,c:bad.c};
      if(z.r<g.R.s.r||(z.r===f.r&&z.c===f.c)||q.some(function(y){return covers(y,z.r,z.c);}))return;
      if(isNum(at(z))&&at(z).v!==0)out.push({z:z,why:me+" does not read "+nm(z)+"."});});
    return out.slice(0,3);
  };
  var cells=function(bad,wrong){return [[f.r,f.c],[bad.r,bad.c]].concat(wrong.map(function(w){return [w.z.r,w.z.c];}));};
  var opts=function(bad,wrong){return [{t:nm(bad),ok:true}].concat(wrong.map(function(w){return {t:nm(w.z),why:w.why};}));};
  var bad,wrong;

  if(bare.indexOf("#REF!")>=0){
    if(code!=="#REF!")return null;
    var alive=q.filter(function(z){return !z.sheet;}).map(function(z){return z.one?A(z.r,z.c):A(z.r,z.c)+":"+A(z.r2,z.c2);}).filter(function(t,i,all){return all.indexOf(t)===i;}).slice(0,3);
    if(alive.length<2)return null;
    return base("ref",{need:[[f.r,f.c]],found:me+" is the one. The error starts here.",
      ask:"Which part of "+shows+" points at nothing?",askNote:"The other parts still lead to cells in the sheet.",
      options:[{t:"#REF!",ok:true}].concat(alive.map(function(t){return {t:t,why:t+" is still a place in the sheet."};})),
      solved2:"Right. There used to be a cell address in that spot. Now name the cause.",mark:[],
      hint2:"Read the formula piece by piece. Every piece but one is an address you can go to.",
      story:{wrong:me+" holds "+shows+". One of the cells it used is gone.",
        easy:"Deleting a row or column gives no warning about the formulas that used it, and they may be on a part of the sheet nobody is looking at.",
        fix:"The file does not say which cell it was. Compare "+me+" with the formulas beside it, or open an older copy of the file, and put the address back.",code:"",after:"",
        check:["Search the workbook for #REF! after every time you delete rows, columns or sheets.","Undo at once if a total turns into an error.","Clear the content of cells you no longer need instead of deleting them, until you know nothing reads them."]}});
  }
  if(code==="#DIV/0!"){
    var div=[],m,re=/\/([A-Z]{1,3})(\d{1,7})(?![A-Z0-9_(!.:^%])/g;
    while((m=re.exec(bare))){var z={r:+m[2]-1,c:colNum(m[1])},y=at(z);if((isEmpty(y)||(isNum(y)&&y.v===0))&&!div.some(function(d){return d.r===z.r&&d.c===z.c;}))div.push(z);}
    if(div.length!==1)return null;
    bad=div[0];wrong=fill(bad,mine.filter(function(z){return isNum(at(z))&&at(z).v!==0;}));
    if(wrong.length<2)return null;
    var none=isEmpty(at(bad));
    return base("div",{need:cells(bad,wrong),found:me+" is the one. The error starts here.",
      ask:"Which cell turns "+shows+" into an error?",askNote:"Tap "+me+" to colour the cells it reads, then look at what they hold.",
      options:opts(bad,wrong),solved2:"Right. "+nm(bad)+" is "+(none?"empty":"0")+", and the formula divides by it. Now name the cause.",mark:[nm(bad)],
      hint2:"Look at the cell that comes after the division sign.",
      story:{wrong:me+" divides by "+nm(bad)+", which is "+(none?"empty":"0")+". No number can be divided by zero.",
        easy:"The formula itself can be fine. It breaks only when this one input is missing, and people learn to look past error codes.",
        fix:"Find out whether "+nm(bad)+" should really be "+(none?"empty":"0")+". If a number is missing, fill it in. If not, tell the formula what to show instead:",
        code:"=IF("+nm(bad)+"=0,\"\","+clean(x.f)+")",after:"",
        check:["Look for error codes before you send a file. Any total that includes one is broken too.","Decide what a missing input should show, and write that into the formula.","Do not hide every error with IFERROR. It also hides the ones you need to see."]}});
  }
  if(code==="#VALUE!"){
    if(!/^[A-Z0-9.+\-*\/()]+$/.test(bare)||/[A-Z]\(/.test(bare))return null;   // plain arithmetic only
    var words=mine.filter(function(z){return at(z)&&at(z).t==="s";});
    if(words.length!==1||NUMTEXT.test(at(words[0]).v))return null;
    bad=words[0];wrong=fill(bad,mine.filter(function(z){return isNum(at(z));}));
    if(wrong.length<2)return null;
    return base("text",{need:cells(bad,wrong),found:me+" is the one. The error starts here.",
      ask:"Which cell turns "+shows+" into an error?",askNote:"Tap "+me+" to colour the cells it reads, then look at what they hold.",
      options:opts(bad,wrong),solved2:"Right. "+nm(bad)+" holds text, and the formula tries to calculate with it. Now name the cause.",mark:[nm(bad)],
      hint2:"Tap each cell the formula reads. The lab says whether it holds a number or text.",
      story:{wrong:me+" calculates with "+nm(bad)+", which holds text.",
        easy:"A dash, a space or a short remark looks harmless in a column of numbers. A SUM would pass over it, so the trouble only shows in formulas that use the cell directly.",
        fix:"Put the real number in "+nm(bad)+". If there is none, leave the cell empty and write the remark in a column of its own.",code:"",after:"",
        check:["Keep remarks out of number columns.","Compare COUNT with COUNTA for the column. If they differ, something in it is not a number.","Limit the column to numbers with Data Validation."]}});
  }
  return null;
}

var KINDS={"Typed number among formulas":patternCase,"Formula differs from its neighbours":patternCase,"Range stops early":rangeCase,
  "Range starts late":rangeCase,"Total skips a part":skipCase,"Number stored as text":textCase,"Error value":errorCase};

/* ---- the exhibit: at most 12 rows by 6 columns, with real row numbers and letters ---- */
function headRow(g,r,c){
  for(var i=r-1;i>=g.R.s.r;i--){
    var x=g.get(i,c);
    if(isText(x)&&(!NUMTEXT.test(x.v)||isYear(+x.v)))return i;
    if(isNum(x)&&!hasF(x)&&isYear(x.v)&&[c-1,c+1].some(function(k){var y=k<0?null:g.get(i,k);return isNum(y)&&Math.abs(y.v-x.v)===1;}))return i;
    if(isEmpty(x)){
      var words=0,nums=0;
      for(var k=Math.max(g.R.s.c,c-8);k<=Math.min(g.R.e.c,c+8);k++){var y=g.get(i,k);if(isText(y))words++;else if(!isEmpty(y))nums++;}
      if(words>1&&!nums)return i;
    }
  }
  return -1;
}
/* Takes what is needed first, then what is wanted, then the nearest lines to the finding. */
function pick(need,want,focus,lo,hi,max,ok){
  var out=[],add=function(i){if(out.length<max&&i>=lo&&i<=hi&&out.indexOf(i)<0)out.push(i);};
  need.forEach(function(i){if(out.indexOf(i)<0)out.push(i);});
  if(out.length>max)return null;
  want.forEach(add);
  for(var d=1;d<=60&&out.length<max;d++)[focus-d,focus+d].forEach(function(i){if(i>=lo&&i<=hi&&ok(i))add(i);});
  return out.sort(function(a,b){return a-b;});
}

function build(X,ws,finding){
  var make=Object.prototype.hasOwnProperty.call(KINDS,finding.kind)?KINDS[finding.kind]:null;
  if(!make||finding.r===undefined||!ws||!ws["!ref"])return null;
  var g={R:X.utils.decode_range(ws["!ref"]),
    get:function(r,c){return ws[A(r,c)];},
    val:function(r,c){var x=ws[A(r,c)];return isEmpty(x)?undefined:isNum(x)?x.v:x.t==="s"?String(x.v):null;},
    text:function(x){                                                    // what Excel would show in the cell
      if(!x)return "";
      if(x.t==="e")return x.w||ERR[x.v]||"#ERROR";
      if(x.v===undefined||x.v===null)return "";
      var copy={};for(var k in x)copy[k]=x[k];
      return String(X.utils.format_cell(copy));
    },
    hiddenRow:function(r){var h=(ws["!rows"]||[])[r];return !!(h&&h.hidden);},hiddenCol:function(c){var h=(ws["!cols"]||[])[c];return !!(h&&h.hidden);}};
  var f={kind:finding.kind,r:finding.r,c:finding.c,key:finding.key,x:g.get(finding.r,finding.c)};
  var k=make(g,f);if(!k)return null;
  var usable=k.causes.filter(function(c){return c.use;}).slice(0,3);
  if(usable.length<3)return null;

  var head=headRow(g,k.top,f.c),R=g.R;
  var needR=k.need.map(function(p){return p[0];}),needC=k.need.map(function(p){return p[1];});
  if(head>=0)needR.push(head);
  /* The column that names the lines: the one with most words, left of everything that matters. */
  var left=Math.min.apply(null,needC),label=-1,most=0;
  for(var c=R.s.c;c<left;c++){var n=0;needR.forEach(function(r){var x=g.get(r,c);if(r!==head&&isText(x)&&!NUMTEXT.test(x.v))n++;});if(n>most){most=n;label=c;}}
  var rows=pick(needR,k.want.map(function(p){return p[0];}),f.r,R.s.r,R.e.r,MAX_ROWS,function(){return true;});
  if(!rows)return null;
  var cols=pick(needC,(label>=0?[label]:[]).concat(k.want.map(function(p){return p[1];})),f.c,R.s.c,R.e.c,MAX_COLS,function(i){return rows.some(function(r){return !isEmpty(g.get(r,i));});});
  if(!cols)return null;

  var turn=function(list,by){by=by%list.length;return list.slice(by).concat(list.slice(0,by));};
  var opt=function(o){return {t:o.t,ok:!!o.ok,why:o.why||""};};
  var grid=rows.map(function(r){return cols.map(function(c){
    var x=g.get(r,c),z={a:A(r,c),s:g.text(x),f:hasF(x)?"="+clean(x.f):"",k:hasF(x)?"formula":isEmpty(x)?"empty":x.t==="e"?"error":x.t==="n"?"number":"text",reads:[]};
    z.hit=(r===f.r&&c===f.c)||k.same(r,c);
    z.passed=!z.hit&&!!x&&x.t==="e";
    if(z.f){var q=reads(z.f);rows.forEach(function(r2){cols.forEach(function(c2){if(q.some(function(y){return covers(y,r2,c2);}))z.reads.push(A(r2,c2));});});}
    return z;});});
  var hide=rows.filter(g.hiddenRow).map(function(r){return "row "+(r+1);}).concat(cols.filter(g.hiddenCol).map(function(c){return "column "+colName(c);}));
  if(finding.more)k.story.after=(k.story.after?k.story.after+" ":"")+"The same thing repeats in "+finding.more+" more cell"+(finding.more>1?"s":"")+", up to "+A(finding.r2,finding.c2)+". Repair "+(finding.more>1?"those":"that one")+" too.";
  return {kind:f.kind,cell:A(f.r,f.c),shows:g.text(f.x),formula:hasF(f.x)?"="+clean(f.x.f):"",
    rows:rows,cols:cols,head:head,colNames:cols.map(colName),grid:grid,hidden:hide,
    found:k.found,ask:k.ask,askNote:k.askNote,options:turn(k.options.map(opt),(f.r+f.c)%k.options.length),solved2:k.solved2,mark:k.mark,
    causes:turn([{t:k.cause.t,ok:true,why:""}].concat(usable.map(opt)),(f.r*3+f.c+1)%4),hints:k.hints,story:k.story};
}

var api={build:build,KINDS:Object.keys(KINDS),differ:differ,copyTo:copyTo,calc:calc};
if(inNode){module.exports=api;return;}

/* ---- the page ---- */
var XL=root.XL,book=null,cases=[],fine={},redraw=null,S=null,K=null,view=null;
var $=function(s){return document.getElementById("own-"+s);};
function esc(s){return String(s).replace(/[&<>"']/g,function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];});}
function idOf(sheet,f){return JSON.stringify([book.title,sheet.name,f.kind,f.addr,f.formula,f.text]);}

/* Used by scanner.js while it writes its list. */
api.start=function(X,title,wb,again){book={X:X,title:title,wb:wb};cases=[];redraw=again;};
api.isFine=function(sheet,f){return !!fine[idOf(sheet,f)];};
api.line=function(sheet,f){
  var k=null,ok=api.isFine(sheet,f);
  /* A sheet this file did not expect must never stop the scan itself. It only loses the button. */
  try{k=build(book.X,book.wb.Sheets[sheet.name],f);}catch(e){k=null;}
  if(!k)return "";
  var i=cases.push({k:k,f:f,sheet:sheet})-1;
  if(ok)return "<p class='ownfine'>You marked this as fine. <button class='btn' type='button' data-own='undo' data-i='"+i+"' aria-label='Undo for "+esc(f.addr)+"'>Undo</button></p>";
  return "<button class='btn ownopen' type='button' data-own='ask' data-i='"+i+"' aria-expanded='false' aria-label='Open "+esc(f.addr)+" as a case'>Open as a case</button><div class='owngate' hidden></div>";
};
api.wire=function(box){
  box.addEventListener("click",function(e){
    var b=e.target.closest("button[data-own]");if(!b)return;
    var i=+b.dataset.i,one=cases[i],what=b.dataset.own;if(!one)return;
    if(what==="ask"){
      var gate=b.nextElementSibling,open=gate.hidden;
      if(open)gate.innerHTML="<h4>Is this really a mistake?</h4><p><b>"+esc(one.k.cell)+"</b> on sheet <b>"+esc(one.sheet.name)+"</b> shows <b>"+(esc(one.k.shows)||"nothing")+"</b>"+(one.k.formula?" from <code>"+esc(one.k.formula)+"</code>":"")+".</p><p>"+esc(one.f.text)+"</p>"+
        "<p>The scanner can be wrong. You know this sheet, so you decide.</p><div class='row'><button class='btn go' type='button' data-own='yes' data-i='"+i+"'>Yes, open the case</button><button class='btn' type='button' data-own='no' data-i='"+i+"'>No, it is fine</button></div>";
      gate.hidden=!open;b.setAttribute("aria-expanded",String(open));
      if(open){var y=gate.querySelector("button");y.focus({preventScroll:true});gate.scrollIntoView({block:"nearest"});}
    }else if(what==="yes"){
      var asked=b.closest(".owngate");asked.hidden=true;asked.previousElementSibling.setAttribute("aria-expanded","false");   // closed again on the way back
      play(one);
    }
    else{
      var id=idOf(one.sheet,one.f);if(what==="no")fine[id]=1;else delete fine[id];
      redraw();
      var next=box.querySelectorAll("button[data-own='ask'],button[data-own='undo']")[i];if(next)next.focus();
    }
  });
};

function fresh(){return {step:1,score:100,sel:null,tried:[],missed:[]};}
function say(kind,text){var n=$("note");n.dataset.k=kind;n.firstElementChild.textContent=kind==="bad"?"No":kind==="good"?"Yes":"Lab";$("noteText").textContent=text;}
function lose(n){S.score=Math.max(10,S.score-n);}
function glide(el,block){el.scrollIntoView({behavior:XL.reduced()?"auto":"smooth",block:block});}
var OPENING="One cell in this window deserves a second look. Tap any cell to inspect it. Looking is free. Flagging the wrong cell costs points.";

function frame(){
  view=document.createElement("div");view.className="view";view.id="v-own-case";view.hidden=true;
  document.getElementById("more-views").appendChild(view);
  view.addEventListener("click",function(e){
    var b=e.target.closest("button");if(!b||b.disabled||!K)return;
    if(b.dataset.a){S.sel=b.dataset.a;look();draw();var t=[].filter.call(view.querySelectorAll("button[data-a]"),function(x){return x.dataset.a===S.sel;})[0];if(t)t.focus({preventScroll:true});}
    else if(b.id==="own-flagBtn")flag();
    else if(b.dataset.opt)answer(+b.dataset.opt);
    else if(b.dataset.cause)name(+b.dataset.cause);
    else if(b.id==="own-hintBtn"&&S.step<4){lose(15);$("hintOut").textContent=K.hints[S.step-1];draw();}
    else if(b.id==="own-againBtn"){S=fresh();$("hintOut").textContent="";$("copyMsg").textContent="";say("lab",OPENING);draw();view.querySelector(".lab").scrollIntoView({block:"start"});var first=view.querySelector("button[data-a][tabindex='0']");if(first)first.focus({preventScroll:true});}
    else if(b.id==="own-cardBtn")saveCard();
    else if(b.id==="own-copyBtn")XL.copy("Excel Crime Lab, a case from my own sheet: "+K.kind+". Solved with "+S.score+"/100. Rank: "+XL.rank(S.score)+".",$("copyMsg"),"scanner");
  });
  /* The sheet is one Tab stop. Arrow keys, Home and End move inside it. */
  view.addEventListener("keydown",function(e){
    var b=e.target.closest("button[data-a]");if(!b||!K||e.ctrlKey||e.metaKey||e.altKey)return;
    var all=[].slice.call(view.querySelectorAll("button[data-a]")),w=K.cols.length,i=all.indexOf(b),c=i%w,to=
      e.key==="ArrowRight"?(c<w-1?i+1:i):e.key==="ArrowLeft"?(c?i-1:i):e.key==="ArrowDown"?i+w:e.key==="ArrowUp"?i-w:e.key==="Home"?i-c:e.key==="End"?i-c+w-1:null;
    if(to===null)return;
    e.preventDefault();if(!all[to])return;
    b.tabIndex=-1;all[to].tabIndex=0;all[to].focus();
  });
}
function focusOn(s){var e=$(s);if(e)e.focus({preventScroll:true});}
function nextButton(box){var b=$(box).querySelector("button:not([disabled])");if(b)b.focus({preventScroll:true});}

/* The card to share. It takes three things only: the kind of mistake, the score and the rank. The small grid is a drawing, not the sheet. */
var LINK="rahulgxc-bot.github.io/excel-crime-lab";
function drawCard(cv,kind,score,rank){
  var x=cv.getContext("2d"),D="'Big Shoulders Display','Arial Narrow',Impact,sans-serif",M="'IBM Plex Mono',Menlo,Consolas,monospace";
  var INK="#14213a",TAG="#f2c230",PAPER="#f8fafb",MUTE="#a9b7cc",i,j;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,1200,630);x.fillStyle=INK;x.fillRect(0,0,1200,630);
  x.textBaseline="alphabetic";x.textAlign="left";
  /* the drawn sheet, running off the right edge */
  for(i=0;i<9;i++)for(j=0;j<4;j++){
    var gx=772+j*118,gy=-14+i*72,hot=i===5&&j===2;
    x.fillStyle=hot?"#c2302a":(i+j)%2?"#1a2947":"#1d2e50";x.fillRect(gx,gy,115,69);
    x.fillStyle=hot?PAPER:"#33476f";var w=hot?66:[58,40,70,50,62][(i*2+j)%5];x.fillRect(gx+115-16-w,gy+30,w,10);
  }
  x.strokeStyle=TAG;x.lineWidth=7;x.strokeRect(772+2*118-5,-14+5*72-5,125,79);
  /* brand */
  x.fillStyle=TAG;x.fillRect(64,56,58,46);x.fillStyle="#231a00";x.font="800 38px "+D;x.fillText("XL",75,93);
  x.fillStyle=PAPER;x.fillText("CRIME LAB",138,93);
  /* the kind of mistake, as large as fits on two lines */
  x.fillStyle=MUTE;x.font="600 21px "+M;x.fillText("THE MISTAKE I FOUND",64,176);
  var words=kind.toUpperCase().split(" "),size=100,lines=[words.join(" ")],wide=function(list){return Math.max.apply(null,list.map(function(t){return x.measureText(t).width;}));};
  x.font="900 100px "+D;
  if(wide(lines)>560)lines=words.slice(1).map(function(q,k){return [words.slice(0,k+1).join(" "),words.slice(k+1).join(" ")];}).sort(function(p,q){return wide(p)-wide(q);})[0]||lines;   // the most even break
  while(wide(lines)>660&&size>40){size-=4;x.font="900 "+size+"px "+D;}
  x.fillStyle=PAPER;lines.forEach(function(t,k){x.fillText(t,64,196+size*0.86+k*size*0.96);});
  /* stamp */
  x.save();x.translate(70,494);x.rotate(-0.05);x.font="900 58px "+D;var sw=x.measureText("CASE CLOSED").width;
  x.strokeStyle=TAG;x.lineWidth=6;x.strokeRect(0,-60,sw+44,78);x.fillStyle=TAG;x.fillText("CASE CLOSED",22,0);x.restore();
  /* score and rank */
  var sx=70+sw+44+38;x.fillStyle=PAPER;x.font="900 82px "+D;x.fillText(String(score),sx,494);
  var nw=x.measureText(String(score)).width;x.fillStyle=MUTE;x.font="600 21px "+M;x.fillText("OF 100",sx+nw+12,464);
  x.fillStyle=TAG;x.font="800 32px "+D;x.fillText(rank.toUpperCase(),sx+nw+12,495);
  /* link */
  x.fillStyle=PAPER;x.font="600 23px "+M;x.fillText(LINK,64,582);
}
function showCard(){
  var run=S,k=K,cv=$("card"),rank=XL.rank(S.score);
  cv.setAttribute("aria-label","Card to share: "+K.kind+". Case closed with "+S.score+" of 100. Rank: "+rank+".");
  var go=function(){if(S===run&&S.step>3&&document.contains(cv))drawCard(cv,k.kind,run.score,rank);};
  go();
  if(document.fonts&&document.fonts.load)Promise.all(["900 80px 'Big Shoulders Display'","800 38px 'Big Shoulders Display'","600 21px 'IBM Plex Mono'"].map(function(f){return document.fonts.load(f);})).then(go,go);
}
function saveCard(){
  $("card").toBlob(function(blob){
    if(!blob){$("copyMsg").textContent="The browser could not make the picture.";return;}
    var a=document.createElement("a"),u=URL.createObjectURL(blob);
    a.href=u;a.download="excel-crime-lab-case-closed.png";document.body.appendChild(a);a.click();a.remove();
    setTimeout(function(){URL.revokeObjectURL(u);},4000);
    $("copyMsg").textContent="Card saved to your downloads.";
  },"image/png");
}
function play(one){
  if(!view)frame();
  K=one.k;S=fresh();
  /* Other cells the scanner listed in this sheet: flagging one of those is no mistake, only another case. */
  K.others={};one.sheet.findings.forEach(function(f){if(f.r!==undefined&&!api.isFine(one.sheet,f))K.others[f.addr]=1;});
  var st=K.story,shown=K.colNames[0]+(K.rows[0]+1)+" to "+K.colNames[K.cols.length-1]+(K.rows[K.rows.length-1]+1);
  view.innerHTML=
  "<section class='hero'><div class='wrap'><div><p class='caseno'>Your own evidence</p><h1 id='own-title' tabindex='-1'>Your own <span>case</span></h1><p class='lede'>This is a piece of your own sheet. Something in it is wrong. <strong>Find the cell, work out the clue and name the cause.</strong></p></div>"+
  "<aside class='tagcard' aria-label='Evidence tag'><h2>Evidence tag</h2><dl><dt>Item</dt><dd>Your own file</dd><dt>Sheet</dt><dd class='ownname'>"+esc(one.sheet.name)+"</dd><dt>Cells</dt><dd>"+shown+"</dd><dt>Error</dt><dd id='own-tagError'>Not known yet</dd></dl></aside></div></section>"+
  "<main class='lab'><div class='wrap'><section class='exhibit' aria-labelledby='own-exh'>"+
    "<div class='exhead'><h2 id='own-exh'>Exhibit: your sheet</h2><small>A copy. Your file is not changed</small></div>"+
    "<div class='tools'><button class='btn go' id='own-flagBtn' type='button' disabled>Flag selected cell</button><a class='btn' href='#scanner'>Back to the scan</a></div>"+
    "<div class='fbar' aria-label='Formula bar'><div class='addr' id='own-addr'>&nbsp;</div><div class='fx'>fx</div><div id='own-fval'>Select a cell</div></div>"+
    "<div class='note' id='own-note' role='status' aria-live='polite'><i>Lab</i><span id='own-noteText'></span></div>"+
    "<div class='gridwrap'><table class='sheet own' aria-label='A window of your sheet' aria-describedby='own-keys'><thead id='own-thead'></thead><tbody id='own-tbody'></tbody></table></div>"+
    "<div class='ask' id='own-ask' hidden><h3 id='own-askHead' tabindex='-1'>What does the evidence say?</h3><p class='ownq'>"+esc(K.ask)+"</p><p>"+esc(K.askNote)+"</p><div class='numrow' id='own-opts'></div></div>"+
    "<div class='verdict' id='own-verdict' hidden><h3 id='own-verdictHead' tabindex='-1'>Your verdict: what happened?</h3><p>"+esc(K.cell)+" is the cell. What went wrong in it?</p><div class='choices' id='own-choices'></div></div>"+
    "<p class='sr' id='own-keys'>Use the arrow keys to move between cells and Enter to inspect one.</p><p class='recon'>A small window of your sheet, with the values saved in the file. It stays in this browser tab."+(K.hidden.length?" Hidden in the file: "+K.hidden.join(", ")+".":"")+"</p></section>"+
  "<aside class='panel' aria-label='Investigation'><h2>Your investigation</h2><p class='rule'>Lab rule: a finding is a reason to look, not proof of a mistake.</p>"+
    "<ol class='steps' id='own-steps'><li>Flag the suspicious cell.</li><li>Work out the clue.</li><li>Name the cause.</li></ol>"+
    "<button class='btn' id='own-hintBtn' type='button'>Ask the lab for a hint (−15)</button><div class='hintout' id='own-hintOut' role='status' aria-live='polite'></div>"+
    "<div class='scorebox'><div><span>Score</span><b id='own-score'>100</b></div></div></aside></div></main>"+
  "<section class='closed' id='own-closed' hidden aria-labelledby='own-cc'><div class='wrap'><div><div class='stamp' id='own-cc' tabindex='-1'>Case closed</div>"+
    "<p class='rank'>Final score <span id='own-finalScore'>0</span> of 100<b id='own-rankName'></b></p>"+
    "<button class='btn go' id='own-copyBtn' type='button'>Copy my result</button><button class='btn' id='own-againBtn' type='button'>Play again</button><a class='btn' href='#scanner'>Back to the scan</a>"+
    "<p class='rank' id='own-copyMsg' role='status' aria-live='polite' style='margin-top:12px'></p>"+
    "<div class='owncard'><canvas id='own-card' width='1200' height='630' role='img'></canvas>"+
    "<button class='btn' id='own-cardBtn' type='button'>Save this card (PNG)</button><p>It shows the type of mistake, your score and your rank. Nothing from your sheet is on it.</p></div></div>"+
    "<div class='file'><h3>What is wrong</h3><p>"+esc(st.wrong)+"</p><h3>Why it is easy to miss</h3><p>"+esc(st.easy)+"</p>"+
    "<h3>How to repair it</h3><p>"+esc(st.fix)+"</p>"+(st.code?"<p class='owncode'><code>"+esc(st.code)+"</code></p>":"")+(st.after?"<p>"+esc(st.after)+"</p>":"")+
    "<h3>The check that catches it</h3><ol>"+st.check.map(function(t){return "<li>"+esc(t)+"</li>";}).join("")+"</ol></div></div></section>";
  say("lab",OPENING);draw();
  location.hash="own-case";
  setTimeout(function(){focusOn("title");},0);
}
function cellAt(a){for(var i=0;i<K.grid.length;i++)for(var j=0;j<K.grid[i].length;j++)if(K.grid[i][j].a===a)return K.grid[i][j];return null;}
function look(){
  var z=cellAt(S.sel);if(S.step>3)return;
  say("lab",z.a+(z.k==="formula"?" holds a formula."+(z.reads.length?" The cells it reads in this window are yellow.":""):z.k==="number"?" holds a typed number.":z.k==="text"?" holds text.":z.k==="error"?" holds an error code.":" is empty."));
}
function flag(){
  var z=cellAt(S.sel);if(!z||S.step!==1)return;
  if(z.hit){S.step=2;say("good",(z.a!==K.cell?z.a+" has the same problem as "+K.cell+", so that counts. ":"")+K.found);draw();glide($("ask"),"nearest");focusOn("askHead");return;}
  if(K.others[z.a]){say("lab",z.a+" is on the scanner's list too, but for another reason. That is a case of its own. This one is about a different cell. No points lost.");return;}
  if(z.k==="empty"||z.k==="text"){say("lab",z.a+(z.k==="empty"?" is empty.":" is a label.")+" Flag a cell that holds a number or a formula.");return;}
  lose(5);say("bad",(z.passed?"The error in "+z.a+" comes from another cell. Find the one where it starts.":z.a+" is not the cell this case is about.")+" (−5)");draw();
}
function answer(i){
  var o=K.options[i];if(S.step!==2||!o)return;
  if(o.ok){S.step=3;say("good",K.solved2);draw();glide($("verdict"),"nearest");focusOn("verdictHead");}
  else{S.missed.push(i);lose(5);say("bad",o.why+" (−5)");draw();nextButton("opts");}
}
function name(i){
  var c=K.causes[i];if(S.step!==3||!c)return;
  if(c.ok){S.step=4;say("good","Correct. The case file below says how to repair the cell.");draw();var run=S;setTimeout(function(){if(S===run&&!view.hidden){glide($("closed"),"start");focusOn("cc");}},1200);}
  else{S.tried.push(i);lose(10);say("bad",c.why+" (−10)");draw();nextButton("choices");}
}
function draw(){
  var sel=S.sel?cellAt(S.sel):null,li=$("steps").children,last=K.rows.length-1;
  for(var n=0;n<3;n++)li[n].dataset.s=S.step>n+1?"done":S.step===n+1?"now":"todo";
  $("score").textContent=S.score;
  var gapC=function(j){return j>0&&K.cols[j]-K.cols[j-1]>1;},wide=K.cols.length+1+K.cols.filter(function(c,j){return gapC(j);}).length;
  $("thead").innerHTML="<tr><th class='rn'></th>"+K.colNames.map(function(c,j){return (gapC(j)?"<th class='gapc' title='Columns not shown' aria-label='Columns not shown'>⋯</th>":"")+"<th scope='col'>"+c+"</th>";}).join("")+"</tr>";
  $("tbody").innerHTML=K.grid.map(function(row,i){
    var from=i?K.rows[i-1]+2:0,to=K.rows[i],gap=i&&to>=from;
    return (gap?"<tr class='gapr'><td colspan='"+wide+"'>⋮ "+(from===to?"row "+from+" is":"rows "+from+" to "+to+" are")+" not shown</td></tr>":"")+
      "<tr"+(K.rows[i]===K.head?" class='ownhead'":"")+"><th class='rn' scope='row'>"+(K.rows[i]+1)+"</th>"+row.map(function(z,j){
        var cls=(z.k==="text"||z.k==="formula"&&z.s&&isNaN(parseFloat(z.s.replace(/[^\d.-]/g,"")))?"txt ":"")+
          (sel&&sel.reads.indexOf(z.a)>=0?"inrange ":"")+(S.step>2&&K.mark.indexOf(z.a)>=0?"outrange ":"")+(S.step>1&&z.a===K.cell?"flag origin ":"")+(S.sel===z.a?"sel":"");
        return (gapC(j)?"<td class='gapc'></td>":"")+"<td class='"+cls+"'><button type='button' data-a='"+z.a+"' tabindex='"+(z.a===(S.sel||K.grid[0][0].a)?0:-1)+"'"+(S.sel===z.a?" aria-current='true'":"")+" aria-label='"+esc(z.a+", "+(z.s||"empty"))+"'>"+esc(z.s)+"</button></td>";
      }).join("")+"</tr>";}).join("");
  $("addr").textContent=S.sel||"\u00a0";
  $("fval").textContent=!sel?"Select a cell":sel.f||sel.s;
  $("flagBtn").hidden=S.step>1;$("flagBtn").disabled=!sel;
  $("ask").hidden=S.step!==2;$("verdict").hidden=S.step!==3;$("hintBtn").hidden=S.step>3;
  var buttons=function(list,key,out){return list.map(function(o,i){var no=out.indexOf(i)>=0;return "<button class='btn' type='button' data-"+key+"='"+i+"'"+(no?" data-x='no' disabled":"")+">"+esc(o.t)+"</button>";}).join("");};
  $("opts").innerHTML=buttons(K.options,"opt",S.missed);
  $("choices").innerHTML=buttons(K.causes,"cause",S.tried);
  $("closed").hidden=S.step<4;
  if(S.step>3){$("finalScore").textContent=S.score;$("rankName").textContent=XL.rank(S.score);showCard();}
  $("tagError").textContent=S.step>3?K.kind:"Not known yet";
}
/* The case lives in memory only, so after a reload there is nothing to show. Go back to the scanner. */
if(location.hash==="#own-case")location.replace("#scanner");
root.OwnCase=api;
})(typeof window==="object"?window:this);
