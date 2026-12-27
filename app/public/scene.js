// Landscape artwork shared by the login page and the planner
// sky top, sky low, far hill, middle hill, near hill (light accent), title colour
const PAL=[['#1d2b53','#f2a68c','#8089b8','#4c5791','#232c58','#fff'],['#34437f','#f7c3b0','#98a3cf','#5f6dac','#2f3d78','#fff'],['#8fb4e2','#fde2c8','#b3bfdc','#7486b4','#3b4c80','#141c38'],['#93cdea','#fdf0cf','#a9c4c2','#6b9a93','#2b615c','#0f2c33'],['#7ccbea','#eaf6df','#a5cba4','#63a270','#22663f','#0c2f2c'],['#ffb775','#ffeebb','#c7b0c9','#8c74bb','#533f98','#33184a'],['#6fc3ea','#fff1c4','#9ccf9a','#4fa07a','#136152','#0b2f3c'],['#f79c86','#ffdfa8','#c99aa8','#94627f','#6b3557','#3a1430'],['#f08c66','#fbd79a','#cf9277','#a85d43','#813318','#3b130a'],['#5f3c6b','#f3a07a','#a9708a','#784a6c','#4f2850','#fff'],['#262f60','#c98aa6','#7b74a6','#514d84','#2e2c5e','#fff'],['#0c1535','#2f7f86','#3e6b86','#27486a','#142a4d','#fff']];
// one light accent for each month
const ACD=['#f2a68c','#f7c3b0','#a9c4f0','#93cdea','#8fd6a2','#c9b5ff','#7fd6b8','#ffb3a0','#ffab86','#f3a07a','#dfa0bc','#7fd0cf'];
let uid=0;
function scene(m,small){const p=PAL[m],u='s'+uid++,win=[0,1,10,11].includes(m),snow=m<4||m>8,sy=[205,180,150,112,82,150,70,95,130,165,200,0][m];
 let st='';if(win)for(let i=0;i<34;i++)st+=`<circle cx="${(i*197)%800}" cy="${(i*61)%150}" r="${i%3?1.1:1.9}" fill="#fff" opacity=".8"/>`;
 return `<svg viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stop-color="${p[0]}"/><stop offset=".85" stop-color="${p[1]}"/></linearGradient><linearGradient id="${u}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ff0c0" stop-opacity="0"/><stop offset="1" stop-color="#8ff0c0" stop-opacity=".75"/></linearGradient></defs>
<rect width="800" height="300" fill="url(#${u})"/>${st}
${m==11?`<path d="M-10 40C150 10 230 120 400 70S650 20 820 90V150C660 85 560 150 410 135S150 80 -10 110Z" fill="url(#${u}a)"/><circle cx="560" cy="60" r="20" fill="#fdf6df"/><circle cx="569" cy="54" r="18" fill="#122247"/>`:`<circle cx="545" cy="${sy}" r="62" fill="#fff" opacity=".22"/><circle cx="545" cy="${sy}" r="38" fill="${m<2||m>8?'#ffe0c2':'#fffbe6'}"/>`}
<path d="M0 235L90 178 150 200 268 118 330 158 372 140 470 212 560 180 650 142 700 166 760 128 800 150V300H0Z" fill="${p[2]}"/><path d="M268 118L330 158 372 140 470 212 300 235Z" fill="${p[3]}" opacity=".35"/>
${snow?`<path d="M268 118L222 150 246 146 262 160 284 148 304 160 312 146ZM760 128L728 148 750 150 768 158 786 144Z" fill="#fff" opacity=".9"/>`:''}
<path d="M0 232C110 190 190 238 310 222S520 200 620 226 740 214 800 200V300H0Z" fill="${p[3]}"/>
<path d="M0 262C140 236 260 272 420 258S680 236 800 262V300H0Z" fill="${p[4]}"/>
${small?'':`<g><path d="M640 226h34v23h-34z" fill="#fff"/><path d="M674 226h14v23h-14z" fill="#d9d5e0"/><path d="M635 228l22-19 14 0 22 19h-19l-17-15-17 15z" fill="#d8433f"/><path d="M652 234h9v9h-9z" fill="${win?'#ffcf5c':p[3]}"/></g>`}
</svg>`}
