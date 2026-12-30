'use strict';
const $=s=>document.querySelector(s),KEY='parts-inventory:data',TK='parts-inventory:token',TH='parts-inventory:theme';
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v);return true}catch{return false}}};
const gh=location.hostname.endsWith('.github.io');
const OWNER=gh?location.hostname.split('.')[0]:'balakram',REPO=(gh&&location.pathname.split('/')[1])||'parts-inventory',BRANCH='data',FILE='inventory.json';
const num=(v,m=99999)=>Math.min(m,Math.max(0,Math.floor(Number(v)||0))),str=(v,n=500)=>v==null?'':String(v).slice(0,n);
function clean(i){const have=num(i.have);return{id:str(i.id,60),n:num(i.n),name:str(i.name,120)||'Unnamed part',cat:str(i.cat,40)||'Other',have,use:Math.min(have,num(i.use)),place:str(i.place,60),where:str(i.where,120),from:str(i.from,80),paid:i.paid===''||i.paid==null||!isFinite(i.paid)?null:Math.max(0,+i.paid),note:str(i.note),seen:!!i.seen,u:Number(i.u)||0,del:!!i.del}}
function norm(d){const m=new Map();for(const x of Array.isArray(d?.items)?d.items:[])if(x&&x.id){const c=clean(x);m.set(c.id,c)}
 return{items:m,log:(Array.isArray(d?.log)?d.log:[]).filter(l=>l&&l.id).map(l=>({id:str(l.id,60),t:Number(l.t)||0,x:str(l.x,300)}))}}
const pack=s=>({v:1,items:[...s.items.values()].sort((a,b)=>a.n-b.n||(a.id<b.id?-1:1)),log:s.log});
/* newest edit of each part wins; activity lists are joined */
function merge(a,b){const items=new Map(a.items);for(const[k,v]of b.items){const o=items.get(k);if(!o||v.u>o.u)items.set(k,v)}
 const l=new Map([...a.log,...b.log].map(x=>[x.id,x]));return{items,log:[...l.values()].sort((x,y)=>y.t-x.t||(x.id<y.id?-1:1)).slice(0,300)}}
let S=norm(SEED);try{const d=JSON.parse(store.get(KEY));if(d)S=merge(S,norm(d))}catch{}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let cat='',status='all',editing=null,view='parts';
const live=()=>[...S.items.values()].filter(i=>!i.del),left=i=>i.have-i.use;
function save(item,text){if(item){item.u=Math.max(Date.now(),(S.items.get(item.id)?.u||0)+1);S.items.set(item.id,clean(item))}
 if(text)S.log.unshift({id:uid(),t:Date.now(),x:text});S.log=S.log.slice(0,300);persist();render();queue()}
function persist(){if(!store.set(KEY,JSON.stringify(pack(S))))say('This browser is not saving changes. Download a backup before you leave.')}
function el(t,p={},...k){const e=document.createElement(t);for(const[a,v]of Object.entries(p)){if(a==='class')e.className=v;else if(a.startsWith('on'))e[a]=v;else if(v!==false&&v!=null)e.setAttribute(a,v===true?'':v)}e.append(...k.filter(x=>x!=null));return e}
const COL=['#111','#7A4320','#C8201E','#EE7A12','#F2D21B','#1E8A45','#1F56C4','#7B3FA8','#7D7D7D','#fff'];
const bands=n=>el('span',{class:'res','aria-hidden':'true'},el('b',{},...String(n).padStart(2,'0').split('').map(d=>{const i=el('i');i.style.background=COL[d];return i})));
const TEST={all:()=>1,use:i=>i.use>0,out:i=>left(i)===0,check:i=>!i.seen};
function shown(){const q=$('#q').value.toLowerCase().split(/\s+/).filter(Boolean);
 return live().filter(i=>(!cat||i.cat===cat)&&TEST[status](i)&&q.every(w=>[i.n,i.name,i.cat,i.place,i.where,i.from,i.note].join(' ').toLowerCase().includes(w)))}
const catOrder=()=>{const m=new Map();for(const i of live().sort((a,b)=>a.n-b.n))m.set(i.cat,(m.get(i.cat)||0)+1);return m};
function drawer(i){const L=left(i);return el('article',{class:'drawer'+(L?'':' empty')},
 el('div',{class:'top'},el('span',{class:'no'},bands(i.n),'No. '+i.n),el('span',{},i.place||'No box set')),
 el('div',{},el('button',{class:'open','data-k':'o'+i.id,onclick:()=>openPanel(i.id)},i.name),i.where&&i.use?el('p',{class:'meta'},'Used in '+i.where):null,i.note?el('p',{class:'meta'},i.note):null,i.seen?null:el('p',{class:'meta flag'},'Not checked yet')),
 el('div',{class:'foot'},el('span',{class:'left'},el('strong',{},String(L)),i.use?` of ${i.have} left`:' left'),
  el('span',{class:'acts'},i.use?el('button',{'data-k':'r'+i.id,'aria-label':'Return one '+i.name,onclick:()=>move(i.id,-1)},'Return'):null,el('button',{'data-k':'t'+i.id,disabled:!L,'aria-label':'Take one '+i.name,onclick:()=>move(i.id,1)},'Take'))))}
function render(){const all=live(),k=document.activeElement?.dataset?.k;
 const cs=catOrder();if(cat&&!cs.has(cat))cat='';
 $('#cats').replaceChildren(...[['','All parts',all.length],...[...cs].map(([c,n])=>[c,c,n])].map(([v,l,n])=>el('button',{'data-k':'c'+v,'aria-pressed':String(cat===v),onclick:()=>{cat=v;if(view!=='parts')location.hash='parts';render();scrollTo(0,0)}},l,el('span',{},String(n)))));
 $('#status').replaceChildren(...[['all','All'],['use','In use'],['out','None left'],['check','To check']].map(([v,l])=>el('button',{'data-k':'s'+v,'aria-pressed':String(status===v),onclick:()=>{status=v;render()}},l)));
 const r=shown(),sort=$('#sort').value,sum=(f)=>r.reduce((a,i)=>a+f(i),0);
 $('#sum').textContent=`${r.length} ${r.length===1?'part':'parts'}, ${sum(i=>i.have)} pieces: ${sum(left)} left and ${sum(i=>i.use)} in use`;
 const L=$('#list');
 if(!r.length)L.replaceChildren(el('div',{class:'none'},el('p',{},all.length?'No parts match this search and filter.':'The cabinet is empty. Add your first part.'),all.length?el('button',{onclick:()=>{$('#q').value='';cat='';status='all';render()}},'Show all parts'):null));
 else if(sort==='cat')L.replaceChildren(...[...cs.keys()].map(c=>[c,r.filter(i=>i.cat===c).sort((a,b)=>a.n-b.n)]).filter(x=>x[1].length).map(([c,x])=>el('section',{class:'unit'},el('h2',{},c),el('div',{class:'rack'},...x.map(drawer)))));
 else L.replaceChildren(el('section',{class:'unit'},el('div',{class:'rack'},...r.sort((a,b)=>sort==='use'?b.use-a.use||a.n-b.n:a.name.localeCompare(b.name)).map(drawer))));
 const f=new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
 $('#log').replaceChildren(...(S.log.length?S.log.map(l=>el('li',{},el('span',{},l.x),el('time',{},f.format(l.t)))):[el('li',{},'Nothing yet. Parts you take, return, add or delete show here.')]));
 $('#places').replaceChildren(...[...new Set(all.map(i=>i.place).filter(Boolean))].sort().map(v=>el('option',{value:v})));
 $('#catlist').replaceChildren(...[...cs.keys()].map(v=>el('option',{value:v})));
 if(k)[...document.querySelectorAll('[data-k]')].find(e=>e.dataset.k===k&&!e.disabled)?.focus({preventScroll:true})}
function move(id,d){const i={...S.items.get(id)},n=i.use+d;if(n<0||n>i.have)return;i.use=n;save(i,(d>0?'Took 1 ':'Returned 1 ')+i.name);say((d>0?'Took 1 ':'Returned 1 ')+i.name,'Undo',()=>{const j={...S.items.get(id)};j.use=Math.max(0,j.use-d);save(j,'Undid: '+(d>0?'took 1 ':'returned 1 ')+j.name)})}
let tt;function say(m,b,f){const t=$('#toast');t.firstElementChild.textContent=m;const x=t.lastElementChild;x.textContent=b||'OK';x.onclick=()=>{hide();f&&f()};const hide=()=>{try{t.hidePopover()}catch{}};hide();try{t.showPopover()}catch{}clearTimeout(tt);tt=setTimeout(hide,6000)}
const F=$('#form').elements;
function openPanel(id){editing=id;const i=id?S.items.get(id):{have:1,use:0,cat,seen:true};$('#ptitle').textContent=id?`No. ${i.n}`:'Add part';for(const k of['name','have','use','place','where','cat','from','paid','note'])F[k].value=i[k]??'';F.seen.checked=!!i.seen;$('#del').hidden=!id;$('#err').textContent='';$('#panel').showModal();if(!id)F.name.focus()}
$('#form').onsubmit=e=>{e.preventDefault();const v={};for(const k of['name','have','use','place','where','cat','from','paid','note'])v[k]=F[k].value.trim();v.seen=F.seen.checked;
 const bad=(f,m)=>{$('#err').textContent=m;F[f].focus()};
 if(!v.name)return bad('name','Give the part a name.');if(+v.use>+v.have)return bad('use','In use can’t be more than you have.');
 const old=editing&&S.items.get(editing);save({...(old||{id:uid(),n:Math.max(0,...[...S.items.values()].map(i=>i.n))+1}),...v},(old?'Edited ':'Added ')+v.name);$('#panel').close();say((old?'Saved ':'Added ')+v.name)};
$('#close').onclick=()=>$('#panel').close();
$('#panel').onclick=e=>{if(e.target===$('#panel'))$('#panel').close()};
$('#del').onclick=()=>{const i={...S.items.get(editing)};$('#panel').close();save({...i,del:true},'Deleted '+i.name);say('Deleted '+i.name,'Undo',()=>save({...i,del:false},'Restored '+i.name))};
$('#add').onclick=()=>openPanel(null);$('#q').oninput=render;$('#sort').onchange=render;
addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!$('#panel').open&&view==='parts'){e.preventDefault();$('#q').focus()}});
function route(){view=['activity','settings'].includes(location.hash.slice(1))?location.hash.slice(1):'parts';for(const v of['parts','activity','settings'])$('#v-'+v).hidden=v!==view;document.querySelectorAll('[data-v]').forEach(a=>a.dataset.v===view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));scrollTo(0,0)}
addEventListener('hashchange',route);
/* print */
function sheet(){const r=shown().sort((a,b)=>a.n-b.n);$('#sheet').replaceChildren(el('h1',{},'Parts list'),el('p',{},`${r.length} parts, printed ${new Date().toLocaleDateString()}`),el('table',{},el('thead',{},el('tr',{},...['No.','Part','Have','In use','Left','Kept in','Used in'].map(h=>el('th',{},h)))),el('tbody',{},...r.map(i=>el('tr',{},el('td',{},String(i.n)),el('td',{},i.name,i.note?el('br'):null,i.note?el('small',{},i.note):null),...[i.have,i.use,left(i),i.place,i.where].map(x=>el('td',{},String(x))))))))}
addEventListener('beforeprint',sheet);$('#print').onclick=()=>{sheet();print()};
/* backup */
function dl(n,t,c){const a=el('a',{href:URL.createObjectURL(new Blob([c],{type:t})),download:n});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('#ej').onclick=()=>dl('parts-backup.json','application/json',JSON.stringify(pack(S),null,1));
$('#ec').onclick=()=>{const q=v=>{let s=String(v??'');if(typeof v==='string'&&/^[=+\-@]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};dl('parts.csv','text/csv','\ufeff'+[['No.','Part','Category','Have','In use','Left','Kept in','Used in','Bought from','Paid (INR)','Notes'],...live().sort((a,b)=>a.n-b.n).map(i=>[i.n,i.name,i.cat,i.have,i.use,left(i),i.place,i.where,i.from,i.paid,i.note])].map(r=>r.map(q).join(',')).join('\r\n'))};
$('#ij').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const d=norm(JSON.parse(await f.text()));if(!d.items.size)throw 0;const before=S,t=Date.now();for(const i of d.items.values())i.u=t;S=merge(S,d);persist();render();queue();say(`Restored ${d.items.size} parts`,'Undo',()=>{const u=Date.now();for(const[k]of d.items){const o=before.items.get(k);S.items.set(k,o?{...o,u}:{...S.items.get(k),del:true,u})}persist();render();queue()})}catch{say('That file is not a parts backup. Choose a file made with Download backup.')}};
/* theme */
function theme(){const t=store.get(TH)||'auto';t==='auto'?delete document.documentElement.dataset.t:document.documentElement.dataset.t=t;$('#theme').replaceChildren(...[['auto','Match device'],['light','Light'],['dark','Dark']].map(([v,l])=>el('button',{'aria-pressed':String(t===v),onclick:()=>{store.set(TH,v);theme()}},l)))}
/* sync */
let cur=null,next=null,timer;const API=`https://api.github.com/repos/${OWNER}/${REPO}`;
const st=m=>$('#sync').textContent=m,H=()=>({Authorization:'Bearer '+store.get(TK),Accept:'application/vnd.github+json'});
const enc=s=>{let o='';for(const b of new TextEncoder().encode(s))o+=String.fromCharCode(b);return btoa(o)},dec=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
async function api(p,o={}){const r=await fetch(API+p,{cache:'no-store',signal:AbortSignal.timeout(20000),...o,headers:H()});if(!r.ok){const e=Error(r.status);e.s=r.status;throw e}return r.json()}
const same=(a,b)=>JSON.stringify(pack(a))===JSON.stringify(pack(b));
/* one sync at a time; a call during a sync runs once more after it */
const take=d=>{const m=merge(S,d);if(!same(m,S)){S=m;persist();render()}};
function sync(quiet){if(cur)return next||(next=cur.then(()=>{next=null;return sync()}));return cur=run(quiet===true).finally(()=>{cur=null})}
async function run(quiet){const token=store.get(TK);$('#fix').hidden=true;try{
 if(!token){let r=await fetch(`${API}/contents/${FILE}?ref=${BRANCH}`,{cache:'no-store',headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)r=await fetch(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${FILE}`,{cache:'no-store'});if(r.ok)take(norm(await r.json()));st('Not connected. Changes stay on this device');return}
 if(!quiet)st('Syncing');for(let n=0;;n++){let sha,remote=norm({});
  try{const f=await api(`/contents/${FILE}?ref=${BRANCH}`);sha=f.sha;remote=norm(JSON.parse(dec(f.content)))}catch(e){if(e.s!==404)throw e;
   try{await api('/git/ref/heads/'+BRANCH)}catch(x){if(x.s!==404)throw x;const m=await api('/git/ref/heads/main');await api('/git/refs',{method:'POST',body:JSON.stringify({ref:'refs/heads/'+BRANCH,sha:m.object.sha})})}}
  take(remote);if(sha&&same(S,remote))break;
  try{await api('/contents/'+FILE,{method:'PUT',body:JSON.stringify({message:'Update parts list',branch:BRANCH,sha,content:enc(JSON.stringify(pack(S),null,1))})});break}catch(e){if((e.s===409||e.s===422)&&n<3)continue;throw e}}
 st('Synced '+new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}))}
 catch(e){if(token&&navigator.onLine&&(e.s===403||e.s===404))$('#fix').hidden=false;st(!navigator.onLine?'Offline. Changes are saved here and sync later':token?(e.s===401?'GitHub key expired. Connect again':e.s===403||e.s===404?'GitHub key needs permission to save. See Sync and backup':'Sync failed. Changes are saved on this device'):'Not connected. Changes stay on this device')}}
function queue(){if(!store.get(TK))return;clearTimeout(timer);timer=setTimeout(sync,1500)}
function conn(){const c=!!store.get(TK);$('#conn').hidden=c;$('#connected').hidden=!c;$('#off').hidden=c}
$('#rname').textContent=REPO;
$('#conn').onsubmit=e=>{e.preventDefault();const v=$('#tok').value.trim();if(!v)return;if(!store.set(TK,v))return say('This browser can’t keep the key. Turn off private browsing and try again.');$('#tok').value='';conn();sync().then(()=>say($('#sync').textContent))};
$('#now').onclick=()=>sync().then(()=>say($('#sync').textContent));$('#disc').onclick=()=>{$('#fix').hidden=true;store.set(TK,null);conn();st('Not connected. Changes stay on this device')};
addEventListener('online',()=>sync());
/* while the page is open, look for changes from other devices */
setInterval(()=>{if(store.get(TK)&&!document.hidden&&navigator.onLine&&!$('#panel').open)sync(true)},20000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('#panel').open)sync()});
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue)try{S=merge(S,norm(JSON.parse(e.newValue)));render()}catch{}});
theme();conn();route();render();sync();
if('serviceWorker'in navigator&&gh)navigator.serviceWorker.register('sw.js').catch(()=>{});
