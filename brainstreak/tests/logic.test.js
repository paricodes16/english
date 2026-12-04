/* Run with:  node tests/logic.test.js
   Verifies the syllogism engine, every question generator (by recomputing each
   answer independently), the game engine and the saved-data code.
   No installs needed. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const store = {};
const sandbox = { console, Math, Date, JSON, Set, Map, Array, Object, String, Number, RegExp,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
['syllogism.js', 'questions.js', 'game.js', 'store.js'].forEach(f => {
  const p = path.join(__dirname, '../js', f);
  if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), sandbox, { filename: f });
});
const BS = sandbox.BS;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { console.error('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 4).join('\n       ')); process.exitCode = 1; }
}
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const P = c => AZ.indexOf(c) + 1;
const C = n => AZ[n - 1];
const SEEDS = 150;

/* =============================================================== */
console.log('Syllogism engine (known textbook cases)');
const A = 0, B = 1, Cc = 2;
const st = (t, x, y) => ({ t, x, y });
const follows = (prem, c) => BS.syl.follows(prem, c);
test('All A are B + All B are C: All A are C, Some A are C and Some C are A follow; No A is C does not', () => {
  const pr = [st('all', A, B), st('all', B, Cc)];
  assert.ok(follows(pr, st('all', A, Cc)) && follows(pr, st('some', A, Cc)) && follows(pr, st('some', Cc, A)));
  assert.ok(!follows(pr, st('no', A, Cc)) && !follows(pr, st('all', Cc, A)));
});
test('Some A are B + All B are C: Some A are C follows', () => assert.ok(follows([st('some', A, B), st('all', B, Cc)], st('some', A, Cc))));
test('No A is B + Some C are B: Some C are not A follows', () => assert.ok(follows([st('no', A, B), st('some', Cc, B)], st('somenot', Cc, A))));
test('No A is B: No B is A follows (conversion)', () => assert.ok(follows([st('no', A, B), st('all', B, Cc)], st('no', B, A))));
test('All A are B gives Some A are B and Some B are A (every group has members)', () => {
  const pr = [st('all', A, B), st('all', B, Cc)];
  assert.ok(follows(pr, st('some', A, B)) && follows(pr, st('some', B, A)));
});
test('All A are B + Some B are C: Some A are C and No A is C form an either-or pair', () => {
  const ev = BS.syl.evaluate([st('all', A, B), st('some', B, Cc)], st('some', A, Cc), st('no', A, Cc));
  assert.strictEqual(ev.outcome, 'either'); assert.ok(!ev.f1 && !ev.f2 && ev.either);
});
test('Some A are B + Some B are C: Some A are C / No A is C is either-or', () => {
  assert.strictEqual(BS.syl.evaluate([st('some', A, B), st('some', B, Cc)], st('some', A, Cc), st('no', A, Cc)).outcome, 'either');
});
test('All A are C and No A is C are NOT complementary when both can be false: outcome is neither', () => {
  assert.strictEqual(BS.syl.evaluate([st('all', A, B), st('some', B, Cc)], st('all', A, Cc), st('no', A, Cc)).outcome, 'neither');
});
test('both and only-one outcomes', () => {
  const pr = [st('all', A, B), st('all', B, Cc)];
  assert.strictEqual(BS.syl.evaluate(pr, st('all', A, Cc), st('some', A, Cc)).outcome, 'both');
  assert.strictEqual(BS.syl.evaluate(pr, st('all', A, Cc), st('no', A, Cc)).outcome, 'only1');
  assert.strictEqual(BS.syl.evaluate(pr, st('no', A, Cc), st('some', Cc, A)).outcome, 'only2');
});
test('every world has all three groups non-empty, and counterexamples really falsify', () => {
  BS.syl.allWorlds().forEach(w => [0, 1, 2].forEach(s => assert.ok(w.some(r => (r >> s) & 1))));
  const pr = [st('some', A, B), st('all', B, Cc)], c = st('all', A, Cc);
  const ev = BS.syl.evaluate(pr, c, st('some', A, Cc));
  assert.ok(ev.counter1 && !BS.syl.holds(c, ev.counter1) && pr.every(p => BS.syl.holds(p, ev.counter1)));
  assert.strictEqual(ev.counter2, null);
});

/* =============================================================== */
console.log('Question generators (each answer recomputed independently)');
const TYPES = [];
Object.keys(BS.GENERATORS).forEach(cat => BS.GENERATORS[cat].forEach(g => TYPES.push({ cat, type: g.type, fn: g.fn })));
test('there are 21 question types across 4 categories', () => { assert.strictEqual(TYPES.length, 21); assert.strictEqual(BS.CATS.length, 4); });

function eachQuestion(type, fn) {
  const g = TYPES.find(t => t.type === type);
  for (let level = 1; level <= 3; level++) for (let seed = 1; seed <= SEEDS; seed++) {
    const q = g.fn(BS.mulberry32(seed * 7919 + level), level);
    assert.ok(BS.validQuestion(q), type + ' L' + level + ' seed ' + seed + ' is invalid');
    fn(q, level, seed);
  }
}
const picked = q => q.options[q.answer];

test('every type produces valid questions at every level (unique options, answer in range, explanation)', () => {
  TYPES.forEach(t => eachQuestion(t.type, () => { }));
});
test('alpha-nth', () => eachQuestion('alpha-nth', q => { assert.strictEqual(P(picked(q)), q.meta.ansPos);
  if (q.meta.kind === 'nth1') assert.strictEqual(q.meta.ansPos, q.meta.side === 'left' ? q.meta.k : 27 - q.meta.k);
  else { const lp = q.meta.s1 === 'left' ? q.meta.m : 27 - q.meta.m; assert.strictEqual(q.meta.ansPos, q.meta.dir === 'right' ? lp + q.meta.shift : lp - q.meta.shift); assert.ok(q.meta.ansPos >= 1 && q.meta.ansPos <= 26); } }));
test('alpha-mirror', () => eachQuestion('alpha-mirror', q => {
  if (q.meta.kind === 'mirror') { assert.strictEqual(P(picked(q)), 27 - q.meta.p); assert.strictEqual(P(picked(q)) + q.meta.p, 27); }
  else assert.strictEqual(Number(picked(q)), Math.abs(27 - 2 * q.meta.p) - 1); }));
test('alpha-between', () => eachQuestion('alpha-between', q => {
  const m = q.meta; const expected = m.kind === 'between1' ? Math.abs(m.p - m.q) - 1 : Math.abs(m.a - (27 - m.b)) - 1;
  assert.strictEqual(Number(picked(q)), expected); }));
test('alpha-series follows its stated rule', () => eachQuestion('alpha-series', q => {
  const t = q.meta.terms, m = q.meta; assert.strictEqual(picked(q), m.ans);
  assert.strictEqual(q.tiles.length, (m.kind === 'series-mirror' || m.kind === 'series-pairs') ? 4 : (m.kind === 'series-alt' ? 7 : 6));
  assert.strictEqual(t[t.length - 1], m.ans);
  if (m.kind === 'series-step') t.forEach((x, i) => i && assert.strictEqual(P(x) - P(t[i - 1]), m.k));
  if (m.kind === 'series-alt') t.forEach((x, i) => { if (i >= 2) assert.strictEqual(P(x) - P(t[i - 2]), i % 2 === 0 ? m.a : -m.b); });
  if (m.kind === 'series-mirror') t.forEach((x, i) => { assert.strictEqual(P(x[0]) + P(x[1]), 27); if (i) assert.strictEqual(P(x[0]) - P(t[i - 1][0]), 1); });
  if (m.kind === 'series-gap') t.forEach((x, i) => i && assert.strictEqual(P(x) - P(t[i - 1]), i));
  if (m.kind === 'series-pairs') t.forEach((x, i) => { assert.strictEqual(P(x[1]) - P(x[0]), 2); if (i) assert.strictEqual(P(x[0]) - P(t[i - 1][0]), 4); }); }));
test('alpha-code: one consistent rule maps the example and the answer', () => {
  const enc = (w, mode, k) => w.split('').map((c, i) => C(mode === 'fwd' ? P(c) + k : mode === 'back' ? P(c) - k : mode === 'mirror' ? 27 - P(c) : P(c) + i + 1)).join('');
  eachQuestion('alpha-code', q => { const m = q.meta; assert.strictEqual(enc(m.w1, m.mode, m.k), m.c1); assert.strictEqual(enc(m.w2, m.mode, m.k), picked(q)); assert.ok(q.prompt.includes(m.c1)); }); });
test('alpha-sort', () => eachQuestion('alpha-sort', q => { const m = q.meta, s = m.word.split('').sort();
  assert.strictEqual(picked(q), m.fromRight ? s[s.length - m.k] : s[m.k - 1]); }));

const isSq = n => Number.isInteger(Math.sqrt(n));
const isPrime = n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
test('num-series and num-missing follow the named rule', () => {
  ['num-series', 'num-missing'].forEach(type => eachQuestion(type, q => {
    const t = q.meta.terms, key = q.meta.key; assert.strictEqual(Number(picked(q)), t[q.meta.idx]); assert.strictEqual(t.length, 6);
    const d = t.map((x, i) => i ? x - t[i - 1] : null).slice(1);
    switch (key) {
      case 'arith': assert.ok(d.every(x => x === d[0])); break;
      case 'geom': t.forEach((x, i) => i && assert.strictEqual(x / t[i - 1], t[1] / t[0])); break;
      case 'squares': assert.ok(t.every(isSq)); t.forEach((x, i) => i && assert.strictEqual(Math.sqrt(x) - Math.sqrt(t[i - 1]), 1)); break;
      case 'incdiff': d.forEach((x, i) => i && assert.strictEqual(x - d[i - 1], 1)); break;
      case 'altadd': d.forEach((x, i) => i >= 2 && assert.strictEqual(x, d[i - 2])); break;
      case 'sqk': { const k = t[0] - Math.pow(Math.round(Math.sqrt(t[0] - (t[0] - 0))), 2); const n0 = [2, 3, 4, 5, 6, 7, 8].find(n => [-1, 1, 2, 3].some(kk => t.every((x, i) => x === Math.pow(n + i, 2) + kk))); assert.ok(n0 !== undefined); break; }
      case 'fib': t.forEach((x, i) => i >= 2 && assert.strictEqual(x, t[i - 1] + t[i - 2])); break;
      case 'muladd': assert.ok([2, 3].some(m => { const c = t[1] - m * t[0]; return t.every((x, i) => !i || x === m * t[i - 1] + c); })); break;
      case 'cubes': assert.ok(t.every(x => Number.isInteger(Math.round(Math.cbrt(x))) && Math.round(Math.cbrt(x)) ** 3 === x)); break;
      case 'primes': assert.ok(t.every(isPrime)); { const all = []; for (let i = 2; all.length < 40; i++) if (isPrime(i)) all.push(i); const s = all.indexOf(t[0]); t.forEach((x, i) => assert.strictEqual(x, all[s + i])); } break;
      case 'sqdiff': d.forEach((x, i) => assert.strictEqual(x, (i + 1) ** 2)); break;
      case 'altop': t.forEach((x, i) => i && assert.strictEqual(x, i % 2 === 1 ? t[i - 1] * 2 : t[i - 1] + 3)); break;
      case 'tri': t.forEach(x => assert.ok(isSq(8 * x + 1))); d.forEach((x, i) => i && assert.strictEqual(x - d[i - 1], 1)); break;
      case 'nn1': t.forEach(x => { const n = Math.floor(Math.sqrt(x)); assert.strictEqual(n * (n + 1), x); }); break;
      case 'cubeplus': assert.ok([1, 2, 3, 4].some(n0 => t.every((x, i) => x === (n0 + i) ** 3 + (n0 + i)))); break;
      default: assert.fail('unknown rule ' + key);
    }
  }));
});
test('num-odd: exactly one number breaks the shared property, and it is the answer', () => eachQuestion('num-odd', q => {
  const { nums, odd, kind } = q.meta;
  const props = { multiple: n => [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].filter(k => nums.filter(x => x % k === 0).length === 4 && n % k !== 0), even: n => n % 2 === 0, square: isSq, prime: isPrime, digitsum: n => String(n).split('').reduce((s, d) => s + +d, 0) === 9 };
  if (kind === 'multiple') { const ks = nums.map(() => 0); assert.ok(props.multiple(odd).length >= 1); assert.ok(nums.filter(n => props.multiple(odd).some(k => n % k !== 0)).includes(odd)); }
  else assert.strictEqual(JSON.stringify(nums.filter(n => !props[kind](n))), JSON.stringify([odd]));
  assert.strictEqual(Number(picked(q)), odd); assert.strictEqual(q.options.length, 5); }));
test('num-digits: recount from the digits', () => eachQuestion('num-digits', q => {
  const d = q.meta.digits; let c = 0;
  for (let i = 0; i < d.length; i++) {
    if (q.meta.rule === 'triple' && d[i] === q.meta.m && d[i - 1] === q.meta.x && d[i + 1] === q.meta.y) c++;
    if (q.meta.rule === 'class' && d[i] % 2 === 1 && d[i - 1] !== undefined && d[i - 1] % 2 === 0 && d[i + 1] !== undefined && d[i + 1] % 2 === 0) c++;
    if (q.meta.rule === 'notfollowed' && d[i] === 3 && d[i + 1] !== 7) c++;
  }
  assert.strictEqual(Number(picked(q)), c); }));
test('num-sort', () => eachQuestion('num-sort', q => { const m = q.meta, s = m.digits.slice().sort((a, b) => m.asc ? a - b : b - a);
  assert.strictEqual(Number(picked(q)), m.fromRight ? s[s.length - m.k] : s[m.k - 1]); assert.notStrictEqual(m.digits[0], 0); assert.strictEqual(new Set(m.digits).size, m.digits.length); assert.ok(m.digits.every(Number.isInteger)); }));
test('num-same', () => eachQuestion('num-same', q => { const d = q.meta.digits, s = d.slice().sort((a, b) => a - b);
  assert.strictEqual(Number(picked(q)), d.filter((x, i) => x === s[i]).length); }));
test('num-multiples (counted by brute force)', () => eachQuestion('num-multiples', q => { const { k, lo, hi } = q.meta; let c = 0; for (let n = lo + 1; n < hi; n++) if (n % k === 0) c++;
  assert.strictEqual(Number(picked(q)), c); }));

test('pos-row', () => eachQuestion('pos-row', q => { const m = q.meta;
  if (m.kind === 'total') { const N = m.L + m.R - 1; assert.strictEqual(Number(picked(q)), N); assert.strictEqual(N - m.L + 1, m.R); }
  else { assert.strictEqual(Number(picked(q)), m.T - m.L + 1); assert.ok(m.L <= m.T); } }));
test('pos-rank', () => eachQuestion('pos-rank', q => { const m = q.meta;
  if (m.kind === 'bottom') assert.strictEqual(Number(picked(q)), m.N - m.r + 1);
  else if (m.kind === 'total') { const N = m.a + m.b - 1; assert.strictEqual(Number(picked(q)), N); assert.strictEqual(N - m.a + 1, m.b); }
  else { const A = m.a, Bp = m.N - m.b + 1; assert.ok(A < Bp); assert.strictEqual(Number(picked(q)), Bp - A - 1); } }));
test('pos-swap (simulated)', () => eachQuestion('pos-swap', q => { const { L, R, M } = q.meta, N = Number(picked(q));
  const bLeft = N - R + 1; assert.strictEqual(bLeft, M); assert.ok(L >= 1 && L <= N); assert.notStrictEqual(L, bLeft); }));
test('pos-between (simulated)', () => eachQuestion('pos-between', q => { const { L, btw, R } = q.meta, N = Number(picked(q));
  const aPos = L, bPos = L + btw + 1; assert.strictEqual(N - bPos + 1, R); }));
test('pos-element', () => eachQuestion('pos-element', q => { const m = q.meta, row = m.row; assert.strictEqual(new Set(row).size, row.length);
  let idx;
  if (m.kind === 'e1') { const base = m.side === 'left' ? m.m : row.length + 1 - m.m; idx = (m.dir === 'right' ? base + m.sh : base - m.sh) - 1; }
  else if (m.kind === 'e2') idx = m.dir === 'right' ? m.xi + m.sh : m.xi - m.sh;
  else idx = m.xj + m.b - m.a;
  assert.ok(idx >= 0 && idx < row.length); assert.strictEqual(Number(picked(q)), row[idx]); }));
test('pos-pattern (recounted)', () => eachQuestion('pos-pattern', q => { const t = q.meta.tokens, V = 'AEIOU'; const kind = x => /\d/.test(x) ? 'd' : V.includes(x) ? 'v' : 'c'; let c = 0;
  for (let i = 0; i < t.length; i++) { const p = t[i - 1], n = t[i + 1];
    if (q.meta.level === 1 && kind(t[i]) !== 'd' && n && kind(n) === 'd') c++;
    if (q.meta.level === 2 && kind(t[i]) === 'd' && p && kind(p) === 'v' && n && kind(n) === 'c') c++;
    if (q.meta.level === 3 && kind(t[i]) === 'c' && p && kind(p) === 'd' && n && kind(n) === 'v') c++; }
  assert.strictEqual(Number(picked(q)), c); }));

function parseClue(text, names) {
  const nm = '(' + names.join('|') + ')'; let m;
  if ((m = text.match(new RegExp('^' + nm + ' sits immediately to the left of ' + nm + '\\.$')))) return s => s[m[2]] === s[m[1]] + 1;
  if ((m = text.match(new RegExp('^' + nm + ' sits immediately to the right of ' + nm + '\\.$')))) return s => s[m[2]] === s[m[1]] - 1;
  if ((m = text.match(new RegExp('^' + nm + ' sits somewhere to the left of ' + nm + '\\.$')))) return s => s[m[1]] < s[m[2]];
  if ((m = text.match(new RegExp('^' + nm + ' sits at one of the two ends\\.$')))) return (s, n) => s[m[1]] === 0 || s[m[1]] === n - 1;
  if ((m = text.match(new RegExp('^' + nm + ' does not sit at either end\\.$')))) return (s, n) => s[m[1]] !== 0 && s[m[1]] !== n - 1;
  if ((m = text.match(new RegExp('^' + nm + ' sits somewhere between ' + nm + ' and ' + nm + '\\.$')))) return s => (s[m[2]] < s[m[1]] && s[m[1]] < s[m[3]]) || (s[m[3]] < s[m[1]] && s[m[1]] < s[m[2]]);
  if ((m = text.match(new RegExp('^Exactly (one person sits|(\\d+) people sit) between ' + nm + ' and ' + nm + '\\.$')))) { const w = m[2] ? +m[2] : 1; return s => Math.abs(s[m[3]] - s[m[4]]) - 1 === w; }
  throw new Error('cannot parse clue: ' + text);
}
test('pos-arrange: re-parsing the clue text and brute-forcing every seating gives exactly one solution, matching the answer', () => {
  const perm = (a) => a.length <= 1 ? [a] : a.flatMap((x, i) => perm(a.slice(0, i).concat(a.slice(i + 1))).map(p => [x].concat(p)));
  eachQuestion('pos-arrange', q => {
    const m = q.meta, tests = m.clues.map(c => parseClue(c, m.names)), n = m.names.length;
    const sols = perm(m.names).filter(order => { const s = {}; order.forEach((nme, i) => { s[nme] = i; }); return tests.every(t => t(s, n)); });
    assert.strictEqual(sols.length, 1, 'expected exactly one arrangement, got ' + sols.length);
    assert.strictEqual(JSON.stringify(sols[0]), JSON.stringify(m.arrangement));
    assert.strictEqual(picked(q), sols[0][m.k]);
    assert.ok(m.clues.length >= 3 && m.clues.length <= n + 3);
  });
});

// Independent syllogism checker written differently: it tries every assignment of 3 individuals... uses region lists directly.
test('syllogism: the generator\'s answer matches an independent evaluation', () => {
  const regionsHave = (set) => [1, 2, 3, 4, 5, 6, 7].filter(r => (r >> set) & 1);
  const check = (st, occ) => { const X = st.x, Y = st.y, inX = r => (r >> X) & 1, inY = r => (r >> Y) & 1; const both = occ.filter(r => inX(r) && inY(r)).length, onlyX = occ.filter(r => inX(r) && !inY(r)).length;
    return st.t === 'all' ? onlyX === 0 : st.t === 'no' ? both === 0 : st.t === 'some' ? both > 0 : onlyX > 0; };
  eachQuestion('syllogism', q => {
    const m = q.meta, worlds = []; for (let mask = 1; mask < 128; mask++) { const occ = []; for (let r = 1; r <= 7; r++) if (mask >> (r - 1) & 1) occ.push(r); if ([0, 1, 2].every(s => occ.some(r => (r >> s) & 1))) worlds.push(occ); }
    const ok = worlds.filter(w => m.premises.every(p => check(p, w))); assert.ok(ok.length > 0);
    const f1 = ok.every(w => check(m.concl[0], w)), f2 = ok.every(w => check(m.concl[1], w)), eith = !f1 && !f2 && ok.every(w => check(m.concl[0], w) || check(m.concl[1], w));
    const outcome = f1 && f2 ? 'both' : f1 ? 'only1' : f2 ? 'only2' : eith ? 'either' : 'neither';
    assert.strictEqual(outcome, m.outcome); assert.strictEqual(q.options[q.answer], BS.OUTCOME_LABELS[BS.OUTCOMES.indexOf(outcome)]);
    assert.strictEqual(q.statements.length, 2); assert.strictEqual(q.conclusions.length, 2); assert.strictEqual(new Set(m.names).size, 3);
    assert.ok(q.syl.diagram.length > 0 && q.syl.diagram.every(r => r >= 1 && r <= 7));
    m.premises.forEach(p => assert.ok(check(p, q.syl.diagram), 'diagram must fit the statements'));
  });
});
test('syllogism: all five outcomes occur regularly (so answers cannot be guessed)', () => {
  const count = {}; for (let s = 1; s <= 400; s++) { const q = TYPES.find(t => t.type === 'syllogism').fn(BS.mulberry32(s), 2); count[q.meta.outcome] = (count[q.meta.outcome] || 0) + 1; }
  BS.OUTCOMES.forEach(o => assert.ok((count[o] || 0) >= 20, o + ' only ' + (count[o] || 0) + '/400'));
});
test('answer positions are spread across the options (no fixed "always B")', () => {
  const pos = [0, 0, 0, 0]; for (let s = 1; s <= 600; s++) { const q = BS.generate(BS.mulberry32(s), { cats: ['alphabet', 'number', 'position'], level: 2 }); if (q.options.length === 4) pos[q.answer]++; }
  pos.forEach(c => assert.ok(c > 80, 'position counts ' + pos.join(',')));
});
test('generate(): honours categories, avoids recent questions, and never fails', () => {
  const rng = BS.mulberry32(5), seen = [];
  for (let i = 0; i < 200; i++) { const q = BS.generate(rng, { cats: ['number'], level: 1 + i % 3, avoid: seen.slice(-20) }); assert.strictEqual(q.cat, 'number'); assert.ok(BS.validQuestion(q)); seen.push(q.key); }
  const rng2 = BS.mulberry32(6), keys = []; for (let i = 0; i < 40; i++) { const q = BS.generate(rng2, { level: 1, avoid: keys.slice(-20) }); assert.ok(!keys.slice(-20).includes(q.key)); keys.push(q.key); }
});
test('same seed gives the same questions (needed for the Daily Challenge)', () => {
  const a = BS.generate(BS.mulberry32(99), { level: 2 }), b = BS.generate(BS.mulberry32(99), { level: 2 }); assert.strictEqual(JSON.stringify(a), JSON.stringify(b));
});
test('ordinals are correct', () => { [[1, '1st'], [2, '2nd'], [3, '3rd'], [4, '4th'], [11, '11th'], [12, '12th'], [13, '13th'], [21, '21st'], [22, '22nd'], [23, '23rd'], [101, '101st'], [111, '111th']].forEach(([n, s]) => assert.strictEqual(BS.ord(n), s)); });
test('no question text contains "undefined", "NaN" or stray placeholders', () => {
  for (let s = 1; s <= 400; s++) { const q = BS.generate(BS.mulberry32(s), { level: 1 + s % 3 }); const all = [q.prompt, q.explain].concat(q.options, q.tiles || [], q.statements || [], q.conclusions || []).join(' ');
    assert.ok(!/undefined|NaN|\[object|null/.test(all), q.type + ': ' + all.slice(0, 200)); }
});

/* =============================================================== */
if (BS.Game) {
  console.log('Game engine');
  const mk = (o) => new BS.Game(Object.assign({ mode: 'run', seed: 1 }, o));
  const correctChoice = g => g.q.answer, wrongChoice = g => (g.q.answer + 1) % g.q.options.length;
  test('a run starts with 3 lives, streak 0 and a question', () => { const g = mk(); g.next(); assert.strictEqual(g.lives, 3); assert.strictEqual(g.streak, 0); assert.ok(g.q); });
  test('correct answers build the streak and score, with a growing bonus capped at 10', () => {
    const g = mk(); let last = 0; const pts = [];
    for (let i = 0; i < 14; i++) { g.next(); const r = g.answer(correctChoice(g), null); assert.ok(r.correct); assert.strictEqual(r.streak, i + 1); pts.push(r.points); last = g.score; }
    assert.strictEqual(pts[0], 10); assert.strictEqual(pts[1], 12); assert.strictEqual(pts[5], 20); assert.strictEqual(pts[11], 30); assert.strictEqual(pts[13], 30); assert.strictEqual(g.best, 14);
  });
  test('a wrong answer resets the streak, costs a life, keeps the best streak, and scores nothing', () => {
    const g = mk(); for (let i = 0; i < 4; i++) { g.next(); g.answer(correctChoice(g), null); } const before = g.score;
    g.next(); const r = g.answer(wrongChoice(g), null);
    assert.ok(!r.correct && r.streak === 0 && r.lives === 2 && r.points === 0 && g.best === 4 && g.score === before);
  });
  test('a timeout (choice -1) counts as wrong', () => { const g = mk(); g.next(); const r = g.answer(-1, 0); assert.ok(!r.correct && r.timedOut && g.lives === 2); });
  test('the run ends after the third mistake, and nothing more can be answered', () => {
    const g = mk(); for (let i = 0; i < 3; i++) { g.next(); g.answer(wrongChoice(g), null); } assert.ok(g.over && g.lives === 0); assert.throws(() => g.answer(0, null));
  });
  test('time bonus rewards quick answers', () => {
    const a = mk(), b = mk(); a.next(); b.next(); const fast = a.answer(correctChoice(a), 0.9).points, slow = b.answer(correctChoice(b), 0.1).points; assert.ok(fast > slow); assert.strictEqual(fast, 10 + 9); });
  test('milestone messages appear at 5, 10 and 20 in a row', () => {
    const g = mk(); const marks = []; for (let i = 0; i < 20; i++) { g.next(); const r = g.answer(correctChoice(g), null); if (r.milestone) marks.push(i + 1); } assert.strictEqual(JSON.stringify(marks), JSON.stringify([5, 10, 15, 20])); });
  test('difficulty rises with the streak in auto mode and can be fixed', () => {
    const g = mk(); assert.strictEqual(g.currentLevel(), 1); for (let i = 0; i < 4; i++) { g.next(); g.answer(correctChoice(g), null); } assert.strictEqual(g.currentLevel(), 2);
    for (let i = 0; i < 6; i++) { g.next(); g.answer(correctChoice(g), null); } assert.strictEqual(g.currentLevel(), 3);
    const f = mk({ difficulty: 3 }); assert.strictEqual(f.currentLevel(), 3); });
  test('practice mode has unlimited lives and honours the chosen category', () => {
    const g = mk({ mode: 'practice', cats: ['syllogism'] }); for (let i = 0; i < 6; i++) { g.next(); assert.strictEqual(g.q.cat, 'syllogism'); g.answer(wrongChoice(g), null); } assert.ok(!g.over); });
  test('the same question is not repeated within a run', () => { const g = mk({ seed: 3 }); const keys = new Set(); for (let i = 0; i < 60; i++) { g.next(); assert.ok(!keys.has(g.q.key), 'repeat'); keys.add(g.q.key); g.answer(correctChoice(g), null); } });
  test('daily challenge: 10 fixed questions, same for the same date, different on another date, no lives lost', () => {
    const d1 = new BS.Game({ mode: 'daily', dateKey: '2026-11-30' }), d2 = new BS.Game({ mode: 'daily', dateKey: '2026-11-30' }), d3 = new BS.Game({ mode: 'daily', dateKey: '2026-12-01' });
    const keys = g => { const k = []; while (!g.over) { g.next(); k.push(g.q.key); g.answer(wrongChoice(g), null); } return k; };
    const k1 = keys(d1), k2 = keys(d2), k3 = keys(d3); assert.strictEqual(k1.length, 10); assert.strictEqual(JSON.stringify(k1), JSON.stringify(k2)); assert.notStrictEqual(JSON.stringify(k1), JSON.stringify(k3)); assert.strictEqual(d1.correct, 0); assert.ok(d1.over);
    const cats = new Set(); const d4 = new BS.Game({ mode: 'daily', dateKey: '2026-12-02' }); while (!d4.over) { d4.next(); cats.add(d4.q.cat); d4.answer(d4.q.answer, null); } assert.ok(cats.size >= 3); assert.strictEqual(d4.correct, 10);
  });
  test('accuracy and summary are reported', () => { const g = mk(); for (let i = 0; i < 4; i++) { g.next(); g.answer(i % 2 ? wrongChoice(g) : correctChoice(g), null); } const s = g.summary(); assert.strictEqual(s.answered, 4); assert.strictEqual(s.correct, 2); assert.strictEqual(s.accuracy, 50); });
}

/* =============================================================== */
if (BS.Store) {
  console.log('Saved data');
  const day = (n) => { const d = new Date(2026, 10, 30); d.setDate(d.getDate() + n); return BS.Store.dayKey(d); };
  test('day streak counts consecutive days with enough answers, and does not break until the day ends', () => {
    const days = {}; days[day(-3)] = 6; days[day(-2)] = 5; days[day(-1)] = 9;
    assert.strictEqual(BS.Store.dayStreak(days, day(0)), 3, 'today not yet played: yesterday still counts');
    days[day(0)] = 5; assert.strictEqual(BS.Store.dayStreak(days, day(0)), 4);
    days[day(0)] = 4; assert.strictEqual(BS.Store.dayStreak(days, day(0)), 3, 'fewer than 5 answers today does not count yet');
    assert.strictEqual(BS.Store.dayStreak({}, day(0)), 0);
    const gap = {}; gap[day(-5)] = 9; gap[day(-1)] = 9; assert.strictEqual(BS.Store.dayStreak(gap, day(0)), 1);
  });
  test('ranks follow XP', () => { assert.strictEqual(BS.Store.rank(0).name, 'Rookie'); assert.ok(BS.Store.rank(100000).name !== 'Rookie'); const r = BS.Store.rank(250); assert.ok(r.next > 250); });
  test('corrupted or hostile saved data is cleaned, never trusted', () => {
    store['brainstreak-v1'] = JSON.stringify({ stats: { answered: 'x', correct: -5, xp: 1e99, best: 'many', byCat: { alphabet: { a: 5, c: 99 }, evil: { a: 1, c: 1 } } }, days: { '2026-11-30': 'lots', 'not-a-date': 5 }, settings: { timer: 'hax', difficulty: 99, motion: 'yes' }, daily: { '2026-11-30': { score: 99, total: 10 } } });
    const s = BS.Store.load(); assert.strictEqual(s.stats.answered, 0); assert.strictEqual(s.stats.correct, 0); assert.ok(s.stats.xp < 1e9); assert.strictEqual(s.stats.best, 0);
    assert.ok(!('evil' in s.stats.byCat)); assert.ok(s.stats.byCat.alphabet.c <= s.stats.byCat.alphabet.a); assert.strictEqual(JSON.stringify(s.days), '{}');
    assert.strictEqual(s.settings.timer, 'normal'); assert.strictEqual(s.settings.difficulty, 'auto'); assert.strictEqual(s.settings.motion, false); assert.ok(s.daily['2026-11-30'].score <= 10);
    store['brainstreak-v1'] = '{not json'; assert.strictEqual(BS.Store.load().stats.answered, 0);
  });
  test('recording answers updates totals, per-category accuracy, XP, best streak and today\'s count', () => {
    delete store['brainstreak-v1']; const s = BS.Store.load(), today = BS.Store.dayKey(new Date());
    BS.Store.record(s, 'alphabet', true, 12, 3); BS.Store.record(s, 'alphabet', false, 0, 0); BS.Store.record(s, 'syllogism', true, 10, 4);
    assert.strictEqual(s.stats.answered, 3); assert.strictEqual(s.stats.correct, 2); assert.strictEqual(s.stats.xp, 22); assert.strictEqual(s.stats.best, 4);
    assert.strictEqual(JSON.stringify(s.stats.byCat.alphabet), JSON.stringify({ a: 2, c: 1 })); assert.strictEqual(s.days[today], 3);
    const again = BS.Store.load(); assert.strictEqual(again.stats.answered, 3);
  });
  test('weakest category needs enough attempts before it is named', () => {
    const s = BS.Store.load(); s.stats.byCat = { alphabet: { a: 10, c: 9 }, number: { a: 10, c: 4 }, position: { a: 3, c: 0 }, syllogism: { a: 0, c: 0 } };
    assert.strictEqual(BS.Store.weakest(s.stats), 'number'); assert.strictEqual(BS.Store.weakest({ byCat: { alphabet: { a: 2, c: 0 } } }), null);
  });
  test('daily results are recorded once per day (first attempt counts)', () => {
    delete store['brainstreak-v1']; const s = BS.Store.load(); assert.ok(BS.Store.recordDaily(s, '2026-11-30', 7, 10)); assert.ok(!BS.Store.recordDaily(s, '2026-11-30', 9, 10)); assert.strictEqual(s.daily['2026-11-30'].score, 7);
  });
}

console.log('\n' + passed + ' checks passed' + (process.exitCode ? ', some FAILED' : ''));
