import test from "node:test";
import assert from "node:assert/strict";
import { studySheet } from "../src/print.js";
const pack = {
  title: "करेंट अफेयर्स और बिहार स्पेशल (करेंट अफेयर्स और बिहार स्पेशल)",
  date: "2026-12-27",
  coverage:
    "00:00:00–00:12:47 · 00:00:00 से 00:12:47 तक परीक्षण\n00:12:47–00:25:34 · Audio unclear",
  sections: Array.from({ length: 135 }, (_, i) => ({
    source: "00:00:00–00:12:47 | 00:02:16–00:09:15",
    topic: "Chapter " + i,
    detail: "[02:36] Explanation " + i + " — ratio 3:2. Class at 10:30 AM.",
    revision: "Recall " + i + " at [01:02:33]",
  })),
  patterns: "00:02–00:15 Study pattern",
  quiz: [
    {
      question: "[02:16] Question",
      options: ["A", "B", "C", "D"],
      answer: 0,
      explanation: "00:00:00–00:01:12 Example",
    },
  ],
};
const render = (p, tab = 0) => studySheet(p, tab, "Notes", true, (x) => x, []);
test("notes retain every explanation, recall point and warning without lecture timestamps", () => {
  const original = structuredClone(pack);
  const html = render(pack);
  assert.equal(html.match(/class="sheet-topic/g).length, 135);
  assert.equal(html.match(/class="sheet-recall"/g).length, 135);
  for (let i = 0; i < 135; i++) {
    assert.ok(
      html.includes("Explanation " + i + " — ratio 3:2. Class at 10:30 AM."),
    );
    assert.ok(html.includes("Recall " + i + " at<"));
  }
  assert.ok(html.indexOf("Audio unclear") > html.indexOf("Explanation 134"));
  assert.equal(html.match(/करेंट अफेयर्स और बिहार स्पेशल/g).length, 1);
  assert.deepEqual(pack, original);
});
test("all PDF formats omit lecture navigation cues", () => {
  for (let tab = 0; tab < 5; tab++)
    assert.doesNotMatch(
      render(pack, tab),
      /00:|02:36|02:16|01:02:33|12:47|25:34/,
    );
});
test("document page citations and non-video content survive unchanged", () => {
  const html = render({
    ...pack,
    pdfName: "math.pdf",
    title: "Exercise",
    sections: [
      {
        topic: "Test",
        source: "Page 16",
        detail: "12:23–12:45",
        revision: "Remember",
      },
    ],
    coverage: "Page 16 checked",
  });
  assert.match(html, /Page 16<\/small>/);
  assert.match(html, /12:23–12:45/);
});
test("lecture summaries exclude the timestamp log and retain source warnings", () => {
  const html = render({
    ...pack,
    coverage:
      "00:00:00–00:12:47 · (10774 से 11564 सेकंड) तक का विवरण।\n00:12:47–00:25:34 · चित्र अस्पष्ट है।\nAudio unavailable.",
  });
  assert.doesNotMatch(html, /10774|11564|का विवरण/);
  assert.match(html, /चित्र अस्पष्ट है/);
  assert.match(html, /Audio unavailable/);
});
