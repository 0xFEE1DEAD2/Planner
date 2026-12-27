// The arithmetic behind the Meals page: targets, plan making, and reading and writing plans. No page code here.
const diet=(()=>{
const has=Object.hasOwn,num=(x,hi=1e5)=>{const n=typeof x=='number'?x:parseFloat(String(x??'').replace(/[^\d.,-]/g,'').replace(/^(\d{1,3}(?:,\d{3})+)(?=\.|$)/,a=>a.replace(/,/g,'')).replace(',','.'));return n>0?Math.min(n,hi):0};
const text=(x,n)=>typeof x=='string'||typeof x=='number'?String(x).trim().slice(0,n):'';
const zero=()=>[0,0,0,0,0],add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k),tidy=m=>m.map((x,i)=>i?Math.round(x*10)/10:Math.round(x));
const SLOTS={b:'Breakfast',l:'Lunch',d:'Dinner',s:'Snack'};
// Nutrition of a list of [food, grams]. Foods that aren't in the table count as nothing.
const sum=f=>f.reduce((a,[k,g])=>has(FOODS,k)?add(a,FOODS[k].per,g/100):a,zero());
const total=list=>list.reduce((a,x)=>add(a,x.m),zero());
let last=0;const id=()=>(last=Math.max(last+1,Date.now()*1000)).toString(36);

// ---- targets
// Mifflin-St Jeor for energy at rest, times an activity factor, with 7700 kcal for each kg of weight change.
const FLOOR={f:1200,m:1500,x:1350};
const bmi=(w,h)=>w/(h/100)**2;
// US Navy tape-measure formula for body fat, in percent
function fat(sex,h,b){const l=Math.log10,{waist:w,neck:n,hip}=b;if(!w||!n||w<=n||sex=='x'||sex=='f'&&!(hip>0))return null;
 const x=sex=='m'?495/(1.0324-.19077*l(w-n)+.15456*l(h))-450:495/(1.29579-.35004*l(w+hip-n)+.221*l(h))-450;return x>=3&&x<=65?x:null}
function targets(me,body){const{sex,h,age}=me,w=body.w,notes=[];if(!(w&&h&&age))return null;
 if(age<18)return{young:true,notes:['Energy needs change quickly before 18, so there are no targets here. You can still write meals and see what is in them.']};
 const B=bmi(w,h),rest=10*w+6.25*h-5*age+(sex=='m'?5:sex=='f'?-161:-78),use=rest*me.act;let rate=me.goal,aim=me.aim||0,change=0;
 const thin=B<18.5,careful=me.preg||thin;
 if(rate<0&&me.preg){rate=0;notes.push('Losing weight isn’t planned during pregnancy or breastfeeding, and needs are higher than this estimate. Ask your midwife or doctor what is right for you.')}
 else if(me.preg)notes.push('Needs are higher during pregnancy and breastfeeding than this estimate. Ask your midwife or doctor what is right for you.');
 else if(rate<0&&thin){rate=0;notes.push('Your weight is already below the healthy range for your height, so the target keeps it steady instead of lowering it. A doctor can help if you’re unsure.')}
 if(rate<0&&aim){const low=18.5*(h/100)**2;if(aim<low){aim=low;notes.push('Your goal weight was below the healthy range for your height, so the lowest healthy weight is used.')}}
 if(aim&&(rate<0&&w<=aim||rate>0&&w>=aim)){rate=0;notes.push('You’ve reached your goal weight, so the target now keeps it steady.')}
 let kcal=use+rate*1100;
 if(rate<0){const low=Math.min(use,Math.max(FLOOR[sex],use*.75));if(kcal<low){kcal=low;notes.push('The pace is slowed down so you don’t eat too little.')}}
 if(me.kcal){const low=careful?use:Math.min(use,FLOOR[sex]);kcal=Math.max(low,me.kcal);if(low>me.kcal)notes.push('Your own calorie target was too low to be safe without a doctor’s help, so '+Math.round(low/10)*10+' kcal is used.')}
 kcal=Math.round(kcal/10)*10;change=(kcal-use)/1100;
 // Protein follows body weight, but no higher than a BMI of 27 would give, as fat tissue needs little.
 const base=Math.min(w,27*(h/100)**2),want=base*(me.style=='protein'?2.2:rate||me.style=='low'?1.8:1.4);
 let p=me.p||Math.min(want,kcal*.35/4),f=me.f||(me.style=='low'?(kcal*.8-p*4)/9:kcal*.3/9),c=(kcal-p*4-f*9)/4;
 if(c<0){notes.push('Your own protein and fat targets add up to more than the calories, so they are scaled down.');const k=kcal/(p*4+f*9);p*=k;f*=k;c=0}
 return{kcal,m:[kcal,...[p,c,f].map(Math.round),Math.round(kcal*.014)],rest,use,bmi:B,change,rate,aim,weeks:aim&&rate&&Math.abs(change)>.03&&(aim-w)*change>0?(aim-w)/change:0,fat:fat(sex,h,body),notes}}

// ---- which recipes someone can eat
const LEVEL={all:'',fish:'M',veg:'MfcR',vegan:'MfcRmeh'};
const words=s=>String(s||'').toLowerCase().split(/[,;\n]/).map(x=>x.trim()).filter(x=>x.length>1);
function allowed(me){const bad=LEVEL[me.diet]+me.avoid,w=words(me.not);
 return f=>f.every(([k])=>{const x=has(FOODS,k)&&FOODS[k],n=(x?x.n:String(k)).toLowerCase();return!(x&&[...x.flags].some(c=>bad.includes(c)))&&!w.some(q=>n.includes(q)||q.endsWith('s')&&n.includes(q.slice(0,-1)))})}
const suits=(when,s)=>when==s||when=='m'&&(s=='l'||s=='d');
// Everything that can fill one slot: built-in recipes and the person's own meals, as {when,name,f,m?,r?,h?}
function choices(me,own){const ok=allowed(me),r=Object.entries(RECIPES).filter(([,x])=>ok(x.f)).map(([r,x])=>({...x,r}));
 return[...r,...own.filter(x=>x.m[0]>=30&&ok(x.f)).map(x=>({when:x.s=='l'||x.s=='d'?'m':x.s,name:x.t,f:x.f,m:x.m,h:x.h,own:true}))]}

// ---- making a plan
const SHARE={b:.25,l:.3,d:.35,s:.1};
const wanted=n=>n<=3?['b','l','d']:n==4?['b','l','d','s']:['b','l','d','s','s'];
// The parts of a meal that can be made bigger or smaller, each with its nutrition per unit and its limits
function parts(x,kcal){const base=x.m||sum(x.f),k=Math.max(.5,Math.min(2.5,kcal/base[0]));
 if(x.own){const q=Math.max(.5,Math.min(2,Math.round(k*4)/4));return[{v:x.m,q,step:.25,lo:.5,hi:2}]}
 return x.f.map(([f,g])=>{const F=FOODS[f],u=F.unit,step=u?u[0]*u[2]:F.role=='x'?1:5,snap=q=>Math.max(step,Math.round(q/step)*step),q=snap(g*k),[lo,hi]={p:[.5,1.9],c:[.4,2],f:[.3,2],v:[.6,1.5],x:[1,1]}[F.role];
  return{f,v:F.per.map(n=>n/100),q,step,lo:Math.min(q,snap(g*k*lo)),hi:Math.max(q,snap(g*k*hi)),fixed:F.role=='x'}})}
// How far a day is from the target. Calories and protein matter most.
function miss(m,T){const d=i=>T[i]?(m[i]-T[i])/T[i]:0,under=(x,a,b)=>x*x*(x<0?a:b);return 8*d(0)**2+under(d(1),5,1.5)+.8*d(2)**2+d(3)**2+(d(4)<0?.25*d(4)**2:0)}
// Adjusts amounts one small step at a time for as long as it brings the day closer to the target
function fit(list,T,sofar){const P=list.flat().filter(p=>!p.fixed);let m=list.flat().reduce((a,p)=>add(a,p.v,p.q),sofar),e=miss(m,T);
 for(let n=0;n<150;n++){let best=null,b=e-1e-7;for(const p of P)for(const s of[-p.step,p.step]){const q=p.q+s;if(q<p.lo-1e-6||q>p.hi+1e-6)continue;const t=miss(add(m,p.v,s),T);if(t<b){b=t;best=[p,s]}}
  if(!best)break;best[0].q+=best[1];m=add(m,best[0].v,best[1]);e=b}
 return e}
function build(x,ps,s){const own=x.own,q=ps[0].q,f=own?x.f.map(([k,g])=>[k,Math.round(g*q*10)/10]):ps.map(p=>[p.f,Math.round(p.q*10)/10]);
 return{i:id(),s,t:x.name+(own&&q!=1?` (${q} portions)`:''),f,m:tidy(own?x.m.map(n=>n*q):sum(f)),...(x.r?{r:x.r}:{h:x.h||''}),auto:1}}
// One meal at about the size a slot should have
const portion=(x,s,T,n)=>build(x,parts(x,T?T[0]*SHARE[s]/wanted(n).reduce((a,s)=>a+SHARE[s],0):(x.m||sum(x.f))[0]),s);
// Fills the empty slots of one day. kept: meals that stay. recent: names used on the days before, latest first.
function day(T,me,pool,kept,recent,before,rnd=Math.random){const used=total(kept),room=T[0]-used[0],open=wanted(me.meals);
 for(const x of kept){const i=open.indexOf(x.s);if(i>=0)open.splice(i,1)}
 if(!open.length||room<100*open.length)return[];
 const sets=open.map(s=>{let o=pool.filter(x=>suits(x.when,s));
  // Cook once, eat twice: lunch is yesterday's dinner, and breakfast changes every other day.
  if(me.twice&&s!='d'&&s!='s'&&before){const y=o.filter(x=>before[s]==x.name);if(y.length)o=y}return o});
 const share=open.reduce((a,s)=>a+SHARE[s],0);let best=null,low=1/0;
 for(let n=0;n<30;n++){const pick=sets.map(o=>o[Math.floor(rnd()*o.length)]),got=pick.map((x,i)=>x&&{x,s:open[i]}).filter(Boolean);if(!got.length)return[];
  const ps=got.map(({x,s})=>parts(x,room*SHARE[s]/share));let e=fit(ps,T,used);
  const names=got.map(o=>o.x.name).concat(kept.map(o=>o.t));
  names.forEach((t,i)=>{if(names.indexOf(t)!=i)e+=1});
  got.forEach(({x,s})=>{if(me.twice&&before&&before[s]==x.name)return;const i=recent.findIndex(d=>d.includes(x.name));if(i>=0)e+=i==0?.4:i<3?.12:.04/i});
  if(e<low){low=e;best=got.map(({x,s},i)=>build(x,ps[i],s))}}
 return best}
// days: a list of the meals already there for each day, and the days before them. Returns the new list for each day.
function plan(T,me,own,days,earlier=[],rnd){const pool=choices(me,own),names=d=>d.map(x=>x.t.replace(/ \([\d.]+ portions\)$/,'')),recent=earlier.map(names).reverse();
 const by=(d,s)=>{const x=d?.find(x=>x.s==s);return x&&names([x])[0]};let prev=earlier.at(-1),run=0;
 return days.map(kept=>{const before=prev&&prev.length?{l:by(prev,'d'),b:run%2?by(prev,'b'):undefined}:null;run++;
  const d=order([...kept,...day(T,me,pool,kept,recent,before,rnd)]);recent.unshift(names(d));recent.length=Math.min(recent.length,8);prev=d;return d})}
const order=d=>d.map((x,i)=>[x,i]).sort((a,b)=>'blds'.indexOf(a[0].s)-'blds'.indexOf(b[0].s)||a[1]-b[1]).map(x=>x[0]);

// ---- checking meals that come from a file or an older version, so that nothing odd reaches the page
function meal(x){if(!x||typeof x!='object')return null;const t=text(x.t,120);if(!t)return null;
 const f=(Array.isArray(x.f)?x.f:[]).slice(0,40).map(a=>Array.isArray(a)?[text(a[0],80),num(a[1],5000)]:['']).filter(a=>a[0]);
 const m=(Array.isArray(x.m)?x.m:[]).slice(0,5).map(n=>num(n,20000));while(m.length<5)m.push(0);
 return{i:/^[\w-]{1,40}$/.test(x.i)?x.i:id(),s:has(SLOTS,x.s)?x.s:'s',t,f,m,...(typeof x.r=='string'&&has(RECIPES,x.r)?{r:x.r}:{h:text(x.h,2000)}),...(x.e?{e:1}:{}),...(x.auto?{auto:1}:{})}}
const meals=a=>{const seen=new Set();return(Array.isArray(a)?a:[]).slice(0,20).map(meal).filter(Boolean).map(x=>{if(seen.has(x.i))x.i=id();seen.add(x.i);return x})};

// ---- plans as files
const KEYS={kcal:['kcal','calories','calorie','cal','energy (kcal)','energy kcal','energy'],protein:['protein','proteins'],carbs:['carbs','carb','carbohydrate','carbohydrates','net carbs'],fat:['fat','fats','total fat'],fibre:['fibre','fiber','dietary fiber','dietary fibre'],
 name:['name','food','item','dish','recipe','description','title','what'],meal:['meal','slot','when','meal type','type','time'],day:['day','date','weekday'],ingredients:['ingredients','ingredient'],how:['how','method','instructions','directions','notes','recipe text']};
const clean=k=>String(k).toLowerCase().replace(/^\uFEFF/,'').replace(/\((g|grams?)\)|\bgrams?\b|_/g,' ').replace(/\s+g$/,'').replace(/\s+/g,' ').trim();
const column=k=>Object.keys(KEYS).find(n=>KEYS[n].includes(clean(k)));
const slot=s=>{s=String(s||'').toLowerCase();return/break|^b$|morning meal/.test(s)?'b':/lunch|^l$|midday/.test(s)?'l':/dinner|supper|^d$|evening|^tea$/.test(s)?'d':'s'};
const byName=()=>{const m=new Map();for(const[k,x]of Object.entries(FOODS))m.set(x.n.toLowerCase(),k);return m};
function ingredients(x,names){const one=(n,g)=>{n=text(n,80);return n&&[names.get(n.toLowerCase())||n,num(g,5000)]};
 if(typeof x=='string')return x.split(/[;|\n]/).map(s=>{const m=/^(.*?)[\s,:]*(\d+(?:[.,]\d+)?)\s*(?:g|grams?)\s*$/i.exec(s.trim());return m?one(m[1],m[2]):one(s,0)}).filter(Boolean);
 return(Array.isArray(x)?x:[]).map(i=>i&&typeof i=='object'?one(i.name??i.food,i.grams??i.g??i.amount):one(i,0)).filter(Boolean)}
function entry(row,names){const o={};for(const[k,v]of Object.entries(row)){const c=column(k);if(c&&o[c]===undefined&&v!=='')o[c]=v}
 const f=ingredients(o.ingredients,names),known=f.length&&f.every(([k,g])=>has(FOODS,k)&&g);let m=['kcal','protein','carbs','fat','fibre'].map(k=>num(o[k],20000));
 if(!m.some(Boolean)&&known)m=tidy(sum(f));else if(!m[0])m[0]=Math.round(m[1]*4+m[2]*4+m[3]*9);
 const t=text(o.name,120)||(o.meal&&m.some(Boolean)?text(o.meal,120):'');
 return meal({s:slot(o.meal),t,f,m,h:o.how})}
function cells(s){const first=s.slice(0,(s+'\n').search(/\r?\n/)),sep=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0],rows=[[]];let c='',q=false;
 for(let i=0;i<s.length;i++){const x=s[i];if(q){if(x=='"'){if(s[i+1]=='"'){c+='"';i++}else q=false}else c+=x}else if(x=='"'&&!c.trim()){q=true;c=''}else if(x==sep){rows.at(-1).push(c.trim());c=''}else if(x=='\n'){rows.at(-1).push(c.trim());c='';rows.push([])}else if(x!='\r')c+=x}
 rows.at(-1).push(c.trim());return rows.filter(r=>r.some(Boolean))}
const WEEK=['mon','tue','wed','thu','fri','sat','sun'];
// Puts rows into days. A day can be a number, a weekday or a date. Gaps between numbers or dates stay as empty days.
function group(rows){const D=[...new Set(rows.map(r=>r.day))],date=s=>/^\d{4}-\d\d-\d\d$/.test(s)?Date.parse(s)/864e5:NaN,number=s=>/^(day\s*)?\d+$/i.test(s)?+/\d+/.exec(s)[0]:NaN;
 for(const as of[number,date,s=>{const i=WEEK.indexOf(s.slice(0,3).toLowerCase());return i<0?NaN:i}]){const v=D.map(as);if(v.some(isNaN))continue;const lo=as==number?1:Math.min(...v);if(Math.max(...v)-Math.min(lo,...v)>30)continue;
  const out=Array.from({length:Math.max(...v)-Math.min(lo,...v)+1},()=>[]);for(const r of rows)out[as(r.day)-Math.min(lo,...v)].push(r.meal);return out}
 return D.slice(0,31).map(d=>rows.filter(r=>r.day==d).map(r=>r.meal))}
// Reads a plan from JSON or a table. Returns {name,days} or throws a sentence that can be shown.
function read(s,name){const names=byName();s=s.replace(/^\uFEFF/,'').trim();let days,t=text(name,80);
 if(/^[[{]/.test(s)){let o;try{o=JSON.parse(s)}catch{throw Error('That file is damaged and can’t be read.')}
  if(Array.isArray(o)&&Array.isArray(o[0])&&o[0].length==2&&typeof o[0][0]=='string')throw Error('That is a planner backup. Restore it in Settings instead.');
  t=text(o.name,80)||t;let list=Array.isArray(o)?o:o.days;if(!Array.isArray(list))throw Error('No days were found in that file.');
  if(list.length&&list.every(x=>x&&!Array.isArray(x)&&!Array.isArray(x.meals))){const r=list.filter(x=>typeof x=='object').map(x=>({day:String(Object.entries(x).find(([k])=>column(k)=='day')?.[1]??'1'),meal:entry(x,names)})).filter(r=>r.meal);days=r.length?group(r):[]}
  else days=list.map(d=>(Array.isArray(d)?d:Array.isArray(d?.meals)?d.meals:[]).map(x=>x&&typeof x=='object'?entry(x,names):null).filter(Boolean))}
 else{const[head,...rest]=cells(s),cols=(head||[]).map(column);if(!cols.includes('name')&&!cols.includes('meal'))throw Error('The first line needs column names, such as: day, meal, name, kcal, protein, carbs, fat.');
  let d='1';const r=rest.map(c=>{const o={};head.forEach((h,i)=>o[h]=(c[i]??'').replace(/^'(?=[=+\-@])/,''));const x=cols.indexOf('day');if(x>=0&&c[x])d=c[x];return{day:d,meal:entry(o,names)}}).filter(r=>r.meal);days=r.length?group(r):[]}
 days=days.map(meals);if(!days.some(d=>d.length))throw Error('No meals were found in that file.');if(days.length>31)throw Error('A plan can have up to 31 days. That one has '+days.length+'.');
 return{name:t||'Imported plan',days}}
const label=k=>has(FOODS,k)?FOODS[k].n:k,method=x=>x.r?RECIPES[x.r].how:x.h||'';
const flat=x=>({meal:SLOTS[x.s],name:x.t,kcal:x.m[0],protein:x.m[1],carbs:x.m[2],fat:x.m[3],fibre:x.m[4]});
const toJSON=(name,days)=>JSON.stringify({format:'planner-meals',version:1,name,days:days.map((d,i)=>({day:i+1,meals:d.map(x=>({...flat(x),ingredients:x.f.map(([k,g])=>({name:label(k),grams:g})),how:method(x)}))}))},null,1);
// A quote mark in front keeps spreadsheets from running text that looks like a formula
const cell=v=>{v=String(v);if(/^[=+\-@]/.test(v))v="'"+v;return/[",;\n\r\t]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const toCSV=days=>'\uFEFF'+[['day','meal','name','kcal','protein','carbs','fat','fibre','ingredients','how'],...days.flatMap((d,i)=>d.map(x=>[i+1,...Object.values(flat(x)),x.f.map(([k,g])=>label(k)+(g?` ${g} g`:'')).join('; '),method(x)]))].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';

return{SLOTS,wanted,cells,cell,num,text,sum,total,tidy,targets,bmi,fat,choices,suits,portion,plan,order,meal,meals,read,toJSON,toCSV,label,method,id,has}})();
