// Engine simulation test: plays hundreds of funds with randomized bots that use every action
// (pitch calls, term sheets with close / renegotiate / walk away, waiting on price, update calls,
// founder support, every board decision), across modes, market conditions and team sizes.
// After every quarter it checks the fund's books for impossible states.
// Usage: node tests/engine-sim.js [index.html] [games]
const fs = require('fs'), vm = require('vm'), path = require('path');
const file = process.argv[2] || path.join(__dirname, '..', 'index.html');
const GAMES = +process.argv[3] || 1000;
const html = fs.readFileSync(file, 'utf8');
const src = html.slice(html.indexOf('// ENGINE START'), html.indexOf('// ENGINE END'));
if (!src) { console.error('FAIL: engine markers not found'); process.exit(1); }

function load() {
  const ctx = { Math, console, Object, JSON, String, Number, Array, Infinity, isFinite, Date };
  vm.createContext(ctx);
  vm.runInContext(src + `;this.A={newGame,byId,checkOptions,invest,decide,endQuarter,skipYear,doSupport,runCall,updateCall,
    sendTermSheet,closeDeal,retrade,walkAway,passDeal,waitDeal,valueOf,settle,liveStats,callHours,
    QUESTIONS,SUPPORT,MODES,TOTAL_QS,yearly:()=>!!(MODES[G.mode].yearly&&G.q>=INVEST_QS),get G(){return G}};`, ctx);
  return ctx.A;
}
const A = load();

let seedR = 1; const rnd = () => (seedR = (seedR * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const fails = []; const fail = (g, msg) => { if (fails.length < 25) fails.push(`[${g}] ${msg}`); };

// Deep scan for NaN anywhere in the game state (Infinity is allowed: some ratios use it on purpose).
function findNaN(o, p = 'G', seen = new Set()) {
  if (typeof o === 'number') return Number.isNaN(o) ? p : null;
  if (!o || typeof o !== 'object' || seen.has(o)) return null; seen.add(o);
  for (const k of Object.keys(o)) { const r = findNaN(o[k], p + '.' + k, seen); if (r) return r; }
  return null;
}
const STATUSES = new Set(['deal', 'alive', 'bridge', 'dead', 'exited']);

function checkState(tag) {
  const G = A.G;
  const nan = findNaN(G); if (nan) return fail(tag, `NaN at ${nan} (q${G.q})`);
  if (!(G.cash >= -1)) fail(tag, `negative cash ${G.cash} at q${G.q}`);
  if (G.cash > G.investable + 1) fail(tag, `cash ${G.cash} above investable ${G.investable}`);
  if (!(G.hours >= 0 && G.hours <= G.teamHours)) fail(tag, `team hours ${G.hours} outside 0..${G.teamHours}`);
  if (!(G.rep >= 0 && G.rep <= 100)) fail(tag, `reputation ${G.rep} outside 0..100`);
  for (const c of G.companies) {
    if (!STATUSES.has(c.status)) fail(tag, `${c.name} has unknown status ${c.status}`);
    if (c.owned) {
      if (!(c.own > 0 && c.own <= 1)) fail(tag, `${c.name} ownership ${c.own}`);
      if (!(c.invested > 0)) fail(tag, `${c.name} owned with invested ${c.invested}`);
      const v = A.valueOf(c); if (!(v >= 0 && isFinite(v))) fail(tag, `${c.name} value ${v}`);
    }
  }
  for (const p of G.pending) if (!A.byId(p.cid)) fail(tag, `pending decision for missing company ${p.cid}`);
}

function playGame(opts, style) {
  A.newGame(opts);
  const G = A.G, tag = `${opts.mode}/${opts.diff}/${opts.team}/seed ${opts.seed}/${style}`;
  let guard = 0;
  while (!G.over && guard++ < 80) {
    for (const id of [...G.deals]) {
      const c = A.byId(id); if (!c || c.owned || c.pitch) continue;
      // Diligence call with affordable questions.
      if (rnd() < 0.35 && G.hours >= 1) {
        const keys = A.QUESTIONS.map(q => q[0]).filter(k => !c.asked.includes(k)).sort(() => rnd() - 0.5).slice(0, 3);
        const ok = []; for (const k of keys) if (A.callHours([...ok, k]) <= G.hours) ok.push(k);
        if (ok.length) A.runCall(id, ok);
        if (c.pitch === 'lost') continue;
      }
      const r = rnd(), o = A.checkOptions(c).filter(x => x.ok);
      if (o.length && r < (style === 'eager' ? 0.6 : 0.3)) {
        const amt = pick(o).amt, cashBefore = G.cash;
        A.sendTermSheet(id, amt);
        if (!c.ts) { fail(tag, `term sheet missing on ${c.name}`); continue; }
        if (c.ts.red && rnd() < 0.5) A.retrade(id);
        if (c.ts.red && rnd() < 0.5) { A.walkAway(id); if (c.owned) fail(tag, `${c.name} owned after walking away`); }
        else {
          A.closeDeal(id);
          if (!c.owned) fail(tag, `${c.name} not owned after closing`);
          else if (Math.abs(cashBefore - G.cash - amt) > 1) fail(tag, `closing ${c.name} moved cash by ${cashBefore - G.cash}, expected ${amt}`);
        }
      } else if (r < 0.75 && c.terms && c.terms.heat === 'cold' && rnd() < 0.3) A.waitDeal(id);
      else A.passDeal(id, null);
    }
    for (const p of [...G.pending]) {
      const c = A.byId(p.cid);
      if (rnd() < 0.3 && G.hours >= 2) A.updateCall(p.cid);
      const choice = p.type === 'prorata' ? pick(['full', 'half', 'pass']) : p.type === 'crunch' ? pick(['a', 'b', 'none']) : pick(['accept', 'accept', 'decline']);
      A.decide(p.pid, choice);
    }
    for (const c of G.companies) if (c.owned && c.status === 'alive' && rnd() < 0.4) {
      const key = c.crisis && rnd() < 0.7 ? c.crisis.fix : pick(Object.keys(A.SUPPORT));
      A.doSupport(c.id, key);
    }
    checkState(tag);
    const q0 = G.q;
    if (A.yearly()) A.skipYear(); else A.endQuarter();
    if (!G.over && G.q <= q0) { fail(tag, `quarter did not advance from q${q0}`); break; }
  }
  if (!G.over) { fail(tag, `game did not finish (stuck at q${G.q})`); return null; }
  const R = G.result;
  if (!R) { fail(tag, 'no result at game end'); return null; }
  for (const k of ['tvpi', 'moic', 'dpi', 'invested', 'carry']) if (!(isFinite(R[k]) && R[k] >= 0)) fail(tag, `result ${k} = ${R[k]}`);
  if (R.netIrr != null && !isFinite(R.netIrr)) fail(tag, `net IRR ${R.netIrr}`);
  checkState(tag + '/end');
  dilemmas.push(G.dil ? G.dil.n : 0);
  return R;
}

const modes = ['class', 'full'], diffs = ['easy', 'normal', 'hard'], teams = ['solo', 'duo', 'platform'];
const results = [], dilemmas = []; const t0 = Date.now();
for (let g = 0; g < GAMES; g++) {
  seedR = g * 7919 + 17;
  const opts = { fund: 'Test Fund', mode: modes[g % 2], diff: diffs[g % 3], team: teams[Math.floor(g / 3) % 3], thesis: 'Generalist', gp: [0, 0.01, 0.02][g % 3], seed: String(1000 + g), teachMode: ['play', 'debrief', 'off'][g % 3], review: g % 2 ? 'quick' : 'cards' };
  try { const R = playGame(opts, g % 2 ? 'eager' : 'picky'); if (R && opts.mode === 'class') results.push(R.netIrr == null ? -0.2 : R.netIrr); }
  catch (e) { fail(`seed ${opts.seed}`, 'crash: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
}

// Determinism: the same seed and the same choices must give the same result.
function replay() { seedR = 42; A.newGame({ fund: 'D', mode: 'class', diff: 'normal', team: 'duo', thesis: 'Generalist', gp: 0.01, seed: '777' }); seedR = 42; return JSON.stringify(playGame({ fund: 'D', mode: 'class', diff: 'normal', team: 'duo', thesis: 'Generalist', gp: 0.01, seed: '777' }, 'eager')); }
if (replay() !== replay()) fail('determinism', 'same seed and choices gave different results');

const med = (a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; })(results);
console.log(`engine-sim: ${GAMES} games in ${((Date.now() - t0) / 1000).toFixed(1)}s · random-bot class-session median net IRR ${(med * 100).toFixed(1)}%`);
if (!(med > -0.3 && med < 0.4)) fail('balance', `random-bot median net IRR ${(med * 100).toFixed(1)}% is outside the sanity band (-30%..40%)`);
// Years 4-10 should bring a board dilemma most years.
const avgDil = dilemmas.reduce((a, b) => a + b, 0) / (dilemmas.length || 1);
console.log(`yearly dilemmas: ${avgDil.toFixed(1)} per game on average, ${dilemmas.filter(x => x === 0).length} games with none`);
if (avgDil < 3) fail('dilemmas', `only ${avgDil.toFixed(1)} yearly dilemmas per game on average (expected 3 or more)`);
if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('PASS: no impossible states, every game finished, results deterministic');
