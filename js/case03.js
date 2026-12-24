/* Case 03: rows nobody could see. Reconstruction: contract ids, parties and types are invented. */
(function(){
"use strict";
var TYPES=["Data feed","Office lease","Software licence","Service agreement","Trading link","Equipment lease"];
var HIDDEN={6:1,7:1,8:1,13:1,14:1,15:1,16:1,20:1};      // sheet rows that arrive hidden, all marked N
var ROWS=[];for(var r=2;r<=23;r++)ROWS.push({r:r,id:"LC-"+(4100+r*37),party:"Counterparty "+("0"+(r-1)).slice(-2),type:TYPES[(r*5)%6],inc:HIDDEN[r]?"N":"Y"});
var WANTED=ROWS.filter(function(x){return x.inc==="Y";}).length,ALL=ROWS.length;
var api=XL.makeCase({
  n:"03",key:"c3",color:"#46d39a",plain:"Rows nobody could see",
  title:"Rows <span>nobody</span> could see",
  lede:"September 2008. A bank is buying what is left of a collapsed rival, and a list of contracts must reach the court before midnight. The list arrives as a spreadsheet. It goes out as a PDF. <strong>Find what the PDF contains that the buyer never chose.</strong>",
  tag:[["Buyer","Barclays Capital"],["Seller","Lehman Brothers"],["When","18 Sep 2008, late evening"],["Item","Contract list, Excel to PDF"],["Result","179 unwanted contracts in the deal"]],
  exTitle:"Exhibit C: the contract list",exSmall:"As it arrived from the buyer",
  tools:"<button class='btn go' id='c3-flagBtn' type='button' disabled>Flag: rows are hidden below this row</button><button class='btn' id='c3-unhideBtn' type='button' hidden>Unhide all rows</button>",
  opening:"This is the list as the lawyers received it. Tap a row to select it. Look closely at the row numbers on the left.",
  body:"<div class='statusbar' id='c3-status'></div><div class='gridwrap'><table class='sheet rowsheet' aria-label='Contract list, reconstruction'><tbody id='c3-tbody'></tbody></table></div>"+
       "<div class='ask' id='c3-ask' hidden><h3>How many contracts did the buyer want?</h3><p>Count the rows marked Y.</p><div class='numrow' id='c3-nums'></div></div>",
  recon:"Reconstruction. The real list had nearly 1,000 rows. These 22 contracts and their details are invented.",
  rule:"Deal rule: only contracts marked Y in the Include column are part of the purchase.",
  steps:["Find a place where rows are hidden. Flag the row just above the gap.","Unhide everything. How many contracts did the buyer want?","Name the cause."],
  hints:["Read the row numbers down the left side. They should count 1, 2, 3 without skipping. Select the last row before a jump.",
         "Press Unhide all rows. The rows that appear are all marked N. Count only the rows marked Y.",
         "Nothing was removed from the file and nothing was typed wrong. What happens to a hidden row when someone resizes every row in the sheet?"],
  verdictLead:"The PDF sent to the court listed all "+ALL+" contracts. The buyer wanted "+WANTED+".",
  causes:[
   {id:"del",t:"Someone deleted the wrong rows",why:"Nothing was deleted. All "+ALL+" rows are still in the file."},
   {id:"hid",t:"Hidden rows came back when the sheet was reformatted for the PDF",ok:true},
   {id:"typo",t:"The Include column had typing mistakes",why:"The Include column is right. Every unwanted contract is marked N."},
   {id:"sort",t:"The list was sorted in the wrong order",why:"Sorting changes the order of a list, not which contracts are in it."}
  ],
  solved:"Correct. The unwanted contracts were only hidden, never removed. One resize brought them all back into view, and the PDF printed everything it could see.",
  story:"<h3>What really happened</h3><p>After Lehman Brothers collapsed, Barclays agreed to buy part of the business. On the evening of 18 September 2008 it sent its law firm a spreadsheet of the contracts it would take over: nearly 1,000 rows. The contracts it did not want were marked N and their rows were hidden.</p>"+
        "<p>The list had to be on the court's website before midnight. A junior lawyer found the rows hard to read, resized every row in the sheet and converted it to a PDF. The hidden rows were now visible, and 179 contracts nobody had chosen became part of the purchase agreement. The mistake was found on 1 October, and the firm had to ask the court to take them out.</p>"+
        "<h3>Why nobody saw it</h3><p>Hiding a row changes how a sheet looks, not what it holds. The file looked short and correct on one screen and long and wrong on another, and it was the same file both times.</p>"+
        "<h3>The check that catches it</h3><ol><li>Never use hiding to mean no. Delete the rows from a copy, or filter and export only what is wanted.</li><li>Before a list leaves you, count it: rows marked Y in the source must equal rows in the output.</li><li>Unhide everything in any file you are about to convert, print or forward.</li></ol>",
  sources:"<a href='https://www.computerworld.com/?p=1561181'>Computerworld, October 2008</a> · <a href='https://www.finextra.com/newsarticle/19135/excel-error-leaves-barclays-with-unwanted-lehman-assets'>Finextra, Excel error leaves Barclays with unwanted Lehman assets</a> · <a href='https://www.abajournal.com/news/article/excel_error_by_a_cleary_gottlieb_associate_alters_lehman_asset_deal1'>ABA Journal</a>",
  fresh:function(){return {row:null,open:false,found:[],wrongNums:[]};},
  init:function(a){
    a.$("tbody").addEventListener("click",function(e){var tr=e.target.closest("tr[data-r]");if(!tr)return;a.x.row=+tr.dataset.r;a.render();});
    a.$("flagBtn").addEventListener("click",function(){
      var r=a.x.row;if(!r||a.S.step!==1)return;
      if(HIDDEN[r+1]&&!HIDDEN[r]){a.x.found.push(r);a.pass("Yes. After row "+r+" the numbers jump. Rows are hidden there, and that double line is the only sign. New tool unlocked: Unhide all rows.");}
      else a.miss("Row "+r+" is followed by row "+(r+1)+" as it should be. Nothing is hidden here.");
    });
    a.$("unhideBtn").addEventListener("click",function(){a.x.open=true;a.render();var t=a.$("tbody").parentNode;t.classList.add("reveal");setTimeout(function(){t.classList.remove("reveal");},900);a.say("lab","Eight rows have appeared. Each one is marked N. They were in the file all along.");});
    a.$("nums").addEventListener("click",function(e){
      var b=e.target.closest("button");if(!b||a.S.step!==2)return;var n=+b.dataset.n;
      if(n===WANTED)a.pass("Right. "+WANTED+" contracts are marked Y. The PDF listed "+ALL+", so "+(ALL-WANTED)+" contracts went into the deal that nobody chose.");
      else{a.x.wrongNums.push(n);a.miss(n===ALL?ALL+" is every row in the file, wanted or not.":n===ALL-WANTED?(ALL-WANTED)+" is the number of rows marked N. Those are the ones the buyer did not want.":"Count again. Only rows marked Y.");}
    });
  },
  draw:function(a){
    var x=a.x,S=a.S,h="<tr><th class='rn'>1</th><td class='hd'>Contract</td><td class='hd'>Counterparty</td><td class='hd labc'>Type</td><td class='hd'>Include</td></tr>";
    ROWS.forEach(function(o){
      if(HIDDEN[o.r]&&!x.open)return;
      var gap=!x.open&&HIDDEN[o.r+1]&&!HIDDEN[o.r];
      h+="<tr data-r='"+o.r+"' class='"+(x.row===o.r?"sel ":"")+(gap?"gap ":"")+(gap&&x.found.indexOf(o.r)>-1?"origin ":"")+(HIDDEN[o.r]?"was ":"")+"'>"+
        "<th class='rn' scope='row'><button type='button' aria-label='Row "+o.r+"'>"+o.r+"</button></th><td>"+o.id+"</td><td>"+o.party+"</td><td class='labc'>"+o.type+"</td><td class='"+(o.inc==="N"?"pos":"")+"'>"+o.inc+"</td></tr>";
    });
    a.$("tbody").innerHTML=h;
    var shown=x.open?ALL:WANTED;
    a.$("status").textContent="On screen: "+shown+" contracts · PDF sent to the court: "+ALL+" contracts";
    var fb=a.$("flagBtn");fb.hidden=S.step>1;fb.disabled=!x.row;
    a.$("unhideBtn").hidden=S.step<2||x.open;
    a.$("ask").hidden=!(S.step===2&&x.open);
    a.$("nums").innerHTML=[ALL-WANTED,WANTED,ALL,ALL+WANTED-6].map(function(n){var no=x.wrongNums.indexOf(n)>-1;return "<button class='btn' type='button' data-n='"+n+"'"+(no?" data-x='no' disabled":"")+">"+n+"</button>";}).join("");
  }
});
})();
