export function seconds(value) {
  if (!/^(?:\d{1,2}:)?\d{1,2}:[0-5]\d$/.test(value.trim())) return 0;
  const fields = value.trim().split(":").map(Number);
  if (fields.length === 3 && fields[1] >= 60) return 0;
  return fields.reduce((sum, n) => sum * 60 + n, 0);
}

const clock = (n) =>
  [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");

export async function assembleLecture(duration, generate) {
  const packs = [];
  const count = Math.ceil(duration / 900);
  // Balance windows so a few trailing seconds never become a separate lesson.
  for (let i = 0; i < count; i++) {
    const start = Math.floor((duration * i) / count);
    const end = Math.floor((duration * (i + 1)) / count);
    const label = clock(start) + "–" + clock(end);
    const pack = await generate({ start, end }, label, i + 1, count);
    if (!pack?.sections?.length) throw Error("No notes for " + label);
    packs.push({
      ...pack,
      coverage: label + " · " + pack.coverage,
      sections: pack.sections.map((s) => ({
        ...s,
        source: label + " | " + s.source,
      })),
    });
  }
  return {
    ...packs[0],
    sections: packs.flatMap((p) => p.sections),
    quiz: packs.flatMap((p) => p.quiz),
    patterns: packs.map((p) => p.patterns).join("\n\n"),
    coverage: packs.map((p) => p.coverage).join("\n"),
  };
}
