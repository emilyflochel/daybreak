// Smoke test: clicks through the whole demo in a headless phone-sized browser and fails on any page error.
// Run: npm i -D playwright && npx playwright install chromium && node tests/smoke.js
const path = require('path');
const { chromium } = require('playwright');
const url = 'file://' + path.resolve(__dirname, '..', 'index.html');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const step = async (name, fn) => { await fn(); await page.waitForTimeout(250); console.log('ok  ', name); };
  const on = async id => { const c = await page.evaluate(() => current); if (c !== id) throw new Error(`expected screen ${id}, got ${c}`); };

  await page.goto(url);
  await step('setup', async () => {
    await on('s1'); await page.fill('#s1-name', 'Test'); await page.click('#s1-go');
    await page.click('#s2-go'); await page.fill('#s3-in', 'Jack'); await page.click('#s3-form button'); await page.click('#s3-go'); await on('today');
  });
  await step('opens straight into the app with who is up', async () => {
    if(!(await page.textContent('#up-count')).includes('in Team Hackathon')) throw new Error('who is up missing');
  });
  await step('crossword keeps your letters if you step out', async () => {
    await page.click('[data-play=xw]'); await page.click('.key[data-k=Q]');
    await page.click('#m3 [data-back]'); await on('today'); await page.click('[data-play=xw]');
    const kept = await page.evaluate(() => X.letters.includes('Q')); if (!kept) throw new Error('crossword progress lost');
    await page.click('#m3 [data-back]');
  });
  for (const k of [0, 1, 2]) await step('crossword ' + (k + 1) + ' typed in full', async () => {
    await page.evaluate(k => { dayNum = () => k; S.done.xw = false; show('today'); }, k);
    await page.click('[data-play=xw]');
    const g = await page.evaluate(() => PUZ.grid.join(''));
    for (let i = 0; i < 25; i++) { if (g[i] === '#') continue; await page.evaluate(i => { X.cur = i; }, i); await page.click(`.key[data-k=${g[i]}]`); }
    await page.waitForTimeout(1300); await on('m4');
  });
  await step('solved screen shows the game leaderboard', async () => {
    if (await page.isHidden('#c-lb')) throw new Error('game leaderboard missing'); await page.click('#b-backgames'); await on('today'); });
  await step('Sunrise Sort moves a same-colour run together', async () => {
    await page.click('[data-play=sort]');
    await page.evaluate(() => { SO.j[6] = [2, 1, 1]; SO.j[7] = []; renderSort(); });
    await page.click('[data-j="6"]'); await page.click('[data-j="7"]');
    const r = await page.evaluate(() => [SO.j[6].join(), SO.j[7].join()]); if (r[0] !== '2' || r[1] !== '1,1') throw new Error('run did not move together: ' + r);
    await page.click('#g1 [data-back]'); await on('today');
  });
  await step('Sunrise Sort (shortcut)', async () => { await page.click('[data-play=sort]'); await page.keyboard.press('Backquote'); await page.waitForTimeout(900); await on('m4'); await page.click('#b-backgames'); });
  await step('Odd One Out played', async () => {
    await page.click('[data-play=odd]');
    for (let r = 0; r < 5; r++) { const at = await page.evaluate(() => OD.at); await page.click(`[data-o="${at}"]`); await page.waitForTimeout(350); }
    await page.waitForTimeout(900); await on('m4'); await page.click('#b-backgames');
  });
  await step('Birdsong played', async () => {
    await page.click("[data-play=bird]");
    if (new Set(await page.evaluate(() => BD.seq)).size < 4) throw new Error('song should use all four birds');
    for (let r = 1; r <= 6; r++) {
      await page.waitForFunction(r => BD.round === r && !document.getElementById('g3-birds').classList.contains('wait'), r, { timeout: 10000 });
      for (const b of await page.evaluate(() => BD.seq.slice(0, BD.len))) { await page.click(`[data-b="${b}"]`); await page.waitForTimeout(120); }
      await page.waitForTimeout(900);
    }
    await on('m4'); if (!(await page.textContent('#c-lb')).includes('Birdsong')) throw new Error('game leaderboard missing'); await page.click('#b-backgames');
  });
  await step('Quick Maths played', async () => {
    await page.click('[data-play=maths]');
    const t = async v => { const i = await page.evaluate(v => QM.tiles.findIndex(t => !t.used && t.v === v), v); await page.click(`[data-t="${i}"]`); };
    await t(25); await page.click('[data-op="×"]'); await t(9); await t(225); await page.click('[data-op="−"]'); await t(7);
    await page.click('#g4-check'); await page.waitForTimeout(900); await on('m4');
    if (!(await page.textContent('#c-lb')).includes('7 off')) throw new Error('maths should rank by distance from 211'); await page.click('#b-backgames'); await on('g5');
  });
  await step('a finished game is not replayed', async () => {
    await page.click('#b-backgames').catch(()=>{}); await page.evaluate(() => show('today'));
    const before = await page.evaluate(() => S.times.sort); await page.click('[data-play=sort]'); await on('today');
    if (await page.evaluate(() => S.times.sort) !== before) throw new Error('time overwritten');
    await page.evaluate(() => show('g5'));
  });
  await step('leaderboard and settings', async () => {
    await page.click('[data-goto=l1]'); await on('l1'); await page.click('[data-per=week]'); if(!(await page.textContent('#lb-body')).toLowerCase().includes('pts')) throw new Error('week board missing'); await page.click('[data-seg=bygame]'); await page.click('[data-per=today]');
    await page.click('[data-tab=me]'); await on('p1'); await page.click('#p-plus');
  });
  await step('progress survives a refresh', async () => { await page.reload(); await page.waitForTimeout(500); await on('today'); });
  await step('start your day loops to a fresh morning', async () => {
    await page.click('[data-goto=m6], [data-go=m6]').catch(async () => { await page.evaluate(() => show('m6')); });
    await page.evaluate(() => show('m6'));
    if (await page.isHidden('#m6 .weather')) throw new Error('weather missing on Start your day'); await page.click('#m6 [data-f=Calm]');
    if (!(await page.evaluate(() => S.feeling === 'Calm'))) throw new Error('feeling not saved'); await page.click('#b-startday'); await page.waitForTimeout(1200); await on('today');
  });
  await browser.close();
  if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); process.exit(1); }
  console.log('All good');
})().catch(e => { console.error(e); process.exit(1); });
