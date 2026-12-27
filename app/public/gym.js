// The logic behind the Exercise page: making programs, progress from week to week, and reading and writing programs. No page code here.
// One exercise in a workout: {i, e: key or own name, u: unit, n: sets, lo, hi: target, w: kg if given, rest: seconds, note, log:[[amount, kg or km, done]]}
const gym=(()=>{
const has=Object.hasOwn,{text,id}=diet,num=(x,hi)=>Math.round(diet.num(x,hi)*100)/100;
const name=e=>has(EXERCISES,e)?EXERCISES[e].n:e;
const FIT={strength:'Get stronger',muscle:'Build muscle',fit:'Get fit all round',lose:'Lose weight and keep muscle',endure:'Better stamina',move:'Move and feel better'};
const CARDIO={walk:'Walking',run:'Running',cycle:'Cycling',swim:'Swimming',rower:'Rowing machine'};

// ---- making a program
const FULL=[['Full body A',['squat','pushh','pullh','hinge','core','delt','bi','calf']],['Full body B',['hinge','pushv','pullv','lunge','core','tri','glute','calf']],['Full body C',['lunge','pushh','pullv','glute','core','delt','bi','tri']]];
const UPPER=[['Upper body A',['pushh','pullh','pushv','pullv','bi','tri','core']],['Upper body B',['pullv','pushh','pullh','pushv','delt','tri','bi']]];
const LOWER=[['Lower body A',['squat','hinge','lunge','core','calf','glute']],['Lower body B',['hinge','squat','glute','core','lunge','calf']]];
const PUSH=['Push',['pushh','pushv','pushh','tri','delt','core']],PULL=['Pull',['pullv','pullh','hinge','bi','pullh','core']],LEGS=['Legs',['squat','hinge','lunge','glute','calf','core']];
const split=n=>n<=3?FULL.slice(0,Math.max(1,n)):n==4?[UPPER[0],LOWER[0],UPPER[1],LOWER[1]]:n==5?[UPPER[0],LOWER[0],PUSH,PULL,LEGS]:[PUSH,PULL,LEGS,PUSH,PULL,LEGS];
// If someone has nothing for a movement, the nearest one takes its place
const NEXT={pullv:'pullh',pushv:'delt',lunge:'glute',squat:'glute',bi:'pullh',tri:'pushh',delt:'pushh',hinge:'glute'};
const MAIN=['squat','hinge','lunge','pushh','pushv','pullh','pullv'];
const time=x=>x.u=='c'?x.n*x.lo*60:x.n*((x.u=='t'?(x.lo+x.hi)/2+10:40)+x.rest);
const minutes=l=>Math.round(l.reduce((a,x)=>a+time(x),0)/60);
function options(me,kind){const gear=me.gear+'';return Object.entries(EXERCISES).filter(([,x])=>x.kind==kind&&[...x.gear].every(g=>gear.includes(g))&&x.level<=me.level+(me.goal=='strength'&&x.gear.includes('b')?1:0)&&![...x.strain].some(s=>me.avoid.includes(s)))}
const target=(me,kind,x,first)=>{const g=me.goal,lv=me.level;let n=lv==1?2:3,lo=8,hi=12,rest=90;
 if(x.unit=='t')return{n,lo:kind=='mob'?30:[20,30,40][lv-1],hi:kind=='mob'?45:[30,45,60][lv-1],rest:kind=='mob'?15:45};
 if(g=='strength'&&MAIN.includes(kind)&&first&&x.gear)return{n:lv==1?3:lv==2?4:5,lo:lv==1?5:3,hi:lv==1?8:lv==2?6:5,rest:lv==1?120:180};
 if(g=='strength')rest=90;else if(g=='muscle'){n=lv==1?3:first?4:3;rest=first?120:75}else{lo=10;hi=15;rest=60;n=lv==1?2:3}
 if(!x.gear){lo=Math.max(lo,8);hi=Math.max(hi,15)}if(['calf','delt'].includes(kind)){lo=12;hi=15;rest=Math.min(rest,60)}
 return{n,lo,hi,rest}};
const entry=(me,e,o={})=>{const x=EXERCISES[e];return{i:id(),e,u:x.unit,...(x.unit=='c'?{n:1,lo:20,hi:20,rest:0}:target(me,x.kind,x,false)),...o}};
function make(me,rnd=Math.random){const used=new Map(),room=me.time-5;
 const pick=(kind,today)=>{let o=options(me,kind).filter(([k])=>!today.has(k));if(!o.length&&NEXT[kind])o=options(me,NEXT[kind]).filter(([k])=>!today.has(k));if(!o.length)return null;
  // Exercises with equipment and at the person's level come first, and ones already in the program come last
  const score=([k,x])=>(x.gear?['strength','muscle'].includes(me.goal)?4:2:0)+x.level*.8-(used.get(k)||0)*2.5+rnd()*2.2;return o.map(x=>[x,score(x)]).sort((a,b)=>b[1]-a[1])[0][0]};
 const session=([t,kinds],room,end=[])=>{const x=[],today=new Set();let left=room*60-end.reduce((a,b)=>a+time(b),0);
  kinds.forEach((kind,i)=>{const o=pick(kind,today);if(!o)return;const g=entry(me,o[0],target(me,o[1].kind,o[1],i<2));if(time(g)>left){if(x.length>=3||g.n<3)return;g.n=2;if(time(g)>left&&x.length>1)return}
   left-=time(g);today.add(o[0]);used.set(o[0],(used.get(o[0])||0)+1);x.push(g)});
  // Time left over goes to more sets, the first exercises above all
  for(const g of[...x,...x.slice(0,3)])if(g.n<(me.level==1?3:x.indexOf(g)<3?5:4)&&left>time(g)/g.n){left-=time(g)/g.n;g.n++}
  return{t,x:[...x,...end]}};
 const car=(m,note)=>me.cardio.length?[{...entry(me,me.cardio[Math.floor(rnd()*me.cardio.length)]),lo:m,hi:m,note}]:[];
 const conditioning=n=>options(me,'cond').sort(()=>rnd()-.5).slice(0,n).map(([k,x])=>entry(me,k,x.unit=='t'?{n:3,lo:30,hi:40,rest:30}:{n:3,lo:6,hi:10,rest:45}));
 const flow=t=>({t,x:options(me,'mob').sort(()=>rnd()-.5).slice(0,Math.max(4,Math.min(8,Math.round(room/2.2)))).map(([k])=>entry(me,k,{n:room>=35?3:2}))});
 const n=me.on.length;let S;
 if(me.goal=='move'){S=Array.from({length:n},(_,i)=>i%2?session(FULL[(i>>1)%3],room):flow('Mobility '+'ABC'[(i>>1)%3]))}
 else if(me.goal=='endure'&&me.cardio.length){const easy=m=>({t:'Easy day',x:car(m,'Easy pace. You should be able to talk the whole time.')}),reps=Math.max(4,Math.min(10,Math.floor((room-15)/4)));
  const hard={t:'Intervals',x:car(room,`10 minutes easy, then ${reps} times 2 minutes hard and 2 minutes easy. Finish easy.`)},long={t:'Long day',x:car(Math.round(me.time*1.3/5)*5,'Slow and steady. Longer than the other days.')},str=i=>session(FULL[i%3],room);
  const start=me.level==1?easy(room):hard;S=[[long],[start,long],[start,str(0),long],[start,str(0),easy(room),long],[hard,str(0),easy(room),str(1),long],[hard,str(0),easy(room),str(1),easy(room),long]][n-1]}
 else if((me.goal=='lose'||me.goal=='fit')&&n>=4){const c=n>=5?2:1,L=split(Math.min(3,n-c));S=L.map(l=>session(l,room,room>=35?conditioning(1):[]));const fill=n-S.length;
  for(let i=0;i<fill;i++){const x=car(room,i?'Alternate 1 minute fast and 2 minutes easy after a 5 minute warm-up.':'A steady pace where you can still talk.');S.splice(Math.min(S.length,1+i*2),0,x.length?{t:'Cardio',x}:{t:'Conditioning',x:conditioning(4)})}}
 else{const end=me.goal=='lose'||me.goal=='fit'?room>=35?car(Math.round(room*.3/5)*5,'At the end, at a steady pace.'):conditioning(1):[];S=split(n).map(l=>session(l,room,end));if(n==6)S.forEach((s,i)=>s.t+=i<3?' A':' B')}
 return S.filter(s=>s.x.length)}

// ---- progress. Every fourth week is lighter. Times and distances grow by a few percent a week, repetitions stay in their range and the weight grows.
function week(list,n,grow){const light=grow&&n%4==3,step=grow?n-Math.floor((n+1)/4):0;
 return list.map(x=>{const y={...x,i:id(),log:undefined};if(!grow)return y;
  if(x.u=='c'){const m=Math.max(5,Math.round(x.lo*(1+.07*Math.min(step,9))*(light?.7:1)));y.lo=m;y.hi=Math.max(m,x.hi>x.lo?Math.round(x.hi*m/x.lo):m)}
  else{if(light&&x.n>2)y.n=x.n-1;if(x.u=='t'&&!light&&!(has(EXERCISES,x.e)&&EXERCISES[x.e].kind=='mob')){y.lo=Math.min(180,x.lo+5*step);y.hi=Math.min(180,x.hi+5*step)}}
  return y})}
const doneSets=x=>(x.log||[]).slice(0,x.n).filter(s=>s?.[2]);
// What to do next, from the last time the exercise was logged. up: the smallest weight step in kg.
function next(x,last,up){if(!last||x.u!='r')return null;const s=doneSets(last);if(!s.length)return null;const w=Math.max(...s.map(a=>a[1]||0)),top=s.filter(a=>(a[1]||0)==w),full=doneSets(last).length>=last.n;
 if(!w)return{w:0,up:full&&s.every(a=>a[0]>=last.hi)?'reps':''};
 if(full&&s.every(a=>a[0]>=last.hi)&&top.length==s.length)return{w:w+up,up:'more'};
 if(top.length>1&&top.every(a=>a[0]<last.lo))return{w:Math.max(up,w-up),up:'less'};
 return{w,up:''}}
// Estimated weight for one repetition (Epley)
const max=(r,w)=>r>=1&&w>0&&r<=12?r==1?w:w*(1+r/30):0;

// ---- checking entries that come from a file
function exercise(x){if(!x||typeof x!='object')return null;const e=text(x.e,80);if(!e)return null;const u=has(EXERCISES,e)?EXERCISES[e].unit:['r','t','c'].includes(x.u)?x.u:'r',cap=u=='r'?999:u=='t'?3600:1000;
 const lo=Math.round(num(x.lo,cap))||(u=='r'?8:u=='t'?30:20),hi=Math.max(lo,Math.round(num(x.hi,cap))||lo),log=(Array.isArray(x.log)?x.log:[]).slice(0,20).map(s=>Array.isArray(s)?[num(s[0],1e4),num(s[1],2000),s[2]?1:0]:null);
 return{i:/^[\w-]{1,40}$/.test(x.i)?x.i:id(),e,u,n:Math.max(1,Math.min(20,Math.round(num(x.n,20))||1)),lo,hi,rest:Math.round(num(x.rest,900)),...(num(x.w,1000)?{w:num(x.w,1000)}:{}),...(text(x.note,400)?{note:text(x.note,400)}:{}),...(log.some(Boolean)?{log}:{})}}
const list=a=>{const seen=new Set();return(Array.isArray(a)?a:[]).slice(0,30).map(exercise).filter(Boolean).map(x=>{if(seen.has(x.i))x.i=id();seen.add(x.i);return x})};
const sessions=a=>(Array.isArray(a)?a:[]).slice(0,14).map((d,i)=>({t:text(d?.t,60)||'Workout '+(i+1),x:list(d?.x)}));

// ---- programs as files
const KEYS={day:['day','workout','session','date','weekday'],name:['exercise','name','movement','lift','activity'],sets:['sets','set'],reps:['reps','rep','repetitions','target','amount','time','duration'],weight:['weight','load','kg','weight (kg)','lb','lbs','weight (lb)','weight (lbs)'],rest:['rest','rest (s)','rest (seconds)','rest seconds'],note:['notes','note','comment','comments','how']};
const column=k=>{k=String(k).toLowerCase().replace(/^\uFEFF/,'').trim();return Object.keys(KEYS).find(n=>KEYS[n].includes(k))};
let known;const keyOf=n=>(known??=new Map(Object.entries(EXERCISES).map(([k,x])=>[x.n.toLowerCase(),k]))).get(n.toLowerCase())||n;
// Reads '8-12', '30 s', '20 min' or '3x10'
function goal(s,e){s=String(s??'').toLowerCase().replace(/[–—]| to /g,'-');const v=/(\d+(?:[.,]\d+)?)(?:\s*(?:s|sec|min)?\s*-\s*(\d+(?:[.,]\d+)?))?/.exec(s.replace(/^\s*\d+\s*[x×]\s*(?=\d)/,'')),a=v?+v[1].replace(',','.'):0,b=v?.[2]?+v[2].replace(',','.'):a,sets=/^\s*(\d+)\s*[x×]\s*\d/.exec(s)?.[1],min=/min|\dm\b|\d\s*'/.test(s),sec=/\d\s*(s|sec|secs|seconds?|")(\b|$)/.test(s);
 const known=has(EXERCISES,e)&&EXERCISES[e].unit,u=known||(min?'c':sec?'t':'r'),k=u=='t'&&min?60:u=='c'&&sec?1/60:1;return{u,lo:a*k,hi:b*k,sets}}
const seconds=s=>{s=String(s??'').toLowerCase();const c=/(\d+):(\d\d)/.exec(s);return c?+c[1]*60+ +c[2]:diet.num(s,900)*(/min|\dm\b/.test(s)?60:1)};
function row(o){const g={},pounds={};for(const[k,v]of Object.entries(o)){const c=column(k);if(c&&g[c]===undefined&&v!==''&&v!=null){g[c]=v;if(/lb/i.test(k))pounds.w=1}}
 const n=text(g.name,80);if(!n)return null;const e=keyOf(n),t=goal(g.reps,e),w=diet.num(g.weight,2000)*(pounds.w||/lb/i.test(String(g.weight))?.45359237:1);
 return{day:text(g.day,60),x:exercise({e,u:t.u,n:diet.num(g.sets,20)||t.sets,lo:t.lo,hi:t.hi,w,rest:g.rest===undefined?(t.u=='c'?0:90):seconds(g.rest),note:g.note})}}
function read(s,title){s=s.replace(/^\uFEFF/,'').trim();let t=text(title,80),S,rows=null;
 if(/^[[{]/.test(s)){let o;try{o=JSON.parse(s)}catch{throw Error('That file is damaged and can’t be read.')}
  if(o?.format=='planner-meals')throw Error('That is a meal plan. Import it on the Meals page.');
  if(Array.isArray(o)&&Array.isArray(o[0])&&o[0].length==2&&typeof o[0][0]=='string')throw Error('That is a planner backup. Restore it in Settings instead.');
  t=text(o.name,80)||t;const L=Array.isArray(o)?o:o.workouts??o.days??o.sessions;if(!Array.isArray(L))throw Error('No workouts were found in that file.');
  if(L.some(d=>Array.isArray(d?.exercises)))S=L.map((d,i)=>({t:text(d?.name??d?.day,60)||'Workout '+(i+1),x:(Array.isArray(d?.exercises)?d.exercises:[]).map(x=>x&&typeof x=='object'?row(x)?.x:row({name:x})?.x).filter(Boolean)}));else rows=L.filter(x=>x&&typeof x=='object').map(row)}
 else{const[head,...rest]=diet.cells(s);if(!(head||[]).map(column).includes('name'))throw Error('The first line needs column names, such as: day, exercise, sets, reps, weight, rest, notes.');
  if(rest.length&&head.some(h=>/^meal$|kcal|calories/i.test(h)))throw Error('That looks like a meal plan. Import it on the Meals page.');
  rows=rest.map(c=>row(Object.fromEntries(head.map((h,i)=>[h,(c[i]??'').replace(/^'(?=[=+\-@])/,'')]))))}
 if(rows){let d='';const m=new Map();for(const r of rows.filter(Boolean)){d=r.day||d||'1';if(!m.has(d))m.set(d,[]);m.get(d).push(r.x)}S=[...m].map(([d,x])=>({t:/^\d+$/.test(d)?'Workout '+d:d,x}))}
 S=S.filter(d=>d.x.length);if(!S.length)throw Error('No exercises were found in that file.');if(S.length>14)throw Error('A program can have up to 14 different workouts. That one has '+S.length+'.');return{name:t||'Imported program',days:sessions(S)}}
const amount=x=>(x.lo==x.hi?x.lo:x.lo+'-'+x.hi)+(x.u=='t'?' s':x.u=='c'?' min':'');
const flat=x=>({exercise:name(x.e),sets:x.n,reps:amount(x),weight:x.w?Math.round(x.w*10)/10+' kg':'',rest:x.rest,notes:x.note||''});
const toJSON=(name,days)=>JSON.stringify({format:'planner-exercise',version:1,name,workouts:days.map(d=>({name:d.t,exercises:d.x.map(flat)}))},null,1);
const toCSV=days=>'\uFEFF'+[['day','exercise','sets','reps','weight','rest','notes'],...days.flatMap(d=>d.x.map(x=>[d.t,...Object.values(flat(x))]))].map(r=>r.map(diet.cell).join(',')).join('\r\n')+'\r\n';
return{FIT,CARDIO,name,make,entry,options,minutes,week,next,max,doneSets,exercise,list,sessions,read,toJSON,toCSV,amount}})();
