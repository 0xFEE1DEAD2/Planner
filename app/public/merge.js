// Combines changes when two devices edited the same entry. No page code here.
// merge(base, mine, theirs, newer): base is the entry both started from, newer says whether mine is the later edit.
// Changes to different parts are all kept. Where both changed the same part, the later one wins. Nothing here changes its input.
const merge=(()=>{
const J=x=>JSON.stringify(x)??'',same=(a,b)=>a===b||J(a)==J(b),isObj=x=>!!x&&typeof x=='object'&&!Array.isArray(x),arr=x=>Array.isArray(x)?x:[];
// For a part that can't be split. If only one side changed it, that side wins.
const whole=(b,m,t,newer)=>same(m,b)?t:same(t,b)||newer?m:t;

// ---- text: lines changed in different places are combined. If both changed the same lines, both versions stay.
function text(b,m,t){b=String(b??'');m=String(m??'');t=String(t??'');if(m==t||t==b)return m;if(m==b)return t;
 const B=b?b.split('\n'):[],M=m?m.split('\n'):[],T=t?t.split('\n'):[];
 const diff=X=>{let p=0,q=0;while(p<B.length&&p<X.length&&B[p]==X[p])p++;while(q<B.length-p&&q<X.length-p&&B[B.length-1-q]==X[X.length-1-q])q++;return{p,e:B.length-q,r:X.slice(p,X.length-q)}};
 const x=diff(M),y=diff(T);
 if(x.e<y.p||x.e==y.p&&x.p<y.p)return[...B.slice(0,x.p),...x.r,...B.slice(x.e,y.p),...y.r,...B.slice(y.e)].join('\n');
 if(y.e<x.p||y.e==x.p&&y.p<x.p)return[...B.slice(0,y.p),...y.r,...B.slice(y.e,x.p),...x.r,...B.slice(x.e)].join('\n');
 const s=Math.min(x.p,y.p),e=Math.max(x.e,y.e),part=z=>[...B.slice(s,z.p),...z.r,...B.slice(z.e,e)],a=part(y),c=part(x),as=a.join('\n'),cs=c.join('\n');
 return[...B.slice(0,s),...(as.includes(cs)?a:cs.includes(as)?c:[...a,...c]),...B.slice(e)].join('\n')}

// ---- a list of plain values, such as the days a habit was done
function set(b,m,t){const B=new Set(arr(b)),M=new Set(arr(m)),T=new Set(arr(t));return[...arr(t).filter(x=>M.has(x)||!B.has(x)),...arr(m).filter(x=>!T.has(x)&&!B.has(x))]}

// ---- a list of things with keys, in order. K gives each list's keys, one(b,m,t) combines two versions of one thing.
function keyed([b,m,t],[kb,km,kt],one,newer){const at=(l,k)=>new Map(k.map((x,i)=>[x,l[i]])),B=at(b,kb),M=at(m,km),T=at(t,kt),out=new Map();
 for(const k of new Set([...kt,...km])){const x=M.get(k),y=T.get(k),z=B.get(k);
  if(x!==undefined&&y!==undefined)out.set(k,one(z,x,y));
  else{const v=x!==undefined?x:y;if(z===undefined||!same(v,z))out.set(k,v)}} // new, or changed here and deleted there: keep it
 // Follow the order of the side that moved things. What only the other side has goes after its neighbour there.
 const order=(k,o)=>o.filter(x=>k.includes(x)),moved=!same(order(kb,km),order(km,kb)),also=!same(order(kb,kt),order(kt,kb)),[first,second]=moved&&(newer||!also)?[km,kt]:[kt,km];
 const r=first.filter(k=>out.has(k));second.forEach((k,i)=>{if(!out.has(k)||r.includes(k))return;let j=i-1;while(j>=0&&!r.includes(second[j]))j--;r.splice(j<0?0:r.indexOf(second[j])+1,0,k)});
 return r.map(k=>out.get(k))}

// ---- exercises and meals. Each has its own id in i.
const logged=x=>!!x.e&&x.e===1||arr(x.log).some(s=>s?.[2]),ids=l=>l.map(x=>x.i);
function sets(b,m,t,newer){return Array.from({length:Math.max(m.length,t.length)},(_,i)=>whole(b[i]??null,m[i]??null,t[i]??null,newer)??null)}
const move=newer=>(b,m,t)=>{b??={};if(m.e!=t.e)return whole(b,m,t,newer);const o=fields(b,m,t,newer,['log']),log=sets(arr(b.log),arr(m.log),arr(t.log),newer);if(log.some(Boolean))o.log=log;return o};
// A meal's name, ingredients and numbers belong together. Whether it was eaten is separate.
const meal=newer=>(b,m,t)=>{const cut=x=>{if(!x)return x;const{e,...r}=x;return r},e=whole(b?.e??0,m.e??0,t.e??0,newer);return{...whole(cut(b),cut(m),cut(t),newer),...(e?{e}:{})}};
// Which side to take whole, or null to combine: two programs put on the same day must not become one double workout.
function pick(b,m,t,newer){const B=new Set(ids(b)),keeps=l=>l.some(x=>B.has(x.i)),T=new Set(ids(t));if(!m.length||!t.length||m.some(x=>T.has(x.i)&&!B.has(x.i)))return null;
 const later=()=>{const a=m.some(logged),c=t.some(logged);return a!=c?a?'m':'t':newer?'m':'t'};
 if(!b.length)return m.length>1&&t.length>1?later():null;
 const rm=!keeps(m),rt=!keeps(t);if(rm&&rt)return later();
 if(rm)return t.some(x=>logged(x)&&!same(x,b.find(y=>y.i==x.i)))?'t':'m';
 if(rt)return m.some(x=>logged(x)&&!same(x,b.find(y=>y.i==x.i)))?'m':'t';return null}
function things(b,m,t,newer,one){if(same(m,b))return t;if(same(t,b))return m;const p=pick(b,m,t,newer);return p?p=='m'?m:t:keyed([b,m,t],[b,m,t].map(ids),one,newer)}

// ---- the days of a program or plan have no ids, so they are recognised by what is in them, and otherwise by their place
function days(b,m,t,newer,get,one){if(same(m,b))return t;if(same(t,b))return m;
 const keys=(l,n)=>{const free=new Set(b.keys()),k=Array(l.length),take=(i,f)=>{const j=[...free].find(f);if(j!==undefined){free.delete(j);k[i]='b'+j}},hit=(a,c)=>get(a).some(x=>get(c).some(y=>y.i==x.i));
  l.forEach((d,i)=>take(i,j=>j==i&&same(d,b[j])));l.forEach((d,i)=>k[i]??take(i,j=>hit(d,b[j])));l.forEach((d,i)=>k[i]??take(i,j=>j==i&&(l.length==b.length||!get(b[j]).length)));return l.map((_,i)=>k[i]??n+i)};
 return keyed([b,m,t],[b.map((_,i)=>'b'+i),keys(m,'m'),keys(t,'t')],one,newer)}

// ---- entries
function fields(b,m,t,newer,skip=[]){const o={};for(const k of new Set([...Object.keys(t),...Object.keys(m)])){if(skip.includes(k))continue;const v=whole(b[k],m[k],t[k],newer);if(v!==undefined)o[k]=v}return o}
return Object.assign((b,m,t,newer)=>{
 if(same(m,t)||same(m,b))return t;if(same(t,b))return m;
 if(!m)return t;if(!t)return m; // edited on one device and deleted on another: the edit stays
 if(!isObj(b)||b.k!=t.k)b={};if(m.k!=t.k)return newer?m:t;
 const o=fields(b,m,t,newer),L=(x,k)=>arr(x[k]);
 switch(m.k){
  case'note':o.t=text(b.t,m.t,t.t);break;
  case'item':for(const k of['done','skip'])if(m[k]||t[k])o[k]=set(b[k],m[k],t[k]);break;
  case'habit':case'swap':case'mealshop':o.on=set(b.on,m.on,t.on);break;
  case'mealday':o.m=things(L(b,'m'),L(m,'m'),L(t,'m'),newer,meal(newer));break;
  case'mealown':o.x=whole(b.x,m.x,t.x,newer);o.t=o.x?.t??o.t;break;
  case'mealplan':o.days=days(L(b,'days'),L(m,'days'),L(t,'days'),newer,arr,(x,y,z)=>things(arr(x),y,z,newer,meal(newer)));break;
  case'gymday':{const B=L(b,'x'),X=L(m,'x'),Y=L(t,'x'),p=same(X,B)||same(Y,B)?null:pick(B,X,Y,newer);if(p)return p=='m'?m:t;o.x=things(B,X,Y,newer,move(newer));break}
  case'gymplan':o.days=days(L(b,'days'),L(m,'days'),L(t,'days'),newer,d=>arr(d?.x),(x,y,z)=>({t:whole(x?.t,y.t,z.t,newer),x:things(arr(x?.x),arr(y.x),arr(z.x),newer,move(newer))}));break;
  case'mealbody':break;
  default:return newer?m:t} // settings are saved as one form, so they are never mixed
 return o},{text})})();
