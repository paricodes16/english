/* =====================================================================
   BRAINSTREAK: views. Each function returns HTML for a page or part of one.
   Every piece of text goes through esc() so nothing can run as code.
   ===================================================================== */
(function () {
  var BS = (globalThis.BS = globalThis.BS || {});
  var V = (BS.views = {});

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  BS.esc = esc;

  /* ---------- icons ---------- */
  var ICONS = {
    flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2.5-5 .3 1.6 1.2 2.5 2 2.8C11.3 8.5 11 5 12 2z"/>',
    heart: '<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 10c0 5.4-7 10-7 10z"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'
  };
  function icon(name, size, filled) {
    return '<svg class="ic" width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="' + (filled ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  }
  BS.icon = icon;

  var CAT_STYLE = { alphabet: { glyph: 'Aa', cls: 'c-alpha' }, number: { glyph: '42', cls: 'c-num' }, position: { glyph: '⇄', cls: 'c-pos' }, syllogism: { glyph: '∴', cls: 'c-syl' } };
  V.catStyle = function (id) { return CAT_STYLE[id] || { glyph: '?', cls: '' }; };
  function catBadge(id) { return '<span class="cat-badge ' + CAT_STYLE[id].cls + '" aria-hidden="true">' + CAT_STYLE[id].glyph + '</span>'; }

  function head(eyebrow, title, lede) {
    return '<header class="page-head"><p class="eyebrow">' + esc(eyebrow) + '</p><h1>' + esc(title) + '</h1>' + (lede ? '<p class="lede">' + lede + '</p>' : '') + '</header>';
  }

  function streakFlame(n, size) {
    var tier = n >= 10 ? 3 : n >= 5 ? 2 : n >= 1 ? 1 : 0;
    return '<span class="flame" data-tier="' + tier + '">' + icon('flame', size || 22, true) + '</span>';
  }

  /* ---------- Home ---------- */
  // ctx: { state, today, dayStreak, todayCount, dailyResult }
  V.home = function (ctx) {
    var st = ctx.state.stats, rank = BS.Store.rank(st.xp), weak = BS.Store.weakest(st);
    var need = Math.max(0, BS.MIN_DAILY_ANSWERS - ctx.todayCount);
    var pct = rank.next ? Math.round(100 * (st.xp - rank.min) / (rank.next - rank.min)) : 100;

    var nudge = ctx.dayStreak > 0 && need > 0
      ? 'Answer <b>' + need + ' more</b> today to keep your ' + ctx.dayStreak + '-day streak going.'
      : ctx.dayStreak > 0 ? 'Your ' + ctx.dayStreak + '-day streak is safe for today. Nicely done.'
        : need > 0 ? 'Answer <b>' + need + '</b> question' + (need === 1 ? '' : 's') + ' today to start a day streak.' : 'Day streak started. Come back tomorrow to keep it.';

    var daily = ctx.dailyResult
      ? '<p class="big-num">' + ctx.dailyResult.score + '<small>/' + ctx.dailyResult.total + '</small></p><p class="muted">Today\u2019s score. Come back tomorrow for a new set.</p>' +
        '<button type="button" class="btn" data-action="start-daily">Replay for practice</button>'
      : '<p class="muted">10 questions, the same for everyone today. One mix of every topic, getting harder as you go.</p>' +
        '<button type="button" class="btn primary" data-action="start-daily">Play today\u2019s challenge ' + icon('arrow', 18) + '</button>';

    var cats = BS.CATS.map(function (c) {
      var v = st.byCat[c.id], acc = v.a ? Math.round(100 * v.c / v.a) : null;
      return '<article class="card cat-card">' + catBadge(c.id) + '<div class="grow"><h3>' + esc(c.label) + (weak === c.id ? ' <span class="tag warn">Weak spot</span>' : '') + '</h3>' +
        '<p class="muted small">' + esc(c.blurb) + '</p>' +
        '<div class="meter" aria-hidden="true"><i style="width:' + (acc == null ? 0 : acc) + '%"></i></div>' +
        '<p class="small muted">' + (acc == null ? 'Not tried yet' : acc + '% correct · ' + v.a + ' answered') + '</p></div>' +
        '<button type="button" class="btn sm" data-action="start-practice" data-cat="' + c.id + '">Practise</button></article>';
    }).join('');

    return '<div class="page">' +
      '<section class="hero"><div><p class="eyebrow">Aptitude reasoning, as a game</p><h1>Keep the streak alive.</h1>' +
      '<p class="lede">Alphabet tests, number series, “fifth from the left” puzzles and syllogisms. Answer correctly to build a streak, lose three lives and the run ends.</p>' +
      '<div class="row"><button type="button" class="btn primary lg" data-action="start-run">' + icon('bolt', 20, true) + 'Start a streak run</button></div>' +
      '<p class="small muted nudge">' + nudge + '</p></div>' +
      '<div class="stat-stack">' +
      '<div class="stat"><span class="stat-ic">' + streakFlame(ctx.dayStreak, 28) + '</span><div><b>' + ctx.dayStreak + '</b><span>day streak</span></div></div>' +
      '<div class="stat"><span class="stat-ic gold">' + icon('star', 26, true) + '</span><div><b>' + st.best + '</b><span>best run streak</span></div></div>' +
      '<div class="stat wide"><div class="grow"><b>' + esc(rank.name) + '</b><span>' + st.xp + ' XP' + (rank.next ? ' · ' + (rank.next - st.xp) + ' to ' + esc(rank.nextName) : ' · top rank') + '</span>' +
      '<div class="meter" aria-hidden="true"><i style="width:' + pct + '%"></i></div></div></div></div></section>' +

      '<section class="section"><div class="card daily"><div class="daily-head">' + icon('calendar', 22) + '<h2>Daily challenge</h2></div>' + daily + '</div></section>' +

      '<section class="section"><h2>Practise a topic</h2><p class="muted sec-lede">No lives to lose. Finish whenever you like.</p>' +
      (weak ? '<p class="callout">Your weakest topic so far is <b>' + esc(BS.cat(weak).label) + '</b>. <button type="button" class="link-btn" data-action="start-practice" data-cat="' + weak + '">Practise it now</button></p>' : '') +
      '<div class="grid two">' + cats + '</div></section></div>';
  };

  /* ---------- Venn diagram for syllogisms ---------- */
  var ANCHORS = { 1: [62, 84], 2: [218, 84], 3: [140, 66], 4: [140, 214], 5: [98, 148], 6: [182, 148], 7: [140, 118] };
  V.venn = function (names, occupied) {
    var dots = occupied.map(function (r) { return '<circle class="venn-dot" cx="' + ANCHORS[r][0] + '" cy="' + ANCHORS[r][1] + '" r="8"/>'; }).join('');
    return '<svg class="venn" viewBox="0 0 280 262" role="img" aria-label="Venn diagram of ' + esc(names.join(', ')) + ' with dots marking groups that have members">' +
      '<circle class="va" cx="100" cy="100" r="72"/><circle class="vb" cx="180" cy="100" r="72"/><circle class="vc" cx="140" cy="164" r="72"/>' +
      '<text class="vl la" x="8" y="18">' + esc(names[0]) + '</text><text class="vl lb" x="272" y="18" text-anchor="end">' + esc(names[1]) + '</text>' +
      '<text class="vl lc" x="140" y="258" text-anchor="middle">' + esc(names[2]) + '</text>' + dots + '</svg>';
  };

  /* ---------- Play ---------- */
  function hearts(game) {
    if (game.mode !== 'run') return '<span class="hud-mode">' + (game.mode === 'daily' ? 'Question ' + Math.min(game.answered + (game.over ? 0 : 1), game.total) + ' of ' + game.total : 'Practice') + '</span>';
    var out = '';
    for (var i = 0; i < game.maxLives; i++) out += '<span class="heart' + (i < game.lives ? '' : ' lost') + '">' + icon('heart', 22, i < game.lives) + '</span>';
    return '<span class="hearts" role="img" aria-label="' + game.lives + ' of ' + game.maxLives + ' lives left">' + out + '</span>';
  }

  V.hud = function (game) {
    return '<div class="hud"><button type="button" class="icon-btn" data-action="quit" aria-label="Leave this game">' + icon('x', 20) + '</button>' +
      '<div class="hud-streak" data-tier="' + (game.streak >= 10 ? 3 : game.streak >= 5 ? 2 : game.streak >= 1 ? 1 : 0) + '">' + streakFlame(game.streak, 26) + '<b id="streakNum">' + game.streak + '</b><small>streak</small></div>' +
      '<div class="hud-mid">' + hearts(game) + '</div>' +
      '<div class="hud-score">' + icon('star', 18, true) + '<b id="scoreNum">' + game.score + '</b></div></div>';
  };

  function levelDots(n) { var s = ''; for (var i = 1; i <= 3; i++) s += '<i class="' + (i <= n ? 'on' : '') + '"></i>'; return '<span class="lvl" aria-label="Level ' + n + ' of 3">' + s + '</span>'; }

  function tilesHtml(tiles, mark) {
    return '<ul class="tiles" aria-label="Sequence">' + tiles.map(function (t, i) {
      return '<li class="tile' + (t === '?' ? ' q' : '') + (mark && mark[i] ? ' hit' : '') + '">' + esc(t) + '</li>';
    }).join('') + '</ul>';
  }

  // result: null while answering, otherwise the object returned by Game.answer. chosen: option index (or -1)
  V.question = function (game, q, result, chosen, timerOn) {
    var showTiles = q.tiles && q.type !== 'num-odd';
    var letters = 'ABCDE';
    var opts = q.options.map(function (o, i) {
      var state = '';
      if (result) state = i === q.answer ? ' correct' : i === chosen ? ' wrong' : ' dim';
      return '<button type="button" class="opt' + state + '" data-action="choose" data-i="' + i + '"' + (result ? ' aria-disabled="true"' : '') + '><span class="key">' + letters[i] + '</span><span class="txt">' + esc(o) + '</span>' +
        (result && i === q.answer ? '<span class="mark">' + icon('check', 20) + '</span>' : '') + '</button>';
    }).join('');

    return V.hud(game) +
      (timerOn ? '<div class="timer" id="timer" role="progressbar" aria-label="Time left" aria-valuemin="0" aria-valuemax="100"><i id="timerFill"></i><span id="timerText"></span></div>' : '<div class="timer-gap"></div>') +
      '<article class="qcard" id="qcard"><div class="qmeta"><span class="cat-pill ' + CAT_STYLE[q.cat].cls + '">' + esc(BS.cat(q.cat).label) + '</span>' + levelDots(q.level) + '</div>' +
      '<h1 class="prompt" id="prompt">' + esc(q.prompt) + '</h1>' +
      (showTiles ? tilesHtml(q.tiles) : '') +
      (q.statements ? '<div class="stmts"><p class="label">' + (q.type === 'syllogism' ? 'Statements' : 'Clues') + '</p><ol>' + q.statements.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div>' : '') +
      (q.conclusions ? '<div class="stmts concl"><p class="label">Conclusions</p><ul>' + q.conclusions.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="options" role="group" aria-labelledby="prompt">' + opts + '</div></article>' +
      (result ? V.feedback(game, q, result, chosen) : '<p class="hint small muted">Tip: press 1–' + q.options.length + ' or A–' + letters[q.options.length - 1] + ' to answer.</p>');
  };

  V.feedback = function (game, q, r, chosen) {
    var head = r.correct ? 'Correct! +' + r.points + ' points' : r.timedOut ? 'Time\u2019s up' : 'Not quite';
    var sub = r.correct ? (r.streak > 1 ? r.streak + ' in a row' : 'Streak started')
      : (r._lostStreak > 1 ? 'Your streak of ' + r._lostStreak + ' ended' : 'Streak reset') + (game.mode === 'run' ? ' · ' + (r.lives > 0 ? r.lives + (r.lives === 1 ? ' life left' : ' lives left') : 'no lives left') : '');
    var extra = '';
    if (q.syl) extra = '<figure class="venn-fig">' + V.venn(q.syl.names, q.syl.diagram) + '<figcaption>' + esc(q.syl.note) + '</figcaption></figure>';
    if (q.reveal) extra = '<p class="label">The seating, left to right</p>' + tilesHtml(q.reveal);
    var last = r.over ? 'See results' : 'Next question';
    return '<section class="feedback ' + (r.correct ? 'good' : 'bad') + '" id="feedback" role="status" aria-live="polite" tabindex="-1">' +
      '<div class="fb-head"><span class="fb-ic">' + icon(r.correct ? 'check' : 'x', 22) + '</span><div><h2>' + esc(head) + '</h2><p>' + esc(sub) + '</p></div></div>' +
      '<p class="explain">' + esc(q.explain) + '</p>' + extra +
      '<button type="button" class="btn primary lg block" id="nextBtn" data-action="next">' + last + ' ' + icon('arrow', 20) + '</button></section>';
  };

  /* ---------- Results ---------- */
  // info: { game, summary, xpGained, rankBefore, rankAfter, missed:[q], dailyRecorded, dateKey, dayStreak }
  V.results = function (info) {
    var g = info.game, s = info.summary, title = g.mode === 'run' ? 'Run over' : g.mode === 'daily' ? 'Daily challenge complete' : 'Practice finished';
    var big = g.mode === 'daily' ? s.correct + '<small>/' + g.total + '</small>' : s.score + '<small> pts</small>';
    var rank = BS.Store.rank(info.xp), pct = rank.next ? Math.round(100 * (info.xp - rank.min) / (rank.next - rank.min)) : 100;
    var missed = info.missed.length
      ? '<section class="section"><h2>Review your mistakes</h2><p class="muted sec-lede">Reading the reasoning is the fastest way to get quicker.</p>' + info.missed.map(function (m, i) {
        return '<details class="card miss"><summary><span class="cat-badge sm ' + CAT_STYLE[m.q.cat].cls + '" aria-hidden="true">' + CAT_STYLE[m.q.cat].glyph + '</span><span class="grow">' + esc(m.q.prompt) + '</span></summary>' +
          (m.q.tiles && m.q.type !== 'num-odd' ? tilesHtml(m.q.tiles) : '') +
          (m.q.statements ? '<ol class="plain">' + m.q.statements.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' : '') +
          (m.q.conclusions ? '<ul class="plain">' + m.q.conclusions.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
          '<p><b>Correct answer:</b> ' + esc(m.q.options[m.q.answer]) + (m.chosen >= 0 ? ' <span class="muted">(you chose ' + esc(m.q.options[m.chosen]) + ')</span>' : ' <span class="muted">(time ran out)</span>') + '</p>' +
          '<p class="explain">' + esc(m.q.explain) + '</p></details>';
      }).join('') + '</section>' : '';
    var dailyNote = g.mode === 'daily'
      ? '<p class="callout ' + (info.dailyRecorded ? 'good' : '') + '">' + (info.dailyRecorded ? 'Today\u2019s score is saved: <b>' + s.correct + ' out of ' + g.total + '</b>.' : 'This replay is just practice. Your first attempt today stays as your score.') + '</p>' +
        '<button type="button" class="btn" data-action="share-daily">' + icon('copy', 18) + 'Copy my result</button>' : '';

    return '<div class="page narrow results"><header class="page-head"><p class="eyebrow">' + esc(title) + '</p><h1 class="big-num">' + big + '</h1></header>' +
      '<div class="stats-grid">' +
      '<div class="stat-box">' + streakFlame(s.best, 24) + '<b>' + s.best + '</b><span>best streak</span></div>' +
      '<div class="stat-box"><b>' + s.accuracy + '%</b><span>accuracy</span></div>' +
      '<div class="stat-box"><b>' + s.answered + '</b><span>answered</span></div>' +
      '<div class="stat-box"><b>+' + info.xpGained + '</b><span>XP earned</span></div></div>' +
      '<div class="card flat rank-card"><b>' + esc(rank.name) + '</b><span class="muted small"> ' + info.xp + ' XP' + (rank.next ? ' · ' + (rank.next - info.xp) + ' to ' + esc(rank.nextName) : '') + '</span><div class="meter" aria-hidden="true"><i style="width:' + pct + '%"></i></div></div>' +
      dailyNote +
      '<div class="row result-actions">' + (g.mode === 'daily' ? '' : '<button type="button" class="btn primary lg" data-action="again">Play again</button>') + '<a class="btn lg" href="#/">Home</a></div>' + missed + '</div>';
  };

  /* ---------- Learn ---------- */
  var TIPS = {
    alphabet: [
      ['Learn the anchor letters', 'E = 5, J = 10, O = 15, T = 20, Y = 25. Remember “EJOTY” and every other letter is only one or two steps from an anchor.'],
      ['Opposite letters add up to 27', 'A and Z, B and Y, C and X… so the position from the right end is 27 minus the position from the left.'],
      ['Letters between two letters', 'Subtract the positions and take away 1. Between D (4) and K (11) there are 11 − 4 − 1 = 6 letters.'],
      ['Series: turn letters into numbers', 'Write each letter’s position and look at the gaps. If the gaps look random, split the series into odd and even terms and check each one separately.'],
      ['Codes: map the example letter by letter', 'Write the example word above its code and find the shift for each letter: constant forward, constant backward, mirror (opposite letter), or growing (+1, +2, +3).'],
      ['Alphabetical order puzzles', 'Always write the letters in order first, then count. Do not try to do it in your head.']
    ],
    number: [
      ['A checklist for series', '1) Differences. 2) Differences of the differences. 3) Multiply or divide. 4) Squares, cubes, primes. 5) Two interleaved series. 6) Each term made from the previous two.'],
      ['Memorise the basics', 'Squares up to 20², cubes up to 10³ and primes up to 50 make most series recognisable at a glance.'],
      ['Odd one out', 'Test divisibility (3, 7, 9, 11), perfect squares, primes, even or odd, and the digit sum. The odd one is the only number that fails the shared test.'],
      ['Digit pattern puzzles', 'Read left to right once. Put a small tick under each match. A match needs the exact neighbours the question asks for, so check both sides.'],
      ['Rearranging digits', 'Write the sorted digits on paper first, then count from the end the question names.']
    ],
    position: [
      ['Total in a row', 'Total = position from left + position from right − 1. The person is counted in both positions, so subtract one.'],
      ['Rank from the other end', 'Rank from bottom = total − rank from top + 1. Between two people (A above B): total − A’s rank from top − B’s rank from bottom.'],
      ['Moving along a row', '“The 3rd to the right of the 5th from the left” is simply place 5 + 3 = 8. To the left, subtract.'],
      ['Swaps', 'After two people swap, each one stands where the other stood. Use the new position to find the other person’s old position, then the total.'],
      ['Seating puzzles', 'Draw empty boxes numbered 1 to n. Place the strongest clues first (ends, “immediately next to”), then fit the rest. Cross out impossible seats as you go.']
    ],
    syllogism: [
      ['The four statements', '“All A are B”, “No A is B”, “Some A are B”, “Some A are not B”. Treat them as true, even if they sound silly in real life.'],
      ['Assume every group has members', 'Most aptitude tests assume the named groups are not empty. So “All A are B” also gives “Some A are B” and “Some B are A”.'],
      ['Conversions that are safe', '“No A is B” can be flipped to “No B is A”. “Some A are B” flips to “Some B are A”. “All A are B” gives “Some B are A”. “Some A are not B” cannot be flipped.'],
      ['Use a Venn diagram', 'Draw three circles. A conclusion follows only if it is true in every diagram you could draw. If you can draw one diagram where it is false, it does not follow.'],
      ['Either-or', 'If neither conclusion follows alone, but they are a complementary pair about the same two groups (for example “Some A are B” and “No A is B”), then “Either I or II” follows.'],
      ['Check your reasoning', 'After each syllogism in the game, Brainstreak shows a Venn diagram that fits the statements and, when a conclusion fails, one where it is false.']
    ]
  };
  V.learn = function () {
    return '<div class="page narrow">' + head('Learn', 'Shortcuts that save seconds', 'Short tips for each topic. Read one, then try it straight away.') +
      BS.CATS.map(function (c, i) {
        return '<details class="card learn"' + (i === 0 ? ' open' : '') + '><summary>' + catBadge(c.id) + '<span class="grow"><b>' + esc(c.label) + '</b><span class="muted small block">' + esc(c.blurb) + '</span></span></summary>' +
          '<ol class="tips">' + TIPS[c.id].map(function (t) { return '<li><b>' + esc(t[0]) + '.</b> ' + esc(t[1]) + '</li>'; }).join('') + '</ol>' +
          '<button type="button" class="btn primary" data-action="start-practice" data-cat="' + c.id + '">Practise ' + esc(c.label.toLowerCase()) + ' ' + icon('arrow', 18) + '</button></details>';
      }).join('') +
      '<p class="callout">Speed comes from pattern recognition, and pattern recognition comes from seeing many examples. Ten minutes a day beats an hour once a week.</p></div>';
  };

  /* ---------- Stats ---------- */
  V.stats = function (ctx) {
    var st = ctx.state.stats, rank = BS.Store.rank(st.xp), weak = BS.Store.weakest(st);
    var acc = st.answered ? Math.round(100 * st.correct / st.answered) : 0;
    var bars = BS.CATS.map(function (c) {
      var v = st.byCat[c.id], p = v.a ? Math.round(100 * v.c / v.a) : 0;
      return '<div class="bar-row">' + catBadge(c.id) + '<div class="grow"><div class="row between"><b>' + esc(c.label) + '</b><span class="small muted">' + (v.a ? p + '% of ' + v.a : 'no answers yet') + '</span></div><div class="meter lg" aria-hidden="true"><i style="width:' + p + '%"></i></div></div></div>';
    }).join('');
    var dots = '';
    for (var i = 13; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i); var k = BS.Store.dayKey(d), n = ctx.state.days[k] || 0;
      dots += '<li class="day ' + (n >= BS.MIN_DAILY_ANSWERS ? 'full' : n > 0 ? 'part' : '') + '" title="' + k + ': ' + n + ' answered"><span class="sr-only">' + k + ': ' + n + ' answered</span><i></i><small>' + d.getDate() + '</small></li>';
    }
    var dailies = Object.keys(ctx.state.daily).sort().reverse().slice(0, 7).map(function (k) { var v = ctx.state.daily[k]; return '<li><span>' + k + '</span><b>' + v.score + '/' + v.total + '</b></li>'; }).join('');
    return '<div class="page narrow">' + head('Stats', 'Your progress') +
      '<div class="stats-grid"><div class="stat-box"><b>' + st.answered + '</b><span>answered</span></div><div class="stat-box"><b>' + acc + '%</b><span>accuracy</span></div>' +
      '<div class="stat-box">' + streakFlame(ctx.dayStreak, 24) + '<b>' + ctx.dayStreak + '</b><span>day streak</span></div><div class="stat-box"><b>' + st.best + '</b><span>best run streak</span></div></div>' +
      '<div class="card flat rank-card"><b>' + esc(rank.name) + '</b><span class="muted small"> ' + st.xp + ' XP' + (rank.next ? ' · ' + (rank.next - st.xp) + ' to ' + esc(rank.nextName) : ' · top rank') + '</span></div>' +
      '<section class="section"><h2>By topic</h2><div class="card flat">' + bars + '</div>' +
      (weak ? '<p class="callout">Focus here next: <b>' + esc(BS.cat(weak).label) + '</b>. <button type="button" class="link-btn" data-action="start-practice" data-cat="' + weak + '">Practise it</button></p>' : '<p class="muted small">Answer at least 5 questions in a topic to see your weak spot.</p>') + '</section>' +
      '<section class="section"><h2>Last 14 days</h2><ul class="days" aria-label="Days practised">' + dots + '</ul><p class="muted small">A full dot means ' + BS.MIN_DAILY_ANSWERS + ' or more answers that day (it keeps your day streak).</p></section>' +
      '<section class="section"><h2>Daily challenge scores</h2>' + (dailies ? '<ul class="plain-list">' + dailies + '</ul>' : '<p class="muted">No daily challenge played yet.</p>') + '</section></div>';
  };

  /* ---------- Settings ---------- */
  function radios(name, value, items) {
    return '<div class="choice-row" role="radiogroup">' + items.map(function (it) {
      return '<label class="choice"><input type="radio" name="' + name + '" data-setting="' + name + '" value="' + it[0] + '"' + (String(value) === String(it[0]) ? ' checked' : '') + '><span>' + it[1] + '</span></label>';
    }).join('') + '</div>';
  }
  V.settings = function (state, blocked) {
    var s = state.settings;
    return '<div class="page narrow">' + head('Settings', 'Make it fit you') +
      (blocked ? '<p class="callout warn"><b>Storage is blocked.</b> Your browser is not letting Brainstreak save, so progress will be lost when you close this tab.</p>' : '') +
      '<section class="settings-group"><h2>Timer</h2><p class="muted sec-lede">Aptitude tests are timed, so practising with a timer helps. Slower settings give you more seconds per question.</p>' +
      radios('timer', s.timer, [['off', 'Off'], ['relaxed', 'Relaxed'], ['normal', 'Normal'], ['quick', 'Quick']]) + '</section>' +
      '<section class="settings-group"><h2>Difficulty</h2><p class="muted sec-lede">Auto starts easy and gets harder as your streak grows. The daily challenge always ramps up by itself.</p>' +
      radios('difficulty', s.difficulty, [['auto', 'Auto'], [1, 'Easy'], [2, 'Medium'], [3, 'Hard']]) + '</section>' +
      '<section class="settings-group"><h2>Motion</h2><div class="switch-row"><div><b>Reduce motion</b><p class="small muted">Turns off flame, shake and pop animations. Your device setting is always respected too.</p></div>' +
      '<label class="switch"><span class="sr-only">Reduce motion</span><input type="checkbox" data-setting="motion"' + (s.motion ? ' checked' : '') + '><i></i></label></div></section>' +
      '<section class="settings-group"><h2>Your data</h2><ul class="facts"><li>Progress is saved <b>only in this browser</b>. No accounts, no server, no tracking.</li><li>Clearing browser data, or using another browser or device, starts fresh.</li></ul>' +
      '<button type="button" class="btn danger" data-action="reset-all">Reset all progress</button></section></div>';
  };

  V.notFound = function () { return '<div class="page narrow"><div class="empty"><h2>That page could not be found</h2><a class="btn primary" href="#/">Return home</a></div></div>'; };
})();
