document.getElementById('art').innerHTML=scene(new Date().getMonth());

{const a=document.getElementById('password'),b=document.getElementById('repeat');
if(b)for(const e of[a,b])e.addEventListener('input',()=>b.setCustomValidity(b.value&&a.value!=b.value?'The two passwords don’t match.':''))}
