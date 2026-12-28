import {
    API,
    DEFAULT_GUESS,
    MAX_ANSWER,
    MAX_BONUS,
    MODEL,
    buildJudgeMessages,
    clampGuess,
    clampText,
    dailyQuestions,
    dayKey,
    errorText,
    formatCountdown,
    formatDay,
    maxTotal,
    msToReset,
    parseVerdict,
    practiceQuestions,
    scoreAnswer,
    shareText,
    totalScore,
} from "./game.js";
import { EXAMPLE } from "./example.js";

const $ = (id) => document.getElementById(id);
const widget = document.querySelector("polli-connect");
const key = () => (widget && widget.apiKey ? widget.apiKey : null);

const state = {
    mode: "daily", // daily | practice | example
    day: "",
    entries: [], // { question, answer, guess, status, verdict, score, error }
    index: 0,
    finished: false,
    busy: false,
};

// The entry whose values are already in the form inputs.
let formEntry = null;

function blankEntry(question) {
    return {
        question,
        answer: "",
        guess: DEFAULT_GUESS,
        status: "open",
        verdict: null,
        score: null,
        error: "",
    };
}

function startRound(mode, day, entries) {
    state.mode = mode;
    state.day = day;
    state.entries = entries;
    state.index = 0;
    state.finished = false;
    state.busy = false;
}

function startDaily() {
    const day = dayKey();
    startRound("daily", day, dailyQuestions(day).map(blankEntry));
}

function startPractice() {
    startRound("practice", dayKey(), practiceQuestions().map(blankEntry));
}

function startExample() {
    startRound(
        "example",
        EXAMPLE.day,
        EXAMPLE.entries.map((e) => ({
            ...blankEntry(e.question),
            answer: e.answer,
            guess: e.guess,
            status: "done",
            verdict: e.verdict,
            score: e.score,
        })),
    );
}

// ---------- model ----------

async function askJudge(question, answer) {
    const response = await fetch(API, {
        method: "POST",
        headers: {
            "content-type": "application/json",
            authorization: `Bearer ${key()}`,
        },
        body: JSON.stringify({
            model: MODEL,
            temperature: 0.2,
            max_tokens: 260,
            messages: buildJudgeMessages({ question, answer }),
        }),
    });
    if (!response.ok) {
        const error = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        throw error;
    }
    const data = await response.json();
    return parseVerdict(data?.choices?.[0]?.message?.content ?? "");
}

async function judgeEntry(entry) {
    if (state.busy || !entry.answer || !key()) return;
    state.busy = true;
    entry.status = "loading";
    entry.error = "";
    render();

    try {
        const verdict = await askJudge(entry.question.text, entry.answer);
        if (!verdict.ok) {
            entry.status = "error";
            entry.error = "The judge wrote a reply we could not read. Try again.";
            return;
        }
        entry.verdict = verdict;
        entry.score = scoreAnswer({
            valid: verdict.valid,
            share: verdict.share,
            guess: entry.guess,
        });
        entry.status = "done";
    } catch (error) {
        entry.status = "error";
        entry.error = errorText(error);
    } finally {
        state.busy = false;
        render();
    }
}

function submitAnswer() {
    const entry = state.entries[state.index];
    if (state.busy || state.mode === "example" || !key()) return;

    const answer = clampText($("answer").value, MAX_ANSWER);
    if (!answer) {
        entry.status = "error";
        entry.error = "Write an answer first.";
        render();
        return;
    }
    entry.answer = answer;
    entry.guess = clampGuess($("guess").value);
    judgeEntry(entry);
}

// ---------- rendering ----------

function renderHead() {
    const entry = state.entries[state.index];
    const tag = $("round-tag");
    const date = $("round-date");
    const banner = $("banner");

    if (state.mode === "daily") {
        tag.textContent = "Today's round";
        date.textContent = `${formatDay(state.day)} · resets at 00:00 UTC`;
        banner.hidden = true;
    } else if (state.mode === "practice") {
        tag.textContent = "Practice round";
        date.textContent = "Random questions from the bank. Not today's shared round.";
        banner.hidden = false;
        banner.textContent =
            "Practice round: random questions, scored the same way. Other players do not get these questions.";
    } else {
        tag.textContent = "Recorded example";
        date.textContent = `Sample answers, recorded ${formatDay(EXAMPLE.day)} from the live model.`;
        banner.hidden = false;
        banner.textContent =
            "Recorded example: the answers are a sample player's words; every verdict and share is a real model reply. Start your own round to play live.";
    }

    $("progress").textContent = `${state.index + 1} of ${state.entries.length}`;
    $("q-label").textContent = `Question ${state.index + 1} of ${state.entries.length}`;
    $("q-text").textContent = entry.question.text;
}

function renderForm(entry, connected) {
    const showForm = state.mode !== "example" && entry.status !== "done" && !state.finished;
    $("answer-form").hidden = !showForm;
    if (!showForm) return;

    if (entry !== formEntry) {
        formEntry = entry;
        $("answer").value = entry.answer;
        $("guess").value = String(entry.guess);
        $("guess-out").textContent = String(entry.guess);
    }
    $("lock").disabled = state.busy || !connected;
    $("lock-note").textContent = connected
        ? "One model call. Paid from your own Pollen balance."
        : "Connect with Pollinations above to play a live round. Your own balance pays.";
}

function renderVerdict(entry) {
    const show = entry.status === "done" && !state.finished;
    $("verdict").hidden = !show;
    if (!show) return;
    const v = entry.verdict;
    const s = entry.score;

    const stamp = $("stamp");
    stamp.textContent = v.valid ? "Valid" : "Not valid";
    stamp.classList.toggle("is-valid", v.valid);
    stamp.classList.toggle("is-invalid", !v.valid);

    $("share-number").textContent = `${v.share} of 100 would say the same`;
    $("bar-fill").style.width = `${v.share}%`;
    $("bar-fill").parentElement.setAttribute(
        "aria-label",
        `Estimated share: ${v.share} out of 100 people`,
    );

    $("verdict-why").textContent = v.why || (v.valid ? "Valid answer." : "Not a valid answer.");
    $("share-why").textContent = v.shareWhy ? `Why that share: ${v.shareWhy}` : "";

    $("score-base").textContent = `+${s.base}`;
    $("score-bonus").textContent = `+${s.bonus}`;
    $("score-total").textContent = String(s.total);

    $("score-explain").textContent = v.valid
        ? `Rarity: 100 − ${v.share} = ${s.base}. Bet bonus: ${MAX_BONUS} − |${entry.guess} − ${v.share}| = ${s.bonus}. Crowd share is a model estimate, not live players.`
        : `Not valid, so this question scores 0. Your bet was ${entry.guess} of 100.`;

    const last = state.index === state.entries.length - 1;
    const verb = state.mode === "example" ? "See the example result" : "See your result";
    $("next").textContent = last ? verb : "Next question";
}

function renderSummary() {
    $("summary").hidden = !state.finished;
    if (!state.finished) return;
    $("summary-score").textContent = String(totalScore(state.entries));
    $("summary-max").textContent = `of ${maxTotal(state.entries.length)}`;

    const list = $("summary-list");
    list.textContent = "";
    for (const entry of state.entries) {
        const li = document.createElement("li");
        const q = document.createElement("p");
        q.className = "sum-q";
        q.textContent = entry.question.text;
        const a = document.createElement("p");
        a.className = "sum-a";
        const valid = entry.verdict && entry.verdict.valid;
        const pts = entry.score ? entry.score.total : 0;
        a.textContent = `${entry.answer} · ${valid ? "valid" : "not valid"} · ${entry.verdict ? entry.verdict.share : "?"} of 100 · ${pts} points`;
        li.append(q, a);
        list.append(li);
    }

    $("copy").textContent =
        state.mode === "daily"
            ? "Copy result"
            : state.mode === "practice"
              ? "Copy practice result"
              : "Copy example result";
    $("copy-note").textContent = "";
}

function renderBoard() {
    const done = state.entries.filter((e) => e.status === "done");
    $("board-total").textContent = String(totalScore(done));
    $("board-max").textContent = ` / ${maxTotal(state.entries.length)}`;
    $("board-day").textContent =
        state.mode === "practice" ? "Practice" : formatDay(state.day);

    const list = $("board-list");
    list.textContent = "";
    state.entries.forEach((entry, i) => {
        const li = document.createElement("li");
        li.className = "board-item";
        if (i === state.index && !state.finished) li.classList.add("is-current");

        const no = document.createElement("span");
        no.className = "board-no";
        no.textContent = String(i + 1);

        const body = document.createElement("div");
        body.className = "board-body";
        const a = document.createElement("p");
        a.className = "board-answer";
        const pts = document.createElement("span");
        pts.className = "board-pts";

        if (entry.status === "done") {
            a.textContent = entry.answer;
            pts.textContent = `${entry.score.total} pts`;
            pts.classList.toggle("is-zero", !entry.verdict.valid);
        } else if (entry.status === "loading") {
            a.textContent = "Judging…";
            pts.textContent = "…";
        } else if (entry.status === "error") {
            a.textContent = entry.answer || "No answer yet";
            pts.textContent = "!";
            pts.classList.add("is-zero");
        } else {
            a.textContent = "Not answered yet";
            pts.textContent = "–";
        }
        body.append(a);
        li.append(no, body, pts);
        list.append(li);
    });

    if (state.mode === "daily") {
        $("board-note").textContent = "A new round opens in";
        $("countdown").textContent = formatCountdown(msToReset(new Date()));
        $("countdown").hidden = false;
    } else {
        $("board-note").textContent =
            state.mode === "practice"
                ? "Practice rounds do not reset; they use random questions."
                : "This example is a recording. Your live round changes at 00:00 UTC.";
        $("countdown").hidden = true;
    }
}

function renderStatus() {
    const status = $("status");
    status.textContent = "";
    status.classList.remove("is-error");
    const entry = state.entries[state.index];

    if (state.busy) {
        status.textContent = "The judge is reading your answer…";
        return;
    }
    if (entry.status !== "error") return;

    status.classList.add("is-error");
    const span = document.createElement("span");
    span.textContent = entry.error + " ";
    status.append(span);
    if (entry.answer) {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "ghost small";
        retry.textContent = "Try again";
        retry.addEventListener("click", () => judgeEntry(entry));
        status.append(retry);
    }
}

function render() {
    renderHead();
    const entry = state.entries[state.index];
    renderForm(entry, Boolean(key()));
    renderVerdict(entry);
    renderSummary();
    renderBoard();
    renderStatus();
}

// ---------- events ----------

$("answer-form").addEventListener("submit", (event) => {
    event.preventDefault();
    submitAnswer();
});

$("guess").addEventListener("input", () => {
    $("guess-out").textContent = $("guess").value;
});

$("next").addEventListener("click", () => {
    if (state.index < state.entries.length - 1) {
        state.index += 1;
    } else {
        state.finished = true;
    }
    render();
});

$("again").addEventListener("click", () => {
    startDaily();
    render();
});

$("practice").addEventListener("click", () => {
    startPractice();
    render();
});

$("example-btn").addEventListener("click", () => {
    startExample();
    render();
});

$("copy").addEventListener("click", async () => {
    const text = shareText({
        day: state.day,
        mode: state.mode,
        entries: state.entries,
        total: totalScore(state.entries),
    });
    try {
        await navigator.clipboard.writeText(text);
        $("copy-note").textContent = "Result copied to the clipboard.";
    } catch {
        $("copy-note").textContent = "The browser blocked the clipboard. Select the list above to copy it.";
    }
});

// The connect widget fires "change" each time its sign-in key changes.
widget.addEventListener("change", render);

// ---------- boot ----------

if (new URLSearchParams(location.search).has("example")) {
    startExample();
} else {
    startDaily();
}
render();

setInterval(() => {
    if (state.mode === "daily") {
        $("countdown").textContent = formatCountdown(msToReset(new Date()));
    }
}, 1000);
