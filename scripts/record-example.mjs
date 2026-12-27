// Records example.js from the live judge model.
// Dev script only: the app never calls it.
//
// Usage:
//   node scripts/record-example.mjs
//
// It reads the Pollinations key from POLLINATIONS_API_KEY, or from
// ~/.pollinations/credentials.json (the file the polli CLI writes).
// The key is never printed and never written into the repository.
// The four answers are written by hand as a sample player; every verdict and
// every share is a real reply from the live model.
import { readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
    API,
    MAX_BONUS,
    MODEL,
    buildJudgeMessages,
    clampText,
    parseVerdict,
    questionsByIds,
    scoreAnswer,
    totalScore,
} from "../game.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

async function readKey() {
    if (process.env.POLLINATIONS_API_KEY) return process.env.POLLINATIONS_API_KEY.trim();
    const file = join(homedir(), ".pollinations", "credentials.json");
    const data = JSON.parse(await readFile(file, "utf8"));
    const key = String(data.apiKey || "").trim();
    if (!key) throw new Error("No Pollinations key found.");
    return key;
}

const ids = ["country-p", "number-1-10", "breakfast", "sea-animal"];
const questions = questionsByIds(ids);
if (questions.length !== ids.length) throw new Error("Example question ids are missing from the bank.");

const answers = {
    "country-p": "Peru",
    "number-1-10": "7",
    breakfast: "toast",
    "sea-animal": "narwhal",
};
const guesses = {
    "country-p": 20,
    "number-1-10": 30,
    breakfast: 15,
    "sea-animal": 5,
};

async function judge(key, question, answer) {
    const response = await fetch(API, {
        method: "POST",
        headers: {
            "content-type": "application/json",
            authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
            model: MODEL,
            temperature: 0.2,
            max_tokens: 260,
            messages: buildJudgeMessages({ question, answer }),
        }),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 300)}`);
    let json;
    try {
        json = JSON.parse(text);
    } catch {
        throw new Error(`Reply was not JSON: ${text.slice(0, 300)}`);
    }
    const content = json?.choices?.[0]?.message?.content ?? "";
    return { content, verdict: parseVerdict(content) };
}

const key = await readKey();
const entries = [];
for (const q of questions) {
    const answer = answers[q.id];
    const guess = guesses[q.id];
    console.log(`judging ${q.id}: "${answer}"…`);
    const { content, verdict } = await judge(key, q.text, answer);
    if (!verdict.ok) throw new Error(`Could not read the verdict for ${q.id}: ${content}`);
    entries.push({
        question: { id: q.id, text: q.text },
        answer: clampText(answer),
        guess,
        verdict: {
            valid: verdict.valid,
            why: verdict.why,
            share: verdict.share,
            shareWhy: verdict.shareWhy,
        },
        score: scoreAnswer({ valid: verdict.valid, share: verdict.share, guess }),
    });
}

const day = new Date().toISOString().slice(0, 10);
const EXAMPLE = {
    day,
    model: MODEL,
    maxBonus: MAX_BONUS,
    entries,
    total: totalScore(entries),
};

const body = `// Example round recorded from the live ${MODEL} judge by scripts/record-example.mjs.
// The four answers are written by hand as a sample player. Every verdict and
// every share is a real model reply. The app shows it clearly as an example.
export const EXAMPLE = ${JSON.stringify(EXAMPLE, null, 4)};
`;
await writeFile(join(ROOT, "example.js"), body);
console.log(`wrote example.js (total ${EXAMPLE.total})`);
