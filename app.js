var D={
 retail:{t:"Quarterly sales by region",u:"$K",n:["North","South","East","West","Central","Metro","Harbor","Uptown"],w:"A misread sales chart sends stock and budget to the wrong region."},
 health:{t:"Average ER wait by hospital",u:"min",n:["St. Mary","Riverside","Northgate","City General","Lakeview","Hillcrest","Eastside","Unity"],w:"A misread wait-time chart can send patients to the slowest hospital."},
 energy:{t:"Daily power use by site",u:"MWh",n:["Plant A","Plant B","Hub C","Depot D","Site E","Grid F","Mill G","Port H"],w:"A wrong load reading can mean an outage or wasted capacity."},
 infra:{t:"p95 latency by service",u:"ms",n:["auth","search","billing","feed","upload","chat","maps","cache"],w:"A misread latency chart makes engineers fix the wrong service."}
};
var PAL=["#0ea5e9","#14b8a6","#6366f1","#10b981","#06b6d4","#8b5cf6","#3b82f6","#0d9488"];
var W=520,H=320,L=48,R=16,T=44,B=44,PH=H-B-T,hard=0,tasks=[],hist=[],KEY="vtf_timeline";
function $(i){return document.getElementById(i)}
function rng(s){return function(){s|=0;s=s+0x6D2B79F5|0;var t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function store(v){try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}}
function restore(){try{var v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v:[]}catch(e){return[]}}
function li(parent,time,text){var l=document.createElement("li"),s=document.createElement("span");if(time){var t=document.createElement("time");t.dateTime=time;t.textContent=new Date(time).toLocaleString();l.appendChild(t)}s.textContent=text;l.appendChild(s);parent.appendChild(l)}
function log(a,d){hist.unshift({t:new Date().toISOString(),a:a,d:d});hist=hist.slice(0,100);store(hist);showHist();if(online){try{fetch("/api/log",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({a:a,d:d})}).catch(function(){})}catch(e){}}}
function showHist(){var u=$("hist");u.innerHTML="";if(!hist.length)li(u,null,"Nothing yet. Press Generate.");hist.forEach(function(h){li(u,h.t,h.a+": "+h.d)})}
Object.keys(D).forEach(function(k){var o=document.createElement("option");o.value=k;o.textContent=D[k].t;$("dom").appendChild(o)});

function solve(type,names,v,p){
 if(type==="max")return names[v.indexOf(Math.max.apply(0,v))];
 if(type==="min")return names[v.indexOf(Math.min.apply(0,v))];
 if(type==="diff")return v[p[0]]-v[p[1]];
 if(type==="sum")return v[p[0]]+v[p[1]];
 return v.filter(function(x){return x>p.t}).length;
}
function build(r,dk,h,id){
 var d=D[dk],n=5+Math.floor(r()*3),sep=h?3:8,names=d.n.slice().sort(function(){return r()-.5}).slice(0,n),v;
 for(var k=0;k<400;k++){v=names.map(function(){return 12+Math.floor(r()*80)});var s=v.slice().sort(function(a,b){return a-b}),ok=1;
  for(var i=1;i<n;i++)if(s[i]-s[i-1]<sep)ok=0;if(ok)break}
 var type=["max","min","diff","sum","count"][Math.floor(r()*5)],p=null,q,tol=0,a,b;
 var idx=names.map(function(_,i){return i}).sort(function(x,y){return v[y]-v[x]});
 if(type==="max")q="Which category has the highest value?";
 if(type==="min")q="Which category has the lowest value?";
 if(type==="diff"){a=idx[0];b=idx[1+Math.floor(r()*(n-1))];p=[a,b];q="By how many "+d.u+" does "+names[a]+" exceed "+names[b]+"?";tol=1.2}
 if(type==="sum"){a=Math.floor(r()*n);b=(a+1+Math.floor(r()*(n-1)))%n;p=[a,b];q="What is the combined value of "+names[a]+" and "+names[b]+"?";tol=1.2}
 if(type==="count"){var s2=v.slice().sort(function(x,y){return x-y}),m=1+Math.floor(r()*(n-1));p={t:(s2[m-1]+s2[m])/2};q="How many categories are above "+p.t+" "+d.u+"?"}
 return{id:id,domain:dk,title:d.t,unit:d.u,names:names,values:v,type:type,p:p,question:q,answer:solve(type,names,v,p),tol:tol,hard:h}
}
function bx(i,n){var sl=(W-L-R)/n,bw=sl*.62;return{x:L+sl*i+(sl-bw)/2,w:bw}}
function draw(c,t,k){
 k=k==null?1:k;var x=c.getContext("2d"),n=t.names.length;x.fillStyle="#fff";x.fillRect(0,0,W,H);
 x.font="600 15px -apple-system,Segoe UI,sans-serif";x.fillStyle="#111";x.fillText(t.title,L,24);
 x.font="11px -apple-system,Segoe UI,sans-serif";x.textAlign="right";
 for(var g=0;g<=100;g+=20){var y=H-B-g/100*PH;x.fillStyle="#e3ece6";x.fillRect(L,y,W-L-R,1);x.fillStyle="#666";x.fillText(g,L-6,y+4)}
 x.textAlign="center";
 t.values.forEach(function(v,i){var b=bx(i,n),y=H-B-v*k/100*PH;x.fillStyle=t.hard?"#0ea5e9":PAL[i%8];x.fillRect(b.x,y,b.w,H-B-y);
  x.fillStyle="#444";x.fillText(t.names[i],b.x+b.w/2,H-B+16);if(!t.hard&&k===1){x.fillStyle="#111";x.fillText(v,b.x+b.w/2,y-6)}});
 x.textAlign="left";x.fillStyle="#666";x.fillText(t.unit,6,T-4);
}
function measure(c,n){
 var x=c.getContext("2d",{willReadFrequently:true}),out=[];
 for(var i=0;i<n;i++){var b=bx(i,n),cx=Math.round(b.x+b.w/2),d=x.getImageData(cx,0,1,H).data,y=H-B-1;
  var sat=function(y){var o=y*4;return Math.max(d[o],d[o+1],d[o+2])-Math.min(d[o],d[o+1],d[o+2])>50};
  while(y>0&&sat(y-1))y--;out.push((H-B-y)/PH*100)}
 return out;
}
function verify(c,t){
 var a=solve(t.type,t.names,measure(c,t.names.length),t.p);
 return typeof t.answer==="string"?a===t.answer:Math.abs(a-t.answer)<=(t.type==="count"?0:t.tol);
}
function fmt(t){return typeof t.answer==="string"||t.type==="count"?String(t.answer):t.answer+" "+t.unit}
var calm=window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches;
function countTo(id,val,dec,suf){var el=$(id);if(calm){el.textContent=val.toFixed(dec)+suf;return}(function f(now){var p=Math.min(1,(now-s)/800);el.textContent=(val*(1-Math.pow(1-p,3))).toFixed(dec)+suf;if(p<1)requestAnimationFrame(f)})(s=performance.now());var s}
function grow(c,t,i){if(calm)return;draw(c,t,0);setTimeout(function(){var s=performance.now();(function f(now){var p=Math.min(1,(now-s)/800);draw(c,t,1-Math.pow(1-p,3));if(p<1)requestAnimationFrame(f)})(s)},i*90)}
function cmp(got,want){got=String(got).trim().toLowerCase().replace(/[.\s]+$/,"");if(typeof want==="string")return got===want.toLowerCase();return Math.abs(parseFloat(got.replace(/,/g,""))-want)<=1}
function askGemini(c,t,btn,out){
 if(!online){out.textContent="Backend is off. In the terminal: set GEMINI_API_KEY, run npm start, open localhost:3000.";return}
 btn.disabled=true;out.className="gres";out.textContent="Asking Gemini…";draw(c,t);
 fetch("/api/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image:c.toDataURL("image/png").split(",")[1],question:t.question})})
 .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Request failed");return j})})
 .then(function(j){var ok=cmp(j.answer,t.answer);out.className="gres "+(ok?"ok":"bad");out.textContent="Gemini: "+j.answer+" · "+(ok?"✓ matches":"✗ differs")+" ("+j.model+")";log("Asked Gemini",t.type+" "+(t.hard?"hard":"easy")+": "+(ok?"correct":"wrong"))})
 .catch(function(e){out.className="gres bad";out.textContent=String(e.message).slice(0,140)})
 .then(function(){btn.disabled=false})}
function ring(){var r=$("rg");r.classList.add("on");setTimeout(function(){r.classList.remove("on")},1100)}
function lightSteps(){var s=document.querySelectorAll(".step");s.forEach(function(e,i){e.classList.remove("on");setTimeout(function(){e.classList.add("on")},i*260)})}
function run(){
 var seed=Math.min(999999,Math.max(1,parseInt($("seed").value,10)||1)),dk=$("dom").value,n=+$("n").value,r=rng(seed);
 ring();tasks=[];$("grid").innerHTML="";$("why").textContent="Why it matters: "+D[dk].w;var pass=0,types={},maxe=0;
 for(var i=0;i<n;i++){
  var t=build(r,dk,hard,i+1),card=document.createElement("article"),c=document.createElement("canvas");
  c.width=W;c.height=H;c.setAttribute("role","img");c.setAttribute("aria-label","Bar chart: "+t.title+", categories "+t.names.join(", "));
  draw(c,t);t.ok=verify(c,t);var mm=measure(c,t.names.length),er=0;mm.forEach(function(v,i){er=Math.max(er,Math.abs(v-t.values[i]))});maxe=Math.max(maxe,er);t.er=er;pass+=t.ok;types[t.type]=1;tasks.push(t);
  card.className="panel card";card.style.animationDelay=i*70+"ms";card.appendChild(c);
  var q=document.createElement("p");q.className="q";q.textContent=t.question;card.appendChild(q);
  var row=document.createElement("div");row.className="row";
  var g1=document.createElement("span");g1.className="tag";g1.textContent=t.type+" · "+(t.hard?"hard":"easy");
  var g2=document.createElement("span");g2.className="tag "+(t.ok?"ok":"bad");g2.textContent=t.ok?"✓ double-checked":"mismatch";
  row.appendChild(g1);row.appendChild(g2);card.appendChild(row);var px=document.createElement("p");px.className="pix";px.textContent="Pixel check: max error "+t.er.toFixed(2)+" units";card.appendChild(px);
  var a=document.createElement("button");a.type="button";a.className="ans";a.setAttribute("aria-expanded","false");
  a.appendChild(document.createTextNode("Correct answer: "));var iv=document.createElement("i");iv.textContent=fmt(t);a.appendChild(iv);
  a.onclick=function(){this.setAttribute("aria-expanded",this.getAttribute("aria-expanded")==="true"?"false":"true")};
  card.appendChild(a);var ab=document.createElement("button");ab.type="button";ab.className="btn ghost ask";ab.textContent="Ask Gemini";var gr=document.createElement("p");gr.className="gres";gr.setAttribute("aria-live","polite");(function(c,t,ab,gr){ab.onclick=function(){askGemini(c,t,ab,gr)}})(c,t,ab,gr);card.appendChild(ab);card.appendChild(gr);$("grid").appendChild(card);grow(c,t,i);
 }
 countTo("s1",n,0,"");countTo("s2",pass,0,"");countTo("s3",pass/n*100,0,"%");countTo("s4",Object.keys(types).length,0,"");countTo("s5",maxe,2,"");
 lightSteps();log("Generated",n+" "+(hard?"hard":"easy")+" tasks, "+D[dk].t+", seed "+seed+", "+pass+"/"+n+" double-checked");
}
function tests(){
 var out=[];
 function t(name,fn){var ok=false;try{ok=!!fn()}catch(e){}out.push([name,ok])}
 t("Same seed gives the same tasks",function(){return JSON.stringify(build(rng(5),"retail",0,1))===JSON.stringify(build(rng(5),"retail",0,1))});
 t("Solver gets known answers right",function(){var v=[10,40,25],n=["a","b","c"];return solve("max",n,v)==="b"&&solve("min",n,v)==="a"&&solve("diff",n,v,[1,0])===30&&solve("sum",n,v,[0,2])===35&&solve("count",n,v,{t:20})===2});
 t("Hard tasks keep a gap between bars",function(){var r=rng(9);for(var i=0;i<30;i++){var s=build(r,"infra",1,i).values.slice().sort(function(a,b){return a-b});for(var k=1;k<s.length;k++)if(s[k]-s[k-1]<3)return false}return true});
 t("Picture checker agrees with the data (40 charts)",function(){var r=rng(3);for(var i=0;i<40;i++){var k=build(r,"health",i%2,i),c=document.createElement("canvas");c.width=W;c.height=H;draw(c,k);if(!verify(c,k))return false}return true});
 return out;
}
$("rt").onclick=function(){var u=$("tl");u.innerHTML="";var r=tests(),p=0;r.forEach(function(x,i){setTimeout(function(){li(u,null,(x[1]?"✓ ":"✗ ")+x[0])},i*250);p+=x[1]});log("Ran tests",p+"/"+r.length+" passed")};
$("go").onclick=run;
$("n").oninput=function(){$("nv").textContent=this.value};
$("diff").onclick=function(e){var b=e.target.closest("button");if(!b)return;hard=+b.dataset.v;[].forEach.call(this.children,function(x){x.setAttribute("aria-pressed",x===b)});run()};
$("dom").onchange=run;
function setTheme(m){document.documentElement.dataset.theme=m;$("th").textContent=m==="dark"?"Light mode":"Dark mode"}
$("th").onclick=function(){setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark")};
$("exp").onclick=function(){
 var s=tasks.map(function(t){return JSON.stringify({id:"task_"+String(t.id).padStart(3,"0"),domain:t.domain,question:t.question,reference_answer:t.answer,type:t.type,hard:t.hard,data:{names:t.names,values:t.values},verified:t.ok})}).join("\n"),o=$("out");
 o.style.display="block";o.value=s;o.select();try{navigator.clipboard.writeText(s)}catch(e){}log("Exported",tasks.length+" tasks as JSONL");
};
$("clr").onclick=function(){hist=[];store(hist);showHist()};
$("impb").onclick=function(){
 var t=$("res");t.innerHTML="";$("bars").innerHTML="";
 try{var j=JSON.parse($("imp").value),rows=j.rows;if(!Array.isArray(rows))throw 0;var A=0,Bt=0;
  var hd=document.createElement("tr");["Type","Level","Correct"].forEach(function(x){var th=document.createElement("th");th.textContent=x;hd.appendChild(th)});t.appendChild(hd);
  rows.forEach(function(r){var tr=document.createElement("tr");[r.type,r.level,r.correct+"/"+r.total].forEach(function(x){var td=document.createElement("td");td.textContent=String(x);tr.appendChild(td)});A+=+r.correct||0;Bt+=+r.total||0;t.appendChild(tr)});
  rows.forEach(function(r){var d=document.createElement("div"),a=document.createElement("span"),k=document.createElement("div"),f=document.createElement("div"),p=document.createElement("span"),pc=Math.round((+r.correct||0)/Math.max(+r.total||1,1)*100);d.className="r";a.textContent=r.type+" · "+r.level;k.className="trk";f.className="fl";k.appendChild(f);p.textContent=pc+"%";d.appendChild(a);d.appendChild(k);d.appendChild(p);$("bars").appendChild(d);requestAnimationFrame(function(){requestAnimationFrame(function(){f.style.width=pc+"%"})})});
  log("Imported Gemini results",String(j.model||"model")+": "+A+"/"+Bt+" correct ("+Math.round(A/Math.max(Bt,1)*100)+"%)");
 }catch(e){var tr=document.createElement("tr"),td=document.createElement("td");td.textContent="Could not read that. Paste the contents of out/results.json.";tr.appendChild(td);t.appendChild(tr)}
};
setTheme("dark");
var opened=0;
function openDemo(){var s=$("demo");if(!opened){opened=1;s.classList.remove("locked");s.classList.add("lvl");var b=document.createElement("div");b.className="lvlbadge";b.textContent="Level up · Demo unlocked";document.body.appendChild(b);setTimeout(function(){b.remove()},2400);run();log("Demo","unlocked")}s.scrollIntoView({behavior:"smooth"})}
$("sd").onclick=openDemo;
$("nd").onclick=function(e){e.preventDefault();openDemo()};
var online=0;
function loadFile(f){if(!f)return;var r=new FileReader();r.onload=function(){$("imp").value=String(r.result).slice(0,200000);$("impb").click()};r.readAsText(f)}
$("fu").onchange=function(){loadFile(this.files[0])};
var dz=$("dz");["dragenter","dragover"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add("hot")})});
["dragleave","drop"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove("hot");if(ev==="drop")loadFile(e.dataTransfer.files[0])})});
fetch("/api/health").then(function(r){return r.json()}).then(function(j){if(j&&j.ok){online=1;$("be").textContent="Backend: connected";return fetch("/api/results")}}).then(function(r){return r&&r.ok?r.json():null}).then(function(j){if(j&&j.rows){$("imp").value=JSON.stringify(j);$("impb").click()}}).catch(function(){});
function tour(){openDemo();var q=function(f,ms){setTimeout(f,ms)};
 q(function(){document.querySelector('#diff button[data-v="0"]').click()},800);
 q(function(){document.querySelector('#diff button[data-v="1"]').click()},4200);
 q(function(){[].forEach.call(document.querySelectorAll(".ans"),function(b,i){setTimeout(function(){b.setAttribute("aria-expanded","true")},i*350)})},7600);
 q(function(){$("tests").scrollIntoView({behavior:"smooth"});$("rt").click()},10400);
 q(function(){$("timeline").scrollIntoView({behavior:"smooth"})},13200)}
$("pt").onclick=tour;
hist=restore();showHist();
