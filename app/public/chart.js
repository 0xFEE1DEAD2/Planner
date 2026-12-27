// A line over time, used for body weight and for strength. points: [{d:'2027-01-31', v:number}], oldest first.
// name: what it shows. show(v): the value as text. day(d): the date as text. aim: a goal line, if any.
function lineChart(points,{name,show,day,aim=0}){
 const D=points.slice(-120);if(D.length<2)return'';const all=D.map(x=>x.v).concat(aim?[aim]:[]);
 let lo=Math.min(...all),hi=Math.max(...all);const g=[1,2,5,10,20,50,100,200].find(s=>(hi-lo)/s<=4)||500;lo=Math.floor(lo/g)*g;hi=Math.max(lo+g,Math.ceil(hi/g)*g);
 const t0=Date.parse(D[0].d),t1=Date.parse(D.at(-1).d),X=d=>(Date.parse(d)-t0)/(t1-t0)*100,Y=v=>(hi-v)/(hi-lo)*100,P=D.map(x=>[+X(x.d).toFixed(2),+Y(x.v).toFixed(2),show(x.v)+', '+day(x.d)]),e=P.at(-1),lines=[];for(let y=lo;y<=hi+1e-9;y+=g)lines.push(y);
 const safe=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 return `<figure class="wchart" role="img" aria-label="${safe(name)} from ${day(D[0].d)}, ${show(D[0].v)}, to ${day(D.at(-1).d)}, ${show(D.at(-1).v)}"><div class="wplot" data-p="${safe(JSON.stringify(P))}">${lines.map(y=>`<span class="gl" style="top:${Y(y)}%"><small>${y}</small></span>`).join('')}${aim?`<span class="aim" style="top:${Y(aim)}%"><small>Goal ${show(aim)}</small></span>`:''}
<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${P.map(p=>p[0]+','+p[1]).join(' ')}" fill="none" stroke="var(--ac)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><i class="pt" style="left:${e[0]}%;top:${e[1]}%"></i><span class="tip" hidden></span></div><figcaption class="dim"><span>${day(D[0].d)}</span><span>${day(D.at(-1).d)}</span></figcaption></figure>`}
document.addEventListener('pointermove',e=>{const b=e.target.closest?.('.wplot'),old=document.querySelector('.wplot .tip:not([hidden])');
 const spot=(w,p)=>{const i=w.querySelector('.pt').style;i.left=p[0]+'%';i.top=p[1]+'%'};
 if(!b){if(old){old.hidden=true;const w=old.parentElement;spot(w,JSON.parse(w.dataset.p).at(-1))}return}
 const r=b.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,p=JSON.parse(b.dataset.p).reduce((a,q)=>Math.abs(q[0]-x)<Math.abs(a[0]-x)?q:a),t=b.querySelector('.tip');
 t.hidden=false;t.textContent=p[2];t.style.left=Math.max(22,Math.min(78,p[0]))+'%';t.style.top=p[1]+'%';spot(b,p)});
