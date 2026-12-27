import { sourceInfo } from "./sourceInfo.js";
// Strip navigation cues only. Preserve ordinary ratios, clock times, and units.
const stamp = String.raw`(?:\d{1,3}:)?\d{1,3}:[0-5]\d`;
const spans = new RegExp(
  String.raw`(?:from\s+)?(?:\[|\()?\b` +
    stamp +
    String.raw`\s*(?:[–—−-]|to|through|से)\s*` +
    stamp +
    String.raw`\b(?:\s*तक)?(?:\]|\))?`,
  "gi",
);
const marker = new RegExp(
  String.raw`(?:\[|\()` +
    stamp +
    String.raw`(?:\]|\))|(?:^|\s)(?:timestamp|timecode|वीडियो समय)\s*:?\s*` +
    stamp +
    String.raw`\b`,
  "gi",
);
export function withoutTiming(value, source = false) {
  let text = String(value ?? "")
    .replace(spans, "")
    .replace(marker, " ")
    .replace(/(^|\s)\d{1,3}:[0-5]\d:[0-5]\d(?=\s|[.,;·|]|$)/gm, "$1")
    .replace(/^[ \t]*\d{1,3}:[0-5]\d[ \t]*[|·–—][ \t]*/gm, "");
  if (source)
    text = text.replace(
      new RegExp(String.raw`\b` + stamp + String.raw`\b`, "g"),
      "",
    );
  return text
    .replace(/^[\s·|,;–—]+|[\s·|,;–—]+$/g, "")
    .replace(/^[·|\s]*$/gm, "")
    .trim();
}
export function lectureWarnings(value) {
  const notes = new Set();
  for (const line of value.split(/\r?\n/)) {
    if (
      !/\b(?:unreadable|unclear|missing|omitted|inaccessible|uncertain|unavailable|incomplete|obscured|gap|gaps|limitation|limitations|inaudible|could not|not visible|not verified|not checked|cannot|unable|failed|verify)\b|अस्पष्ट|अनुपलब्ध|अधूर|अनिश्चित|छूट|अश्रव्य|अपठनीय|नहीं (?:दिख|हो सक|हुई|मिल|थी)|सत्यापित नहीं|मिलान करें|असफल|शीर्षक और विवरण मिले|Chapter headings with explanations/i.test(
        line,
      )
    )
      continue;
    const cleaned = withoutTiming(line, true)
      .replace(
        /\(?\s*\d+\s*(?:से|to|–|-)\s*\d+\s*(?:सेकंड|सेकण्ड|seconds?)\s*\)?/gi,
        " ",
      )
      .replace(/^[\s।.·|()–—]+/, "")
      .replace(/^(?:से|तक|के बीच|from|to)\s+/i, "")
      .trim();
    if (cleaned) notes.add(cleaned);
  }
  return [...notes].join("\n");
}
function cleanTitle(value) {
  const title = withoutTiming(value);
  const pair = title.match(/^(.+?)\s*\(([^()]+)\)$/u);
  return pair && pair[1].trim() === pair[2].trim() ? pair[1].trim() : title;
}
// All source text goes through the reader's escaping and inline formatting.
export function studySheet(p, tab, label, hi, format, answers) {
  const info = sourceInfo(p, hi);
  const tr = (en, hindi) => (hi ? hindi : en);
  const lecture =
    !p.pdfName &&
    (p.sections.some((s) => /\b\d+:\d{2}/.test(s.source)) ||
      /\d+:\d{2}[:–-]/.test(p.coverage));
  const clean = (value) =>
    lecture ? withoutTiming(value) : String(value ?? "");
  const number = (i) => String(i + 1).padStart(2, "0");
  function prose(value) {
    const blocks = [];
    let bullets = [];
    const flush = () => {
      if (bullets.length) blocks.push("<ul>" + bullets.join("") + "</ul>");
      bullets = [];
    };
    // Keep display equations in one text node for the math renderer.
    const lines = clean(value)
      .replace(/\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]/g, (equation) =>
        equation.replace(/\r?\n/g, " "),
      )
      .split(/\r?\n/);
    for (const line of lines) {
      const item = line.trim().match(/^[-*•▪]\s+(.+)/);
      if (item) {
        bullets.push("<li>" + format(item[1]) + "</li>");
        continue;
      }
      flush();
      if (!line.trim()) continue;
      const heading = /^#{1,5}\s+/.test(line);
      blocks.push(
        heading
          ? "<h4>" + format(line) + "</h4>"
          : "<p>" + format(line.trim()) + "</p>",
      );
    }
    flush();
    return blocks.join("");
  }
  function topic(i, title, ref, content, revision = "") {
    const reference = lecture ? withoutTiming(ref, true) : ref;
    const takeaway = clean(revision);
    const heading =
      (lecture ? cleanTitle(title) : title) ||
      tr("Topic", "विषय") + " " + number(i);
    return `<article class="sheet-topic${content.length < 800 ? " compact" : ""}">
      <div class="sheet-head"><b>${number(i)}</b>
      ${reference ? `<small>${format(reference)}</small>` : ""}<h3>${format(heading)}</h3></div>
      ${content}${takeaway ? `<div class="sheet-recall"><div class="recall-label">${tr("Key point", "याद रखें")}</div>${prose(takeaway)}</div>` : ""}</article>`;
  }
  const count = tab === 4 ? p.quiz.length : p.sections.length;
  const units =
    tab === 3
      ? tr(count === 1 ? "card" : "cards", "कार्ड")
      : tab === 4
        ? tr(count === 1 ? "question" : "questions", "प्रश्न")
        : tr(count === 1 ? "topic" : "topics", "विषय");
  const date = new Date(p.date + "T12:00:00").toLocaleDateString(
    hi ? "hi-IN" : "en-GB",
    { day: "numeric", month: "short", year: "numeric" },
  );
  let content;
  if (tab === 4) {
    const complete = answers.length === count;
    content = p.quiz
      .map((v, i) =>
        topic(
          i,
          v.question,
          "",
          `<ol type="A">${v.options.map((o) => "<li>" + format(clean(o)) + "</li>").join("")}</ol>`,
        ),
      )
      .join("");
    content += `<h2>${tr("Answer key", "उत्तर कुंजी")}${complete ? " · " + answers.filter((a, i) => a === p.quiz[i].answer).length + "/" + count : ""}</h2>`;
    content += p.quiz
      .map((v, i) =>
        topic(
          i,
          "ABCD"[v.answer] + " · " + v.options[v.answer],
          "",
          (complete
            ? `<small>${tr("Your answer", "आपका उत्तर")} · ${"ABCD"[answers[i]]}</small>`
            : "") + prose(v.explanation),
        ),
      )
      .join("");
  } else if (tab === 2) {
    content = `<div class="sheet-patterns">${prose(p.patterns)}</div>`;
  } else {
    content = p.sections
      .map((s, i) =>
        topic(
          i,
          s.topic,
          s.source,
          prose(tab === 0 ? s.detail : s.revision),
          tab === 0 && s.revision?.trim() !== s.detail?.trim()
            ? s.revision
            : "",
        ),
      )
      .join("");
  }
  // Keep actual source limitations, not the model's per-clip processing log.
  const coverage = lecture ? lectureWarnings(p.coverage) : p.coverage;
  const notes = prose(coverage) + (p.pdfAudit ? prose(p.pdfAudit) : "");
  return `<section class="sheet" lang="${hi ? "hi" : "en"}">
    <div class="sheet-banner"><div class="sheet-top"><strong>Unique Exam Tricks</strong><span>${tr("Notes created", "नोट्स बने")} · ${date}</span></div>
    <div class="sheet-kind">${label} <span> / </span> ${count} ${units}</div>
    <div class="sheet-title">${format((lecture ? cleanTitle(p.title) : p.title) || tr("Study notes", "अध्ययन नोट्स"))}</div>
    ${
      info.url || info.dates.length
        ? `<div class="sheet-source">
      ${info.url ? `<a class="sheet-video" href="${info.url}">${info.short}</a>` : ""}
      ${info.dates.map((date) => `<span>${date}</span>`).join("")}
    </div>`
        : ""
    }
    </div>
    ${content}
    ${notes ? `<div class="sheet-summary"><h4>${tr("Source notes", "स्रोत संबंधी जानकारी")}</h4>${notes}</div>` : ""}
    <div class="sheet-note">${tr("AI-generated study aid. Check facts against the source. Exam priorities are estimates.", "AI से तैयार सामग्री का मूल स्रोत से मिलान करें। परीक्षा के संभावित प्रश्न केवल अनुमान हैं।")}</div>
    </section>`;
}
