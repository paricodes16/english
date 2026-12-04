# 🔥 Brainstreak

Practise aptitude-test reasoning as a game. Answer correctly to build a streak; lose three lives and the run ends.

![Home screen](docs/home.png)

## Topics

| Topic | What you practise |
|---|---|
| Alphabet tests | Letter positions, opposite letters, series, coding, alphabetical order |
| Number tests | Series, missing number, odd one out, digit puzzles, multiples |
| Position & sequence | "5th from the left", ranks, swaps, queues, seating arrangements |
| Syllogisms | All / Some / No statements, including "either I or II", with Venn diagrams |

There are 21 question types at three difficulty levels. Questions are generated fresh each time.

## Game modes

- **Streak run:** endless questions, 3 lives.
- **Practice:** one topic, no lives.
- **Daily challenge:** 10 questions, the same for everyone on a given calendar date. Only the first finished attempt counts.

A correct answer scores 10 points, plus a streak bonus (up to 20) and a speed bonus (up to 10) when the timer is on. Answer 5 questions in a day to keep your day streak. Points earn XP and ranks from Rookie to Legend.

| Question | Syllogism review |
|---|---|
| ![A question](docs/question.png) | ![Syllogism feedback](docs/syllogism.png) |

## Run it

No build step and no dependencies: open `index.html` in a browser. Or serve it locally:

```bash
npm start          # needs Python 3, then visit http://localhost:8000
```

## Test it

```bash
npm test                            # logic tests, needs only Node
npm install
npx playwright install chromium
npm run test:browser                # plays the game in headless Chromium
```

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository, on the `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open the **Actions** tab and run **Test and deploy** (or push again).

Each push to `main` runs both test suites and publishes the site only if they pass.

## Project structure

```
index.html            page shell
favicon.svg           tab icon
css/style.css         styles, light and dark
js/syllogism.js       syllogism solver (checks every possible Venn diagram)
js/questions.js       question generators
js/game.js            game rules and scoring
js/store.js           saved progress
js/views.js           page templates
js/app.js             routing, timer, keyboard controls
tests/                logic and browser tests
.github/workflows/    test and deploy pipeline
```

## Privacy

Progress is saved only in your browser's local storage. There are no accounts, servers or tracking.

## Keyboard

`1`–`5` or `A`–`E` to answer, `Enter` for the next question.

## Licence

[MIT](LICENSE)
