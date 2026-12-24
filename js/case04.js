/* Case 04: five countries missing. Reconstruction: the growth figures are invented. */
(function(){
"use strict";
var C=["United States","United Kingdom","Sweden","Spain","Portugal","Norway","New Zealand","Netherlands","Japan","Italy","Ireland","Greece","Germany","France","Finland","Denmark","Canada","Belgium","Austria","Australia"];
var LOW=[4.0,2.6,3.6,2.9,4.5,3.4,2.5,4.1,7.3,5.4,4.4,4.0,3.9,4.9,3.8,3.5,2.0,4.2,5.2,3.2];
var MID=[3.4,2.2,2.9,3.1,2.5,5.1,2.9,2.6,4.0,2.1,4.5,0.3,0.9,2.7,2.4,1.7,3.6,2.0,3.0,4.9];
var HIGH=[-2.0,2.4,0.4,-0.9,1.1,0.6,-1.4,1.3,0.7,1.0,2.4,2.9,-0.6,-1.9,-1.2,2.4,3.0,2.6,2.9,3.8];
var DATA={B:LOW,C:MID,D:HIGH},NAME={B:"Low debt",C:"Middle debt",D:"High debt"};
var END={B:21,C:21,D:16},LAST=21,AVG=22;
var avg=function(col,end){var a=DATA[col].slice(0,end-1);return a.reduce(function(x,y){return x+y;},0)/a.length;};
var f1=function(n){return (Math.round(n*10)/10).toFixed(1);};
XL.makeCase({
  n:"04",key:"c4",color:"#5cc8ff",plain:"Five countries missing",fbar:true,
  title:"Five countries <span>missing</span>",
  lede:"In 2010 two economists published a number that politicians around the world went on to quote: when a country's debt passes 90% of its income, growth turns negative. Three years later a student opened their spreadsheet. <strong>Find what he found.</strong>",
  tag:[["Paper","Growth in a Time of Debt, 2010"],["Authors","Carmen Reinhart, Kenneth Rogoff"],["Found by","Thomas Herndon, a graduate student, 2013"],["Item","The authors' working spreadsheet"],["Error","An average that left out 5 of 20 countries"]],
  exTitle:"Exhibit D: growth by debt level",exSmall:"Average yearly growth, percent",
  tools:"<button class='btn go' id='c4-flagBtn' type='button' disabled>Flag selected cell</button>",
  opening:"Row 22 holds three averages. Tap one and the lab traces which cells it really covers.",
  body:"<div class='gridwrap'><table class='sheet' aria-label='Growth table, reconstruction'><thead id='c4-thead'></thead><tbody id='c4-tbody'></tbody></table></div>",
  recon:"Reconstruction. The growth figures are invented. In the real file the range was L30:L44 and should have been L30:L49.",
  rule:"Method rule: every average must cover all 20 countries.",
  steps:["Flag the average that does not cover every country.","Flag the last cell that range should reach.","Name the cause."],
  hints:["Tap each of the three averages in row 22. The traced range is drawn in colour. One of them stops before the bottom of the table.",
         "The data ends at Australia. Select Australia's cell in the same column as the broken average.",
         "Compare the formula in D22 with the formulas in B22 and C22. Only one number in it is different."],
  verdictLead:"B22 and C22 average rows 2 to 21. D22 averages rows 2 to 16.",
  causes:[
   {id:"nodata",t:"Five countries had no data",why:"Rows 17 to 21 all hold numbers in the High debt column."},
   {id:"range",t:"The range in the formula stops five rows short",ok:true},
   {id:"neg",t:"AVERAGE cannot handle negative numbers",why:"AVERAGE handles negative numbers. The broken range itself includes several."},
   {id:"order",t:"The countries are in the wrong order",why:"Order does not change an average, as long as every row is inside the range."}
  ],
  solved:"Correct. One number in one formula was too small. Watch the range stretch to the last row and the average change.",revealMs:2200,
  story:"<h3>What really happened</h3><p>The paper reported that in countries with public debt above 90% of national income, average growth was −0.1%. The figure was used for years in arguments about government spending.</p>"+
        "<p>In 2013 Thomas Herndon, a graduate student, could not reproduce the result for a class exercise. The authors sent him their spreadsheet. With his professors Michael Ash and Robert Pollin he found three problems. One was a formula that averaged rows 30 to 44 when the data ran to row 49, which left out Australia, Austria, Belgium, Canada and Denmark. With all three problems corrected, they calculated average growth of 2.2%.</p>"+
        "<p>The authors accepted that the formula was wrong. Economists still argue about the wider question of debt and growth, and the formula was only one of the three problems.</p>"+
        "<h3>Why nobody saw it</h3><p>An average of fifteen numbers looks exactly like an average of twenty. The cell shows one tidy figure and no hint of how far its range reaches.</p>"+
        "<h3>The check that catches it</h3><ol><li>Click every total and average and look at the coloured outline of its range. It should end where the data ends.</li><li>Add a count beside it. If COUNT says 15 and you have 20 countries, stop.</li><li>Share the working file. This error was found because someone else was allowed to look.</li></ol>",
  sources:"<a href='https://peri.umass.edu/publication/does-high-public-debt-consistently-stifle-economic-growth-a-critique-of-reinhart-and-rogoff/'>Herndon, Ash and Pollin, PERI, 2013</a> · <a href='https://blogs.lse.ac.uk/politicsandpolicy/public-debt-gdp-growth-and-austerity-why-reinhart-and-rogoff-are-wrong'>Robert Pollin, LSE blog</a> · <a href='https://www.newstatesman.com/business/economics/2013/04/statistic-cited-defend-austerity-partially-based-excel-error'>New Statesman, April 2013</a>",
  fresh:function(){return {sel:null,origin:false};},
  init:function(a){
    a.$("tbody").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;a.x.sel={c:b.dataset.c,r:+b.dataset.r};a.render();
      var s=a.x.sel;if(s.r===AVG&&s.c!=="A"&&a.S.step<4)a.say("lab","Traced: "+s.c+"22 averages "+s.c+"2 to "+s.c+END[s.c]+". The table runs from row 2 to row 21.");});
    a.$("flagBtn").addEventListener("click",function(){
      var s=a.x.sel,S=a.S;if(!s)return;
      if(S.step===1){
        if(s.r!==AVG||s.c==="A"){a.say("lab","Flag one of the three averages in row 22.");return;}
        if(s.c==="D")a.pass("D22 stops at row 16. Rows 17 to 21 hold five more countries, and none of them is in this average. Now flag the cell where the range should end.");
        else a.miss(s.c+"22 covers rows 2 to 21, all 20 countries. This one is fine.");
      }else if(S.step===2){
        if(s.c==="D"&&s.r===LAST){a.x.origin=true;a.pass("D21, Australia. The range should read D2:D21. Now name the cause.");}
        else if(s.c!=="D")a.miss("The broken range is in column D. Flag a cell in that column.");
        else if(s.r===AVG)a.miss("That is the average itself. Flag the last data cell it should include.");
        else a.miss("The data continues below row "+s.r+". The range must reach the last country.");
      }
    });
  },
  draw:function(a){
    var x=a.x,S=a.S,fixed=S.step>=4,end=function(c){return fixed?LAST:END[c];};
    a.$("thead").innerHTML="<tr><th class='rn'></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr class='names'><th class='rn' style='background:var(--grid-soft);color:var(--grid)'>1</th><th>Country</th><th>Low debt</th><th>Middle debt</th><th>High debt</th></tr>";
    var trace=x.sel&&x.sel.r===AVG&&x.sel.c!=="A"?x.sel.c:(fixed?"D":null),h="";
    var cell=function(c,r,txt,cls){return "<td class='"+cls+(x.sel&&x.sel.c===c&&x.sel.r===r?" sel":"")+"'><button type='button' data-c='"+c+"' data-r='"+r+"' aria-label='"+c+r+", "+txt+"'>"+txt+"</button></td>";};
    C.forEach(function(name,i){
      var r=i+2;
      h+="<tr><th class='rn' scope='row'>"+r+"</th>"+cell("A",r,name,"txt")+["B","C","D"].map(function(c){
        var cls=(trace===c&&r<=end(c)?"inrange ":"")+(trace===c&&r>end(c)?"outrange ":"")+(c==="D"&&r===LAST&&x.origin&&!fixed?"flag origin ":"")+(fixed&&c==="D"&&r>END.D?"grown ":"");
        return cell(c,r,f1(DATA[c][i]),cls);}).join("")+"</tr>";
    });
    h+="<tr class='avgrow'><th class='rn' scope='row'>22</th>"+cell("A",AVG,"Average","txt")+["B","C","D"].map(function(c){
      var v=f1(avg(c,end(c)));
      return cell(c,AVG,v,(c==="D"&&S.step>=2&&!fixed?"flag ":"")+(c==="D"&&fixed?"fixed ":""));}).join("")+"</tr>";
    a.$("tbody").innerHTML=h;
    var s=x.sel;
    a.$("addr").innerHTML=s?s.c+s.r:"&nbsp;";
    a.$("fval").textContent=!s?"Select a cell":s.c==="A"?(s.r===AVG?"Average":C[s.r-2]):s.r===AVG?"=AVERAGE("+s.c+"2:"+s.c+end(s.c)+")":DATA[s.c][s.r-2];
    var fb=a.$("flagBtn");fb.hidden=S.step>2;fb.disabled=!s;
    if(fixed)a.$("fval").textContent=s&&s.c==="D"&&s.r===AVG?"=AVERAGE(D2:D21)":a.$("fval").textContent;
  }
});
XL.c4check={broken:f1(avg("D",16)),fixed:f1(avg("D",21))};
})();
