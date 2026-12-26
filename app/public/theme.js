// Light or dark, remembered in this browser. Loaded in the head so the page never flashes the wrong colours.
const theme={
 get(){try{const t=localStorage.getItem('planner-theme');return t=='light'||t=='dark'?t:'auto'}catch{return document.documentElement.dataset.theme||'auto'}},
 apply(t){if(t=='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t},
 set(t){try{t=='auto'?localStorage.removeItem('planner-theme'):localStorage.setItem('planner-theme',t)}catch{}theme.apply(t)}};
theme.apply(theme.get());
addEventListener('storage',()=>theme.apply(theme.get()));
