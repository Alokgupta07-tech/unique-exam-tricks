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
        source: lectureSourceLabel(label + " | " + s.source),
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

// Read only the embedded player's own metadata. The embed needs the site origin
// for YouTube client identification, even on pages with a no-referrer policy.
export function playerDuration(url) {
  return new Promise((resolve, reject) => {
    const id = new URL(url).searchParams.get("v");
    const frame = document.createElement("iframe");
    frame.title = "YouTube lecture preview";
    frame.width = 356;
    frame.height = 202;
    frame.style.maxWidth = "100%";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    const host = "https://www.youtube.com";
    frame.src =
      host +
      "/embed/" +
      id +
      "?enablejsapi=1&origin=" +
      encodeURIComponent(location.origin);
    const listen = () =>
      frame.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: 1 }),
        host,
      );
    function receive(e) {
      if (e.origin !== host || e.source !== frame.contentWindow) return;
      let data;
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }
      const n = data?.info?.duration;
      if (Number.isFinite(n) && n > 0 && n <= 86400) finish(Math.ceil(n));
    }
    function finish(value) {
      clearInterval(poll);
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
      frame.remove();
      if (value) resolve(value);
      else reject(Error("No player duration"));
    }
    const poll = setInterval(listen, 500);
    const timeout = setTimeout(() => finish(), 14000);
    window.addEventListener("message", receive);
    (document.querySelector('main [role="status"]') || document.body).after(
      frame,
    );
  });
}

// Split only a failed coverage check. Quota and authorization errors must
// propagate without multiplying requests. Merge only after both halves pass.
export async function reviewIntervals(clip, run, depth = 0) {
  try {
    return await run(clip);
  } catch (error) {
    if (
      !clip ||
      error.code !== "REVIEW_GAP" ||
      depth >= 2 ||
      clip.end - clip.start <= 60
    )
      throw error;
    const mid =
      clip.start + 60 * Math.floor((clip.end - clip.start + 59) / 120);
    const first = await reviewIntervals(
      { start: clip.start, end: mid },
      run,
      depth + 1,
    );
    const last = await reviewIntervals(
      { start: mid, end: clip.end },
      run,
      depth + 1,
    );
    return {
      audit: first.audit + "\n" + last.audit,
      sections: [...first.sections, ...last.sections],
    };
  }
}

// Preserve the measured clip range when model timestamps are relative,
// reversed, or outside that clip. Also applies to previously saved packs.
export function lectureSourceLabel(source) {
  const match = /^(\d\d:\d\d:\d\d)–(\d\d:\d\d:\d\d) \| (.*)$/s.exec(source);
  if (!match) return source;
  const [, start, end, detail] = match;
  const times = detail.match(/\b(?:\d{1,2}:)?\d{1,2}:\d\d\b/g) || [];
  let previous = seconds(start);
  for (const time of times) {
    const n = seconds(time);
    if ((!n && /[1-9]/.test(time)) || n < previous || n > seconds(end))
      return start + "–" + end;
    previous = n;
  }
  return times.length ? source : start + "–" + end;
}

export function parseChapters(text) {
  const list = [];
  for (const line of text.split(/\r?\n/)) {
    const m =
      /^[^\p{L}\p{N}]{0,16}((?:\d{1,2}:)?\d{1,2}:[0-5]\d)\b[\s)\]–:.-]*(.+)$/u.exec(
        line,
      );
    if (!m) continue;
    const start = seconds(m[1]);
    if ((!start && /[1-9]/.test(m[1])) || start <= (list.at(-1)?.start ?? -1))
      continue;
    const title = m[2].trim().slice(0, 160);
    if (title) list.push({ start, title });
  }
  return list;
}

const normalize = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function missingChapters(chapters, sections) {
  const used = new Set();
  return chapters.filter(({ title }) => {
    const key = normalize(title);
    const i = sections.findIndex(
      (s, n) =>
        !used.has(n) &&
        s.detail.trim().length >= 80 &&
        (" " + normalize(s.topic) + " ").includes(" " + key + " "),
    );
    if (i === -1) return true;
    used.add(i);
    return false;
  });
}

export async function retryLecture(
  run,
  notify,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
) {
  const started = Date.now();
  for (let i = 0; ; i++) {
    try {
      return await run();
    } catch (error) {
      if (!error.transient || i >= 12) throw error;
      const delay = Math.max(
        error.retrySeconds || 0,
        Math.min(90, 10 * 2 ** i),
      );
      if (
        !Number.isFinite(delay) ||
        Date.now() - started + delay * 1000 > 15 * 60 * 1000
      )
        throw error;
      notify(delay);
      await sleep(delay * 1000 + Math.random() * 900);
    }
  }
}
