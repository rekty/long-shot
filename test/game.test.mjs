import test from "node:test";
import assert from "node:assert/strict";
import {
    API,
    DEFAULT_GUESS,
    JUDGE_RULES,
    MAX_ANSWER,
    MAX_BONUS,
    MAX_QUESTION_SCORE,
    MODEL,
    QUESTIONS,
    ROUND_SIZE,
    buildJudgeMessages,
    clampGuess,
    clampText,
    dailyQuestions,
    dayKey,
    errorText,
    formatCountdown,
    formatDay,
    hashString,
    maxTotal,
    msToReset,
    mulberry32,
    parseVerdict,
    pickQuestions,
    practiceQuestions,
    questionsByIds,
    scoreAnswer,
    shareText,
    shuffle,
    totalScore,
} from "../game.js";

test("model constants point at a quest-credit text model", () => {
    assert.equal(MODEL, "openai/gpt-5.4-nano");
    assert.equal(API, "https://gen.pollinations.ai/v1/chat/completions");
    assert.equal(ROUND_SIZE, 4);
    assert.equal(MAX_QUESTION_SCORE, 125);
});

test("question bank has unique ids and open questions", () => {
    assert.ok(QUESTIONS.length >= 40);
    const ids = new Set(QUESTIONS.map((q) => q.id));
    const texts = new Set(QUESTIONS.map((q) => q.text));
    assert.equal(ids.size, QUESTIONS.length);
    assert.equal(texts.size, QUESTIONS.length);
    for (const q of QUESTIONS) {
        assert.ok(q.text.endsWith("."), q.id);
        assert.ok(q.text.length <= 80, q.id);
    }
});

test("dayKey uses the UTC date and pads", () => {
    assert.equal(dayKey(new Date("2026-12-27T23:59:59Z")), "2026-12-27");
    assert.equal(dayKey(new Date("2026-12-28T00:00:00Z")), "2026-12-28");
    assert.equal(dayKey(new Date("2026-01-05T12:00:00Z")), "2026-01-05");
    assert.throws(() => dayKey(new Date("nope")));
});

test("dailyQuestions gives the same four questions for a UTC day, regardless of time", () => {
    const a = dailyQuestions("2026-12-27");
    const b = dailyQuestions(new Date("2026-12-27T00:00:01Z"));
    const c = dailyQuestions(new Date("2026-12-27T23:59:59Z"));
    assert.equal(a.length, ROUND_SIZE);
    assert.deepEqual(a.map((q) => q.id), b.map((q) => q.id));
    assert.deepEqual(a.map((q) => q.id), c.map((q) => q.id));
    assert.equal(new Set(a.map((q) => q.id)).size, ROUND_SIZE);
});

test("dailyQuestions changes from one day to the next", () => {
    const a = dailyQuestions("2026-12-27").map((q) => q.id).join(",");
    const b = dailyQuestions("2026-12-28").map((q) => q.id).join(",");
    assert.notEqual(a, b);
});

test("pickQuestions is deterministic for the same seed and stable across calls", () => {
    const one = pickQuestions("daily:2026-12-27", 3).map((q) => q.id);
    const two = pickQuestions("daily:2026-12-27", 3).map((q) => q.id);
    assert.deepEqual(one, two);
    assert.equal(one.length, 3);
});

test("practiceQuestions returns four distinct bank questions", () => {
    const qs = practiceQuestions(0.42);
    assert.equal(qs.length, ROUND_SIZE);
    assert.equal(new Set(qs.map((q) => q.id)).size, ROUND_SIZE);
    for (const q of qs) assert.ok(QUESTIONS.includes(q));
});

test("shuffle keeps the same items and mulberry32 is reproducible", () => {
    const list = [1, 2, 3, 4, 5, 6];
    const out = shuffle(list, mulberry32(7));
    assert.deepEqual([...out].sort((x, y) => x - y), list);
    assert.deepEqual(list, [1, 2, 3, 4, 5, 6]);
    const r1 = mulberry32(99);
    const r2 = mulberry32(99);
    for (let i = 0; i < 5; i += 1) assert.equal(r1(), r2());
    assert.equal(typeof hashString("x"), "number");
});

test("questionsByIds returns the matching bank questions, in order", () => {
    const qs = questionsByIds(["sea-animal", "color", "missing"]);
    assert.deepEqual(qs.map((q) => q.id), ["sea-animal", "color"]);
});

test("msToReset counts to the next 00:00 UTC and formatCountdown pads", () => {
    const ms = msToReset(new Date("2026-12-27T23:00:00Z"));
    assert.equal(ms, 60 * 60 * 1000);
    assert.equal(formatCountdown(ms), "01:00:00");
    assert.equal(formatCountdown(3_661_000), "01:01:01");
    assert.equal(formatCountdown(-5), "00:00:00");
    assert.equal(msToReset(new Date("2026-12-27T00:00:00Z")), 24 * 60 * 60 * 1000);
});

test("formatDay prints a UTC day in plain words", () => {
    assert.equal(formatDay("2026-12-27"), "27 December 2026");
    assert.equal(formatDay("2026-01-05"), "5 January 2026");
    assert.equal(formatDay("oops"), "oops");
});

test("clampText collapses spaces and cuts at the answer limit", () => {
    assert.equal(clampText("  toast   with\nbutter ", 50), "toast with butter");
    assert.equal(clampText("abcdef", 3), "abc");
    assert.equal(clampText(null), "");
    assert.equal(clampText("x".repeat(200)).length, MAX_ANSWER);
});

test("JUDGE_RULES and buildJudgeMessages never include the player's bet", () => {
    assert.match(JUDGE_RULES, /valid/);
    assert.match(JUDGE_RULES, /share/);
    const messages = buildJudgeMessages({
        question: "Name a colour.",
        answer: "Teal",
    });
    assert.equal(messages.length, 2);
    assert.equal(messages[0].role, "system");
    assert.equal(messages[0].content, JUDGE_RULES);
    assert.match(messages[1].content, /Question: Name a colour\./);
    assert.match(messages[1].content, /Answer: Teal/);
    assert.doesNotMatch(messages[1].content, /bet/i);
});

test("parseVerdict reads a clean JSON reply", () => {
    const v = parseVerdict(
        '{"valid": true, "why": "Valid: a common breakfast food.", "share": 22, "share_why": "Toast is a everyday breakfast."}',
    );
    assert.deepEqual(v, {
        ok: true,
        valid: true,
        why: "Valid: a common breakfast food.",
        share: 22,
        shareWhy: "Toast is a everyday breakfast.",
    });
});

test("parseVerdict survives code fences and extra text", () => {
    const v = parseVerdict(
        'Here is my verdict:\n```json\n{"valid": false, "why": "Not valid: it is not a colour.", "share": 0, "share_why": "Nobody would say it."}\n```\nDone.',
    );
    assert.equal(v.ok, true);
    assert.equal(v.valid, false);
    assert.equal(v.share, 0);
    assert.equal(v.why, "Not valid: it is not a colour.");
});

test("parseVerdict handles string booleans, share text and clamping", () => {
    const yes = parseVerdict('{"valid": "yes", "share": "37%", "why": "ok", "share_why": "common"}');
    assert.equal(yes.ok, true);
    assert.equal(yes.valid, true);
    assert.equal(yes.share, 37);
    const high = parseVerdict('{"valid": true, "share": 140, "why": "", "share_why": ""}');
    assert.equal(high.share, 100);
    const low = parseVerdict('{"valid": true, "share": -3, "why": "", "share_why": ""}');
    assert.equal(low.share, 0);
    const alt = parseVerdict('{"valid": true, "share": 5, "shareWhy": "rare"}');
    assert.equal(alt.shareWhy, "rare");
});

test("parseVerdict fails safely on bad replies", () => {
    assert.equal(parseVerdict("no json here").ok, false);
    assert.equal(parseVerdict("").ok, false);
    assert.equal(parseVerdict(null).ok, false);
    assert.equal(parseVerdict("{broken").ok, false);
    assert.equal(parseVerdict('{"valid": true}').ok, false);
    assert.equal(parseVerdict('{"share": 5}').ok, false);
    assert.equal(parseVerdict('{"valid": "maybe", "share": 5}').ok, false);
    assert.equal(parseVerdict('{"valid": true, "share": "many"}').ok, false);
});

test("clampGuess keeps the bet in range", () => {
    assert.equal(clampGuess(1), 1);
    assert.equal(clampGuess(99), 99);
    assert.equal(clampGuess(0), 1);
    assert.equal(clampGuess(250), 99);
    assert.equal(clampGuess("12"), 12);
    assert.equal(clampGuess("abc"), DEFAULT_GUESS);
});

test("scoreAnswer pays rarity and rewards a close bet", () => {
    const rare = scoreAnswer({ valid: true, share: 2, guess: 5 });
    assert.deepEqual(rare, { valid: true, base: 98, bonus: 22, gap: 3, total: 120 });

    const exact = scoreAnswer({ valid: true, share: 30, guess: 30 });
    assert.equal(exact.total, 100 - 30 + MAX_BONUS);

    const common = scoreAnswer({ valid: true, share: 80, guess: 20 });
    assert.deepEqual(common, { valid: true, base: 20, bonus: 0, gap: 60, total: 20 });

    const never = scoreAnswer({ valid: true, share: 0, guess: 0 });
    assert.equal(never.total, 100 + MAX_BONUS - 1);
});

test("scoreAnswer gives zero for an invalid answer, whatever the bet", () => {
    assert.deepEqual(scoreAnswer({ valid: false, share: 10, guess: 10 }), {
        valid: false,
        base: 0,
        bonus: 0,
        gap: 0,
        total: 0,
    });
});

test("totalScore and maxTotal add up the round", () => {
    const entries = [
        { score: { total: 50 } },
        { score: { total: 75 } },
        { score: null },
        null,
    ];
    assert.equal(totalScore(entries), 125);
    assert.equal(totalScore(null), 0);
    assert.equal(maxTotal(4), 500);
    assert.equal(maxTotal(), 500);
});

test("shareText lists every scored answer with its share and total", () => {
    const text = shareText({
        day: "2026-12-27",
        mode: "daily",
        total: 75,
        entries: [
            {
                question: { text: "Name a colour." },
                answer: "Teal",
                verdict: { valid: true, share: 4 },
                score: { total: 71 },
            },
            {
                question: { text: "Name a fruit." },
                answer: "asdf",
                verdict: { valid: false, share: 0 },
                score: { total: 0 },
            },
            { question: { text: "Skipped." }, answer: "", verdict: null, score: null },
        ],
    });
    assert.match(text, /^Long Shot 2026-12-27/);
    assert.match(text, /Name a colour\./);
    assert.match(text, /Teal — valid, 4 of 100 would say it, score 71/);
    assert.match(text, /asdf — not valid/);
    assert.doesNotMatch(text, /Skipped/);
    assert.match(text, /Total: 75 of 375/);
    assert.match(shareText({ day: "2026-12-27", mode: "practice", entries: [], total: 0 }), /^Long Shot practice round/);
});

test("errorText maps status codes to plain words", () => {
    assert.match(errorText(null), /Could not reach Pollinations/);
    assert.match(errorText({ status: 400 }), /shorter answer/);
    assert.match(errorText({ status: 401 }), /sign-in/);
    assert.match(errorText({ status: 402 }), /balance/);
    assert.match(errorText({ status: 403 }), /balance/);
    assert.match(errorText({ status: 429 }), /busy/);
    assert.match(errorText({ status: 503 }), /server error/);
    assert.match(errorText({ status: 418 }), /HTTP 418/);
});
