// The Exercise page: workouts for each day with a log of every set, progress, and programs to make, write, import and export.
// Entries: 'gym-me' the person's setup, 'gd-<date>' one day's workout, and k 'gymplan' for programs. app.js hands over what it shares in P.
const workoutsPage=P=>{
const{$,esc,docs,put,del,nid,draw,toast,drafts,off,plus,days,wd,dd,mi,nice,full,MN,DN,DAY}=P;
let tab='plan',span='week',open=null,seen='',M=null; // open: the program being edited. seen: the exercise on the Progress page.
const LB=.45359237,r1=n=>Math.round(n*10)/10,plural=(n,w)=>n+' '+w+(n==1?'':'s'),clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const btn=(a,t,c='btn q',x='')=>`<button type="button" class="${c}" data-a="${a}"${x}${off()}>${t}</button>`;
const metric=()=>!(docs.get('gym-me')?.imp??docs.get('meal-me')?.imp??P.place().u=='us'),unit=()=>metric()?'kg':'lb',dist=()=>metric()?'km':'mi';
const out=(x,b)=>b?r1(x.u=='c'?metric()?b:b/1.609344:metric()?b:b/LB):'',back=(x,v)=>Math.round((metric()?v:v*(x.u=='c'?1.609344:LB))*100)/100,step=()=>metric()?2.5:5*LB;
const NONE={goal:'fit',level:1,on:[0,2,4],time:45,gear:'',cardio:['walk'],avoid:''},me=()=>({...NONE,...docs.get('gym-me')});
const programs=()=>[...docs].filter(([,d])=>d.k=='gymplan').sort((a,b)=>(a[1].at||0)-(b[1].at||0));
const has=k=>diet.has(EXERCISES,k),loaded=x=>!has(x.e)||x.u=='c'||/[dbkm]/.test(EXERCISES[x.e].gear);

// ---- where workouts live: 'd:<date>' or 'p:<program>:<workout>'
const box=p=>{const[k,a,n]=p.split(':');return(k=='d'?docs.get('gd-'+a):docs.get(a)?.days[n])||{t:'',x:[]}};
const at=p=>box(p).x;
function store(p,x,t=box(p).t){const[k,a,n]=p.split(':');if(k=='d')x.length?put('gd-'+a,{k:'gymday',t,x}):docs.has('gd-'+a)&&del('gd-'+a);
 else{const d=docs.get(a);if(d)return keep(a,{...d,days:d.days.map((y,i)=>i==n?{t,x}:y)})}}
function keep(i,d){if(new Blob([JSON.stringify(d)]).size>6e4){toast('That program is too big to save. Use fewer workouts or shorter notes.');return false}put(i,d);return true}
const snap=ids=>{const o=ids.map(i=>[i,docs.get(i)]);return()=>o.forEach(([i,d])=>d?put(i,d):docs.has(i)&&del(i))};
const range=()=>{const d=P.date(),f=span=='week'?P.mon(d):d.slice(0,7)+'-01',n=span=='week'?7:days(f);return Array.from({length:n},(_,i)=>plus(f,i)).filter(s=>s==P.clamp(s))};
const doneN=x=>gym.doneSets(x).length,tally=l=>[l.reduce((a,x)=>a+doneN(x),0),l.reduce((a,x)=>a+x.n,0)];
const fresh=l=>l.map(({log,...x})=>({...x,i:diet.id()}));
const history=()=>[...docs].filter(([,d])=>d.k=='gymday').map(([i,d])=>[i.slice(3),d]).sort((a,b)=>a[0]<b[0]?-1:1);
const last=(e,day,H)=>{for(let i=H.length-1;i>=0;i--)if(H[i][0]<day){const x=H[i][1].x.find(x=>x.e==e&&doneN(x));if(x)return x}};

// ---- pieces
const aim=x=>x.u=='c'?`${x.n>1?x.n+' times ':''}${x.lo==x.hi?x.lo:x.lo+' to '+x.hi} minutes`:`${plural(x.n,'set')} of ${x.lo==x.hi?x.lo:x.lo+' to '+x.hi}${x.u=='t'?' seconds':''}`;
const extra=x=>[x.w?out(x,x.w)+' '+(x.u=='c'?dist():unit()):'',x.rest&&x.n>1?'rest '+clock(x.rest):''].filter(Boolean).map(s=>', '+s).join('');
// What was logged, such as '10, 10, 8 at 40 kg'
function told(x){const s=gym.doneSets(x);if(x.u=='c')return s.map(a=>a[0]+' min'+(a[1]?`, ${out(x,a[1])} ${dist()}`:'')).join(' and ');
 const w=[...new Set(s.map(a=>a[1]||0))],a=x.u=='t'?' s':'';return w.length==1?s.map(a=>a[0]).join(', ')+a+(w[0]?` at ${out(x,w[0])} ${unit()}`:''):s.map(b=>b[0]+a+(b[1]?` at ${out(x,b[1])} ${unit()}`:'')).join(', ')}
const tabs=()=>`<div class="seg mtabs" role="group" aria-label="Exercise pages">${[['plan','Workouts'],['mine','Programs'],['log','Progress'],['you','Setup']].map(([k,n])=>`<button id="xt-${k}" data-a="xtab" data-t="${k}" aria-pressed="${tab==k}">${n}</button>`).join('')}</div>`;
const plain=(p,l)=>l.length?`<ul class="list">${l.map(x=>`<li><button class="it" id="x-${x.i}" data-a="xview" data-p="${p}" data-i="${x.i}"${off()}>${esc(gym.name(x.e))}<small>${esc(aim(x)+extra(x))}</small></button></li>`).join('')}</ul>`:'';
// What to fill in for a set that hasn't been logged: last time's repetitions and the suggested weight
function guess(x,n,was,tip){const w=tip?tip.w:was?.log?.[Math.min(n,was.log.length-1)]?.[1]||x.w||0,a=x.u!='r'?x.lo:tip?.up=='more'?x.lo:Math.max(x.lo,Math.min(x.hi,(was?.log?.[n]?.[0]||x.lo-1)+(tip?.up=='less'?0:1)));return[a,x.u=='c'?0:w]}
function card(p,x,day,H){const was=last(x.e,day,H),tip=gym.next(x,was,step()),L=x.log||[],W=loaded(x),done=doneN(x)>=x.n;
 const say=was?`Last time ${told(was)}.${tip?.up=='more'?` Try ${out(x,tip.w)} ${unit()} today.`:tip?.up=='less'?` Go down to ${out(x,tip.w)} ${unit()}.`:tip?.up=='reps'?' Try a harder version or more repetitions.':''}`:x.u=='r'&&W&&!x.w?'First time: pick a weight you could lift two more times at the end of each set.':'';
 return `<article class="ex${done?' done':''}"><header><h3><button id="x-${x.i}" data-a="xview" data-p="${p}" data-i="${x.i}"${off()}>${esc(gym.name(x.e))}</button></h3><span class="dim">${esc(aim(x)+(x.rest&&x.n>1?', rest '+clock(x.rest):''))}</span></header>${x.note?`<p>${esc(x.note)}</p>`:''}${say?`<p class="dim">${esc(say)}</p>`:''}
<div class="sets">${Array.from({length:x.n},(_,n)=>{const s=L[n],g=guess(x,n,was,tip),id=`gs-${x.i}-${n}`,f=(j,label,v,h)=>`<label><input type="number" inputmode="decimal" min="0" step="any" id="${id}-${j}" data-xs="${x.i}" data-s="${n}" value="${esc(drafts[id+'-'+j]??v)}" placeholder="${h||''}" aria-label="${esc(gym.name(x.e))}, set ${n+1}, ${label}"${off()}><span>${label}</span></label>`;
  return `<div class="set${s?.[2]?' on':''}"><b>${n+1}</b>${f(0,x.u=='r'?'reps':x.u=='t'?'sec':'min',s?.[0]||'',g[0])}${W?f(1,x.u=='c'?dist():unit(),out(x,s?.[1]),out(x,g[1])):'<span></span>'}<button class="tick" id="${id}" role="checkbox" aria-checked="${!!s?.[2]}" aria-label="Done: ${esc(gym.name(x.e))}, set ${n+1}" data-a="xset" data-i="${x.i}" data-s="${n}"${off()}></button></div>`}).join('')}</div></article>`}
function load(R){const m={};for(const s of R)for(const x of at('d:'+s))if(x.u!='c'&&has(x.e))[...EXERCISES[x.e].muscles].forEach((k,i)=>{if(k!='e'&&k!='f'){m[k]??=[0,0];m[k][0]+=doneN(x)*(i?.5:1);m[k][1]+=x.n*(i?.5:1)}});
 const l=Object.entries(m).sort((a,b)=>b[1][1]-a[1][1]),top=Math.max(12,...l.map(x=>x[1][1]));
 return l.length?`<section><h2>Sets for each muscle</h2><p class="dim">For ${span=='week'?'the week':'the month'}. Helping muscles count as half a set.${span=='week'?' Around 10 a week is plenty for most people.':''}</p><div class="loads">${l.map(([k,[a,b]])=>`<div class="met"><span>${MUSCLES[k]}</span><b>${r1(b)}</b><i style="--a:${a/top*100}%;--b:${b/top*100}%"></i></div>`).join('')}</div><p class="key dim"><i></i>Done <i class="l"></i>Planned</p></section>`:''}

const T={
plan(){const d=P.date(),p='d:'+d,B=box(p),L=B.x,R=range(),H=history(),any=R.some(s=>at('d:'+s).length),[a,b]=tally(L),none=!H.length&&!programs().length;
 const intro=none?`<section class="first"><h2>A program that fits you</h2><p>Say what you want, how many days you have and what equipment you own. You get a program with warm-ups, sets and rest times, and the planner tells you when to add weight. You can also write your own or bring in one you already follow.</p><div class="row">${btn('xtab','Make my program','btn',' data-t="you"')}${btn('xnew','Write my own')}${btn('ximport','Import a program')}</div></section>`:'';
 const ring=s=>{const[a,b]=tally(at('d:'+s));return `<button id="s-${s}" data-a="pick" data-d="${s}" class="${b&&a==b?'full':b?'has':''}${s==d?' sel':''}" style="--p:${b?a/b*100:0}%" aria-pressed="${s==d}" aria-label="${nice(s)}, ${b?`${esc(box('d:'+s).t||'workout')}, ${a} of ${b} sets done`:'rest day'}"><b>${dd(s)}</b></button>`};
 const mins=L.length?gym.minutes(L)+(L.every(x=>x.u=='c')?0:5):0;
 return `${intro}<div class="row bar"><div class="seg" role="group" aria-label="Show">${[['week','Week'],['month','Month']].map(([k,n])=>`<button id="xs-${k}" data-a="xspan" data-t="${k}" aria-pressed="${span==k}">${n}</button>`).join('')}</div>${none?'':btn('xtab',any?'Programs':'Choose a program','btn'+(any?' q':''),' data-t="mine"')}${any?btn('xkeep','Save as a program')+btn('xclear','Clear this '+span,'btn del'):''}</div>
<div class="two"><div class="panel"><h2>${DN[wd(d)]} ${dd(d)}${L.length&&B.t?': '+esc(B.t):''}</h2>${L.length?`<p class="dim">About ${mins} minutes. ${a} of ${b} sets done.</p>${L.some(x=>x.u!='c'&&!(has(x.e)&&EXERCISES[x.e].kind=='mob'))?'<p class="warm">Warm up first: 5 minutes of easy movement, then one light set of each big exercise.</p>':''}${L.map(x=>card(p,x,d,H)).join('')}`:'<p class="dim">A rest day. Nothing is planned.</p>'}
<div class="row">${btn('xpick','Add an exercise','btn q',` data-p="${p}"`)}${a<b?btn('xall','Tick everything'):''}</div></div>
<div><h2 style="margin-bottom:12px">${span=='week'?'This week':MN[mi(d)]}</h2>${span=='month'?`<div class="suns">${P.WD().map(x=>`<span>${x[0]}</span>`).join('')}${'<i></i>'.repeat(P.col(R[0]))}${R.map(ring).join('')}</div>`:`<table class="mtab wtab"><tbody>${R.map(s=>{const B=box('d:'+s),[a,b]=tally(B.x);return `<tr class="${s==d?'on':''}"><th scope="row"><button data-a="pick" id="s-${s}" data-d="${s}" aria-pressed="${s==d}">${DN[wd(s)].slice(0,3)} ${dd(s)}</button></th><td>${b?esc(B.t||'Workout'):'<span class="dim">Rest</span>'}</td><td>${b?a==b?'Done':`${a} of ${b}`:''}</td></tr>`}).join('')}</tbody></table>`}${load(R)}</div></div>`},

mine(){if(open&&docs.has(open))return editor();if(P.ready())open=null;const L=programs();
 return `<section><h2>Programs</h2><p class="dim">A program is a set of workouts that repeat. Put one on the calendar for as many weeks as you like.</p>${L.length?`<ul class="list">${L.map(([i,d])=>`<li><button class="it" data-a="xopen" data-i="${esc(i)}"${off()}>${esc(d.t)}<small>${plural(d.days.length,'workout')}: ${esc(d.days.map(x=>x.t).join(', '))}</small></button></li>`).join('')}</ul>`:''}<div class="row">${btn('xmake','Make one for me','btn')}${btn('xnew','Write my own')}${btn('ximport','Import a program')}</div>
<details><summary>What an imported file should look like</summary><p>A file saved from this page, or a spreadsheet saved as CSV with one exercise on each line. The first line names the columns. Only the exercise is needed.</p><pre>${esc(SAMPLE.split('\r\n').slice(0,5).join('\n'))}</pre><p>Reps can be a number, a range like 8-12, or a time like 30 s or 20 min. Weights are in kilograms unless they say lb. Rest is in seconds or like 1:30.</p><div class="row">${btn('xsample','Download an example')}</div></details></section>`},

log(){const H=history(),E=new Map();for(const[d,B]of H)for(const x of B.x)if(doneN(x)){if(!E.has(x.e))E.set(x.e,[]);E.get(x.e).push([d,x])}
 if(!E.size)return `<h2>Nothing logged yet</h2><p style="margin:10px 0 18px;max-width:36em">Tick the sets you do under Workouts. Your progress for each exercise is shown here.</p>${btn('xtab','Go to the workouts','btn',' data-t="plan"')}`;
 const T0=P.today(),month=H.filter(([d,B])=>d.slice(0,7)==T0.slice(0,7)&&B.x.some(doneN)),all=H.filter(([,B])=>B.x.some(doneN)),weeks=new Set(all.map(([d])=>P.mon(d)));let run=0,w=P.mon(T0);if(!weeks.has(w))w=plus(w,-7);while(weeks.has(w)){run++;w=plus(w,-7)}
 const names=[...E.keys()].sort((a,b)=>E.get(b).length-E.get(a).length||gym.name(a).localeCompare(gym.name(b)));if(!E.has(seen))seen=names[0];
 const l=E.get(seen),u=l[0][1].u,heavy=u=='r'&&l.some(([,x])=>gym.doneSets(x).some(s=>s[1])),val=x=>{const s=gym.doneSets(x);return heavy?Math.max(...s.map(a=>gym.max(a[0],a[1]))):u=='c'?s.reduce((a,b)=>a+b[0],0):Math.max(...s.map(a=>a[0]))},show=v=>heavy?r1(v)+' '+unit():Math.round(v)+(u=='r'?' reps':u=='t'?' s':' min');
 const pts=l.map(([d,x])=>({d,v:heavy?metric()?val(x):val(x)/LB:val(x)})).filter(p=>p.v>0),best=pts.length?Math.max(...pts.map(p=>p.v)):0;
 return `<section class="card" style="margin-top:0"><h2>Your training</h2><dl>${[['Workouts this month',month.length],['Weeks in a row',run],['Workouts in total',all.length],['Sets in total',all.reduce((a,[,B])=>a+tally(B.x)[0],0)]].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></section>
<section><h2>Progress by exercise</h2><label class="wide">Exercise<select id="xl-e"${off()}>${names.map(e=>`<option value="${esc(e)}"${e==seen?' selected':''}>${esc(gym.name(e))}</option>`).join('')}</select></label><p style="margin-top:14px">${best?`Best so far: <strong>${show(best)}</strong>${heavy?', the most you could probably lift once. It is worked out from your sets of up to 12.':'.'}`:''}</p>${pts.length>1?lineChart(pts,{name:gym.name(seen),show,day:full}):'<p class="dim">A chart appears after the second time.</p>'}
<div class="scroll"><table class="mtab log"><thead><tr><th scope="col">Date</th><th scope="col">Sets</th></tr></thead><tbody>${l.slice(-30).reverse().map(([d,x])=>`<tr><th scope="row"><button data-a="xgo" data-d="${d}">${full(d)}</button></th><td>${esc(told(x))}</td></tr>`).join('')}</tbody></table></div></section>`},

you(){const m=me(),v=(k,x)=>drafts['xm-'+k]??x,imp=!metric();
 const sel=(k,n,x,o)=>`<label>${n}<select id="xm-${k}"${off()}>${o.map(([a,b])=>`<option value="${a}"${String(v(k,x))==a?' selected':''}>${b}</option>`).join('')}</select></label>`,chk=(k,n,x)=>`<label class="chk"><input type="checkbox" id="xm-${k}"${v(k,x)?' checked':''}${off()}>${n}</label>`;
 return `<form id="xmf" data-k="xme"><section style="margin-top:0"><h2>What you want</h2><div class="own three">${sel('goal','Goal',m.goal,Object.entries(gym.FIT))}${sel('level','Experience',m.level,[['1','New, or back after a break'],['2','Some: 6 months or more'],['3','A lot: 2 years or more']])}${sel('time','Time for each workout',m.time,[20,30,45,60,75,90].map(n=>[String(n),n+' minutes']))}</div>
<fieldset><legend>Days you can train</legend>${P.WD().map(n=>{const i=DN.indexOf(n);return chk('d-'+i,n,m.on.includes(i))}).join('')}</fieldset></section>
<section><h2>What you have</h2><fieldset><legend>Equipment. Leave all empty to train with your body only.</legend>${Object.entries(GEAR).map(([k,n])=>chk('g-'+k,n,m.gear.includes(k))).join('')}</fieldset><fieldset><legend>Cardio you like</legend>${Object.entries(gym.CARDIO).map(([k,n])=>chk('c-'+k,n,m.cardio.includes(k))).join('')}</fieldset>
<fieldset><legend>Go easy on</legend>${[['k','Knees'],['b','Lower back'],['s','Shoulders'],['w','Wrists'],['j','Jumping and noise']].map(([k,n])=>chk('a-'+k,n,m.avoid.includes(k))).join('')}</fieldset><div class="own three">${sel('imp','Units',imp?'1':'0',[['0','Kilograms and kilometres'],['1','Pounds and miles']])}</div></section>
<p class="dim" style="max-width:44em;margin-top:22px">If you have a heart condition, chest pain, dizziness, an injury, are pregnant or have been inactive for long, ask a doctor before you start. Stop an exercise that causes sharp pain.</p>
<div class="row"><button class="btn"${off()}>Make my program</button>${btn('xsave','Only save')}</div></form>`}};

function editor(){const d=docs.get(open),m=me(),v=(k,x)=>drafts['xu-'+k]??x;
 return `<div class="row bar">${btn('xback','All programs')}${d.auto?btn('xagain','Make another version'):''}${btn('xexj','Export as JSON')}${btn('xexc','Export as CSV')}${btn('xpdel','Delete program','btn del')}</div>
<label class="pname">Program name<input id="xp-name" data-plan="${esc(open)}" maxlength="80" value="${esc(drafts['xp-name']??d.t)}"${off()}></label>
<form class="use" data-k="xuse"><div class="own three"><label>Start on<input type="date" id="xu-d" required min="${P.LOW}" max="${P.HIGH}" value="${esc(v('d',P.clamp(P.today())))}"${off()}></label><label>For how long<select id="xu-n"${off()}>${[1,2,4,8,12,16].map(n=>`<option value="${n}"${String(v('n',8))==n?' selected':''}>${plural(n,'week')}</option>`).join('')}</select></label></div>
<fieldset><legend>Workout days</legend>${P.WD().map(n=>{const i=DN.indexOf(n);return `<label class="chk"><input type="checkbox" id="xu-w${i}"${v('w'+i,m.on.slice(0,6).includes(i))?' checked':''}${off()}>${n.slice(0,3)}</label>`}).join('')}</fieldset><label class="chk"><input type="checkbox" id="xu-grow"${v('grow',true)?' checked':''}${off()}>Build up week by week, with every fourth week lighter</label>
<div class="row"><button class="btn"${off()}>Put it on the calendar</button></div><p class="dim" style="margin-top:8px">The workouts take turns on these days. Days in that time are replaced, except those where you’ve already ticked a set.</p></form>
<div class="week pdays">${d.days.map((s,i)=>{const p='p:'+open+':'+i;return `<article><input class="sname" id="xn-${i}" data-day="${i}" maxlength="60" aria-label="Name of workout ${i+1}" value="${esc(drafts['xn-'+i]??s.t)}"${off()}><p class="dim">${s.x.length?`About ${gym.minutes(s.x)+(s.x.every(x=>x.u=='c')?0:5)} minutes`:'No exercises yet'}</p>${plain(p,s.x)}<div class="row">${btn('xpick','Add an exercise','btn q',` data-p="${p}"`)}${d.days.length>1?btn('xddel','Remove','btn del',` data-n="${i}" aria-label="Remove ${esc(s.t)}"`):''}</div></article>`}).join('')}</div>${d.days.length<14?`<div class="row">${btn('xdadd','Add a workout')}</div>`:''}`}
const SAMPLE='day,exercise,sets,reps,weight,rest,notes\r\nMonday,Barbell back squat,3,5-8,40 kg,2:00,\r\nMonday,Push-up,3,8-12,,90,Knees down if needed\r\nMonday,Plank,3,30 s,,45,\r\nThursday,One-arm dumbbell row,3,10-12,12 kg,90,\r\nThursday,Run,1,25 min,,,Easy pace\r\n';

// ---- setup and programs
const forget=x=>{for(const k of Object.keys(drafts))if(k.startsWith(x))delete drafts[k]};
function save(){const s=k=>$('xm-'+k).value,c=(p,o)=>o.filter(k=>$('xm-'+p+k).checked),on=c('d-',[0,1,2,3,4,5,6]);if(!on.length){toast('Choose at least one day');return null}
 const m={k:'gymme',t:'',goal:s('goal'),level:+s('level'),time:+s('time'),on,gear:c('g-',Object.keys(GEAR)).join(''),cardio:c('c-',Object.keys(gym.CARDIO)),avoid:c('a-',[...'kbswj']).join(''),imp:s('imp')=='1'};put('gym-me',m);forget('xm-');return m}
const addProgram=(t,D,o={})=>{const i=nid();if(!keep(i,{k:'gymplan',t,days:D,at:Date.now(),...o}))return false;tab='mine';open=i;forget('xu-');forget('xn-');delete drafts['xp-name'];draw();scrollTo(0,0);return true};
// Seven days a week would leave no rest, so six workouts are the most and one day stays free
const fitted=m=>gym.make({...m,on:m.on.slice(0,6)});
function make(m=me()){const D=fitted(m);if(!D.length)return toast('Nothing fits those choices. Add cardio or equipment.');if(addProgram(gym.FIT[m.goal]+', '+plural(D.length,'day')+' a week',D,{auto:1}))toast('Look it over, change what you like, then put it on the calendar.')}
function lay(set,msg){const undo=snap(set.map(([s])=>'gd-'+s));for(const[s,x,t]of set)store('d:'+s,x,t);draw();toast(msg,undo)}
function use(){const d=docs.get(open),f=$('xu-d').value,n=+$('xu-n').value,on=[0,1,2,3,4,5,6].filter(i=>$('xu-w'+i).checked),grow=$('xu-grow').checked,D=d?.days.filter(s=>s.x.length)||[];if(!D.length)return toast('Add some exercises first');if(!P.real(f)||f!=P.clamp(f))return;if(!on.length)return toast('Choose at least one day');
 const set=[];let c=0,added=0;for(let i=0;i<n*7;i++){const s=plus(f,i),logged=at('d:'+s).some(doneN);if(s!=P.clamp(s))break;if(on.includes(wd(s))){const S=D[c++%D.length];if(!logged){set.push([s,gym.week(S.x,Math.floor(i/7),grow),S.t]);added++}}else if(!logged&&at('d:'+s).length)set.push([s,[],''])}
 if(!added)return toast('None of those days are free');forget('xu-');tab='plan';P.go(set.find(x=>x[1].length)[0]);lay(set,'Added '+plural(added,'workout'));scrollTo(0,0)}
function download(name,type,s){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const slug=s=>s.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').toLowerCase()||'program';
$('xfile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!P.ready())return;if(f.size>2e6)return toast('That file is too big to be a program.');
 try{const r=gym.read(await f.text(),f.name.replace(/\.\w+$/,''));if(addProgram(r.name,r.days))toast('Imported '+plural(r.days.length,'workout')+'. Check it, then put it on the calendar.')}catch(x){toast(x.message)}};
const change=(i,f)=>{const p='d:'+P.date();store(p,at(p).map(x=>x.i==i?f(x):x))};
const field=(i,n,j)=>{const e=$(`gs-${i}-${n}-${j}`);return e&&e.value!==''?diet.num(e.value,1e4):null};
const setLog=(x,n,v)=>{const log=Array.from({length:Math.max(n+1,x.log?.length||0)},(_,i)=>x.log?.[i]||null);log[n]=v;return{...x,log:log.some(Boolean)?log:undefined}};

// ---- the rest timer, which keeps running while other pages are open
let end=0,tm=0;const rest=$('rest');
function tock(){const s=Math.ceil((end-Date.now())/1000);if(s<=0){clearInterval(tm);rest.firstElementChild.textContent='Rest is over. Next set!';try{navigator.vibrate?.(200)}catch{}setTimeout(()=>{if(Date.now()>=end)rest.hidden=true},5000);return}rest.firstElementChild.textContent='Rest '+clock(s)}
function pause(s){clearInterval(tm);end=Date.now()+s*1000;rest.hidden=false;tock();tm=setInterval(tock,500)}
const stopRest=()=>{clearInterval(tm);end=0;rest.hidden=true};

// ---- the dialog: look at an exercise, choose one, or edit one
const dlg=$('xdlg');dlg.addEventListener('close',()=>{M=null;dlg.innerHTML='';draw()});
const show=h=>{dlg.innerHTML=h;if(!dlg.open)dlg.showModal();dlg.scrollTop=0};
const KIND={squat:'Squats',hinge:'Hip hinges',lunge:'Lunges and steps',glute:'Glutes',pushh:'Chest presses',pushv:'Shoulder presses',pullh:'Rows',pullv:'Pull-ups and pulldowns',delt:'Shoulders',bi:'Biceps',tri:'Triceps',calf:'Calves',core:'Core',cond:'Heart rate up',cardio:'Cardio',mob:'Mobility'};
const facts=x=>[[...x.muscles].map(m=>MUSCLES[m]).join(', '),[...x.gear].map(g=>GEAR[g]).join(', ')||'No equipment',['Easy to learn','Some practice','Hard'][x.level-1]].join('. ')+'.';
function look(p,i){const l=at(p),n=l.findIndex(x=>x.i==i),x=l[n];if(!x)return;M={p,i};const X=has(x.e)&&EXERCISES[x.e];
 show(`<h2 id="xd-h">${esc(gym.name(x.e))}</h2><p style="margin-top:8px"><strong>${esc(aim(x)+extra(x))}</strong></p>${X?`<p class="dim">${facts(X)}</p><h3>How to do it</h3><p class="how">${X.how}</p>`:''}${x.note?`<h3>Notes</h3><p class="how">${esc(x.note)}</p>`:''}
<div class="row"><button class="btn" data-a="xdone" autofocus>Close</button>${btn('xedit','Edit')}${btn('xswap','Swap')}${n?btn('xup','Move up'):''}${btn('xdel','Delete','btn del')}</div>`)}
function pick(p,i){M={p,i,q:''};show(`<h2 id="xd-h">${i?'Swap for another exercise':'Add an exercise'}</h2><div class="row">${btn('xwrite','Write my own exercise')}</div><label>Search<input id="xd-q" type="search" placeholder="Name, muscle or equipment" autocomplete="off"></label><div id="xd-l"></div><div class="row"><button class="btn q" data-a="xdone">Cancel</button></div>`);fill()}
function fill(){const m=me(),q=M.q.toLowerCase(),old=M.i&&at(M.p).find(x=>x.i==M.i),kind=old&&has(old.e)&&EXERCISES[old.e].kind,mine=[...new Set([...docs.values()].flatMap(d=>d.k=='gymday'?d.x:d.k=='gymplan'?d.days.flatMap(s=>s.x):[]).filter(x=>!has(x.e)).map(x=>x.e))];
 const ok=x=>[...x.gear].every(g=>m.gear.includes(g))?0:1,li=([k,x])=>`<li><button class="it" data-a="xchoose" data-e="${esc(k)}">${esc(x.n)}<small>${facts(x)}</small></button></li>`;
 const l=Object.entries(EXERCISES).filter(([,x])=>!q||(x.n+' '+facts(x)+' '+KIND[x.kind]).toLowerCase().includes(q)),own=mine.filter(n=>!q||n.toLowerCase().includes(q)),K=Object.keys(KIND).sort((a,b)=>(b==kind)-(a==kind));
 $('xd-l').innerHTML=(own.length?`<h3>My own</h3><ul class="list">${own.map(n=>`<li><button class="it" data-a="xchoose" data-e="${esc(n)}">${esc(n)}</button></li>`).join('')}</ul>`:'')+K.map(k=>{const s=l.filter(([,x])=>x.kind==k).sort((a,b)=>ok(a[1])-ok(b[1])||a[1].level-b[1].level);return s.length?`<h3>${KIND[k]}</h3><ul class="list">${s.map(li).join('')}</ul>`:''}).join('')||'<p class="dim" style="margin-top:12px">Nothing matches that. You can write it as your own exercise.</p>'}
const names=()=>Object.entries(EXERCISES);
function write(p,x){M={p,i:x?.i,x};if(!$('moves').children.length)$('moves').innerHTML=names().map(([,e])=>`<option value="${esc(e.n)}">`).join('');const u=x?.u||'r',n=(id,l,v,a='')=>`<label>${l}<input id="xe-${id}" type="number" inputmode="decimal" step="any" min="0" value="${v??''}" ${a}></label>`;
 show(`<form data-k="xentry"><h2 id="xd-h">${x?'Edit exercise':'Write an exercise'}</h2><label>Name<input id="xe-t" list="moves" required maxlength="80" value="${esc(x&&gym.name(x.e))}" autocomplete="off"></label><label>Counted in<select id="xe-u">${[['r','Repetitions'],['t','Seconds'],['c','Minutes']].map(([k,t])=>`<option value="${k}"${k==u?' selected':''}>${t}</option>`).join('')}</select></label>
<div class="nin">${n('n','Sets',x?.n??3,'required max="20" step="1"')}${n('lo','From',x?.lo??8,'required max="3600"')}${n('hi','To',x?.hi??12,'max="3600"')}</div><div class="nin">${n('w',`Weight, ${unit()} (optional)`,x?.w?out(x,x.w):'')}${n('rest','Rest, seconds',x?.rest??90,'max="900"')}</div><label>Notes<textarea id="xe-note" rows="2" maxlength="400">${esc(x?.note)}</textarea></label>
<div class="row"><button class="btn">Save</button><button type="button" class="btn q" data-a="xdone">Cancel</button></div></form>`)}
dlg.addEventListener('input',e=>{const t=e.target;if(t.id=='xd-q'){M.q=t.value.trim();fill()}else if(t.id=='xe-t'){const x=names().find(([,x])=>x.n.toLowerCase()==t.value.trim().toLowerCase());if(x)$('xe-u').value=x[1].unit}});
function saveEntry(){const t=$('xe-t').value.trim(),v=k=>diet.num($('xe-'+k).value),k=names().find(([,x])=>x.n.toLowerCase()==t.toLowerCase())?.[0]||t,u=$('xe-u').value,p=M.p,L=at(p),x=M.x;if(!t)return;
 const n=gym.exercise({i:x?.i,e:k,u,n:v('n'),lo:v('lo'),hi:v('hi'),w:back({u:has(k)?EXERCISES[k].unit:u},v('w')),rest:v('rest'),note:$('xe-note').value,log:x?.e==k?(L.find(y=>y.i==x.i)||x).log:undefined});
 if(store(p,x&&L.some(y=>y.i==x.i)?L.map(y=>y.i==x.i?n:y):[...L,n])===false)return;dlg.close()}

const A={
 xtab:b=>{tab=b.dataset.t;draw();scrollTo(0,0)},xspan:b=>{span=b.dataset.t;draw()},xgo:b=>{tab='plan';P.go(b.dataset.d);draw();scrollTo(0,0)},
 xset:b=>{const i=b.dataset.i,n=+b.dataset.s,d=P.date(),p='d:'+d,x=at(p).find(x=>x.i==i);if(!x)return;const s=x.log?.[n];
  if(s?.[2])change(i,x=>setLog(x,n,[s[0],s[1],0]));else{const H=history(),was=last(x.e,d,H),g=guess(x,n,was,gym.next(x,was,step())),a=field(i,n,0),w=field(i,n,1),set=[a??s?.[0]??0,w===null?s?.[1]??g[1]:back(x,w),1];if(!set[0])set[0]=g[0];change(i,x=>setLog(x,n,set));
   const[a2,b2]=tally(at(p));if(a2==b2){stopRest();toast('Workout done. Well done!')}else if(x.rest&&d==P.clamp(P.today()))pause(x.rest)}
  forget(`gs-${i}-${n}-`);draw()},
 xall:()=>{const d=P.date(),p='d:'+d,H=history(),undo=snap(['gd-'+d]);store(p,at(p).map(x=>{const was=last(x.e,d,H),tip=gym.next(x,was,step());return{...x,log:Array.from({length:x.n},(_,n)=>{const s=x.log?.[n],g=guess(x,n,was,tip);return[s?.[0]||g[0],s?.[1]||g[1],1]})}}));forget('gs-');draw();toast('Workout done. Well done!',undo)},
 xview:b=>look(b.dataset.p,b.dataset.i),xpick:b=>pick(b.dataset.p),xdone:()=>dlg.close(),xswap:()=>pick(M.p,M.i),xedit:()=>write(M.p,at(M.p).find(x=>x.i==M.i)),xwrite:()=>write(M.p),
 xchoose:b=>{const e=b.dataset.e,{p,i}=M,L=at(p),m=me();if(!has(e))return write(p,{i,e,u:'r',n:3,lo:8,hi:12,rest:90});const n=gym.entry(m,e),old=L.find(x=>x.i==i);if(old&&old.u==n.u)Object.assign(n,{n:old.n,lo:old.lo,hi:old.hi,rest:old.rest});if(store(p,i?L.map(x=>x.i==i?n:x):[...L,n])!==false)dlg.close()},
 xup:()=>{const L=[...at(M.p)],n=L.findIndex(x=>x.i==M.i);if(n>0){[L[n-1],L[n]]=[L[n],L[n-1]];store(M.p,L)}dlg.close()},
 xdel:()=>{const{p,i}=M,undo=snap([p[0]=='d'?'gd-'+p.slice(2):p.split(':')[1]]);store(p,at(p).filter(x=>x.i!=i));dlg.close();toast('Deleted',undo)},
 xrest:stopRest,
 xclear:()=>{const R=range(),free=R.filter(s=>at('d:'+s).length&&!at('d:'+s).some(doneN));free.length?lay(free.map(s=>[s,[],'']),'Cleared. Workouts you’ve started are kept.'):toast('Workouts you’ve started are kept. There is nothing else to clear.')},
 xkeep:()=>{const D=range().map(s=>box('d:'+s)).filter(B=>B.x.length).slice(0,14).map((B,i)=>({t:B.t||'Workout '+(i+1),x:fresh(B.x)}));if(addProgram(span=='week'?'Week '+P.wn(P.date()):MN[mi(P.date())],D))toast('Saved. Give it a name if you like.')},
 xsave:()=>{if(save()){draw();toast('Saved')}},xmake:()=>{if(docs.has('gym-me'))make();else{tab='you';draw();scrollTo(0,0)}},
 xagain:()=>{const d=docs.get(open),undo=snap([open]),D=fitted(me());if(D.length&&keep(open,{...d,days:D})){forget('xn-');draw();toast('Made another version',undo)}},
 xnew:()=>addProgram('My program',[{t:'Workout 1',x:[]}]),xopen:b=>{open=b.dataset.i;forget('xn-');delete drafts['xp-name'];draw();scrollTo(0,0)},xback:()=>{open=null;forget('xu-');forget('xn-');draw();scrollTo(0,0)},
 xdadd:()=>{const d=docs.get(open);keep(open,{...d,days:[...d.days,{t:'Workout '+(d.days.length+1),x:[]}]});draw()},xddel:b=>{const d=docs.get(open),undo=snap([open]);forget('xn-');keep(open,{...d,days:d.days.filter((_,i)=>i!=b.dataset.n)});draw();toast('Workout removed',undo)},
 xpdel:()=>{const i=open,undo=snap([i]);open=null;del(i);draw();scrollTo(0,0);toast('Program deleted',undo)},
 ximport:()=>$('xfile').click(),xsample:()=>download('exercise-program-example.csv','text/csv','\uFEFF'+SAMPLE),
 xexj:()=>{const d=docs.get(open);download(slug(d.t)+'.json','application/json',gym.toJSON(d.t,d.days))},xexc:()=>{const d=docs.get(open);download(slug(d.t)+'.csv','text/csv',gym.toCSV(d.days))}};

function view(){const d=P.date(),R=range(),m=mi(P.clamp(d)),cal=tab=='plan',name={plan:'Exercise',mine:'Programs',log:'Progress',you:'Setup'}[tab];
 $('hero').innerHTML=P.hero(m,name,cal?span=='week'?nice(R[0])+' to '+full(R.at(-1)):MN[m]+' '+d.slice(0,4):{mine:'Yours, made for you or imported',log:'What you’ve done so far',you:'What your programs are built around'}[tab],cal?P.nav(R[0]>P.LOW,plus(R.at(-1),1)<=P.HIGH,' '+span):'');
 return tabs()+'<div class="gym">'+T[tab]()+'</div>'}
// Checks an entry from a backup. Returns a safe copy, or null if it isn't one of this page's.
function fix(i,d){if(d.k=='gymday')return/^gd-/.test(i)&&P.real(i.slice(3))?{k:d.k,t:diet.text(d.t,60),x:gym.list(d.x)}:null;
 if(d.k=='gymplan'){const D=gym.sessions(d.days);return D.length?{k:d.k,t:diet.text(d.t,80)||'My program',at:diet.num(d.at,1e14),days:D,...(d.auto?{auto:1}:{})}:null}
 if(d.k=='gymme'&&i=='gym-me'){const s=(x,o)=>[...String(o)].filter(k=>String(x||'').includes(k)).join(''),on=(Array.isArray(d.on)?d.on:[]).filter(n=>[0,1,2,3,4,5,6].includes(n));return{k:d.k,t:'',goal:diet.has(gym.FIT,d.goal)?d.goal:'fit',level:[1,2,3].includes(d.level)?d.level:1,time:Math.max(20,Math.min(90,diet.num(d.time)||45)),on:on.length?[...new Set(on)]:NONE.on,gear:s(d.gear,'dbnpkrm'),cardio:(Array.isArray(d.cardio)?d.cardio:[]).filter(c=>diet.has(gym.CARDIO,c)),avoid:s(d.avoid,'kbswj'),imp:!!d.imp}}
 return null}
return{view,actions:A,fix,weekly:()=>span=='week',submit:k=>({xme:()=>{const m=save();if(m)make(m)},xuse:use,xentry:saveEntry})[k],
 change(t){if(t.dataset.xs){const n=+t.dataset.s,i=t.dataset.xs;change(i,x=>{const s=x.log?.[n],a=field(i,n,0),w=field(i,n,1),v=[a||0,w===null?0:back(x,w),a===0?0:s?.[2]||0];return setLog(x,n,v[0]||v[1]?v:null)});delete drafts[t.id]}
  else if(t.id=='xl-e'){seen=t.value;delete drafts['xl-e'];draw()}
  else if(t.id=='xp-name'||t.dataset.day){const id=t.dataset.plan||open,d=docs.get(id),n=t.value.trim();delete drafts[t.id];if(d&&n)put(id,t.dataset.day?{...d,days:d.days.map((s,i)=>i==t.dataset.day?{...s,t:n}:s)}:{...d,t:n})}},
 place:()=>[tab,span,open],recall(a){if(!Array.isArray(a))return;if(diet.has(T,a[0]))tab=a[0];if(a[1]=='month')span='month';if(typeof a[2]=='string')open=a[2]}}};
