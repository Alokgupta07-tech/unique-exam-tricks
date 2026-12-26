// Store only request times here. Lecture drafts stay in the user-scoped checkpoint.
const key = "uet:lecture-capacity:v1";
let memory = {};
function read() {
  try {
    return JSON.parse(localStorage.getItem(key)) || memory;
  } catch {
    return memory;
  }
}
function save(value) {
  memory = value;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
export function nextSlot(state, now) {
  const starts = (state.starts || []).filter(
    (t) => t > now - 60000 && t <= now,
  );
  const limited = state.slowUntil > now;
  const burst = limited ? 2 : 4;
  const next = Math.max(
    state.until || 0,
    starts.length >= burst ? starts.at(-burst) + 60200 : 0,
    starts.length ? starts.at(-1) + (limited ? 15000 : 5000) : 0,
  );
  return { starts, wait: Math.max(0, next - now) };
}
export function recordPause(seconds) {
  const now = Date.now(),
    state = read();
  save({
    ...state,
    until: Math.max(state.until || 0, now + seconds * 1000),
    slowUntil: now + 180000,
  });
}
export async function countdown(
  ms,
  update,
  now = Date.now,
  sleep = (n) => new Promise((r) => setTimeout(r, n)),
) {
  const end = now() + ms;
  while (now() < end) {
    const left = end - now();
    update(Math.ceil(left / 1000));
    await sleep(Math.min(left, 1000));
  }
}
export async function scheduled(run, update) {
  const job = async () => {
    for (;;) {
      const state = read(),
        now = Date.now();
      const { starts, wait } = nextSlot(state, now);
      if (!wait) {
        save({ ...state, starts: [...starts, now] });
        break;
      }
      await countdown(wait, update);
    }
    try {
      return await run();
    } catch (error) {
      if (error.transient && error.retrySeconds > 0)
        recordPause(error.retrySeconds);
      throw error;
    }
  };
  return navigator.locks?.request ? navigator.locks.request(key, job) : job();
}

const resumeKey = "uet:active-lecture:v1";
export function rememberLecture(value) {
  try {
    if (value)
      sessionStorage.setItem(
        resumeKey,
        JSON.stringify({ ...value, expires: Date.now() + 3600000 }),
      );
    else sessionStorage.removeItem(resumeKey);
  } catch {}
}
export function readLecture(owner, profile) {
  try {
    const value = JSON.parse(sessionStorage.getItem(resumeKey));
    if (
      value &&
      value.owner === owner &&
      value.expires > Date.now() &&
      value.profile === JSON.stringify(profile) &&
      Number.isInteger(value.duration) &&
      value.duration > 0 &&
      value.duration <= 86400 &&
      Array.isArray(value.chapters)
    )
      return value;
  } catch {}
}
