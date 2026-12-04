/* =====================================================================
   BRAINSTREAK: saved data. Everything stays in this browser (localStorage).
   Nothing is sent anywhere. Anything read back is validated, so damaged or
   edited data can never break the app.
   ===================================================================== */
(function () {
  var BS = (globalThis.BS = globalThis.BS || {});
  var KEY = 'brainstreak-v1';
  var MIN_DAILY_ANSWERS = 5;           // answers needed in a day to keep the day streak alive
  BS.MIN_DAILY_ANSWERS = MIN_DAILY_ANSWERS;

  var blocked = false;
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  var TIMERS = ['off', 'relaxed', 'normal', 'quick'];

  function pad(n) { return String(n).padStart(2, '0'); }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { var p = k.split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])); }
  function prevKey(k) { var d = parseKey(k); d.setDate(d.getDate() - 1); return dayKey(d); }

  function count(v, max) {
    var n = Number(v);
    return Number.isInteger(n) && n >= 0 && n <= max ? n : 0;
  }

  function fresh() {
    var byCat = {};
    BS.CATS.forEach(function (c) { byCat[c.id] = { a: 0, c: 0 }; });
    return {
      stats: { answered: 0, correct: 0, xp: 0, best: 0, byCat: byCat },
      days: {}, daily: {},
      settings: { timer: 'normal', difficulty: 'auto', motion: false }
    };
  }

  function clean(raw) {
    var s = fresh();
    if (!raw || typeof raw !== 'object') return s;
    var st = raw.stats || {};
    s.stats.answered = count(st.answered, 1e7);
    s.stats.correct = Math.min(count(st.correct, 1e7), s.stats.answered);
    s.stats.xp = count(st.xp, 1e9 - 1);
    s.stats.best = count(st.best, 1e5);
    BS.CATS.forEach(function (c) {
      var v = (st.byCat || {})[c.id] || {};
      var a = count(v.a, 1e7), k = Math.min(count(v.c, 1e7), a);
      s.stats.byCat[c.id] = { a: a, c: k };
    });
    if (raw.days && typeof raw.days === 'object') {
      Object.keys(raw.days).forEach(function (k) {
        var n = raw.days[k];
        if (DATE_RE.test(k) && Number.isInteger(n) && n >= 0 && n <= 100000) s.days[k] = n;
      });
    }
    if (raw.daily && typeof raw.daily === 'object') {
      Object.keys(raw.daily).forEach(function (k) {
        var v = raw.daily[k];
        if (!DATE_RE.test(k) || !v || typeof v !== 'object') return;
        var total = Math.max(1, count(v.total, 50) || BS.DAILY_COUNT);
        s.daily[k] = { score: Math.min(count(v.score, 50), total), total: total };
      });
    }
    var se = raw.settings || {};
    s.settings.timer = TIMERS.indexOf(se.timer) !== -1 ? se.timer : 'normal';
    s.settings.difficulty = se.difficulty === 1 || se.difficulty === 2 || se.difficulty === 3 ? se.difficulty : 'auto';
    s.settings.motion = se.motion === true;
    return s;
  }

  var Store = (BS.Store = {});
  Store.dayKey = dayKey;
  Store.isBlocked = function () { return blocked; };

  Store.load = function () {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? clean(JSON.parse(raw)) : fresh();
    } catch (err) { blocked = true; return fresh(); }
  };
  Store.save = function (state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { blocked = true; }
  };
  Store.wipe = function () {
    try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
    return fresh();
  };

  // Record one answer. Updates totals, per-topic accuracy, XP, best streak and today's count.
  Store.record = function (state, cat, correct, points, streakAfter) {
    var st = state.stats, today = dayKey(new Date());
    st.answered++;
    if (correct) st.correct++;
    st.xp = Math.min(st.xp + points, 1e9 - 1);
    if (streakAfter > st.best) st.best = streakAfter;
    if (st.byCat[cat]) { st.byCat[cat].a++; if (correct) st.byCat[cat].c++; }
    state.days[today] = (state.days[today] || 0) + 1;
    Store.save(state);
  };

  // The first Daily Challenge attempt of a date counts; replays do not overwrite it.
  Store.recordDaily = function (state, key, score, total) {
    if (state.daily[key]) return false;
    state.daily[key] = { score: score, total: total };
    Store.save(state);
    return true;
  };

  // Consecutive days with enough answers. A day that has not ended yet does not break the streak.
  Store.dayStreak = function (days, todayKey) {
    var k = (days[todayKey] || 0) >= MIN_DAILY_ANSWERS ? todayKey : prevKey(todayKey), n = 0;
    while ((days[k] || 0) >= MIN_DAILY_ANSWERS) { n++; k = prevKey(k); }
    return n;
  };

  var RANKS = [['Rookie', 0], ['Sharp', 150], ['Quick', 500], ['Brainy', 1200], ['Genius', 2500], ['Legend', 5000]];
  Store.rank = function (xp) {
    var i = 0;
    RANKS.forEach(function (r, idx) { if (xp >= r[1]) i = idx; });
    return { name: RANKS[i][0], min: RANKS[i][1], next: i + 1 < RANKS.length ? RANKS[i + 1][1] : null, nextName: i + 1 < RANKS.length ? RANKS[i + 1][0] : null };
  };

  // The topic with the lowest accuracy, once at least 5 questions have been answered in it
  Store.weakest = function (stats) {
    var worst = null, rate = 2;
    Object.keys(stats.byCat || {}).forEach(function (id) {
      var v = stats.byCat[id];
      if (v.a >= 5 && v.c / v.a < rate) { rate = v.c / v.a; worst = id; }
    });
    return worst;
  };

  Store.timerSeconds = function (q, timer) {
    if (timer === 'off') return null;
    var mult = timer === 'relaxed' ? 1.6 : timer === 'quick' ? 0.7 : 1;
    return Math.max(10, Math.round(q.secs * mult));
  };
})();
