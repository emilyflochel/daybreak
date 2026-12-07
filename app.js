/* Daybreak app. Everything is saved in this browser (localStorage). Teams share scores through a private ntfy.sh topic per team. */
'use strict';
const $=id=>document.getElementById(id);
const DATA=window.DAYBREAK_DATA;
let NAME='Player';
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const clean=(t,n)=>String(t||'').replace(/[<>&"'`]/g,'').replace(/\s+/g,' ').trim().slice(0,n);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const hm=m=>Math.floor(m/60)+':'+String(m%60).padStart(2,'0');
const clock=ts=>{ const d=new Date(ts); return d.getHours()+':'+String(d.getMinutes()).padStart(2,'0'); };
function toast(t){const el=$('toast');el.textContent=t;el.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>el.classList.remove('on'),2400);}
const store={get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }, del(k){ try{ localStorage.removeItem(k); }catch(e){} }};

/* ---------- days ---------- */
const dayKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dayNumOf=d=>Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5);
const dayNum=()=>dayNumOf(new Date());
const EPOCH=dayNumOf(new Date(2026,11,6)); // Daybreak #1 = 6 Dec 2026
const puzNo=()=>Math.max(1,dayNum()-EPOCH+1);
const pick=(arr,off=0)=>arr[(((dayNum()-EPOCH+off)%arr.length)+arr.length)%arr.length];
const keyAgo=n=>{ const d=new Date(); d.setDate(d.getDate()-n); return dayKey(d); };
let TODAY=dayKey();
/* Same puzzle for everyone each day: random choices are seeded by the date */
function seeded(str){ let h=2166136261; for(const c of str){ h^=c.charCodeAt(0); h=Math.imul(h,16777619);} h>>>=0; return ()=>{ h=(h+0x6D2B79F5)>>>0; let t=h; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const dayRand=salt=>seeded(dayNum()+':'+salt);

/* ---------- state ---------- */
const GAMES=[
  {id:'xw',n:'01',name:'Mini crossword',color:'var(--orange)',emoji:'🧩'},
  {id:'sort',n:'02',name:'Sunrise Sort',mins:'2 min',color:'var(--pink)',emoji:'🌅'},
  {id:'odd',n:'03',name:'Odd One Out',mins:'1 min',color:'var(--violet)',emoji:'👀'},
  {id:'bird',n:'04',name:'Birdsong',mins:'2 min',color:'var(--mint)',emoji:'🐦'},
  {id:'maths',n:'05',name:'Quick Maths',mins:'2 min',color:'var(--sun)',emoji:'🔢'},
  {id:'sudo',n:'06',name:'Mini Sudoku',mins:'2 min',color:'var(--blue)',emoji:'🟦'},
  {id:'ana',n:'07',name:'Anagram',mins:'1 min',color:'var(--lime)',emoji:'🔤'},
];
const GAME_NAME=Object.fromEntries(GAMES.map(g=>[g.id,g.name]));
let S;
function resetState(){S={done:{},times:{},notes:0,wotd:false,quiz:false,feeling:null,habits:[],openedAt:Date.now(),mathsOff:0,started:false};}
resetState();
let HIST=store.get('daybreak-history',{}); // { 'YYYY-MM-DD': {xw:secs, sort:secs, odd:secs, bird:notes, maths:off*10000+secs} }
const SWATCH=['var(--orange)','var(--violet)','var(--mint)','var(--pink)','var(--sun)']; let myColor=0;
let ALARM=7*60, HINTS=true;
let TEAM=null; // {code,name}

/* ---------- navigation ---------- */
let current='';
const SCREEN_HOOKS={};
function show(id){
  if(id==='m2b') id='m2a';
  document.querySelectorAll('.screen').forEach(s=>{const on=s.id===id; s.classList.toggle('on',on); s.setAttribute('aria-hidden',!on); if(on) s.scrollTop=0;});
  current=id;
  const tabbed=['today','l1','p1'].includes(id);
  $('tabbar').classList.toggle('on',tabbed);
  document.querySelectorAll('#tabbar button').forEach(b=>b.classList.toggle('on',
    (b.dataset.tab==='today'&&id==='today')||(b.dataset.tab==='friends'&&id==='l1')||(b.dataset.tab==='me'&&id==='p1')));
  const h=SCREEN_HOOKS[id]; if(h) h();
  musicFor(id);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-back]'); if(b){stopTimers(); bonusRound=false; fromSettings=false; show(b.dataset.back||'today');}});
document.querySelectorAll('#tabbar button').forEach(b=>b.onclick=()=>{ const t=b.dataset.tab; show(t==='today'?'today':t==='friends'?'l1':'p1'); });
document.addEventListener('click',e=>{const g=e.target.closest('[data-goto]'); if(g) show(g.dataset.goto); });
let timers=[];
function stopTimers(){timers.forEach(clearInterval);timers=[];}

/* ---------- Audio ---------- */
let audio;
document.addEventListener('pointerdown',()=>{ if(audio&&audio.state==='suspended') audio.resume(); },{capture:true});
function ctx(){ audio=audio||new (window.AudioContext||window.webkitAudioContext)(); if(audio.state==='suspended') audio.resume(); return audio; }

/* ---------- history and streak ---------- */
function myVal(id){ return id==='bird'?(S.done.bird?S.notes:null):id==='maths'?(S.done.maths?(S.mathsOff||0)*10000+S.times.maths:null):(S.done[id]?S.times[id]:null); }
function recordHistory(){ const r={}; GAMES.forEach(g=>{ const v=myVal(g.id); if(v!=null) r[g.id]=v; }); if(Object.keys(r).length){ HIST[TODAY]=r; }
  // keep the last 60 days
  const keep=new Set([...Array(400).keys()].map(keyAgo)); for(const k of Object.keys(HIST)) if(!keep.has(k)) delete HIST[k];
  store.set('daybreak-history',HIST); COUNTS=null; bumpBest(); }
function streak(){ let n=0, i=HIST[TODAY]?0:1; while(HIST[keyAgo(i)]){ n++; i++; } return n; }
const streakText=n=>n+' day streak';

/* ---------- Today ---------- */
const ON=()=>GAMES.filter(g=>!g.off);
const doneCount=()=>ON().filter(g=>S.done[g.id]).length;
const WORD=()=>pick(DATA.words);
function greeting(){ const h=new Date().getHours(); return h<5?'Up early, ':h<10?'Rise and shine, ':h<12?'Good morning, ':h<18?'Good afternoon, ':'Good evening, '; }
function untilTomorrow(){ const n=new Date(), m=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1), mins=Math.ceil((m-n)/60000); return mins>=60?Math.floor(mins/60)+'h '+(mins%60)+'m':mins+'m'; }
function renderToday(){
  $('t-greet').textContent=greeting()+NAME;
  $('t-no').textContent='#'+puzNo()+' · '+new Date().toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
  whoIsUp(); renderPetStrip();
  const n=doneCount(), K=ON().length;
  $('t-h').textContent='Today’s games';
  $('t-dots').innerHTML=ON().map((g,i)=>`<i class="${i<n?'on':''}"></i>`).join('');
  $('t-count').textContent=n+' of '+K;
  const st=streak(); $('t-streak').hidden=!st; $('t-streak').textContent=streakText(st);
  const W=WORD();
  let h='';
  const wotdCard=S.wotd
    ?`<button class="card wotd learned tap" data-go="m2a"><div class="ic">✓</div><div class="t"><span class="caps mute">Word of the day</span><b>${esc(W[0])} · learned</b></div></button>`
    :`<button class="card wotd tap" data-go="m2a"><div class="ic">Aa</div><div class="t"><span class="caps mute">Word of the day</span><b>${esc(W[0])}</b></div><span class="go">Learn ›</span></button>`;
  const ups=upMates().filter(m=>m.xw);
  const hero=S.done.xw
    ?`<button class="donerow tap" data-play="xw"><span class="num">01</span><div class="t"><b>Mini crossword</b><small>Done in ${fmt(S.times.xw)}</small></div><span class="tick">✓</span></button>`
    :`<button class="hero tap" data-play="xw"><div class="minigrid">${[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1].map(k=>`<i class="${k?'k':''}"></i>`).join('')}</div>
       <span class="num">01</span><h2>Mini crossword</h2><p>5x5, same puzzle for everyone</p>
       <div class="foot"><span class="play">${X&&!X.solved&&X.day===TODAY?'Carry on →':'Play →'}</span>${TEAM?(ups.length?`<span class="avs">${ups.slice(0,3).map(m=>avHTML(m)).join('')}</span>${ups.length} done`:'Be the first today'):''}</div></button>`;
  h+= S.done.xw? hero+wotdCard : wotdCard+hero;
  const rest=ON().filter(g=>g.id!=='xw');
  if(rest.length) h+=`<div class="games">${rest.map(g=>`<button class="gcard tap ${S.done[g.id]?'done':''}" style="background:${g.color}" data-play="${g.id}">
      <span class="tick">✓</span><span class="num">${g.n}</span><b>${g.name}</b><small>${S.done[g.id]?(g.id==='bird'?S.notes+' notes':g.id==='maths'&&S.mathsOff?S.mathsOff+' off':'Done in '+fmt(S.times[g.id])):g.mins}</small></button>`).join('')}</div>`;
  h+=`<div id="t-quiz" style="display:grid">${quizCardHTML()}</div>`;
  if(n<K) h+=`<p class="hint">${n?'Pick another game, or':'Play a game, or'} head into your day</p><button class="btn tap" data-go="m6">OK, I’m up</button>`;
  else h+=`<div class="card tomorrow"><b>All done. What a morning.</b><span>New puzzles in ${untilTomorrow()}</span></div>
    <div style="display:grid;gap:10px"><button class="btn tap" data-go="${S.started?'g5':'m6'}">${S.started?'See how you did':'OK, I’m up'}</button>
    <button class="btn ghost tap" data-share>Share my results</button></div>`;
  $('t-list').innerHTML=h;
}
SCREEN_HOOKS.today=renderToday;
$('t-list').addEventListener('click',e=>{
  const p=e.target.closest('[data-play]'), g=e.target.closest('[data-go]');
  if(p){ const id=p.dataset.play;
    if(S.done[id]) toast(id==='bird'?'Already played: '+S.notes+' notes':id==='maths'&&S.mathsOff?'Already submitted: '+S.mathsOff+' off':'Already done in '+fmt(S.times[id]));
    else START[id](); }
  else if(g) show(g.dataset.go);
});
document.addEventListener('click',e=>{ if(e.target.closest('[data-share]')) shareResults(); });

/* ---------- Share ---------- */
const SITE=location.origin+location.pathname.replace(/index\.html$/,'');
function resultLine(g){ const v=myVal(g.id); if(v==null) return null;
  const val=g.id==='bird'?v+' notes':g.id==='maths'?(S.mathsOff?S.mathsOff+' off':'bang on'):fmt(v);
  return g.emoji+' '+g.name+' '+val; }
async function shareResults(){
  const lines=ON().map(resultLine).filter(Boolean);
  const st=streak();
  const text=`Daybreak #${puzNo()} ☀️\n${lines.join('\n')}${st>1?'\n🔥 '+st+' day streak':''}\n`;
  await shareText(text+SITE,'My Daybreak this morning');
}
async function shareText(text,title,url){
  try{ if(navigator.share){ await navigator.share(url?{title,text,url}:{title,text}); return; } }catch(e){ if(e&&e.name==='AbortError') return; }
  try{ await navigator.clipboard.writeText(url?text+' '+url:text); toast('Copied, ready to paste'); }catch(e){ toast('Couldn’t share from this browser'); }
}

/* ---------- M3 Mini crossword ---------- */
let PUZ=pick(DATA.xw);
let X=null;
function buildXW(){
  PUZ=pick(DATA.xw);
  const g=PUZ.grid, open=(r,c)=>r>=0&&r<5&&c>=0&&c<5&&g[r][c]!=='#';
  X={day:TODAY,letters:Array(25).fill(''),entries:{},cur:0,dir:'A',t0:Date.now(),solved:false,nums:{}};
  let n=0;
  for(let r=0;r<5;r++)for(let c=0;c<5;c++){ if(!open(r,c))continue;
    const a=!open(r,c-1)&&open(r,c+1), d=!open(r-1,c)&&open(r+1,c);
    if(a||d){n++;X.nums[r*5+c]=n;
      if(a){const idx=[];for(let cc=c;open(r,cc);cc++)idx.push(r*5+cc);X.entries['A'+n]={k:'A'+n,idx};}
      if(d){const idx=[];for(let rr=r;open(rr,c);rr++)idx.push(rr*5+c);X.entries['D'+n]={k:'D'+n,idx};}}}
  X.cur=X.entries[order()[0]].idx[0]; X.dir=order()[0][0];
}
function drawXW(){
  $('x-grid').innerHTML=PUZ.grid.join('').split('').map((ch,i)=>ch==='#'?'<div class="cell k" aria-hidden="true"></div>'
    :`<div class="cell" data-i="${i}" role="gridcell">${X.nums[i]?`<span class="n">${X.nums[i]}</span>`:''}<span class="l"></span></div>`).join('');
  X.cells=[...$('x-grid').children];
}
function startXW(){
  if(!X||X.day!==TODAY||X.solved){ buildXW(); }
  else X.t0=Date.now()-(X.spent||0); // pick up where you left off, the clock carries on from where it stopped
  drawXW(); $('x-msg').textContent=''; $('x-timer').textContent=fmt((Date.now()-X.t0)/1000);
  stopTimers(); timers.push(setInterval(()=>{ $('x-timer').textContent=fmt((Date.now()-X.t0)/1000); X.spent=Date.now()-X.t0; },250));
  renderXW(); show('m3');
}
const sol=i=>PUZ.grid[Math.floor(i/5)][i%5];
const entryAt=(i,d)=>Object.values(X.entries).find(e=>e.k[0]===d&&e.idx.includes(i));
const order=()=>Object.keys(X.entries).sort((a,b)=>a[0]===b[0]?parseInt(a.slice(1))-parseInt(b.slice(1)):a[0]==='A'?-1:1);
function curEntry(){return entryAt(X.cur,X.dir)||(X.dir=X.dir==='A'?'D':'A',entryAt(X.cur,X.dir));}
function renderXW(){
  const e=curEntry();
  X.cells.forEach((el,i)=>{ if(el.classList.contains('k'))return;
    el.querySelector('.l').textContent=X.letters[i];
    el.classList.toggle('word',e.idx.includes(i)); el.classList.toggle('cur',i===X.cur);
    const showBad=HINTS||X.checked; el.classList.toggle('ok',HINTS&&!!X.letters[i]&&X.letters[i]===sol(i)); el.classList.toggle('bad',showBad&&!!X.letters[i]&&X.letters[i]!==sol(i)); });
  $('x-cl').textContent=e.k.slice(1)+' '+(e.k[0]==='A'?'Across':'Down');
  $('x-ct').textContent=PUZ.clues[e.k];
}
function anim(el,cls){if(!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);}
function typeLetter(L){
  if(X.solved)return;
  const i=X.cur,e=curEntry(); X.letters[i]=L;
  const el=X.cells[i];
  X.checked=false; $('x-msg').textContent='';
  if(HINTS){ if(L===sol(i)) anim(el,'pop'); else anim(el,'shake'); }
  if(HINTS&&L===sol(i)){ for(const w of Object.values(X.entries)){ if(w.idx.includes(i)&&w.idx.every(j=>X.letters[j]===sol(j))) w.idx.forEach((j,k)=>setTimeout(()=>anim(X.cells[j],'pop'),k*40)); } }
  const p=e.idx.indexOf(i);
  let nxt=e.idx.slice(p+1).find(j=>!X.letters[j]);
  if(nxt===undefined) nxt=e.idx.find(j=>!X.letters[j]);
  if(nxt===undefined) nextEntry(); else X.cur=nxt;
  renderXW(); checkSolved();
}
function nextEntry(step=1){
  const o=order(); let k=o.indexOf(curEntry().k);
  for(let t=0;t<o.length;t++){ k=(k+step+o.length)%o.length; const e=X.entries[o[k]];
    const empty=e.idx.find(j=>!X.letters[j]);
    if(empty!==undefined||t===o.length-1){ X.dir=o[k][0]; X.cur=empty!==undefined?empty:e.idx[0]; return; } }
}
function backspace(){
  if(X.solved)return; const e=curEntry();
  if(X.letters[X.cur]) X.letters[X.cur]='';
  else{ const p=e.idx.indexOf(X.cur); if(p>0){X.cur=e.idx[p-1];X.letters[X.cur]='';} }
  X.checked=false; renderXW();
}
function checkSolved(){
  if(X.letters.every((l,i)=>sol(i)==='#'||l===sol(i))){
    X.solved=true; stopTimers(); const secs=Math.max(1,Math.round((Date.now()-X.t0)/1000));
    S.done.xw=true; S.times.xw=secs; $('x-msg').textContent='Solved!'; recordHistory(); save();
    X.cells.forEach((c,k)=>setTimeout(()=>anim(c,'pop'),k*25));
    setTimeout(()=>showSolved('Crossword solved!',secs,null,'xw'),900);
  } else if(X.letters.every((l,i)=>sol(i)==='#'||l)){
    const n=X.letters.filter((l,i)=>sol(i)!=='#'&&l!==sol(i)).length; X.checked=true; renderXW();
    $('x-msg').textContent='Not quite: '+n+(n===1?' letter is':' letters are')+' wrong';
    X.cells.forEach((c,i)=>{ if(sol(i)!=='#'&&X.letters[i]!==sol(i)) anim(c,'shake'); });
  }
}
$('x-grid').addEventListener('click',e=>{const c=e.target.closest('.cell');if(!c||c.classList.contains('k'))return;const i=+c.dataset.i;
  if(i===X.cur){X.dir=X.dir==='A'?'D':'A'; if(!entryAt(i,X.dir))X.dir=X.dir==='A'?'D':'A';} else X.cur=i; renderXW();});
$('x-clue').onclick=()=>{nextEntry();renderXW();};
$('x-kb').innerHTML=['QWERTYUIOP','ASDFGHJKL','ZXCVBNM⌫'].map(r=>`<div class="kr">${[...r].map(k=>`<button class="key${k==='⌫'?' wide':''}" data-k="${k}" aria-label="${k==='⌫'?'Delete':k}">${k}</button>`).join('')}</div>`).join('');
$('x-kb').addEventListener('click',e=>{const k=e.target.closest('.key');if(!k||!X)return;k.dataset.k==='⌫'?backspace():typeLetter(k.dataset.k);});
document.addEventListener('keydown',e=>{
  if(current!=='m3'||!X||e.metaKey||e.ctrlKey||e.altKey)return;
  if(/^[a-z]$/i.test(e.key)){typeLetter(e.key.toUpperCase());e.preventDefault();}
  else if(e.key==='Backspace'){backspace();e.preventDefault();}
  else if(e.key==='Enter'||e.key==='Tab'){nextEntry(e.shiftKey?-1:1);renderXW();e.preventDefault();}
  else if(e.key===' '){X.dir=X.dir==='A'?'D':'A';if(!entryAt(X.cur,X.dir))X.dir=X.dir==='A'?'D':'A';renderXW();e.preventDefault();}
  else if(e.key.startsWith('Arrow')){const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-5,ArrowDown:5}[e.key];let j=X.cur+d;
    while(j>=0&&j<25&&sol(j)==='#'&&!(Math.abs(d)===1&&Math.floor(j/5)!==Math.floor(X.cur/5)))j+=d; if(j>=0&&j<25&&sol(j)!=='#'&&!(Math.abs(d)===1&&Math.floor(j/5)!==Math.floor(X.cur/5))){X.cur=j;X.dir=Math.abs(d)===1?'A':'D';}renderXW();e.preventDefault();}
});

/* ---------- Solved screen (shared by games) ---------- */
(function star(){const pts=[];for(let i=0;i<24;i++){const r=i%2?78:96,a=Math.PI*2*i/24-Math.PI/2;pts.push((100+r*Math.cos(a)).toFixed(1)+','+(100+r*Math.sin(a)).toFixed(1));}$('c-star').setAttribute('points',pts.join(' '));
  document.querySelectorAll('.starpoly').forEach(p=>p.setAttribute('points',pts.join(' ')));})();
const FEELINGS=['Calm','Tired','Excited','Anxious'];
function renderChips(){
  $('c-chips').innerHTML=FEELINGS.map(f=>`<button class="chip tap ${S.feeling===f?'on':''}" data-f="${f}" aria-pressed="${S.feeling===f}">${f}</button>`).join('')+
    (FEELINGS.includes(S.feeling)||!S.feeling?`<button class="chip dash tap" id="c-custom">+ Your own</button>`:`<button class="chip on tap" data-f="${esc(S.feeling)}">${esc(S.feeling)}</button>`);
}
$('c-chips').addEventListener('click',e=>{
  const c=e.target.closest('[data-f]');
  if(c){S.feeling=S.feeling===c.dataset.f?null:c.dataset.f;renderChips();save();return;}
  const cu=e.target.closest('#c-custom');
  if(cu&&!cu.querySelector('input')){const sp=document.createElement('span');sp.className='chip dash';sp.innerHTML='<input maxlength="14" placeholder="Type it" aria-label="How you feel">';cu.replaceWith(sp);const inp=sp.querySelector('input');inp.focus();
    let fin=false;const done=()=>{if(fin)return;fin=true;const v=clean(inp.value,14);if(v)S.feeling=v.charAt(0).toUpperCase()+v.slice(1);renderChips();save();};
    inp.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key==='Enter')done();}); inp.addEventListener('blur',done);}
});
let afterSolved='today', lastGid=null;
function showSolved(title,secs,timeText,gid){
  lastGid=gid;
  $('m4').querySelector('h1').textContent=title;
  $('c-time').textContent=timeText||fmt(secs); $('c-time').style.fontSize=(timeText&&timeText.length>5)?'30px':'';
  const n=doneCount(), K=ON().length; $('c-sub').textContent=n+' of '+K+' done.'+(n===K?' That’s everything for today.':'');
  $('b-backgames').textContent=n===K?'See how you did':'Back to today’s games';
  afterSolved=n===K?'g5':'today';
  renderGameLB(gid); show('m4');
  const b=$('c-badge'); anim(b,'go'); if(!reduce) setTimeout(()=>confetti(b),120);
}
$('b-backgames').onclick=()=>show(afterSolved);
function confetti(from){
  const ph=$('phone').getBoundingClientRect(), r=from.getBoundingClientRect(), sc=ph.width/$('phone').offsetWidth||1;
  const cx=(r.left+r.width/2-ph.left)/sc, cy=(r.top+r.height/2-ph.top)/sc;
  const cols=['#f0508a','#9b7bff','#3bc9a0','#ffc531','#ff5b1f'];
  const n=12+Math.floor(Math.random()*5);
  for(let i=0;i<n;i++){const d=document.createElement('div');d.className='confetti';d.style.background=cols[i%5];d.style.left=cx+'px';d.style.top=cy+'px';
    $('phone').appendChild(d);
    const a=Math.random()*Math.PI*2, v=110+Math.random()*90, dx=Math.cos(a)*v, dy=Math.sin(a)*v-60, rot=(Math.random()*720-360);
    d.animate([{transform:'translate(-50%,-50%) rotate(0)',opacity:1},{transform:`translate(${dx}px,${dy}px) rotate(${rot/2}deg)`,opacity:1,offset:.45},
      {transform:`translate(${dx*1.2}px,${dy+220}px) rotate(${rot}deg)`,opacity:0}],{duration:900,easing:'cubic-bezier(.2,.6,.4,1)'}).onfinish=()=>d.remove();}
}
function countUp(el,to,fmtFn=String,ms=500){ if(reduce){el.textContent=fmtFn(to);return;} const t0=performance.now();
  (function f(t){const p=Math.min(1,(t-t0)/ms);el.textContent=fmtFn(Math.round(to*(1-Math.pow(1-p,3))));if(p<1)requestAnimationFrame(f);})(t0);}

/* ---------- M6 Start your day ---------- */
let HAB_ALL=['Drink water','Open curtains','Stretch','Make the bed']; let habOn=new Set(['Drink water','Open curtains','Stretch']);
const HAB_LONG={'Drink water':'Drink a glass of water','Open curtains':'Open the curtains','Stretch':'Stretch for one minute','Make the bed':'Make the bed'};
const HABITS=()=>HAB_ALL.filter(h=>habOn.has(h)).map(h=>HAB_LONG[h]||h);
function renderHabits(){
  const H=HABITS(); while(S.habits.length<H.length) S.habits.push(false);
  $('w-habits').innerHTML=H.map((h,i)=>`<button class="habit ${S.habits[i]?'on':''}" data-h="${i}" aria-pressed="${!!S.habits[i]}"><span class="bx"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#24123a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>${esc(h)}</button>`).join('');
  $('w-habits').parentElement.hidden=!H.length;
}
$('w-habits').addEventListener('click',e=>{const h=e.target.closest('[data-h]');if(!h)return;const i=+h.dataset.h;S.habits[i]=!S.habits[i];h.classList.toggle('on',S.habits[i]);h.setAttribute('aria-pressed',S.habits[i]);save();});
let appsOn=new Set(['Instagram']);
SCREEN_HOOKS.m6=()=>{
  const n=doneCount(), ts=GAMES.filter(g=>g.id!=='bird'&&S.done[g.id]).map(g=>S.times[g.id]), fast=ts.length?Math.min(...ts):0;
  $('w-gl').textContent=n===1?'game':'games';
  countUp($('w-games'),n); countUp($('w-streak'),streak());
  if(fast) countUp($('w-fast'),fast,fmt); else $('w-fast').textContent='–';
  const app=[...appsOn][0];
  anim($('w-card'),'go'); renderHabits(); renderChips(); renderWeather();
  $('m6-sub').textContent=n?(app?app+' can wait. You started with a puzzle, not a scroll.':'You started with a puzzle, not a scroll.'):'No games today, and that’s fine.';
  $('m6-feel-note').textContent=TEAM?'Your team can see':'Just for you';
};
$('b-startday').onclick=()=>{ S.started=true; save(); toast('Have a good one, '+NAME+'.'); setTimeout(()=>show('today'),700); };

/* ---------- Weather (only after you tap, uses your location once a day) ---------- */
const WX={0:['Clear sky','☀️'],1:['Mostly clear','🌤️'],2:['Partly cloudy','⛅'],3:['Cloudy','☁️'],45:['Foggy','🌫️'],48:['Foggy','🌫️'],51:['Light drizzle','🌦️'],53:['Drizzle','🌦️'],55:['Heavy drizzle','🌧️'],56:['Freezing drizzle','🌧️'],57:['Freezing drizzle','🌧️'],
  61:['Light rain','🌦️'],63:['Rain','🌧️'],65:['Heavy rain','🌧️'],66:['Freezing rain','🌧️'],67:['Freezing rain','🌧️'],71:['Light snow','🌨️'],73:['Snow','🌨️'],75:['Heavy snow','❄️'],77:['Snow grains','🌨️'],
  80:['Showers','🌦️'],81:['Showers','🌧️'],82:['Heavy showers','🌧️'],85:['Snow showers','🌨️'],86:['Snow showers','🌨️'],95:['Thunderstorms','⛈️'],96:['Thunderstorms','⛈️'],99:['Thunderstorms','⛈️']};
function wxTip(w){ const rain=w.rain>=50||[51,53,55,61,63,65,80,81,82,95,96,99].includes(w.code), cold=w.max<=8, hot=w.max>=24;
  return rain?'Take a brolly.':cold?'Wrap up warm.':hot?'Water bottle and sun cream.':w.code<=2?'A good day to get outside.':'Nice and simple today.'; }
function renderWeather(){
  const el=$('m6-weather'), w=store.get('daybreak-weather',null);
  if(w&&w.day===TODAY){ const [label,ic]=WX[w.code]||['Weather','🌡️'];
    el.innerHTML=`<span class="wxic" aria-hidden="true">${ic}</span><div><b>${Math.round(w.now)}°C now, ${label.toLowerCase()}, up to ${Math.round(w.max)}°C</b><span>${w.rain>=30?w.rain+'% chance of rain. ':''}${wxTip(w)}</span></div>`; return; }
  el.innerHTML=`<span class="wxic" aria-hidden="true">🌤️</span><div style="flex:1"><b>Today’s weather</b><span>Uses your location, only on this phone</span></div><button class="wxbtn tap" id="wx-go">Show</button>`;
  if(store.get('daybreak-weather-ok',false)) getWeather();
}
$('m6-weather').addEventListener('click',e=>{ if(e.target.closest('#wx-go')) getWeather(true); });
function getWeather(ask){
  if(!navigator.geolocation){ if(ask) toast('Location isn’t available here'); return; }
  if(ask) $('wx-go')&&($('wx-go').textContent='…');
  navigator.geolocation.getCurrentPosition(async pos=>{
    try{ const {latitude:la,longitude:lo}=pos.coords;
      const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la.toFixed(2)}&longitude=${lo.toFixed(2)}&current=temperature_2m,weather_code&daily=temperature_2m_max,precipitation_probability_max&timezone=auto&forecast_days=1`);
      const j=await r.json();
      store.set('daybreak-weather',{day:TODAY,now:j.current.temperature_2m,code:j.current.weather_code,max:j.daily.temperature_2m_max[0],rain:j.daily.precipitation_probability_max[0]||0});
      store.set('daybreak-weather-ok',true); if(current==='m6') renderWeather();
    }catch(e){ if(ask) toast('Couldn’t get the weather right now'); if(current==='m6') renderWeather(); }
  },()=>{ store.set('daybreak-weather-ok',false); if(ask) toast('No problem, weather stays off'); if(current==='m6') renderWeather(); },{maximumAge:36e5,timeout:10000});
}

/* ---------- Games shared ---------- */
let CLK=null; // the running game clock; time spent is saved per game so leaving and coming back carries on, but time away doesn't count
function gameClock(el,id){ S.spent=S.spent||{}; stopTimers(); const t0=Date.now()-(id?S.spent[id]||0:0); CLK={el,id,t0,screen:current};
  const tick=()=>{ const ms=Date.now()-t0; if(id) S.spent[id]=ms; $(el).textContent=fmt(ms/1000); };
  tick(); timers.push(setInterval(tick,250)); return ()=>Math.max(1,Math.round((Date.now()-t0)/1000)); }
let bonusRound=false;
function finishGame(id,title,badge){
  const secs=G.elapsed(); stopTimers();
  if(bonusRound){ bonusRound=false; toast('Bonus solved in '+fmt(secs)+'. Just for fun.'); setTimeout(()=>show('g5'),900); return; }
  S.done[id]=true; S.times[id]=secs; recordHistory(); save();
  setTimeout(()=>showSolved(title,secs,badge,id),650);
}
const G={elapsed:()=>0};
const START={xw:()=>startXW(),sort:()=>startSort(),odd:()=>startOdd(),bird:()=>startBird(),maths:()=>startMaths(),sudo:()=>startSudoku(),ana:()=>startAna()};
// leaving a game part-way: games other than the crossword restart next time (same puzzle)
document.querySelector('#g3 [data-back]').addEventListener('click',()=>{ if(BD&&!BD.over&&BD.best>0){ BD.over=true; S.notes=BD.best; S.done.bird=true; S.times.bird=G.elapsed(); recordHistory(); save(); toast('Birdsong saved: '+BD.best+' notes'); } else if(BD) BD.over=true; },true);

/* ---------- G1 Sunrise Sort ---------- */
const SC=[{c:'#e8384f',s:'<circle cx="9" cy="9" r="4.5" fill="#fff" stroke="#24123a" stroke-width="1.5"/>'},
  {c:'#ffc531',s:'<rect x="4.5" y="4.5" width="9" height="9" rx="1.5" fill="#24123a"/>'},
  {c:'#3d6cf0',s:'<path d="M9 3v12M3 9h12" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'},
  {c:'#ff8fc0',s:'<path d="M3.5 9h11" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>'},
  {c:'#7d4bd6',s:'<path d="M9 2.5l2 4.3 4.6.5-3.4 3.1 1 4.6L9 12.6 4.8 15l1-4.6L2.4 7.3l4.6-.5z" fill="#fff"/>'},
  {c:'#4bb84b',s:'<path d="M9 3l6 6-6 6-6-6z" fill="#fff" stroke="#24123a" stroke-width="1.2"/>'}];
const sortStart=()=>{ const s=pick(DATA.sort); const j=[]; for(let i=0;i<6;i++) j.push([...s.slice(i*4,i*4+4)].map(Number)); return [...j,[],[]]; };
let SO;
function startSort(){ SO={start:sortStart(),sel:-1,hist:[],moves:0,won:false}; SO.j=SO.start.map(a=>a.slice()); G.elapsed=gameClock('g1-t','sort'); renderSort(); show('g1'); }
function renderSort(){
  $('g1-jars').innerHTML=SO.j.map((jar,i)=>{const full=jar.length===4&&jar.every(x=>x===jar[0]);
    return `<button class="jar${SO.sel===i?' sel':''}${full?' full':''}" data-j="${i}" aria-label="Jar ${i+1}">${jar.map(c=>`<div class="tile" style="background:${SC[c].c}"><svg viewBox="0 0 18 18">${SC[c].s}</svg></div>`).join('')}${'<div class="slot"></div>'.repeat(4-jar.length)}</button>`;}).join('');
  $('g1-moves').textContent=SO.moves;
  $('g1-dots').innerHTML=SC.map(s=>`<i style="background:${s.c}"></i>`).join('');
}
$('g1-jars').addEventListener('click',e=>{
  const el=e.target.closest('.jar'); if(!el||SO.won)return; const i=+el.dataset.j;
  if(SO.sel<0){ if(SO.j[i].length) SO.sel=i; }
  else if(SO.sel===i) SO.sel=-1;
  else{ const a=SO.j[SO.sel],b=SO.j[i];
    if(b.length<4&&(!b.length||b[b.length-1]===a[a.length-1])){ SO.hist.push(SO.j.map(x=>x.slice()));
      const c=a[a.length-1]; let k=0; while(k<a.length&&a[a.length-1-k]===c) k++; k=Math.min(k,4-b.length);
      for(let t=0;t<k;t++) b.push(a.pop()); SO.moves++; SO.sel=-1; }
    else { SO.sel=b.length?i:-1; anim(el,'shake'); } }
  renderSort();
  if(SO.j.every(x=>!x.length||(x.length===4&&x.every(y=>y===x[0])))){ SO.won=true; finishGame('sort','Sunrise sorted!'); }
});
$('g1-undo').onclick=()=>{ if(SO.won||!SO.hist.length)return; SO.j=SO.hist.pop(); SO.moves++; SO.sel=-1; renderSort(); };
$('g1-restart').onclick=()=>{ if(SO.won)return; SO.j=SO.start.map(a=>a.slice()); SO.hist=[]; SO.moves=0; SO.sel=-1; renderSort(); };

/* ---------- G2 Odd One Out ---------- */
function face({side='R',fill='#9b7bff',dx=-6,dy=-5,dr=2.3,rot=0}={}){
  const half=side==='R'?'M20 4a16 16 0 0 1 0 32z':'M20 4a16 16 0 0 0 0 32z';
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(${rot} 20 20)"><circle cx="20" cy="20" r="16" fill="#fff" stroke="#24123a" stroke-width="2"/><path d="${half}" fill="${fill}" stroke="#24123a" stroke-width="2"/><path d="M20 4v32" stroke="#24123a" stroke-width="2"/><circle cx="${20+dx}" cy="${20+dy}" r="${dr}" fill="#24123a"/></g></svg>`;
}
/* Each day picks a colour and one difference per round from a pool. Rounds get subtler and grids get bigger. */
const ODD_COL=[['#9b7bff','#b7a1ff'],['#ff5b1f','#ff8a5c'],['#3bc9a0','#79dcbf'],['#f0508a','#f585ae'],['#3d6cf0','#7593f4']];
const ODD_POOL=[[{n:4,k:'fill'},{n:4,k:'side'}],[{n:5,odd:{dx:-3}},{n:5,odd:{dy:-1}},{n:5,odd:{dr:3.4}}],[{n:5,odd:{rot:14}},{n:5,odd:{rot:-14}},{n:5,odd:{dx:-3,dy:-3}}],
  [{n:6,odd:{dr:1.6}},{n:6,odd:{rot:9}},{n:6,odd:{dx:-4}}],[{n:6,odd:{dy:-2,dx:-5}},{n:6,odd:{rot:-7}},{n:6,odd:{dr:2.9}}]];
let OD;
function oddRounds(){ const r=dayRand('oddset'), col=ODD_COL[Math.floor(r()*ODD_COL.length)];
  return ODD_POOL.map(p=>{ const c=p[Math.floor(r()*p.length)]; const base={fill:col[0]};
    const odd=c.k==='fill'?{fill:col[1]}:c.k==='side'?{fill:col[0],side:'L'}:{...base,...c.odd}; return {n:c.n,base,odd}; }); }
function startOdd(){ OD={r:0,won:false,pen:0,R:oddRounds()}; const base=gameClock('g2-t','odd'); OD.pen=S.oddPen||0; G.elapsed=()=>base()+OD.pen; renderOdd(); show('g2'); }
function renderOdd(){
  const R=OD.R[OD.r]; OD.at=Math.floor(dayRand('odd'+OD.r)()*R.n*R.n);
  $('g2-r').innerHTML=`<span>Round ${OD.r+1} of 5</span>`+OD.R.map((_,i)=>`<i style="${i<=OD.r?'background:var(--violet)':''}"></i>`).join('');
  $('g2-grid').style.gridTemplateColumns=`repeat(${R.n},1fr)`;
  $('g2-grid').style.gap=R.n>5?'7px':'10px';
  $('g2-grid').innerHTML=Array.from({length:R.n*R.n},(_,i)=>`<button class="otile tap" data-o="${i}" aria-label="Tile ${i+1}">${face(i===OD.at?R.odd:R.base)}</button>`).join('');
}
$('g2-grid').addEventListener('click',e=>{const t=e.target.closest('.otile'); if(!t||OD.won||OD.busy)return;
  if(+t.dataset.o===OD.at){ t.classList.add('hit'); OD.r++;
    if(OD.r>=5){ OD.won=true; finishGame('odd','Spotted them all!'); } else { OD.busy=true; setTimeout(()=>{OD.busy=false;renderOdd();},280); } }
  else { anim(t,'shake'); OD.pen+=3; S.oddPen=OD.pen; save(); toast('+3 seconds'); } });

/* ---------- G3 Birdsong ---------- */
const BIRDS=[{n:'Robin',c:'var(--sun)',f:523.25},{n:'Finch',c:'var(--pink)',f:659.25},{n:'Wren',c:'var(--mint)',f:783.99},{n:'Lark',c:'var(--violet)',f:1046.5}];
const birdSvg='<svg viewBox="0 0 52 52" fill="none" stroke="#24123a" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M8 30c0-11 8-19 18-19s16 7 16 15c0 10-8 17-18 17-9 0-16-5-16-13z" fill="#fff"/><path d="M42 22l7 3-7 3" fill="#fff"/><circle cx="33" cy="22" r="2" fill="#24123a" stroke="none"/><path d="M14 30c4 0 9 3 11 9"/></svg>';
let BD=null; const BIRD_START=3, BIRD_MAX=8, BIRD_ROUNDS=BIRD_MAX-BIRD_START+1;
function tone(f,ms=380){ try{ const a=ctx(), o=a.createOscillator(),g=a.createGain(),t=a.currentTime; o.type='triangle'; o.frequency.setValueAtTime(f,t); o.frequency.linearRampToValueAtTime(f*1.06,t+ms/2000);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.2,t+.02); g.gain.exponentialRampToValueAtTime(.001,t+ms/1000); o.connect(g).connect(a.destination); o.start(t); o.stop(t+ms/1000+.05);}catch(e){} }
function lightBird(i,ms=420){ const el=$('g3-birds').children[i]; el.classList.add('lit'); tone(BIRDS[i].f,ms); setTimeout(()=>el.classList.remove('lit'),ms); }
function startBird(){
  ctx();
  BD={seq:[],pos:0,round:0,len:0,best:0,over:false}; const rnd=dayRand('bird');
  const four=[0,1,2,3]; for(let i=3;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [four[i],four[j]]=[four[j],four[i]]; } BD.seq=four;
  while(BD.seq.length<BIRD_MAX){ let b; do b=Math.floor(rnd()*4); while(b===BD.seq[BD.seq.length-1]); BD.seq.push(b); }
  $('g3-birds').innerHTML=BIRDS.map((b,i)=>`<button class="bird" data-b="${i}" style="background:${b.c}">${birdSvg}${b.n}</button>`).join('');
  G.elapsed=gameClock('g3-t','bird'); show('g3'); const me=BD; setTimeout(()=>{ if(BD===me) nextBirdRound(); },450);
}
function birdRounds(){ $('g3-r').innerHTML=`<span>Round ${BD.round} of ${BIRD_ROUNDS}</span>`+[...Array(BIRD_ROUNDS).keys()].map(i=>`<i style="${i<BD.round-1||(i===BD.round-1&&BD.pos===BD.len)?'background:var(--mint)':''}"></i>`).join(''); }
function nextBirdRound(){
  if(BD.over||current!=='g3')return; BD.round++; BD.len=BIRD_START+BD.round-1; BD.pos=0; birdRounds();
  $('g3-birds').classList.add('wait'); $('g3-s').textContent='Listen…';
  const gap=Math.max(260,430-BD.round*30), ms=Math.max(200,300-BD.round*18), me=BD;
  BD.seq.slice(0,BD.len).forEach((b,k)=>setTimeout(()=>{ if(BD===me&&!me.over) lightBird(b,ms); },k*gap+120));
  setTimeout(()=>{ if(BD!==me||me.over)return; $('g3-birds').classList.remove('wait'); $('g3-s').textContent=`Your turn: tap ${BD.len} birds`; },(BD.len-1)*gap+ms+140);
}
$('g3-birds').addEventListener('click',e=>{ const b=e.target.closest('.bird'); if(!b||!BD||BD.over||!BD.round||$('g3-birds').classList.contains('wait'))return; const i=+b.dataset.b; lightBird(i,200);
  if(i!==BD.seq[BD.pos]){ BD.over=true; anim(b,'shake'); const best=BD.best; S.notes=best; $('g3-s').textContent='Oops, wrong bird. Longest song: '+best+' notes';
    finishGame('bird','Song over!',best+(best===1?' note':' notes')); return; }
  BD.pos++; birdRounds();
  const left=BD.len-BD.pos; $('g3-s').textContent=left?`Your turn: tap ${left} more bird${left>1?'s':''}`:'Lovely!';
  if(!left){ BD.best=BD.len; if(BD.len>=BIRD_MAX){ BD.over=true; S.notes=BIRD_MAX; $('g3-s').textContent='Perfect song!'; finishGame('bird','Perfect song!',BIRD_MAX+' notes'); }
    else { $('g3-birds').classList.add('wait'); const me=BD; setTimeout(()=>{ if(BD===me) nextBirdRound(); },450); } }
});

/* ---------- G4 Quick Maths ---------- */
const mathsToday=(off=0)=>{ const m=pick(DATA.maths,off); return {tiles:m[0],target:m[1]}; };
const OPS={'+':(a,b)=>a+b,'−':(a,b)=>a-b,'×':(a,b)=>a*b,'÷':(a,b)=>b&&a%b===0?a/b:null};
let QM;
function startMaths(p=mathsToday()){ QM={p,tiles:p.tiles.map(v=>({v,used:false})),steps:[],a:null,op:null,won:false}; $('g4-target').textContent=p.target; G.elapsed=gameClock('g4-t',bonusRound?null:'maths'); renderMaths(); show('g4'); }
function renderMaths(newIdx){
  $('g4-tiles').innerHTML=QM.tiles.map((t,i)=>`<button class="qt tap${t.used?' used':''}${QM.a===i?' sel':''}${newIdx===i?' new':''}" data-t="${i}"${t.used?' disabled':''}>${t.v}</button>`).join('');
  $('g4-ops').innerHTML=Object.keys(OPS).map(o=>`<button class="qop tap${QM.op===o?' sel':''}" data-op="${o}" aria-label="${{'+':'plus','−':'minus','×':'times','÷':'divide'}[o]}">${o}</button>`).join('');
  let h=QM.steps.map(s=>`<div class="ln">${s.a} ${s.op} ${s.b} = ${s.r}</div>`).join('');
  if(QM.a!==null) h+=`<div class="ln">${QM.tiles[QM.a].v} ${QM.op||''} <span class="pend"></span></div>`;
  const last=QM.steps.length?QM.steps[QM.steps.length-1].r:null;
  if(last!==null&&!QM.won) h+=`<div class="togo">${Math.abs(QM.p.target-last)} to go</div>`;
  if(!QM.steps.length&&QM.a===null) h+='<div class="mute" style="margin-top:6px;font-size:14px">Tap a tile, a sign, then another tile. New tiles appear as you go.</div>';
  $('g4-work').innerHTML=h;
}
$('g4-tiles').addEventListener('click',e=>{ const t=e.target.closest('.qt'); if(!t||QM.won)return; const i=+t.dataset.t;
  if(QM.a===null||QM.op===null){ QM.a=QM.a===i?null:i; renderMaths(); return; }
  if(i===QM.a)return;
  const A=QM.tiles[QM.a].v,B=QM.tiles[i].v,r=OPS[QM.op](A,B);
  if(r===null||r<=0){ toast(QM.op==='÷'?'That doesn’t divide evenly':'Keep it above zero'); return; }
  QM.tiles[QM.a].used=true; QM.tiles[i].used=true; QM.tiles.push({v:r,used:false,from:[QM.a,i]});
  QM.steps.push({a:A,op:QM.op,b:B,r}); QM.a=null; QM.op=null; renderMaths(QM.tiles.length-1);
  if(r===QM.p.target){ QM.won=true; if(!bonusRound) S.mathsOff=0; renderMaths(); finishGame('maths','Bang on '+QM.p.target+'!'); }
});
$('g4-ops').addEventListener('click',e=>{ const o=e.target.closest('.qop'); if(!o||QM.won)return; if(QM.a===null){ toast('Pick a tile first'); return; } QM.op=o.dataset.op; renderMaths(); });
$('g4-undo').onclick=()=>{ if(QM.won)return; if(QM.a!==null){QM.a=null;QM.op=null;renderMaths();return;} if(!QM.steps.length)return;
  const t=QM.tiles.pop(); t.from.forEach(i=>QM.tiles[i].used=false); QM.steps.pop(); renderMaths(); };
$('g4-reset').onclick=()=>{ if(QM.won)return; QM.tiles=QM.p.tiles.map(v=>({v,used:false})); QM.steps=[]; QM.a=null; QM.op=null; renderMaths(); };
$('g4-check').onclick=()=>{ if(QM.won)return;
  const free=QM.tiles.filter(t=>!t.used).map(t=>t.v); if(!free.length) return;
  const T=QM.p.target, best=free.reduce((a,b)=>Math.abs(T-b)<Math.abs(T-a)?b:a), off=Math.abs(T-best);
  QM.won=true; if(!bonusRound) S.mathsOff=off; renderMaths();
  finishGame('maths',off?'Submitted '+best:'Bang on '+T+'!',off?off+' off':null); };

/* ---------- G5 All done ---------- */
SCREEN_HOOKS.g5=()=>{
  const av=document.querySelector('#g5 .rankcard .av'); av.className='av pet'; av.innerHTML=myPetSVG();
  const rk=myRank();
  if(rk){ $('g5-rank').textContent=rk.head; $('g5-rank2').textContent=rk.sub; }
  else if(TEAM){ $('g5-rank').textContent='Crossword not played yet'; $('g5-rank2').textContent='Play it to join today’s ranking'; }
  else { $('g5-rank').textContent='Play with friends'; $('g5-rank2').textContent='Make a team to race the same puzzles'; }
  $('g5-n').textContent=doneCount()+'/'+ON().length;
  const total=GAMES.filter(g=>S.done[g.id]).reduce((a,g)=>a+(S.times[g.id]||0),0);
  countUp($('g5-total'),total,fmt); if(S.done.xw) countUp($('g5-xw'),S.times.xw,fmt); else $('g5-xw').textContent='–';
  $('g5-streak').textContent=streak();
  const b=$('g5-badge'); anim(b,'go'); if(!reduce) setTimeout(()=>confetti(b),120);
};
document.querySelector('#g5 .rankcard').addEventListener('click',()=>{ if(!TEAM) show('s3'); });
$('g5-share').onclick=shareResults;
$('g5-bonus').onclick=()=>{ bonusRound=true; startMaths(mathsToday(370)); };

/* ---------- Word of the day ---------- */
function quizFor(){ // yesterday's word, with three other words from the list
  const y=pick(DATA.words,-1), r=dayRand('quiz'), others=DATA.words.filter(w=>w[0]!==y[0]);
  const opts=[y[0]]; while(opts.length<4){ const w=others[Math.floor(r()*others.length)][0]; if(!opts.includes(w)) opts.push(w); }
  for(let i=3;i>0;i--){ const j=Math.floor(r()*(i+1)); [opts[i],opts[j]]=[opts[j],opts[i]]; }
  return {y,opts}; }
function renderWotd(){
  const W=WORD(), {y,opts}=quizFor(), m=y[3].replace(/\.$/,'').toLowerCase();
  $('w-pos').textContent=W[1]; $('w-word').textContent=W[0]; $('w-pron').textContent=W[2]; $('w-mean').textContent=W[3]; $('w-ex').textContent='“'+W[4]+'”';
  $('w-date').textContent=new Date().toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}).replace(',','');
  $('w-quiz').classList.toggle('right',S.quiz);
  $('w-qh').textContent=S.quiz?'Nice memory!':'Yesterday’s word?';
  $('w-qp').textContent=S.quiz?y[0][0].toUpperCase()+y[0].slice(1)+': '+y[3]:'Which word means “'+m+'”?';
  $('w-opts').innerHTML=opts.map(o=>`<button class="opt tap${S.quiz&&o===y[0]?' right':''}" data-w="${esc(o)}">${S.quiz&&o===y[0]?'✓ ':''}${esc(o)}</button>`).join('');
}
SCREEN_HOOKS.m2a=()=>{ $('w-quiz').hidden=puzNo()<=1; renderWotd(); };
$('w-opts').addEventListener('click',e=>{const o=e.target.closest('.opt'); if(!o||S.quiz)return; const {y}=quizFor();
  if(o.dataset.w===y[0]){ S.quiz=true; save(); renderWotd(); anim($('w-opts').querySelector('.right'),'pop'); }
  else { o.classList.add('wrong'); anim(o,'shake'); }});
$('w-say').onclick=()=>{ try{ const u=new SpeechSynthesisUtterance(WORD()[0]); u.lang='en-GB'; u.rate=.85; speechSynthesis.cancel(); speechSynthesis.speak(u);}catch(e){toast(WORD()[2]);} };
const wotdDone=()=>{ S.wotd=true; save(); show('today'); };
$('w-done').onclick=wotdDone; $('w-back').onclick=wotdDone;

/* ---------- Team (live through ntfy.sh, one private topic per team) ---------- */
const LIVE_ID=(()=>{ let id=store.get('daybreak-live-id',null); if(!id){ id=rid(10); store.set('daybreak-live-id',id);} return id; })();
function rid(n){ const a='abcdefghijkmnpqrstuvwxyz23456789'; let s=''; const r=new Uint8Array(n); (window.crypto||{}).getRandomValues?crypto.getRandomValues(r):r.forEach((_,i)=>r[i]=Math.random()*256); r.forEach(x=>s+=a[x%a.length]); return s; }
let MEMBERS=store.get('daybreak-members',{}); // id -> {n,c,m,day,wake,res,hist,t}
let NUDGES_SEEN=store.get('daybreak-nudges',[]);
let liveReady=false, NUDGED=[];
const teamURL=()=>TEAM?SITE+'?join='+TEAM.code+'&team='+encodeURIComponent(TEAM.name):SITE;
const topicURL=()=>'https://ntfy.sh/daybreak-t-'+TEAM.code;
/* mates for today: everyone else in the team; "up" = opened Daybreak today */
function mates(){ return Object.entries(MEMBERS).filter(([id])=>id!==LIVE_ID).map(([id,m])=>{ const up=m.day===TODAY, r=up?(m.res||{}):{};
  const o={id,n:m.n,c:m.c,g:m.g||['xw','sort','odd','bird','maths'],a:m.a?(up||!m.a.l?m.a:{...m.a,md:'sleepy'}):null,m:up?m.m:null,wake:up?m.wake:null,up,hist:m.hist||{}}; GAMES.forEach(g=>o[g.id]=r[g.id]??null); return o; }); }
const upMates=()=>mates().filter(m=>m.up).sort((a,b)=>a.wake-b.wake);
function whoIsUp(){
  const card=$('t-up');
  if(!TEAM){ card.innerHTML=`<div class="wu-hd"><b>Mornings are better together</b></div><p class="tup-note">Make a team, send the link, and see who’s up each morning.</p><button class="btn ghost tap" data-goto="s3" style="min-height:46px;font-size:16px">Play with friends</button>`; return; }
  const all=mates(), up=upMates(), asleep=all.filter(m=>!m.up);
  const chip=(m,cls,sub)=>`<div class="mate ${cls}">${avHTML(m,'<i></i>')}<b>${esc(m.n)}</b><small>${sub}</small></div>`;
  let h=`<div class="wu-hd"><b>Who’s up</b><small>${esc(TEAM.name)}</small></div>`;
  if(!liveReady&&!all.length){ card.innerHTML=h+'<p class="tup-note" style="padding:8px 0">Checking who’s up…</p>'; return; }
  const before=up.filter(m=>m.wake<=S.openedAt), after=up.filter(m=>m.wake>S.openedAt);
  h+=`<div class="tup-row">${before.map(m=>chip(m,'',clock(m.wake))).join('')}${chip({n:NAME,c:SWATCH[myColor],me:true},'me',clock(S.openedAt))}${after.map(m=>chip(m,'',clock(m.wake))).join('')}${asleep.map(m=>chip(m,'asleep','zzz')).join('')}</div>`;
  if(!all.length) h+=`<p class="tup-note">Just you so far. <button class="linkish" data-invite>Invite friends</button></p>`;
  else if(before.length){ const xw=up.filter(m=>m.xw).length; h+=`<p class="tup-note"><b>${esc(before[0].n)}</b> was up first at ${clock(before[0].wake)}. ${xw?xw+(xw===1?' has':' have')+' done the crossword.':'No crosswords yet.'}</p>`; }
  else h+=`<p class="tup-note"><span class="first">☀ You’re the first one up</span></p>`;
  card.innerHTML=h;
}
$('t-up').addEventListener('click',e=>{ if(e.target.closest('[data-invite]')) shareInvite(); });
async function shareInvite(){ if(!TEAM) return show('s3'); await shareText(`Join ${TEAM.name} on Daybreak: a mini crossword and six quick games each morning, before the feed.`,'Join my Daybreak team',teamURL()); }
function livePush(){ if(wiping||!TEAM||!store.get('daybreak-setup-v4',false)) return;
  const res={}; GAMES.forEach(g=>{ const v=myVal(g.id); if(v!=null) res[g.id]=v; });
  const hist={}; for(let i=0;i<7;i++){ const k=keyAgo(i); if(HIST[k]) hist[k]=HIST[k]; }
  const body=JSON.stringify({v:2,t:'state',id:LIVE_ID,n:NAME.slice(0,16),c:SWATCH[myColor],a:myPet(),g:ON().map(g=>g.id),m:S.feeling||null,day:TODAY,wake:S.openedAt,res,hist,team:TEAM.named?TEAM.name:null});
  if(body===livePush.last&&Date.now()-(livePush.at||0)<2*36e5) return; livePush.last=body; livePush.at=Date.now();
  fetch(topicURL(),{method:'POST',body,keepalive:true}).catch(()=>{ livePush.last=''; });
}
let liveT=null; function liveSoon(){ clearTimeout(liveT); liveT=setTimeout(livePush,1000); }
const okNum=v=>typeof v==='number'&&isFinite(v)&&v>=0?v:null;
function cleanRes(r){ const o={}; if(r&&typeof r==='object') GAMES.forEach(g=>{ const v=okNum(r[g.id]); if(v!=null) o[g.id]=v; }); return o; }
let pullBackoff=0;
async function livePull(){ if(!TEAM){ liveReady=true; return; } if(Date.now()<pullBackoff){ liveReady=true; return; } const code=TEAM.code;
  try{ const ac=new AbortController(); const to=setTimeout(()=>ac.abort(),6000);
    const r=await fetch(topicURL()+'/json?poll=1&since=12h',{signal:ac.signal}); clearTimeout(to); if(r.status===429){ pullBackoff=Date.now()+5*60000; return; } if(!r.ok||!TEAM||TEAM.code!==code) return;
    (await r.text()).split('\n').forEach(l=>{ try{ const ev=JSON.parse(l); if(ev.event!=='message') return; const d=JSON.parse(ev.message); if(!d||typeof d.id!=='string') return;
      if(d.t==='nudge'){ if(d.to===LIVE_ID&&d.day===TODAY&&!NUDGES_SEEN.includes(ev.id)){ NUDGES_SEEN.push(ev.id); NUDGES_SEEN=NUDGES_SEEN.slice(-50); store.set('daybreak-nudges',NUDGES_SEEN); setTimeout(()=>toast('☀ '+clean(d.from,16)+' nudged you. Morning!'),600); } return; }
      if(d.t==='quiz'){ if(d.id!==LIVE_ID&&/^[a-z0-9]{6}$/.test(d.code||'')&&ev.time>Date.now()/1000-1800&&(!QZ_INVITE||ev.time>QZ_INVITE.at)){ QZ_INVITE={code:d.code,from:clean(d.from,16)||'A friend',at:ev.time};
        if(!NUDGES_SEEN.includes(ev.id)){ NUDGES_SEEN.push(ev.id); NUDGES_SEEN=NUDGES_SEEN.slice(-50); store.set('daybreak-nudges',NUDGES_SEEN); setTimeout(()=>toast('⚡ '+QZ_INVITE.from+' opened a quiz room'),600); } } return; }
      if(d.t!=='state'||d.id===LIVE_ID||typeof d.n!=='string') return;
      const old=MEMBERS[d.id]; if(old&&old.t>ev.time) return;
      const hist={}; if(d.hist&&typeof d.hist==='object') for(const [k,v] of Object.entries(d.hist)) if(/^\d{4}-\d\d-\d\d$/.test(k)) hist[k]=cleanRes(v);
      MEMBERS[d.id]={n:clean(d.n,16)||'Player',c:SWATCH.includes(d.c)?d.c:'var(--violet)',a:cleanPet(d.a),g:Array.isArray(d.g)?d.g.filter(id=>GAME_NAME[id]):null,m:typeof d.m==='string'?clean(d.m,14):null,day:typeof d.day==='string'?d.day:'',
        wake:okNum(d.wake)||0,res:cleanRes(d.res),hist:{...(old&&old.hist||{}),...hist},t:ev.time};
      if(!TEAM.named&&typeof d.team==='string'&&clean(d.team,24)){ TEAM.name=clean(d.team,24); TEAM.named=true; store.set('daybreak-team',TEAM); }
    }catch(e){} });
    // forget people not seen for 3 weeks
    const cutoff=Date.now()/1000-21*86400; for(const [id,m] of Object.entries(MEMBERS)) if(m.t<cutoff) delete MEMBERS[id];
    store.set('daybreak-members',MEMBERS);
  }catch(e){} finally{ liveReady=true; liveRerender(); } }
function liveRerender(){ if(current==='l1') renderLB(); else if(current==='today'){ whoIsUp(); const tq=$('t-quiz'); if(tq) tq.innerHTML=quizCardHTML(); } else if(current==='m4'&&lastGid) renderGameLB(lastGid); else if(current==='s3') renderS3(); }
function sendNudge(m){ if(!TEAM) return; fetch(topicURL(),{method:'POST',body:JSON.stringify({v:2,t:'nudge',id:LIVE_ID,from:NAME,to:m.id,day:TODAY})}).catch(()=>{}); }
function joinTeam(code,name){ TEAM={code,name:clean(name,24)||'My team',named:!!clean(name,24)}; MEMBERS={}; liveReady=false; store.set('daybreak-team',TEAM); store.set('daybreak-members',MEMBERS); livePush.last=''; livePush(); livePull(); }
function leaveTeam(){ TEAM=null; MEMBERS={}; store.del('daybreak-team'); store.set('daybreak-members',{}); }

/* ---------- Leaderboard ---------- */
let lbSeg='overall', lbPer='today';
const ord=n=>n+(['th','st','nd','rd'][(n%100>10&&n%100<14)?0:n%10]||'th');
const me_=()=>({id:LIVE_ID,n:NAME,c:SWATCH[myColor],me:true,m:S.feeling||null,up:true,hist:HIST});
function todayRank(id){
  const mine=myVal(id);
  const all=[...mates().filter(m=>m.up&&m[id]!=null).map(m=>({...m,v:m[id]})),...(mine!=null?[{...me_(),v:mine}]:[])];
  return all.sort((a,b)=>id==='bird'?b.v-a.v:a.v-b.v); }
function myRank(){ if(!TEAM||!S.done.xw) return null; const all=todayRank('xw'), i=all.findIndex(p=>p.me);
  const head=ord(i+1)+' of '+all.length+' in '+TEAM.name+' today';
  const secs=n=>n+(n===1?' second':' seconds'), gap=i===0&&all[1]?all[1].v-all[0].v:i>0?all[i].v-all[i-1].v:0;
  const sub=all.length===1?'Fastest crossword so far':!gap?'Tied with '+(i===0?all[1]:all[i-1]).n:i===0?secs(gap)+' ahead of '+all[1].n:secs(gap)+' behind '+all[i-1].n;
  return {head,sub}; }
const showV=(id,v)=>id==='bird'?v+(v===1?' note':' notes'):id==='maths'?(v>=10000?Math.floor(v/10000)+' off · '+fmt(v%10000):fmt(v)):fmt(v);
const MEDAL=[['#f7d774','#d9a514','Gold'],['#e9ecf1','#a9b0bb','Silver'],['#f0b98a','#b8743f','Bronze']];
const medal=i=>{ const m=MEDAL[i]; if(!m) return `<span class="md plain">${i+1}</span>`;
  return `<span class="md" role="img" aria-label="${m[2]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 1h4l2 7H9z" fill="#6c7ae0"/><path d="M17 1h-4l-2 7h4z" fill="#ff5b1f"/><circle cx="12" cy="15" r="7.5" fill="${m[0]}" stroke="${m[1]}" stroke-width="1.6"/><circle cx="12" cy="15" r="4.6" fill="none" stroke="${m[1]}" stroke-width=".9" opacity=".7"/><text x="12" y="17.6" text-anchor="middle" font-size="7.5" font-weight="800" fill="${m[1]}" font-family="DM Sans,sans-serif">${i+1}</text></svg></span>`; };
const lbHead=(score,extra='')=>`<div class="lbt-h"><span>Rank</span><span>Player</span>${extra}<span>${score}</span></div>`;
const lbRank=i=>i==null?'<span class="lbt-rk"></span>':`<span class="lbt-rk">${i<3?medal(i):i+1}</span>`;
const lbPlayer=(p,sub='')=>`<span class="lbt-pl">${avHTML(p)}<span class="lbt-nm"><b>${esc(p.n)}${p.me?' <em>you</em>':''}</b>${sub}</span></span>`;
function top3HTML(id,all){
  if(!all.length) return '<div class="lbt"><div class="lbt-empty">Nobody has played yet</div></div>';
  const mi=all.findIndex(p=>p.me), rows=all.slice(0,3).map((p,i)=>[p,i]); if(mi>2) rows.push([all[mi],mi]);
  return `<div class="lbt">${lbHead(id==='bird'?'Notes':id==='maths'?'Score':'Time')}${rows.map(([p,i])=>`<div class="lbt-r${p.me?' me':''}">${lbRank(i)}${lbPlayer(p)}<span class="lbt-sc">${showV(id,p.v)}</span></div>`).join('')}</div>`; }
function renderGameLB(id){
  const el=$('c-lb');
  if(!TEAM){ el.innerHTML=`<div class="hd"><b>Race your friends</b></div><p class="mute" style="font-size:14px;margin:6px 0 10px">Everyone gets the same puzzles. Make a team to see who’s fastest.</p><button class="btn ghost tap" data-goto="s3" style="min-height:44px;font-size:15px">Play with friends</button>`; return; }
  const all=todayRank(id), mi=all.findIndex(p=>p.me);
  el.innerHTML=`<div class="hd"><b>${GAME_NAME[id]}, today</b><small>${mi>=0?'You’re '+ord(mi+1)+' of '+all.length:''}</small></div>${top3HTML(id,all)}`; }
const noTeamLB=()=>`<div class="card invitecta"><b>Play with friends</b><p>Everyone in a team gets the same puzzles. See who’s up, race the crossword and send a nudge to anyone still asleep.</p><button class="btn tap" data-goto="s3">Make or join a team</button></div>`;
function renderLB(){
  document.querySelectorAll('[data-seg]').forEach(b=>b.classList.toggle('on',b.dataset.seg===lbSeg));
  document.querySelectorAll('[data-per]').forEach(b=>b.classList.toggle('on',b.dataset.per===lbPer));
  const GM=GAMES.map(g=>[g.n,g.name,g.color,g.id]);
  $('lb-sub').textContent=TEAM?TEAM.name+', '+(Object.keys(MEMBERS).filter(id=>id!==LIVE_ID).length+1)+' players':'Just you for now';
  $('lb-quiz').innerHTML=quizCardHTML();
  if(lbPer==='week') return renderWeek(GM);
  $('lb-h').textContent=lbSeg==='overall'?'Leaderboard':'By game';
  if(lbSeg==='overall'){
    if(!TEAM){ $('lb-body').innerHTML=noTeamLB(); return; }
    const ids=ON().map(g=>g.id);
    const team=[{...me_(),xw:myVal('xw'),st:doneCount()===ids.length?'done':'up'},...mates().map(m=>({...m,st:!m.up?'asleep':m.g.every(id=>m[id]!=null)?'done':'up'}))];
    const cnt=k=>team.filter(p=>p.st===k).length, oo={done:0,up:1,asleep:2};
    const ranked=team.filter(p=>p.xw!=null).sort((x,y)=>x.xw-y.xw), unranked=team.filter(p=>p.xw==null).sort((a,b)=>oo[a.st]-oo[b.st]);
    const sub=p=>`<span class="lbt-sub"><span class="st st-${p.st}">${{done:'Completed',up:'Awake',asleep:'Not up yet'}[p.st]}</span>${p.st!=='asleep'&&p.m?`<span class="mood">${esc(p.m)}</span>`:''}</span>`;
    const end=p=>p.xw!=null?`<span class="lbt-sc">${fmt(p.xw)}</span>`:p.st==='asleep'?`<span class="lbt-sc"><button class="nudgebtn tap${NUDGED.includes(p.id)?' sent':''}" data-nudge="${esc(p.id)}">${NUDGED.includes(p.id)?'Sent ✓':'Nudge'}</button></span>`:'<span class="lbt-sc mute">–</span>';
    $('lb-body').innerHTML=`<div class="card lbcard"><div class="lbt-title"><b>Mini crossword, today</b><small>${cnt('done')} completed · ${cnt('up')} awake · ${cnt('asleep')} asleep</small></div>
      <div class="lbt">${lbHead('Time')}${ranked.map((p,i)=>`<div class="lbt-r${p.me?' me':''}">${lbRank(i)}${lbPlayer(p,sub(p))}${end(p)}</div>`).join('')}
      ${unranked.map(p=>`<div class="lbt-r${p.me?' me':''} ${p.st}">${lbRank(null)}${lbPlayer(p,sub(p))}${end(p)}</div>`).join('')}</div>
      <div class="tt-key">Awake = opened Daybreak today. Completed = all games done. Scores from more than 12 hours ago show once that player opens Daybreak again.</div></div>
      ${team.length<2?`<div class="card invitecta" style="margin-top:12px"><b>Just you so far</b><p>Send your team link to friends. They’ll show up here once they open it.</p><button class="btn tap" data-invite>Invite friends</button></div>`:''}`;
  } else {
    $('lb-body').innerHTML=`<div class="bg">${GM.map(([n,name,col,id])=>{
      const mine=myVal(id), all=todayRank(id), best=all[0];
      const you=mine==null?'not played yet':showV(id,mine)+(best&&best.me&&all.length>1?(id==='bird'?', longest!':id==='maths'?', closest!':', fastest!'):'');
      return `<details class="card bgcard"><summary class="bgrow"><div class="sq" style="background:${col}">${n}</div><div class="t"><b>${name}</b><small class="${best&&best.me&&all.length>1?'best':''}">You: ${you}</small></div><span class="chev">›</span></summary>${top3HTML(id,all)}</details>`;}).join('')}</div>
      ${TEAM?'':noTeamLB()}
      <div class="note">Best score = fastest time. Birdsong: longest song. Quick Maths: closest to the target, then fastest. Bonus rounds don’t count.</div>`;
  }
}
/* This week: from everyone's saved history (yours on this phone, your team's from their last update) */
const weekKeys=()=>{ const t=(new Date().getDay()+6)%7; return [...Array(7).keys()].map(d=>d<=t?keyAgo(t-d):null); };
function weekPeople(){ return [me_(),...mates()].map(p=>{ const h=p.me?HIST:{...p.hist}; if(!p.me&&p.up){ const r={}; GAMES.forEach(g=>{ if(p[g.id]!=null) r[g.id]=p[g.id]; }); if(Object.keys(r).length) h[TODAY]=r; } return {...p,h}; }); }
function renderWeek(GM){
  const keys=weekKeys(), t=(new Date().getDay()+6)%7, people=weekPeople();
  $('lb-h').textContent=lbSeg==='overall'?'This week':'Week’s bests';
  if(lbSeg==='overall'){
    people.forEach(p=>{p.days=Array(7).fill(null);p.pts=0;});
    keys.forEach((k,d)=>{ if(!k) return; const day=people.filter(p=>p.h[k]&&p.h[k].xw!=null); day.forEach(p=>{ const better=day.filter(q=>q.h[k].xw<p.h[k].xw).length; p.days[d]=p.h[k].xw; p.pts+=Math.max(1,5-better); }); });
    const b=people.sort((a,b)=>b.pts-a.pts||a.n.localeCompare(b.n)), me=b.findIndex(p=>p.me);
    $('lb-body').innerHTML=`<div class="card win slim" style="text-align:left;margin:0 0 12px"><b style="position:relative">${b[me].pts?(TEAM&&b.length>1?'You’re '+ord(me+1)+' this week with '+b[me].pts+' points':b[me].pts+' points this week'):'Play the crossword to score points this week'}</b></div>
      <div class="card lbcard"><div class="lbt wk">${lbHead('Pts','<span class="wdays">'+'MTWTFSS'.split('').map(c=>`<i class="k">${c}</i>`).join('')+'</span>')}${b.map((p,i)=>`<div class="lbt-r${p.me?' me':''}">${lbRank(p.pts?i:null)}${lbPlayer(p)}<span class="wdays">${p.days.map((v,d)=>`<i class="${v?'p':''}${d===t?' t':''}${d>t?' f':''}" title="${v?fmt(v):''}"></i>`).join('')}</span><span class="lbt-sc">${p.pts}</span></div>`).join('')}</div></div>
      ${TEAM?'':noTeamLB()}
      <div class="note">Each day’s crossword: 5 points for 1st, 4 for 2nd, 3 for 3rd, 2 for 4th, 1 for playing.</div>`;
  } else {
    const better=(g,a,b)=>a==null?b:b==null?a:(g==='bird'?Math.max(a,b):Math.min(a,b));
    $('lb-body').innerHTML=`<div class="bg">${GM.map(([n,name,col,id])=>{
      const all=people.map(p=>{ let v=null; keys.forEach(k=>{ if(k&&p.h[k]) v=better(id,v,p.h[k][id]??null); }); return {...p,v}; }).filter(p=>p.v!=null).sort((a,b)=>id==='bird'?b.v-a.v:a.v-b.v);
      const best=all[0], mine=all.find(p=>p.me);
      return `<details class="card bgcard"><summary class="bgrow"><div class="sq" style="background:${col}">${n}</div><div class="t"><b>${name}</b><small class="${best&&best.me&&all.length>1?'best':''}">You: ${mine?showV(id,mine.v):'not played this week'}</small></div><span class="chev">›</span></summary>${top3HTML(id,all)}</details>`;}).join('')}</div>
      <div class="note">Best this week = fastest time. Birdsong: longest song. Quick Maths: closest to the target, then fastest.</div>`;
  }
}
SCREEN_HOOKS.l1=()=>{ renderLB(); livePull(); };
document.querySelectorAll('[data-per]').forEach(b=>b.onclick=()=>{lbPer=b.dataset.per;renderLB();});
document.querySelectorAll('[data-seg]').forEach(b=>b.onclick=()=>{lbSeg=b.dataset.seg;renderLB();});
document.addEventListener('click',e=>{ if(e.target.closest('[data-invite]')&&!e.target.closest('#t-up')) shareInvite(); });
$('lb-body').addEventListener('click',e=>{ const b=e.target.closest('[data-nudge]'); if(b&&!NUDGED.includes(b.dataset.nudge)){ const m=mates().find(x=>x.id===b.dataset.nudge); if(!m) return; NUDGED.push(m.id); sendNudge(m); renderLB(); toast('Nudge sent to '+m.n); } });

/* ---------- Settings ---------- */
const SLEEP_GOAL=8*60;
function renderP1(){
  $('p-time').textContent=hm(ALARM);
  $('p-bed-t').textContent=`Aim for bed by ${hm((ALARM-SLEEP_GOAL+1440)%1440)} to get 8 hours`;
  $('p-games').textContent=ON().length+' of '+GAMES.length+' games, '+habOn.size+' habit'+(habOn.size===1?'':'s');
  $('p-team').textContent=TEAM?TEAM.name:'Not in a team yet';
  $('p-name').textContent=NAME; const av=$('p-av'); av.className='av pet'; av.innerHTML=myPetSVG(); $('p-track').textContent=trackName();
  const ps=petState(); $('p-pet').innerHTML=`<span class="pic">${myPetSVG()}</span><span class="t"><b>${esc(PET.name)} · ${PET_LEVELS[ps.lv].n}</b><small>${petLine()}</small></span><span class="chev">›</span>`;
  $('p-install-t').textContent=standalone()?'Installed. Nice.':isIOS()?'In Safari: Share, then Add to Home Screen':installEvt?'Open Daybreak like any other app':'Use your browser menu: Add to Home Screen';
  $('p-full-t').textContent=delArm?'Tap again to delete everything':'Clears your name, scores and team from this phone';
}
SCREEN_HOOKS.p1=renderP1;
$('p-minus').onclick=()=>{ALARM=(ALARM-5+1440)%1440;renderP1();save();};
$('p-plus').onclick=()=>{ALARM=(ALARM+5)%1440;renderP1();save();};
function syncMusicUI(){ const on=$('p-music').classList.contains('on'), playing=!!pad;
  $('p-bars').classList.toggle('on',playing); const b=$('t-music'); b.classList.toggle('on',on); b.setAttribute('aria-pressed',on);
  $('t-bars').classList.toggle('on',playing); b.setAttribute('aria-label',on?'Pause morning music':'Play morning music'); $('t-music-l').textContent=trackName();
  if($('sheet').classList.contains('on')) renderSheet(); }
$('p-music').onclick=()=>{const t=$('p-music'),on=!t.classList.contains('on');t.classList.toggle('on',on);t.setAttribute('aria-checked',on);if(on)ctx();musicFor(current);save();};
$('t-music').onclick=()=>{ $('p-music').click(); };
$('p-hints').onclick=()=>{ HINTS=!HINTS; $('p-hints').classList.toggle('on',HINTS); $('p-hints').setAttribute('aria-checked',HINTS); save(); };
let delArm=false;
$('p-full').onclick=()=>{ if(!delArm){ delArm=true; renderP1(); setTimeout(()=>{delArm=false; if(current==='p1') renderP1();},4000); return; }
  wiping=true; clearTimeout(liveT); padStop();
  try{ Object.keys(localStorage).filter(k=>k.startsWith('daybreak')).forEach(k=>localStorage.removeItem(k)); }catch(e){} location.replace(SITE); };
$('p-tell').onclick=()=>shareText('Daybreak: a daily mini crossword and six quick games for the first ten minutes of your day. Win your morning before your feed does.','Daybreak',SITE);
/* install */
let installEvt=null;
addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); installEvt=e; if(current==='p1') renderP1(); });
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
$('p-install').onclick=async()=>{ if(standalone()) return toast('Already on your home screen');
  if(installEvt){ installEvt.prompt(); const r=await installEvt.userChoice; installEvt=null; if(r.outcome==='accepted') toast('Added. See you in the morning.'); renderP1(); return; }
  toast(isIOS()?'Tap Share, then Add to Home Screen':'Open your browser menu, then Add to Home Screen'); };

/* ---------- Setup S1-S3 ---------- */
let fromSettings=false;
const APPS=['Instagram','TikTok','X','YouTube','News'];
function renderS1(){ $('s1-time').textContent=hm(ALARM); $('s1-apps').innerHTML=APPS.map(a=>`<button class="schip tap${appsOn.has(a)?' on':''}" data-a="${a}" aria-pressed="${appsOn.has(a)}">${a}</button>`).join(''); }
SCREEN_HOOKS.s1=renderS1;
$('s1-apps').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;appsOn.has(b.dataset.a)?appsOn.delete(b.dataset.a):appsOn.add(b.dataset.a);renderS1();});
$('s1-m').onclick=()=>{ALARM=(ALARM-5+1440)%1440;renderS1();}; $('s1-p').onclick=()=>{ALARM=(ALARM+5)%1440;renderS1();};
$('s1-go').onclick=()=>{ const v=clean($('s1-name').value,16); if(!v){ $('s1-name').focus(); anim($('s1-name').closest('.card'),'shake'); toast('What should we call you?'); return; }
  NAME=v.charAt(0).toUpperCase()+v.slice(1); fromSettings=false; save(); show('s2'); };
$('s1-name').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); $('s1-name').blur(); $('s1-go').click(); } });
function renderS2(){
  $('s2-steps').style.visibility=fromSettings?'hidden':''; $('s2-go').textContent=fromSettings?'Save':'Save and continue';
  $('s2-pic').innerHTML=petSVG({...myPet(),md:'happy',l:Math.max(1,petState().lv)},SWATCH[myColor]); $('s2-pic').style.background='var(--card)';
  $('s2-sw').innerHTML=SWATCH.map((c,i)=>`<button class="${i===myColor?'on':''}" style="background:${c}" data-c="${i}" aria-label="Colour ${i+1}" aria-pressed="${i===myColor}"></button>`).join('');
  $('s2-games').innerHTML=GAMES.map(g=>`<div class="grow${g.off?' off':''}"><span class="sq" style="background:${g.color}">${g.n}</span><div class="t"><b>${g.name}</b>${g.id==='xw'?'<small>Always on</small>':''}</div>
    <button class="toggle${g.off?'':' on'}${g.id==='xw'?' lock':''}" data-g="${g.id}" role="switch" aria-checked="${!g.off}" aria-label="${g.name}"></button></div>`).join('')+
    `<div class="grow"><div class="t"><b>Morning music</b><small>A light, upbeat loop while you play</small></div><button class="toggle${$('p-music').classList.contains('on')?' on':''}" id="s2-music" role="switch" aria-checked="${$('p-music').classList.contains('on')}" aria-label="Morning music"></button></div>`;
  $('s2-habits').innerHTML=HAB_ALL.map(h=>`<button class="schip tap${habOn.has(h)?' on':''}" data-h="${esc(h)}" aria-pressed="${habOn.has(h)}">${esc(h)}</button>`).join('')+`<button class="schip add tap" id="s2-add">+ Add your own</button>`;
}
SCREEN_HOOKS.s2=renderS2;
$('s2-sw').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;myColor=+b.dataset.c;renderS2();});
$('s2-games').addEventListener('click',e=>{const t=e.target.closest('[data-g]'); if(t){ if(t.dataset.g==='xw') return; const g=GAMES.find(x=>x.id===t.dataset.g); g.off=!g.off; renderS2(); return;}
  if(e.target.closest('#s2-music')){ $('p-music').click(); renderS2(); } });
$('s2-habits').addEventListener('click',e=>{const h=e.target.closest('[data-h]'); if(h){habOn.has(h.dataset.h)?habOn.delete(h.dataset.h):habOn.add(h.dataset.h);renderS2();return;}
  const a=e.target.closest('#s2-add'); if(a){const sp=document.createElement('span');sp.className='schip add';sp.innerHTML='<input maxlength="18" placeholder="e.g. Feed the cat" aria-label="New habit">';a.replaceWith(sp);const i=sp.querySelector('input');i.focus();
    let fin=false;const done=()=>{if(fin)return;fin=true;const v=clean(i.value,18); if(v&&!HAB_ALL.includes(v)&&HAB_ALL.length<8){HAB_ALL.push(v);habOn.add(v);} renderS2(); save();};
    i.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key==='Enter')done();}); i.addEventListener('blur',done);} });
$('s2-go').onclick=()=>{ S.habits=[]; save(); if(fromSettings){fromSettings=false;show('p1');} else show('s3'); };
let PENDING=null; // {code,name} from an invite link
function renderS3(){
  $('s3-steps').style.visibility=fromSettings||store.get('daybreak-setup-v4',false)?'hidden':'';
  $('s3-go').textContent=fromSettings?'Done':TEAM?'Start playing':'Skip for now';
  let h='';
  if(PENDING&&(!TEAM||TEAM.code!==PENDING.code)){
    $('s3-h').textContent='You’re invited'; $('s3-p').textContent='Join the team to see who’s up and race the same puzzles every morning.';
    h=`<div class="invite"><div><small>JOIN TEAM</small><span class="num">${esc(PENDING.name)}</span></div><button class="tap" id="s3-join">Join</button></div>`+
      (TEAM?`<p class="mute" style="font-size:13px;margin-top:8px">You’ll leave ${esc(TEAM.name)}.</p>`:'')+`<button class="linkish" id="s3-nojoin" style="margin-top:12px">No thanks</button>`;
  } else if(TEAM){
    $('s3-h').textContent=TEAM.name; $('s3-p').textContent='Send the link to friends. Anyone who opens it can join.';
    const ms=Object.entries(MEMBERS).filter(([id])=>id!==LIVE_ID).map(([,m])=>m);
    h=`<div class="invite"><div><small>TEAM CODE</small><span class="num" style="font-size:24px;letter-spacing:.02em">${esc(TEAM.code)}</span></div><button class="tap" id="s3-share">Share link</button></div>
      <p class="caps mute" style="margin-top:16px;font-size:12px">Members</p>
      <div class="card mem"><div class="mrow">${avHTML({me:true,n:NAME,c:SWATCH[myColor]})}${esc(NAME)}<span class="st">You</span></div>
      ${ms.map(m=>`<div class="mrow">${avHTML(m)}${esc(m.n)}<span class="st">${m.day===TODAY?'Up today':'Joined'}</span></div>`).join('')}
      ${ms.length?'':`<div class="mrow" style="color:var(--mute);font-weight:500;font-size:14px">${liveReady?'Nobody else yet. Friends show up here once they open your link.':'Checking…'}</div>`}</div>
      <button class="linkish" id="s3-leave" style="margin-top:12px">Leave team</button>`;
  } else {
    $('s3-h').textContent='Play with friends'; $('s3-p').textContent='Make a team, send the link, and see who’s up and fastest every morning.';
    h=`<div class="card" style="margin-top:16px;padding:14px 16px"><label class="caps mute" for="s3-in" style="font-size:12px">Team name</label>
      <form class="addrow" id="s3-form"><input id="s3-in" maxlength="24" placeholder="e.g. The Early Birds" value="${esc(NAME+'’s team')}"><button class="tap">Create</button></form></div>
      <div class="card" style="margin-top:12px;padding:14px 16px"><label class="caps mute" for="s3-code" style="font-size:12px">Got a code or link from a friend?</label>
      <form class="addrow" id="s3-cform"><input id="s3-code" maxlength="200" placeholder="Paste it here" autocapitalize="off" autocomplete="off"><button class="tap">Join</button></form></div>`;
  }
  $('s3-body').innerHTML=h;
}
SCREEN_HOOKS.s3=()=>{ renderS3(); if(TEAM) livePull(); };
$('s3-body').addEventListener('click',e=>{
  if(e.target.closest('#s3-join')){ joinTeam(PENDING.code,PENDING.name); PENDING=null; store.del('daybreak-pending'); toast('Welcome to '+TEAM.name); renderS3(); }
  else if(e.target.closest('#s3-nojoin')){ PENDING=null; store.del('daybreak-pending'); renderS3(); }
  else if(e.target.closest('#s3-share')) shareInvite();
  else if(e.target.closest('#s3-leave')){ if(e.target.dataset.arm){ leaveTeam(); toast('You left the team'); renderS3(); } else { e.target.dataset.arm='1'; e.target.textContent='Tap again to leave '+TEAM.name; } }
});
$('s3-body').addEventListener('submit',e=>{ e.preventDefault();
  if(e.target.id==='s3-cform'){ const raw=$('s3-code').value.trim(); let code=raw.toLowerCase(), name='';
    const jm=raw.match(/[?&]join=([a-z0-9]+)/i), tm=raw.match(/[?&]team=([^&#]+)/);
    if(jm){ code=jm[1].toLowerCase(); try{ name=tm?decodeURIComponent(tm[1].replace(/\+/g,' ')):''; }catch(err){ name=''; } } else code=code.replace(/[^a-z0-9]/g,'');
    if(!/^[a-km-np-z2-9]{10}$/.test(code)){ toast('That code doesn’t look right'); return; }
    joinTeam(code,name); toast('Joined. Say hi to your team.'); renderS3(); return; }
  const v=clean($('s3-in').value,24); if(!v){ toast('Give your team a name'); return; }
  joinTeam(rid(10),v); TEAM.named=true; store.set('daybreak-team',TEAM); toast('Team made. Now invite friends.'); renderS3(); });
$('s3-go').onclick=()=>{ if(fromSettings){fromSettings=false;show('p1');return;} store.set('daybreak-setup-v4',true); save(); liveSoon(); const qp=store.get('daybreak-qpending',null); if(qp){ store.del('daybreak-qpending'); qzOpen(qp,false); } else show('today'); };
document.querySelectorAll('#p1 [data-goto]').forEach(b=>b.addEventListener('click',()=>{fromSettings=true;},true));

/* ---------- Morning music: a light generated loop while you play ---------- */
let pad=null;
const PROG=[[60,64,67,72],[55,59,62,67],[57,60,64,69],[53,57,60,65]]; // C G Am F
const midi=m=>440*Math.pow(2,(m-69)/12);
function pluck(f,t,vol,dur=.45){ const o=audio.createOscillator(),o2=audio.createOscillator(),g=audio.createGain();
  o.type='sine'; o2.type='triangle'; o.frequency.value=f; o2.frequency.value=f*2;
  const g2=audio.createGain(); g2.gain.value=.18; o2.connect(g2).connect(g); o.connect(g); g.connect(pad.out);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.008); g.gain.exponentialRampToValueAtTime(.0008,t+dur);
  o.start(t); o2.start(t); o.stop(t+dur+.05); o2.stop(t+dur+.05); }
function padStart(){
  if(pad) return; try{ ctx();
    const out=audio.createGain(); out.gain.value=0; out.connect(audio.destination);
    pad={out,step:0,next:audio.currentTime+.1};
    out.gain.setTargetAtTime(.5,audio.currentTime,.6);
    const tr=TRACKS.find(t=>t.id===TRACK)||TRACKS[0], beat=60/tr.bpm/2, play=PLAY[tr.id]; pad.track=tr.id;
    pad.timer=setInterval(()=>{ if(!pad) return;
      while(pad.next<audio.currentTime+.3){
        play(Math.floor(pad.step/8)%4,pad.step%8,pad.next);
        pad.next+=beat; pad.step++; } },100);
  }catch(e){} }
function padStop(){ if(!pad)return; const p=pad; pad=null; clearInterval(p.timer); try{ p.out.gain.setTargetAtTime(0,audio.currentTime,.25); setTimeout(()=>p.out.disconnect(),1500);}catch(e){} }
function musicFor(id){ const on=$('p-music').classList.contains('on')&&!document.hidden&&id!=='g3'&&!['s1','s2','s3'].includes(id); on?padStart():padStop(); syncMusicUI(); }

/* ---------- G6 Mini Sudoku: 6x6, boxes of 2 rows by 3 columns, the same grid for everyone ---------- */
function sudokuCount(g,limit=2){ // how many ways to finish the grid (stops at limit)
  const a=g.slice(); let n=0;
  const fits=(i,v)=>{ const r=Math.floor(i/6),c=i%6,br=r-r%2,bc=c-c%3;
    for(let k=0;k<6;k++) if(a[r*6+k]===v||a[k*6+c]===v) return false;
    for(let y=br;y<br+2;y++) for(let x=bc;x<bc+3;x++) if(a[y*6+x]===v) return false; return true; };
  (function go(){ const i=a.indexOf(0); if(i<0){ n++; return; }
    for(let v=1;v<=6&&n<limit;v++) if(fits(i,v)){ a[i]=v; go(); a[i]=0; } })();
  return n; }
function sudokuToday(){
  const r=dayRand('sudoku'), sh=x=>{ for(let i=x.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [x[i],x[j]]=[x[j],x[i]]; } return x; };
  const dig=sh([1,2,3,4,5,6]), rows=sh([0,1,2]).flatMap(b=>sh([0,1]).map(k=>b*2+k)), cols=sh([0,1]).flatMap(s=>sh([0,1,2]).map(k=>s*3+k));
  const sol=[]; for(let i=0;i<6;i++) for(let j=0;j<6;j++){ const R=rows[i],C=cols[j]; sol.push(dig[((R%2)*3+Math.floor(R/2)+C)%6]); }
  const given=sol.slice(); let gone=0;
  for(const i of sh([...Array(36).keys()])){ if(gone>=22) break; const v=given[i]; given[i]=0; if(sudokuCount(given)===1) gone++; else given[i]=v; }
  return {sol,given}; }
let SU=null;
function startSudoku(){ const p=sudokuToday(); SU={p,v:p.given.slice(),sel:p.given.indexOf(0),won:false}; G.elapsed=gameClock('g6-t','sudo'); renderSudoku(); show('g6'); }
function sudoClash(i){ const v=SU.v[i]; if(!v) return false; const r=Math.floor(i/6),c=i%6;
  for(let k=0;k<36;k++){ if(k===i||SU.v[k]!==v) continue; const kr=Math.floor(k/6),kc=k%6;
    if(kr===r||kc===c||(Math.floor(kr/2)===Math.floor(r/2)&&Math.floor(kc/3)===Math.floor(c/3))) return true; } return false; }
function renderSudoku(){
  const s=SU.sel, sr=Math.floor(s/6), sc=s%6, sv=SU.v[s];
  $('g6-grid').innerHTML=SU.v.map((v,i)=>{ const r=Math.floor(i/6),c=i%6, giv=SU.p.given[i]>0;
    const cls=['sc',giv?'giv':'',i===s?'cur':'',(r===sr||c===sc)&&i!==s?'line':'',v&&sv===v&&i!==s?'same':'',sudoClash(i)?'bad':'',c===2?'bx':'',r%2===1&&r<5?'by':''].filter(Boolean).join(' ');
    return `<button class="${cls}" data-i="${i}" aria-label="Row ${r+1} column ${c+1}, ${v||'empty'}">${v||''}</button>`; }).join('');
  const left=SU.v.filter(x=>!x).length; if(!SU.won) $('g6-left').textContent=left?left+' squares to go':'Something’s not right. Fix the red ones.'; }
$('g6-pad').innerHTML=[1,2,3,4,5,6].map(n=>`<button class="snum tap" data-n="${n}">${n}</button>`).join('')+'<button class="snum er tap" data-n="0" aria-label="Clear square">⌫</button>';
$('g6-grid').addEventListener('click',e=>{ const b=e.target.closest('[data-i]'); if(!b||!SU||SU.won) return; SU.sel=+b.dataset.i; renderSudoku(); });
$('g6-pad').addEventListener('click',e=>{ const b=e.target.closest('[data-n]'); if(b) sudoPut(+b.dataset.n); });
function sudoPut(v){ if(!SU||SU.won) return; if(SU.p.given[SU.sel]){ anim($('g6-grid').children[SU.sel],'shake'); return; }
  SU.v[SU.sel]=v; renderSudoku(); if(v) anim($('g6-grid').children[SU.sel],'pop');
  if(SU.v.every((x,i)=>x===SU.p.sol[i])){ SU.won=true; $('g6-left').textContent='Solved!'; finishGame('sudo','Sudoku solved!'); } }
function sudoMove(d){ if(!SU) return; const r=Math.floor(SU.sel/6), c=SU.sel%6;
  const nr=Math.min(5,Math.max(0,r+(d==='ArrowUp'?-1:d==='ArrowDown'?1:0))), nc=Math.min(5,Math.max(0,c+(d==='ArrowLeft'?-1:d==='ArrowRight'?1:0))); SU.sel=nr*6+nc; renderSudoku(); }

/* ---------- G7 Anagram: three words a day (5, 6 and 7 letters), each with only one answer ---------- */
let AN=null;
const anaToday=()=>pick(DATA.ana).map(w=>w.toUpperCase());
function anaScramble(w,i){ const r=dayRand('ana'+i); let a; do{ a=[...w]; for(let k=a.length-1;k>0;k--){ const j=Math.floor(r()*(k+1)); [a[k],a[j]]=[a[j],a[k]]; } }while(a.join('')===w); return a; }
function startAna(){ AN={words:anaToday(),r:Math.min(2,S.anaR||0),pen:S.anaPen||0,won:false,busy:false}; anaRound(); const base=gameClock('g7-t','ana'); G.elapsed=()=>base()+AN.pen; show('g7'); }
function anaRound(){ const w=AN.words[AN.r]; AN.tiles=anaScramble(w,AN.r); AN.used=AN.tiles.map(()=>false); AN.slots=[]; AN.busy=false; renderAna(); }
function renderAna(){
  const w=AN.words[AN.r];
  $('g7-r').innerHTML=`<span>Word ${AN.r+1} of 3</span>`+[0,1,2].map(i=>`<i style="${i<AN.r?'background:var(--lime)':''}"></i>`).join('');
  $('g7-slots').className='aslots';
  $('g7-slots').innerHTML=[...w].map((_,i)=>{ const t=AN.slots[i]; return `<button class="aslot${t==null?' empty':''}" data-s="${i}" aria-label="${t==null?'Empty':AN.tiles[t]}">${t==null?'':AN.tiles[t]}</button>`; }).join('');
  $('g7-tiles').innerHTML=AN.tiles.map((L,i)=>`<button class="atile${AN.used[i]?' used':''}" data-t="${i}" aria-label="${L}" ${AN.used[i]?'disabled':''}>${L}</button>`).join(''); }
function anaTap(i){ if(!AN||AN.won||AN.busy||AN.used[i]) return; AN.used[i]=true; AN.slots.push(i); renderAna(); anaCheck(); }
function anaBack(){ if(!AN||AN.busy||!AN.slots.length) return; AN.used[AN.slots.pop()]=false; renderAna(); }
function anaCheck(){ const w=AN.words[AN.r]; if(AN.slots.length<w.length) return;
  const guess=AN.slots.map(i=>AN.tiles[i]).join('');
  if(guess===w){ AN.busy=true; $('g7-slots').classList.add('ok'); [...$('g7-slots').children].forEach((c,k)=>setTimeout(()=>anim(c,'pop'),k*40)); setTimeout(anaNext,650); }
  else { anim($('g7-slots'),'shake'); AN.busy=true; setTimeout(()=>{ if(!AN) return; AN.busy=false; AN.slots.forEach(i=>AN.used[i]=false); AN.slots=[]; renderAna(); },450); } }
function anaNext(){ if(!AN||current!=='g7') return; if(AN.r<2){ AN.r++; S.anaR=AN.r; save(); anaRound(); } else { AN.won=true; finishGame('ana','Anagrams solved!'); } }
$('g7-tiles').addEventListener('click',e=>{ const t=e.target.closest('[data-t]'); if(t) anaTap(+t.dataset.t); });
$('g7-slots').addEventListener('click',e=>{ const s=e.target.closest('[data-s]'); if(!s||!AN||AN.busy) return; const k=+s.dataset.s; if(AN.slots[k]==null) return;
  AN.slots.splice(k).forEach(i=>AN.used[i]=false); renderAna(); });
$('g7-shuffle').onclick=()=>{ if(!AN||AN.busy) return; const free=AN.tiles.map((_,i)=>i).filter(i=>!AN.used[i]), L=free.map(i=>AN.tiles[i]);
  for(let k=L.length-1;k>0;k--){ const j=Math.floor(Math.random()*(k+1)); [L[k],L[j]]=[L[j],L[k]]; } free.forEach((i,k)=>AN.tiles[i]=L[k]); renderAna(); };
$('g7-clear').onclick=()=>{ if(!AN||AN.busy) return; AN.slots.forEach(i=>AN.used[i]=false); AN.slots=[]; renderAna(); };
$('g7-reveal').onclick=()=>{ if(!AN||AN.busy||AN.won) return; const w=AN.words[AN.r];
  AN.pen+=30; S.anaPen=AN.pen; save(); toast('+30 seconds. The word was '+w);
  const free=AN.tiles.map((L,i)=>({L,i})); AN.slots=[...w].map(ch=>{ const f=free.find(x=>x.L===ch&&!x.u); f.u=true; return f.i; }); AN.used=AN.tiles.map(()=>true); renderAna(); anaCheck(); };
document.addEventListener('keydown',e=>{ if(e.metaKey||e.ctrlKey||e.altKey) return;
  if(current==='g6'&&SU){ if(/^[1-6]$/.test(e.key)){ sudoPut(+e.key); e.preventDefault(); } else if(e.key==='Backspace'||e.key==='Delete'||e.key==='0'){ sudoPut(0); e.preventDefault(); } else if(e.key.startsWith('Arrow')){ sudoMove(e.key); e.preventDefault(); } }
  else if(current==='g7'&&AN){ if(/^[a-z]$/i.test(e.key)){ const L=e.key.toUpperCase(), i=AN.tiles.findIndex((x,k)=>x===L&&!AN.used[k]); if(i>=0) anaTap(i); e.preventDefault(); } else if(e.key==='Backspace'){ anaBack(); e.preventDefault(); } }
});

/* ---------- Your Dawnling: an avatar that gets smarter as your streak grows ---------- */
const PET_LEVELS=[
  {d:0,n:'Egg',say:'Solve a puzzle to hatch me!'},
  {d:1,n:'Hatchling',say:'Ooh, letters!'},
  {d:3,n:'Curious',say:'Why is the sky blue?'},
  {d:7,n:'Bookworm',say:'Just one more chapter…'},
  {d:14,n:'Scholar',say:'I’ve been reading about stars.'},
  {d:30,n:'Professor',say:'Let me consult my notes.'},
  {d:60,n:'Genius',say:'E = mc², obviously.'},
];
/* how each item is earned: a number = that streak, {g,n} = play that game n times, {days} = play on that many days */
const PET_ITEMS={
  hat:[['none','Nothing',0],['sprout','Sprout',1],['beanie','Beanie',3],['phones','Headphones',{g:'bird',n:5}],['cap','Grad cap',14],['wizard','Wizard hat',30],['bulb','Big idea',60]],
  eyes:[['none','Nothing',0],['round','Round glasses',{g:'xw',n:5}],['square','Smart specs',{g:'sudo',n:5}],['goggles','Lab goggles',{g:'odd',n:5}],['monocle','Monocle',{g:'maths',n:10}]],
  hold:[['none','Nothing',0],['pencil','Pencil',{g:'xw',n:3}],['book','Book',{g:'ana',n:5}],['coffee','Coffee',{days:10}],['flask','Flask',{g:'sort',n:10}],['trophy','Trophy',45]],
};
const PLAYS={xw:'Solve',sudo:'Solve',ana:'Solve',sort:'Solve',bird:'Play',odd:'Play',maths:'Play'};
const PLURAL={xw:'crosswords',sudo:'Sudokus',ana:'Anagrams',sort:'Sunrise Sorts',bird:'Birdsong',odd:'Odd One Out',maths:'Quick Maths'};
let COUNTS=null; // cached; cleared whenever history changes
function playCounts(){ if(COUNTS) return COUNTS; const c={days:0}; Object.values(HIST).forEach(d=>{ c.days++; for(const g in d) c[g]=(c[g]||0)+1; }); return COUNTS=c; }
function ruleMet(rule,c=playCounts(),id){ if(id&&EARNED.includes(id)) return true; return typeof rule==='number'?BEST>=rule:rule.days?c.days>=rule.days:(c[rule.g]||0)>=rule.n; }
function ruleText(rule){ return typeof rule==='number'?rule+' day streak':rule.days?'Play on '+rule.days+' days':PLAYS[rule.g]+(['bird','odd','maths'].includes(rule.g)?' '+PLURAL[rule.g]+' '+rule.n+' times':' '+rule.n+' '+PLURAL[rule.g]); }
function ruleLeft(rule,c=playCounts()){ return typeof rule==='number'?'':rule.days?` (${c.days}/${rule.days})`:` (${c[rule.g]||0}/${rule.n})`; }
let EARNED=store.get('daybreak-unlocked',[]); if(!Array.isArray(EARNED)) EARNED=[]; // once earned, kept for good
const unlockedIds=()=>{ const c=playCounts(); return Object.values(PET_ITEMS).flat().filter(x=>ruleMet(x[2],c,x[0])).map(x=>x[0]); };
function favGame(){ const c=playCounts(); let best=null; GAMES.forEach(g=>{ if((c[g.id]||0)>=3&&(!best||c[g.id]>c[best])) best=g.id; }); return best; }
const PET_MOODS=['egg','happy','hungry','sleepy'];
let PET={name:'Pip',hat:'none',eyes:'none',hold:'none',...store.get('daybreak-pet',{})};
let BEST=store.get('daybreak-best',0);
(function(){ let run=0; for(let i=400;i>=0;i--){ if(HIST[keyAgo(i)]){ run++; if(run>BEST) BEST=run; } else run=0; } store.set('daybreak-best',BEST); })();
const petLevelFor=d=>{ let l=0; PET_LEVELS.forEach((L,i)=>{ if(d>=L.d) l=i; }); return l; };
function petState(){ const hatched=Object.keys(HIST).length>0, st=streak(), today=!!HIST[TODAY], yest=!!HIST[keyAgo(1)];
  const mood=!hatched?'egg':today?'happy':yest?'hungry':'sleepy';
  return {mood,lv:hatched?Math.max(1,petLevelFor(st)):0,st}; }
const wearing=slot=>{ const id=PET[slot], it=PET_ITEMS[slot].find(x=>x[0]===id); return it&&ruleMet(it[2],playCounts(),id)?id:'none'; };
const myPet=()=>{ const s=petState(), a={h:wearing('hat'),e:wearing('eyes'),o:wearing('hold'),l:s.lv,md:s.mood,f:favGame()}; if(shapeOk(PET.shape)) a.b=PET.shape; return a; };
const itemOk=(slot,id)=>PET_ITEMS[slot].some(x=>x[0]===id);
function cleanPet(a){ if(!a||typeof a!=='object') return null; const l=Math.min(6,Math.max(0,Math.floor(+a.l||0)));
  return {h:itemOk('hat',a.h)?a.h:'none',e:itemOk('eyes',a.e)?a.e:'none',o:itemOk('hold',a.o)?a.o:'none',l,md:PET_MOODS.includes(a.md)?a.md:'happy',f:GAME_NAME[a.f]?a.f:null,b:shapeOk(a.b)?a.b:null}; }
function bumpBest(){ const st=streak(), before=BEST; if(st>BEST){ BEST=st; store.set('daybreak-best',BEST); }
  const had=store.get('daybreak-unlocked',null), now=unlockedIds(); EARNED=now; store.set('daybreak-unlocked',now);
  const fresh=had?Object.values(PET_ITEMS).flat().filter(x=>now.includes(x[0])&&!had.includes(x[0])&&x[0]!=='none'):[], lv=PET_LEVELS.find(L=>L.d>before&&L.d<=BEST&&L.d>1);
  if(fresh.length||lv) setTimeout(()=>toast(lv?PET.name+' is now a '+lv.n+'!':'New for '+PET.name+': '+fresh.map(x=>x[1]).join(', ')),2600); }
/* a small mark on the belly for the game you play most */
function favMark(f){ const k=`stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  return '<g opacity=".8" transform="translate(0 4)">'+({xw:`<rect x="45" y="70" width="10" height="10" ${k}/><path d="M50 70v10M45 75h10" ${k}/><rect x="45" y="70" width="5" height="5" fill="${INK}"/>`,
    sudo:`<text x="50" y="80" text-anchor="middle" font-size="11" font-weight="800" fill="${INK}" font-family="sans-serif">6</text>`,
    ana:`<text x="50" y="80" text-anchor="middle" font-size="11" font-weight="800" fill="${INK}" font-family="sans-serif">A</text>`,
    bird:`<path d="M48 79V70l6-1.5v8.5" ${k}/><circle cx="46.5" cy="79" r="2" fill="${INK}"/><circle cx="52.5" cy="77" r="2" fill="${INK}"/>`,
    maths:`<path d="M50 70v10M45 75h10" ${k} stroke-width="2.4"/>`,
    odd:`<path d="M44 75q6-6 12 0q-6 6-12 0z" ${k}/><circle cx="50" cy="75" r="1.8" fill="${INK}"/>`,
    sort:`<circle cx="46" cy="78" r="2.2" fill="${INK}"/><circle cx="50" cy="74" r="2.2" fill="${INK}"/><circle cx="54" cy="70" r="2.2" fill="${INK}"/>`}[f]||'')+'</g>'; }
/* drawn on a 100x100 grid; the body sits low so hats fit on top */
const INK='#24123a';
function petSVG(a,c){
  const L=a.l||0, md=a.md||'happy', st=`stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  let s=`<svg viewBox="0 0 100 100" aria-hidden="true">`;
  if(md==='egg'||L===0){
    s+=`<ellipse cx="50" cy="60" rx="25" ry="31" fill="#fff6ec" ${st}/><circle cx="40" cy="50" r="5" fill="${c}"/><circle cx="61" cy="69" r="6" fill="${c}"/><circle cx="57" cy="41" r="3.5" fill="${c}"/><circle cx="41" cy="77" r="3" fill="${c}"/>
      <path d="M27 62l7-5 6 6 6-6 6 6 6-6 6 6 5-4" fill="none" ${st} stroke-width="2.5"/></svg>`; return s; }
  if(L>=4) s+=`<path d="M14 34l2-6 2 6 6 2-6 2-2 6-2-6-6-2z" fill="#ffc531" stroke="${INK}" stroke-width="1.3"/>`;
  if(L>=5) s+=`<path d="M86 50l1.6-4.5 1.6 4.5 4.5 1.6-4.5 1.6-1.6 4.5-1.6-4.5-4.5-1.6z" fill="#ffc531" stroke="${INK}" stroke-width="1.2"/>`;
  if(L>=6) s+=`<path d="M80 22l1.4-4 1.4 4 4 1.4-4 1.4-1.4 4-1.4-4-4-1.4z" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`;
  // feet, body, belly, cheeks
  s+=`<ellipse cx="40" cy="91" rx="7" ry="4" fill="${INK}"/><ellipse cx="60" cy="91" rx="7" ry="4" fill="${INK}"/>`;
  const geo=a.b?bodyGeo(a.b,L):null, top=geo?geo.top:64-(26+L*.4), dy=Math.max(-8,Math.min(6,top-38)).toFixed(1);
  if(geo) s=s.replace(/<ellipse cx="40" cy="91"[^>]*\/><ellipse cx="60" cy="91"[^>]*\/>/,`<g transform="translate(0 ${(geo.bottom-89).toFixed(1)})"><ellipse cx="40" cy="91" rx="7" ry="4" fill="${INK}"/><ellipse cx="60" cy="91" rx="7" ry="4" fill="${INK}"/></g>`);
  s+=geo?`<path d="${geo.d}" fill="${c}" ${st}/>`:`<ellipse cx="50" cy="64" rx="${27+L}" ry="${26+L*.4}" fill="${c}" ${st}/>`;
  s+=`<ellipse cx="50" cy="74" rx="15" ry="11" fill="#fff" opacity=".35"/>`;
  if(a.f&&L>=2) s+=favMark(a.f);
  if(a.h==='none'&&L<=2) s+=`<path d="M49 ${(+top+2).toFixed(1)}q-6-9 2-12q-1 5 4 7" fill="none" ${st} stroke-width="2.5"/>`;
  s+=`<circle cx="33" cy="67" r="4" fill="#f0508a" opacity=".45"/><circle cx="67" cy="67" r="4" fill="#f0508a" opacity=".45"/>`;
  // eyes and mouth by mood
  if(md==='happy') s+=`<path d="M37 60q4-6 8 0M55 60q4-6 8 0" fill="none" ${st}/><path d="M44 68q6 6 12 0" fill="none" ${st}/>`;
  else if(md==='hungry') s+=`<circle cx="41" cy="59" r="4.2" fill="${INK}"/><circle cx="59" cy="59" r="4.2" fill="${INK}"/><circle cx="42.5" cy="57.4" r="1.4" fill="#fff"/><circle cx="60.5" cy="57.4" r="1.4" fill="#fff"/><ellipse cx="50" cy="70" rx="3.5" ry="4" fill="${INK}"/>`;
  else s+=`<path d="M37 60h8M55 60h8" fill="none" ${st}/><path d="M46 70h8" fill="none" ${st}/>`;
  // eyewear
  const lens='fill="#fff" fill-opacity=".3"';
  if(a.e==='round') s+=`<circle cx="41" cy="59" r="8.5" ${lens} ${st} stroke-width="2.5"/><circle cx="59" cy="59" r="8.5" ${lens} ${st} stroke-width="2.5"/><path d="M49.5 59h1M32.5 58l-6-3M67.5 58l6-3" ${st} stroke-width="2.5"/>`;
  else if(a.e==='square') s+=`<rect x="31" y="53" width="18" height="13" rx="3" ${lens} ${st} stroke-width="2.5"/><rect x="51" y="53" width="18" height="13" rx="3" ${lens} ${st} stroke-width="2.5"/><path d="M49 58h2M31 57l-6-2M69 57l6-2" ${st} stroke-width="2.5"/>`;
  else if(a.e==='goggles') s+=`<path d="M22 58h56" stroke="${INK}" stroke-width="5"/><circle cx="41" cy="59" r="9.5" fill="#9fe3ff" fill-opacity=".6" ${st}/><circle cx="59" cy="59" r="9.5" fill="#9fe3ff" fill-opacity=".6" ${st}/>`;
  else if(a.e==='monocle') s+=`<circle cx="59" cy="59" r="9" ${lens} ${st} stroke-width="2.5"/><path d="M66 64q8 10 0 22" fill="none" stroke="#ffc531" stroke-width="2"/>`;
  // headwear, sitting on top of the body
  s+=`<g transform="translate(0 ${dy})">`;
  if(a.h==='sprout') s+=`<path d="M50 39v-11" ${st}/><path d="M50 30q-13-1-14-11q12 0 14 11z" fill="#3bc9a0" ${st} stroke-width="2.5"/><path d="M50 28q11-4 13-13q-13 1-13 13z" fill="#3bc9a0" ${st} stroke-width="2.5"/>`;
  else if(a.h==='beanie') s+=`<path d="M24 50q0-25 26-25t26 25z" fill="#f0508a" ${st}/><rect x="22" y="45" width="56" height="9" rx="4.5" fill="#fff6ec" ${st}/><circle cx="50" cy="22" r="5" fill="#fff6ec" ${st}/>`;
  else if(a.h==='phones') s+=`<path d="M21 62q0-35 29-35t29 35" fill="none" stroke="${INK}" stroke-width="4.5"/><rect x="14" y="54" width="12" height="18" rx="5" fill="#ff5b1f" ${st}/><rect x="74" y="54" width="12" height="18" rx="5" fill="#ff5b1f" ${st}/>`;
  else if(a.h==='cap') s+=`<path d="M34 37v8q16 7 32 0v-8" fill="${INK}"/><path d="M50 22l31 11-31 11-31-11z" fill="${INK}" ${st} stroke-width="2"/><path d="M79 33v15" stroke="#ffc531" stroke-width="2.5"/><circle cx="79" cy="49" r="3.2" fill="#ffc531"/>`;
  else if(a.h==='wizard') s+=`<path d="M29 43l21-39 21 39z" fill="#9b7bff" ${st}/><path d="M23 43h54" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M47 22l1.5-4 1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5z" fill="#ffc531"/><circle cx="57" cy="33" r="2" fill="#ffc531"/>`;
  else if(a.h==='bulb') s+=`<path d="M50 3v-0M33 10l-5-4M67 10l5-4M30 19h-6M70 19h6" ${st} stroke-width="2.5"/><circle cx="50" cy="18" r="10" fill="#ffc531" ${st}/><rect x="45" y="27" width="10" height="7" rx="2" fill="#fff6ec" ${st} stroke-width="2.5"/>`;
  s+='</g>';
  // something to hold
  if(a.o==='pencil') s+=`<g transform="rotate(-30 82 76)"><rect x="78" y="58" width="9" height="28" fill="#ffc531" ${st} stroke-width="2.5"/><path d="M78 86l4.5 8 4.5-8z" fill="#fff6ec" ${st} stroke-width="2.5"/><rect x="78" y="53" width="9" height="6" fill="#f0508a" ${st} stroke-width="2.5"/></g>`;
  else if(a.o==='book') s+=`<rect x="62" y="70" width="30" height="21" rx="2" fill="#3d6cf0" ${st} stroke-width="2.5"/><path d="M77 70v21" ${st} stroke-width="2"/><path d="M66 76h7M66 81h7" stroke="#fff" stroke-width="2"/>`;
  else if(a.o==='coffee') s+=`<path d="M76 66q-2-4 0-7M82 66q-2-4 0-7" fill="none" stroke="#6a5a78" stroke-width="2" stroke-linecap="round"/><rect x="70" y="70" width="18" height="19" rx="3" fill="#fff6ec" ${st} stroke-width="2.5"/><path d="M88 74q7 0 7 5.5t-7 5.5" fill="none" ${st} stroke-width="2.5"/><rect x="70" y="76" width="18" height="5" fill="#ff5b1f"/>`;
  else if(a.o==='flask') s+=`<path d="M77 62v9l-8 15q-1 4 3 4h16q4 0 3-4l-8-15v-9z" fill="#e8fff6" ${st} stroke-width="2.5"/><path d="M71.5 81h17l2.5 5q1 4-3 4h-16q-4 0-3-4z" fill="#3bc9a0"/><path d="M74 62h12" ${st} stroke-width="2.5"/><circle cx="80" cy="56" r="2" fill="#3bc9a0"/><circle cx="84" cy="50" r="1.5" fill="#3bc9a0"/>`;
  else if(a.o==='trophy') s+=`<path d="M70 63h20v8q0 10-10 10t-10-10z" fill="#ffc531" ${st} stroke-width="2.5"/><path d="M70 66h-4q0 6 5 7M90 66h4q0 6-5 7" fill="none" ${st} stroke-width="2"/><path d="M80 81v6M73 90h14" ${st} stroke-width="2.5"/>`;
  if(md==='sleepy') s+=`<text x="6" y="56" font-size="13" font-weight="800" fill="${INK}" font-family="sans-serif">z</text><text x="12" y="45" font-size="10" font-weight="800" fill="${INK}" font-family="sans-serif">z</text>`;
  return s+'</svg>'; }
/* an avatar circle: your Dawnling, a teammate's, or their first letter for older versions */
function avHTML(p,extra=''){ const a=p.me?myPet():p.a;
  if(!a) return `<span class="av" style="background:${p.c}">${esc(String(p.n||'?')[0].toUpperCase())}${extra}</span>`;
  return `<span class="av pet" title="${esc(p.n||'')}">${petSVG(a,p.c)}${extra}</span>`; }
const myPetSVG=()=>petSVG(myPet(),SWATCH[myColor]);
function petLine(){ const s=petState(), n=esc(PET.name);
  return s.mood==='egg'?`Play any game today to hatch ${n}.`:s.mood==='happy'?`${n} is full of puzzles. ${s.st} day streak!`:s.mood==='hungry'?`${n} is hungry. Play a game to keep your ${s.st} day streak.`:`${n} nodded off. Play a game to wake them up.`; }
function renderPetStrip(){ const s=petState(), el=$('t-pet'); el.className='card petstrip tap '+s.mood;
  el.innerHTML=`<span class="pic">${myPetSVG()}</span><span class="t"><b>${esc(PET.name)} · ${PET_LEVELS[s.lv].n}</b><small>${petLine()}</small></span><span class="go">Dress up ›</span>`; }
let petSlot='hat';
function renderPet(){
  const s=petState(), lv=PET_LEVELS[s.lv], next=PET_LEVELS[s.lv+1];
  $('pet-big').innerHTML=myPetSVG(); $('pet-big').classList.toggle('bob',s.mood==='happy'&&!reduce);
  $('pet-say').textContent=s.mood==='sleepy'?'Zzz…':s.mood==='hungry'?'Feed me a puzzle!':lv.say;
  if(document.activeElement!==$('pet-name')) $('pet-name').value=PET.name;
  $('pet-lv').textContent=lv.n; $('pet-mood').textContent=petLine().replace(/&#\d+;/g,m=>String.fromCharCode(+m.slice(2,-1)));
  const from=s.mood==='egg'?0:lv.d;
  if(next){ const need=next.d-s.st; $('pet-next').textContent=s.mood==='egg'?'Hatches after your first game':need+' more day'+(need===1?'':'s')+' to '+next.n;
    $('pet-bar').style.width=Math.min(100,Math.max(4,(s.st-from)/(next.d-from)*100))+'%'; }
  else { $('pet-next').textContent='Top level. Keep it going!'; $('pet-bar').style.width='100%'; }
  $('pet-st').textContent='Best streak '+BEST;
  document.querySelectorAll('#pet-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.slot===petSlot));
  if(petSlot==='col'){ $('pet-items').innerHTML=SWATCH.map((c,i)=>`<button class="witem sw tap${i===myColor?' on':''}" data-col="${i}" aria-label="Colour ${i+1}" aria-pressed="${i===myColor}"><i style="background:${c}"></i></button>`).join(''); return; }
  const key={hat:'h',eyes:'e',hold:'o'}[petSlot], base={...myPet(),md:'happy',l:Math.max(1,s.lv)};
  const cnt=playCounts();
  $('pet-items').innerHTML=PET_ITEMS[petSlot].map(([id,name,rule])=>{ const locked=!ruleMet(rule,cnt,id), on=PET[petSlot]===id;
    return `<button class="witem tap${on?' on':''}${locked?' locked':''}" data-item="${id}" aria-pressed="${on}" ${locked?`aria-label="${name}. ${ruleText(rule)} to unlock"`:''}><span class="pic">${petSVG({...base,[key]:id},SWATCH[myColor])}</span>${name}${locked?`<small>🔒 ${ruleText(rule)}${ruleLeft(rule,cnt)}</small>`:''}</button>`; }).join(''); }
SCREEN_HOOKS.pet=renderPet;
document.addEventListener('click',e=>{ const b=e.target.closest('[data-pet]'); if(b){ $('pet-back').dataset.back=b.dataset.pet; show('pet'); } });
$('pet-tabs').addEventListener('click',e=>{ const b=e.target.closest('[data-slot]'); if(b){ petSlot=b.dataset.slot; renderPet(); } });
$('pet-items').addEventListener('click',e=>{ const c=e.target.closest('[data-col]'); if(c){ myColor=+c.dataset.col; save(); renderPet(); return; }
  const b=e.target.closest('[data-item]'); if(!b) return; const it=PET_ITEMS[petSlot].find(x=>x[0]===b.dataset.item);
  if(!ruleMet(it[2],undefined,it[0])){ anim(b,'shake'); toast(ruleText(it[2])+' to unlock '+it[1]); return; }
  PET[petSlot]=it[0]; store.set('daybreak-pet',PET); liveSoon(); renderPet(); anim($('pet-big'),'pop'); });
$('pet-name').addEventListener('change',()=>{ PET.name=clean($('pet-name').value,12)||'Pip'; store.set('daybreak-pet',PET); renderPet(); });
$('pet-name').addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter') $('pet-name').blur(); });

/* ---------- Draw your Dawnling: your sketch becomes its body, tidied into Daybreak's style ---------- */
const SHAPE_N=24;
function shapeFromStrokes(strokes){ // strokes in a 600x600 box -> 24 radii (45..100), or null if too small
  const pts=[]; strokes.forEach(s=>{ for(let i=0;i<s.length;i++){ pts.push(s[i]); if(i){ const [x0,y0]=s[i-1],[x1,y1]=s[i], n=Math.ceil(Math.hypot(x1-x0,y1-y0)/4); for(let k=1;k<n;k++) pts.push([x0+(x1-x0)*k/n,y0+(y1-y0)*k/n]); } } });
  if(pts.length<6) return null;
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
  if(x1-x0<90&&y1-y0<90) return null;
  const cx=(x0+x1)/2, cy=(y0+y1)/2, R=Array(SHAPE_N).fill(0);
  pts.forEach(([x,y])=>{ const k=((Math.round(Math.atan2(y-cy,x-cx)/(2*Math.PI)*SHAPE_N)%SHAPE_N)+SHAPE_N)%SHAPE_N, d=Math.hypot(x-cx,y-cy); if(d>R[k]) R[k]=d; });
  for(let k=0;k<SHAPE_N;k++) if(!R[k]){ let a=1,b=1; while(!R[(k-a+SHAPE_N)%SHAPE_N]&&a<SHAPE_N) a++; while(!R[(k+b)%SHAPE_N]&&b<SHAPE_N) b++; R[k]=(R[(k-a+SHAPE_N)%SHAPE_N]*b+R[(k+b)%SHAPE_N]*a)/(a+b); }
  const S=R.map((r,k)=>(R[(k+SHAPE_N-1)%SHAPE_N]+2*r+R[(k+1)%SHAPE_N])/4), mx=Math.max(...S);
  return S.map(r=>Math.round(Math.max(.45,r/mx)*100)); }
const shapeOk=b=>Array.isArray(b)&&b.length===SHAPE_N&&b.every(v=>Number.isInteger(v)&&v>=45&&v<=100);
function bodyGeo(b,L){ const P=b.map((r,k)=>{ const a=k/SHAPE_N*2*Math.PI; return [Math.cos(a)*r,Math.sin(a)*r]; });
  const xs=P.map(p=>p[0]), ys=P.map(p=>p[1]), w=Math.max(...xs)-Math.min(...xs), h=Math.max(...ys)-Math.min(...ys), sc=Math.min(58/w,56/h)*(1+L*.015);
  const mx=(Math.max(...xs)+Math.min(...xs))/2, my=(Math.max(...ys)+Math.min(...ys))/2, Q=P.map(([x,y])=>[50+(x-mx)*sc,64+(y-my)*sc]), n=Q.length, f=v=>v.toFixed(1);
  let d=`M${f(Q[0][0])} ${f(Q[0][1])}`;
  for(let i=0;i<n;i++){ const p0=Q[(i-1+n)%n],p1=Q[i],p2=Q[(i+1)%n],p3=Q[(i+2)%n];
    d+=`C${f(p1[0]+(p2[0]-p0[0])/6)} ${f(p1[1]+(p2[1]-p0[1])/6)} ${f(p2[0]-(p3[0]-p1[0])/6)} ${f(p2[1]-(p3[1]-p1[1])/6)} ${f(p2[0])} ${f(p2[1])}`; }
  return {d:d+'Z',top:Math.min(...Q.map(q=>q[1])),bottom:Math.max(...Q.map(q=>q[1]))}; }
let DR={strokes:[],cur:null,from:'pet'};
let drawRAF=0; const drawSoon=()=>{ if(!drawRAF) drawRAF=requestAnimationFrame(()=>{ drawRAF=0; drawCanvas(); }); };
function drawCanvas(){ const c=$('dr-c'), g=c.getContext('2d'); g.clearRect(0,0,600,600);
  g.setLineDash([14,14]); g.strokeStyle='rgba(36,18,58,.18)'; g.lineWidth=4; g.beginPath(); g.arc(300,320,200,0,Math.PI*2); g.stroke(); g.setLineDash([]);
  g.strokeStyle=INK; g.lineWidth=12; g.lineCap='round'; g.lineJoin='round';
  DR.strokes.forEach(s=>{ g.beginPath(); s.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y)); if(s.length===1) g.lineTo(s[0][0]+.1,s[0][1]); g.stroke(); });
  const b=DR.strokes.length?shapeFromStrokes(DR.strokes):null; DR.shape=b;
  $('dr-prev').innerHTML=b?petSVG({...myPet(),b,md:'happy',l:Math.max(1,petState().lv)},SWATCH[myColor]):'<span>Your Dawnling shows up here</span>';
  $('dr-use').disabled=!b; $('dr-hint').hidden=!!DR.strokes.length; }
function openDraw(from){ DR={strokes:[],cur:null,from}; $('dr-back').dataset.back=from; show('draw'); }
SCREEN_HOOKS.draw=drawCanvas;
(function(){ const c=$('dr-c'), at=e=>{ const r=c.getBoundingClientRect(); return [(e.clientX-r.left)/r.width*600,(e.clientY-r.top)/r.height*600]; };
  c.addEventListener('pointerdown',e=>{ e.preventDefault(); c.setPointerCapture&&c.setPointerCapture(e.pointerId); DR.cur=[at(e)]; DR.strokes.push(DR.cur); drawCanvas(); });
  c.addEventListener('pointermove',e=>{ if(!DR.cur) return; const p=at(e), q=DR.cur[DR.cur.length-1]; if(Math.hypot(p[0]-q[0],p[1]-q[1])>3){ DR.cur.push(p); drawSoon(); } });
  const end=()=>{ DR.cur=null; }; c.addEventListener('pointerup',end); c.addEventListener('pointercancel',end); c.addEventListener('pointerleave',end); })();
$('dr-clear').onclick=()=>{ DR.strokes=[]; drawCanvas(); };
$('dr-undo').onclick=()=>{ DR.strokes.pop(); drawCanvas(); };
$('dr-use').onclick=()=>{ if(!DR.shape){ toast('Draw a bit bigger'); return; } PET.shape=DR.shape; store.set('daybreak-pet',PET); liveSoon(); toast('Say hello to '+PET.name+'!'); show(DR.from); };
$('dr-round').onclick=()=>{ delete PET.shape; store.set('daybreak-pet',PET); liveSoon(); toast('Back to the classic round shape'); show(DR.from); };
document.addEventListener('click',e=>{ const b=e.target.closest('[data-draw]'); if(b) openDraw(b.dataset.draw); });

/* ---------- Music picker: five generated tracks, all light and upbeat ---------- */
const TRACKS=[
  {id:'sunrise',name:'Sunrise',desc:'Plucky and bright',ic:'☀️',bpm:104},
  {id:'marimba',name:'Marimba',desc:'Sunny and bouncy',ic:'🌴',bpm:116},
  {id:'piano',name:'Piano',desc:'Gentle and flowing',ic:'🎹',bpm:88},
  {id:'lofi',name:'Lo-fi',desc:'Warm, with a soft beat',ic:'☕',bpm:80},
  {id:'chimes',name:'Chimes',desc:'Floaty and calm',ic:'🎐',bpm:76},
];
let TRACK='sunrise';
const trackName=()=>(TRACKS.find(t=>t.id===TRACK)||TRACKS[0]).name;
function tone2(f,t,vol,dur,{type='sine',harm=0,hType='triangle',hMul=2,attack=.008}={}){
  const o=audio.createOscillator(),g=audio.createGain(); o.type=type; o.frequency.value=f; o.connect(g);
  if(harm){ const o2=audio.createOscillator(),g2=audio.createGain(); o2.type=hType; o2.frequency.value=f*hMul; g2.gain.value=harm; o2.connect(g2).connect(g); o2.start(t); o2.stop(t+dur+.05); }
  g.connect(pad.out); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+attack); g.gain.exponentialRampToValueAtTime(.0008,t+dur); o.start(t); o.stop(t+dur+.05); }
let NOISE=null;
function hat(t,vol,dur=.05,hp=7000){ if(!NOISE){ const n=audio.sampleRate*.3|0; NOISE=audio.createBuffer(1,n,audio.sampleRate); const d=NOISE.getChannelData(0); for(let i=0;i<n;i++) d[i]=Math.random()*2-1; }
  const s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain(); s.buffer=NOISE; f.type='highpass'; f.frequency.value=hp;
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0008,t+dur); s.connect(f).connect(g).connect(pad.out); s.start(t); s.stop(t+dur+.02); }
function thump(t,vol){ const o=audio.createOscillator(),g=audio.createGain(); o.frequency.setValueAtTime(95,t); o.frequency.exponentialRampToValueAtTime(48,t+.12);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0008,t+.22); o.connect(g).connect(pad.out); o.start(t); o.stop(t+.25); }
const PENTA=[72,74,76,79,81,84,86,88];
const PLAY={ // one 8th-note step at time t; bar = which chord, n = step in bar
  sunrise(bar,n,t){ const ch=PROG[bar], pat=[0,2,1,3,2,1,3,2]; pluck(midi(ch[pat[n]]+12),t,.07); if(n===0) pluck(midi(ch[0]-12),t,.08,.9); if(n===4) pluck(midi(ch[2]-12),t,.05,.6); },
  marimba(bar,n,t){ const ch=[[53,57,60,65],[48,52,55,60],[50,53,57,62],[46,50,53,58]][bar], hit={0:0,1:2,3:3,4:1,6:2,7:3};
    if(n in hit) tone2(midi(ch[hit[n]]+12),t,.09,.28,{harm:.3,hType:'sine',hMul:4,attack:.004}); if(n===0||n===5) tone2(midi(ch[0]-12),t,.09,.4,{attack:.005}); if(n%2) hat(t,.012,.03); },
  piano(bar,n,t){ const ch=[[62,66,69,74],[57,61,64,69],[59,62,66,71],[55,59,62,67]][bar], pat=[0,1,2,3,2,1,2,3];
    tone2(midi(ch[pat[n]]),t,.06,1.1,{type:'triangle',harm:.12,hType:'sine',hMul:2,attack:.006}); if(n===0) tone2(midi(ch[0]-12),t,.07,1.8,{harm:.1,attack:.01}); },
  lofi(bar,n,t){ const ch=[[53,57,60,64],[52,55,59,62],[50,53,57,60],[48,52,55,59]][bar];
    if(n===0) ch.forEach(m=>tone2(midi(m),t,.028,1.9,{type:'triangle',attack:.06})); if(n===3||n===6) tone2(midi(ch[3]+12),t,.03,.35,{attack:.01});
    if(n===0||n===5) thump(t,.16); if(n===2||n===6) hat(t,.03,.12,1800); hat(t,n%2?.014:.008,.04); if(n===0||n===4) tone2(midi(ch[0]-12),t,.07,.7,{attack:.02}); },
  chimes(bar,n,t){ const r=Math.sin((pad.step+1)*12.9898)*43758.5453%1, x=Math.abs(r);
    if(n===0) [48,55,64].forEach((m,k)=>tone2(midi(m+[0,-2,-3,-5][bar]),t,.022,3.6,{attack:.5})); if(n%2===0||x>.6) tone2(midi(PENTA[Math.floor(x*PENTA.length)]),t,.045,1.6,{harm:.25,hType:'sine',hMul:3,attack:.004}); },
};
function openSheet(){ renderSheet(); $('sheet').classList.add('on'); $('sheet').setAttribute('aria-hidden','false'); }
function closeSheet(){ $('sheet').classList.remove('on'); $('sheet').setAttribute('aria-hidden','true'); }
function renderSheet(){ const playing=!!pad;
  $('sheet-list').innerHTML=TRACKS.map(t=>`<button class="track tap${t.id===TRACK?' on':''}${playing?' playing':''}" data-track="${t.id}" aria-pressed="${t.id===TRACK}"><span class="ic" style="background:#fff6ec">${t.ic}</span><span class="t"><b>${t.name}</b><small>${t.desc}</small></span><span class="bars on"><i></i><i></i><i></i><i></i></span></button>`).join(''); }
$('sheet').addEventListener('click',e=>{ if(e.target.closest('[data-close]')){ closeSheet(); return; }
  const b=e.target.closest('[data-track]'); if(!b) return; TRACK=b.dataset.track; padStop(true);
  if(!$('p-music').classList.contains('on')) $('p-music').click(); else musicFor(current); save(); renderSheet(); });
$('t-mpick').onclick=openSheet; $('p-mpick').onclick=openSheet;

/* ---------- Quiz room: a live quiz for friends, through one ntfy.sh topic per room ---------- */
const QZ_N=8, QZ_SECS=15, QZ_COL=['var(--pink)','var(--blue)','var(--sun)','var(--mint)'], QZ_SH=['▲','◆','●','■'];
let QZ=null, QZ_INVITE=null;
const qzURL=c=>'https://ntfy.sh/daybreak-q-'+c;
const qzCode=()=>{ const a='abcdefghjkmnpqrstuvwxyz23456789', r=new Uint8Array(6); crypto.getRandomValues(r); return [...r].map(x=>a[x%a.length]).join(''); };
function qzQuestions(code){ const r=seeded('quiz:'+code), ri=n=>Math.floor(r()*n), sh=a=>{ for(let i=a.length-1;i>0;i--){ const j=ri(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  const near=(ans,spread)=>{ const o=new Set([ans]); while(o.size<4){ const v=ans+(ri(2)?1:-1)*(1+ri(spread)); if(v>0) o.add(v); } return sh([...o]).map(String); };
  return sh(['maths','maths','ana','ana','word','word','seq','seq']).map(t=>{
    if(t==='maths'){ const a=3+ri(10), b=3+ri(10), c=1+ri(25), ans=a*b+c; return {k:'Quick maths',q:`${a} × ${b} + ${c}`,o:near(ans,12),a:String(ans)}; }
    if(t==='ana'){ const pool=DATA.ana.map(x=>x[0]), w=pool[ri(pool.length)]; let s; do s=sh([...w]).join(''); while(s===w); const o=new Set([w]); while(o.size<4) o.add(pool[ri(pool.length)]);
      return {k:'Unscramble',q:s.toUpperCase(),o:sh([...o]).map(x=>x.toUpperCase()),a:w.toUpperCase()}; }
    if(t==='word'){ const W=DATA.words, w=W[ri(W.length)], o=new Set([w]); while(o.size<4) o.add(W[ri(W.length)]); const cut=m=>m.length>64?m.slice(0,62).replace(/[\s,;]+\S*$/,'')+'…':m;
      return {k:'What does it mean?',q:w[0],o:sh([...o]).map(x=>cut(x[3])),a:cut(w[3]),long:true}; }
    const kind=ri(3), s0=1+ri(9), d=2+ri(6); let seq;
    if(kind===0) seq=[0,1,2,3,4].map(i=>s0+d*i); else if(kind===1) seq=[0,1,2,3,4].map(i=>s0*2**i); else { seq=[s0,s0+d]; while(seq.length<5) seq.push(seq[seq.length-1]+seq[seq.length-2]); }
    const ans=seq.pop(); return {k:'What comes next?',q:seq.join(', ')+', ?',o:near(ans,Math.max(4,Math.round(ans/4))),a:String(ans)}; }); }
const qzMe=()=>({n:NAME.slice(0,16),c:SWATCH[myColor],a:myPet()});
function qzSend(d){ if(!QZ) return; fetch(qzURL(QZ.code),{method:'POST',body:JSON.stringify({v:1,id:LIVE_ID,...d})}).catch(()=>{}); }
function qzOpen(code,host){ qzClose(); if(QZ_INVITE&&QZ_INVITE.code===code) QZ_INVITE=null;
  QZ={code,host,hostId:host?LIVE_ID:null,skew:null,held:[],seen:new Set(),players:{},ans:{},i:-1,phase:'lobby',qs:qzQuestions(code),t0:0,gain:{}};
  QZ.players[LIVE_ID]={...qzMe(),h:host,me:true};
  qzSend({t:'hi',h:host?1:0,...qzMe()});
  if(host&&TEAM) fetch(topicURL(),{method:'POST',body:JSON.stringify({v:2,t:'quiz',id:LIVE_ID,from:NAME,code})}).catch(()=>{});
  qzListen(); QZ.tick=setInterval(qzTick,200); const me=QZ; setTimeout(()=>{ if(QZ===me&&me.skew==null){ me.skew=0; const h=me.held; me.held=[]; h.forEach(([x,t])=>qzOn(x,t)); } },4000); show('qz'); }
function qzClose(){ if(!QZ) return; if(QZ.phase!=='final') qzSend({t:'bye'}); try{ QZ.es&&QZ.es.close(); }catch(e){} clearInterval(QZ.tick); clearTimeout(QZ.boardT); QZ=null; }
function qzListen(){ const q=QZ; try{ const es=new EventSource(qzURL(q.code)+'/sse?since=all'); q.es=es;
  es.onmessage=e=>{ if(QZ!==q) return; try{ const ev=JSON.parse(e.data); if(ev.event==='message'&&!q.seen.has(ev.id)){ q.seen.add(ev.id); qzOn(JSON.parse(ev.message),ev.time); } }catch(err){} }; }catch(e){} }
function qzOn(d,time){ if(!QZ||!d||typeof d.id!=='string') return; const q=QZ;
  if(d.t==='hi'){ if(d.id===LIVE_ID&&time){ q.skew=Date.now()/1000-time; const held=q.held; q.held=[]; held.forEach(([x,t])=>qzOn(x,t)); } const fresh=!q.players[d.id]; q.players[d.id]={n:clean(d.n,16)||'Player',c:SWATCH.includes(d.c)?d.c:'var(--violet)',a:cleanPet(d.a),h:!!d.h,me:d.id===LIVE_ID};
    if(d.h&&!q.hostId) q.hostId=d.id; if(fresh) q.pop=d.id; }
  else if(d.t==='go'&&d.id===q.hostId){ const i=Math.floor(+d.i); if(!(i>=0&&i<QZ_N)||i<=q.i) return;
    if(time&&q.skew==null){ q.held.push([d,time]); return; } // wait until we know how far this phone's clock is from the server's
    const age=time?Math.max(0,Date.now()/1000-time-q.skew):0; q.i=i; q.t0=Date.now()-(age>3?age*1000:0); q.ans[i]=q.ans[i]||{}; q.phase='q'; q.picked=null;
    if(age>QZ_SECS) return qzReveal(); }
  else if(d.t==='ans'){ const i=Math.floor(+d.i), k=Math.floor(+d.k), ms=Math.max(0,Math.min(QZ_SECS*1000,+d.ms||0)); if(!(i>=0&&i<QZ_N)||!(k>=0&&k<4)) return;
    q.ans[i]=q.ans[i]||{}; if(q.ans[i][d.id]==null) q.ans[i][d.id]={k,ms};
    if(q.phase==='q'&&i===q.i&&Object.keys(q.players).every(id=>q.ans[i][id])) return qzReveal(); }
  else if(d.t==='bye'){ if(d.id===LIVE_ID) return; delete q.players[d.id]; if(d.id===q.hostId&&q.phase!=='final'){ q.hostGone=true; clearTimeout(q.boardT); }
    else if(q.phase==='q'&&q.ans[q.i]&&Object.keys(q.players).every(id=>q.ans[q.i][id])) return qzReveal(); }
  else if(d.t==='end'&&d.id===q.hostId){ q.phase='final'; clearTimeout(q.boardT); }
  else if(d.t==='again'&&d.id===q.hostId&&d.id!==LIVE_ID&&/^[a-z0-9]{6}$/.test(d.code||'')){ q.again=d.code; }
  else return;
  if(current==='qz') renderQz(); }
const qzPts=(i,id)=>{ const a=QZ.ans[i]&&QZ.ans[i][id], Q=QZ.qs[i]; return a&&Q.o[a.k]===Q.a?Math.round(1000-500*a.ms/(QZ_SECS*1000)):0; };
function qzTotals(upto){ return Object.entries(QZ.players).map(([id,p])=>{ let t=0; for(let i=0;i<=upto;i++) t+=qzPts(i,id); return {id,...p,t,g:upto>=0?qzPts(upto,id):0}; }).sort((a,b)=>b.t-a.t||a.n.localeCompare(b.n)); }
function qzTick(){ if(!QZ||QZ.phase!=='q') return; const left=QZ_SECS-(Date.now()-QZ.t0)/1000;
  if(current==='qz'){ $('qz-t').textContent=Math.max(0,Math.ceil(left)); const bar=$('qz-bar'); if(bar) bar.style.width=Math.max(0,left/QZ_SECS*100)+'%'; }
  if(left<=0) qzReveal(); }
function qzReveal(){ const q=QZ; if(!q||q.phase!=='q') return; q.phase='reveal'; const mine=q.ans[q.i]&&q.ans[q.i][LIVE_ID], Q=q.qs[q.i];
  if(mine&&Q.o[mine.k]===Q.a) tone(1046.5,180); if(current==='qz') renderQz();
  clearTimeout(q.boardT); q.boardT=setTimeout(()=>{ if(QZ===q&&q.phase==='reveal'){ q.phase='board'; if(current==='qz') renderQz(); } },2600); }
function qzNext(){ if(!QZ||QZ.hostId!==LIVE_ID) return; const i=QZ.i+1;
  if(i>=QZ_N){ qzSend({t:'end'}); qzOn({t:'end',id:LIVE_ID}); return; }
  qzSend({t:'go',i}); qzOn({t:'go',id:LIVE_ID,i}); }
function qzRow(p,i,gain){ return `<div class="qrow${p.me?' me':''}"><span class="rk">${i+1}</span>${avHTML(p)}<span class="nm">${esc(p.n)}${p.me?' (you)':''}</span><span class="pt">${p.t}</span>${gain&&p.g?`<span class="gain">+${p.g}</span>`:''}</div>`; }
function renderQz(){ const b=$('qz-body'), q=QZ; $('qz-t').style.visibility=q&&q.phase==='q'?'visible':'hidden';
  if(!q){
    b.innerHTML=`<h1 class="gtitle">Play live with friends</h1><p class="gsub">Eight quick questions, everyone at the same time. Fastest right answers score most.</p>
      ${QZ_INVITE?`<button class="card qzcard inv tap" data-qjoin="${QZ_INVITE.code}" style="margin-top:16px"><span class="ic">🎉</span><span class="t"><b>${esc(QZ_INVITE.from)}’s room is open</b><small>Room ${QZ_INVITE.code.toUpperCase()}</small></span><span class="go">Join ›</span></button>`:''}
      <button class="btn tap" id="qz-new" style="margin-top:18px">Start a room</button>
      <div class="card" style="margin-top:14px;padding:14px 16px"><label class="caps mute" for="qz-code" style="font-size:12px">Got a room code?</label>
      <form class="addrow qj" id="qz-jform"><input id="qz-code" maxlength="6" placeholder="ABC123" autocapitalize="characters" autocomplete="off"><button class="tap">Join</button></form></div>
      <p class="mute" style="font-size:13px;margin-top:14px">Quiz scores are just for fun. They don’t count toward your streak or the leaderboard.</p>`; return; }
  const host=q.hostId===LIVE_ID, ps=Object.entries(q.players).map(([id,p])=>({id,...p}));
  if(q.hostGone){ $('qz-t').style.visibility='hidden'; b.innerHTML=`<h1 class="gtitle" style="text-align:center;margin-top:30px">The host left the room</h1><p class="gsub" style="text-align:center">Start a new room to keep playing.</p><div class="spacer"></div><div style="display:grid;gap:10px"><button class="btn tap" id="qz-new">Start a new room</button><button class="btn ghost tap" id="qz-leave">Back to today</button></div>`; return; }
  if(q.phase==='lobby'){
    b.innerHTML=`<p class="caps mute" style="text-align:center;margin-top:6px">Room code</p><div class="qzcode">${q.code.toUpperCase()}</div>
      <button class="btn ghost tap" id="qz-share" style="min-height:48px;margin-top:8px">Invite friends</button>
      <p class="caps mute" style="text-align:center;margin-top:18px">${ps.length} in the room</p>
      <div class="qzplayers">${ps.map(p=>`<div class="qzp${q.pop===p.id?' pop':''}">${avHTML(p)}<b>${esc(p.n)}</b></div>`).join('')}</div>
      <div class="spacer"></div>
      ${host?`<button class="btn tap" id="qz-start">${ps.length>1?'Start the quiz with '+ps.length:'Start the quiz'}</button>`:`<p class="qzwait">Waiting for the host to start…</p>`}`;
    q.pop=null; return; }
  const Q=q.qs[q.i], mine=q.ans[q.i]&&q.ans[q.i][LIVE_ID], answered=Object.keys(q.ans[q.i]||{}).length;
  if(q.phase==='q'||q.phase==='reveal'){
    const rev=q.phase==='reveal';
    b.innerHTML=`<p class="qkind">Question ${q.i+1} of ${QZ_N} · ${Q.k}</p><div class="qq">${esc(Q.q)}</div>
      <div class="qbar"><i id="qz-bar" style="width:${rev?0:Math.max(0,100-(Date.now()-q.t0)/QZ_SECS/10)}%"></i></div>
      <div class="qopts">${Q.o.map((o,k)=>{ const right=o===Q.a, cls=[rev&&right?'right':'',rev&&!right?'dim':'',!rev&&mine&&mine.k===k?'pick':'',!rev&&mine&&mine.k!==k?'dim':'',Q.long?'long':''].join(' ');
        return `<button class="qopt tap ${cls}" data-k="${k}" style="background:${QZ_COL[k]}"><span class="sh">${QZ_SH[k]}</span>${esc(o)}</button>`; }).join('')}</div>
      ${rev?(()=>{ const pts=qzPts(q.i,LIVE_ID); return `<div class="qres">${!mine?'Too slow!':pts?'Correct! +'+pts:'Not this time'}<small>${pts?'Quicker answers score more.':'The answer was '+esc(Q.a)}</small></div>`; })()
        :`<p class="qzwait">${mine?'Locked in. ':''}${answered} of ${ps.length} answered</p>`}`;
    return; }
  if(q.phase==='board'){ const tot=qzTotals(q.i), last=q.i>=QZ_N-1;
    b.innerHTML=`<h1 class="gtitle" style="text-align:center">${last?'That’s the quiz!':'After question '+(q.i+1)}</h1>
      <div class="qboard">${tot.slice(0,6).map((p,i)=>qzRow(p,i,true)).join('')}${tot.findIndex(p=>p.me)>5?qzRow(tot.find(p=>p.me),tot.findIndex(p=>p.me),true):''}</div>
      <div class="spacer"></div>${host?`<button class="btn tap" id="qz-next">${last?'See who won':'Next question'}</button>`:`<p class="qzwait">Waiting for the host…</p>`}`; return; }
  // final
  const tot=qzTotals(QZ_N-1), pod=[tot[1],tot[0],tot[2]], H=[70,100,52], col=['#e9ecf1','#f7d774','#f0b98a'];
  b.innerHTML=`<h1 class="gtitle" style="text-align:center">${tot[0]&&tot[0].me?'You won!':esc(tot[0]?tot[0].n:'')+' wins!'}</h1>
    <div class="podium">${pod.map((p,k)=>p?`<div>${avHTML(p)}<b>${esc(p.n)}</b><small>${p.t} pts</small><div class="blk" style="height:${H[k]}px;background:${col[k]}">${[2,1,3][k]}</div></div>`:'').join('')}</div>
    <div class="qboard">${tot.slice(3).map((p,i)=>qzRow(p,i+3)).join('')}</div>
    <div class="spacer"></div><div style="display:grid;gap:10px">${host?'<button class="btn tap" id="qz-again">New room, same friends</button>':q.again?`<button class="btn tap" data-qjoin="${q.again}">Join the next round</button>`:''}<button class="btn ghost tap" id="qz-leave">Back to today</button></div>`;
  if(!reduce&&!q.party){ q.party=true; setTimeout(()=>{ const w=b.querySelector('.podium>div:nth-child(2) .av'); if(w&&current==='qz') confetti(w); },300); } }
SCREEN_HOOKS.qz=renderQz;
$('qz-body').addEventListener('click',e=>{ const t=e.target;
  const j=t.closest('[data-qjoin]'); if(j){ qzOpen(j.dataset.qjoin,false); return; }
  if(t.closest('#qz-new')){ qzOpen(qzCode(),true); return; }
  if(t.closest('#qz-share')&&QZ){ shareText(`Join my Daybreak quiz. Room code ${QZ.code.toUpperCase()}`,'Daybreak quiz room',SITE+'?quiz='+QZ.code); return; }
  if(t.closest('#qz-start')||t.closest('#qz-next')){ qzNext(); return; }
  if(t.closest('#qz-again')&&QZ){ const code=qzCode(); qzSend({t:'again',code}); qzOpen(code,true); return; }
  if(t.closest('#qz-leave')){ qzClose(); show('today'); return; }
  const o=t.closest('.qopt'); if(o&&QZ&&QZ.phase==='q'){ const i=QZ.i; QZ.ans[i]=QZ.ans[i]||{}; if(QZ.ans[i][LIVE_ID]) return;
    const k=+o.dataset.k, ms=Math.min(QZ_SECS*1000,Date.now()-QZ.t0); qzSend({t:'ans',i,k,ms}); qzOn({t:'ans',id:LIVE_ID,i,k,ms}); if(current==='qz') renderQz(); }
});
$('qz-body').addEventListener('submit',e=>{ e.preventDefault(); const c=$('qz-code').value.toLowerCase().replace(/[^a-z0-9]/g,'');
  if(!/^[a-z0-9]{6}$/.test(c)){ toast('Room codes have 6 letters and numbers'); return; } qzOpen(c,false); });
$('qz-back').onclick=()=>{ const had=!!QZ; qzClose(); if(had&&current==='qz') renderQz(); else show('today'); };
function quizCardHTML(){ const inv=QZ_INVITE&&Date.now()/1000-QZ_INVITE.at<1800;
  return inv?`<button class="card qzcard inv tap" data-qjoin="${QZ_INVITE.code}"><span class="ic">🎉</span><span class="t"><b>${esc(QZ_INVITE.from)} opened a quiz room</b><small>Eight quick questions, live</small></span><span class="go">Join ›</span></button>`
    :`<button class="card qzcard tap" data-goto="qz"><span class="ic">⚡</span><span class="t"><b>Quiz room</b><small>A live quiz with friends, everyone at once</small></span><span class="go">Play ›</span></button>`; }
document.addEventListener('click',e=>{ const j=e.target.closest('[data-qjoin]'); if(j&&!e.target.closest('#qz-body')) qzOpen(j.dataset.qjoin,false); });

/* ---------- Save and restore (this browser only) ---------- */
const KEY='daybreak-v4';
let wiping=false;
function save(){ if(wiping) return; store.set(KEY,{day:TODAY,NAME,ALARM,myColor,off:GAMES.filter(g=>g.off).map(g=>g.id),HAB_ALL,habOn:[...habOn],apps:[...appsOn],
  music:$('p-music').classList.contains('on'),track:TRACK,hints:HINTS,S,X:X&&X.day===TODAY?{day:X.day,letters:X.letters,cur:X.cur,dir:X.dir,spent:X.spent||0,solved:X.solved}:null}); liveSoon(); }
function load(){
  let d=store.get(KEY,null);
  TEAM=store.get('daybreak-team',null);
  if(!d) return;
  NAME=clean(d.NAME,16)||NAME; ALARM=d.ALARM??ALARM; myColor=d.myColor||0;
  GAMES.forEach(g=>g.off=g.id!=='xw'&&(d.off||[]).includes(g.id)); HAB_ALL=d.HAB_ALL||HAB_ALL; habOn=new Set(d.habOn||habOn); appsOn=new Set(d.apps||appsOn);
  $('s1-name').value=NAME;
  if(d.hints===false){ HINTS=false; $('p-hints').classList.remove('on'); $('p-hints').setAttribute('aria-checked','false'); }
  if(TRACKS.some(t=>t.id===d.track)) TRACK=d.track;
  if(d.music===true){ $('p-music').classList.add('on'); $('p-music').setAttribute('aria-checked','true'); }
  if(d.day===TODAY&&d.S){ S={...S,...d.S}; if(d.X&&d.X.day===TODAY){ buildXW(); Object.assign(X,d.X); X.t0=Date.now()-(X.spent||0); } }
}
document.addEventListener('change',()=>setTimeout(save,0));

/* a new day while the app is open, or coming back to it */
function checkDay(){ if(dayKey()!==TODAY){ stopTimers(); if(BD) BD.over=true; TODAY=dayKey(); resetState(); X=null; NUDGED=[]; save(); if(['today','l1','p1'].includes(current)) show(current); else show('today'); } }
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ padStop(); syncMusicUI(); if(['g1','g2','g4','g6','g7'].includes(current)&&CLK) stopTimers(); if(current==='m3'&&X) stopTimers(); save(); return; }
  if(['g1','g2','g4','g6','g7'].includes(current)&&CLK&&CLK.id&&!timers.length){ const base=gameClock(CLK.el,CLK.id); G.elapsed=current==='g2'?()=>base()+OD.pen:current==='g7'?()=>base()+AN.pen:base; }
  if(current==='m3'&&X&&!X.solved&&!timers.length){ X.t0=Date.now()-(X.spent||0); timers.push(setInterval(()=>{ $('x-timer').textContent=fmt((Date.now()-X.t0)/1000); X.spent=Date.now()-X.t0; },250)); } checkDay(); musicFor(current); if(TEAM){ livePull(); liveSoon(); } });
setInterval(()=>{ checkDay(); if(TEAM&&!document.hidden&&['l1','s3'].includes(current)) livePull(); },45000);
setInterval(()=>{ if(TEAM&&!document.hidden) livePull(); },5*60000);

/* laptop frame: scale the phone to fit the window */
function fit(){ const ph=$('phone'); const framed=innerWidth>=600&&innerHeight>=760; ph.style.transform=framed&&innerHeight<884?`scale(${(innerHeight-60)/844})`:''; }
addEventListener('resize',fit); fit();

/* ---------- start ---------- */
load();
// invite link: ?join=CODE&team=Name
(function(){ const q=new URLSearchParams(location.search), code=(q.get('join')||'').toLowerCase();
  if(/^[a-z0-9]{6,16}$/.test(code)){ PENDING={code,name:clean(q.get('team'),24)||'a Daybreak team'}; store.set('daybreak-pending',PENDING); history.replaceState(null,'',location.pathname); }
  else PENDING=store.get('daybreak-pending',null);
  if(PENDING&&TEAM&&TEAM.code===PENDING.code){ PENDING=null; store.del('daybreak-pending'); } })();
const QPEND=(()=>{ const q=new URLSearchParams(location.search).get('quiz'); if(q&&/^[a-z0-9]{6}$/i.test(q)){ history.replaceState(null,'',location.pathname); return q.toLowerCase(); } return null; })();
if(QPEND) store.set('daybreak-qpending',QPEND);
const setupDone=!!store.get('daybreak-setup-v4',false);
if(location.hash==='#setup'||!setupDone) show('s1');
else if(PENDING){ fromSettings=false; show('s3'); }
else if(store.get('daybreak-qpending',null)){ const c=store.get('daybreak-qpending'); store.del('daybreak-qpending'); qzOpen(c,false); }
else show('today');
livePull(); liveSoon();
if('serviceWorker' in navigator&&location.protocol==='https:') addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
