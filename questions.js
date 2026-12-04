/* =====================================================================
   BRAINSTREAK: question generators. No browser code, so it can be tested in Node.

   Every generator takes a random function (rng) and a difficulty level (1-3)
   and returns a question:
     { type, prompt, tiles?, statements?, conclusions?, options[], answer (index),
       explain, meta, secs, reveal? , syl? }
   "meta" holds the raw numbers used, so tests can recompute each answer
   independently of the generator.
   Questions are made fresh every time from a seeded random function, which
   is how the Daily Challenge gives everyone the same 10 questions each day.
   ===================================================================== */
(function () {
  var BS = (globalThis.BS = globalThis.BS || {});

  /* ---------- random helpers ---------- */
  BS.mulberry32 = function (a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  BS.hashString = function (s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  function ri(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function shuffle(rng, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  BS.ord = ord;

  var AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function pos(c) { return AZ.indexOf(c) + 1; }
  function ch(n) { return AZ[n - 1]; }

  // Build four (or `count`) options from the right answer plus candidate wrong answers.
  function build(rng, correct, cands, count) {
    count = count || 4;
    var seen = {}; seen[String(correct)] = true;
    var opts = [String(correct)];
    shuffle(rng, cands.map(String)).forEach(function (c) {
      if (opts.length < count && !seen[c]) { seen[c] = true; opts.push(c); }
    });
    opts = shuffle(rng, opts);
    return { options: opts, answer: opts.indexOf(String(correct)) };
  }

  function numCands(correct, min, extra) {
    var out = [], offs = [1, 2, 3, 4, 5, 6, 8, 10, 12];
    offs.forEach(function (o) { out.push(correct + o); out.push(correct - o); });
    (extra || []).forEach(function (e) { out.push(e); });
    return out.filter(function (n) { return n >= min && n !== correct; });
  }
  function letterCands(p) {
    var out = [];
    for (var d = -3; d <= 3; d++) { if (d && p + d >= 1 && p + d <= 26) out.push(ch(p + d)); }
    if (27 - p !== p) out.push(ch(27 - p));
    return out;
  }

  /* =====================================================================
     ALPHABET
     ===================================================================== */
  function alphaNth(rng, level) {
    if (level === 1) {
      var k = ri(rng, 3, 24), side = pick(rng, ['left', 'right']);
      var p = side === 'left' ? k : 27 - k, ans = ch(p);
      return Object.assign({
        type: 'alpha-nth', secs: 25,
        prompt: 'Which letter is the ' + ord(k) + ' from the ' + side + ' end of the English alphabet (A to Z)?',
        explain: side === 'left' ? 'Counting from A, the ' + ord(k) + ' letter is ' + ans + '.'
          : 'The ' + ord(k) + ' from the right is at position 27 − ' + k + ' = ' + p + ' from the left, which is ' + ans + '.',
        meta: { kind: 'nth1', k: k, side: side, ansPos: p }
      }, build(rng, ans, letterCands(p)));
    }
    for (;;) {
      var m = ri(rng, 3, 22), s1 = pick(rng, ['left', 'right']), sh = ri(rng, 2, 7), dir = pick(rng, ['left', 'right']);
      var lp = s1 === 'left' ? m : 27 - m, tp = dir === 'right' ? lp + sh : lp - sh;
      if (tp < 1 || tp > 26) continue;
      var a2 = ch(tp);
      return Object.assign({
        type: 'alpha-nth', secs: 30,
        prompt: 'Which letter is the ' + ord(sh) + ' to the ' + dir + ' of the ' + ord(m) + ' letter from the ' + s1 + ' end of the English alphabet?',
        explain: 'The ' + ord(m) + ' letter from the ' + s1 + ' is ' + ch(lp) + ' (position ' + lp + ' from the left). Moving ' + sh + ' to the ' + dir +
          ' (towards ' + (dir === 'right' ? 'Z' : 'A') + '): ' + lp + (dir === 'right' ? ' + ' : ' − ') + sh + ' = ' + tp + ', which is ' + a2 + '.',
        meta: { kind: 'nth2', m: m, s1: s1, shift: sh, dir: dir, ansPos: tp }
      }, build(rng, a2, letterCands(tp)));
    }
  }

  function alphaMirror(rng, level) {
    var p = ri(rng, 1, 26);
    if (level === 1) {
      var ans = ch(27 - p);
      return Object.assign({
        type: 'alpha-mirror', secs: 25,
        prompt: 'If the English alphabet is written in reverse order (Z to A), which letter takes the place of ' + ch(p) + '?',
        explain: ch(p) + ' is at position ' + p + '. In the reversed alphabet that place holds the letter at position 27 − ' + p + ' = ' + (27 - p) + ' of the normal order, which is ' + ans + '. (Opposite letters always add up to 27.)',
        meta: { kind: 'mirror', p: p, ansPos: 27 - p }
      }, build(rng, ans, letterCands(27 - p)));
    }
    var between = Math.abs(27 - 2 * p) - 1;
    return Object.assign({
      type: 'alpha-mirror', secs: 30,
      prompt: 'How many letters lie between ' + ch(p) + ' and its opposite letter in the alphabet? (The opposite of A is Z, of B is Y, and so on.)',
      explain: ch(p) + ' is at position ' + p + ' and its opposite ' + ch(27 - p) + ' is at ' + (27 - p) + '. Letters between = |' + p + ' − ' + (27 - p) + '| − 1 = ' + between + '.',
      meta: { kind: 'mirror-between', p: p, ans: between }
    }, build(rng, between, numCands(between, 0)));
  }

  function alphaBetween(rng, level) {
    if (level === 1) {
      var p, q;
      do { p = ri(rng, 1, 26); q = ri(rng, 1, 26); } while (Math.abs(p - q) < 3);
      var ans = Math.abs(p - q) - 1;
      return Object.assign({
        type: 'alpha-between', secs: 25,
        prompt: 'How many letters are there between ' + ch(p) + ' and ' + ch(q) + ' in the English alphabet?',
        explain: ch(p) + ' is at position ' + p + ' and ' + ch(q) + ' is at ' + q + '. Letters between = |' + p + ' − ' + q + '| − 1 = ' + ans + '.',
        meta: { kind: 'between1', p: p, q: q, ans: ans }
      }, build(rng, ans, numCands(ans, 0, [ans + 1, Math.abs(p - q)])));
    }
    for (;;) {
      var a = ri(rng, 2, 22), b = ri(rng, 2, 22), lp = a, rp = 27 - b;
      if (Math.abs(lp - rp) < 3) continue;
      var an = Math.abs(lp - rp) - 1;
      return Object.assign({
        type: 'alpha-between', secs: 35,
        prompt: 'How many letters are there between the ' + ord(a) + ' letter from the left and the ' + ord(b) + ' letter from the right in the English alphabet?',
        explain: 'The ' + ord(a) + ' from the left is at position ' + a + '. The ' + ord(b) + ' from the right is at 27 − ' + b + ' = ' + rp + '. Letters between = |' + lp + ' − ' + rp + '| − 1 = ' + an + '.',
        meta: { kind: 'between2', a: a, b: b, ans: an }
      }, build(rng, an, numCands(an, 0, [an + 1, Math.abs(lp - rp)])));
    }
  }

  function pairCands(p1, p2) {
    var out = [];
    [-2, -1, 1, 2].forEach(function (d) {
      if (p1 + d >= 1 && p1 + d <= 26) out.push(ch(p1 + d) + ch(p2));
      if (p2 + d >= 1 && p2 + d <= 26) out.push(ch(p1) + ch(p2 + d));
    });
    return out;
  }

  function alphaSeries(rng, level) {
    var tokens, ansTxt, rule, cands, meta;
    if (level === 1) {
      var k = ri(rng, 2, 4), s = ri(rng, 1, 26 - 5 * k), t = [];
      for (var i = 0; i < 6; i++) t.push(ch(s + i * k));
      tokens = t.slice(0, 5); ansTxt = t[5];
      rule = 'Each letter is ' + k + ' places after the previous one (positions ' + t.map(pos).join(', ') + ').';
      cands = letterCands(pos(t[5])); meta = { kind: 'series-step', terms: t, rule: 'step', k: k, s: s };
    } else {
      var style = level === 2 ? pick(rng, ['alt', 'mirror']) : pick(rng, ['gap', 'pairs']);
      if (style === 'alt') {
        var a = ri(rng, 1, 3), b = ri(rng, 1, 3), s1 = ri(rng, 1, 26 - 3 * a), s2 = ri(rng, 4 + 3 * b, 26), terms = [];
        for (var j = 0; j < 7; j++) terms.push(j % 2 === 0 ? ch(s1 + a * (j / 2)) : ch(s2 - b * ((j - 1) / 2)));
        tokens = terms.slice(0, 6); ansTxt = terms[6];
        rule = 'Two series are mixed together. Letters 1, 3, 5, … move forward ' + a + ' each time; letters 2, 4, 6, … move back ' + b + ' each time. The next is the 4th of the first series: ' + ansTxt + '.';
        cands = letterCands(pos(ansTxt)); meta = { kind: 'series-alt', terms: terms, a: a, b: b, s1: s1, s2: s2 };
      } else if (style === 'mirror') {
        var p0 = ri(rng, 1, 8), tk = [];
        for (var m = 0; m < 4; m++) tk.push(ch(p0 + m) + ch(27 - p0 - m));
        tokens = tk.slice(0, 3); ansTxt = tk[3];
        rule = 'In each pair, the first letter moves forward by 1 and the second moves back by 1 (each pair is a mirror pair: positions add up to 27).';
        cands = pairCands(p0 + 3, 27 - p0 - 3); meta = { kind: 'series-mirror', terms: tk, p0: p0 };
      } else if (style === 'gap') {
        var g0 = ri(rng, 1, 11), gt = [g0, g0 + 1, g0 + 3, g0 + 6, g0 + 10, g0 + 15].map(ch);
        tokens = gt.slice(0, 5); ansTxt = gt[5];
        rule = 'The gaps between letters grow by one each time: +1, +2, +3, +4, then +5.';
        cands = letterCands(pos(gt[5])); meta = { kind: 'series-gap', terms: gt, s: g0 };
      } else {
        var q0 = ri(rng, 1, 12), pt = [];
        for (var n = 0; n < 4; n++) pt.push(ch(q0 + 4 * n) + ch(q0 + 4 * n + 2));
        tokens = pt.slice(0, 3); ansTxt = pt[3];
        rule = 'Each group jumps forward 4 places, and in each group the second letter is 2 places after the first.';
        cands = pairCands(q0 + 12, q0 + 14); meta = { kind: 'series-pairs', terms: pt, s: q0 };
      }
    }
    return Object.assign({
      type: 'alpha-series', secs: 35, level: level, tiles: tokens.concat(['?']),
      prompt: 'Find the next ' + (ansTxt.length > 1 ? 'group of letters' : 'letter') + ' in the series.',
      explain: rule, meta: Object.assign({ ans: ansTxt }, meta)
    }, build(rng, ansTxt, cands));
  }

  var CODE_WORDS = ['CAT', 'DOG', 'PEN', 'BAG', 'MAP', 'SUN', 'CUP', 'BOX', 'FAN', 'JAR', 'HEN', 'PIG', 'COW', 'TEA', 'BED', 'ROSE', 'LAMP', 'DOOR', 'BIRD', 'FISH', 'HAND', 'MILK', 'SHIP', 'TREE'];
  function codeWord(word, mode, k) {
    return word.split('').map(function (c, i) {
      var p = pos(c);
      if (mode === 'fwd') return ch(p + k);
      if (mode === 'back') return ch(p - k);
      if (mode === 'mirror') return ch(27 - p);
      return ch(p + i + 1); // progressive
    }).join('');
  }
  function codeOk(word, mode, k) {
    return word.split('').every(function (c, i) {
      var p = pos(c), t = mode === 'fwd' ? p + k : mode === 'back' ? p - k : mode === 'mirror' ? 27 - p : p + i + 1;
      return t >= 1 && t <= 26;
    });
  }

  function alphaCode(rng, level) {
    for (var tries = 0; tries < 200; tries++) {
      var mode = level === 1 ? 'fwd' : level === 2 ? pick(rng, ['back', 'mirror']) : 'prog', k = ri(rng, 1, 4);
      var w1 = pick(rng, CODE_WORDS), w2 = pick(rng, CODE_WORDS);
      if (w1 === w2 || !codeOk(w1, mode, k) || !codeOk(w2, mode, k)) continue;
      var c1 = codeWord(w1, mode, k), c2 = codeWord(w2, mode, k), cands = [];
      c2.split('').forEach(function (c, i) {
        [-2, -1, 1, 2].forEach(function (d) {
          var np = pos(c) + d; if (np >= 1 && np <= 26) cands.push(c2.slice(0, i) + ch(np) + c2.slice(i + 1));
        });
      });
      var rule = mode === 'fwd' ? 'Every letter moves ' + k + ' place' + (k > 1 ? 's' : '') + ' forward.'
        : mode === 'back' ? 'Every letter moves ' + k + ' place' + (k > 1 ? 's' : '') + ' backward.'
          : mode === 'mirror' ? 'Every letter is replaced by its opposite (A↔Z, B↔Y, …; positions add up to 27).'
            : 'The 1st letter moves 1 forward, the 2nd moves 2 forward, the 3rd moves 3 forward, and so on.';
      var detail = w2.split('').map(function (c, i) { return c + '→' + c2[i]; }).join(', ');
      return Object.assign({
        type: 'alpha-code', secs: 40,
        prompt: 'In a certain code, ' + w1 + ' is written as ' + c1 + '. How is ' + w2 + ' written in that code?',
        explain: rule + ' Applying it to ' + w2 + ': ' + detail + ' gives ' + c2 + '.',
        meta: { w1: w1, c1: c1, w2: w2, mode: mode, k: k, ans: c2 }
      }, build(rng, c2, cands));
    }
    throw new Error('no code question');
  }

  var SORT_WORDS = ['BRAIN', 'PLANET', 'FOREST', 'SILVER', 'GARDEN', 'MARKET', 'JUNGLE', 'CASTLE', 'WINTER', 'FLOWER', 'SPRING', 'DRAGON', 'CANDLE', 'HUNTER', 'MIRROR', 'POCKET', 'ORANGE', 'BASKET', 'PURPLE', 'ISLAND'];
  function alphaSort(rng, level) {
    var w = pick(rng, SORT_WORDS);
    var sorted = w.split('').sort(), n = sorted.length;
    var fromRight = level >= 2 ? rng() < 0.5 : false;
    var k = ri(rng, 2, n - 1);
    var ans = fromRight ? sorted[n - k] : sorted[k - 1];
    var cands = sorted.filter(function (c) { return c !== ans; }).concat(letterCands(pos(ans)));
    return Object.assign({
      type: 'alpha-sort', secs: 35,
      prompt: 'If the letters of the word ' + w + ' are arranged in alphabetical order, which letter will be ' + ord(k) + ' from the ' + (fromRight ? 'right' : 'left') + '?',
      explain: 'In alphabetical order the letters are ' + sorted.join(' ') + '. The ' + ord(k) + ' from the ' + (fromRight ? 'right' : 'left') + ' is ' + ans + '.',
      meta: { word: w, k: k, fromRight: fromRight, ans: ans }
    }, build(rng, ans, cands));
  }

  /* =====================================================================
     NUMBERS
     ===================================================================== */
  var PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89];

  function seriesTerms(rng, level) {
    var L1 = ['arith', 'geom', 'squares', 'incdiff'], L2 = ['altadd', 'sqk', 'fib', 'muladd', 'cubes', 'primes'], L3 = ['sqdiff', 'altop', 'tri', 'nn1', 'cubeplus'];
    var pool = level === 1 ? L1 : level === 2 ? (rng() < 0.3 ? L1 : L2) : (rng() < 0.3 ? L2 : L3);
    var key = pick(rng, pool), t = [], rule = '', i;
    switch (key) {
      case 'arith': { var a = ri(rng, 2, 30), d = ri(rng, 2, 9); for (i = 0; i < 6; i++) t.push(a + i * d); rule = 'Each number is ' + d + ' more than the one before.'; break; }
      case 'geom': { var g = ri(rng, 1, 5), r = pick(rng, [2, 3]); for (i = 0; i < 6; i++) t.push(g * Math.pow(r, i)); rule = 'Each number is ' + r + ' times the one before.'; break; }
      case 'squares': { var n0 = ri(rng, 2, 9); for (i = 0; i < 6; i++) t.push(Math.pow(n0 + i, 2)); rule = 'These are the squares of consecutive numbers (' + n0 + '², ' + (n0 + 1) + '², ' + (n0 + 2) + '², …).'; break; }
      case 'incdiff': { var s = ri(rng, 1, 20), d0 = ri(rng, 1, 3), cur = s; t.push(cur); for (i = 0; i < 5; i++) { cur += d0 + i; t.push(cur); } rule = 'The gaps grow by 1 each time: +' + d0 + ', +' + (d0 + 1) + ', +' + (d0 + 2) + ', +' + (d0 + 3) + ', +' + (d0 + 4) + '.'; break; }
      case 'altadd': { var a1 = ri(rng, 2, 15), x = ri(rng, 2, 6), y = ri(rng, 7, 12), c = a1; t.push(c); for (i = 0; i < 5; i++) { c += i % 2 === 0 ? x : y; t.push(c); } rule = 'Add ' + x + ' and ' + y + ' alternately.'; break; }
      case 'sqk': { var n1 = ri(rng, 2, 8), k = pick(rng, [-1, 1, 2, 3]); for (i = 0; i < 6; i++) t.push(Math.pow(n1 + i, 2) + k); rule = 'Each number is a square ' + (k > 0 ? 'plus ' + k : 'minus ' + (-k)) + ' (' + (n1) + '²' + (k > 0 ? '+' : '−') + Math.abs(k) + ', ' + (n1 + 1) + '²' + (k > 0 ? '+' : '−') + Math.abs(k) + ', …).'; break; }
      case 'fib': { var f1 = ri(rng, 1, 5), f2 = ri(rng, 2, 7); t = [f1, f2]; for (i = 2; i < 6; i++) t.push(t[i - 2] + t[i - 1]); rule = 'Each number is the sum of the two numbers before it.'; break; }
      case 'muladd': { var m = pick(rng, [2, 3]), cc = pick(rng, m === 2 ? [1, -1, 2, 3, -2] : [-1, 1, 2, -2]), v = ri(rng, 2, 5); t.push(v); for (i = 0; i < 5; i++) { v = v * m + cc; t.push(v); } rule = 'Multiply by ' + m + ', then ' + (cc >= 0 ? 'add ' + cc : 'subtract ' + (-cc)) + '.'; break; }
      case 'cubes': { var n2 = ri(rng, 1, 5); for (i = 0; i < 6; i++) t.push(Math.pow(n2 + i, 3)); rule = 'These are the cubes of consecutive numbers (' + n2 + '³, ' + (n2 + 1) + '³, …).'; break; }
      case 'primes': { var st = ri(rng, 0, 8); for (i = 0; i < 6; i++) t.push(PRIMES[st + i]); rule = 'These are consecutive prime numbers.'; break; }
      case 'sqdiff': { var b = ri(rng, 1, 20), cu = b; t.push(cu); for (i = 1; i <= 5; i++) { cu += i * i; t.push(cu); } rule = 'The gaps are consecutive squares: +1, +4, +9, +16, +25.'; break; }
      case 'altop': { var q = ri(rng, 2, 6), w = q; t.push(w); for (i = 0; i < 5; i++) { w = i % 2 === 0 ? w * 2 : w + 3; t.push(w); } rule = 'Multiply by 2, then add 3, and repeat.'; break; }
      case 'tri': { var n3 = ri(rng, 1, 5); for (i = 0; i < 6; i++) { var nn = n3 + i; t.push(nn * (nn + 1) / 2); } rule = 'These are triangular numbers: the gaps go up by 1 each time (+' + (n3 + 1) + ', +' + (n3 + 2) + ', …).'; break; }
      case 'nn1': { var n4 = ri(rng, 1, 6); for (i = 0; i < 6; i++) { var mm = n4 + i; t.push(mm * (mm + 1)); } rule = 'Each number is n × (n + 1): ' + n4 + '×' + (n4 + 1) + ', ' + (n4 + 1) + '×' + (n4 + 2) + ', …'; break; }
      case 'cubeplus': { var n5 = ri(rng, 1, 4); for (i = 0; i < 6; i++) { var cn = n5 + i; t.push(cn * cn * cn + cn); } rule = 'Each number is n³ + n (' + n5 + '³+' + n5 + ', ' + (n5 + 1) + '³+' + (n5 + 1) + ', …).'; break; }
    }
    return { terms: t, rule: rule, key: key };
  }

  function numSeries(rng, level, middle) {
    var S = seriesTerms(rng, level), t = S.terms, idx = middle ? ri(rng, 1, 4) : 5, ans = t[idx];
    var last = t[t.length - 1] - t[t.length - 2];
    var tiles = t.map(function (v, i) { return i === idx ? '?' : String(v); });
    if (!middle) tiles = tiles.slice(0, 5).concat(['?']);
    return Object.assign({
      type: middle ? 'num-missing' : 'num-series', secs: 40, tiles: tiles,
      prompt: middle ? 'Find the missing number in the series.' : 'What comes next in the series?',
      explain: S.rule + ' So the ' + (middle ? 'missing' : 'next') + ' number is ' + ans + '.',
      meta: { terms: t, idx: idx, ans: ans, key: S.key }
    }, build(rng, ans, numCands(ans, 1, [ans + last, ans - last, ans * 2]).filter(function (n) { return n > 0; })));
  }

  function numOdd(rng, level) {
    var kinds = level === 1 ? ['multiple', 'even', 'square'] : level === 2 ? ['multiple', 'square', 'prime'] : ['prime', 'digitsum', 'multiple'];
    var kind = pick(rng, kinds), nums = [], odd, why;
    if (kind === 'multiple') {
      var k = ri(rng, 3, level === 3 ? 13 : 9), ms = shuffle(rng, Array.from({ length: 13 }, function (_, i) { return k * (i + 2); })).slice(0, 4);
      odd = pick(rng, ms) + ri(rng, 1, k - 1); nums = ms; why = 'Four numbers are multiples of ' + k + '; ' + odd + ' is not (' + odd + ' ÷ ' + k + ' leaves a remainder).';
    } else if (kind === 'even') {
      var ev = []; while (ev.length < 4) { var e = ri(rng, 5, 49) * 2; if (ev.indexOf(e) === -1) ev.push(e); }
      odd = ri(rng, 5, 49) * 2 + 1; nums = ev; why = 'Four numbers are even; ' + odd + ' is odd.';
    } else if (kind === 'square') {
      var sq = shuffle(rng, [9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169, 196]).slice(0, 4);
      do { odd = pick(rng, sq) + pick(rng, [-3, -2, -1, 1, 2, 3]); } while (sq.indexOf(odd) !== -1 || Math.sqrt(odd) % 1 === 0);
      nums = sq; why = 'Four numbers are perfect squares; ' + odd + ' is not.';
    } else if (kind === 'prime') {
      var pr = shuffle(rng, PRIMES.filter(function (p) { return p > 10; })).slice(0, 4);
      var comps = [51, 57, 63, 69, 77, 87, 91, 93, 95, 111, 119, 121, 133];
      odd = pick(rng, comps); nums = pr; why = 'Four numbers are prime; ' + odd + ' is not prime (it is divisible by ' + [3, 7, 11, 13, 5].filter(function (d) { return odd % d === 0; })[0] + ').';
    } else {
      var ds = shuffle(rng, [18, 27, 36, 45, 54, 63, 72, 81, 90, 108, 117, 126]).slice(0, 4);
      do { odd = ri(rng, 20, 130); } while (odd % 9 === 0);
      nums = ds; why = 'In four numbers the digits add up to 9; in ' + odd + ' they add up to ' + String(odd).split('').reduce(function (s, d) { return s + Number(d); }, 0) + '.';
    }
    var all = shuffle(rng, nums.concat([odd]));
    return {
      type: 'num-odd', secs: 35, tiles: all.map(String), prompt: 'Find the odd one out.',
      options: all.map(String), answer: all.indexOf(odd), explain: why, meta: { nums: all, odd: odd, kind: kind }
    };
  }

  function digitCount(rng, level) {
    var digits, text, count, why, meta;
    for (var tries = 0; tries < 400; tries++) {
      if (level === 1) {
        var pool = [2, 3, 5, 7, 9], len = ri(rng, 22, 28), x = pick(rng, [5, 7, 9]), m = 3, y = pick(rng, [7, 5, 2].filter(function (v) { return v !== x; }));
        digits = []; for (var i = 0; i < len; i++) digits.push(pick(rng, pool));
        var plant = ri(rng, 1, 3);
        for (var p = 0; p < plant; p++) { var at = ri(rng, 0, len - 3); digits[at] = x; digits[at + 1] = m; digits[at + 2] = y; }
        count = 0; for (var j = 1; j < len - 1; j++) if (digits[j] === m && digits[j - 1] === x && digits[j + 1] === y) count++;
        text = 'How many ' + m + 's are there in the following sequence which are immediately preceded by ' + x + ' and immediately followed by ' + y + '?';
        why = 'Look for the pattern ' + x + ' ' + m + ' ' + y + ' in the sequence. It appears ' + count + ' time' + (count === 1 ? '' : 's') + '.';
        meta = { rule: 'triple', x: x, m: m, y: y };
      } else if (level === 2) {
        var len2 = ri(rng, 18, 22); digits = []; for (var a = 0; a < len2; a++) digits.push(ri(rng, 1, 9));
        count = 0; for (var b = 1; b < len2 - 1; b++) if (digits[b] % 2 === 1 && digits[b - 1] % 2 === 0 && digits[b + 1] % 2 === 0) count++;
        text = 'How many odd numbers in the following sequence are immediately preceded by an even number and immediately followed by an even number?';
        why = 'Look for the pattern even – odd – even. It appears ' + count + ' time' + (count === 1 ? '' : 's') + '.';
        meta = { rule: 'class' };
      } else {
        var pool3 = [3, 7, 5, 2, 9], len3 = ri(rng, 22, 28); digits = []; for (var c = 0; c < len3; c++) digits.push(pick(rng, pool3));
        count = 0; for (var d = 0; d < len3; d++) if (digits[d] === 3 && digits[d + 1] !== 7) count++;
        text = 'How many 3s in the following sequence are NOT immediately followed by 7? (A 3 at the very end counts, because nothing follows it.)';
        why = 'Check every 3 and see what comes right after it. Those not followed by 7: ' + count + '.';
        meta = { rule: 'notfollowed' };
      }
      if (count >= 1 && count <= 6) break;
    }
    return Object.assign({
      type: 'num-digits', secs: 60, tiles: digits.map(String), prompt: text, explain: why, meta: Object.assign({ digits: digits, ans: count }, meta)
    }, build(rng, count, numCands(count, 0, [0, 1, 2, 3, 4, 5])));
  }

  function distinctDigits(rng, len) {
    var d = shuffle(rng, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    var out = d.slice(0, len);
    if (out[0] === 0) out[0] = d[len];   // a number must not start with 0; d[len] is unused and never 0 here
    return out;
  }

  function numSort(rng, level) {
    var len = ri(rng, 5, 7), ds = distinctDigits(rng, len), asc = rng() < 0.5, fromRight = level >= 2 ? rng() < 0.5 : false, k = ri(rng, 2, len - 1);
    var sorted = ds.slice().sort(function (a, b) { return asc ? a - b : b - a; });
    var ans = fromRight ? sorted[len - k] : sorted[k - 1];
    var num = ds.join('');
    return Object.assign({
      type: 'num-sort', secs: 35,
      prompt: 'If the digits of the number ' + num + ' are arranged in ' + (asc ? 'ascending' : 'descending') + ' order, which digit will be ' + ord(k) + ' from the ' + (fromRight ? 'right' : 'left') + '?',
      explain: 'In ' + (asc ? 'ascending' : 'descending') + ' order the digits are ' + sorted.join(' ') + '. The ' + ord(k) + ' from the ' + (fromRight ? 'right' : 'left') + ' is ' + ans + '.',
      meta: { digits: ds, asc: asc, fromRight: fromRight, k: k, ans: ans }
    }, build(rng, ans, ds.filter(function (v) { return v !== ans; }).concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])));
  }

  function numSame(rng) {
    var len = ri(rng, 6, 8), ds = distinctDigits(rng, len), sorted = ds.slice().sort(function (a, b) { return a - b; }), count = 0;
    for (var i = 0; i < len; i++) if (ds[i] === sorted[i]) count++;
    return Object.assign({
      type: 'num-same', secs: 50, tiles: ds.map(String),
      prompt: 'How many digits in the number ' + ds.join('') + ' will remain in the same position when the digits are arranged in ascending order (smallest to largest, left to right)?',
      explain: 'Ascending order is ' + sorted.join(' ') + '. Comparing place by place with ' + ds.join(' ') + ', ' + count + ' digit' + (count === 1 ? ' is' : 's are') + ' in the same position.',
      meta: { digits: ds, ans: count }
    }, build(rng, count, [0, 1, 2, 3, 4, 5].concat(numCands(count, 0))));
  }

  function numMultiples(rng, level) {
    var k = ri(rng, 3, level === 1 ? 9 : 13), lo = ri(rng, 10, 60), hi = lo + ri(rng, 40, 120);
    var ans = Math.floor((hi - 1) / k) - Math.floor(lo / k);
    var first = (Math.floor(lo / k) + 1) * k, last = Math.floor((hi - 1) / k) * k;
    return Object.assign({
      type: 'num-multiples', secs: 40,
      prompt: 'How many multiples of ' + k + ' are there between ' + lo + ' and ' + hi + '? (Do not count ' + lo + ' or ' + hi + ' themselves.)',
      explain: 'The first multiple of ' + k + ' above ' + lo + ' is ' + first + ' and the last one below ' + hi + ' is ' + last + '. Count = (' + last + ' − ' + first + ') ÷ ' + k + ' + 1 = ' + ans + '.',
      meta: { k: k, lo: lo, hi: hi, ans: ans }
    }, build(rng, ans, numCands(ans, 0)));
  }

  /* =====================================================================
     POSITION AND SEQUENCE
     ===================================================================== */
  var NAMES = ['Ravi', 'Priya', 'Amit', 'Sneha', 'Karan', 'Meera', 'Arjun', 'Divya', 'Rohan', 'Neha', 'Vikram', 'Anita', 'Sameer', 'Pooja', 'Kabir', 'Isha'];

  function posRow(rng, level) {
    var nm = pick(rng, NAMES);
    if (level === 1) {
      var L = ri(rng, 5, 25), R = ri(rng, 4, 20), N = L + R - 1;
      return Object.assign({
        type: 'pos-row', secs: 30,
        prompt: 'In a row of children, ' + nm + ' is ' + ord(L) + ' from the left end and ' + ord(R) + ' from the right end. How many children are in the row?',
        explain: 'Total = (position from left) + (position from right) − 1 = ' + L + ' + ' + R + ' − 1 = ' + N + '. (' + nm + ' is counted in both positions, so subtract 1.)',
        meta: { kind: 'total', L: L, R: R, ans: N }
      }, build(rng, N, numCands(N, 1, [L + R, N - 2])));
    }
    var T = ri(rng, 25, 60), Lp = ri(rng, 5, T - 5), ans = T - Lp + 1;
    return Object.assign({
      type: 'pos-row', secs: 30,
      prompt: 'In a row of ' + T + ' people, ' + nm + ' is ' + ord(Lp) + ' from the left end. What is ' + nm + '\u2019s position from the right end?',
      explain: 'Position from right = total − position from left + 1 = ' + T + ' − ' + Lp + ' + 1 = ' + ans + '.',
      meta: { kind: 'other-end', T: T, L: Lp, ans: ans }
    }, build(rng, ans, numCands(ans, 1, [T - Lp, T - Lp + 2])));
  }

  function posRank(rng, level) {
    var nm = pick(rng, NAMES);
    if (level === 1) {
      var N = ri(rng, 30, 60), r = ri(rng, 5, N - 5), ans = N - r + 1;
      return Object.assign({
        type: 'pos-rank', secs: 30,
        prompt: nm + ' ranks ' + ord(r) + ' from the top in a class of ' + N + ' students. What is ' + nm + '\u2019s rank from the bottom?',
        explain: 'Rank from bottom = total − rank from top + 1 = ' + N + ' − ' + r + ' + 1 = ' + ans + '.',
        meta: { kind: 'bottom', N: N, r: r, ans: ans }
      }, build(rng, ans, numCands(ans, 1, [N - r, N - r + 2])));
    }
    if (level === 2) {
      var a = ri(rng, 6, 25), b = ri(rng, 6, 25), tot = a + b - 1;
      return Object.assign({
        type: 'pos-rank', secs: 30,
        prompt: nm + ' ranks ' + ord(a) + ' from the top and ' + ord(b) + ' from the bottom in a class. How many students are in the class?',
        explain: 'Total = rank from top + rank from bottom − 1 = ' + a + ' + ' + b + ' − 1 = ' + tot + '.',
        meta: { kind: 'total', a: a, b: b, ans: tot }
      }, build(rng, tot, numCands(tot, 1, [a + b])));
    }
    var N3, a3, b3;
    do { N3 = ri(rng, 35, 60); a3 = ri(rng, 6, 20); b3 = ri(rng, 6, 20); } while (a3 + b3 >= N3 - 2);
    var A = pick(rng, NAMES), B; do { B = pick(rng, NAMES); } while (B === A);
    var between = N3 - a3 - b3;
    return Object.assign({
      type: 'pos-rank', secs: 45,
      prompt: 'In a class of ' + N3 + ' students, ' + A + ' ranks ' + ord(a3) + ' from the top and ' + B + ' ranks ' + ord(b3) + ' from the bottom. How many students rank between them?',
      explain: B + ' is at ' + N3 + ' − ' + b3 + ' + 1 = ' + (N3 - b3 + 1) + ' from the top. Students between = ' + (N3 - b3 + 1) + ' − ' + a3 + ' − 1 = ' + between + '.',
      meta: { kind: 'between', N: N3, a: a3, b: b3, ans: between }
    }, build(rng, between, numCands(between, 0, [between + 1, between - 1])));
  }

  function posSwap(rng) {
    var A = pick(rng, NAMES), B; do { B = pick(rng, NAMES); } while (B === A);
    var R = ri(rng, 6, 20), M = ri(rng, 8, 30), N = M + R - 1, L;
    do { L = ri(rng, 3, N - 2); } while (L === M);
    return Object.assign({
      type: 'pos-swap', secs: 50,
      prompt: 'In a line, ' + A + ' is ' + ord(L) + ' from the left end and ' + B + ' is ' + ord(R) + ' from the right end. When they exchange places, ' + A + ' becomes ' + ord(M) + ' from the left end. How many people are in the line?',
      explain: 'After the swap, ' + A + ' stands where ' + B + ' stood, so ' + B + ' was ' + ord(M) + ' from the left and ' + ord(R) + ' from the right. Total = ' + M + ' + ' + R + ' − 1 = ' + N + '. (' + A + '\u2019s old position is not needed.)',
      meta: { L: L, R: R, M: M, ans: N }
    }, build(rng, N, numCands(N, 1, [L + R - 1, M + R, M + R - 2])));
  }

  function posBetween(rng) {
    var A = pick(rng, NAMES), B; do { B = pick(rng, NAMES); } while (B === A);
    var L = ri(rng, 4, 15), btw = ri(rng, 3, 12), R = ri(rng, 4, 15), tot = L + btw + R;
    return Object.assign({
      type: 'pos-between', secs: 45,
      prompt: 'In a queue, ' + A + ' is ' + ord(L) + ' from the left end and ' + B + ' is ' + ord(R) + ' from the right end. ' + A + ' is to the left of ' + B + ', and ' + btw + ' people stand between them. How many people are in the queue?',
      explain: 'Count the three parts: up to and including ' + A + ' = ' + L + ', between them = ' + btw + ', and ' + B + ' to the right end = ' + R + '. Total = ' + L + ' + ' + btw + ' + ' + R + ' = ' + tot + '.',
      meta: { L: L, btw: btw, R: R, ans: tot }
    }, build(rng, tot, numCands(tot, 1, [tot + 1, tot - 1, L + R])));
  }

  function posElement(rng, level) {
    var len = ri(rng, 8, 9), row = shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, len), prompt, ansIdx, why, meta;
    for (;;) {
      if (level === 1) {
        var side = pick(rng, ['left', 'right']), m = ri(rng, 2, len - 2), basePos = side === 'left' ? m : len + 1 - m, sh = ri(rng, 1, 3), dir = pick(rng, ['left', 'right']);
        var t = dir === 'right' ? basePos + sh : basePos - sh;
        if (t < 1 || t > len) continue;
        ansIdx = t - 1;
        prompt = 'In the row of numbers below, which number is the ' + ord(sh) + ' to the ' + dir + ' of the ' + ord(m) + ' number from the ' + side + ' end?';
        why = 'The ' + ord(m) + ' number from the ' + side + ' end is ' + row[basePos - 1] + '. The ' + ord(sh) + ' to its ' + dir + ' is ' + row[ansIdx] + '.';
        meta = { kind: 'e1', side: side, m: m, sh: sh, dir: dir };
      } else if (level === 2) {
        var xi = ri(rng, 0, len - 1), s2 = ri(rng, 2, 4), d2 = pick(rng, ['left', 'right']), t2 = d2 === 'right' ? xi + s2 : xi - s2;
        if (t2 < 0 || t2 >= len) continue;
        ansIdx = t2;
        prompt = 'In the row of numbers below, which number is the ' + ord(s2) + ' to the ' + d2 + ' of ' + row[xi] + '?';
        why = row[xi] + ' is at place ' + (xi + 1) + ' from the left. Moving ' + s2 + ' to the ' + d2 + ' gives place ' + (t2 + 1) + ', which is ' + row[ansIdx] + '.';
        meta = { kind: 'e2', xi: xi, sh: s2, dir: d2 };
      } else {
        var xj = ri(rng, 1, len - 2), a = ri(rng, 1, 4), b = ri(rng, 1, 4), t3 = xj + b - a;
        if (xj + b >= len || xj + b < 0 || t3 < 0 || t3 >= len || a === b || xj - a + 0 < -10) continue;
        ansIdx = t3;
        prompt = 'In the row of numbers below, which number is the ' + ord(a) + ' to the left of the ' + ord(b) + ' to the right of ' + row[xj] + '?';
        why = 'Start at ' + row[xj] + ' (place ' + (xj + 1) + '). The ' + ord(b) + ' to its right is at place ' + (xj + 1 + b) + ' (' + row[xj + b] + '). The ' + ord(a) + ' to the left of that is place ' + (xj + 1 + b - a) + ', which is ' + row[ansIdx] + '.';
        meta = { kind: 'e3', xj: xj, a: a, b: b };
      }
      break;
    }
    var ans = row[ansIdx];
    return Object.assign({
      type: 'pos-element', secs: 40, tiles: row.map(String), prompt: prompt, explain: why,
      meta: Object.assign({ row: row, ans: ans }, meta)
    }, build(rng, ans, row.filter(function (v) { return v !== ans; })));
  }

  function posPattern(rng, level) {
    var V = ['A', 'E', 'I', 'O', 'U'], C = ['K', 'M', 'P', 'R', 'T', 'S', 'N'], D = [2, 3, 4, 5, 7, 8, 9];
    var kindOf = function (t) { return /^[0-9]$/.test(t) ? 'd' : V.indexOf(t) !== -1 ? 'v' : 'c'; };
    var rules = {
      1: { text: 'How many letters in the following arrangement are immediately followed by a number?', test: function (p, c, n) { return kindOf(c) !== 'd' && n !== undefined && kindOf(n) === 'd'; }, why: 'Check each letter and look at what comes right after it.' },
      2: { text: 'How many numbers in the following arrangement are immediately preceded by a vowel and immediately followed by a consonant?', test: function (p, c, n) { return kindOf(c) === 'd' && p !== undefined && kindOf(p) === 'v' && n !== undefined && kindOf(n) === 'c'; }, why: 'Look for the pattern vowel – number – consonant.' },
      3: { text: 'How many consonants in the following arrangement are immediately preceded by a number and immediately followed by a vowel?', test: function (p, c, n) { return kindOf(c) === 'c' && p !== undefined && kindOf(p) === 'd' && n !== undefined && kindOf(n) === 'v'; }, why: 'Look for the pattern number – consonant – vowel.' }
    }[level];
    var toks, count;
    for (var tries = 0; tries < 800; tries++) {
      toks = [];
      for (var i = 0; i < 16; i++) { var r = rng(); toks.push(String(r < 0.33 ? pick(rng, V) : r < 0.66 ? pick(rng, C) : pick(rng, D))); }
      count = 0; for (var j = 0; j < toks.length; j++) if (rules.test(toks[j - 1], toks[j], toks[j + 1])) count++;
      if (count >= 1 && count <= 4) break;
    }
    return Object.assign({
      type: 'pos-pattern', secs: 60, tiles: toks, prompt: rules.text,
      explain: rules.why + ' There ' + (count === 1 ? 'is 1 match' : 'are ' + count + ' matches') + '.',
      meta: { tokens: toks, level: level, ans: count }
    }, build(rng, count, [0, 1, 2, 3, 4, 5].concat(numCands(count, 0))));
  }

  function permutations(n) {
    var out = [];
    (function rec(cur, rest) { if (!rest.length) { out.push(cur); return; } rest.forEach(function (x, i) { rec(cur.concat([x]), rest.slice(0, i).concat(rest.slice(i + 1))); }); })([], Array.from({ length: n }, function (_, i) { return i; }));
    return out;
  }
  var PERM_CACHE = {};
  function allPerms(n) { return PERM_CACHE[n] || (PERM_CACHE[n] = permutations(n)); }

  // Clue builders for the seating puzzle: each gets the true seating and returns a clue that is true for it.
  function makeClue(rng, n, names, truth) {
    var slot = []; truth.forEach(function (person, s) { slot[person] = s; });
    var x = ri(rng, 0, n - 1), y, z;
    do { y = ri(rng, 0, n - 1); } while (y === x);
    do { z = ri(rng, 0, n - 1); } while (z === x || z === y);
    var kind = pick(rng, ['imm', 'immr', 'left', 'left', 'end', 'mid', 'gap', 'notend']);
    var P = function (a) { return names[a]; };
    switch (kind) {
      case 'imm': if (slot[y] !== slot[x] + 1) return null; return { text: P(x) + ' sits immediately to the left of ' + P(y) + '.', test: function (s) { return s[y] === s[x] + 1; } };
      case 'immr': if (slot[y] !== slot[x] - 1) return null; return { text: P(x) + ' sits immediately to the right of ' + P(y) + '.', test: function (s) { return s[y] === s[x] - 1; } };
      case 'left': if (!(slot[x] < slot[y])) return null; return { text: P(x) + ' sits somewhere to the left of ' + P(y) + '.', test: function (s) { return s[x] < s[y]; } };
      case 'end': if (slot[x] !== 0 && slot[x] !== n - 1) return null; return { text: P(x) + ' sits at one of the two ends.', test: function (s) { return s[x] === 0 || s[x] === n - 1; } };
      case 'notend': if (slot[x] === 0 || slot[x] === n - 1) return null; return { text: P(x) + ' does not sit at either end.', test: function (s) { return s[x] !== 0 && s[x] !== n - 1; } };
      case 'mid': if (!((slot[y] < slot[x] && slot[x] < slot[z]) || (slot[z] < slot[x] && slot[x] < slot[y]))) return null;
        return { text: P(x) + ' sits somewhere between ' + P(y) + ' and ' + P(z) + '.', test: function (s) { return (s[y] < s[x] && s[x] < s[z]) || (s[z] < s[x] && s[x] < s[y]); } };
      case 'gap': { var w = Math.abs(slot[x] - slot[y]) - 1; if (w < 1) return null;
        return { text: 'Exactly ' + (w === 1 ? 'one person sits' : w + ' people sit') + ' between ' + P(x) + ' and ' + P(y) + '.', test: function (s) { return Math.abs(s[x] - s[y]) - 1 === w; } }; }
    }
    return null;
  }

  function posArrange(rng, level) {
    var n = level === 1 ? 4 : level === 2 ? 5 : 6, perms = allPerms(n);
    for (var attempt = 0; attempt < 200; attempt++) {
      var names = shuffle(rng, NAMES).slice(0, n), truth = pick(rng, perms), cands = perms, clues = [], guard = 0;
      while (cands.length > 1 && guard++ < 80 && clues.length < n + 3) {
        var clue = makeClue(rng, n, names, truth);
        if (!clue) continue;
        var next = cands.filter(function (p) { var s = []; p.forEach(function (person, k) { s[person] = k; }); return clue.test(s); });
        if (next.length < cands.length && next.length >= 1) { clues.push(clue); cands = next; }
      }
      if (cands.length !== 1 || clues.length < 3) continue;
      var arr = truth.map(function (p) { return names[p]; });
      var qk = ri(rng, 0, 3), k, ph;
      if (qk === 0) { k = 0; ph = 'at the extreme left end'; }
      else if (qk === 1) { k = n - 1; ph = 'at the extreme right end'; }
      else if (qk === 2 && n % 2 === 1) { k = (n - 1) / 2; ph = 'in the middle'; }
      else { k = ri(rng, 1, n - 2); ph = 'at the ' + ord(k + 1) + ' place from the left'; }
      var ans = arr[k];
      return Object.assign({
        type: 'pos-arrange', secs: level === 1 ? 70 : 90,
        statements: clues.map(function (c) { return c.text; }),
        prompt: n + ' friends sit in a row. Left and right are as you see the row in front of you. Who sits ' + ph + '?',
        explain: 'Putting all the clues together leaves only one possible order (left to right): ' + arr.join(', ') + '. So ' + ans + ' sits ' + ph + '.',
        reveal: arr, meta: { names: names, arrangement: arr, clues: clues.map(function (c) { return c.text; }), k: k, ans: ans, n: n }
      }, build(rng, ans, arr.filter(function (v) { return v !== ans; })));
    }
    throw new Error('no arrangement');
  }

  /* =====================================================================
     SYLLOGISMS
     ===================================================================== */
  var SYL_WORDS = ['pens', 'chairs', 'books', 'clouds', 'roads', 'cups', 'lamps', 'boats', 'ropes', 'coins', 'keys', 'hats', 'doors', 'bells', 'nets', 'vases', 'drums', 'kites', 'mugs', 'rings'];

  function syllogism(rng, level) {
    var types = level === 1 ? ['all', 'some', 'no'] : ['all', 'some', 'no', 'somenot'];
    var want = pick(rng, ['only1', 'only2', 'either', 'neither', 'neither', 'both', 'only1', 'only2', 'both']);
    var names = shuffle(rng, SYL_WORDS).slice(0, 3);
    var edge = function (a, b) { var t = pick(rng, types); return rng() < 0.5 ? { t: t, x: a, y: b } : { t: t, x: b, y: a }; };
    var concl = function (a, b) { var t = pick(rng, ['all', 'some', 'no', 'somenot']); return rng() < 0.5 ? { t: t, x: a, y: b } : { t: t, x: b, y: a }; };
    var best = null;
    for (var tries = 0; tries < 800; tries++) {
      var p1 = edge(0, 1), p2 = edge(1, 2), c1 = concl(0, 2), c2 = level === 3 && rng() < 0.4 ? concl(pick(rng, [0, 1]), pick(rng, [1, 2])) : concl(0, 2);
      if (c2.x === c2.y) continue;
      if (JSON.stringify(c1) === JSON.stringify(c2)) continue;
      var ev = BS.syl.evaluate([p1, p2], c1, c2);
      if (!ev.worlds.length) continue;
      best = { p1: p1, p2: p2, c1: c1, c2: c2, ev: ev };
      if (ev.outcome === want) break;
    }
    var o = best, T = function (s) { return BS.syl.text(s, names); };
    var order = BS.OUTCOMES, ans = order.indexOf(o.ev.outcome);
    var line = function (label, f, c) { return label + ' “' + T(c).replace(/\.$/, '') + '”: ' + (f ? 'follows, because it is true in every diagram that fits the statements.' : 'does not follow, because there is a diagram that fits the statements where it is false.'); };
    var diagram, note;
    if (!o.ev.f1 && o.ev.counter1) { diagram = o.ev.counter1; note = 'A possible diagram where conclusion I is false'; }
    else if (!o.ev.f2 && o.ev.counter2) { diagram = o.ev.counter2; note = 'A possible diagram where conclusion II is false'; }
    else { diagram = o.ev.minimal; note = 'A diagram that fits the statements (dots mark groups that have members)'; }
    var extra = o.ev.outcome === 'either' ? ' Neither follows alone, but the two conclusions are a complementary pair, so at least one of them is true in every case: “either I or II”.' : '';
    return {
      type: 'syllogism', secs: 50 + (level - 1) * 10,
      prompt: 'Decide which of the conclusions follows from the statements. Treat the statements as true, even if they seem odd.',
      statements: [T(o.p1), T(o.p2)],
      conclusions: ['I. ' + T(o.c1), 'II. ' + T(o.c2)],
      options: BS.OUTCOME_LABELS.slice(), answer: ans,
      explain: line('I.', o.ev.f1, o.c1) + ' ' + line('II.', o.ev.f2, o.c2) + extra,
      syl: { names: names, diagram: diagram, note: note },
      meta: { names: names, premises: [o.p1, o.p2], concl: [o.c1, o.c2], outcome: o.ev.outcome }
    };
  }

  /* =====================================================================
     Registry
     ===================================================================== */
  BS.CATS = [
    { id: 'alphabet', label: 'Alphabet tests', blurb: 'Positions, series, codes and letter puzzles' },
    { id: 'number', label: 'Number tests', blurb: 'Series, odd one out and digit puzzles' },
    { id: 'position', label: 'Position & sequence', blurb: '“Fifth from the left” and seating order' },
    { id: 'syllogism', label: 'Syllogisms', blurb: 'All, some and no: what follows?' }
  ];
  BS.cat = function (id) { return BS.CATS.filter(function (c) { return c.id === id; })[0]; };

  BS.GENERATORS = {
    alphabet: [
      { type: 'alpha-nth', fn: alphaNth }, { type: 'alpha-mirror', fn: alphaMirror }, { type: 'alpha-between', fn: alphaBetween },
      { type: 'alpha-series', fn: alphaSeries }, { type: 'alpha-code', fn: alphaCode }, { type: 'alpha-sort', fn: alphaSort }
    ],
    number: [
      { type: 'num-series', fn: function (r, l) { return numSeries(r, l, false); } }, { type: 'num-missing', fn: function (r, l) { return numSeries(r, l, true); } },
      { type: 'num-odd', fn: numOdd }, { type: 'num-digits', fn: digitCount }, { type: 'num-sort', fn: numSort },
      { type: 'num-same', fn: numSame }, { type: 'num-multiples', fn: numMultiples }
    ],
    position: [
      { type: 'pos-row', fn: posRow }, { type: 'pos-rank', fn: posRank }, { type: 'pos-swap', fn: posSwap }, { type: 'pos-between', fn: posBetween },
      { type: 'pos-element', fn: posElement }, { type: 'pos-pattern', fn: posPattern }, { type: 'pos-arrange', fn: posArrange }
    ],
    syllogism: [{ type: 'syllogism', fn: syllogism }]
  };

  BS.questionKey = function (q) { return q.prompt + '|' + (q.tiles || []).join(',') + '|' + (q.statements || []).join(',') + '|' + (q.conclusions || []).join(','); };

  BS.validQuestion = function (q) {
    if (!q || typeof q.prompt !== 'string' || !q.prompt || typeof q.explain !== 'string' || !q.explain) return false;
    if (!Array.isArray(q.options) || q.options.length < 4) return false;
    if (new Set(q.options).size !== q.options.length) return false;
    return Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length;
  };

  // Make one question. opts: { cats: [...], level: 1-3, avoid: [keys], lastType: string }
  BS.generate = function (rng, opts) {
    var cats = opts.cats && opts.cats.length ? opts.cats : BS.CATS.map(function (c) { return c.id; });
    var level = Math.max(1, Math.min(3, opts.level || 1)), avoid = opts.avoid || [], fallback = null;
    for (var tries = 0; tries < 80; tries++) {
      var cat = pick(rng, cats), gens = BS.GENERATORS[cat], g = pick(rng, gens);
      if (gens.length > 1 && g.type === opts.lastType && tries < 40) continue;
      var q;
      try { q = g.fn(rng, level); } catch (e) { continue; }
      if (!BS.validQuestion(q)) continue;
      q.cat = cat; q.level = level; q.type = g.type; q.key = BS.questionKey(q);
      fallback = q;
      if (avoid.indexOf(q.key) === -1) return q;
    }
    return fallback;
  };
})();
