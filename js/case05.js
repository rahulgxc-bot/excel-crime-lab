/* Case 05: divide by the sum. Reconstruction: the rates are invented. */
(function(){
"use strict";
var OLD=[4.0,6.0,5.0,8.0,7.0,9.0,6.0,10.0],NEW=[6.0,5.0,8.0,7.0,9.0,6.0,10.0,8.0];
var bad=function(i){return (NEW[i]-OLD[i])/(OLD[i]+NEW[i]);},good=function(i){return (NEW[i]-OLD[i])/((OLD[i]+NEW[i])/2);};
var f2=function(n){return (n<0?"−":"")+Math.abs(n).toFixed(2);},f1=function(n){return n.toFixed(1);};
var swing=function(fn){var s=0;for(var i=0;i<OLD.length;i++)s+=Math.abs(fn(i));return s/OLD.length;};
var TOKENS=[{id:"top",t:"(C2 − B2)",why:"The top is right: the new rate minus the old rate."},
            {id:"div",t:"÷",why:"Dividing is right. Look at what it divides by."},
            {id:"bot",t:"(B2 + C2)",ok:true}];
XL.makeCase({
  n:"05",key:"c5",color:"#ff7eb6",plain:"Divide by the sum",
  title:"Divide by <span>the sum</span>",
  lede:"A bank builds a new model to measure how risky one of its trading books is. The model lives in a chain of spreadsheets. It says the risk has fallen by about half, so the book is allowed to grow. <strong>Find why the model was so calm.</strong>",
  tag:[["Bank","JPMorgan Chase, Chief Investment Office"],["When","2012"],["Item","Value-at-risk model, built in Excel"],["Error","Divided by a sum where an average was meant"],["Trading loss","About US$6 billion"]],
  exTitle:"Exhibit E: how much did the rate move?",exSmall:"Relative change = change ÷ average of old and new",
  tools:"<div class='meter' aria-label='Swing the model reports'><span>Average swing the model reports</span><div class='bar'><i id='c5-bar'></i></div><b id='c5-meterVal'></b></div>",
  opening:"Column D is supposed to show how far each rate moved, compared with the average of the old and new rate. Start by checking row 2 by hand.",
  body:"<div class='gridwrap'><table class='sheet' aria-label='Rate changes, reconstruction'><thead><tr><th class='rn'></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr class='names'><th class='rn' style='background:var(--grid-soft);color:var(--grid)'>1</th><th>Day</th><th>Old rate</th><th>New rate</th><th>Relative change</th></tr></thead><tbody id='c5-tbody'></tbody></table></div>"+
       "<div class='ask' id='c5-pad'><h3>Check row 2 by hand</h3><p class='work'>Change: 6.0 − 4.0 = <b>2.0</b><br>Average of the two rates: (4.0 + 6.0) ÷ 2 = <b>5.0</b><br>Relative change: 2.0 ÷ 5.0 = <b>?</b></p><div class='numrow' id='c5-nums'></div></div>"+
       "<div class='ask' id='c5-formula' hidden><h3>The formula in D2. Tap the part that is wrong.</h3><div class='tokens' id='c5-tokens'></div></div>",
  recon:"Reconstruction. The rates are invented. The real model handled hazard rates and correlations across many linked sheets.",
  rule:"Model rule: relative change = (new − old) ÷ the average of new and old.",
  steps:["Work out row 2 by hand. What should D2 show?","Tap the part of the formula that is wrong.","Choose what it should divide by."],
  hints:["The pad has done two of the three steps. Divide the change by the average: 2.0 ÷ 5.0.",
         "The sheet gave 0.20 where you got 0.40, exactly half. Which part of the formula is twice as big as it should be?",
         "The average of two numbers is their sum divided by two. Excel has a function for it."],
  verdictTitle:"Your verdict: what should it divide by?",
  verdictLead:"The formula divides the change by B2 + C2. The model rule asks for something else.",
  causes:[
   {id:"x2",t:"(B2 + C2) × 2",why:"That makes the divisor four times too big, and the result even smaller."},
   {id:"avg",t:"AVERAGE(B2, C2)",ok:true},
   {id:"old",t:"B2 only",why:"The model rule uses the average of both rates, not the old rate alone."},
   {id:"diff",t:"C2 − B2",why:"Then every result would be exactly 1."}
  ],
  solved:"Correct. The sum of two numbers is twice their average, so every result came out at half its true size. Watch column D and the meter.",revealMs:2200,
  story:"<h3>What really happened</h3><p>In early 2012 the bank's Chief Investment Office switched to a new model for value at risk, the number that says how much a trading book could lose on a bad day. The model ran through a series of Excel sheets that had to be filled in by hand, by copying and pasting from one sheet to the next.</p>"+
        "<p>One calculation, after subtracting the old rate from the new one, divided by their sum instead of their average. The bank's own review said this probably muted volatility by a factor of two and lowered the risk figure. The book kept growing. Its trades went on to lose about US$6 billion, in the episode that became known as the London Whale.</p>"+
        "<h3>Why nobody saw it</h3><p>Every answer was a plausible small number with the right sign. A result that is exactly half of the truth does not look wrong unless someone works one row by hand.</p>"+
        "<h3>The check that catches it</h3><ol><li>Test one row of every new formula with a calculator before trusting the column.</li><li>Use the named function. AVERAGE(B2, C2) says what you mean; B2 + C2 only looks close.</li><li>Be suspicious of good news. A model that halves your risk overnight deserves a second reader.</li></ol>",
  sources:"<a href='https://baselinescenario.com/2013/02/09/the-importance-of-excel'>The Baseline Scenario, The importance of Excel</a> · <a href='https://www.accountingweb.co.uk/tech/excel/excel-errors-jp-morgans-whale-sized-classic'>AccountingWEB</a> · <a href='https://www.bloomberg.com/news/articles/2013-01-16/jpmorgan-halves-dimon-pay-says-ceo-responsible-for-lapses-1-'>Bloomberg, 16 January 2013</a>",
  fresh:function(){return {wrongNums:[],wrongTok:[]};},
  init:function(a){
    a.$("nums").addEventListener("click",function(e){
      var b=e.target.closest("button");if(!b||a.S.step!==1)return;var n=b.dataset.n;
      if(n==="0.40")a.pass("Right, 0.40. But the sheet shows 0.20 in D2, exactly half. Now look inside the formula.");
      else{a.x.wrongNums.push(n);a.miss(n==="0.20"?"0.20 is what the sheet shows. Work it out from the pad: 2.0 ÷ 5.0.":"Not quite. 2.0 ÷ 5.0.");}
    });
    a.$("tokens").addEventListener("click",function(e){
      var b=e.target.closest("button");if(!b||a.S.step!==2)return;
      var t=TOKENS.filter(function(x){return x.id===b.dataset.id;})[0];
      if(t.ok)a.pass("That is it. B2 + C2 is the sum of the two rates: 10.0 where the average is 5.0.");
      else{a.x.wrongTok.push(t.id);a.miss(t.why);}
    });
  },
  draw:function(a){
    var S=a.S,x=a.x,fixed=S.step>=4,fn=fixed?good:bad,h="";
    for(var i=0;i<OLD.length;i++){
      var r=i+2;
      h+="<tr><th class='rn' scope='row'>"+r+"</th><td class='plain'>Day "+(i+1)+"</td><td class='plain num'>"+f1(OLD[i])+"</td><td class='plain num'>"+f1(NEW[i])+"</td>"+
         "<td class='plain num "+(fixed?"fixedcell":(S.step>=2&&i===0?"flagcell":""))+"' style='--i:"+i+"'>"+f2(fn(i))+"</td></tr>";
    }
    a.$("tbody").innerHTML=h;
    var sw=swing(fn),full=swing(good);
    a.$("bar").style.width=Math.round(sw/full*100)+"%";
    a.$("meterVal").textContent=f2(sw)+(fixed?"":" · looks calm");
    a.$("pad").hidden=S.step!==1;
    a.$("nums").innerHTML=["0.20","0.40","0.50","2.00"].map(function(n){var no=x.wrongNums.indexOf(n)>-1;return "<button class='btn' type='button' data-n='"+n+"'"+(no?" data-x='no' disabled":"")+">"+n+"</button>";}).join("");
    a.$("formula").hidden=S.step<2;
    a.$("tokens").innerHTML="<span class='eq'>=</span>"+(fixed?"<span class='tok ok'>(C2 − B2)</span><span class='tok ok'>÷</span><span class='tok ok'>AVERAGE(B2, C2)</span>":
      TOKENS.map(function(t){var no=x.wrongTok.indexOf(t.id)>-1,hit=S.step>2&&t.ok;
        return "<button type='button' class='tok"+(hit?" hit":"")+"' data-id='"+t.id+"'"+(no||S.step!==2?" disabled":"")+(no?" data-x='no'":"")+">"+t.t+"</button>";}).join(""));
    var fh=a.$("formula").querySelector("h3");fh.textContent=fixed?"The formula in D2, repaired.":S.step>2?"The formula in D2. The divisor is the problem.":"The formula in D2. Tap the part that is wrong.";
  }
});
})();
