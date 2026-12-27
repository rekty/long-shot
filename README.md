[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

# Long Shot

A daily trivia game where you bet on how rare your answer is. Every UTC day, everyone gets the same four open questions. You type a short free-text answer, then bet how many people out of 100 would say the same thing. A Pollinations model judges the answer and estimates that share, and the score pays you for a rare valid answer plus a well-aimed bet.

Built for [Pollinations quest #23934](https://github.com/pollinations/pollinations/issues/23934).

## Live

https://rekty.github.io/long-shot/

## How it works

- **The same four questions for everyone:** `QUESTIONS` in `game.js` is a fixed bank of 48 open questions. `dailyQuestions()` takes the UTC date (`dayKey()`), hashes it, and uses a seeded shuffle to pick four. The round changes at 00:00 UTC, shown as a live countdown. Two players on different time zones still get the same questions on the same UTC day.
- **Free-text answers:** type any short answer (up to 80 characters). Nothing is chosen from a list.
- **The bet:** a slider says how many of 100 people would give the same answer. The bet is **not** sent to the model. `buildJudgeMessages()` sends only the question and the answer, so the bet cannot change the share, and the same answer always gets the same judge input.
- **The judge:** one call per answer to `POST https://gen.pollinations.ai/v1/chat/completions` with `openai/gpt-5.4-nano` (a quest-credit model, `paid_only: false`). The reply is one JSON object: `valid`, `why`, `share` (0–100) and `share_why`. `parseVerdict()` reads it with tolerance for code fences and extra text, and it fails safely when the reply is not usable: the app says so and offers **Try again**.
- **Scoring (`scoreAnswer()`):**
  - Rarity: a valid answer earns `100 − share` points.
  - Bet bonus: `25 − |bet − share|` points, never below 0.
  - An invalid answer scores 0 for that question.
  - Maximum is 125 per question and 500 per round.
- **The crowd is a model estimate, not live players.** The page says this on every result, in the score explanation and in the rules list. There is no server and no database of other players, so the share is the model's estimate of how common the answer is.
- **Verdict card:** a clear Valid / Not valid stamp, the judge's short reason, a share bar, why that share fits, and the score broken into rarity + bet bonus with the arithmetic shown.
- **Scoreboard:** total score for the round, a per-question list, the UTC countdown, and a short rules list.
- **Practice round:** four random bank questions for trying the game without touching today's round. Practice scores are labelled as practice.
- **Recorded example:** `?example` (or the button) shows a round recorded from the live model by `scripts/record-example.mjs`. The answers are a sample player's words; every verdict and share is a real model reply. The page labels it as a recording.
- **Copy result:** puts a plain-text summary of the round on the clipboard so you can share it.
- **Sign-in and payment:** visitors sign in with the [Pollinations Pay](https://github.com/pollinations/pollinations/blob/main/BRING_YOUR_OWN_POLLEN.md) drop-in (`@pollinations/ui` `connect.js`, `<polli-connect models="text">`) and spend their own balance. The app never asks for or stores an API key, and there is no App Key.
- **No storage:** answers, verdicts and scores live in page memory only. Reloading clears the round. Nothing is sent anywhere except Pollinations.

## Tests

```bash
node --test
```

Covers `game.js`: the question bank, UTC day key, deterministic daily pick, practice pick, seed reproducibility, countdown, judge prompt (and that the bet is never sent), tolerant verdict parsing and safe failure, bet clamping, scoring, totals, share text and error messages.

## Run locally

Static files. No build step. Serve the folder:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` and connect with Pollinations. Add `?example` to the URL to open the recorded example.

## Files

```
index.html                 layout
app.js                     round flow, Pollinations call, rendering
game.js                    pure helpers: bank, daily pick, judge prompt, parser, scoring
example.js                 recorded example round from the live model
style.css                  responsive visual design
scripts/record-example.mjs records example.js with the live model (dev only)
test/game.test.mjs         node:test checks for game.js
```
