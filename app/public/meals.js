// The Meals page: targets, meals for each day, a shopping list, and plans to keep, import and export.
// Entries: 'meal-me' the person, 'mw-<date>' measurements, 'md-<date>' a day's meals, 'ms-<week or month>' things bought,
// and k 'mealown' for own meals and 'mealplan' for saved plans. app.js hands over what it shares in P.
const mealsPage=P=>{
const{$,esc,docs,put,del,nid,draw,toast,drafts,off,plus,days,wd,dd,mi,nice,full,pad,MN,DN,DAY}=P;
let tab='plan',span='week',open=null,imp=null,M=null; // open: the saved plan being edited. M: what the dialog shows.
const LB=.45359237,IN=2.54,r1=n=>Math.round(n*10)/10,int=n=>Math.round(n).toLocaleString('en-GB'),plural=(n,w)=>n+' '+w+(n==1?'':'s');
const btn=(a,t,c='btn q',x='')=>`<button type="button" class="${c}" data-a="${a}"${x}${off()}>${t}</button>`;
const kinds=k=>[...docs].filter(([,d])=>d.k==k).sort((a,b)=>(a[1].at||0)-(b[1].at||0));

// ---- the person
const NONE={sex:'',age:0,h:0,act:1.375,goal:0,aim:0,style:'balanced',diet:'all',avoid:'',not:'',meals:4,twice:false,own:true,preg:false,kcal:0,p:0,f:0};
const stored=()=>docs.get('meal-me');
function me(){const d=stored();if(!d)return null;const m={...NONE,...d},y=Math.floor((Date.parse(P.today())-Date.parse(m.ageAt||P.today()))/DAY/365.25);return{...m,age:m.age+Math.max(0,y)}}
const metric=()=>!(imp??stored()?.imp??P.place().u=='us');
const PARTS=[['waist','Waist'],['hip','Hips'],['neck','Neck'],['chest','Chest'],['arm','Upper arm'],['thigh','Thigh']];
const log=()=>[...docs].filter(([,d])=>d.k=='mealbody').map(([i,d])=>({...d,d:i.slice(3)})).sort((a,b)=>a.d<b.d?-1:1);
const body=()=>log().reduce((a,x)=>{for(const k of['w',...PARTS.map(p=>p[0])])if(x[k])a[k]=x[k];return a},{});
const goal=()=>{const m=me();return m&&diet.targets(m,body())};
const kg=w=>metric()?r1(w)+' kg':r1(w/LB)+' lb',cm=x=>metric()?r1(x)+' cm':r1(x/IN)+' in';
const own=()=>kinds('mealown').map(([,d])=>d.x);

// ---- where meals live. A place is 'd:<date>', 'p:<plan>:<day>' or 'o:<own meal>'.
const at=p=>{const[k,a,n]=p.split(':'),d=docs.get(k=='d'?'md-'+a:a);return!d?[]:k=='d'?d.m:k=='p'?d.days[n]||[]:[d.x]};
function store(p,list){const[k,a,n]=p.split(':');list=diet.order(list);
 if(k=='d')list.length?put('md-'+a,{k:'mealday',t:'',m:list}):docs.has('md-'+a)&&del('md-'+a);
 else if(k=='p'){const d=docs.get(a);if(d)return keepPlan(a,{...d,days:d.days.map((x,i)=>i==n?list:x)})}
 else if(list[0])put(a,{k:'mealown',at:Date.now(),...docs.get(a),t:list[0].t,x:list[0]});else del(a)}
// The server takes entries of up to 64 KB
function keepPlan(i,d){if(new Blob([JSON.stringify(d)]).size>6e4){toast('That plan is too big to save. Use fewer days or shorter texts.');return false}put(i,d);return true}
const snap=ids=>{const o=ids.map(i=>[i,docs.get(i)]);return()=>o.forEach(([i,d])=>d?put(i,d):docs.has(i)&&del(i))};
function range(){const d=P.date(),f=span=='week'?P.mon(d):d.slice(0,7)+'-01',n=span=='week'?7:days(f);return Array.from({length:n},(_,i)=>plus(f,i)).filter(s=>s==P.clamp(s))}
const upcoming=()=>range().filter(s=>s>=P.today());
const short=m=>`${int(m[0])} kcal, ${Math.round(m[1])} g protein, ${Math.round(m[2])} g carbs, ${Math.round(m[3])} g fat`;
// An amount as people measure it: pieces where that makes sense, otherwise grams
const FRAC={0.25:'¼',0.5:'½',0.75:'¾'};
function amount(k,g){if(!g)return'';const u=diet.has(FOODS,k)&&FOODS[k].unit;if(!u)return int(g)+' g';
 const q=Math.round(g/u[0]*4)/4,n=Math.floor(q),t=(n||'')+(FRAC[q-n]||'');return q?`${t}${u[1]?' '+u[1]+(q>1&&u[1]!='tsp'&&u[1]!='tbsp'?'s':''):''}, ${int(g)} g`:r1(g)+' g'}

// ---- pieces
function meters(T,sum,eaten){const N=[['Calories','kcal'],['Protein','g'],['Carbs','g'],['Fat','g'],['Fibre','g']];
 return `<div class="mets">${N.map(([n,u],i)=>{const t=T?.[i],p=x=>Math.min(100,x/(t||sum[i]||1)*100);return `<div class="met${i?'':' big'}"><span>${n}</span><b>${int(sum[i])}${t?` <small>of ${int(t)} ${u}</small>`:` <small>${u}</small>`}</b><i style="--a:${p(eaten[i])}%;--b:${p(sum[i])}%"></i><small class="dim">${int(eaten[i])} ${u} eaten</small></div>`}).join('')}</div><p class="key dim"><i></i>Eaten <i class="l"></i>Planned</p>`}
const rows=(p,list,tick)=>list.map(x=>`<li class="${x.e?'dn':''}">${tick?`<button class="tick" id="e-${x.i}" role="checkbox" aria-checked="${!!x.e}" aria-label="Eaten: ${esc(x.t)}" data-a="meat" data-p="${p}" data-i="${x.i}"${off()}></button>`:''}<button class="it" id="v-${x.i}" data-a="mview" data-p="${p}" data-i="${x.i}"${off()}>${esc(x.t)}<small>${short(x.m)}</small></button></li>`).join('');
const slots=(p,list,tick)=>Object.entries(diet.SLOTS).map(([s,n])=>{const l=list.filter(x=>x.s==s);return `<div class="slot"><header><h3>${s=='s'?'Snacks':n}</h3><button data-a="mpick" id="add-${p.replace(/:/g,'-')}-${s}" data-p="${p}" data-s="${s}" aria-label="Add to ${n.toLowerCase()}"${off()}>+ Add</button></header>${l.length?`<ul class="list">${rows(p,l,tick)}</ul>`:''}</div>`}).join('');
const tabs=()=>`<div class="seg mtabs" role="group" aria-label="Meals pages">${[['plan','Plan'],['shop','Shopping'],['mine','My plans'],['you','My targets']].map(([k,n])=>`<button id="mt-${k}" data-a="mtab" data-t="${k}" aria-pressed="${tab==k}">${n}</button>`).join('')}</div>`;
const spans=()=>`<div class="seg" role="group" aria-label="Show">${[['week','Week'],['month','Month']].map(([k,n])=>`<button id="ms-${k}" data-a="mspan" data-t="${k}" aria-pressed="${span==k}">${n}</button>`).join('')}</div>`;

const T={
plan(){const g=goal(),t=g?.m,d=P.date(),L=at('d:'+d),R=range(),has=R.filter(s=>at('d:'+s).length),sums=has.map(s=>diet.total(at('d:'+s))),avg=sums.length?sums.reduce((a,m)=>a.map((x,i)=>x+m[i])).map(x=>x/sums.length):null,here='this '+span;
 const auto=R.some(s=>s>=P.today()&&at('d:'+s).some(x=>x.auto&&!x.e)),low=t&&avg&&[1,4].filter(i=>avg[i]<t[i]*.88).map(i=>i==1?'protein':'fibre');
 const gaps=g&&!g.young&&upcoming().some(s=>{const l=at('d:'+s);return l.length<diet.wanted(me().meals).length&&diet.total(l)[0]<t[0]*.92});
 const intro=g?'':`<section class="first"><h2>Let the planner do the counting</h2><p>Enter your height, weight and goal to get daily targets, then a full week or month of meals that match them. You can also write your own meals below, or bring in a plan you already have.</p><div class="row">${btn('mtab','Set my targets','btn',' data-t="you"')}${btn('mimport','Import a plan')}</div></section>`;
 const ring=R.map(s=>{const k=diet.total(at('d:'+s))[0],p=t?Math.min(100,k/t[0]*100):k?100:0;return `<button id="s-${s}" data-a="pick" data-d="${s}" class="${p>=95?'full':''}${s==d?' sel':''}" style="--p:${p}%" aria-pressed="${s==d}" aria-label="${nice(s)}, ${k?int(k)+' kcal':'no meals'}"><b>${dd(s)}</b></button>`}).join('');
 const line=(n,m,c='')=>`<tr class="${c}"><th scope="row">${n}</th>${m?m.slice(0,4).map(x=>`<td>${int(x)}</td>`).join(''):'<td colspan="4" class="dim">No meals yet</td>'}</tr>`;
 const head='<thead><tr><td></td><th scope="col">kcal</th><th scope="col">Protein</th><th scope="col">Carbs</th><th scope="col">Fat</th></tr></thead>';
 return `${intro}<div class="row bar">${spans()}${g&&!g.young?(gaps||!has.length?btn('mfill',has.length?'Fill the empty meals':'Plan '+here,'btn'):'')+(auto?btn('magain','Plan it again'):''):''}${has.length?btn('mkeep','Save as a plan')+btn('mclear','Clear '+here,'btn del'):''}</div>
<div class="two"><div class="panel"><h2>${DN[wd(d)]} ${dd(d)}</h2>${meters(t,diet.total(L),diet.total(L.filter(x=>x.e)))}${slots('d:'+d,L,1)}</div>
<div><h2 style="margin-bottom:12px">${span=='week'?'This week':MN[mi(d)]}</h2>${span=='month'?`<div class="suns">${P.WD().map(x=>`<span>${x[0]}</span>`).join('')}${'<i></i>'.repeat(P.col(R[0]))}${ring}</div>`:''}
<table class="mtab">${head}<tbody>${span=='week'?R.map(s=>line(`<button data-a="pick" id="s-${s}" data-d="${s}" aria-pressed="${s==d}">${DN[wd(s)].slice(0,3)} ${dd(s)}</button>`,at('d:'+s).length?diet.total(at('d:'+s)):null,s==d?'on':'')).join(''):''}${avg?line('Average',avg,'avg'):''}${t?line('Target',t,'avg'):''}</tbody></table>
${low?.length?`<p class="dim" style="margin-top:12px">${here[0].toUpperCase()+here.slice(1)} is low on ${low.join(' and ')}. Few recipes may fit your diet, so try adding a meal of your own.</p>`:''}</div></div>`},

shop(){const R=range(),k=shopKey(),got=docs.get(k)?.on||[],need=new Map();
 for(const s of R)for(const x of at('d:'+s))for(const[f,g]of x.f)need.set(f,(need.get(f)||0)+g);
 const A=Object.entries(AISLES).map(([a,n])=>[n,[...need].filter(([f])=>(diet.has(FOODS,f)?FOODS[f].aisle:'other')==a).sort((x,y)=>diet.label(x[0]).localeCompare(diet.label(y[0])))]).filter(x=>x[1].length),left=[...need.keys()].filter(f=>!got.includes(f)).length;
 return `<div class="row bar">${spans()}</div>${need.size?`<h2>${left?plural(left,'thing')+' to buy':'Everything is bought'}</h2><p class="dim">For all meals from ${nice(R[0])} to ${nice(R.at(-1))}. Amounts are as you buy them: raw meat, dry rice and pasta.</p><div class="shop">${A.map(([n,l])=>`<section><h2>${n}</h2><ul class="list">${l.map(([f,g])=>{const y=got.includes(f);return `<li class="${y?'dn':''}"><button class="tick" role="checkbox" aria-checked="${y}" aria-label="Bought: ${esc(diet.label(f))}" data-a="mbuy" data-f="${esc(f)}"${off()}></button><button class="it" data-a="mbuy" data-f="${esc(f)}" tabindex="-1" aria-hidden="true"${off()}>${esc(diet.label(f))}</button><span class="n">${bulk(f,g)}</span></li>`}).join('')}</ul></section>`).join('')}</div>`
 :`<h2>Nothing to buy yet</h2><p style="margin:10px 0 18px">When ${span=='week'?'this week':'this month'} has meals with ingredients, they are added up here.</p>${btn('mtab','Go to the plan','btn',' data-t="plan"')}`}`},

mine(){if(open&&docs.has(open))return editor();if(P.ready())open=null;const L=kinds('mealplan'),O=kinds('mealown');
 return `<section><h2>My plans</h2><p class="dim">Write a plan for up to 31 days, bring one in from a file, or save one from the calendar. Then use it from any date.</p>${L.length?`<ul class="list">${L.map(([i,d])=>`<li><button class="it" data-a="mopen" data-i="${esc(i)}"${off()}>${esc(d.t)}<small>${about(d.days)}</small></button></li>`).join('')}</ul>`:''}<div class="row">${btn('mnew','Write a new plan','btn')}${btn('mimport','Import a plan')}</div>
<details><summary>What an imported file should look like</summary><p>A file saved from this page, or a spreadsheet saved as CSV with one meal on each line. The first line names the columns. Only the name is needed, and the order doesn’t matter.</p><pre>${esc(SAMPLE.split('\r\n').slice(0,4).join('\n'))}</pre><p>The day can be a number, a weekday or a date like 2027-03-15. If you leave out the numbers, they are worked out from ingredients the planner knows.</p><div class="row">${btn('msample','Download an example')}</div></details></section>
<section><h2>My meals</h2><p class="dim">Meals you make often. You can add them to any day, and new plans can use them too.</p>${O.length?`<ul class="list">${O.map(([i,d])=>`<li><button class="it" data-a="mview" data-p="o:${esc(i)}" data-i="${esc(d.x.i)}"${off()}>${esc(d.t)}<small>${diet.SLOTS[d.x.s]}. ${short(d.x.m)}</small></button></li>`).join('')}</ul>`:''}<div class="row">${btn('mownnew','Add a meal')}</div></section>`},

you(){const g=goal(),B=body(),L=log();
 return `${g?card(g,B):`<h2>Your targets</h2><p style="margin-top:8px;max-width:36em">Fill this in once. The planner works out how much energy and protein you need and builds your meals around it.</p>`}${form()}
<section><h2>Measurements</h2><p class="dim">Weigh yourself about once a week. Your targets follow your latest weight. Waist, neck and hips give an estimate of body fat.</p>${chart(L)}
<form class="own body" data-k="mbody"><label>Date<input type="date" id="mb-d" value="${esc(drafts['mb-d']??P.today())}" max="${P.today()}" required${off()}></label>${[['w','Weight'],...PARTS].map(([k,n])=>`<label>${n}, ${k=='w'?metric()?'kg':'lb':metric()?'cm':'in'}<input id="mb-${k}" type="number" step="any" inputmode="decimal" min="${lim(k,0)}" max="${lim(k,1)}" value="${esc(drafts['mb-'+k])}"${off()}></label>`).join('')}<button class="btn"${off()}>Save measurements</button></form>
${L.length?`<div class="scroll"><table class="mtab log"><thead><tr><th scope="col">Date</th><th scope="col">Weight</th>${PARTS.map(p=>`<th scope="col">${p[1]}</th>`).join('')}<td></td></tr></thead><tbody>${L.slice(-30).reverse().map(x=>`<tr><th scope="row">${full(x.d)}</th><td>${x.w?kg(x.w):''}</td>${PARTS.map(p=>`<td>${x[p[0]]?cm(x[p[0]]):''}</td>`).join('')}<td><button class="btn del" data-a="mbdel" data-d="${x.d}" aria-label="Delete ${full(x.d)}"${off()}>Delete</button></td></tr>`).join('')}</tbody></table></div>`:''}</section>`}};

const shopKey=()=>'ms-'+(span=='week'?P.wkey(P.date()):P.date().slice(0,7));
function bulk(f,g){if(!g)return'';const u=diet.has(FOODS,f)&&FOODS[f].unit;if(u&&!/^t(sp|bsp)$/.test(u[1])){const n=Math.ceil(g/u[0]-.01);return u[1]?plural(n,u[1]):String(n)};
 return metric()?g>=1000?r1(g/1000)+' kg':int(Math.ceil(g/5)*5)+' g':g>=454?r1(g/453.6)+' lb':r1(g/28.35)+' oz'}
const about=D=>{const n=D.filter(d=>d.length),k=n.reduce((a,d)=>a+diet.total(d)[0],0)/(n.length||1);return plural(D.length,'day')+(k?`, about ${int(k)} kcal a day`:', empty')};
const SAMPLE='day,meal,name,kcal,protein,carbs,fat,fibre,ingredients\r\n1,breakfast,Skyr with granola,380,28,45,9,5,\r\n1,lunch,Lentil soup,450,24,62,10,16,\r\n1,dinner,Baked salmon,,,,,,Salmon 150 g; Potatoes 250 g; Green beans 100 g\r\n2,breakfast,Porridge,,,,,,"Oats 60 g; Milk, 1% fat 250 g; Banana 118 g"\r\n2,dinner,Chicken wrap,520,38,48,17,8,\r\n';

function editor(){const d=docs.get(open);
 return `<div class="row bar">${btn('mback','All plans')}${btn('mexj','Export as JSON')}${btn('mexc','Export as CSV')}${btn('mpdel','Delete plan','btn del')}</div>
<label class="pname">Plan name<input id="mp-name" data-plan="${esc(open)}" maxlength="80" value="${esc(drafts['mp-name']??d.t)}"${off()}></label><p class="dim">${about(d.days)}. JSON keeps everything and can be imported by any planner. CSV opens in a spreadsheet.</p>
<form class="own use" data-k="muse"><label>Start on<input type="date" id="mu-d" required min="${P.LOW}" max="${P.HIGH}" value="${esc(drafts['mu-d']??P.clamp(P.today()))}"${off()}></label><label>For how long<select id="mu-n"${off()}>${[['1','Once, '+plural(d.days.length,'day')],['w4','Repeat for 4 weeks'],['m','Repeat to the end of that month']].map(([k,n])=>`<option value="${k}"${(drafts['mu-n']||'1')==k?' selected':''}>${n}</option>`).join('')}</select></label><button class="btn"${off()}>Use this plan</button></form><p class="dim" style="margin-top:8px">It takes the place of the meals planned on those days. Meals you’ve ticked as eaten stay.</p>
<div class="week pdays">${d.days.map((l,i)=>`<article><h2>Day ${i+1}</h2><p class="dim">${l.length?short(diet.total(l)):'No meals yet'}</p>${slots('p:'+open+':'+i,l)}</article>`).join('')}</div>
<div class="row">${d.days.length<31?btn('mdadd','Add a day')+btn('mdcopy','Copy the last day'):''}${d.days.length>1?btn('mddel','Remove the last day','btn del'):''}</div>`}

function card(g,B){if(g.young)return `<section class="card"><h2>No targets before 18</h2><p>${g.notes[0]}</p></section>`;const m=me(),ch=Math.abs(g.change)<.03?'keeps your weight steady':`${g.change<0?'lowers':'raises'} your weight by about ${metric()?Math.round(Math.abs(g.change)*20)/20+' kg':(Math.abs(g.change)/LB).toFixed(1)+' lb'} a week`;
 const when=g.weeks>0&&g.weeks<260?new Date(Date.parse(P.today())+g.weeks*7*DAY):null;
 return `<section class="card"><h2>${int(g.kcal)} kcal a day</h2><p>This target ${ch}.${when?` At that pace you reach ${kg(g.aim)} around ${MN[when.getUTCMonth()]} ${when.getUTCFullYear()}.`:''}</p>
<dl>${[['Protein',g.m[1]+' g'],['Carbs',g.m[2]+' g'],['Fat',g.m[3]+' g'],['Fibre',g.m[4]+' g'],['Used at rest',int(g.rest)+' kcal'],['Used in a day',int(g.use)+' kcal'],['BMI',g.bmi.toFixed(1)],...(g.fat?[['Body fat, estimated',Math.round(g.fat)+'%']]:[]),...(B.waist?[['Waist to height',(B.waist/m.h).toFixed(2)]]:[])].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
${g.notes.map(n=>`<p class="note">${n}</p>`).join('')}<p class="dim">These are estimates for healthy adults and not medical advice. Real needs often differ by 10% or more, so adjust if your weight doesn’t change as expected. If you have diabetes, kidney disease, an eating disorder or another condition that affects what you eat, get your targets from a doctor or dietitian.</p><div class="row">${btn('mtab','Go to the plan','btn',' data-t="plan"')}</div></section>`}

// ---- the form. Numbers are stored in kg and cm and shown in the chosen units.
const AVOID=[['g','Gluten'],['m','Milk'],['e','Eggs'],['n','Nuts'],['p','Peanuts'],['s','Soya'],['f','Fish'],['c','Shellfish'],['t','Sesame']];
const lim=(k,hi)=>{const[a,b]={w:[30,300],aim:[30,300],waist:[40,250],hip:[50,250],neck:[20,80],chest:[50,250],arm:[10,90],thigh:[20,150]}[k],x=hi?b:a;return metric()?x:Math[hi?'floor':'ceil'](x/(k=='w'||k=='aim'?LB:IN))};
function shown(){const m=me()||NONE,B=body(),u=metric(),n=x=>x?String(r1(x)):'',inch=Math.round(m.h/IN);
 return{sex:m.sex,age:m.age||'',h:n(m.h),ft:m.h?Math.floor(inch/12):'',inch:m.h?inch%12:'',w:n(u?B.w:B.w/LB),aim:n(u?m.aim:m.aim/LB),goal:String(m.goal),act:String(m.act),style:m.style,diet:m.diet,not:m.not,meals:String(m.meals),twice:m.twice?'1':'',own:m.own,preg:m.preg,kcal:m.kcal||'',p:m.p||'',f:m.f||'',...Object.fromEntries(AVOID.map(([k])=>['a-'+k,m.avoid.includes(k)]))}}
function form(){const S=shown(),v=k=>drafts['me-'+k]??S[k],u=metric();
 const sel=(k,n,o)=>`<label>${n}<select id="me-${k}"${k=='sex'?' required':''}${off()}>${o.map(([a,b])=>`<option value="${a}"${v(k)==a?' selected':''}${a===''&&k=='sex'?' disabled hidden':''}>${b}</option>`).join('')}</select></label>`;
 const inp=(k,n,a='')=>`<label>${n}<input id="me-${k}" type="number" inputmode="decimal" step="any" value="${esc(v(k))}" ${a}${off()}></label>`,chk=(k,n)=>`<label class="chk"><input type="checkbox" id="me-${k}"${v(k)?' checked':''}${off()}>${n}</label>`;
 const pace=x=>u?x+' kg':r1(x/LB)+' lb';
 return `<form id="mef" data-k="mme"><section><h2>About you</h2><div class="own three"><label>Units<select id="mu-units"${off()}><option value="m"${u?' selected':''}>Kilograms and centimetres</option><option value="i"${u?'':' selected'}>Pounds, feet and inches</option></select></label>
${sel('sex','Sex, for the energy formula',[['','Choose'],['f','Female'],['m','Male'],['x','Use the middle']])}${inp('age','Age','required min="10" max="110"')}
${u?inp('h','Height, cm','required min="120" max="230"'):`<div class="pair">${inp('ft','Height, feet','required min="3" max="7"')}${inp('inch','Inches','required min="0" max="11.9"')}</div>`}${inp('w','Weight, '+(u?'kg':'lb'),`required min="${lim('w',0)}" max="${lim('w',1)}"`)}
${sel('act','Activity',[['1.2','Mostly sitting'],['1.375','Light: exercise 1 to 3 days a week'],['1.55','Medium: exercise 3 to 5 days a week'],['1.725','High: exercise 6 to 7 days a week'],['1.9','Very high: hard training or physical work']])}</div>${chk('preg','I’m pregnant or breastfeeding')}</section>
<section><h2>Your goal</h2><div class="own three">${sel('goal','What do you want?',[['-0.75',`Lose weight fast, ${pace(.75)} a week`],['-0.5',`Lose weight, ${pace(.5)} a week`],['-0.25',`Lose weight slowly, ${pace(.25)} a week`],['0','Keep my weight'],['0.25',`Build muscle, gain ${pace(.25)} a week`],['0.5',`Gain weight, ${pace(.5)} a week`]])}${inp('aim','Goal weight, '+(u?'kg':'lb')+' (optional)',`min="${lim('aim',0)}" max="${lim('aim',1)}"`)}${sel('style','Balance',[['balanced','Balanced'],['protein','High protein'],['low','Lower carb']])}</div>
<details${v('kcal')||v('p')||v('f')?' open':''}><summary>Use my own numbers</summary><p class="dim">For targets from a trainer or dietitian. Anything you leave empty is calculated.</p><div class="own three">${inp('kcal','Calories a day','min="800" max="7000"')}${inp('p','Protein, g','min="20" max="400"')}${inp('f','Fat, g','min="15" max="350"')}</div></details></section>
<section><h2>What you eat</h2><div class="own three">${sel('diet','Diet',[['all','Everything'],['fish','Fish, no meat'],['veg','Vegetarian'],['vegan','Vegan']])}${sel('meals','Meals a day',[['3','3 meals'],['4','3 meals and a snack'],['5','3 meals and 2 snacks']])}${sel('twice','Cooking',[['','Something new every day'],['1','Cook once, eat twice']])}</div>
<fieldset><legend>Leave out</legend>${AVOID.map(([k,n])=>chk('a-'+k,n)).join('')}</fieldset><label class="wide">Other foods I don’t eat<input id="me-not" maxlength="300" placeholder="Beef, mushrooms, olives" value="${esc(v('not'))}"${off()}></label>${chk('own','Use my own meals in new plans too')}
<p class="dim" style="margin-top:10px">With an allergy, always check the labels too. Products differ and may contain traces.</p></section><div class="row"><button class="btn"${off()}>Save my targets</button></div></form>`}
// Reads the form back into kg and cm
function typed(){const u=metric(),n=k=>diet.num($('me-'+k)?.value),s=k=>$('me-'+k).value,c=k=>$('me-'+k).checked,w=x=>Math.round((u?x:x*LB)*100)/100;
 return{h:Math.round((u?n('h'):(n('ft')*12+n('inch'))*IN)*10)/10,w:w(n('w')),aim:w(n('aim')),me:{sex:s('sex'),age:Math.floor(n('age')),act:+s('act'),goal:+s('goal'),style:s('style'),diet:s('diet'),meals:+s('meals'),twice:!!s('twice'),avoid:AVOID.filter(([k])=>c('a-'+k)).map(a=>a[0]).join(''),not:s('not').trim(),own:c('own'),preg:c('preg'),kcal:n('kcal'),p:n('p'),f:n('f')}}}
const forget=x=>{for(const k of Object.keys(drafts))if(k.startsWith(x))delete drafts[k]};
function saveMe(){const x=typed(),B=body(),was=shown().w,now=drafts['me-w'];
 put('meal-me',{k:'mealme',t:'',...x.me,h:x.h,aim:x.aim,ageAt:P.today(),imp:!metric()});
 // Only a weight that was typed in counts as a new measurement
 if(!B.w||now!==undefined&&now!=was){const i='mw-'+P.today();put(i,{...docs.get(i),k:'mealbody',t:'',w:x.w})}
 forget('me-');imp=null;draw();scrollTo(0,0);toast('Targets saved')}
function saveBody(){const d=$('mb-d').value,o={};for(const k of['w',...PARTS.map(p=>p[0])]){const n=diet.num($('mb-'+k).value);if(n)o[k]=Math.round((metric()?n:n*(k=='w'?LB:IN))*100)/100}
 if(!P.real(d)||!Object.keys(o).length)return $('mb-w').focus();const i='mw-'+d;put(i,{...docs.get(i),k:'mealbody',t:'',...o});forget('mb-');draw();toast('Measurements saved')}
function units(v){const x=typed();imp=v=='i';const u=metric(),n=y=>y?String(r1(u?y:y/LB)):'',i=Math.round(x.h/IN);
 // What has been typed so far is carried over to the new units
 const S=shown();for(const k of['h','ft','inch','w','aim'])delete drafts['me-'+k];const o={h:x.h?String(r1(x.h)):'',ft:x.h?String(Math.floor(i/12)):'',inch:x.h?String(i%12):'',w:n(x.w),aim:n(x.aim)};
 for(const k in o)if((k!='h'||u)&&(u?k!='ft'&&k!='inch':1)&&o[k]!=S[k])drafts['me-'+k]=o[k];
 if(stored())put('meal-me',{...stored(),imp});forget('mb-');draw()}

// ---- weight over time
const chart=L=>{const m=metric(),aim=me()?.aim||0,v=x=>m?x:x/LB;return lineChart(L.filter(x=>x.w).map(x=>({d:x.d,v:v(x.w)})),{name:'Weight',show:x=>r1(x)+(m?' kg':' lb'),day:full,aim:aim?v(aim):0})};

// ---- the dialog: look at a meal, choose one, or write one
const dlg=$('mdlg');dlg.addEventListener('close',()=>{M=null;dlg.innerHTML='';draw()});
const show=h=>{dlg.innerHTML=h;if(!dlg.open)dlg.showModal();dlg.scrollTop=0};
const nums=m=>`<dl class="nums">${['kcal','protein','carbs','fat','fibre'].map((n,i)=>`<div><dt>${n}</dt><dd>${int(m[i])}${i?' g':''}</dd></div>`).join('')}</dl>`;
function look(p,i){const x=at(p).find(x=>x.i==i);if(!x)return;M={p,i,s:x.s};const how=diet.method(x);
 show(`<p class="dim">${diet.SLOTS[x.s]}</p><h2 id="md-h">${esc(x.t)}</h2>${nums(x.m)}${x.f.length?`<h3>Ingredients</h3><ul class="ing">${x.f.map(([k,g])=>`<li><span>${esc(diet.label(k))}</span><span class="dim">${amount(k,g)}</span></li>`).join('')}</ul>`:''}${how?`<h3>Method</h3><p class="how">${esc(how)}</p>`:''}
<div class="row"><button class="btn" data-a="mdone" autofocus>Close</button>${btn('medit','Edit')}${p[0]=='o'?'':btn('mswap','Swap')}${btn('mdel','Delete','btn del')}</div>`)}
function pick(p,s,i){M={p,s,i,q:''};show(`<h2 id="md-h">${i?'Swap for another meal':'Add to '+diet.SLOTS[s].toLowerCase()}</h2><div class="row">${btn('mwrite','Write my own meal')}</div><label>Search<input id="md-q" type="search" placeholder="Name or ingredient" autocomplete="off"></label><div id="md-l"></div><div class="row"><button class="btn q" data-a="mdone">Cancel</button></div>`);fill()}
function fill(){const m=me()||{...NONE},g=goal()?.m,q=M.q.toLowerCase(),all=diet.choices(m,own()).map(x=>diet.portion(x,M.s,g,m.meals)).map((x,i)=>({x,fit:0,i}));
 const src=diet.choices(m,own());all.forEach((o,i)=>o.fit=diet.suits(src[i].when,M.s)?0:1);
 M.list=all.filter(({x})=>!q||x.t.toLowerCase().includes(q)||x.f.some(f=>diet.label(f[0]).toLowerCase().includes(q))).sort((a,b)=>a.fit-b.fit||!!a.x.r-!!b.x.r||a.x.t.localeCompare(b.x.t));
 const li=l=>`<ul class="list">${l.map(o=>`<li><button class="it" data-a="mchoose" data-n="${M.list.indexOf(o)}">${esc(o.x.t)}<small>${short(o.x.m)}</small></button></li>`).join('')}</ul>`,a=M.list.filter(o=>!o.fit),b=M.list.filter(o=>o.fit);
 $('md-l').innerHTML=(a.length?li(a):'')+(b.length?`<h3>For other times of day</h3>${li(b)}`:'')||'<p class="dim" style="margin-top:12px">Nothing matches that. You can write it as your own meal.</p>'}
const ROW=(k='',g='')=>`<div class="ir"><input data-if list="foods" value="${esc(k&&diet.label(k))}" placeholder="Ingredient" aria-label="Ingredient" maxlength="80" autocomplete="off"><input data-ig type="number" inputmode="decimal" step="any" min="0" max="5000" value="${g||''}" placeholder="g" aria-label="Grams"><button type="button" data-a="mrow" aria-label="Remove this ingredient">×</button></div>`;
function write(p,s,x){M={p,s,i:x?.i,x,sum:diet.sum(x?.f||[]),m:x?[...x.m]:[0,0,0,0,0]};const ownMeal=p[0]=='o';
 if(!$('foods').children.length)$('foods').innerHTML=Object.values(FOODS).map(f=>`<option value="${esc(f.n)}">`).join('');
 show(`<form data-k="mmeal"><h2 id="md-h">${x?'Edit meal':'Write a meal'}</h2><label>Name<input id="mx-t" required maxlength="120" value="${esc(x?.t)}" autocomplete="off"></label><label>Meal<select id="mx-s">${Object.entries(diet.SLOTS).map(([k,n])=>`<option value="${k}"${k==s?' selected':''}>${n}</option>`).join('')}</select></label>
<h3>Ingredients <small class="dim">in grams, optional</small></h3><div id="mx-f">${(x?.f||[]).map(f=>ROW(...f)).join('')}${ROW()}</div><p class="dim" id="mx-u"></p>${btn('mrowadd','Add an ingredient')}
<h3>Nutrition <small class="dim">for the whole portion</small></h3><p class="dim">Counted from the ingredients the planner knows. You can also type what the label says.</p><div class="nin">${['kcal','Protein','Carbs','Fat','Fibre'].map((n,i)=>`<label>${n}<input data-m="${i}" type="number" inputmode="decimal" step="any" min="0" max="20000"></label>`).join('')}</div>
<label>Method or notes<textarea id="mx-h" rows="3" maxlength="2000">${esc(x?diet.method(x):'')}</textarea></label>${ownMeal?'':'<label class="chk"><input type="checkbox" id="mx-k">Keep it in My meals</label>'}<div class="row"><button class="btn">Save</button><button type="button" class="btn q" data-a="mdone">Cancel</button></div></form>`);nutrition();unknown()}
const nutrition=()=>dlg.querySelectorAll('[data-m]').forEach(e=>{const n=M.m[e.dataset.m];e.value=n?+(e.dataset.m=='0'?Math.round(n):r1(n)):''});
const names=()=>names.map??=new Map(Object.entries(FOODS).map(([k,f])=>[f.n.toLowerCase(),k]));
const listed=()=>[...dlg.querySelectorAll('.ir')].map(r=>{const t=r.querySelector('[data-if]').value.trim();return[names().get(t.toLowerCase())||t,diet.num(r.querySelector('[data-ig]').value,5000)]}).filter(f=>f[0]);
const unknown=()=>{const u=listed().filter(([k])=>!diet.has(FOODS,k)).map(f=>f[0]);$('mx-u').textContent=u.length?'Not in the food list, so not counted: '+u.join(', ')+'.':''};
// The numbers move by as much as the known ingredients change, so what came from a label isn't lost
function recount(){const s=diet.sum(listed());M.m=M.m.map((n,i)=>Math.max(0,n+s[i]-M.sum[i]));M.sum=s;nutrition();unknown()}
dlg.addEventListener('input',e=>{const t=e.target;if(t.id=='md-q'){M.q=t.value.trim();fill()}else if(t.dataset.m)M.m[t.dataset.m]=diet.num(t.value,20000);else if('if'in t.dataset||'ig'in t.dataset){recount();const last=[...dlg.querySelectorAll('.ir')].at(-1);if(last.contains(t)&&t.value)last.insertAdjacentHTML('afterend',ROW())}});
function saveMeal(){const t=$('mx-t').value.trim(),x=M.x,h=$('mx-h').value.trim();if(!t)return;const p=M.p,L=at(p),same=x?.r&&h==diet.method(x).trim();
 const n=diet.meal({i:x?.i,s:$('mx-s').value,t,f:listed(),m:diet.tidy(M.m),...(same?{r:x.r}:{h}),e:(L.find(y=>y.i==x?.i)||x)?.e});
 if($('mx-k')?.checked)put(nid(),{k:'mealown',t,at:Date.now(),x:{...n,i:diet.id(),e:undefined}});
 if(store(p,x&&L.some(y=>y.i==x.i)?L.map(y=>y.i==x.i?n:y):[...L,n])===false)return;dlg.close()}

// ---- plans on the calendar, and files
function lay(set,msg){const ids=set.map(([s])=>'md-'+s),undo=snap(ids);for(const[s,l]of set)store('d:'+s,l);draw();toast(msg,undo)}
function make(again){const g=goal(),R=upcoming();if(!g||g.young)return;if(!R.length)return toast('These days have passed. Go to a later '+span+'.');
 const m=me(),had=R.map(s=>at('d:'+s)),kept=had.map(l=>again?l.filter(x=>x.e||!x.auto):l),before=Array.from({length:7},(_,i)=>at('d:'+plus(R[0],i-7))),res=diet.plan(g.m,m,m.own?own():[],kept,before);
 const n=res.filter((l,i)=>again||l.length>kept[i].length).length;if(!n)return toast(had.some(l=>l.length)?'These days are already full':'No recipes fit your choices. Leave out fewer foods, or add your own meals.');
 lay(R.map((s,i)=>[s,res[i]]),'Planned '+plural(n,'day'))}
function use(){const d=docs.get(open),f=$('mu-d').value,n=$('mu-n').value;if(!d||!P.real(f)||f!=P.clamp(f))return;const count=n=='w4'?28:n=='m'?days(f)-dd(f)+1:d.days.length;
 const set=Array.from({length:count},(_,i)=>[plus(f,i),i]).filter(([s])=>s==P.clamp(s)).map(([s,i])=>[s,[...at('d:'+s).filter(x=>x.e),...d.days[i%d.days.length].map(x=>({...x,i:diet.id(),e:undefined}))]]);
 forget('mu-');tab='plan';P.go(f);lay(set,'Added to '+plural(set.length,'day'));scrollTo(0,0)}
function download(name,type,s){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const slug=s=>s.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').toLowerCase()||'plan';
const addPlan=(t,D)=>{const i=nid();if(!keepPlan(i,{k:'mealplan',t,days:D,at:Date.now()}))return false;tab='mine';open=i;draw();scrollTo(0,0);return true};
$('mfile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!P.ready())return;if(f.size>2e6)return toast('That file is too big to be a meal plan.');
 try{const r=diet.read(await f.text(),f.name.replace(/\.\w+$/,''));if(addPlan(r.name,r.days))toast('Imported '+plural(r.days.length,'day')+'. Check it, then use it from any date.')}catch(x){toast(x.message)}};
const planDays=f=>{const d=docs.get(open);if(d){keepPlan(open,{...d,days:f(d.days)});draw()}};
const fresh=l=>l.map(x=>({...x,i:diet.id(),e:undefined}));

const A={
 mtab:b=>{tab=b.dataset.t;draw();scrollTo(0,0)},mspan:b=>{span=b.dataset.t;draw()},
 meat:b=>{const{p,i}=b.dataset;store(p,at(p).map(x=>x.i==i?{...x,e:x.e?undefined:1}:x));draw()},
 mview:b=>look(b.dataset.p,b.dataset.i),mpick:b=>pick(b.dataset.p,b.dataset.s),mdone:()=>dlg.close(),
 mswap:()=>pick(M.p,M.s,M.i),medit:()=>write(M.p,M.s,at(M.p).find(x=>x.i==M.i)),mwrite:()=>write(M.p,M.s),
 mchoose:b=>{const{auto,...x}=M.list[b.dataset.n].x,{p,i}=M,L=at(p);store(p,i?L.map(y=>y.i==i?x:y):[...L,x]);dlg.close()},
 mdel:()=>{const{p,i}=M,id=p[0]=='d'?'md-'+p.slice(2):p.split(':')[1],undo=snap([id]);store(p,at(p).filter(x=>x.i!=i));dlg.close();toast('Deleted',undo)},
 mrow:b=>{b.parentElement.remove();if(!dlg.querySelector('.ir'))$('mx-f').innerHTML=ROW();recount()},mrowadd:()=>{$('mx-f').insertAdjacentHTML('beforeend',ROW());$('mx-f').lastElementChild.firstElementChild.focus()},
 mfill:()=>make(false),magain:()=>make(true),
 mclear:()=>lay(range().map(s=>[s,[]]),'Cleared this '+span),
 mkeep:()=>{const R=range(),D=R.map(s=>fresh(at('d:'+s)));while(D.length&&!D.at(-1).length)D.pop();if(addPlan(span=='week'?'Week '+P.wn(P.date())+', '+plus(P.wkey(P.date()),3).slice(0,4):MN[mi(P.date())]+' '+P.date().slice(0,4),D))toast('Saved. Give it a name if you like.')},
 mbuy:b=>{const k=shopKey(),on=docs.get(k)?.on||[],f=b.dataset.f;put(k,{k:'mealshop',t:'',on:on.includes(f)?on.filter(x=>x!=f):[...on,f]});draw()},
 mimport:()=>$('mfile').click(),msample:()=>download('meal-plan-example.csv','text/csv','\uFEFF'+SAMPLE),
 mnew:()=>addPlan('My plan',Array.from({length:7},()=>[])),mopen:b=>{open=b.dataset.i;draw();scrollTo(0,0)},mback:()=>{open=null;forget('mu-');draw();scrollTo(0,0)},
 mexj:()=>{const d=docs.get(open);download(slug(d.t)+'.json','application/json',diet.toJSON(d.t,d.days))},mexc:()=>{const d=docs.get(open);download(slug(d.t)+'.csv','text/csv',diet.toCSV(d.days))},
 mpdel:()=>{const i=open,undo=snap([i]);open=null;del(i);draw();scrollTo(0,0);toast('Plan deleted',undo)},
 mdadd:()=>planDays(D=>[...D,[]]),mdcopy:()=>planDays(D=>[...D,fresh(D.at(-1))]),mddel:()=>{const undo=snap([open]);planDays(D=>D.slice(0,-1));toast('Day removed',undo)},
 mownnew:()=>write('o:'+nid(),'d'),mbdel:b=>{const i='mw-'+b.dataset.d,undo=snap([i]);del(i);draw();toast('Deleted',undo)}};

function view(){const d=P.date(),R=range(),m=mi(P.clamp(d)),cal=tab=='plan'||tab=='shop',next=plus(R.at(-1),1),name={plan:'Meals',shop:'Shopping',mine:'My plans',you:'My targets'}[tab];
 $('hero').innerHTML=P.hero(m,name,cal?span=='week'?nice(R[0])+' to '+full(R.at(-1)):MN[m]+' '+d.slice(0,4):tab=='mine'?'Write, import and share':'Built around your body and your goal',cal?P.nav(R[0]>P.LOW,next<=P.HIGH,' '+span):'');
 return tabs()+T[tab]()}

// Checks an entry from a backup. Returns a safe copy, or null if it isn't one of this page's.
function fix(i,d){const n=(k,hi)=>diet.num(d[k],hi),one=(k,o)=>o.includes(d[k])?d[k]:NONE[k],s=(k,l)=>diet.text(d[k],l);
 if(d.k=='mealday')return/^md-/.test(i)&&P.real(i.slice(3))?{k:d.k,t:'',m:diet.meals(d.m)}:null;
 if(d.k=='mealshop')return{k:d.k,t:'',on:(Array.isArray(d.on)?d.on:[]).filter(x=>typeof x=='string').slice(0,500)};
 if(d.k=='mealown'){const x=diet.meal(d.x);return x&&{k:d.k,t:x.t,at:n('at',1e14),x}}
 if(d.k=='mealplan')return Array.isArray(d.days)&&d.days.length&&{k:d.k,t:s('t',80)||'My plan',at:n('at',1e14),days:d.days.slice(0,31).map(diet.meals)}||null;
 if(d.k=='mealbody')return/^mw-/.test(i)&&P.real(i.slice(3))?{k:d.k,t:'',...Object.fromEntries(['w',...PARTS.map(p=>p[0])].map(k=>[k,n(k,700)]).filter(x=>x[1]))}:null;
 if(d.k=='mealme')return i=='meal-me'?{k:d.k,t:'',sex:one('sex',['f','m','x'])||'x',age:n('age',110),ageAt:P.real(s('ageAt',10))?d.ageAt:P.today(),h:n('h',230),act:one('act',[1.2,1.375,1.55,1.725,1.9]),goal:one('goal',[-.75,-.5,-.25,0,.25,.5]),aim:n('aim',300),style:one('style',['balanced','protein','low']),diet:one('diet',['all','fish','veg','vegan']),avoid:s('avoid',9).replace(/[^gmenpsfct]/g,''),not:s('not',300),meals:one('meals',[3,4,5]),twice:!!d.twice,own:d.own!==false,preg:!!d.preg,imp:!!d.imp,kcal:n('kcal',7000),p:n('p',400),f:n('f',350)}:null;
 return null}

return{view,actions:A,fix,weekly:()=>span=='week',
 submit:k=>({mme:saveMe,mbody:saveBody,muse:use,mmeal:saveMeal})[k],
 change(t){if(t.id=='mu-units')units(t.value);else if(t.id=='mp-name'){const d=docs.get(t.dataset.plan),n=t.value.trim();delete drafts['mp-name'];if(d&&n&&n!=d.t)put(t.dataset.plan,{...d,t:n})}},
 place:()=>[tab,span,open],recall(a){if(!Array.isArray(a))return;if(diet.has(T,a[0]))tab=a[0];if(a[1]=='month')span='month';if(typeof a[2]=='string')open=a[2]}}};
