/* Smoke test: two players on phones, a team made by one and joined by the other through the invite link,
   every game played through the real UI. ntfy.sh is replaced by an in-memory fake so it runs offline.
   Run: npx http-server or python3 -m http.server 8123 in the repo root, then: node tests/smoke.js [url] */
const {chromium}=require('playwright');
const URL_=process.argv[2]||'http://localhost:8123/';
const topics={}; let seq=0;
async function fakeNtfy(route){
  const req=route.request(), u=new URL(req.url()), topic=u.pathname.split('/')[1];
  if(req.method()==='POST'){ (topics[topic]=topics[topic]||[]).push({id:'m'+(++seq),time:Math.floor(Date.now()/1000)+seq,event:'message',message:req.postData()}); return route.fulfill({status:200,body:'{}',headers:{'access-control-allow-origin':'*'}}); }
  if(u.pathname.endsWith('/sse')) return route.fulfill({status:200,body:'retry: 300\n\n'+(topics[topic]||[]).map(m=>'data: '+JSON.stringify(m)+'\n\n').join(''),headers:{'access-control-allow-origin':'*','content-type':'text/event-stream'}});
  const lines=(topics[topic]||[]).map(m=>JSON.stringify(m)).join('\n');
  return route.fulfill({status:200,body:lines,headers:{'access-control-allow-origin':'*'}});
}
const errors=[]; let step=0;
const ok=(cond,msg)=>{ step++; if(!cond){ console.error('FAIL '+step+': '+msg); process.exitCode=1; } else console.log('ok '+step+': '+msg); };
async function phone(browser){
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true});
  await ctx.route(/ntfy\.sh/,fakeNtfy); await ctx.route(/fonts\.(googleapis|gstatic)|open-meteo/,r=>r.abort());
  const p=await ctx.newPage(); p.on('pageerror',e=>errors.push(e.message)); return p;
}
const visible=(p,id)=>p.evaluate(id=>document.getElementById(id).classList.contains('on'),id);
async function setup(p,name){
  await p.fill('#s1-name',name); await p.click('#s1-go'); await p.waitForTimeout(400);
  await p.click('#s2-go'); await p.waitForTimeout(400);
}
async function solveCrossword(p){
  await p.click('#t-list [data-play="xw"]'); await p.waitForTimeout(400);
  ok(await visible(p,'m3'),'crossword opens');
  const grid=await p.evaluate(()=>PUZ.grid.join(''));
  for(let i=0;i<25;i++){ if(grid[i]==='#') continue; await p.click(`.cell[data-i="${i}"]`); await p.click(`.key[data-k="${grid[i]}"]`); }
  await p.waitForTimeout(1300);
  ok(await visible(p,'m4'),'crossword solved screen');
  await p.click('#b-backgames'); await p.waitForTimeout(400);
}
async function playOthers(p){
  // Odd One Out: tap the odd tile each round
  await p.click('#t-list [data-play="odd"]'); await p.waitForTimeout(400);
  for(let r=0;r<5;r++){ const at=await p.evaluate(()=>OD.at); await p.click(`.otile[data-o="${at}"]`); await p.waitForTimeout(400); }
  await p.waitForTimeout(500); ok(await visible(p,'m4'),'Odd One Out finished'); await p.click('#b-backgames'); await p.waitForTimeout(300);
  // Quick Maths: one sum then submit
  await p.click('#t-list [data-play="maths"]'); await p.waitForTimeout(400);
  await p.click('.qt[data-t="0"]'); await p.click('.qop[data-op="×"]'); await p.click('.qt[data-t="1"]'); await p.click('#g4-check');
  await p.waitForTimeout(900); ok(await visible(p,'m4'),'Quick Maths submitted'); await p.click('#b-backgames'); await p.waitForTimeout(300);
  // Birdsong: get the first round wrong on purpose after listening
  await p.click('#t-list [data-play="bird"]'); await p.waitForTimeout(3200);
  const seq=await p.evaluate(()=>BD.seq.slice(0,3));
  for(const b of seq) await p.click(`.bird[data-b="${b}"]`);
  await p.waitForTimeout(3600); const wrong=(await p.evaluate(()=>BD.seq[0])+1)%4; await p.click(`.bird[data-b="${wrong}"]`);
  await p.waitForTimeout(900); ok(await visible(p,'m4'),'Birdsong over'); ok((await p.textContent('#c-time')).includes('3 notes'),'Birdsong scored 3 notes'); await p.click('#b-backgames'); await p.waitForTimeout(300);
  // Sunrise Sort: solve with a small search in the page
  await p.click('#t-list [data-play="sort"]'); await p.waitForTimeout(400);
  const path=await p.evaluate(()=>{ const key=s=>s.map(j=>j.join('')).join('|'); const done=s=>s.every(j=>!j.length||(j.length===4&&j.every(x=>x===j[0])));
    const seen=new Set(); const q=[[SO.j.map(a=>a.slice()),[]]]; seen.add(key(q[0][0]));
    while(q.length){ const [s,p]=q.shift(); if(done(s)) return p;
      for(let i=0;i<8;i++){ const a=s[i]; if(!a.length) continue; for(let j=0;j<8;j++){ const b=s[j]; if(i===j||b.length>=4||(b.length&&b[b.length-1]!==a[a.length-1])) continue;
        const n=s.map(x=>x.slice()), c=a[a.length-1]; let k=0; while(k<a.length&&a[a.length-1-k]===c) k++; k=Math.min(k,4-b.length); for(let t=0;t<k;t++) n[j].push(n[i].pop());
        const kk=key(n); if(!seen.has(kk)){ seen.add(kk); q.push([n,[...p,[i,j]]]); } } } if(seen.size>300000) return null; } return null; });
  ok(!!path,'Sunrise Sort has a solution ('+(path&&path.length)+' moves)');
  for(const [i,j] of path){ await p.click(`.jar[data-j="${i}"]`); await p.click(`.jar[data-j="${j}"]`); }
  await p.waitForTimeout(900); ok(await visible(p,'m4'),'Sunrise Sort solved'); await p.click('#b-backgames'); await p.waitForTimeout(300);
  // Mini Sudoku: one wrong number shows red, then fill in the answer
  await p.click('#t-list [data-play="sudo"]'); await p.waitForTimeout(400);
  const su=await p.evaluate(()=>({sol:SU.p.sol,given:SU.p.given}));
  ok(su.given.filter(x=>x).length>=10&&su.given.filter(x=>x).length<=20,'Sudoku has '+su.given.filter(x=>x).length+' starting numbers');
  ok(await p.evaluate(()=>sudokuCount(SU.p.given,3))===1,'Sudoku has exactly one answer');
  const blanks=su.given.map((v,i)=>v?null:i).filter(i=>i!=null);
  const b0=blanks[0], wrongN=su.sol.find((v,i)=>v!==su.sol[b0]&&(Math.floor(i/6)===Math.floor(b0/6))&&su.given[i]);
  if(wrongN){ await p.click(`.sc[data-i="${b0}"]`); await p.click(`.snum[data-n="${wrongN}"]`); ok(await p.evaluate(()=>document.querySelectorAll('#g6-grid .bad').length>0),'Sudoku clash shows red'); }
  for(const i of blanks){ await p.click(`.sc[data-i="${i}"]`); await p.click(`.snum[data-n="${su.sol[i]}"]`); }
  await p.waitForTimeout(900); ok(await visible(p,'m4'),'Mini Sudoku solved'); await p.click('#b-backgames'); await p.waitForTimeout(300);
  // Anagram: a wrong guess resets, reveal adds 30 seconds, then type the rest
  await p.click('#t-list [data-play="ana"]'); await p.waitForTimeout(400);
  const words=await p.evaluate(()=>AN.words); ok(words.map(w=>w.length).join()==='5,6,7','Anagram words are 5, 6 and 7 letters');
  const tapWord=async w=>{ for(const ch of w){ const i=await p.evaluate(ch=>AN.tiles.findIndex((x,k)=>x===ch&&!AN.used[k]),ch); await p.click(`.atile[data-t="${i}"]`); } await p.waitForTimeout(800); };
  await tapWord(words[0]); ok(await p.evaluate(()=>AN.r===1),'Anagram word 1 solved');
  await p.click('#g7-reveal'); await p.waitForTimeout(900); ok(await p.evaluate(()=>AN.r===2&&AN.pen===30),'Reveal moves on with a 30s penalty');
  await p.keyboard.type(words[2].toLowerCase()); await p.waitForTimeout(1300);
  ok(await visible(p,'m4'),'Anagram solved by typing'); ok(await p.evaluate(()=>S.times.ana>=30),'Anagram time includes the penalty');
  ok((await p.textContent('#b-backgames')).includes('See how you did'),'all seven done');
  await p.click('#b-backgames'); await p.waitForTimeout(500); ok(await visible(p,'g5'),'All done screen');
}
(async()=>{
  const browser=await chromium.launch();
  // Player A makes a team
  const a=await phone(browser); await a.goto(URL_); await a.waitForTimeout(500);
  ok(await visible(a,'s1'),'first open shows setup');
  await setup(a,'Emily');
  await a.fill('#s3-in','Early Birds'); await a.click('#s3-form button'); await a.waitForTimeout(600);
  ok((await a.textContent('#s3-h'))==='Early Birds','team created');
  const team=await a.evaluate(()=>TEAM); ok(/^[a-z0-9]{10}$/.test(team.code),'team code looks right');
  await a.click('#s3-go'); await a.waitForTimeout(500);
  ok(await visible(a,'today'),'lands on Today');
  ok((await a.textContent('#t-no')).startsWith('#'),'puzzle number shown');
  await solveCrossword(a);
  ok(!(await a.isHidden('#t-streak')),'streak shows after a game');
  // Player B opens the invite link
  const b=await phone(browser); await b.goto(URL_+'?join='+team.code+'&team='+encodeURIComponent(team.name)); await b.waitForTimeout(500);
  await setup(b,'Bob');
  ok((await b.textContent('#s3-h'))==='You’re invited','invite screen');
  await b.click('#s3-join'); await b.waitForTimeout(800);
  ok((await b.textContent('#s3-h'))==='Early Birds','joined the team');
  ok((await b.textContent('#s3-body')).includes('Emily'),'sees Emily in members');
  await b.click('#s3-go'); await b.waitForTimeout(800);
  ok((await b.textContent('#t-up')).includes('Emily'),'Who’s up shows Emily');
  await solveCrossword(b);
  ok((await b.textContent('#c-lb')).includes('Emily'),'crossword top 3 includes Emily');
  // A sees B on the leaderboard and plays the rest
  await a.click('#tabbar [data-tab="friends"]'); await a.waitForTimeout(1200);
  ok((await a.textContent('#lb-body')).includes('Bob'),'Emily sees Bob on the leaderboard');
  await a.click('[data-per="week"]'); await a.waitForTimeout(300); ok((await a.textContent('#lb-body')).includes('points'),'week view');
  await a.click('[data-seg="bygame"]'); await a.waitForTimeout(300); ok((await a.textContent('#lb-body')).includes('Quick Maths'),'week by game');
  await a.click('#tabbar [data-tab="today"]'); await a.waitForTimeout(300);
  await playOthers(a);
  await a.click('#g5 [data-goto="m6"]'); await a.waitForTimeout(500); ok(await visible(a,'m6'),'Start your day');
  await a.click('#b-startday'); await a.waitForTimeout(1200); ok(await visible(a,'today'),'back to Today after Start my day');
  ok((await a.textContent('#t-list')).includes('New puzzles in'),'shows countdown to tomorrow');
  // word of the day quiz
  await a.click('#t-list [data-go="m2a"]'); await a.waitForTimeout(300);
  if(await a.evaluate(()=>puzNo()>1)){ const yw=await a.evaluate(()=>quizFor().y[0]); await a.click(`.opt[data-w="${yw}"]`); ok(await a.evaluate(()=>S.quiz),'word quiz answered'); }
  else ok(await a.isHidden('#w-quiz'),'no yesterday quiz on day 1');
  await a.click('#w-done'); await a.waitForTimeout(300);
  // refresh keeps progress
  await a.reload(); await a.waitForTimeout(600);
  ok(await visible(a,'today'),'reload opens Today'); ok((await a.textContent('#t-count')).startsWith('7 of 7'),'progress kept after reload');
  // settings
  await a.click('#tabbar [data-tab="me"]'); await a.waitForTimeout(300); ok((await a.textContent('#p-team'))==='Early Birds','settings shows team');
  // Dawnling: hatched and happy after playing, items unlock by streak
  ok(await a.evaluate(()=>petState().mood==='happy'&&petState().lv===1),'Dawnling hatched and happy');
  await a.click('#p-pet'); await a.waitForTimeout(300); ok(await visible(a,'pet'),'Dawnling screen opens');
  await a.click('.witem[data-item="sprout"]'); ok(await a.evaluate(()=>PET.hat==='sprout'),'can wear an unlocked item');
  await a.click('.witem[data-item="cap"]'); ok(await a.evaluate(()=>PET.hat==='sprout'),'locked item stays locked');
  await a.click('#pet-tabs [data-slot="col"]'); await a.click('.witem[data-col="2"]'); ok(await a.evaluate(()=>myColor===2),'colour changes');
  await a.fill('#pet-name','Nova'); await a.press('#pet-name','Enter'); await a.waitForTimeout(200); ok(await a.evaluate(()=>PET.name==='Nova'),'can rename the Dawnling');
  // draw your own: a cat-like outline becomes the body
  await a.click('[data-draw="pet"]'); await a.waitForTimeout(400); ok(await visible(a,'draw'),'drawing screen opens');
  const box=await a.locator('#dr-c').boundingBox(), sc=box.width/600;
  const pts=[[150,250],[170,110],[240,200],[360,200],[430,110],[450,250],[470,380],[400,480],[300,500],[200,480],[130,380],[150,250]];
  await a.mouse.move(box.x+pts[0][0]*sc,box.y+pts[0][1]*sc); await a.mouse.down(); for(const [x,y] of pts.slice(1)) await a.mouse.move(box.x+x*sc,box.y+y*sc,{steps:4}); await a.mouse.up();
  ok(await a.evaluate(()=>!!DR.shape&&document.querySelector('#dr-prev svg')!==null),'sketch turns into a live preview');
  await a.click('#dr-use'); await a.waitForTimeout(400); ok(await a.evaluate(()=>shapeOk(PET.shape)&&current==='pet'),'drawn shape saved');
  ok(await a.evaluate(()=>{ const c=cleanPet(JSON.parse(JSON.stringify(myPet()))); return shapeOk(c.b)&&c.f===favGame(); }),'shape and favourite game reach teammates intact');
  await a.click('#pet-back'); await a.waitForTimeout(300);
  // music picker
  await a.click('#p-mpick'); await a.waitForTimeout(300); await a.click('.track[data-track="lofi"]'); await a.waitForTimeout(600);
  ok(await a.evaluate(()=>TRACK==='lofi'&&!!pad&&pad.track==='lofi'),'music picker plays the chosen track');
  for(const t of ['marimba','piano','chimes','sunrise']){ await a.click(`.track[data-track="${t}"]`); await a.waitForTimeout(400); }
  ok(await a.evaluate(()=>pad&&pad.track==='sunrise'),'every track plays without errors');
  await a.click('#sheet .btn[data-close]'); await a.waitForTimeout(400); await a.click('#p-music'); await a.waitForTimeout(200);
  // Quiz room: Emily hosts, Bob joins from the team invite, both answer every question
  await a.click('#tabbar [data-tab="friends"]'); await a.waitForTimeout(400);
  await a.click('#lb-quiz [data-goto="qz"]'); await a.waitForTimeout(300); await a.click('#qz-new'); await a.waitForTimeout(800);
  const room=await a.evaluate(()=>QZ.code); ok(/^[a-z0-9]{6}$/.test(room),'quiz room made');
  await b.click('#tabbar [data-tab="friends"]'); await b.waitForTimeout(1500);
  ok((await b.textContent('#lb-quiz')).includes('Emily opened a quiz room'),'Bob sees the quiz invite');
  await b.click('#lb-quiz [data-qjoin]'); await b.waitForTimeout(2500); await a.waitForTimeout(1500);
  ok((await a.textContent('#qz-body')).includes('Bob'),'host sees Bob in the room');
  await a.click('#qz-start');
  for(let i=0;i<8;i++){
    await b.waitForFunction(i=>QZ&&QZ.i===i&&QZ.phase==='q',i,{timeout:10000});
    const right=await a.evaluate(()=>QZ.qs[QZ.i].o.indexOf(QZ.qs[QZ.i].a));
    await a.click(`.qopt[data-k="${right}"]`); await b.click(`.qopt[data-k="${(right+1)%4}"]`);
    await a.waitForFunction(()=>QZ.phase==='board',null,{timeout:12000});
    await a.click('#qz-next');
  }
  await b.waitForFunction(()=>QZ&&QZ.phase==='final',null,{timeout:10000});
  ok((await a.textContent('#qz-body')).includes('You won!'),'host wins with all right answers');
  ok((await b.textContent('#qz-body')).includes('Emily wins!'),'Bob sees Emily win');
  ok(await b.evaluate(()=>qzTotals(7).find(p=>p.me).t===0),'wrong answers score nothing');
  // Bob sees Emily's Sudoku and Anagram scores on the leaderboard
  await b.click('#qz-leave'); await b.waitForTimeout(300); await b.click('#tabbar [data-tab="friends"]'); await b.waitForTimeout(1500);
  await b.click('[data-per="today"]'); await b.click('[data-seg="bygame"]'); await b.waitForTimeout(300);
  const bg=await b.evaluate(()=>[...document.querySelectorAll('#lb-body details')].map(d=>d.textContent).join(' | '));
  ok(bg.includes('Mini Sudoku')&&bg.includes('Anagram'),'new games listed on the leaderboard');
  ok(await b.evaluate(()=>todayRank('sudo').some(p=>p.n==='Emily')&&todayRank('ana').some(p=>p.n==='Emily')),'Bob sees Emily’s Sudoku and Anagram times');
  ok(errors.length===0,'no page errors'+(errors.length?': '+errors.join(' | '):''));
  await browser.close();
})().catch(e=>{ console.error(e); process.exit(1); });
