/* Browser smoke test (optional). Opens the real app in headless Chromium and PLAYS it.

   Needs Playwright:   npm install playwright && npx playwright install chromium
   Run:                node tests/browser-smoke.js
   Optional:           SHOTS=./shots node tests/browser-smoke.js   (saves screenshots)
*/
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const URL = 'file://' + path.resolve(__dirname, '../index.html');
const SHOTS = process.env.SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
const errors = [];
function ok(name, cond, extra) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? '  -> ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  const txt = (s) => page.locator(s).first().textContent();
  const shot = async (n) => { if (SHOTS) { await page.waitForTimeout(450); await page.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
  const go = async (h) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(200); };
  const q = () => page.evaluate(() => { const g = BS.app.game(); return g && g.q ? { answer: g.q.answer, cat: g.q.cat, type: g.q.type, level: g.q.level, n: g.q.options.length } : null; });
  const game = () => page.evaluate(() => { const g = BS.app.game(); return g ? { streak: g.streak, lives: g.lives, score: g.score, answered: g.answered, correct: g.correct, over: g.over, best: g.best, mode: g.mode } : null; });
  const answerRight = async () => { const k = await q(); await page.locator('.opt').nth(k.answer).click(); };
  const answerWrong = async () => { const k = await q(); await page.locator('.opt').nth((k.answer + 1) % k.n).click(); };
  const reset = async () => { await page.evaluate(() => { localStorage.clear(); }); await page.goto(URL); await page.waitForSelector('.hero'); };

  console.log('Home');
  await page.goto(URL); await page.waitForSelector('.hero');
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('.hero');
  ok('hero and call to action', (await txt('.hero h1')).includes('streak') && await page.locator('[data-action=start-run]').count() === 1);
  ok('four topic cards', await page.locator('.cat-card').count() === 4);
  ok('daily challenge card', (await txt('.daily')).includes('10 questions'));
  ok('day streak starts at 0', (await txt('.stat')).includes('0'));
  await shot('home');

  console.log('Streak run');
  await page.click('[data-action=start-run]'); await page.waitForSelector('.qcard');
  ok('goes to the play screen', page.url().endsWith('#/play'));
  ok('three hearts and streak 0', await page.locator('.heart').count() === 3 && (await txt('#streakNum')) === '0');
  ok('question, options and timer shown', (await txt('#prompt')).length > 10 && await page.locator('.opt').count() >= 4 && await page.locator('#timer').count() === 1);
  ok('top navigation is hidden while playing', !(await page.locator('.topbar').isVisible()));
  await shot('play-question');
  const t0 = await txt('#timerText'); await page.waitForTimeout(1300); const t1 = await txt('#timerText');
  ok('the timer counts down', Number.parseInt(t1) < Number.parseInt(t0), t0 + ' -> ' + t1);
  await answerRight();
  ok('correct answer: green feedback, points, streak 1', (await txt('#feedback')).includes('Correct') && (await txt('#streakNum')) === '1' && Number(await txt('#scoreNum')) >= 10);
  ok('explanation is shown', (await txt('#feedback .explain')).length > 15);
  ok('options are marked', await page.locator('.opt.correct').count() === 1);
  ok('focus moves to the Next button', await page.evaluate(() => document.activeElement && document.activeElement.id === 'nextBtn'));
  await shot('feedback-correct');
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  ok('Enter goes to the next question', await page.locator('#feedback').count() === 0 && (await game()).answered === 1);
  const k2 = await q(); await page.keyboard.press(String(k2.answer + 1)); await page.waitForTimeout(100);
  ok('pressing the number key answers', (await game()).streak === 2);
  await page.keyboard.press('Enter');
  for (let i = 0; i < 3; i++) { await answerRight(); await page.click('#nextBtn'); }
  let g = await game();
  ok('five in a row builds streak 5 and a bonus', g.streak === 5 && g.score > 50, JSON.stringify(g));
  ok('a milestone banner appeared', await page.evaluate(() => /in a row/.test(document.getElementById('toast').textContent)));
  await answerWrong();
  ok('wrong answer: streak resets, a life is lost, best is kept', (await txt('#feedback')).includes('Not quite') && (await txt('#streakNum')) === '0' && await page.locator('.heart:not(.lost)').count() === 2);
  ok('it tells you the streak ended and shows the right answer', (await txt('#feedback')).includes('streak of 5') && await page.locator('.opt.correct').count() === 1 && await page.locator('.opt.wrong').count() === 1);
  await shot('feedback-wrong');
  await page.click('#nextBtn');
  await page.evaluate(() => BS.app.forceTimeout()); await page.waitForTimeout(100);
  ok('running out of time counts as wrong', (await txt('#feedback')).includes('Time') && (await game()).lives === 1);
  await page.click('#nextBtn');
  await answerWrong();
  ok('the run ends on the third mistake', (await game()).over === true && (await txt('#nextBtn')).includes('See results'));
  await page.click('#nextBtn');
  ok('results page: best streak, accuracy, XP, rank', (await txt('.results')).includes('Run over') && await page.locator('.stat-box').count() === 4 && (await txt('.rank-card')).length > 3);
  ok('the missed questions are listed for review (3 wrong)', await page.locator('.miss').count() === 3);
  await page.locator('.miss summary').first().click();
  ok('a review shows the correct answer and the reasoning', (await txt('.miss[open]')).includes('Correct answer'));
  await shot('results');
  await page.click('[data-action=again]'); await page.waitForSelector('.qcard');
  g = await game(); ok('Play again starts a fresh run', g.streak === 0 && g.lives === 3 && g.answered === 0);

  console.log('Quitting');
  await answerRight(); await page.click('#nextBtn');
  await page.click('[data-action=quit]');
  ok('leaving asks first', await page.locator('#dlg h2:has-text("End this run?")').count() === 1);
  await page.click('#dlgNo'); ok('"Keep playing" stays in the game', page.url().endsWith('#/play'));
  await page.click('[data-action=quit]'); await page.click('#dlgYes'); await page.waitForTimeout(150);
  ok('ending the run shows results', (await txt('main')).includes('Run over'));
  await page.click('.result-actions a'); await page.waitForSelector('.hero');

  console.log('Practice by topic');
  const cats = [['alphabet', 'Alphabet'], ['number', 'Number'], ['position', 'Position'], ['syllogism', 'Syllogism']];
  for (const [id, label] of cats) {
    await go('#/'); await page.click(`[data-action=start-practice][data-cat=${id}]`); await page.waitForSelector('.qcard');
    const k = await q();
    ok(`${id}: questions come from that topic, and there are no lives`, k.cat === id && (await txt('.hud-mode')) === 'Practice' && await page.locator('.heart').count() === 0);
    await answerWrong(); ok(`${id}: practice never ends on a wrong answer`, !(await game()).over);
  }
  console.log('Syllogism screen');
  await go('#/'); await page.click('[data-action=start-practice][data-cat=syllogism]'); await page.waitForSelector('.qcard');
  ok('statements, conclusions and five options', await page.locator('.stmts li').count() >= 4 && await page.locator('.opt').count() === 5 && (await txt('.stmts.concl')).includes('I.'));
  await answerWrong();
  ok('a Venn diagram appears with dots', await page.locator('.venn').count() === 1 && await page.locator('.venn-dot').count() >= 1);
  await shot('syllogism-feedback');
  await go('#/'); await page.click('[data-action=start-practice][data-cat=position]'); await page.waitForSelector('.qcard');
  for (let i = 0; i < 30; i++) { const k = await q(); if (k.type === 'pos-arrange') break; await page.locator('.opt').nth(0).click(); await page.click('#nextBtn'); }
  if ((await q()).type === 'pos-arrange') { ok('seating puzzle shows clues and reveals the seating', await page.locator('.stmts li').count() >= 3); await answerRight(); ok('the seating is revealed after answering', await page.locator('#feedback .tile').count() >= 4); await shot('arrangement'); }

  console.log('Daily challenge');
  await reset();
  await page.click('[data-action=start-daily]'); await page.waitForSelector('.qcard');
  ok('daily shows question 1 of 10', (await txt('.hud-mode')).includes('Question 1 of 10'));
  const cat10 = [];
  for (let i = 0; i < 10; i++) { cat10.push((await q()).cat); await answerRight(); if (i < 9) await page.click('#nextBtn'); }
  ok('the set mixes all four topics', new Set(cat10).size === 4, cat10.join(','));
  ok('the last button says See results', (await txt('#nextBtn')).includes('See results'));
  await page.click('#nextBtn');
  ok('daily results: 10 out of 10 and saved', (await txt('.results')).includes('Daily challenge complete') && (await txt('.results .big-num')).includes('10') && (await txt('.callout')).includes('saved'));
  await page.click('[data-action=share-daily]'); await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  ok('the result can be copied to share', /Brainstreak daily \d{4}-\d{2}-\d{2}: 10\/10/.test(clip), clip);
  await page.click('.result-actions a'); await page.waitForSelector('.hero');
  ok("home shows today's score and a 1-day streak", (await txt('.daily')).includes('10') && (await txt('.stat')).includes('1'));
  await shot('home-after-daily');
  await page.click('[data-action=start-daily]'); await page.waitForSelector('.qcard');
  const firstPrompt = (await txt('#prompt'));
  for (let i = 0; i < 10; i++) { await answerWrong(); if (i < 9) await page.click('#nextBtn'); }
  await page.click('#nextBtn');
  ok('a replay is practice and does not overwrite the first score', (await txt('.callout')).includes('replay') && (await page.evaluate(() => BS.app.state().daily[Object.keys(BS.app.state().daily)[0]].score)) === 10);

  console.log('Stats and persistence');
  await page.reload(); await page.waitForSelector('main');
  await go('#/stats');
  ok('stats persist after reload', Number((await txt('.stats-grid .stat-box b'))) >= 20);
  ok('per-topic bars and a 14-day strip', await page.locator('.bar-row').count() === 4 && await page.locator('.day').count() === 14 && await page.locator('.day.full').count() >= 1);
  ok('daily scores are listed', (await txt('.plain-list')).includes('10/10'));
  await shot('stats');

  console.log('Learn');
  await go('#/learn');
  ok('four topics of tips', await page.locator('details.learn').count() === 4 && await page.locator('.tips li').count() >= 15);
  await page.locator('details.learn').nth(3).locator('summary').click();
  await page.locator('details.learn').nth(3).locator('[data-action=start-practice]').click(); await page.waitForSelector('.qcard');
  ok('a practice button starts that topic', (await q()).cat === 'syllogism');
  await shot('learn');

  console.log('Settings');
  await go('#/settings');
  await page.locator('label.choice:has-text("Off")').click();
  await page.locator('label.choice:has-text("Hard")').click();
  await go('#/'); await page.click('[data-action=start-run]'); await page.waitForSelector('.qcard');
  ok('timer off removes the timer bar', await page.locator('#timer').count() === 0);
  ok('difficulty Hard gives level 3 questions', (await q()).level === 3);
  await answerRight();
  ok('with the timer off there is no speed bonus (score is 10)', (await game()).score === 10);
  await go('#/settings');
  await page.locator('label.switch:has-text("Reduce motion")').click();
  ok('reduce motion is applied', await page.getAttribute('html', 'data-motion') === 'reduced');
  await shot('settings');
  await page.locator('label.choice:has-text("Auto")').click(); await page.locator('label.choice:has-text("Normal")').click();
  await page.reload(); await go('#/settings');
  ok('settings persist', await page.locator('input[data-setting=timer][value=normal]').isChecked() && await page.getAttribute('html', 'data-motion') === 'reduced');
  await page.click('[data-action=reset-all]'); await page.click('#dlgYes'); await page.waitForTimeout(200);
  await go('#/stats');
  ok('reset clears the stats', (await txt('.stats-grid .stat-box b')) === '0');

  console.log('Robustness');
  await page.evaluate(() => localStorage.setItem('brainstreak-v1', '{"stats":{"answered":"x","xp":1e99,"byCat":{"alphabet":{"a":3,"c":9}}},"days":{"bad":1},"settings":{"timer":"hax"}}'));
  await go('#/'); await page.reload(); await page.waitForSelector('.hero');
  ok('corrupted saved data is cleaned, not trusted', !(await page.evaluate(() => document.body.innerText)).match(/undefined|NaN/));
  await go('#/play'); await page.waitForTimeout(150);
  ok('opening the play address with no game goes home', page.url().endsWith('#/') || page.url().endsWith('index.html#/'));
  await go('#/nope'); ok('unknown page is friendly', (await txt('main')).includes('could not be found'));

  console.log('Phone (390 x 844)');
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  mp.on('console', x => { if (x.type() === 'error') errors.push('mobile ' + x.text()); });
  mp.on('pageerror', e => errors.push('mobile pageerror: ' + e.message));
  await mp.goto(URL); await mp.waitForSelector('.hero');
  ok('bottom navigation shows on the phone', await mp.locator('.nav-bottom').isVisible() && !(await mp.locator('.nav-top').isVisible()));
  const over = async (label) => { const w = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })); ok('no sideways scrolling: ' + label, w.sw <= w.iw, JSON.stringify(w)); };
  await over('home'); if (SHOTS) await mp.screenshot({ path: path.join(SHOTS, 'mobile-home.png') });
  for (const r of ['#/learn', '#/stats', '#/settings']) { await mp.evaluate(h => { location.hash = h; }, r); await mp.waitForTimeout(200); await over(r); }
  await mp.evaluate(() => { location.hash = '#/'; }); await mp.waitForTimeout(150);
  for (const c of ['syllogism', 'position', 'number', 'alphabet']) {
    await mp.evaluate(() => { location.hash = '#/'; }); await mp.waitForTimeout(100);
    await mp.locator(`[data-action=start-practice][data-cat=${c}]`).tap(); await mp.waitForSelector('.qcard');
    ok('bottom navigation is hidden while playing (' + c + ')', !(await mp.locator('.nav-bottom').isVisible()));
    const heights = await mp.evaluate(() => [...document.querySelectorAll('.opt')].map(e => e.getBoundingClientRect().height));
    ok('answer buttons are big enough to tap (' + c + ')', heights.every(h => h >= 48), heights.join(','));
    await over('question ' + c);
    if (SHOTS) await mp.screenshot({ path: path.join(SHOTS, 'mobile-play-' + c + '.png') });
    await mp.locator('.opt').nth(0).tap(); await mp.waitForSelector('#feedback'); await over('feedback ' + c);
    if (SHOTS && c === 'syllogism') await mp.screenshot({ path: path.join(SHOTS, 'mobile-feedback-syllogism.png'), fullPage: true });
  }
  await m.close();

  console.log('Console health');
  const real = errors.filter(e => !/ERR_(INTERNET|NAME|CONNECTION)|Failed to load resource/.test(e));
  ok('no console errors', real.length === 0, real.join(' || '));

  await browser.close();
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
