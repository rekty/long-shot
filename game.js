// Pure helpers for Long Shot. No DOM, no network: shared by app.js, the
// record script and the tests.

export const MODEL = "openai/gpt-5.4-nano";
export const API = "https://gen.pollinations.ai/v1/chat/completions";
export const ROUND_SIZE = 4;
export const MAX_ANSWER = 80;
export const MIN_GUESS = 1;
export const MAX_GUESS = 99;
export const DEFAULT_GUESS = 25;
// Per question: rarity (0..100) + calibration bonus (0..25).
export const MAX_QUESTION_SCORE = 125;
export const MAX_BONUS = 25;

// Open questions with a wide space of short, valid answers. The bank is fixed
// so that every player gets the same four questions on the same UTC day.
export const QUESTIONS = [
    { id: "country-p", text: "Name a country that starts with the letter P." },
    { id: "country-s", text: "Name a country that starts with the letter S." },
    { id: "number-1-10", text: "Name a whole number from 1 to 10." },
    { id: "color", text: "Name a colour." },
    { id: "breakfast", text: "Name a food people often eat for breakfast." },
    { id: "fruit", text: "Name a fruit." },
    { id: "vegetable", text: "Name a vegetable." },
    { id: "sport-ball", text: "Name a sport played with a ball." },
    { id: "instrument", text: "Name a musical instrument." },
    { id: "sea-animal", text: "Name an animal that lives in the sea." },
    { id: "african-animal", text: "Name an animal that lives in Africa." },
    { id: "bird", text: "Name a bird." },
    { id: "city-europe", text: "Name a city in Europe." },
    { id: "us-state", text: "Name a state in the United States." },
    { id: "month-31", text: "Name a month with 31 days." },
    { id: "day-week", text: "Name a day of the week." },
    { id: "planet", text: "Name a planet in our solar system." },
    { id: "metal", text: "Name a metal." },
    { id: "gemstone", text: "Name a gemstone." },
    { id: "board-game", text: "Name a board game." },
    { id: "superpower", text: "Name a superpower you would want to have." },
    { id: "kitchen-item", text: "Name something you find in a kitchen." },
    { id: "school-bag", text: "Name something you find in a school bag." },
    { id: "uniform-job", text: "Name a job where people wear a uniform." },
    { id: "drink", text: "Name a drink." },
    { id: "dessert", text: "Name a dessert." },
    { id: "season", text: "Name a season of the year." },
    { id: "weather", text: "Name a word for the weather." },
    { id: "tree", text: "Name a tree." },
    { id: "flower", text: "Name a flower." },
    { id: "car-brand", text: "Name a car brand." },
    { id: "shape", text: "Name a shape." },
    { id: "tool", text: "Name a tool." },
    { id: "red-thing", text: "Name something that is usually red." },
    { id: "emotion", text: "Name an emotion." },
    { id: "dance", text: "Name a dance." },
    { id: "language", text: "Name a language people speak." },
    { id: "fictional-character", text: "Name a fictional character that many people know." },
    { id: "birthday-song", text: "Name a song people often sing at a birthday party." },
    { id: "chore", text: "Name a household chore." },
    { id: "rainy-day", text: "Name something you do on a rainy day." },
    { id: "wheels", text: "Name something that has wheels." },
    { id: "ice-cream", text: "Name a flavour of ice cream." },
    { id: "pizza-topping", text: "Name a topping for a pizza." },
    { id: "school-subject", text: "Name a school subject." },
    { id: "holiday", text: "Name a holiday that people celebrate." },
    { id: "board-piece", text: "Name a game you can play with a deck of cards." },
    { id: "smell", text: "Name something with a strong smell." },
];

export function clampText(text, max = MAX_ANSWER) {
    const s = String(text ?? "")
        .replace(/\s+/g, " ")
        .trim();
    return s.length > max ? s.slice(0, max) : s;
}

// ---------- the daily round ----------

const pad = (n) => String(n).padStart(2, "0");

/** UTC calendar day, e.g. "2026-12-27". The round changes at 00:00 UTC. */
export function dayKey(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) throw new Error("Invalid date.");
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** FNV-1a 32-bit hash. Deterministic across browsers. */
export function hashString(text) {
    let h = 0x811c9dc5;
    const s = String(text ?? "");
    for (let i = 0; i < s.length; i += 1) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
}

/** Small seeded PRNG (mulberry32). Returns a function that yields 0..1. */
export function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Seeded Fisher-Yates shuffle. Returns a new array. */
export function shuffle(list, rand) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rand() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/** Pick `count` question objects from the bank with a seeded shuffle. */
export function pickQuestions(seedText, count = ROUND_SIZE) {
    const rand = mulberry32(hashString(`long-shot:${seedText}`));
    return shuffle(QUESTIONS, rand).slice(0, count);
}

/** The four questions for a UTC day. Same for every player. */
export function dailyQuestions(date = new Date()) {
    const key = typeof date === "string" ? date : dayKey(date);
    return pickQuestions(`daily:${key}`);
}

/** A practice round. Not shared with other players; the seed is random. */
export function practiceQuestions(seed = Math.random()) {
    return pickQuestions(`practice:${seed}`);
}

/** Example round recorded from the live model (ids from the bank). */
export function questionsByIds(ids) {
    const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
    return ids.map((id) => byId.get(id)).filter(Boolean);
}

/** Milliseconds until the next round opens (next 00:00 UTC). */
export function msToReset(now = new Date()) {
    const d = now instanceof Date ? now : new Date(now);
    const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
    return Math.max(0, next - d.getTime());
}

/** 3661000 -> "01:01:01". */
export function formatCountdown(ms) {
    const total = Math.max(0, Math.floor(Number(ms) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** "2026-12-27" -> "27 December 2026". */
const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];
export function formatDay(key) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key ?? ""));
    if (!m) return String(key ?? "");
    const month = MONTHS[Number(m[2]) - 1] || "";
    return `${Number(m[3])} ${month} ${m[1]}`;
}

// ---------- the judge ----------

export const JUDGE_RULES = [
    'You are the judge for "Long Shot", a daily trivia game.',
    "A player answers an open question in a few words and also bets how many of 100 people would give the same answer.",
    "You judge the answer and estimate how common it is. You never see the player's bet.",
    "",
    "Reply with ONLY one JSON object, on one line, with exactly these keys:",
    '{"valid": true or false, "why": "...", "share": 0 to 100, "share_why": "..."}',
    "",
    "Rules:",
    "- valid is true when the answer is a serious, understandable answer to this question. Spelling and small wording differences are fine. A place, name or spelling you are not sure of still counts if it is a real attempt.",
    "- valid is false when the answer is empty, off-topic, nonsense, an insult, a refusal, or a joke that does not answer the question.",
    "- share is your estimate of how many people out of 100 would give this same answer to this question. Very common answers are high. Unusual but valid answers are low. Judge the answer itself, not how it is typed.",
    '- why: one short sentence, 15 words or fewer, in plain words, that says why the answer is valid or not. Start with "Valid:" or "Not valid:".',
    '- share_why: one short sentence, 20 words or fewer, that says why that share fits.',
    "- No markdown, no code fence, no text outside the JSON object.",
].join("\n");

export function buildJudgeMessages({ question, answer }) {
    const q = clampText(question, 200);
    const a = clampText(answer, MAX_ANSWER);
    return [
        { role: "system", content: JUDGE_RULES },
        {
            role: "user",
            content: `Question: ${q}\nAnswer: ${a}\n\nJudge this answer. Reply with the JSON object only.`,
        },
    ];
}

function failed() {
    return { ok: false, valid: false, why: "", share: 0, shareWhy: "" };
}

function toBool(value) {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "string") {
        const s = value.trim().toLowerCase();
        if (["true", "yes", "valid", "correct"].includes(s)) return true;
        if (["false", "no", "invalid", "incorrect"].includes(s)) return false;
    }
    return null;
}

function toShare(value) {
    if (value === null || value === undefined || value === "") return null;
    const n = typeof value === "string" ? Number(value.replace(/[%\s]/g, "")) : Number(value);
    if (!Number.isFinite(n)) return null;
    return Math.min(100, Math.max(0, Math.round(n)));
}

/** Read the judge reply. Tolerant of code fences and extra text around the JSON. */
export function parseVerdict(raw) {
    const text = String(raw ?? "").replace(/```(?:json)?/gi, "");
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end <= start) return failed();
    let obj;
    try {
        obj = JSON.parse(text.slice(start, end + 1));
    } catch {
        return failed();
    }
    if (!obj || typeof obj !== "object") return failed();
    const valid = toBool(obj.valid);
    const share = toShare(obj.share);
    if (valid === null || share === null) return failed();
    return {
        ok: true,
        valid,
        why: clampText(obj.why ?? "", 160),
        share,
        shareWhy: clampText(obj.share_why ?? obj.shareWhy ?? "", 200),
    };
}

// ---------- scoring ----------

export function clampGuess(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return DEFAULT_GUESS;
    return Math.min(MAX_GUESS, Math.max(MIN_GUESS, n));
}

/**
 * Score one answer.
 * Rarity: a valid answer earns 100 - share points (share = people out of 100
 * who would say the same). Calibration: the closer the player's bet to the
 * real share, the bigger the bonus, up to 25 points. Invalid answers earn 0.
 */
export function scoreAnswer({ valid, share, guess }) {
    const s = Math.min(100, Math.max(0, Math.round(Number(share) || 0)));
    const g = clampGuess(guess);
    const gap = Math.abs(g - s);
    if (!valid) return { valid: false, base: 0, bonus: 0, gap, total: 0 };
    const base = 100 - s;
    const bonus = Math.max(0, MAX_BONUS - gap);
    return { valid: true, base, bonus, gap, total: base + bonus };
}

export function totalScore(entries) {
    return (entries || []).reduce((sum, e) => sum + (e && e.score ? e.score.total : 0), 0);
}

export function maxTotal(count = ROUND_SIZE) {
    return count * MAX_QUESTION_SCORE;
}

/** Plain-text result to copy and share. */
export function shareText({ day, mode, entries, total }) {
    const title =
        mode === "daily"
            ? `Long Shot ${day}`
            : mode === "practice"
              ? "Long Shot practice round"
              : "Long Shot recorded example";
    const lines = [title, ""];
    for (const e of entries || []) {
        const q = e.question ? e.question.text : "";
        const verdict = e.verdict;
        if (!e.score) continue;
        const mark = verdict && verdict.valid ? "valid" : "not valid";
        lines.push(`${q}`);
        lines.push(
            `  ${e.answer} — ${mark}, ${verdict ? verdict.share : "?"} of 100 would say it, score ${e.score.total}`,
        );
    }
    lines.push("", `Total: ${total} of ${maxTotal((entries || []).length)}`);
    return lines.join("\n");
}

/** Turn an error into a short, plain message. */
export function errorText(error) {
    const status = error && error.status;
    if (!status) return "Could not reach Pollinations. Check your connection, then try again.";
    if (status === 400) return "Pollinations did not accept that answer (HTTP 400). Try a shorter answer.";
    if (status === 401) return "Pollinations did not accept the sign-in (HTTP 401). Connect again, then try again.";
    if (status === 402 || status === 403)
        return `Your Pollen balance or key limit is too low (HTTP ${status}). Check your account at enter.pollinations.ai.`;
    if (status === 429) return "The judge is busy (HTTP 429). Wait a moment, then try again.";
    if (status >= 500) return `Pollinations had a server error (HTTP ${status}). Try again in a moment.`;
    return `The judge failed (HTTP ${status}). Try again.`;
}
