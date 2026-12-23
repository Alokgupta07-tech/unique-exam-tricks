import test from "node:test";
import assert from "node:assert/strict";
import {
  day,
  video,
  plan,
  replan,
  streak,
  validPack,
  totals,
} from "../src/core.js";
import { initial } from "../src/sample.js";
import handler, { parts } from "../api/study.js";
import { PDFDocument } from "pdf-lib";
test("normalizes supported YouTube links and strips tracking", () => {
  for (const url of [
    "youtu.be/abc12345678?t=4",
    "m.youtube.com/watch?v=abc12345678",
    "www.youtube.com/shorts/abc12345678",
  ])
    assert.equal(
      video("https://" + url),
      "https://www.youtube.com/watch?v=abc12345678",
    );
});
test("rejects lookalikes and malformed video links", () => {
  for (const url of [
    "https://youtube.com.evil.com/watch?v=abc12345678",
    "javascript:alert(1)",
    "https://youtu.be/bad",
  ])
    assert.equal(video(url), undefined);
});
test("planner handles leap day, rotation, exact minutes and last-day revision", () => {
  const tasks = plan(
    { weak: "A", subjects: "B,C,D", minutes: 97, date: "2028-03-04" },
    "2028-02-28",
  );
  assert.equal(tasks.length, 20);
  assert.equal(
    totals(
      tasks.map((t) => ({ ...t, done: true })),
      "2028-02-29",
    ),
    97,
  );
  assert.equal(new Set(tasks.map((t) => t.topic)).size, 4);
  assert.equal(tasks.at(-1).action, "Final recall");
});
test("no empty subject or expired plan", () => {
  const p = initial(true).profile;
  assert.throws(() => plan({ ...p, date: day(-1) }));
  assert.throws(() => plan({ ...p, subjects: " ," }));
});
test("streak survives until end of today", () => {
  const t = initial(true).tasks;
  assert.equal(streak(t), 7);
  assert.equal(streak(t.filter((x) => x.date !== day())), 6);
});
test("malformed quiz and missing coverage rejected", () => {
  const p = initial(true).packs[0];
  assert.ok(validPack(p));
  assert.ok(!validPack({ ...p, coverage: "" }));
  p.quiz[0].answer = 4;
  assert.ok(!validPack(p));
});
test("uses PDF inline input and refuses arbitrary payloads", async () => {
  const d = await PDFDocument.create();
  d.addPage();
  const mode = "Paper analysis";
  assert.ok(parts({ mode, pdf: await d.saveAsBase64() })[0].inlineData);
  assert.throws(() => parts({ mode, pdf: "foo" }));
  assert.throws(() => parts({ mode: "Tutor", message: "x".repeat(2501) }));
});
async function call(body, headers = {}, method = "POST") {
  const res = {
    setHeader() {},
    status(n) {
      this.code = n;
      return this;
    },
    json(v) {
      return [this.code || 200, v];
    },
  };
  return handler({ method, body, headers }, res);
}
test("API refuses unsigned and non-POST requests", async () => {
  assert.equal((await call({}))[0], 401);
  assert.equal((await call({}, {}, "GET"))[0], 405);
});
test("mock verified session, uncapped metering, source and tutor boundaries", async (t) => {
  Object.assign(process.env, {
    VITE_SUPABASE_URL: "https://example.supabase.co",
    VITE_SUPABASE_ANON_KEY: "mock",
    GEMINI_API_KEY: "fake",
  });
  let attempts = 0,
    count = 0,
    verified = true,
    finishReason = "STOP",
    text = JSON.stringify(initial(true).packs[0]);
  t.mock.method(globalThis, "fetch", async (url) => {
    if (String(url).includes("auth/v1/user"))
      return Response.json({
        id: "test",
        email_confirmed_at: verified ? "yes" : null,
      });
    if (String(url).includes("rpc/take_credit"))
      return Response.json(++count <= 40);
    attempts++;
    if (attempts === 2)
      return Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] });
    return Response.json({
      candidates: [{ finishReason, content: { parts: [{ text }] } }],
    });
  });
  const headers = { authorization: "Bearer mocked" },
    run = () =>
      call(
        { mode: "Detailed notes", url: "https://youtu.be/abc12345678" },
        headers,
      );
  assert.equal((await run())[0], 200);
  assert.equal((await run())[0], 200);
  assert.equal(attempts, 3);
  text = "Tutor answer";
  assert.deepEqual(
    await call({ mode: "Tutor", message: "Explain this" }, headers),
    [200, { text }],
  );
  finishReason = "MAX_TOKENS";
  assert.equal((await run())[0], 422);
  finishReason = "STOP";
  text = JSON.stringify(initial(true).packs[0]);
  for (let i = 0; i < 42; i++) assert.equal((await run())[0], 200);
  assert.ok(count > 40);
  const before = count;
  verified = false;
  assert.equal((await run())[0], 401);
  assert.equal(count, before);
});
test("all subjects appear before a repeated weak topic, including on recall days", () => {
  const p = {
    subjects: "Physics, Mathematics, physics",
    weak: "Newton’s laws",
    date: "2027-01-20",
    minutes: 90,
  };
  const rows = plan(p, "2027-01-01");
  for (let i = 0; i < rows.length; i += 3)
    assert.equal(new Set(rows.slice(i, i + 3).map((t) => t.topic)).size, 3);
  const completed = { ...rows[1], done: true };
  const revised = replan(p, [completed], "2027-01-01").filter(
    (t) => t.date === "2027-01-01",
  );
  assert.equal(new Set(revised.map((t) => t.topic)).size, 3);
  assert.equal(
    revised.reduce((n, t) => n + t.minutes, 0),
    90,
  );
  assert.equal(revised[0], completed);
});
test("single subject planning keeps every time slot", () => {
  const tasks = plan(
    { subjects: "Maths", weak: "maths", date: "2027-01-03", minutes: 120 },
    "2027-01-01",
  );
  assert.equal(tasks.length, 8);
});

import { studyInstruction } from "../api/study.js";
import { hindiSample } from "../src/sample.js";
test("Hindi instructions cover every generated field, without treating arbitrary text as instructions", () => {
  for (const lang of ["Hindi", "हिंदी", "हिन्दी", "hi-IN"]) {
    const prompt = studyInstruction(lang);
    assert.match(prompt, /Devanagari/);
    assert.match(prompt, /historical trends cannot be established/);
    assert.match(prompt, /paper patterns/);
    assert.match(prompt, /tutor replies/);
  }
  assert.doesNotMatch(studyInstruction("English"), /Devanagari/);
  assert.doesNotMatch(studyInstruction("malicious prompt"), /malicious/);
  assert.ok(validPack(hindiSample(day())));
});

import { rateCard, reviewQueue } from "../src/core.js";
test("spaced review uses local dates, resets difficult cards and caps intervals", () => {
  const item = {};
  for (const gap of [3, 7, 14, 30, 30]) {
    item.review = rateCard(item, true, "2028-02-28");
    assert.equal(item.review.due, day(gap, new Date("2028-02-28T12:00:00")));
  }
  assert.equal(rateCard(item, false, "2028-02-28").due, "2028-02-29");
});
test("review queue prioritises overdue topics across packs, then unseen topics", () => {
  const s = { review: { due: "2026-01-01" } },
    packs = [{ sections: [{}] }, { sections: [s] }];
  assert.equal(reviewQueue(packs, "2026-01-02").next.pack, 1);
  s.review = rateCard(s, true, "2026-01-02");
  assert.equal(reviewQueue(packs, "2026-01-02").next.pack, 0);
  assert.equal(reviewQueue(packs, "2026-01-02").reviewed, 1);
  packs.shift();
  assert.equal(reviewQueue(packs, "2026-01-02").count, 0);
  assert.equal(reviewQueue(packs, s.review.due).count, 1);
  assert.equal(reviewQueue([]).next, null);
});

import {
  questionTags,
  missingQuestions,
  mergeLecture,
  timeStart,
} from "../src/core.js";
test("numbered questions cannot be satisfied by a group or a different page", () => {
  const tags = questionTags("Q.1 diagram Q.2 (a) Q.2 (b) 3.14", 4);
  assert.deepEqual(tags, ["P4 Q1", "P4 Q2"]);
  const section = { ...initial(true).packs[0].sections[0], source: "P4 Q1" };
  assert.deepEqual(
    missingQuestions(tags, [section, { ...section, source: "P3 Q2" }]),
    ["P4 Q2"],
  );
  assert.deepEqual(
    missingQuestions(tags, [{ ...section, source: "P4 Q1–Q2" }]),
    tags,
  );
  assert.throws(() =>
    parts({
      mode: "Paper analysis",
      transcript: "Page 1\nSample",
      tags: ["wrong"],
    }),
  );
});
test("lecture supplements are inserted chronologically without losing the original", () => {
  const pack = initial(true).packs[0];
  pack.sections[0].source = "00:00–01:00";
  pack.sections[1].source = "1:04:01";
  const extra = {
    ...pack.sections[0],
    source: "04:10",
    topic: "Controlled variables",
  };
  const result = mergeLecture(pack, {
    audit: "Reviewed",
    sections: [extra, extra],
  });
  assert.equal(result.sections[1].topic, extra.topic);
  assert.equal(result.sections.length, 3);
  assert.equal(timeStart("1:04:01"), 3841);
  assert.throws(() =>
    parts({
      mode: "Lecture review",
      url: "https://example.org",
      context: { outline: "outline" },
    }),
  );
});

import { withCapacityRetry } from "../api/study.js";
test("Gemini overload respects retry delays and recovers within one request", async () => {
  const replies = [
    new Response(null, { status: 503 }),
    Response.json(
      { error: { details: [{ retryDelay: "10s" }] } },
      { status: 429 },
    ),
    new Response("ok"),
  ];
  const waits = [];
  const response = await withCapacityRetry(
    async () => replies.shift(),
    new AbortController().signal,
    (ms) => waits.push(ms),
  );
  assert.equal(response.status, 200);
  assert.equal(waits.length, 2);
  assert.ok(waits[0] >= 2000 && waits[1] >= 10000);
});
test("Overload is bounded, daily quotas and long retry delays stop immediately", async () => {
  for (const [status, reason, delay, expected] of [
    [429, "daily quota", "0", 1],
    [429, "busy", "70", 1],
    [503, "busy", "0", 3],
    [401, "unauthorized", "0", 1],
  ]) {
    let calls = 0;
    await withCapacityRetry(
      async () => {
        calls++;
        return Response.json(
          { error: { message: reason } },
          { status, headers: { "Retry-After": delay } },
        );
      },
      new AbortController().signal,
      () => {},
    );
    assert.equal(calls, expected);
  }
});
test("PDF review requires both the source and a draft", () => {
  const input = {
    mode: "PDF review",
    pdf: "JVBERi0xLjQ=",
    context: { outline: "Page 1: Physics" },
  };
  assert.equal(parts(input)[0].inlineData.mimeType, "application/pdf");
  assert.throws(() => parts({ ...input, context: {} }));
  assert.throws(() => parts({ ...input, pdf: "invalid" }));
});
test("Automatic PDF review accepts large drafts and numbered transcripts", () => {
  const input = {
    mode: "PDF review",
    transcript: "Page 1201\nExample",
    draft: "a".repeat(80000),
    context: { label: "Pages 1201–1202" },
  };
  const result = parts(input);
  assert.match(result[0].text, /Page 1201/);
  assert.ok(result[1].text.includes(input.draft));
  assert.throws(() => parts({ ...input, draft: " " }));
  assert.throws(() => parts({ ...input, transcript: "bad" }));
  assert.throws(() => parts({ ...input, pdf: "JVBERi0xLjQ=" }));
});
import { retryPdfStep } from "../src/core.js";
test("PDF recovery replays only the failed step, honors delays and stops on quota", async () => {
  const waits = [];
  let calls = 0;
  const run = async () => {
    if (++calls <= 2)
      throw Object.assign(Error(), { transient: true, retrySeconds: 20 });
    return "checked";
  };
  assert.equal(
    await retryPdfStep(
      run,
      () => {},
      (ms) => waits.push(ms),
    ),
    "checked",
  );
  assert.deepEqual(waits, [20000, 30000]);
  for (const [error, expected] of [
    [new Error("quota"), 1],
    [{ transient: true }, 4],
    [{ transient: true, retrySeconds: 150 }, 1],
  ]) {
    let count = 0;
    await assert.rejects(
      retryPdfStep(
        async () => {
          count++;
          throw error;
        },
        () => {},
        () => {},
      ),
    );
    assert.equal(count, expected);
  }
});
