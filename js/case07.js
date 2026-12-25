/* Case 07: the $60 million gap. Not a reconstruction: labels, row numbers, formulas and values come from a workbook
   in the public Enron collection (revision 12, dated 01-28-02). Columns with miles, pipe sizes and capacity are left out,
   and long labels are shortened. */
(function(){
"use strict";
/* row, label, cost (column L), interest and overheads (column R). A string is a formula. */
var ROWS=[
 [13,"36 inch loop, 96.83 miles",120974947.82,46444703.16],
 [14,"Bloomfield, 7,000 hp",15000000],[15,"Bloomfield modifications",1000000],[16,"Bloomfield compressors",3000000],
 [17,"Blanco Hub modifications",2000000],[18,"Bisti station modifications",2600000],[19,"Bisti station, 10,000 hp",14000000],
 [20,"Standing Rock, 9,500 hp",25000000],[21,"Gallup station modifications",6000000],[22,"Gallup station, 10,000 hp",14000000],
 [24,"Total San Juan Expansion","SUM(L13:L21)","SUM(R13:R23)"],
 [26,"Junction to Station 4",47839410.4,15668305.1],[27,"Station 4 to Station 3",93172428,30515719.5],[28,"Station 3 to Station 2",64414294.96,21096890.99],
 [29,"Station 2 to Station 1",36615129.6,11992142.4],[30,"Station 1 to Needles",17980644,5888998.5],
 [31,"New station, 25,000 hp",29700000],[32,"New station, 15,000 hp",20000000],[33,"New station, 25,000 hp",29700000],
 [35,"Total Mainline Expansion","SUM(L26:L34)","SUM(R26:R34)"],
 [37,"Mainline to Phoenix",142333027.5,45801580.5],[38,"Panda lateral",49462960.1,15943139.1],[39,"Red Hawk lateral",27720290,8920158],[40,"Station, 25,000 hp",25000000],
 [42,"Total Sun Devil Pipeline","SUM(L37:L41)","SUM(R37:R41)"],
 [44,"Subtotal","L24+L35+L42","R35+R42"],
 [45,"Subtotal with interest","L44+R44"]
];
var FIX={L24:"SUM(L13:L22)",R44:"R24+R35+R42"},TOT=[24,35,42,44,45],BAD=["L24","R44"];
var at={};ROWS.forEach(function(r){at["L"+r[0]]=r[2];if(r[3]!==undefined)at["R"+r[0]]=r[3];});
var form=function(k,fixed){var v=at[k];return typeof v!=="string"?"":fixed&&FIX[k]?FIX[k]:v;};
var parts=function(k,fixed){                                             // the cells a total really adds
  var f=form(k,fixed),m=/^SUM\(([LR])(\d+):[LR](\d+)\)$/.exec(f),out=[];
  if(m){for(var r=+m[2];r<=+m[3];r++)if(at[m[1]+r]!==undefined)out.push(m[1]+r);return out;}
  return f?f.split("+"):[];
};
var val=function(k,fixed){var v=at[k];return typeof v==="string"?parts(k,fixed).reduce(function(s,c){return s+val(c,fixed);},0):v;};
var fmt=function(n){return XL.fmt(Math.round(n));};
XL.makeCase({
  n:"07",key:"c7",color:"#c6e24d",plain:"The $60 million gap",fbar:true,
  title:"The <span>$60 million</span> gap",
  lede:"January 2002. Enron has collapsed, but its pipeline company is still planning a line across the desert to Phoenix. This is the cost estimate, revision 12. <strong>It is the real sheet, and two of its totals leave something out.</strong>",
  tag:[["Company","Transwestern Pipeline, part of Enron"],["Project","Sun Devil: San Juan Basin to Phoenix"],["Item","Facilities cost estimate, revision 12"],["Dated","28 January 2002"],["Error","Two totals that miss $60.4 million"]],
  exTitle:"Exhibit G: the estimate itself",exSmall:"US dollars",
  tools:"<button class='btn go' id='c7-flagBtn' type='button' disabled>Flag selected cell</button>",
  opening:"Tap a total. The lab colours every cell it really adds up.",
  body:"<div class='gridwrap'><table class='sheet est' aria-label='Cost estimate from the real workbook'><thead><tr><th class='rn'></th><th>Item</th><th>L</th><th>R</th></tr><tr class='names'><th class='rn'></th><th>Facility</th><th>Cost</th><th>Interest, overheads</th></tr></thead><tbody id='c7-tbody'></tbody></table></div>",
  recon:"Not a reconstruction. Row numbers, formulas and amounts are from the real file. Some columns are left out and long labels are shortened.",
  rule:"Estimate rule: every cost on the sheet is in exactly one total.",
  steps:["Flag a total that leaves something out.","Flag the other one.","Name the cause."],
  hints:["Tap each bold total and look at the coloured cells. Does the colour reach the last line above it? Do the two subtotals side by side add the same parts?",
         "There are two kinds of total here. Three of them add a list with SUM. Row 44 adds the section totals one by one. The two mistakes are one of each kind.",
         "Look at what each broken formula covers, and at what stands just outside it. Every amount on the sheet is correct."],
  verdictLead:"One total stops a line early and misses $14,000,000. The other skips a whole section and misses $46,444,703. Together: $60,444,703.",
  causes:[
   {id:"typed",t:"Two costs were typed in wrong",why:"Every cost is what the engineers wrote. The totals just never pick two of them up."},
   {id:"cover",t:"Two formulas do not cover everything they should",ok:true},
   {id:"round",t:"Rounding differences added up",why:"Rounding moves a total by a dollar or two. This is sixty million."},
   {id:"twice",t:"Interest was counted twice",why:"The interest column is short, not double. One section's interest is missing from it."}
  ],
  solved:"Correct. Watch both formulas reach their missing parts, and the bottom line rise from $929 million to $990 million.",revealMs:2600,
  story:"<h3>What really happened</h3><p>When Enron was investigated, its email became public, attachments included. That is how thousands of its working spreadsheets can still be opened today. This one is among them.</p>"+
        "<p>The total for the San Juan section stops at row 21. The last item, a 10,000 horsepower unit at Gallup for $14,000,000, sits in row 22. In the real file a total for miles, further left, does run to the end of the list. Lower down, the cost subtotal adds three sections, and the interest subtotal beside it adds only two. The bottom line reads $929,340,066. With both parts included it is $989,784,770.</p>"+
        "<p>This was a draft. Nothing in the file says whether anyone noticed, or whether a decision was based on it. An earlier estimate for the same project had a total that stopped one row short in the same section, by $5,000,000. Two researchers, Thomas Schmitz and Dietmar Jannach, listed that one in 2016 and found that a later version corrected it.</p>"+
        "<p>The scanner on this site flagged the $14 million while it was being tested on the Enron files. Reading the rest of the sheet by hand turned up the $46 million. The scanner now looks for that kind of mistake too.</p>"+
        "<h3>Why nobody saw it</h3><p>Row 22 is the last line of the list, right above the total, so the eye takes it as included. And a bottom line of $929 million looks no less likely than one of $990 million.</p>"+
        "<h3>The check that catches it</h3><ol><li>Leave an empty row above every total and include it in the range. New lines then fall inside.</li><li>Put side by side the formulas that should match. L44 has three parts and R44 has two.</li><li>Add the whole column once more in a separate cell and compare it with the bottom line.</li></ol>",
  sources:"<a href='https://github.com/SheetJS/enron_xls'>Enron spreadsheet collection, SheetJS</a> (file with MD5 80477ed5468405b27a1358f607cda9e3) · <a href='https://web-ainf.aau.at/pub/jannach/files/Conference_VL_HCC_2016.pdf'>Schmitz and Jannach, Finding Errors in the Enron Spreadsheet Corpus, 2016</a> · <a href='https://www.ogj.com/pipelines-transportation/article/17261585/transwestern-cites-interest-in-sun-devil-line-from-san-juan-basin'>Oil &amp; Gas Journal on the project, September 2001</a>",
  fresh:function(){return {sel:null,found:[],shown:false};},
  init:function(a){
    var isTot=function(k){return typeof at[k]==="string";};
    a.$("tbody").addEventListener("click",function(e){
      var b=e.target.closest("button");if(!b)return;a.x.sel=b.dataset.k;a.render();
      var k=a.x.sel;if(!isTot(k)||a.S.step>2)return;
      var p=parts(k);a.say("lab","Traced: "+k+" adds "+(form(k).charAt(0)==="S"?"rows "+p[0].slice(1)+" to "+form(k).match(/(\d+)\)$/)[1]:p.join(", "))+".");
    });
    a.$("flagBtn").addEventListener("click",function(){
      var k=a.x.sel,x=a.x;if(!k||a.S.step>2)return;
      if(!isTot(k)){a.say("lab","That is a single amount, and it is right. Flag one of the totals.");return;}
      if(x.found.indexOf(k)>-1){a.say("lab","You already have that one. There is one more.");return;}
      if(BAD.indexOf(k)>-1){
        x.found.push(k);
        a.pass((k==="L24"?"L24 stops at row 21. The Gallup unit in row 22, $14,000,000, is in no total at all.":"L44 beside it adds three sections. R44 adds only two and skips R24, $46,444,703.")+(a.S.step===1?" One more to find.":" Now name the cause."));
        return;
      }
      a.miss(k==="L44"||k==="L45"?k+" adds every part it should. Its value is wrong only because something above it is wrong.":k+" covers its whole section. This one is fine.");
    });
  },
  draw:function(a){
    var x=a.x,S=a.S,fixed=S.step>=4,on={},off={};
    if(x.sel&&typeof at[x.sel]==="string")parts(x.sel,fixed).forEach(function(k){on[k]=1;});
    if(!fixed){if(x.found.indexOf("L24")>-1)off.L22=1;if(x.found.indexOf("R44")>-1)off.R24=1;}
    var cell=function(r,c){
      var k=c+r[0];if(at[k]===undefined)return "<td class='plain'></td>";
      var changed=fixed&&val(k,true)!==val(k,false),bad=!fixed&&x.found.indexOf(k)>-1,t=fmt(val(k,fixed));
      return "<td class='"+(on[k]?"inrange ":"")+(off[k]?"outrange ":"")+(bad?"flag origin ":"")+(changed?(x.shown?"fixed still ":"fixed "):"")+(x.sel===k?"sel":"")+"'><button type='button' data-k='"+k+"' aria-label='"+k+", "+r[1]+", "+t+"'>"+t+"</button></td>";
    };
    a.$("tbody").innerHTML=ROWS.map(function(r){
      return "<tr class='"+(TOT.indexOf(r[0])>-1?"avgrow":"")+"'><th class='rn' scope='row'>"+r[0]+"</th><td class='plain lab7'>"+r[1]+"</td>"+cell(r,"L")+cell(r,"R")+"</tr>";}).join("");
    if(fixed)x.shown=true;                                               // the reveal plays once
    var k=x.sel;
    a.$("addr").innerHTML=k||"&nbsp;";
    a.$("fval").textContent=!k?"Select a cell":form(k,fixed)?"="+form(k,fixed):Math.round(at[k]);
    var fb=a.$("flagBtn");fb.hidden=S.step>2;fb.disabled=!k;
  }
});
XL.c7check={before:Math.round(val("L45",false)),after:Math.round(val("L45",true))};
})();
