export function video(raw) {
  try {
    const u = new URL(raw),
      [, path, key] = u.pathname.split("/");
    if (!["http:", "https:"].includes(u.protocol)) return;
    let id =
      u.hostname === "youtu.be"
        ? path
        : /^(www\.|m\.|music\.)?youtube\.com$/.test(u.hostname)
          ? path === "watch"
            ? u.searchParams.get("v")
            : ["shorts", "live", "embed"].includes(path)
              ? key
              : null
          : null;
    if (/^[\w-]{11}$/.test(id || ""))
      return "https://www.youtube.com/watch?v=" + id;
  } catch {}
}
export function day(offset = 0, now = new Date()) {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function plan({ subjects, weak, date, minutes }, start = day()) {
  const days = Math.ceil((Date.parse(date) - Date.parse(start)) / 86400000);
  const list = subjects
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (
    !list.length ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 366 ||
    minutes < 15 ||
    minutes > 720
  )
    throw Error(
      "Enter subjects, 15–720 minutes and a future exam within a year.",
    );
  const tasks = [];
  const unique = new Map();
  for (const item of [weak.trim(), ...list])
    if (item && !unique.has(item.toLowerCase()))
      unique.set(item.toLowerCase(), item);
  const pool = [...unique.values()];
  if (weak.trim() && pool.length > 1)
    pool.splice(Math.ceil(pool.length / 2), 0, weak.trim());
  let cursor = 0;
  for (let i = 0; i < days; i++) {
    const count = Math.min(4, Math.ceil(minutes / 30)),
      base = Math.floor(minutes / count);
    const seen = new Set();
    for (let j = 0; j < count; j++) {
      const action =
        i === days - 1
          ? "Final recall"
          : i % 7 === 6
            ? "Timed practice"
            : j === 0 && i > 0 && count > 1
              ? "Recall yesterday"
              : (i + j) % 2
                ? "Solve questions"
                : "Review concepts";
      if (seen.size === unique.size) seen.clear();
      let topic;
      if (action === "Recall yesterday") topic = tasks.at(-1).topic;
      else {
        while (seen.has(pool[cursor % pool.length])) cursor++;
        topic = pool[cursor++ % pool.length];
      }
      seen.add(topic);
      tasks.push({
        date: day(i, new Date(start + "T12:00:00")),
        topic,
        action,
        minutes: base + (j < minutes % count ? 1 : 0),
        done: false,
      });
    }
  }
  return tasks;
}
export function replan(profile, previous, today = day()) {
  const fresh = plan(profile, today);
  const completed = previous.filter((t) => t.done && t.date === today);
  let credit = totals(completed, today);
  // Deduct completed subjects first so an edit does not repeat them.
  const matches = (t) =>
    completed.some((c) => c.topic.toLowerCase() === t.topic.toLowerCase());
  const current = fresh
    .filter((t) => t.date === today)
    .sort((a, b) => Number(matches(b)) - Number(matches(a)));
  for (const session of current) {
    const used = Math.min(credit, session.minutes);
    credit -= used;
    session.minutes -= used;
  }
  return previous
    .filter((t) => t.done || t.date < today)
    .concat(fresh.filter((t) => t.minutes > 0));
}
export function totals(tasks, date) {
  return tasks
    .filter((t) => t.date === date)
    .reduce((s, t) => s + (t.done ? t.minutes : 0), 0);
}
export function streak(tasks) {
  let n = 0,
    i = totals(tasks, day()) ? 0 : -1;
  while (totals(tasks, day(i--))) n++;
  return n;
}
export function validPack(p) {
  const strings = (v, keys) =>
    keys.every((k) => typeof v?.[k] === "string" && v[k].trim());
  return (
    strings(p, ["title", "patterns", "coverage"]) &&
    Array.isArray(p.sections) &&
    p.sections.length > 0 &&
    p.sections.every((v) =>
      strings(v, ["topic", "source", "detail", "revision"]),
    ) &&
    Array.isArray(p.quiz) &&
    p.quiz.length > 0 &&
    p.quiz.every(
      (q) =>
        strings(q, ["question", "explanation"]) &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        q.options.every((x) => typeof x === "string" && x.trim()) &&
        Number.isInteger(q.answer) &&
        q.answer >= 0 &&
        q.answer < 4,
    )
  );
}

// Local calendar dates keep review days consistent with the planner.
export function rateCard(section, remembered, today = day()) {
  const intervals = [1, 3, 7, 14, 30];
  const level = remembered
    ? Math.min((section.review?.level || 0) + 1, intervals.length - 1)
    : 0;
  return {
    level,
    due: day(intervals[level], new Date(today + "T12:00:00")),
    rated: today,
  };
}
export function reviewQueue(packs, today = day()) {
  let count = 0,
    reviewed = 0,
    next = null,
    scheduled = null,
    total = 0;
  packs.forEach((p, pack) =>
    p.sections.forEach(({ review }, index) => {
      total++;
      if (review?.rated === today) reviewed++;
      if (review?.due > today) {
        if (!scheduled || review.due < scheduled) scheduled = review.due;
        return;
      }
      count++;
      const due = review?.due || "9999-12-31";
      if (!next || due < next.due) next = { pack, index, due };
    }),
  );
  return { count, next, reviewed, total, scheduled };
}

// Explicit question markers only. A bare number may be a formula or page number.
export function questionTags(text, page) {
  const labels = new Set();
  for (const match of text.matchAll(
    /(?:^|\s)(?:Q(?:uestion)?|प्रश्न)\s*[.:-]?\s*([1-9]\d{0,2})(?=\s|[.:(\)]|$)/giu,
  )) {
    labels.add("P" + page + " Q" + match[1]);
  }
  return [...labels];
}
export function missingQuestions(tags, sections) {
  const refs = new Set(
    sections
      .filter(
        (s) => s.detail.trim().length >= 80 && s.revision.trim().length >= 10,
      )
      .map((s) => s.source.trim().toUpperCase().replace(/\s+/g, " ")),
  );
  return tags.filter((tag) => !refs.has(tag));
}
export function timeStart(source) {
  const t = source.match(/\b(?:(\d+):)?(\d{1,3}):([0-5]\d)\b/);
  return t
    ? Number(t[1] || 0) * 3600 + Number(t[2]) * 60 + Number(t[3])
    : Infinity;
}
export function mergeLecture(pack, review) {
  if (
    !review?.audit?.trim?.() ||
    !Array.isArray(review.sections) ||
    !review.sections.every(
      (s) =>
        s &&
        ["source", "topic", "detail", "revision"].every(
          (k) => typeof s[k] === "string" && s[k].trim(),
        ) &&
        Number.isFinite(timeStart(s.source)),
    )
  )
    throw Error("Invalid lecture review");
  const seen = new Set(pack.sections.map((s) => s.source + s.topic));
  const sections = [...pack.sections];
  for (const s of review.sections) {
    const key = s.source + s.topic;
    if (!seen.has(key)) {
      sections.push(s);
      seen.add(key);
    }
  }
  sections.sort((a, b) => timeStart(a.source) - timeStart(b.source));
  return { ...pack, sections, coverage: pack.coverage + "\n" + review.audit };
}

// Wait outside the serverless function. Never replay completed PDF batches.
export async function retryPdfStep(
  run,
  notify,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
) {
  for (let i = 0; ; i++) {
    try {
      return await run();
    } catch (error) {
      const seconds = Math.max(error.retrySeconds || 0, 15 * 2 ** i);
      if (!error.transient || i >= 3 || seconds > 120) throw error;
      notify(seconds);
      await sleep(seconds * 1000);
    }
  }
}
