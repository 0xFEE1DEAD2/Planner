{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const MN='January February March April May June July August September October November December'.split(' ');
const DN='Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
const DAY=864e5,P=s=>{const[a,b,c]=s.split('-');return Date.UTC(a,b-1,c)},F=t=>new Date(t).toISOString().slice(0,10),plus=(s,n)=>F(P(s)+n*DAY);
const H=s=>s<LOW||s>HIGH?undefined:holidays(CODE,+s.slice(0,4)).find(h=>h[0]==s);
// Months, quarters and the like of 2027 keep the short names they had before other years were added ('m-03', 'q1'), so older entries stay valid.
const ym=s=>s.slice(0,4)=='2027'?s.slice(5,7):s.slice(0,7),yk=k=>Y==2027?k:k+'-'+Y;
const start=p=>(p.length==2?'2027-'+p:p)+'-01',days=s=>new Date(Date.UTC(+s.slice(0,4),+s.slice(5,7),0)).getUTCDate();
const step=(s,n)=>{const t=+s.slice(0,4)*12+mi(s)+n;return Math.floor(t/12)+'-'+pad(t%12+1)+'-01'},LOW=FIRST+'-01-01',HIGH=LAST+'-12-31';
const wd=s=>(new Date(P(s)).getUTCDay()+6)%7,mi=s=>+s.slice(5,7)-1,dd=s=>+s.slice(8);
// ---- the chosen location: country for holidays and first weekday, city for daylight. Synced as the entry 'location'.
let CODE,PL,CT,WD,Y;
function locate(){const d=docs.get('location');CODE=Object.hasOwn(PLACES,d?.t)?d.t:'IS';PL=PLACES[CODE];CT=PL.c.find(c=>c[0]==d?.city)||PL.c[0];Y=+date.slice(0,4);WD=PL.sun?[DN[6],...DN.slice(0,6)]:DN}
// col: column in the calendar. mon: first day of the week, a Sunday in some countries. wkey: the week's Monday, so notes stay with their week.
const col=s=>(wd(s)+(PL.sun?1:0))%7,mon=s=>plus(s,-col(s)),wkey=s=>plus(mon(s),PL.sun?1:0);
const wn=s=>{const th=P(wkey(s))+3*DAY,y=new Date(th).getUTCFullYear();return 1+Math.floor((th-Date.UTC(y,0,1))/DAY/7)};
const pad=n=>String(n).padStart(2,'0'),nice=s=>dd(s)+' '+MN[mi(s)],full=s=>nice(s)+' '+s.slice(0,4);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const clamp=s=>s<LOW?LOW:s>HIGH?HIGH:s;
// Hours the city's clock is ahead of UTC on that day, summer time included
const offs=new Map();
function ahead(s){const k=CT[3]+s;if(!offs.has(k)){let f=offs.get(CT[3]);if(!f)offs.set(CT[3],f=new Intl.DateTimeFormat('en-US',{timeZone:CT[3],timeZoneName:'longOffset'}));
 const m=/GMT([+-])(\d+):(\d+)/.exec(f.formatToParts(P(s)+(12-CT[2]/15)*36e5).find(x=>x.type=='timeZoneName').value);offs.set(k,m?(m[1]=='-'?-1:1)*(+m[2]+m[3]/60):0)}return offs.get(k)}
// Sunrise and sunset in the chosen city, in hours on its own clock
const light=s=>{const n=(P(s)-Date.UTC(+s.slice(0,4),0,1))/DAY,r=Math.PI/180,g=2*Math.PI*(n+.5)/365,
 dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g),
 eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),
 c=(Math.cos(90.833*r)-Math.sin(CT[1]*r)*Math.sin(dec))/(Math.cos(CT[1]*r)*Math.cos(dec)),h=Math.acos(Math.max(-1,Math.min(1,c)))/r,noon=12-CT[2]/15-eq/60+ahead(s);return[noon-h/15,noon+h/15]};
const hm=x=>{const m=Math.round(((x+24)%24)*60)%1440;return pad(Math.floor(m/60))+':'+pad(m%60)};
const ar=d=>`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d<0?'M12.5 4 6.5 10l6 6':'M7.5 4l6 6-6 6'}"/></svg>`;

// ---- state and saving
let view='month',date=clamp(today()),drafts={},docs=new Map(),ready=false,dirty=false,undo=null,tt=0,edit=null,user='',admin=false,registration=false;
const say=t=>$('say').textContent=t;
const put=(id,d)=>{docs.set(id,d);queue(id,d)},del=id=>{docs.delete(id);queue(id,null)};
const nid=()=>'i'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function toast(t,u){undo=u||null;const e=$('toast');e.hidden=false;e.firstChild.textContent=t;e.lastChild.hidden=!u;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,7000)}
const items=()=>[...docs].filter(([,d])=>d.k=='item');
const hits=(d,s)=>{if((d.skip||[]).includes(s))return false;if(d.d==s)return true;if(!d.rep||s<d.d||s.length!=10)return false;const n=(P(s)-P(d.d))/DAY;return d.rep=='day'||d.rep=='w'&&n%7==0||d.rep=='w2'&&n%14==0||d.rep=='m'&&dd(s)==Math.min(dd(d.d),days(s))};
const on=s=>items().filter(([,d])=>hits(d,s)).sort((a,b)=>(a[1].time||'99').localeCompare(b[1].time||'99')||(a[1].at||0)-(b[1].at||0));
const isDone=(d,s)=>(d.done||[]).includes(s);

// ---- pieces
const off=()=>ready?'':' disabled';
function list(key,ph,time){const REP={day:'Every day',w:'Every week',w2:'Every two weeks',m:'Every month'};
 return `<ul class="list">${on(key).map(([id,d])=>`<li class="${isDone(d,key)?'dn':''}"><button class="tick" role="checkbox" aria-checked="${isDone(d,key)}" aria-label="Done: ${esc(d.t)}" data-a="tick" data-i="${esc(id)}" data-d="${key}"${off()}></button><button class="it" data-a="edit" data-i="${esc(id)}" data-d="${key}"${off()}>${esc(d.t)}${d.time||d.rep?`<small>${esc([d.time,REP[d.rep]].filter(Boolean).join(', '))}</small>`:''}</button></li>`).join('')}</ul>
<form class="add" data-k="${key}"><input id="add-${key}" placeholder="${ph}" aria-label="${ph}" maxlength="300" autocomplete="off" value="${esc(drafts['add-'+key])}"${off()}>${time?`<input type="time" id="tm-${key}" aria-label="Time, optional" value="${esc(drafts['tm-'+key])}"${off()}>`:''}<button class="btn" aria-label="Add"${off()}>+</button></form>`}
const note=(key,ph,rows=5)=>`<textarea id="n-${key}" data-n="n-${key}" rows="${rows}" maxlength="20000" placeholder="${ph}" aria-label="${ph}"${off()}>${esc(drafts['n-'+key]??docs.get('n-'+key)?.t)}</textarea>`;
const hol=s=>{const h=H(s);return h?`<p${h[3]?' class="hol"':''}><strong>${h[1]}</strong>${h[2]?', '+h[2]:''}</p>`:''};
const nav=(p,n,w='')=>`<button class="nav" data-a="go" data-n="-1" aria-label="Previous${w}"${p?'':' disabled'}>${ar(-1)}</button><button class="nav" data-a="go" data-n="1" aria-label="Next${w}"${n?'':' disabled'}>${ar(1)}</button>`;
const hero=(m,t,sub,n='')=>`<div class="hero" style="--ht:${PAL[m][5]}">${scene(m)}<div class="wrap"><div class="t"><h1>${t}</h1><p>${sub}</p></div>${n}</div></div>`;

// The moment in the chosen city, and the light there today
function cityNow(){const now=Date.now(),utc=F(now),t=now+ahead(utc)*36e5,d=F(t),[rise,set]=light(d),h=(t-P(d))/36e5;return{now,d,rise,set,hour:h+24<set?h+24:h}}
const long=h=>{const m=Math.round(h*60);return Math.floor(m/60)+' h '+pad(m%60)+' min'};
function yearHero(){const c=cityNow(),f=Y+'-01-01',n=(P(Y+'-12-31')-P(f))/DAY+1,hours=Array.from({length:n},(_,i)=>{const l=light(plus(f,i));return l[1]-l[0]}),y=light(plus(c.d,-1)),len=c.set-c.rise,more=Math.round((len-y[1]+y[0])*60);
 return `<div class="sun"><div class="skybox"><div class="live" id="sky">${skyNow()}</div><div class="wrap"><div class="t"><h1>${Y}</h1><p>${len<.02?'The sun doesn’t rise today':len>23.98?'The sun doesn’t set today':long(len)+' of daylight today'}${more?`,<br>${Math.abs(more)} ${Math.abs(more)==1?'minute':'minutes'} ${more>0?'more':'less'} than yesterday`:''}</p></div><div class="side"><div class="navs">${nav(Y>FIRST,Y<LAST,' year')}</div><div class="wx" id="wx" aria-live="polite">${weather()}</div></div></div></div>${daySky.hill(hours,c.d.slice(0,4)==Y?(P(c.d)-P(f))/DAY:-1,MN,f,long)}</div>`}
const skyNow=()=>{const c=cityNow();return daySky.sky({...c,m:mi(c.d),code:wx.key==CODE+CT[0]&&wx.d?wx.d.code:0})};
function paintSky(){if(view=='year'&&$('sky')&&!document.hidden)$('sky').innerHTML=skyNow()}

// ---- weather now in the chosen city, fetched through the planner's server while the year is open
let wx={};
const SKY={sun:'<circle cx="24" cy="24" r="9" fill="#ffd166"/><path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.6 10.6l3.5 3.5M33.9 33.9l3.5 3.5M10.6 37.4l3.5-3.5M33.9 14.1l3.5-3.5" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/>',
 moon:'<path d="M30 8a17 17 0 1 0 10 26A15 15 0 0 1 30 8Z" fill="#fdf6df"/>',cloud:'<path d="M14 34a8 8 0 0 1 0-16 11 11 0 0 1 21-1 8.5 8.5 0 0 1 0 17Z" fill="#d6daf0"/>'};
const drops=(c,n)=>[16,24,32].slice(0,n).map(x=>`<path d="M${x} 38l-2 6" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`).join(''),flakes='<g fill="#fff"><circle cx="15" cy="40" r="2.2"/><circle cx="24" cy="43" r="2.2"/><circle cx="33" cy="40" r="2.2"/></g>';
// World Meteorological Organization weather codes
function sky(c,day){const o=day?SKY.sun:SKY.moon,C=SKY.cloud;
 return c==0?['Clear sky',o]:c==1?['Mostly clear',o]:c==2?['Partly cloudy',`<g transform="translate(14 -4) scale(.7)">${o}</g>`+C]:c==3?['Cloudy',C]:c==45||c==48?['Fog',C+'<path d="M12 39h24M16 44h16" stroke="#d6daf0" stroke-width="3" stroke-linecap="round"/>']
 :c==56||c==57||c==66||c==67?['Freezing rain',C+drops('#9fe0ff',3)]:c>=51&&c<=55?['Drizzle',C+drops('#8ec5ff',2)]:c==61||c==80?['Light rain',C+drops('#8ec5ff',2)]:c==63||c==81?['Rain',C+drops('#8ec5ff',3)]:c==65||c==82?['Heavy rain',C+drops('#8ec5ff',3)]
 :c==71||c==85?['Light snow',C+flakes]:c==73||c==77?['Snow',C+flakes]:c==75||c==86?['Heavy snow',C+flakes]:c>=95?['Thunderstorm',C+'<path d="M26 32l-7 8h5l-3 7 9-10h-5l4-5Z" fill="#ffd166"/>']:['Weather',C]}
const deg=c=>String(Math.round(PL.u=='us'?c*1.8+32:c)||0).replace('-','−')+'°'+(PL.u=='us'?'F':'C');
const wind=v=>PL.u=='ms'?Math.round(v)+'\u00a0m/s':PL.u?Math.round(v*2.23694)+'\u00a0mph':Math.round(v*3.6)+'\u00a0km/h';
function weather(){const d=wx.key==CODE+CT[0]&&wx.d,[t,i]=d?sky(d.code,d.day):[];
 const c=cityNow(),polar=c.set-c.rise;
 return `<h2>${CT[0]} <span>${hm(c.hour)}</span></h2>${d?`<div class="tmp"><b>${deg(d.t)}</b><svg viewBox="0 0 48 48" aria-hidden="true">${i}</svg></div><p><strong>${t}</strong></p><p>Feels like ${deg(d.feels)}, wind ${wind(d.wind)}</p>`:`<p>${wx.key==CODE+CT[0]&&wx.bad?'The weather isn’t available right now.':'Getting the weather…'}</p>`}${polar>.02&&polar<23.98?`<dl><div><dt>Sunrise</dt><dd>${hm(c.rise)}</dd></div><div><dt>Sunset</dt><dd>${hm(c.set)}</dd></div></dl>`:''}${d?'<small>Weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></small>':''}`}
async function loadWeather(){if(view!='year'||!ready||document.hidden)return;const key=CODE+CT[0];if(wx.key==key&&Date.now()<wx.next)return;
 const me=wx={key,d:wx.key==key?wx.d:null,next:Date.now()+6e4};
 try{me.d=await api('/api/weather?place='+CODE+'&city='+encodeURIComponent(CT[0]));me.next=Date.now()+15*6e4}catch{me.d=null;me.bad=true}
 if(wx==me&&$('wx')){$('wx').innerHTML=weather();paintSky()}}

const V={
year(){$('hero').innerHTML=yearHero();return `<label for="q"><h2 style="margin-bottom:10px">Find an entry</h2></label><input id="q" type="search" placeholder="Search tasks and notes" value="${esc(drafts.q)}"><div id="res">${find()}</div>
<section><h2>Twelve months</h2><div class="year">${MN.map((n,m)=>{const f=Y+'-'+pad(m+1)+'-01',N=days(f);return `<button class="mini" data-a="m" data-m="${m}" aria-label="Open ${n}">${scene(m,1)}<h3>${n}</h3><span class="mg" style="--c:${PAL[m][4]}">${'<span></span>'.repeat(col(f))}${Array.from({length:N},(_,i)=>{const s=plus(f,i);return `<span class="${on(s).length?'n':H(s)?.[3]?'h':''}">${i+1}</span>`}).join('')}</span></button>`}).join('')}</div></section>
<section><h2>Holidays and special days</h2><p class="dim">Public holidays are in red.</p><div class="hols">${holidays(CODE,Y).map(h=>{const s=h[0];return `<button data-a="day" data-d="${s}"><span class="dim">${DN[wd(s)].slice(0,3)} ${dd(s)} ${MN[mi(s)].slice(0,3)}</span><span><strong class="${h[3]?'hol':''}">${h[1]}</strong><small>${h[2]}</small></span></button>`}).join('')}</div></section>`},
month(){const m=mi(date),f=date.slice(0,7)+'-01',N=days(f),k='m-'+ym(date),T=today(),l=light(f),l2=light(plus(f,N-1)),len=x=>Math.round((x[1]-x[0])*10)/10,sol=light(Y+(m==5?'-06-21':'-12-21')),most=(m==5)==(CT[1]>0);
 $('hero').innerHTML=hero(m,MN[m]+' '+Y,m==5||m==11?`${most?'Up to':'As little as'} ${Math.round(sol[1]-sol[0])} hours of daylight`:`${len(l)} to ${len(l2)} hours of daylight`,nav(f>LOW,step(f,1)<HIGH));
 let g='<span></span>'+WD.map(d=>`<span>${d.slice(0,innerWidth<680?1:3)}</span>`).join('');
 for(let s=mon(f);s<=plus(f,N-1);s=plus(s,7)){g+=`<button class="wk" data-a="wk" data-d="${s}" aria-label="Open week ${wn(s)}">${wn(s)}</button>`;
  for(let i=0;i<7;i++){const d=plus(s,i),o=mi(d)!=m,h=H(d),x=o?[]:on(d);g+=o?`<span class="day out"><b>${dd(d)}</b></span>`:`<button id="c-${d}" class="day${h?.[3]?' hol':''}${d==date?' sel':''}${d==T?' now':''}" data-a="pick" data-d="${d}" aria-pressed="${d==date}" aria-label="${WD[i]} ${nice(d)}${h?', '+h[1]:''}${x.length?', '+x.length+' entries':''}"><b>${dd(d)}</b>${h?`<i class="${h[3]?'hol':''}">${h[1]}</i>`:''}${x.slice(0,h?2:3).map(([,e])=>`<i class="${isDone(e,d)?'x':''}">${esc((e.time?e.time+' ':'')+e.t)}</i>`).join('')}<s>${h?`<u class="${h[3]?'h':''}"></u>`:''}${'<u></u>'.repeat(Math.min(3,x.length))}</s></button>`}}
 const L=light(date);
 return `<div class="two"><div><div class="cal">${g}</div></div><div class="panel"><h2>${DN[wd(date)]} ${dd(date)}</h2>${hol(date)}<p class="dim">Sunrise about ${hm(L[0])}, sunset about ${hm(L[1])}</p>${list(date,'Add a task or event',1)}</div></div>
<div class="two"><section><h2>Habits</h2><div class="hab">${[...docs].filter(([,d])=>d.k=='habit').sort((a,b)=>a[1].at-b[1].at).map(([id,h])=>{const c=(h.on||[]).filter(s=>s.slice(0,7)==date.slice(0,7)).length;return `<div><header><h3>${esc(h.t)}</h3><button data-a="hdel" data-i="${esc(id)}"${off()}>${c} of ${N} days. Remove</button></header><div class="dots">${Array.from({length:N},(_,i)=>{const s=plus(f,i);return `<button data-a="hab" data-i="${esc(id)}" data-d="${s}" aria-pressed="${(h.on||[]).includes(s)}" aria-label="${esc(h.t)}, ${nice(s)}"${off()}>${i+1}</button>`}).join('')}</div></div>`}).join('')}</div><form class="add" data-k="habit"><input id="add-habit" placeholder="Add a habit to track" aria-label="Add a habit to track" maxlength="80" autocomplete="off" value="${esc(drafts['add-habit'])}"${off()}><button class="btn" aria-label="Add"${off()}>+</button></form></section>
<div><section><h2>Focus for ${MN[m]}</h2>${list(k,'Add a priority')}</section><section><h2>Notes</h2>${note(k,'Notes for '+MN[m],7)}</section></div></div>`},
week(){const s=mon(date),e=plus(s,6),k='w-'+wkey(s);$('hero').innerHTML=hero(mi(clamp(date)),'Week '+wn(s),`${s.slice(0,4)==e.slice(0,4)?nice(s):full(s)} to ${full(e)}`,nav(s>LOW,e<HIGH));
 return `<div class="week">${WD.map((n,i)=>{const d=plus(s,i);return d!=clamp(d)?'':`<article><h2><button data-a="day" data-d="${d}">${n} ${dd(d)}</button></h2>${hol(d)}${list(d,'Add entry',1)}</article>`}).join('')}<article><h2 style="min-height:44px;line-height:44px">This week’s priorities</h2>${list(k,'Add a priority')}</article></div><section><h2>Notes</h2>${note(k,'Notes for this week')}</section>`},
goals(){$('hero').innerHTML=hero(mi(date),'Goals '+Y,'What you want from '+Y,nav(Y>FIRST,Y<LAST,' year'));const Q=[1,2,3,4].map(q=>yk('q'+q)),a=items().filter(([,d])=>Q.includes(d.d));
 return `<h2>${a.length?a.filter(([,d])=>isDone(d,d.d)).length+' of '+a.length+' goals reached':'Add your first goal to any quarter'}</h2><section><div class="quarters">${[1,2,3,4].map(q=>`<article><h2>${MN[q*3-3]} to ${MN[q*3-1]}</h2>${list(yk('q'+q),'Add a goal')}</article>`).join('')}</div></section><section><h2>The year in your words</h2>${note(yk('year'),'Intentions, places to go, books to read',9)}</section>`}};
// ---- detox: one doc per swap and month, {k:'swap',m,from,to,on:[dates]}
const IDEAS=[['doomscrolling','Read a book'],['another screen in the evening','Watch the sunset'],['processed food','Eat unprocessed food'],['my phone in bed','Leave it in another room'],['one more episode','Go for a walk'],['short videos','Make something by hand'],['messaging','Meet a friend in person'],['energy drinks and soda','Drink water or tea'],['takeaway','Cook from scratch'],['browsing online shops','Use or mend what I have'],['constant background noise','Have an hour of quiet'],['scrolling past midnight','Go to bed early']];
const swaps=m=>[...docs].filter(([,d])=>d.k=='swap'&&d.m==m).sort((a,b)=>a[1].at-b[1].at);
const addSwap=(m,from,to,i=0)=>put(nid(),{k:'swap',m,from,to,on:[],at:Date.now()+i});
V.detox=()=>{const m=mi(date),k=ym(date),f=date.slice(0,7)+'-01',N=days(f),S=swaps(k),prev=swaps(ym(step(f,-1))),cnt=s=>S.filter(([,d])=>d.on.includes(s)).length,all=Array.from({length:N},(_,i)=>plus(f,i)),every=all.filter(s=>S.length&&cnt(s)==S.length).length,some=all.filter(s=>cnt(s)).length;
 $('hero').innerHTML=hero(m,'Detox',MN[m]+' '+Y,nav(f>LOW,step(f,1)<HIGH));
 const left=IDEAS.filter(x=>!S.some(([,d])=>d.to==x[1]));
 return `${S.length?`<div class="two"><div class="panel"><h2>${DN[wd(date)]} ${dd(date)}</h2><p class="dim">${cnt(date)} of ${S.length} swaps done</p><ul class="list swap">${S.map(([id,d])=>{const y=d.on.includes(date);return `<li><button class="tick" role="checkbox" aria-checked="${y}" aria-label="Done: ${esc(d.to)}" data-a="hab" data-i="${esc(id)}" data-d="${date}"${off()}></button><button class="it" data-a="sedit" data-i="${esc(id)}"${off()}>${d.from?`<small>Instead of ${esc(d.from)}</small>`:''}${esc(d.to)}${/sunset/i.test(d.to)?`<small>Sunset in ${CT[0]} about ${hm(light(date)[1])}</small>`:''}</button><span class="n">${d.on.length} ${d.on.length==1?'day':'days'}</span></li>`}).join('')}</ul></div>
<div><h2 style="margin-bottom:6px">${some} of ${N} days</h2><p class="dim" style="margin-bottom:16px">with at least one swap, ${every} with all of them</p><div class="suns">${WD.map(d=>`<span>${d[0]}</span>`).join('')}${'<i></i>'.repeat(col(f))}${all.map(s=>{const c=cnt(s);return `<button id="s-${s}" data-a="pick" data-d="${s}" class="${c==S.length?'full':''}${s==date?' sel':''}" style="--p:${c/S.length*100}%" aria-pressed="${s==date}" aria-label="${nice(s)}, ${c} of ${S.length} done"><b>${dd(s)}</b></button>`}).join('')}</div></div></div>`
 :`<h2>Trade a modern habit for a better one</h2><p style="margin:10px 0 18px;max-width:36em">Pick a few swaps for ${MN[m]} and tick them off each day. Start with yours: read a book, watch the sunset and eat unprocessed food.</p><div class="row"><button class="btn" data-a="sbegin"${off()}>Start with these three</button>${prev.length?`<button class="btn q" data-a="scopy"${off()}>Use ${MN[(m+11)%12]}’s swaps</button>`:''}</div>`}
<section><h2>${S.length?'Add a swap':'Or choose your own'}</h2><div class="ideas">${left.map(x=>`<button data-a="sidea" data-n="${IDEAS.indexOf(x)}"${off()}><span><small>Instead of ${x[0]}</small>${x[1]}</span></button>`).join('')}</div>
<form class="own" data-k="swap"><label>Instead of<input id="sw-f" placeholder="Checking the news" maxlength="120" autocomplete="off" value="${esc(drafts['sw-f'])}"${off()}></label><label>I will<input id="sw-t" placeholder="Go to the swimming pool" maxlength="120" autocomplete="off" value="${esc(drafts['sw-t'])}"${off()}></label><button class="btn"${off()}>Add swap</button></form></section>
<div class="two"><section><h2>My goal for ${MN[m]}</h2>${note('d-'+k,'What do you want less of, and more of?',4)}</section><section><h2>How it felt</h2>${note('r-'+k,'What changed? What was hard?',4)}</section></div>`};
V.settings=()=>{$('hero').innerHTML=hero(mi(date),'Settings',user?'Signed in as '+esc(user):'Your planner, your way');const t=theme.get();
 return `<div class="prefs"><section><h2>Appearance</h2><p class="dim">Saved in this browser, so each device can have its own.</p><div class="seg" role="group" aria-label="Appearance">${[['auto','Match device'],['light','Light'],['dark','Dark']].map(([k,n])=>`<button id="t-${k}" data-a="theme" data-t="${k}" aria-pressed="${t==k}">${n}</button>`).join('')}</div></section>
<section><h2>Location</h2><p class="dim">Sets the holidays, the first day of the week, the weather and the sunrise and sunset times. It follows your account to all your devices.</p><div class="own loc"><label>Country<select id="loc"${off()}>${Object.entries(PLACES).sort((a,b)=>a[1].n.localeCompare(b[1].n)).map(([k,p])=>`<option value="${k}"${k==CODE?' selected':''}>${p.n}</option>`).join('')}</select></label><label>Nearest city<select id="city"${off()}>${PL.c.map(c=>`<option${c==CT?' selected':''}>${c[0]}</option>`).join('')}</select></label></div></section>
<section><h2>Account</h2><p class="dim">Changing your password signs out your other devices.</p><div class="row"><button class="btn q" data-a="pw"${off()}>Change password</button><button class="btn q" data-a="out">Sign out</button><button class="btn q" data-a="outall">Sign out on all devices</button></div></section>
${admin?`<section><h2>New accounts</h2><p class="dim">When this is on, anyone who can open the sign-in page can create an account. Everyone sees only their own entries.</p><ul class="list"><li><button class="tick" id="reg" role="checkbox" aria-checked="${registration}" aria-label="Let people create an account" data-a="reg"${off()}></button><button class="it" data-a="reg" tabindex="-1" aria-hidden="true"${off()}>Let people create an account</button></li></ul></section>
<section><h2>Accounts</h2><p class="dim">You are the admin. You can see who has an account, but not what they write.</p><div id="users" aria-live="polite">${people()}</div></section>`:''}
<section><h2>Your entries</h2><p class="dim">Save a copy of everything you have written, or bring one back.</p><div class="row"><button class="btn q" data-a="save"${off()}>Save backup</button><button class="btn q" data-a="open"${off()}>Restore backup</button></div></section></div>`};
// ---- meals and exercise: the pages are in meals.js and workouts.js. They get what they need from here.
const real=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(P(d))&&F(P(d))==d; // a date that exists
const meals=mealsPage({$,esc,docs,put,del,nid,toast,drafts,off,plus,days,wd,dd,mi,nice,full,pad,MN,DN,DAY,LOW,HIGH,hero,nav,mon,wkey,wn,col,clamp,today,real,draw:()=>draw(),WD:()=>WD,place:()=>PL,date:()=>date,go:d=>{date=clamp(d)},ready:()=>ready});
const gymPage=workoutsPage({$,esc,docs,put,del,nid,toast,drafts,off,plus,days,wd,dd,mi,nice,full,MN,DN,DAY,LOW,HIGH,hero,nav,mon,wn,col,clamp,today,real,draw:()=>draw(),WD:()=>WD,place:()=>PL,date:()=>date,go:d=>{date=clamp(d)},ready:()=>ready});
V.meals=meals.view;V.exercise=gymPage.view;
const pages={meals,exercise:gymPage};
const my=s=>MN[mi(s)]+' '+s.slice(0,4),goalYear=k=>k.split('-')[1]||'2027';
function where(k){return /^[dr]-/.test(k)?'Detox, '+my(start(k.slice(2))):/^(q|year)/.test(k)?'Goals '+goalYear(k):/^w-/.test(k)?'Week '+wn(k.slice(2))+', '+plus(k.slice(2),3).slice(0,4):/^m-/.test(k)?my(start(k.slice(2))):full(k)}
function find(){const q=(drafts.q||'').trim().toLowerCase();if(!q)return'';const r=[...docs].filter(([,d])=>(d.k=='item'||d.k=='note')&&(d.t||'').toLowerCase().includes(q)).slice(0,40);
 return r.length?`<div class="hols">${r.map(([id,d])=>{const k=d.k=='note'?id.slice(2):d.d;return `<button data-a="jump" data-d="${esc(k)}"><span class="dim">${esc(where(k))}</span><span>${esc(d.t.length>120?d.t.slice(0,120)+'…':d.t)}</span></button>`}).join('')}</div>`:'<p class="dim" style="margin-top:10px">Nothing matches that yet.</p>'}
// A refresh stays on the same page and date. A new tab starts at this month. Today is not stored, so it moves on overnight.
function remember(){try{sessionStorage.setItem('planner-place',JSON.stringify([view,date==clamp(today())?'':date,meals.place(),gymPage.place()]))}catch{}}
function recall(){try{const[v,d,m,g]=JSON.parse(sessionStorage.getItem('planner-place'));meals.recall(m);gymPage.recall(g);if(Object.hasOwn(V,v))view=v;if(real(d))date=clamp(d)}catch{}}
function draw(){dirty=false;if(ready)for(const e of document.querySelectorAll('textarea[data-n]'))if(e.id in drafts)saveNote(e);locate();$('yr').textContent=Y;remember();const a=document.activeElement?.id,m=mi(date),r=document.documentElement.style;r.setProperty('--acl',PAL[m][4]);r.setProperty('--acd',ACD[m]);
 $('app').innerHTML=V[view]();for(const b of document.querySelectorAll('.top button'))b.setAttribute('aria-current',b.dataset.v==view);
 if(a&&document.activeElement?.id!=a)$(a)?.focus({preventScroll:true});loadWeather();if(view=='settings'&&ready&&admin&&!users)loadUsers()}
const show=(v,d)=>{view=v;if(v=='settings')users=null;if(real(d))date=clamp(d);draw();scrollTo(0,0)};
function saveNote(e){const id=e.dataset.n,t=e.value;delete drafts[id];if(!ready||(docs.get(id)?.t||'')==t)return;put(id,{k:'note',t})}
const typing=()=>/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)||!!document.querySelector('dialog[open]');
let nt=0;
const A={...meals.actions,...gymPage.actions,
 m:b=>show('month',Y+'-'+pad(+b.dataset.m+1)+'-01'),day:b=>show('month',b.dataset.d),wk:b=>show('week',clamp(b.dataset.d)),pick:b=>{date=b.dataset.d;draw()},
 sbegin:()=>{IDEAS.slice(0,3).forEach((x,i)=>addSwap(ym(date),...x,i));draw();scrollTo(0,0)},
 scopy:()=>{swaps(ym(step(date,-1))).forEach(([,d],i)=>addSwap(ym(date),d.from,d.to,i));draw();scrollTo(0,0)},
 sidea:b=>{addSwap(ym(date),...IDEAS[b.dataset.n]);draw();toast('Added to '+MN[mi(date)])},
 sedit:b=>{const d=docs.get(b.dataset.i);if(!d)return;edit={i:b.dataset.i};$('s-f').value=d.from||'';$('s-t').value=d.to;$('sdlg').showModal()},
 sclose:()=>$('sdlg').close(),sdel:()=>{$('sdlg').close();gone(edit.i)},
 jump:b=>{const k=b.dataset.d;if(/^[dr]-/.test(k))return show('detox',start(k.slice(2)));/^(q|year)/.test(k)?show('goals',goalYear(k)+'-01-01'):/^w-/.test(k)?show('week',clamp(k.slice(2))):show('month',/^m-/.test(k)?start(k.slice(2)):k)},
 go:b=>{const n=+b.dataset.n;date=view=='week'||pages[view]?.weekly()?clamp(plus(mon(date),n*7)):clamp(step(date,/^(year|goals)$/.test(view)?n*12:n));draw()},
 tick:b=>{const i=b.dataset.i,s=b.dataset.d,d=docs.get(i);if(!d)return;put(i,{...d,done:isDone(d,s)?d.done.filter(x=>x!=s):[...(d.done||[]),s]});draw()},
 hab:b=>{const i=b.dataset.i,s=b.dataset.d,d=docs.get(i);if(!d)return;const o=d.on||[];put(i,{...d,on:o.includes(s)?o.filter(x=>x!=s):[...o,s]});draw()},
 hdel:b=>gone(b.dataset.i),
 edit:b=>{const i=b.dataset.i,d=docs.get(i);if(!d)return;edit={i,s:b.dataset.d};const c=d.d.length==10&&/^2/.test(d.d);$('e-d').min=LOW;$('e-d').max=HIGH;$('e-t').value=d.t;$('e-when').hidden=!c;$('e-d').value=c?d.d:'';$('e-time').value=d.time||'';$('e-rep').value=d.rep||'';$('e-skip').hidden=!d.rep;$('e-del').textContent=d.rep?'Delete all repeats':'Delete';$('dlg').showModal()},
 close:()=>$('dlg').close(),del:()=>{$('dlg').close();gone(edit.i)},
 skip:()=>{const d=docs.get(edit.i),i=edit.i;$('dlg').close();if(d){put(i,{...d,skip:[...(d.skip||[]),edit.s]});draw();toast('Removed from this day',()=>put(i,d))}},
 undo:()=>{undo?.();undo=null;$('toast').hidden=true;draw()}};
function gone(i){const d=docs.get(i);if(!d)return;del(i);draw();toast('Deleted',()=>put(i,d))}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.v)return show(b.dataset.v);if(b.dataset.a)A[b.dataset.a](b)});
document.addEventListener('input',e=>{const t=e.target;if(!t.id||t.closest('dialog'))return;drafts[t.id]=t.type=='checkbox'?t.checked:t.value;if(t.id=='q')$('res').innerHTML=find();if(t.dataset.n){clearTimeout(nt);nt=setTimeout(()=>saveNote(t),800)}});
document.addEventListener('change',e=>{const t=e.target;if(!ready)return;if(pages[view])return pages[view].change(t);if(t.id!='loc'&&t.id!='city')return;put('location',{k:'pref',t:$('loc').value,...(t.id=='city'&&{city:t.value})});draw()});
document.addEventListener('focusout',e=>{if(e.target.dataset?.n&&e.target.id in drafts){clearTimeout(nt);saveNote(e.target)}setTimeout(()=>{if(dirty&&!typing())draw()},350)});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id=='pf')return savePassword();if(!ready)return;const own=meals.submit(e.target.dataset.k)||gymPage.submit(e.target.dataset.k);if(own)return own();
 if(e.target.id=='ef'){const d=docs.get(edit.i),t=$('e-t').value.trim();if(!d||!t)return;const n={...d,t};if(!$('e-when').hidden){const nd=$('e-d').value||d.d;if(nd!=d.d&&!d.rep&&isDone(d,d.d))n.done=[nd];n.d=nd;n.time=$('e-time').value;n.rep=$('e-rep').value;if(nd!=d.d||n.rep!=(d.rep||''))n.skip=[]}put(edit.i,n);$('dlg').close();return draw()}
 if(e.target.id=='sf'){const d=docs.get(edit.i),to=$('s-t').value.trim();if(d&&to)put(edit.i,{...d,from:$('s-f').value.trim(),to});$('sdlg').close();return draw()}
 if(e.target.dataset.k=='swap'){const to=$('sw-t').value.trim();if(!to)return $('sw-t').focus();addSwap(ym(date),$('sw-f').value.trim(),to);delete drafts['sw-f'];delete drafts['sw-t'];draw();return toast('Added to '+MN[mi(date)])}
 const k=e.target.dataset.k,f=$('add-'+k),t=f?.value.trim();if(!t)return;const time=$('tm-'+k)?.value||'';
 put(nid(),k=='habit'?{k:'habit',t,on:[],at:Date.now()}:{k:'item',d:k,t,time,at:Date.now()});delete drafts['add-'+k];delete drafts['tm-'+k];f.focus();draw()});
document.addEventListener('keydown',e=>{if(typing()||e.ctrlKey||e.metaKey||e.altKey||!/^(year|month|week|goals|detox|meals|exercise)$/.test(view))return;const n=e.key=='ArrowLeft'?-1:e.key=='ArrowRight'?1:0,b=n&&document.querySelector(`[data-a=go][data-n="${n}"]`);if(b&&!b.disabled)b.click()});
let ow=innerWidth;addEventListener('resize',()=>{if(innerWidth!=ow){ow=innerWidth;if(!typing())draw()}});

// ---- syncing: changes wait in a queue (kept in this browser until the server has them), then upload
let rev=0,pending=new Map(),working=false,again=false,gone401=false,st=0,retry=0;
const key=()=>'planner-queue:'+user;
const keep=()=>{try{pending.size?localStorage.setItem(key(),JSON.stringify([...pending])):localStorage.removeItem(key())}catch{}};
function queue(id,d){pending.set(id,d);keep();clearTimeout(st);st=setTimeout(sync,150)}
async function api(path,opt){const r=await fetch(path,{...opt,cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(r.status==401){gone401=true;ready=false;say('You’ve been signed out. Reload the page to sign in. Unsent changes are kept in this browser.');if(!typing())draw();throw Error('signed out')}
 if(!r.ok)throw Object.assign(Error('server'),{status:r.status});return r.json()}
async function sync(){if(gone401)return;if(working){again=true;return}working=true;clearTimeout(retry);
 try{
  if(user)while(pending.size){const batch=[...pending].slice(0,30);await api('/api/entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({changes:batch})});
   for(const[i,d]of batch)if(pending.get(i)===d)pending.delete(i);keep()}
  const a=await api('/api/entries?since='+rev);while(a.more){const b=await api('/api/entries?since='+a.rev);a.entries=a.entries.concat(b.entries);a.rev=b.rev;a.more=b.more}
  let changed=!ready;
  if(!user){user=a.user;$('who').textContent='Signed in as '+user+'. ';try{pending=new Map(JSON.parse(localStorage.getItem(key())||'[]'))}catch{}if(pending.size)again=true}
  if(admin!=!!a.admin||registration!=!!a.registration){admin=!!a.admin;registration=!!a.registration;changed=true}
  rev=a.rev;for(const[i,d]of a.entries)if(!pending.has(i)&&JSON.stringify(docs.get(i)??null)!=JSON.stringify(d)){d?docs.set(i,d):docs.delete(i);changed=true}
  if(!ready){for(const[i,d]of pending)d?docs.set(i,d):docs.delete(i);ready=true}
  say('');if(changed){if(typing())dirty=true;else draw()}
 }catch(e){if(!gone401){say(e.status==400||e.status==413?'The server refused a change. Save a backup, then reload the page.':ready?'Can’t reach your server. Changes are kept here and will sync when it’s back.':'Can’t reach your server. Trying again…');retry=setTimeout(sync,8000);again=false}}
 working=false;if(again){again=false;sync()}}
A.save=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify([...docs],null,1)],{type:'application/json'}));a.download='planner-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
A.open=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!ready)return;
 try{const a=JSON.parse(await f.text()).map(x=>/^(meal|gym)/.test(x[1]?.k)?[x[0],(x[1].k[0]=='m'?meals:gymPage).fix(...x)]:x),str=x=>typeof x=='string',ok=Array.isArray(a)&&a.every(x=>Array.isArray(x)&&/^[\w-]{1,64}$/.test(x[0])&&x[1]&&str(x[1].t??x[1].to)&&(x[1].k=='item'?str(x[1].d):x[1].k=='note'||x[1].k=='pref'||/^(meal|gym)/.test(x[1].k)||Array.isArray(x[1].on)));if(!ok)throw 0;
  const old=a.map(([i])=>[i,docs.get(i)]);for(const[i,d]of a)put(i,d);draw();toast('Backup restored',()=>old.forEach(([i,d])=>d?put(i,d):del(i)))}catch{toast('That file isn’t a planner backup. Plans and programs are imported on the Meals and Exercise pages.')}};
const leave=async all=>{if(ready)await sync();if(pending.size&&!gone401)return toast('Some changes haven’t reached the server yet. Try again when it’s back.');try{await api('/api/logout'+(all?'?all':''),{method:'POST'})}catch{if(!gone401)return toast('Couldn’t sign out. Check the connection.')}try{sessionStorage.removeItem('planner-place')}catch{}location.replace('/')};
A.out=()=>leave(false);A.outall=()=>leave(true);
// ---- settings: the theme belongs to this browser, the rest to the server
A.theme=b=>{theme.set(b.dataset.t);draw()};
A.reg=async()=>{try{await api('/api/registration'+(registration?'':'?on'),{method:'POST'});await sync()}catch{if(!gone401)toast('Couldn’t change that. Check the connection.')}};
A.pw=()=>{$('pf').reset();$('p-msg').textContent='';$('p-u').value=user;$('pdlg').showModal()};A.pclose=()=>$('pdlg').close();
// The admin's list of accounts, fetched each time Settings is opened
let users=null,doomed=null;
const amount=n=>n<1024?n+' bytes':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
function people(){return !users?'<p class="dim">Getting the accounts…</p>':users.bad?'<p>The accounts couldn’t be loaded. Open Settings again to retry.</p>':`<ul class="list">${users.map(u=>`<li><span class="it">${esc(u.name)}${u.admin?' (admin)':''}<small>${u.entries} ${u.entries==1?'entry':'entries'}, ${amount(u.size)}. ${u.seen?'Last visit about '+full(F(u.seen)):'Not signed in anywhere'}</small></span>${u.admin?'':`<button class="btn del" data-a="uask" data-i="${u.id}" aria-label="Delete ${esc(u.name)}"${off()}>Delete</button>`}</li>`).join('')}</ul>`}
async function loadUsers(){try{users=(await api('/api/users')).users}catch{users={bad:true}}if($('users'))$('users').innerHTML=people()}
A.uask=b=>{doomed=users.find(u=>u.id==b.dataset.i);if(!doomed)return;$('u-n').textContent=doomed.name;$('udlg').showModal()};A.uclose=()=>$('udlg').close();
A.udel=async b=>{b.disabled=true;try{await api('/api/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({delete:doomed.id,name:doomed.name})});toast('Deleted '+doomed.name)}catch{if(!gone401)toast('Couldn’t delete that account. Check the list and try again.')}
 b.disabled=false;$('udlg').close();await loadUsers()};
async function savePassword(){const err=t=>$('p-msg').textContent=t,b=$('pf').querySelector('.btn');err('');if($('p-n').value!=$('p-r').value)return err('The two new passwords don’t match.');
 b.disabled=true;
 try{await api('/api/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({current:$('p-c').value,password:$('p-n').value})});$('pf').reset();$('pdlg').close();toast('Password changed. Other devices are signed out.')}
 catch(e){err(e.status==403?'The current password is wrong.':e.status==429?'Too many attempts. Wait 15 minutes and try again.':gone401?'You’ve been signed out. Reload the page.':'Couldn’t change the password. Try again.')}
 b.disabled=false}
for(const ev of['online','focus','pageshow'])addEventListener(ev,()=>sync());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)return sync();const n=document.activeElement;if(n?.dataset?.n&&n.id in drafts){clearTimeout(nt);saveNote(n);sync()}});
setInterval(()=>{if(!document.hidden){sync();loadWeather()}},20000);
setInterval(()=>{paintSky();if(view=='year'&&$('wx')&&!document.hidden)$('wx').innerHTML=weather()},60000);
recall();say('Opening your planner…');draw();sync();
}
