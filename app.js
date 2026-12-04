/* =====================================================================
   BRAINSTREAK: app logic. Routing, the game flow, the question timer
   and keyboard shortcuts. Pages use "#/..." addresses so they work on
   GitHub Pages as they are.
   ===================================================================== */
(function () {
  var BS = globalThis.BS, V = BS.views, S = BS.Store, icon = BS.icon;
  var $ = function (sel) { return document.querySelector(sel); };
  var main = $('#main');

  var state = S.load();
  var game = null, result = null, chosen = -1;
  var session = { xp: 0, missed: [], dailyRecorded: false };
  var timer = { total: 0, deadline: 0, id: null, pausedLeft: null, on: false };

  /* ---------- helpers ---------- */
  function today() { return S.dayKey(new Date()); }
  function ctx() {
    var t = today();
    return { state: state, today: t, dayStreak: S.dayStreak(state.days, t), todayCount: state.days[t] || 0, dailyResult: state.daily[t] || null };
  }
  function applySettings() {
    if (state.settings.motion) document.documentElement.setAttribute('data-motion', 'reduced');
    else document.documentElement.removeAttribute('data-motion');
  }

  var toastTimer;
  function toast(msg, cls) {
    var t = $('#toast');
    t.className = 'toast show' + (cls ? ' ' + cls : '');
    t.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  var dlg = $('#dlg');
  function confirmDialog(title, body, yesLabel) {
    return new Promise(function (resolve) {
      $('#dlgBody').innerHTML = '<h2 id="dlgTitle">' + BS.esc(title) + '</h2><p>' + BS.esc(body) + '</p><div class="dlg-actions"><button type="button" class="btn" id="dlgNo">Keep playing</button><button type="button" class="btn danger" id="dlgYes">' + BS.esc(yesLabel) + '</button></div>';
      var done = function (v) { if (dlg.open) dlg.close(); resolve(v); };
      $('#dlgNo').onclick = function () { done(false); };
      $('#dlgYes').onclick = function () { done(true); };
      dlg.oncancel = function () { resolve(false); };
      dlg.showModal();
      $('#dlgNo').focus();
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(new Error('copy failed')); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  /* ---------- timer ---------- */
  function stopTimer() { clearInterval(timer.id); timer.id = null; }
  function tick() {
    var left = Math.max(0, timer.deadline - Date.now()), pct = timer.total ? left / timer.total * 100 : 0;
    var fill = $('#timerFill'), text = $('#timerText'), bar = $('#timer');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = Math.ceil(left / 1000) + 's';
    if (bar) { bar.setAttribute('aria-valuenow', Math.round(pct)); bar.classList.toggle('low', pct < 25); }
    if (left <= 0) { stopTimer(); choose(-1); }
  }
  function startTimer() {
    stopTimer(); timer.on = false;
    var secs = game && game.q ? S.timerSeconds(game.q, state.settings.timer) : null;
    if (!secs) return;
    timer.total = secs * 1000; timer.deadline = Date.now() + timer.total; timer.on = true; timer.pausedLeft = null;
    tick(); timer.id = setInterval(tick, 100);
  }
  // The clock is fair: it pauses while the tab is hidden
  document.addEventListener('visibilitychange', function () {
    if (!timer.on || result) return;
    if (document.hidden && timer.id) { timer.pausedLeft = timer.deadline - Date.now(); stopTimer(); }
    else if (!document.hidden && timer.pausedLeft != null) { timer.deadline = Date.now() + timer.pausedLeft; timer.pausedLeft = null; timer.id = setInterval(tick, 100); tick(); }
  });

  /* ---------- game flow ---------- */
  function startGame(mode, cat) {
    stopTimer();
    game = new BS.Game({ mode: mode, cats: cat ? [cat] : null, difficulty: state.settings.difficulty, dateKey: today() });
    result = null; chosen = -1; session = { xp: 0, missed: [], dailyRecorded: false };
    game.next();
    if (location.hash === '#/play') route(); else location.hash = '#/play';
  }

  function timerIsOn() { return !!(game && game.q && S.timerSeconds(game.q, state.settings.timer)); }

  function renderQuestion() {
    main.innerHTML = '<div class="play">' + V.question(game, game.q, result, chosen, !result && timerIsOn()) + '</div>';
    var prompt = $('#prompt');
    if (result) {
      var next = $('#nextBtn'); if (next) next.focus({ preventScroll: false });
      var card = $('#qcard'); if (card) card.classList.add(result.correct ? 'pop' : 'shake');
    } else {
      if (prompt) { prompt.setAttribute('tabindex', '-1'); prompt.focus({ preventScroll: true }); }
      startTimer();
    }
  }

  function renderResults() {
    stopTimer();
    var c = ctx();
    main.innerHTML = V.results({ game: game, summary: game.summary(), xpGained: session.xp, xp: state.stats.xp, missed: session.missed, dailyRecorded: session.dailyRecorded, dayStreak: c.dayStreak });
    var h = main.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  function choose(i) {
    if (!game || !game.q || result || game.over) return;
    var left = timer.on ? Math.max(0, timer.deadline - Date.now()) / timer.total : null;
    var wasOn = timer.on; stopTimer(); timer.on = false;
    var before = game.streak, q = game.q;
    var r;
    try { r = game.answer(i, wasOn ? left : null); } catch (e) { return; }
    r._lostStreak = before;
    result = r; chosen = i;
    S.record(state, q.cat, r.correct, r.points, r.streak);
    session.xp += r.points;
    if (!r.correct) session.missed.push({ q: q, chosen: i });
    if (game.mode === 'daily' && game.over) session.dailyRecorded = S.recordDaily(state, today(), game.correct, game.total);
    renderQuestion();
    if (r.milestone) toast(r.milestone + ' in a row!', 'fire');
    else if (r.correct && state.days[today()] === BS.MIN_DAILY_ANSWERS) toast('Day streak: ' + S.dayStreak(state.days, today()) + ' day' + (S.dayStreak(state.days, today()) === 1 ? '' : 's'), 'fire');
  }

  function next() {
    if (!game || !result) return;
    if (game.over) { renderResults(); return; }
    result = null; chosen = -1;
    game.next();
    renderQuestion();
    window.scrollTo(0, 0);
  }

  function quit() {
    if (!game) { location.hash = '#/'; return; }
    if (game.over) { location.hash = '#/'; return; }
    if (game.answered === 0) { stopTimer(); game = null; location.hash = '#/'; return; }
    var daily = game.mode === 'daily';
    confirmDialog(daily ? 'Leave today\u2019s challenge?' : game.mode === 'run' ? 'End this run?' : 'Finish practising?',
      daily ? 'Your answers so far are saved in your stats, but today\u2019s challenge score is only recorded when you finish all 10.' : 'Your answers so far are already saved.',
      daily ? 'Leave' : 'See results').then(function (yes) {
      if (!yes) return;
      stopTimer();
      if (daily) { game = null; location.hash = '#/'; }
      else { game.finish(); result = result || { over: true }; renderResults(); }
    });
  }

  /* ---------- router ---------- */
  var TITLES = { '': 'Home', play: 'Play', learn: 'Learn', stats: 'Stats', settings: 'Settings' };
  function route() {
    var raw = location.hash.slice(1) || '/';
    var seg = raw.split('?')[0].split('/')[1] || '';
    document.body.classList.toggle('playing', seg === 'play');

    if (seg !== 'play') { stopTimer(); if (game && !game.over) game = null; else if (game && game.over) game = null; }

    if (seg === 'play') {
      if (!game) { location.hash = '#/'; return; }
      if (game.over && result && !game.q) renderResults(); else renderQuestion();
    }
    else if (seg === '') main.innerHTML = V.home(ctx());
    else if (seg === 'learn') main.innerHTML = V.learn();
    else if (seg === 'stats') main.innerHTML = V.stats(ctx());
    else if (seg === 'settings') main.innerHTML = V.settings(state, S.isBlocked());
    else { main.innerHTML = V.notFound(); seg = 'none'; }

    document.title = (TITLES[seg] || 'Not found') + ' · Brainstreak';
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === (seg === '' ? 'home' : seg)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (seg !== 'play') { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    switch (el.dataset.action) {
      case 'choose': choose(Number(el.dataset.i)); break;
      case 'next': next(); break;
      case 'quit': quit(); break;
      case 'start-run': startGame('run'); break;
      case 'start-daily': startGame('daily'); break;
      case 'start-practice': startGame('practice', el.dataset.cat); break;
      case 'again': startGame(game ? game.mode : 'run', game && game.mode === 'practice' && game.cats.length === 1 ? game.cats[0] : null); break;
      case 'share-daily': {
        var t = today(), c = ctx();
        var text = 'Brainstreak daily ' + t + ': ' + (state.daily[t] ? state.daily[t].score : game.correct) + '/' + BS.DAILY_COUNT + (c.dayStreak ? ' \u00b7 ' + c.dayStreak + '-day streak' : '');
        copyText(text).then(function () { toast('Result copied'); }, function () { toast('Could not copy'); }); break; }
      case 'reset-all':
        confirmDialog('Reset all progress?', 'Your stats, streaks, ranks and daily scores will be deleted from this browser. This cannot be undone.', 'Reset everything').then(function (yes) {
          if (yes) { state = S.wipe(); applySettings(); route(); toast('Progress reset'); }
        }); break;
    }
  });

  document.addEventListener('change', function (e) {
    var k = e.target.dataset && e.target.dataset.setting;
    if (!k) return;
    if (k === 'timer') state.settings.timer = e.target.value;
    else if (k === 'difficulty') state.settings.difficulty = e.target.value === 'auto' ? 'auto' : Number(e.target.value);
    else if (k === 'motion') state.settings.motion = e.target.checked;
    S.save(state); applySettings();
  });

  document.addEventListener('keydown', function (e) {
    if (!game || location.hash !== '#/play' || dlg.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (result) {
      if ((e.key === 'Enter' || e.key === ' ') && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); next(); }
      return;
    }
    var map = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, a: 0, b: 1, c: 2, d: 3, e: 4 };
    var i = map[e.key.toLowerCase()];
    if (i !== undefined && game.q && i < game.q.options.length) { e.preventDefault(); choose(i); }
  });

  window.addEventListener('hashchange', route);

  // Small hooks so the browser test can drive the game
  BS.app = { game: function () { return game; }, state: function () { return state; }, forceTimeout: function () { choose(-1); }, result: function () { return result; } };

  applySettings();
  route();
  if (S.isBlocked()) toast('Your browser is blocking storage, so progress will not be saved.');
})();
