// All source text goes through the reader's escaping and inline formatting.
export function studySheet(p, tab, label, hi, format, answers) {
  const tr = (en, hindi) => (hi ? hindi : en);
  const number = (i) => String(i + 1).padStart(2, "0");
  function prose(value) {
    const blocks = [];
    let bullets = [];
    const flush = () => {
      if (bullets.length) blocks.push("<ul>" + bullets.join("") + "</ul>");
      bullets = [];
    };
    // Keep display equations in one text node for the math renderer.
    const lines = String(value ?? "")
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
  function topic(i, title, ref, content) {
    return `<article class="sheet-topic${content.length < 800 ? " compact" : ""}">
      <div class="sheet-head"><b>${number(i)}</b>
      ${ref ? `<small>${format(ref)}</small>` : ""}<h3>${format(title)}</h3></div>
      ${content}</article>`;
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
          `<ol type="A">${v.options.map((o) => "<li>" + format(o) + "</li>").join("")}</ol>`,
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
        topic(i, s.topic, s.source, prose(tab === 0 ? s.detail : s.revision)),
      )
      .join("");
  }
  // Collapse repeated batch labels in the print summary; retain warnings and full detail in the reader.
  const ranges = [...p.coverage.matchAll(/^(?:Pages|पृष्ठ) (\d+)–(\d+) ·/gm)];
  const coverage =
    ranges.length > 2
      ? tr("PDF pages ", "PDF पृष्ठ ") +
        ranges[0][1] +
        "–" +
        ranges.at(-1)[2] +
        tr(
          " processed. See the study pack for individual batch reports and limitations.",
          " संसाधित। हर भाग की रिपोर्ट और सीमाएँ स्टडी पैक में देखें।",
        )
      : p.coverage;
  return `<section class="sheet" lang="${hi ? "hi" : "en"}">
    <div class="sheet-top"><strong>Unique Exam Tricks</strong><span>${date}</span></div>
    <div class="sheet-kind">${label} <span> / </span> ${count} ${units}</div>
    <div class="sheet-title">${format(p.title)}</div>
    <div class="sheet-summary"><b>${tr("Coverage", "पाठ का सार")}</b>${prose(coverage) + (p.pdfAudit ? prose(p.pdfAudit) : "")}</div>
    ${content}
    <div class="sheet-note">${tr("AI-generated study aid. Check facts against the source. Exam priorities are estimates.", "AI से तैयार सामग्री का मूल स्रोत से मिलान करें। परीक्षा के संभावित प्रश्न केवल अनुमान हैं।")}</div>
    </section>`;
}
