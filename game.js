/* =====================================================================
   BRAINSTREAK: game engine. No browser code, so it can be tested in Node.

   Modes
   - run:      endless questions, 3 lives, the streak is everything.
   - practice: pick a topic, unlimited lives, finish whenever you like.
   - daily:    10 questions that are the same for everyone on a given date.

   Scoring: a correct answer scores 10, plus 2 for every answer already in
   your streak (up to +20), plus up to 10 for speed when the timer is on.
   ===================================================================== */
(function () {
  var BS = (globalThis.BS = globalThis.BS || {});
  var DAILY_COUNT = 10;
  BS.DAILY_COUNT = DAILY_COUNT;
  BS.MILESTONE_EVERY = 5;

  function shuffleWith(rng, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function Game(opts) {
    opts = opts || {};
    this.mode = opts.mode || 'run';
    this.cats = opts.cats && opts.cats.length ? opts.cats.slice() : BS.CATS.map(function (c) { return c.id; });
    this.difficulty = opts.difficulty === 1 || opts.difficulty === 2 || opts.difficulty === 3 ? opts.difficulty : 'auto';
    this.dateKey = opts.dateKey || null;

    var seed = this.mode === 'daily'
      ? BS.hashString('brainstreak-daily-' + this.dateKey)
      : (opts.seed != null ? opts.seed : Math.floor(Math.random() * 2147483647));
    this.rng = BS.mulberry32(seed);

    this.lives = this.mode === 'run' ? 3 : Infinity;
    this.maxLives = this.lives;
    this.total = this.mode === 'daily' ? DAILY_COUNT : null;
    this.streak = 0; this.best = 0; this.score = 0; this.answered = 0; this.correct = 0;
    this.over = false; this.q = null; this.recent = []; this.lastType = null; this.history = [];

    if (this.mode === 'daily') {
      // Two questions from each category, plus two more, shuffled: a balanced set every day
      var ids = BS.CATS.map(function (c) { return c.id; });
      var plan = ids.concat(ids);
      plan.push(ids[Math.floor(this.rng() * ids.length)]);
      plan.push(ids[Math.floor(this.rng() * ids.length)]);
      this.plan = shuffleWith(this.rng, plan);
    }
  }

  // Difficulty 1-3. Auto mode rises as your streak grows; the daily challenge ramps up through the set.
  Game.prototype.currentLevel = function () {
    if (this.mode === 'daily') return this.answered < 4 ? 1 : this.answered < 8 ? 2 : 3;
    if (this.difficulty !== 'auto') return this.difficulty;
    return this.streak >= 10 ? 3 : this.streak >= 4 ? 2 : 1;
  };

  Game.prototype.next = function () {
    if (this.over) return null;
    var cats = this.mode === 'daily' ? [this.plan[this.answered]] : this.cats;
    var q = BS.generate(this.rng, { cats: cats, level: this.currentLevel(), avoid: this.recent.slice(-300), lastType: this.lastType });
    this.q = q; this.lastType = q.type; this.recent.push(q.key);
    return q;
  };

  // choice: option index, or -1 when time runs out. timeFrac: share of time left (0 to 1), or null if the timer is off.
  Game.prototype.answer = function (choice, timeFrac) {
    if (this.over) throw new Error('This game is over');
    if (!this.q) throw new Error('No question to answer');
    var timedOut = choice === -1, correct = !timedOut && choice === this.q.answer, points = 0, milestone = null;
    this.answered++;
    if (correct) {
      this.correct++; this.streak++;
      var bonus = 2 * Math.min(this.streak - 1, 10);
      var speed = timeFrac == null ? 0 : Math.round(10 * Math.max(0, Math.min(1, timeFrac)));
      points = 10 + bonus + speed;
      this.score += points;
      if (this.streak > this.best) this.best = this.streak;
      if (this.streak % BS.MILESTONE_EVERY === 0) milestone = this.streak;
    } else {
      this.streak = 0;
      if (this.mode === 'run') this.lives--;
    }
    if (this.mode === 'run' && this.lives <= 0) this.over = true;
    if (this.mode === 'daily' && this.answered >= DAILY_COUNT) this.over = true;
    this.history.push({ key: this.q.key, cat: this.q.cat, type: this.q.type, correct: correct, timedOut: timedOut });
    return { correct: correct, points: points, streak: this.streak, best: this.best, lives: this.lives, over: this.over, milestone: milestone, timedOut: timedOut, answerIndex: this.q.answer, q: this.q };
  };

  Game.prototype.finish = function () { this.over = true; };

  Game.prototype.summary = function () {
    return {
      mode: this.mode, answered: this.answered, correct: this.correct,
      accuracy: this.answered ? Math.round(100 * this.correct / this.answered) : 0,
      score: this.score, best: this.best
    };
  };

  BS.Game = Game;
})();
