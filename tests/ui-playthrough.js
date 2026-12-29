// Browser test: plays whole funds through the real interface by clicking, the way a student
// would, on a laptop and a phone, in Cinematic and Calm presentation. It fails on any page error,
// sideways scrolling, a screen that gets stuck, content left invisible by an animation, a broken
// class or result code, or a save that does not resume.
// Usage: node tests/ui-playthrough.js [index.html]
const path = require('path');
const { chromium, devices } = require('playwright');
const file = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const ENGAGE = process.env.ENGAGE ? [] : null;
const fails = []; const fail = m => { if (fails.length < 30) fails.push(m); };

let seedR = 7; const rnd = () => (seedR = (seedR * 16807) % 2147483647) / 2147483647;

let lastClickError = '';
async function clickFirst(p, sel) {
  const el = p.locator(sel).first();
  if (await el.count() === 0) return false;
  try { await el.click({ timeout: 4000 }); return true; } catch (e) { lastClickError = sel + ': ' + e.message.split('\n').slice(0, 6).join(' | '); return false; }
}

async function playThrough(p, tag, { seed, mode = 'class', motion = 'cine', checkSave = false, joinClass = false }) {
  await p.goto(file);
  await p.evaluate(o => { try { localStorage.clear(); } catch (e) {} Object.assign(START, o); }, { seed, mode, motion, tutorial: false });
  if (joinClass) await p.evaluate(() => { const c = { seed: START.seed, mode: START.mode, diff: 'normal', thesis: 'Generalist', gp: 0.01, teachMode: 'play', teach: true, review: 'cards', motion: START.motion, team: 'duo' };
    c.code = classCodeFor(c); START.cls = c; START.studentName = 'Test Student'; Object.assign(START, c); });
  await p.click('[data-act="start"]');
  let steps = 0, lastKey = '', same = 0, saved = false;
  while (steps++ < 900) {
    const s = await p.evaluate(() => ({ over: !!G.over, q: G.q, tab: G.tab, stage: G.stage, modal: G.modal && G.modal.type, lines: !!(G.modal && G.modal.lines), pending: G.pending.length, endScreen: !!document.querySelector('main.end') }));
    if (s.over && s.endScreen && !s.modal) break;
    const key = JSON.stringify(s) + steps % 1;
    same = key === lastKey ? same + 1 : 0; lastKey = key;
    if (same > 25) {
      fail(`${tag}: stuck on ${key}. Last failed click: ${lastClickError}`);
      const shot = path.join(__dirname, 'output', tag.replace(/\W+/g, '-') + '-stuck.png');
      require('fs').mkdirSync(path.dirname(shot), { recursive: true });
      await p.screenshot({ path: shot, fullPage: false }).catch(() => {});
      break;
    }
    if (steps % 40 === 0) {
      const w = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (w > 1) fail(`${tag}: page scrolls sideways by ${w}px at q${s.q} (${s.tab}/${s.modal || s.stage})`);
    }
    // Save and resume once, mid-game.
    if (checkSave && !saved && s.q >= 3 && !s.modal && !s.over) {
      saved = true; await p.waitForTimeout(500);
      await p.reload();
      if (!(await clickFirst(p, '[data-act="resume"]'))) { fail(`${tag}: no resume button after reload at q${s.q}`); break; }
      const q2 = await p.evaluate(() => G && G.q);
      if (q2 !== s.q) fail(`${tag}: resumed at q${q2}, expected q${s.q}`);
      continue;
    }
    const m = s.modal;
    // Engagement log: was this screen a real decision, and how much did it ask the student to read?
    if (ENGAGE) {
      const choice = ['report', 'invest', 'call', 'neg'].includes(m) || (!m && s.tab === 'deals' && s.stage === 'pitch') || (!m && s.pending > 0 && s.tab === 'port');
      const info = await p.evaluate(() => { const el = document.querySelector('.modal') || document.querySelector('.pitch:not(.pitch-ghost)') || document.querySelector('main');
        return { words: el ? el.innerText.split(/\s+/).filter(Boolean).length : 0, next: document.querySelector('.pitch [data-act="nextPitch"]') ? 1 : 0 }; });
      ENGAGE.push({ tag, q: s.q, screen: m || (s.tab + '/' + s.stage), choice: choice && !info.next, words: info.words });
    }
    if (m === 'lesson') await clickFirst(p, '[data-act="lessonOk"]');
    else if (m === 'turn') await clickFirst(p, '[data-act="turnGo"]');
    else if (m === 'events') await clickFirst(p, '[data-act="evNext"]');
    else if (m === 'tut') await clickFirst(p, '[data-act="tutClose"]');
    else if (m === 'confirmEnd') await clickFirst(p, '[data-act="forceEnd"]');
    else if (m === 'invest') await clickFirst(p, '[data-act="confirmInvest"]');
    else if (m === 'report') {
      const r = rnd();
      if (r < 0.2 && await clickFirst(p, '[data-act="ddRetrade"]')) continue;
      await clickFirst(p, r < 0.35 ? '[data-act="ddWalk"]' : '[data-act="ddClose"]');
    } else if (m === 'call' && !s.lines) {
      const n = 1 + Math.floor(rnd() * 2);
      for (let k = 0; k < n; k++) await clickFirst(p, '.q:not([disabled]):not(.on)');
      if (!(await clickFirst(p, '[data-act="runCall"]:not([disabled])'))) await clickFirst(p, '[data-act="close"]');
    } else if (m === 'call') {
      if (rnd() < 0.4 && await clickFirst(p, '.modal [data-act="openInvest"]:not([disabled])')) continue;
      await clickFirst(p, '[data-act="close"]');
    } else if (m === 'wrap') {
      if (!(await clickFirst(p, '[data-act="wrapGo"]'))) await clickFirst(p, '[data-act="close"]');
    } else if (m) {
      if (!(await clickFirst(p, '.modal [data-act="close"]'))) await p.keyboard.press('Escape');
    } else if (s.over) {
      await clickFirst(p, '[data-act="close"]');
    } else if (s.tab === 'deals' && s.stage === 'intro' && await p.locator('[data-act="startPitches"]').count()) {
      await clickFirst(p, '[data-act="startPitches"]');
    } else if (s.tab === 'deals' && s.stage === 'pitch') {
      const card = '.pitch:not(.pitch-ghost) ';
      if (await clickFirst(p, card + '[data-act="nextPitch"]')) continue;
      const r = rnd();
      if (r < 0.25 && await clickFirst(p, card + '[data-act="openCall"]:not([disabled])')) continue;
      if (r < 0.55 && await clickFirst(p, card + '[data-act="openInvest"]:not([disabled])')) continue;
      await clickFirst(p, card + '[data-act="passDeal"]');
    } else if (s.pending > 0) {
      if (s.tab !== 'port') await clickFirst(p, '[data-act="tab"][data-k="port"]');
      else {
        if (rnd() < 0.3 && await clickFirst(p, '[data-act="sup"]:not([disabled])')) continue;
        const btns = p.locator('[data-act="decide"]:not([disabled])'); const n = await btns.count();
        if (n) await btns.nth(Math.floor(rnd() * n)).click({ timeout: 4000 }).catch(() => {});
        else await clickFirst(p, '.hud [data-act="skip"], .hud [data-act="end"]');
      }
    } else {
      // Look at another tab now and then, then move time forward.
      if (rnd() < 0.15) { await clickFirst(p, `[data-act="tab"][data-k="${['net', 'fund', 'market', 'log', 'port'][Math.floor(rnd() * 5)]}"]`); continue; }
      if (await clickFirst(p, '.hud [data-act="toEnd"]')) continue;
      if (!(await clickFirst(p, '.hud [data-act="skip"]'))) await clickFirst(p, '.hud [data-act="end"], .wrapup [data-act="end"]');
    }
  }
  const end = await p.evaluate(() => ({ over: !!(G && G.over), screen: !!document.querySelector('main.end'), cls: G && G.classCode, code: G && G.over && G.classCode ? resultCode() : '' }));
  if (!end.over || !end.screen) { fail(`${tag}: did not reach the end screen in ${steps} steps`); return; }
  if (joinClass) {
    if (!end.cls) fail(`${tag}: game was not linked to the class`);
    const back = await p.evaluate(c => { const r = parseResultCode(c); return r.err || (r.r && r.r.n === 'Test Student' ? null : 'student name lost'); }, end.code);
    if (back) fail(`${tag}: result code did not read back: ${back}`);
  }
  await p.waitForTimeout(2500);
  const stuck = await p.evaluate(() => [...document.querySelectorAll('.beat')].filter(e => +getComputedStyle(e).opacity < 0.99).length);
  if (stuck) fail(`${tag}: ${stuck} elements left invisible after animations`);
  console.log(`  ${tag}: finished in ${steps} steps`);
}

(async () => {
  const b = await chromium.launch(); const t0 = Date.now();
  const runs = [
    ['laptop cinematic class', { viewport: { width: 1280, height: 860 } }, { seed: '4242', checkSave: true, joinClass: true }],
    ['phone calm class', { ...devices['iPhone 13'] }, { seed: '9001', motion: 'calm' }],
    ['laptop full fund', { viewport: { width: 1366, height: 768 } }, { seed: '31337', mode: 'full' }],
  ];
  // SEEDS=1,2,3 plays extra class sessions on those seeds, alternating phone and laptop.
  if (process.env.SEEDS) process.env.SEEDS.split(',').forEach((sd, i) => runs.push([`extra ${i % 2 ? 'phone' : 'laptop'} seed ${sd}`, i % 2 ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 800 } }, { seed: sd.trim(), motion: i % 3 ? 'cine' : 'calm' }]));
  // QUICK=1 plays one full class session only (about 2 minutes) for small changes.
  if (process.env.QUICK) runs.splice(1);
  for (const [tag, ctxOpt, opt] of runs) {
    const ctx = await b.newContext(ctxOpt); const p = await ctx.newPage();
    p.on('pageerror', e => fail(`${tag}: page error: ${e.message}`));
    p.on('dialog', d => d.dismiss().catch(() => {}));
    seedR = 7 + opt.seed.length;
    try { await playThrough(p, tag, opt); } catch (e) { fail(`${tag}: crashed: ${e.message.split('\n')[0]}`); }
    await ctx.close();
  }
  // Class codes must round-trip every combination of settings.
  const ctx = await b.newContext(); const p = await ctx.newPage(); p.on('pageerror', e => fail(`codes: page error: ${e.message}`));
  await p.goto(file);
  const bad = await p.evaluate(() => {
    const out = [];
    for (const mode of ['class', 'full']) for (const diff of ['easy', 'normal', 'hard']) for (const teachMode of ['play', 'debrief', 'off'])
      for (const team of ['solo', 'duo', 'platform']) for (const review of ['cards', 'quick']) for (const motion of ['cine', 'calm']) for (const gp of GP_OPTS) {
        const o = { seed: '123456', mode, diff, thesis: THESES[2], gp, teachMode, team, review, motion };
        const r = parseClassCode(classCodeFor(o));
        if (!r || ['mode', 'diff', 'thesis', 'gp', 'teachMode', 'team', 'review', 'motion'].some(k => r[k] !== o[k])) out.push(JSON.stringify(o));
      }
    if (parseClassCode('123456-CN01020X')) out.push('a code with a bad check letter was accepted');
    return out.slice(0, 5);
  });
  bad.forEach(x => fail('class code did not round-trip: ' + x));
  await b.close();
  console.log(`ui-playthrough: ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (ENGAGE) require('fs').writeFileSync(process.env.ENGAGE, JSON.stringify(ENGAGE));
  if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log('PASS: full playthroughs on laptop and phone, save/resume, class and result codes');
})();
