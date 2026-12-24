/* Case 06: one minus sign. Reconstruction: only the 1,300 line follows the real figure; the other lines are invented. */
(function(){
"use strict";
var LINES=[["Dividend income",655],["Interest income",412],["Fund expenses",-318],["Net realised gain or loss",-1300],["Foreign tax paid",-47],["Carried from last year",598]];
var BADI=3;
var fmt=XL.fmt;
var ledger=function(n){return n<0?"("+fmt(-n)+")":fmt(n);};            // accountants write negatives in brackets
var sheet=function(n){return (n<0?"−":"")+fmt(Math.abs(n));};
var total=function(fixed){return LINES.reduce(function(s,l,i){return s+(i===BADI&&!fixed?-l[1]:l[1]);},0);};
XL.makeCase({
  n:"06",key:"c6",color:"#b9a2ff",plain:"One minus sign",
  title:"One <span>minus</span> sign",
  lede:"November 1994. The largest investment fund in America tells its three million shareholders to expect a large year-end payout. The figure comes from a spreadsheet that an accountant filled in by copying numbers from the fund's ledger. <strong>Compare the copy with the ledger.</strong>",
  tag:[["Fund","Fidelity Magellan"],["When","November to December 1994"],["Item","Year-end payout estimate"],["Error","A loss typed without its minus sign"],["Effect","Estimate wrong by $2.6 billion; the promised $4.32 a share became nothing"]],
  exTitle:"Exhibit F: the ledger and the copy",exSmall:"Figures in $ millions",
  tools:"<button class='btn go' id='c6-flagBtn' type='button' disabled>Flag: this line does not match the ledger</button>",
  opening:"On the left, the fund's ledger. On the right, the accountant's spreadsheet. Tap a line in the spreadsheet to select it.",
  body:"<div class='twin'><div class='paper' aria-label='Ledger'><h3>Fund ledger</h3><table><tbody id='c6-ledger'></tbody></table></div>"+
       "<div class='copy'><h3>Estimate sheet</h3><table class='sheet' aria-label='Estimate sheet, reconstruction'><tbody id='c6-tbody'></tbody></table></div></div>"+
       "<div class='ask' id='c6-ask' hidden><h3>How far off is the total?</h3><p>The sheet shows 1,300 where the ledger shows (1,300).</p><div class='numrow' id='c6-nums'></div></div>",
  recon:"Reconstruction. The net loss of $1.3 billion is the real figure. The other lines are invented to give the sheet a total.",
  rule:"Copy rule: every line in the sheet must equal the same line in the ledger, sign included.",
  steps:["Flag the line in the sheet that does not match the ledger.","Work out how far off the total is.","Name the cause."],
  hints:["Accountants write a negative number in brackets: (318) means −318. Check that every bracket in the ledger has a minus sign in the sheet.",
         "The true figure is −1,300 and the sheet has +1,300. Count the distance from one to the other on a number line.",
         "The ledger was right the whole time and the SUM added up what it was given. Only one thing changed between the left side and the right side."],
  verdictLead:"The total was too high by 2,600, twice the size of the line that was copied wrong.",
  causes:[
   {id:"sum",t:"The SUM formula left out a row",why:"The SUM covers every line. It added up exactly what it was given."},
   {id:"sign",t:"A loss was typed in as a gain, without its minus sign",ok:true},
   {id:"ledger",t:"The ledger itself was wrong",why:"The fund's own records were correct at all times. Only the copy was wrong."},
   {id:"swap",t:"Two lines were swapped",why:"Every label sits beside its own number. One number has the wrong sign."}
  ],
  solved:"Correct. One missing character turned a loss of 1,300 into a gain of 1,300. Watch the total fall.",revealMs:2000,
  story:"<h3>What really happened</h3><p>In November 1994 Fidelity estimated that its Magellan fund would pay shareholders $4.32 a share at the end of the year. In December it announced that there would be no payout at all.</p>"+
        "<p>The fund's president explained it in a letter. To prepare the estimate, a tax accountant copied the fund's net realised result from its financial records, which were right, into a separate spreadsheet. The figure was a net loss of $1.3 billion. It was entered without its minus sign and treated as a gain, which put the estimate out by $2.6 billion.</p>"+
        "<h3>Why nobody saw it</h3><p>The number was the right size, in the right cell, beside the right label. A wrong sign does not look like a typing mistake, and its effect on the total is double what you would expect.</p>"+
        "<h3>The check that catches it</h3><ol><li>Do not retype numbers between systems. Link to the source or import it.</li><li>If you must copy by hand, a second person reads the source aloud while the first checks the copy, signs included.</li><li>Test the result against common sense. A year of losses should not end with a record payout.</li></ol>",
  sources:"<a href='https://catless.ncl.ac.uk/risks/16/72'>The RISKS Digest, volume 16 issue 72, January 1995</a> · <a href='https://www.deseret.com/1994/12/7/19146703/fidelity-says-calculation-error-means-no-dividend-for-investors'>Deseret News, 7 December 1994</a>",
  fresh:function(){return {sel:null,wrongNums:[]};},
  init:function(a){
    a.$("tbody").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;a.x.sel=+b.dataset.i;a.render();});
    a.$("flagBtn").addEventListener("click",function(){
      var i=a.x.sel;if(i===null||a.S.step!==1)return;
      if(i===LINES.length){a.say("lab","The total is wrong because one of the lines above it is wrong. Flag that line.");return;}
      if(i===BADI)a.pass("Found it. The ledger says (1,300): a loss. The sheet says 1,300: a gain. Now work out what that does to the total.");
      else a.miss(LINES[i][0]+" matches. "+(LINES[i][1]<0?"The ledger writes "+ledger(LINES[i][1])+" in brackets, which means "+sheet(LINES[i][1])+".":"Both sides show "+fmt(LINES[i][1])+"."));
    });
    a.$("nums").addEventListener("click",function(e){
      var b=e.target.closest("button");if(!b||a.S.step!==2)return;var n=+b.dataset.n;
      if(n===2600)a.pass("Right, 2,600. Going from −1,300 to +1,300 is a move of 1,300 up to zero and 1,300 more past it. A wrong sign always costs double.");
      else{a.x.wrongNums.push(n);a.miss(n===1300?"1,300 would be right if the line had been left out. It was put in with the opposite sign.":n===650?"Halving has nothing to do with it. Think of a number line from −1,300 to +1,300.":"The total is wrong. One of its lines has the wrong sign.");}
    });
  },
  draw:function(a){
    var S=a.S,x=a.x,fixed=S.step>=4;
    a.$("ledger").innerHTML=LINES.map(function(l,i){return "<tr class='"+(S.step>1&&i===BADI?"mark":"")+"'><td>"+l[0]+"</td><td class='num'>"+ledger(l[1])+"</td></tr>";}).join("")+
      "<tr class='tot'><td>Available to pay out</td><td class='num'>"+ledger(total(true))+"</td></tr>";
    var row=function(i,label,val,cls,f){return "<tr><th class='rn' scope='row'>"+(i+2)+"</th><td class='txt "+(x.sel===i?"sel":"")+"'><button type='button' data-i='"+i+"'>"+label+"</button></td>"+
      "<td class='"+cls+(x.sel===i?" sel":"")+"'><button type='button' data-i='"+i+"' aria-label='"+label+", "+val+"'>"+val+"</button></td></tr>";};
    a.$("tbody").innerHTML="<tr><th class='rn'>1</th><td class='hdc'>Line</td><td class='hdc'>$ millions</td></tr>"+
      LINES.map(function(l,i){var v=i===BADI&&!fixed?-l[1]:l[1];
        return row(i,l[0],sheet(v),i===BADI?(fixed?"fixed":S.step>1?"flag origin":""):"");}).join("")+
      row(LINES.length,"Available to pay out",sheet(total(fixed)),fixed?"fixed totcell":"totcell");
    var fb=a.$("flagBtn");fb.hidden=S.step>1;fb.disabled=x.sel===null;
    a.$("ask").hidden=S.step!==2;
    a.$("nums").innerHTML=[650,1300,2600,0].map(function(n){var no=x.wrongNums.indexOf(n)>-1;return "<button class='btn' type='button' data-n='"+n+"'"+(no?" data-x='no' disabled":"")+">"+fmt(n)+"</button>";}).join("");
  }
});
})();
