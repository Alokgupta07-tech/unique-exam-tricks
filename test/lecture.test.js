import test from "node:test";
import assert from "node:assert/strict";
import { seconds, assembleLecture } from "../src/lecture.js";
import { parts } from "../api/study.js";
import { studySheet } from "../src/print.js";

test("duration formats and invalid inputs", () => {
  assert.equal(seconds("2:01:01"), 7261);
  assert.equal(seconds("45:03"), 2703);
  for (const v of ["", "2:61", "1:78:00", "0:00", "-1:22"])
    assert.equal(seconds(v), 0);
});
test("generation and review use identical contiguous clips through the final second", async () => {
  let last = 0;
  const pack = await assembleLecture(7201, async (clip, label, i) => {
    assert.equal(clip.start, last);
    assert.ok(clip.end - clip.start <= 900);
    for (const mode of ["Detailed notes", "Lecture review"]) {
      const [source] = parts({
        mode,
        url: "https://youtu.be/abc12345678",
        clip,
        context: { outline: "topic" },
      });
      assert.deepEqual(source.videoMetadata, {
        startOffset: last + "s",
        endOffset: clip.end + "s",
      });
    }
    last = clip.end;
    return {
      coverage: "ok",
      title: "Lecture",
      sections: [{ topic: label, source: "00:00", detail: "Explanation-" + i }],
      quiz: [],
      patterns: "practice",
    };
  });
  assert.equal(last, 7201);
  const html = studySheet(
    { ...pack, date: "2026-12-26" },
    0,
    "Notes",
    false,
    (x) => x,
    [],
  );
  assert.equal(html.match(/Explanation-/g).length, 9);
  assert.match(html, /Explanation-9/);
});
test("missing intermediate notes prevent partial export", async () => {
  await assert.rejects(
    assembleLecture(2700, async (c, l, i) => ({
      sections: i === 2 ? [] : [{}],
    })),
    /No notes/,
  );
});

import { detectDuration, parseDuration } from "../src/duration.js";
test("detects hours and long minute counts, ignores related video lengths", async () => {
  assert.equal(parseDuration("PT4H26M52S"), 16012);
  assert.equal(parseDuration("PT206M43S"), 12403);
  const get = async (url) => {
    assert.equal(url, "https://www.youtube.com/watch?v=abc12345678");
    return new Response(
      '<meta itemprop="duration" content="PT266M52S">"lengthSeconds":"30"',
    );
  };
  assert.equal(
    await detectDuration("https://youtu.be/abc12345678?t=300", null, get),
    16012,
  );
  await assert.rejects(detectDuration("https://example.org/", null, get));
  await assert.rejects(
    detectDuration(
      "https://youtu.be/abc12345678",
      null,
      async () => new Response("no duration"),
    ),
  );
});

import { capacityDelay } from "../api/study.js";
test("carry provider wait times to the browser, except for daily quotas", () => {
  const response = new Response("", { status: 429 });
  assert.equal(
    capacityDelay(response, { details: [{ retryDelay: "42.3s" }] }),
    43,
  );
  assert.equal(capacityDelay(response, {}), 60);
  assert.equal(
    capacityDelay(response, { message: "Daily quota exhausted" }),
    0,
  );
});

import { clipReviewSchema, checkedReview } from "../api/study.js";
test("minute review includes short final windows and rejects unchecked minutes", () => {
  const clip = { start: 900, end: 1021 };
  const minute = { topics: "arrays", verified: true, additions: [] };
  const exercise = { topic: "Shopping list" };
  const review = {
    audit: "verified",
    minutes: [minute, minute, { ...minute, additions: [exercise] }],
  };
  assert.equal(clipReviewSchema(clip).properties.minutes.minItems, 3);
  assert.deepEqual(checkedReview(clip, review).sections, [exercise]);
  assert.equal(checkedReview(clip, { minutes: [minute, minute] }), null);
  assert.equal(
    checkedReview(clip, {
      minutes: [minute, minute, { ...minute, verified: false }],
    }),
    null,
  );
});

test("billing help text does not suppress temporary Gemini backoff", () => {
  const reply = new Response(null, { status: 429 });
  const message =
    "Please check your plan and billing details. Please retry in 38.42s.";
  assert.equal(capacityDelay(reply, { message }), 39);
  assert.equal(
    capacityDelay(reply, { message, details: [{ retryDelay: "51s" }] }),
    51,
  );
  assert.equal(
    capacityDelay(reply, {
      message,
      details: [{ violations: [{ quotaId: "RequestsPerDayPerProject" }] }],
    }),
    0,
  );
  assert.equal(capacityDelay(reply, { message: "Billing is disabled" }), 0);
  assert.equal(capacityDelay(reply, { message: "limit: 0" }), 0);
});

import { reviewIntervals } from "../src/lecture.js";
test("unverified clips split without gaps and never return half a review", async () => {
  const clip = { start: 10674, end: 11564 };
  const gap = Object.assign(Error("gap"), { code: "REVIEW_GAP" });
  const result = await reviewIntervals(clip, async (c) => {
    if (c.end - c.start > 300) throw gap;
    return { audit: "ok", sections: [c] };
  });
  let cursor = clip.start;
  for (const part of result.sections) {
    assert.equal(part.start, cursor);
    cursor = part.end;
  }
  assert.equal(cursor, clip.end);
  await assert.rejects(
    reviewIntervals(clip, async (c) => {
      if (c.end === clip.end) throw gap;
      return { audit: "ok", sections: [] };
    }),
    /gap/,
  );
  let calls = 0;
  await assert.rejects(
    reviewIntervals(clip, async () => {
      calls++;
      throw Error("quota");
    }),
    /quota/,
  );
  assert.equal(calls, 1);
});

import { lectureSourceLabel } from "../src/lecture.js";
test("out-of-range topic times fall back to the verified clip in saved and new packs", () => {
  const clip = "04:12:02–04:26:52";
  for (const value of ["05:40:00–05:46:52", "00:36–01:00", "04:22:00–04:19:00"])
    assert.equal(lectureSourceLabel(clip + " | " + value), clip);
  const valid = clip + " | 04:20:43–04:26:52";
  assert.equal(lectureSourceLabel(valid), valid);
  assert.equal(lectureSourceLabel("Pages 4–7"), "Pages 4–7");
});

import {
  parseChapters,
  missingChapters,
  retryLecture,
} from "../src/lecture.js";
import { mappedMinutes } from "../api/study.js";
test("requires chapter-specific explanations, including short exercises", () => {
  const chapters = parseChapters(
    "⌨️ (0:00) Arrays\n0:50:36 Shopping List\n3:20:25 import and export",
  );
  assert.equal(chapters.length, 3);
  const sections = chapters.map((c) => ({
    topic: c.title,
    detail: "Worked explanation. ".repeat(8),
  }));
  assert.deepEqual(missingChapters(chapters, sections), []);
  sections[1].detail = "mentioned only";
  assert.deepEqual(missingChapters(chapters, sections), [chapters[1]]);
  assert.equal(missingChapters(chapters, sections.slice(2)).length, 2);
});
test("minute links must point to substantive sections through the final second", () => {
  const clip = { start: 0, end: 121 },
    pack = {
      sections: [{ detail: "example ".repeat(15) }],
      minuteSections: [1, 1, 1],
    };
  assert.ok(mappedMinutes(clip, pack));
  for (const refs of [
    [1, 1],
    [0, 1, 1],
    [1, 2, 1],
  ])
    assert.ok(!mappedMinutes(clip, { ...pack, minuteSections: refs }));
});
test("extended lecture backoff handles long retry hints, recovers and bounds persistent failures", async () => {
  let calls = 0;
  const waits = [];
  const err = Object.assign(Error("busy"), {
    transient: true,
    retrySeconds: 130,
  });
  assert.equal(
    await retryLecture(
      () => {
        if (++calls < 5) throw err;
        return "ok";
      },
      (n) => waits.push(n),
      async () => {},
    ),
    "ok",
  );
  assert.deepEqual(waits, [130, 130, 130, 130]);
  calls = 0;
  await assert.rejects(
    retryLecture(
      () => {
        calls++;
        throw err;
      },
      () => {},
      async () => {},
    ),
    /busy/,
  );
  assert.equal(calls, 13);
  await assert.rejects(
    retryLecture(
      () => {
        throw Error("daily quota");
      },
      () => assert.fail(),
    ),
    /daily quota/,
  );
});

import { verifiedRepairs } from "../api/study.js";
test("translated repairs require an in-range ID, source support and a full explanation", () => {
  const chapter = { title: "Write Reusable with Functions" };
  const s = {
    chapterId: 1,
    supported: true,
    topic: "Reusable functions",
    detail: "Function examples. ".repeat(10),
  };
  const pack = verifiedRepairs(
    {
      sections: [
        { ...s, supported: false },
        { ...s, chapterId: 9 },
        { ...s, detail: "brief" },
        s,
        s,
      ],
    },
    [chapter],
  );
  assert.equal(pack.sections.length, 1);
  assert.deepEqual(missingChapters([chapter], pack.sections), []);
});

import {
  nextSlot,
  countdown,
  readLecture,
  rememberLecture,
} from "../src/lectureQueue.js";
test("lecture pacing stops a fifth request in the same minute and slows after rate limits", () => {
  const starts = [1000, 11000, 21000, 31000];
  assert.equal(nextSlot({ starts }, 41000).wait, 20200);
  assert.equal(nextSlot({ starts }, 61200).wait, 0);
  assert.equal(
    nextSlot({ starts: starts.slice(0, 2), slowUntil: 80000 }, 31000).wait,
    30200,
  );
  assert.equal(nextSlot({ starts, until: 93000 }, 41000).wait, 52000);
});
test("countdown uses real elapsed time when background tabs throttle timers", async () => {
  let now = 0;
  const ticks = [];
  await countdown(
    60000,
    (n) => ticks.push(n),
    () => now,
    async () => {
      now += ticks.length === 1 ? 57000 : 1000;
    },
  );
  assert.deepEqual(ticks, [60, 3, 2, 1]);
});
test("reload resumes only an active lecture from the same student and settings", () => {
  let raw;
  const old = globalThis.sessionStorage;
  try {
    globalThis.sessionStorage = {
      getItem: () => raw,
      setItem: (k, v) => (raw = v),
      removeItem: () => (raw = null),
    };
    const profile = { language: "English" };
    rememberLecture({
      owner: "student",
      profile: JSON.stringify(profile),
      duration: 8882,
      chapters: [],
    });
    assert.equal(readLecture("student", profile).duration, 8882);
    assert.equal(readLecture("other", profile), undefined);
    assert.equal(readLecture("student", {}), undefined);
    rememberLecture(null);
    assert.equal(readLecture("student", profile), undefined);
  } finally {
    globalThis.sessionStorage = old;
  }
});
