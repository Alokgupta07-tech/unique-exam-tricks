import { dateOnly } from "./sourceInfo.js";
import {
  scheduled,
  countdown,
  rememberLecture,
  readLecture,
} from "./lectureQueue.js";
import {
  lectureSourceLabel,
  parseChapters,
  missingChapters,
  retryLecture,
  seconds,
  assembleLecture,
  playerDuration,
  reviewIntervals,
} from "./lecture.js";
import { checkpoint } from "./checkpoint.js";
import {
  retryPdfStep,
  questionTags,
  missingQuestions,
  mergeLecture,
} from "./core.js";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "@fontsource-variable/noto-sans-devanagari/index.css";
import "./style.css";
import "./studio.css";
import "./print.css";
import { creation } from "./creation.js";
let videoPanel;
import { studySheet } from "./print.js";
import { createClient } from "@supabase/supabase-js";
import {
  createElement,
  LayoutDashboard,
  LibraryBig,
  CalendarDays,
  ChartNoAxesColumn,
  MessagesSquare,
  GraduationCap,
  Flame,
  Menu,
  X,
  ArrowRight,
  BookOpen,
  FileText,
  UploadCloud,
  Zap,
  Sparkles,
  Clock3,
  Check,
  Plus,
  BrainCircuit,
  Layers,
  ArrowUpRight,
  ChevronRight,
  Download,
  Bookmark,
  Search,
  Trash2,
  Send,
  LogOut,
  KeyRound,
  Settings2,
  Target,
  NotebookPen,
  Atom,
  FlaskConical,
  Sigma,
  Timer,
  Play,
  Pause,
  RotateCcw,
  FileQuestionMark,
  Video,
} from "lucide";
import {
  rateCard,
  reviewQueue,
  day,
  replan,
  totals,
  streak,
  video,
} from "./core.js";
import { initial, hindiSample } from "./sample.js";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  dialog = $("dialog");
const icon = (i, size = 19) =>
  createElement(i, {
    width: size,
    height: size,
    "stroke-width": 1.9,
    "aria-hidden": "true",
  }).outerHTML;
const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const btn = (a, t, cl = "") =>
  `<button type="button" data-a="${a}" ${a === "menu" || a === "close" ? 'aria-label="' + a + '"' : ""} class="${cl}">${t}</button>`;
// Capture the redirect type before Supabase consumes and clears the fragment.
const recoveryReturn =
  new URLSearchParams(location.hash.slice(1)).get("type") === "recovery";
const expiredLink = [location.hash.slice(1), location.search].some(
  (part) => new URLSearchParams(part).get("error_code") === "otp_expired",
);
const env = import.meta.env,
  db =
    env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY
      ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
      : null;
const nav = [
    "Dashboard",
    "My library",
    "Study planner",
    "Progress",
    "AI tutor",
  ],
  icons = [
    LayoutDashboard,
    LibraryBig,
    CalendarDays,
    ChartNoAxesColumn,
    MessagesSquare,
  ];
const modes = ["Detailed notes", "Quick revision", "Paper analysis"];
let user,
  data,
  version = 0,
  page = 0,
  mode = 0,
  pdf = false,
  durationText = "",
  classDateText = "",
  chapterText = "",
  source = "",
  file,
  pack = 0,
  tab = 0,
  q = 0,
  answers = [],
  drill = null,
  savedOnly = false,
  reviewing = false,
  exporting = false,
  selectedDay = day(),
  busy = "",
  sourceError = "",
  timer,
  remaining = 1500,
  until,
  toastId,
  saving = Promise.resolve(),
  conflict = false,
  contextPack = -1;
const demoKey = "uet-demo-2";
function toast(t) {
  $("#toast").textContent = t;
  clearTimeout(toastId);
  toastId = setTimeout(() => ($("#toast").textContent = ""), 5200);
}
dialog.addEventListener("close", () => {
  if (!dialog.open) dialog.replaceChildren();
});
function modal(html) {
  dialog.innerHTML = btn("close", icon(X), "close") + html;
  dialog.showModal();
  dialog.scrollTop = 0;
}
function save() {
  const copy = structuredClone(data);
  if (!user) {
    try {
      localStorage.setItem(demoKey, JSON.stringify(copy));
    } catch {
      toast(
        "Browser storage unavailable. Demo changes will last until reload.",
      );
    }
    return;
  }
  saving = saving
    .then(async () => {
      if (conflict) return;
      const session = await db.auth.getSession();
      if (session.data.session?.user.id !== user.id)
        throw Error("Session changed");
      const table = db.from("workspaces");
      const r = await (
        version
          ? table
              .update({ data: copy, version: version + 1 })
              .eq("id", user.id)
              .eq("version", version)
          : table.insert({ id: user.id, data: copy })
      )
        .select("version")
        .single();
      if (r.error) throw r.error;
      version = r.data.version;
    })
    .catch(() => {
      conflict = true;
      $("#sync").hidden = false;
    });
}
async function boot() {
  if (db) {
    const { data: s, error } = await db.auth.getSession();
    if (error) throw error;
    user = s.session?.user;
    if (user) {
      const r = await db
        .from("workspaces")
        .select("data,version")
        .eq("id", user.id)
        .maybeSingle();
      if (r.error) throw r.error;
      version = r.data?.version || 0;
      data = r.data?.data || initial(false);
      if (!version)
        data.profile.name =
          user.user_metadata.full_name || user.email.split("@")[0];
    }
  }
  db?.auth.onAuthStateChange((event, session) => {
    if (
      (event === "SIGNED_OUT" && user) ||
      (event === "SIGNED_IN" && session?.user.id !== user?.id)
    )
      location.reload();
  });
  if (!user)
    try {
      data =
        JSON.parse(localStorage.getItem(demoKey) || "null") || initial(true);
    } catch {
      data = initial(true);
      toast("Demo storage unavailable. Using a fresh sample.");
    }
  if (!user && /^aa?rav$/i.test(data.profile.name) && !data.customName)
    data.profile.name = "Alok";
  if (
    user &&
    ["English", "Hindi"].includes(
      sessionStorage.getItem("pendingStudyLanguage"),
    )
  ) {
    data.profile.language = sessionStorage.getItem("pendingStudyLanguage");
    sessionStorage.removeItem("pendingStudyLanguage");
    if (version) save();
  }
  render();
  if (expiredLink || (recoveryReturn && !user)) {
    window.history.replaceState(null, "", location.pathname);
    if (!user) signIn("magic");
    toast("That link expired or has already been used. Request a fresh link.");
  } else if (user && recoveryReturn) {
    setPassword();
  } else if (user && !version) settings();
  else if (
    user &&
    performance.getEntriesByType("navigation")[0]?.type === "reload"
  ) {
    const pending = readLecture(user.id, data.profile);
    if (pending && video(pending.url) === pending.url) {
      source = pending.url;
      mode = 0;
      pdf = false;
      await generate(pending);
    }
  }
}
const passwordFields = (fresh) => `
<label>${fresh ? "New password" : "Password"}<input required type="password" name="password" autocomplete="${fresh ? "new-password" : "current-password"}" ${fresh ? 'minlength="12" placeholder="12 or more characters"' : ""}></label>
${fresh ? '<label>Confirm password<input required type="password" name="confirm" autocomplete="new-password"></label>' : ""}
<label class="show-password"><input id="revealPassword" type="checkbox"> Show password${fresh ? "s" : ""}</label>`;
function setPassword() {
  if (!user) return signIn();
  modal(`<h2>Set password</h2><p>Use this password next time you sign in as ${esc(user.email)}.</p>
 <form id="password"><input type="hidden" name="username" autocomplete="username" value="${esc(user.email)}">${passwordFields(true)}<button class="primary wide">Save password</button></form>`);
}
async function signIn(mode = "login") {
  const email = dialog.open
    ? dialog.querySelector('[name="email"]')?.value || ""
    : "";
  const signup = mode === "signup",
    link = mode === "magic";
  const title = signup
    ? "Create an account"
    : link
      ? "Sign in by email"
      : "Sign in to study";
  const help = signup
    ? "Use an email you can verify."
    : link
      ? "Already used an email link or forgot your password? Sign in from your inbox, then choose Set password in the menu."
      : "Access your notes, practice tests and study plan.";
  modal(`<h2>${title}</h2><p>${help}</p>${
    db
      ? `
 <form id="email" data-mode="${mode}">
 <label>Email address<input required type="email" name="email" autocomplete="username" placeholder="you@example.com" value="${esc(email)}"></label>
 ${link ? "" : passwordFields(signup)}
 <button class="primary wide">${link ? "Email me a sign-in link" : signup ? "Create account" : "Sign in"}</button>
 </form>
 ${mode === "login" ? btn("magic", "Forgot password? Email me a link", "wide link") + btn("signup", "Create an account", "wide outline") : btn("login", "Back to sign in", "wide")}
 `
      : '<p class="notice">This preview runs in demo mode. Connect Supabase to enable sign-in.</p>'
  }
 ${btn("close", "Explore demo", "wide")}`);
  const form = dialog.querySelector("#email");
  if (!db || !form || mode !== "login") return;
  // Email stays usable while the provider configuration loads.
  try {
    const response = await fetch(
      new URL("/auth/v1/settings", env.VITE_SUPABASE_URL),
      {
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (
      response.ok &&
      (await response.json()).external?.google === true &&
      form.isConnected
    ) {
      form.insertAdjacentHTML(
        "beforebegin",
        btn(
          "google",
          '<strong class="g">G</strong>Continue with Google',
          "wide outline",
        ),
      );
    }
  } catch {
    // A settings outage should not prevent a magic-link request.
  }
}
const isHindi = (language) =>
  /^(Hindi|हिंदी|हिन्दी|hi|hi-IN)$/i.test(language?.trim() || "");
function languageControl() {
  const lang = data.profile.language;
  return `<div class="langbar"><span>${isHindi(lang) ? "पढ़ाई की भाषा" : "Study language"}</span><div role="group" aria-label="Study language">${["English", "Hindi"].map((l, i) => `<button type="button" data-a="lang${i}" lang="${i ? "hi" : "en"}" aria-pressed="${i ? isHindi(lang) : lang === "English"}" ${busy ? "disabled" : ""}>${i ? "हिंदी" : "English"}</button>`).join("")}</div></div>`;
}
function updateLanguage(lang) {
  data.profile.language = lang;
  if (!user) {
    try {
      sessionStorage.setItem("pendingStudyLanguage", lang);
    } catch {
      /* Private browsing can disable storage. */
    }
    const pack = data.packs[0];
    if (
      pack &&
      ["Electrostatics essentials", "स्थिर वैद्युतिकी के मूल सिद्धांत"].includes(
        pack.title,
      )
    ) {
      data.packs[0] = isHindi(lang)
        ? hindiSample(pack.date)
        : { ...initial(true).packs[0], date: pack.date };
      data.packs[0].sections.forEach((s, i) => {
        s.starred = !!pack.sections[i]?.starred;
        s.review = pack.sections[i]?.review;
      });
    }
  }
}
function settings() {
  const p = data.profile;
  const field = (key, title, opts = 'required maxlength="120"') =>
    `<label>${title}<input name="${key}" value="${esc(p[key])}" ${opts}></label>`;
  modal(
    `<h2>Personal study plan</h2><p>Changes replace upcoming tasks. Completed work is kept.</p><form id="profile">${field("name", "First name")}${field("exam", "Target exam")}<label>Subjects, separated by commas<textarea name="subjects" required maxlength="120" rows="2">${esc(p.subjects)}</textarea></label>${field("weak", "Topic needing extra practice", 'maxlength="100"')}${field("date", "Exam date", 'required type="date" min="' + day(1) + '" max="' + day(366) + '"')}${field("minutes", "Daily minutes", 'required type="number" min="15" max="720"')}${field("language", "Study language", 'required maxlength="120" list="languages"')}<datalist id="languages"><option value="English"><option value="Hindi">हिंदी</option></datalist><button class="primary">Build my plan ${icon(ArrowRight)}</button></form>`,
  );
}
const shortDate = (d) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
const plural = (n, label) => n + " " + label + (n === 1 ? "" : "s");
let mathReady, stopArt;
function render() {
  const sideScroll = $("aside")?.scrollTop || 0;
  const p = data.profile;
  app.innerHTML = `<aside><div class="brand"><span>${icon(GraduationCap, 27)}</span>Unique Exam<br>Tricks</div>
 <nav>${nav.map((n, i) => btn("nav" + i, icon(icons[i]) + n, i === page ? "active" : "")).join("")}</nav>
 <div class="divider"></div><small>Study tools</small>
 ${["Video to notes", "Revision notes", "PYQ analysis", "Flashcards"].map((s, i) => btn("tool" + i, icon([Video, Zap, FileQuestionMark, Layers][i]) + s)).join("")}
 <div class="spacer"></div><section class="focus"><b>${icon(Timer)} Focus timer</b><strong id="time"></strong><div>${btn("timer", icon(timer ? Pause : Play, 16) + (timer ? "Pause" : "Start"), "primary")}${btn("reset", icon(RotateCcw, 16) + " Reset")}</div></section>
 ${btn("settings", icon(Settings2) + "Study preferences")}${user ? btn("password", icon(KeyRound) + "Set password") + btn("logout", icon(LogOut) + "Sign out") : ""}</aside>
 <main><header>${btn("menu", icon(Menu), "menu")}<b>${page === 5 ? "Study pack" : nav[page]}</b><div class="spacer"></div><span class="date">${icon(CalendarDays, 17)}${new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
 <span class="streak">${icon(Flame, 17)}${plural(streak(data.tasks), "day")}</span>${user ? btn("settings", esc(p.name[0]), "avatar") : btn("login", "Sign in", "primary")}</header>
 <div class="content"><p id="sync" class="notice" ${conflict ? "" : "hidden"}>Changes could not sync. Save any notes as PDF before reloading to check for another edit.</p>
 ${busy ? '<p class="notice" role="status">' + esc(busy) + "</p>" : ""}
 ${[home, library, planner, progress, tutor, reader][page]()}</div></main>
 <nav class="dock" aria-label="Mobile navigation">${["Home", "Library", "Plan", "Progress", "Tutor"].map((label, i) => btn("nav" + i, icon(icons[i], 20) + label, i === (page === 5 ? 1 : page) ? "current" : "")).join("")}</nav>
 <button class="shade" data-a="menu" aria-label="Close navigation"></button>`;
  $("aside").scrollTop = sideScroll;
  if (document.body.classList.contains("open")) toggleMenu(true);
  clock();
  if ($("#art") && !navigator.connection?.saveData)
    import("./art.js")
      .then((m) => {
        stopArt = m.stop;
        m.mount($("#art"));
      })
      .catch(() => {});
  else stopArt?.();
  const readable = $(".document, #chatlog");
  mathReady = null;
  if (
    readable &&
    /[\\$]/.test(readable.textContent + ($(".sheet")?.textContent || ""))
  ) {
    mathReady = import("./math.js")
      .then(({ typeset }) => {
        if (!readable.isConnected) return;
        typeset(readable);
        if ($(".sheet")) typeset($(".sheet"));
        if (readable.id === "chatlog")
          readable.scrollTop = readable.scrollHeight;
      })
      .catch(() => {}); // The original text stays readable if the chunk cannot load.
  }
  if ($("#chatlog")) $("#chatlog").scrollTop = $("#chatlog").scrollHeight;
}
function home() {
  const p = data.profile;
  const hi = isHindi(p.language);
  return `<div class="row welcome"><div><h1>Welcome, ${esc(p.name.split(" ")[0])}!</h1><p>${(!user ? '<span class="mobile-demo">Demo · </span>' : "") + esc(p.exam || "Set your target exam")} · ${Math.max(0, Math.round((Date.parse(p.date) - Date.parse(day())) / 86400000))} days to go</p></div>${!user ? btn("login", "Demo workspace", "badge") : btn("settings", icon(Target) + " Edit goal", "outline")}</div>
 <section class="hero"><div id="art" aria-hidden="true"><span>🎓</span></div><div class="orbit" aria-hidden="true"><i>π</i><i>∑</i><i>√x</i></div><div class="heroform" lang="${hi ? "hi" : "en"}">
 <h2>${hi ? "आज क्या पढ़ें?" : "What are we studying?"}</h2>
 ${languageControl()}
 <div class="tabs">${btn("video", '<span class="yt">▶</span>YouTube link', pdf ? "" : "chosen")}${btn("pdf", icon(FileText, 17) + (hi ? "PDF अपलोड करें" : "Upload PDF"), pdf ? "chosen" : "")}</div>
 <form id="create"><div class="source">${pdf ? `<label class="file">${icon(UploadCloud)}<span>${esc(file?.name || (hi ? "PDF चुनें" : "Choose a PDF or drop it here"))}</span><input type="file" accept="application/pdf" id="file"></label>` : `<input id="url" aria-label="YouTube link" placeholder="${hi ? "YouTube लिंक यहाँ डालें…" : "Paste a YouTube link here…"}" value="${esc(source)}">`}</div>
 ${pdf ? "" : `<label style="display:block;color:white;margin:12px 0">${hi ? "अवधि अपने आप मिलेगी · वैकल्पिक" : "Duration detected automatically · optional fallback"} <input id="duration" placeholder="HH:MM:SS or MM:SS" value="${esc(durationText)}" style="width:100%;padding:10px;color:#162348;background:white;border-radius:8px"></label>`}
 ${pdf ? "" : `<details style="color:white;margin-bottom:10px"><summary>${hi ? "अध्याय जाँच · वैकल्पिक" : "Chapter check · optional"}</summary><small>${hi ? "यदि YouTube से अध्याय नहीं मिलते, समय सहित सूची यहाँ डालें।" : "Paste timestamps if YouTube does not supply its chapter list."}</small><textarea id="chapters" aria-label="Chapter timestamps" rows="4" maxlength="32000" placeholder="0:00 Introduction&#10;05:00 Variables">${esc(chapterText)}</textarea></details>`}
 <label class="class-date">${hi ? "कक्षा की तारीख (वैकल्पिक)" : "Class date (optional)"}<input type="date" id="lectureDay" value="${dateOnly(classDateText)}"></label>
 <div class="create"><select aria-label="Study format" id="mode">${modes.map((v, i) => `<option ${i === mode ? "selected" : ""} value="${v}">${hi ? ["विस्तृत नोट्स", "त्वरित रिवीजन", "पेपर विश्लेषण"][i] : v}</option>`).join("")}</select><button ${busy ? "disabled" : ""}>${icon(Sparkles, 17)} ${hi ? "बनाएँ" : "Generate"}</button></div>
 ${pdf ? `<small style="display:block;margin-top:10px;line-height:1.5;color:white">${hi ? "बनाएँ दबाने पर PDF और अध्ययन की प्राथमिकताएँ Gemini को भेजी जाएँगी। हर भाग के लिए 2 AI अनुरोध लगेंगे, जिनमें छूटे विषयों की जाँच शामिल है। केवल अधिकृत सामग्री साझा करें।" : "Generate sends your PDF and study preferences to Gemini. Each batch uses 2 AI requests, including an automatic check for missed topics. Only share material you have permission to use."}</small>` : ""}</form>
 </div></section>
 ${sourceError ? `<p class="notice" role="alert">${esc(sourceError)}</p>` : ""}
 <div class="quick">${(hi ? ["रिवीजन", "अभ्यास टेस्ट", "फ़्लैशकार्ड", "AI से पूछें"] : ["Quick revision", "Practice test", "Flashcards", "Ask AI tutor"]).map((s, i) => btn("quick" + i, `<span class="tile c${i}">${icon([Zap, NotebookPen, Layers, BrainCircuit][i], 24)}</span>${s}${icon(ArrowUpRight, 16)}`)).join("")}</div>
 ${reviewStrip(hi)}
 <div class="grid"><section class="panel"><div class="row"><h2>Today’s plan</h2>${btn("nav2", "View plan " + icon(ArrowRight, 15), "link")}</div>${dailyGoal()}${tasks(day())}</section>
 <section class="panel"><div class="row"><h2>Study activity</h2>${btn("nav3", "Last 7 days " + icon(ChevronRight, 15), "link")}</div>${chart()}</section></div>
 <section class="panel"><div class="row"><h2>Recent study packs</h2>${btn("nav1", "View all " + icon(ArrowRight, 15), "link")}</div>${packs(3)}</section>`;
}
function reviewStrip(hi) {
  const queue = reviewQueue(data.packs);
  if (!queue.total) return "";
  const { count, reviewed, scheduled } = queue;
  const title = count
    ? hi
      ? `आज के लिए ${count} कार्ड`
      : `${count} flashcard${count === 1 ? "" : "s"} to review`
    : hi
      ? "आज का रिवीजन पूरा"
      : "All caught up";
  const sub = count
    ? hi
      ? `आज दोहराए गए · ${reviewed}`
      : `${reviewed} reviewed today · Due cards first`
    : (hi ? "अगला रिवीजन · " : "Next review · ") + shortDate(scheduled);
  return `<section class="review-strip" lang="${hi ? "hi" : "en"}"><span class="review-ring" style="--angle:${(360 * reviewed) / Math.max(1, count + reviewed)}deg">${icon(count ? Layers : Check, 22)}</span><div><h2>${title}</h2><small>${sub}</small></div>${btn(count ? "review" : "nav1", (count ? (hi ? "दोहराएँ" : "Review now") : hi ? "लाइब्रेरी" : "My library") + icon(ArrowRight, 16), "review-action")}</section>`;
}
function openDue() {
  const next = reviewQueue(data.packs).next;
  if (!next) {
    reviewing = false;
    go(0);
    return;
  }
  reviewing = true;
  pack = next.pack;
  q = next.index;
  tab = 3;
  answers = [];
  drill = null;
  savedOnly = false;
  go(5);
  $(".recall")?.scrollIntoView({ block: "nearest" });
}
function flashcard(p, hi) {
  const s = p.sections[q];
  const queue = reviewQueue(data.packs);
  const due = s.review?.due > day();
  const title = reviewing
    ? hi
      ? `शेष कार्ड · ${queue.count}`
      : `${queue.count} left today`
    : (hi ? "कार्ड " : "Card ") + (q + 1) + " / " + p.sections.length;
  const prompt = hi
    ? "उत्तर याद करें, फिर खोलें"
    : "Recall the answer, then tap to reveal";
  return `<div class="recall"><div class="row"><b>${title}</b>${reviewing ? btn("nav0", hi ? "बंद करें" : "End review", "link") : btn("next", hi ? "अगला कार्ड" : "Next card", "link")}</div>
 <details><summary>${formatted(s.topic)}<small>${prompt}</small></summary><p>${formatted(s.revision)}</p>
 ${due ? `<small>${hi ? "अगला रिवीजन" : "Next review"} · ${shortDate(s.review.due)}</small>` : `<div class="ratings">${btn("rate0", icon(RotateCcw, 16) + (hi ? "फिर कल" : "Again tomorrow"), "outline")}${btn("rate1", icon(Check, 16) + (hi ? "याद है" : "Got it") + " · " + shortDate(rateCard(s, true).due), "primary")}</div>`}
 </details></div>`;
}
function dailyGoal() {
  const today = data.tasks.filter((t) => t.date === day());
  const goal = today.reduce((a, t) => a + t.minutes, 0);
  const done = totals(today, day());
  return goal
    ? `<div class="goal"><progress aria-label="Minutes completed" max="${goal}" value="${done}"></progress><small>${done} / ${goal} min</small></div>`
    : "";
}
function chart() {
  const a = Array.from({ length: 7 }, (_, i) => totals(data.tasks, day(i - 6))),
    sum = a.reduce((a, b) => a + b);
  return `<h3>${Math.floor(sum / 60)}h ${sum % 60}m <small>completed</small></h3><div class="bars">${a.map((v, i) => `<div><small>${v}m</small><div style="height:${(v * 89) / Math.max(...a, 1)}px"></div>${new Date(day(i - 6) + "T12:00:00").toLocaleDateString("en", { weekday: "short" })}</div>`).join("")}</div>`;
}
function tasks(d) {
  return (
    data.tasks
      .map((t, i) =>
        t.date === d
          ? btn(
              "task" + i,
              `<span class="tile c${i % 4}">${icon([Atom, FlaskConical, Sigma, BookOpen][i % 4])}</span><span><b>${esc(t.topic)}</b><small>${esc(t.action)}</small></span><span class="duration">${icon(Clock3, 14)}${t.minutes} min</span><span class="check">${t.done ? icon(Check, 15) : ""}</span>`,
              "task " + (t.done ? "done" : ""),
            )
          : "",
      )
      .join("") ||
    `<p>No sessions scheduled.</p>${btn("settings", icon(Plus) + " Create a plan", "link")}`
  );
}
function planner() {
  return `<div class="row"><h1>Study planner</h1>${btn("settings", "Edit plan", "primary")}</div><p>${esc(data.profile.exam)} · ${data.profile.minutes} min a day · Exam on ${shortDate(data.profile.date)}</p>
 <section class="panel"><div class="row"><h2>${selectedDay === day() ? "Today" : shortDate(selectedDay)}</h2><input aria-label="Study day" type="date" id="day" value="${selectedDay}"></div>${tasks(selectedDay)}</section>
 <section class="panel"><h2>Coming up</h2>${Array.from(
   { length: 7 },
   (_, i) => {
     const d = day(i + 1);
     return btn(
       "date" + d,
       shortDate(d) +
         " · " +
         esc(
           data.tasks
             .filter((t) => t.date === d)
             .map((t) => t.topic)
             .join(", ") || "Rest day",
         ),
       "task",
     );
   },
 ).join("")}</section>`;
}
function progress() {
  return `<h1>Progress</h1><p>${streak(data.tasks)} day streak · ${plural(data.tasks.filter((t) => t.done).length, "session")} complete</p><section class="panel"><h2>Last seven days</h2>${chart()}</section><section class="panel"><h2>Practice results</h2>${data.scores.map((s) => `<p>${shortDate(s.date)} · ${esc(s.title)} · ${s.score}/${s.total}<br>${esc(s.missed.join(" • "))}</p>`).join("") || "<p>Finish a test to track scores and questions to revisit.</p>"}</section>`;
}
function packs(limit, query = "") {
  return (
    data.packs
      .slice(0, limit)
      .map((p, i) =>
        ![p.title, ...p.sections.map((s) => s.topic)].some((text) =>
          text.toLowerCase().includes(query),
        )
          ? ""
          : `<div class="row entry">${btn("pack" + i, icon(BookOpen) + esc(p.title) + "<small>" + shortDate(p.date) + "</small>")}${btn("del" + i, icon(Trash2, 16) + " Delete")}</div>`,
      )
      .join("") ||
    (query
      ? "<p>No matching packs. Try another topic.</p>"
      : btn("nav0", "Generate your first pack " + icon(ArrowRight), "link"))
  );
}
function library() {
  return (
    '<h1>My library</h1><p>Open a study pack to read, revise or practise.</p><label class="finder">' +
    icon(Search) +
    '<input id="find" type="search" aria-label="Search packs and topics" placeholder="Search packs and topics"></label><section id="results" aria-live="polite" class="panel">' +
    packs() +
    "</section>"
  );
}
function pick(i) {
  if (!data.packs.length) {
    mode = i === 1 ? 1 : 0;
    go(0);
    toast("Generate a study pack first.");
    return;
  }
  modal(
    `<h2 data-tab="${i}">Choose a study pack</h2>` +
      data.packs
        .map((p, k) => btn("choose" + k, icon(BookOpen) + esc(p.title), "task"))
        .join(""),
  );
}
function formatted(value) {
  return esc(value)
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/^#{1,5} (.+)$/gm, "<strong>$1</strong>");
}
const sourceOverrides = new WeakMap();
function sourceEditor(p, hi) {
  const info = sourceOverrides.get(p) || p;
  return `<details class="source-editor"><summary>${hi ? "PDF का स्रोत और कक्षा की तारीख" : "PDF source and class date"}</summary>
 <form id="pdf-source">
 ${
   p.pdfName
     ? ""
     : `<label>YouTube URL<input type="url" name="url" value="${esc(video(info.videoUrl) || "")}" placeholder="https://youtu.be/…"></label>
 <label>${hi ? "अपलोड की तारीख" : "Upload date"}<input type="date" name="upload" value="${dateOnly(info.uploadDate)}"></label>`
 }
 <label>${hi ? "कक्षा की तारीख" : "Class date"}<input name="held" type="date" value="${dateOnly(info.classDate)}"></label>
 <button class="outline">${hi ? "इस सत्र में लागू करें" : "Apply for this session"}</button></form></details>`;
}
function reader() {
  const p = data.packs[pack];
  const hi =
    isHindi(p.language) ||
    (!p.language && /[\u0900-\u097f]/.test(p.title + p.coverage));
  const tabs = hi
    ? ["नोट्स", "रिवीजन", "परीक्षा के प्रश्न", "फ़्लैशकार्ड", "अभ्यास टेस्ट"]
    : ["Notes", "Revision", "Exam questions", "Flashcards", "Practice test"];
  const list = drill || p.quiz;
  const starred = p.sections.filter((s) => s.starred).length;
  const sections = savedOnly ? p.sections.filter((s) => s.starred) : p.sections;
  const supplementCount =
    p.supplementCount ?? Number(p.pdfAudit?.match(/· (\d+)\./)?.[1] || 0);
  const supplement = new Set(
    p.sections.slice(p.sections.length - supplementCount),
  );
  const detail = (s) =>
    (s.supplement || supplement.has(s)) && !s.detail.includes(s.revision)
      ? s.detail + "\n\n" + s.revision
      : s.detail;
  const label =
    tabs[tab] +
    (drill
      ? hi
        ? " · गलत उत्तर"
        : " · Retry"
      : savedOnly
        ? hi
          ? " · सहेजे गए"
          : " · Saved"
        : "");
  return `<div class="row reader-title"><h1 lang="${hi ? "hi" : "en"}">${formatted(p.title)}</h1>${btn("download", icon(Download) + (tab === 0 && savedOnly ? (hi ? " पूरे नोट्स की PDF" : " Download full notes PDF") : hi ? " PDF डाउनलोड करें" : " Download PDF"), "primary")}</div>
 ${sourceEditor(p, hi)}
 <div class="tools">${tabs.map((s, i) => btn("tab" + i, s, i === tab ? "active" : "")).join("")}${btn("ask", hi ? "AI से पूछें" : "Ask tutor", "primary")}</div>
 ${user && !busy && tab === 0 && !savedOnly && (p.pdfName || /\.pdf$/i.test(p.title)) && !p.pdfAudit ? `<button type="button" data-a="audit" class="outline">${hi ? "छूटे विषयों की जाँच करें" : "Check for missed topics"}</button><input hidden id="auditFile" type="file" accept="application/pdf">` : ""}
 ${p.pdfAudit ? `<p class="notice">${esc(p.pdfAudit)}</p>` : ""}
 <section class="panel document${data.largeType ? " large-type" : ""}" lang="${hi ? "hi" : "en"}"><div class="row"><h2>${label}</h2><div class="reader-actions"><button class="type-toggle" type="button" aria-label="${hi ? "बड़े अक्षर" : "Large text"}" aria-pressed="${!!data.largeType}" data-a="type">A<span>A</span></button>${tab < 2 && starred ? btn("saved", savedOnly ? (hi ? "सभी विषय" : "All topics") : icon(Bookmark, 16) + (hi ? "सहेजे गए" : "Saved") + " (" + starred + ")", "outline") : ""}</div></div><p class="notice">${formatted(p.coverage)}\n${hi ? "मूल सामग्री से मिलान करें। AI से गलतियाँ हो सकती हैं। परीक्षा के संभावित प्रश्न केवल अनुमान हैं।" : "Check references against your source. AI can miss topics or make mistakes. Exam priorities are estimates."}</p>
 ${tab < 2 ? sections.map((s) => `<article><div class="row"><small>${formatted(lectureSourceLabel(s.source))}</small>${btn("star" + p.sections.indexOf(s), icon(Bookmark, 16) + (s.starred ? (hi ? "सहेजा" : "Saved") : hi ? "सहेजें" : "Save topic"), s.starred ? "marked" : "link")}</div><h3>${formatted(s.topic)}</h3><p>${formatted(tab ? s.revision : detail(s))}</p></article>`).join("") : tab === 2 ? "<p>" + formatted(p.patterns) + "</p>" : tab === 3 ? flashcard(p, hi) : quiz(list, hi)}</section>
 ${studySheet({ ...p, ...sourceOverrides.get(p), sections: (tab === 0 ? p.sections : sections).map((s) => ({ ...s, source: lectureSourceLabel(s.source) })), quiz: list }, tab, tab === 0 ? tabs[0] : label, hi, formatted, answers)}`;
}
function quiz(list, hi) {
  if (q === list.length)
    return `<h3>${hi ? "अंक" : "Score"} · ${answers.filter((a, i) => a === list[i].answer).length}/${list.length}</h3>${btn("tab4", hi ? "फिर कोशिश करें" : "Try again", "primary")}${list.some((v, i) => v.answer !== answers[i]) ? btn("retry", icon(RotateCcw) + (hi ? "गलत प्रश्न दोहराएँ" : "Retry missed questions"), "outline") : ""}${list.map((v, i) => `<article class="${v.answer === answers[i] ? "correct" : "missed"}">${formatted(v.question)}<p>${hi ? "आपका उत्तर" : "Your answer"} · ${formatted(v.options[answers[i]])}\n${hi ? "सही उत्तर" : "Correct"} · ${formatted(v.options[v.answer])}\n${formatted(v.explanation)}</p></article>`).join("")}`;
  const v = list[q];
  return `<p>${hi ? "प्रश्न" : "Question"} ${q + 1} ${hi ? "/" : "of"} ${list.length}</p><h3>${formatted(v.question)}</h3>${v.options.map((o, i) => btn("answer" + i, formatted(o), "task")).join("")}`;
}
function tutor() {
  return `<h1>AI tutor</h1><p>Ask about your exam, a tricky topic or your recent mistakes.</p><section class="panel">
 ${languageControl()}<select id="context" aria-label="Tutor reference"><option value="-1">Study plan only</option>${data.packs.map((p, i) => `<option value="${i}" ${contextPack === i ? "selected" : ""}>${esc(p.title)}</option>`).join("")}</select>
 <div id="chatlog">${data.history.map((m) => `<p class="${m.role === "student" ? "student" : "tutor"}"><b>${m.role === "student" ? "You" : "Tutor"}</b>\n${m.role === "tutor" ? formatted(m.text) : esc(m.text)}</p>`).join("") || "<p>Try asking “What should I revise today?”</p>"}</div>
 <form id="chat"><input name="message" aria-label="Question" placeholder="${isHindi(data.profile.language) ? "अपना सवाल पूछें…" : "Ask your tutor…"}" maxlength="2500" required><button class="primary" ${busy ? "disabled" : ""}>${icon(Send)} Send</button></form>${btn("clear", "Clear chat", "link")}<small>AI uses your study profile, recent chat, results and selected notes. Verify important answers.</small></section>`;
}
function go(i) {
  page = i;
  dialog.close();
  document.body.classList.remove("open");
  render();
  window.scrollTo(0, 0);
}
function clock() {
  const el = $("#time");
  if (el)
    el.textContent = [Math.floor(remaining / 60), remaining % 60]
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
}
function refreshTimer() {
  clock();
  const button = $('[data-a="timer"]');
  if (button)
    button.innerHTML =
      icon(timer ? Pause : Play, 16) + (timer ? "Pause" : "Start");
}
function reset() {
  clearInterval(timer);
  timer = null;
  remaining = 1500;
  refreshTimer();
}
async function ai(body) {
  const { data: s } = await db.auth.getSession();
  if (s.session?.user.id !== user.id) throw Error("Sign in again.");
  const r = await fetch("/api/study", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + s.session.access_token,
    },
    body: JSON.stringify(body),
  });
  const result = await r.json().catch(() => ({
    error: "AI endpoint unavailable. Check deployment and file size.",
  }));
  if (!r.ok || result.error) {
    const error = Error(result.error || "Request failed.");
    error.code = result.code;
    error.transient =
      r.status === 503 ||
      r.status === 504 ||
      (body.clip && r.status === 502) ||
      (r.status === 429 && result.retrySeconds > 0);
    error.retrySeconds = result.retrySeconds;
    throw error;
  }
  return result;
}
function pdfAi(body) {
  const status = busy;
  const owner = user.id;
  const run = async () => {
    if (user?.id !== owner) throw Error("Sign in again.");
    if (busy !== status) {
      videoPanel?.resume();
      busy = status;
      render();
    }
    try {
      return await ai(body);
    } catch (error) {
      if (body.clip && error instanceof TypeError) error.transient = true;
      throw error;
    }
  };
  const hi = isHindi(body.context.language);
  const show = (seconds, retrying) => {
    const stage = retrying
      ? hi
        ? "अस्थायी रुकावट · फिर शुरू होने में"
        : "Temporary pause · resuming in"
      : hi
        ? "अगला अनुरोध"
        : "Next request in";
    busy =
      body.context.label +
      " · " +
      stage +
      " " +
      seconds +
      (hi ? " सेकंड · टैब खुला रखें" : "s · Keep this tab open");
    videoPanel?.wait(seconds, retrying);
    const notice = document.querySelector("main [role=status]");
    if (notice) notice.textContent = busy;
    else render();
  };
  if (!body.clip) return retryPdfStep(run, (n) => show(n, true));
  return retryLecture(
    () => scheduled(run, (n) => show(n, false)),
    () => {},
    (ms) => countdown(ms, (n) => show(n, true)),
  );
}
// Keep original PDF batches for scans, diagrams, and non-text drawing operations.
async function pdfReader(input) {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const loading = pdfjs.getDocument({ data: await input.arrayBuffer() });
  const doc = await loading.promise.catch(async (error) => {
    await loading.destroy();
    throw error;
  });
  const drawing = new Set(
    Object.entries(pdfjs.OPS)
      .filter(([name]) =>
        /paint|constructPath|shadingFill|drawForm/i.test(name),
      )
      .map(([, value]) => value),
  );
  const pages = new Map();
  return {
    close: () => loading.destroy(),
    // Flatten a single oversize scan instead of dropping it or sending an oversize request.
    async flatten(index, PDFDocument) {
      const page = await doc.getPage(index);
      const original = page.getViewport({ scale: 1 });
      const canvas = document.createElement("canvas");
      try {
        for (const size of [2600, 2000, 1600]) {
          const viewport = page.getViewport({
            scale: size / Math.max(original.width, original.height),
          });
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({
            canvasContext: canvas.getContext("2d"),
            viewport,
          }).promise;
          const copy = await PDFDocument.create();
          const image = await copy.embedJpg(
            canvas.toDataURL("image/jpeg", 0.86),
          );
          copy.addPage([original.width, original.height]).drawImage(image, {
            width: original.width,
            height: original.height,
          });
          const encoded = await copy.saveAsBase64();
          if (encoded.length <= 3500000) return encoded;
        }
        throw Error("Unable to compress page " + index);
      } finally {
        canvas.width = canvas.height = 0;
        page.cleanup();
      }
    },
    async read(offset, end) {
      for (const index of pages.keys()) if (index < offset) pages.delete(index);
      for (let i = offset + 1; i <= end; i++) {
        if (pages.has(i - 1)) continue;
        try {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          const text = content.items
            .map((item) => (item.str || "") + (item.hasEOL ? "\n" : " "))
            .join("")
            .trim();
          pages.set(i - 1, {
            tags: questionTags(text, i),
            transcript:
              text.length >= 80 &&
              !/[�\uE000-\uF8FF]/.test(text) &&
              !(await page.getOperatorList()).fnArray.some((op) =>
                drawing.has(op),
              )
                ? "Page " + i + "\n" + text
                : null,
          });
          page.cleanup();
        } catch {
          pages.set(i - 1, { tags: [], transcript: null });
        }
      }
      return pages;
    },
  };
}
async function pdfBatch(doc, reader, PDFDocument, start, n) {
  let end = Math.min(start + 12, n),
    encoded;
  const extracted = reader ? await reader.read(start, end) : new Map();
  const slice = () =>
    Array.from(
      { length: end - start },
      (_, i) => extracted.get(start + i) || { tags: [], transcript: null },
    );
  // Bound dense papers by questions as well as bytes.
  let count = 0;
  for (let page = start; page < end; page++) {
    const add = extracted.get(page)?.tags.length || 0;
    if (count && count + add > 9) {
      end = page;
      break;
    }
    count += add;
  }
  // Text-only pages do not need a second PDF copy or base64 encoding.
  const candidates = slice();
  if (
    candidates.length !== end - start ||
    !candidates.every((p) => p.transcript) ||
    candidates.map((p) => p.transcript).join("\n\n").length > 60000
  )
    do {
      const part = await PDFDocument.create();
      const pages = await part.copyPages(
        doc,
        Array.from({ length: end - start }, (_, i) => i + start),
      );
      pages.forEach((p) => part.addPage(p));
      encoded = await part.saveAsBase64();
      if (encoded.length <= 3500000) break;
      if (end - start === 1 && reader) {
        encoded = await reader.flatten(end, PDFDocument);
        break;
      }
      if (end - start === 1)
        throw Error(
          "Page " + end + " is too large. Compress this PDF and retry.",
        );
      end = start + Math.floor((end - start) / 2);
    } while (true);
  const label = "Pages " + (start + 1) + "–" + end;
  const batch = slice();
  const tags = batch.flatMap((p) => p.tags);
  const pages = batch.map((p) => p.transcript);
  const transcript = pages.join("\n\n");
  const source = encoded ? { pdf: encoded } : { transcript };
  return { end, label, tags, source };
}

async function reviewBatch(batch, sections, language) {
  const { label, source } = batch;
  busy = isHindi(language)
    ? label.replace("Pages", "पृष्ठ") + " · छूटे हुए विषय जाँचे जा रहे हैं…"
    : label + " · Checking for missed topics…";
  render();
  const draft = sections
    .map((s) => s.source + " · " + s.topic + " — " + s.detail)
    .join("\n");
  const review = await pdfAi({
    mode: "PDF review",
    ...source,
    draft,
    context: { label, language },
  });
  // A familiar heading may contain a new worked example. Skip only duplicate content.
  const key = (s) => s.detail.trim().replace(/\s+/g, " ").toLowerCase();
  const seen = new Set(sections.map(key));
  const added = review.sections
    .filter((s) => {
      if (seen.has(key(s))) return false;
      seen.add(key(s));
      return true;
    })
    .map((s) => ({ ...s, supplement: true }));
  return { audit: review.audit, added };
}

async function generate(resume = null) {
  if (!pdf && mode === 0 && user && video(source) && navigator.locks?.request) {
    const id = user.id;
    return navigator.locks.request(
      "uet:run:" + id + ":" + video(source),
      { ifAvailable: true },
      (lock) => {
        if (!lock)
          return toast("This lecture is already running in another tab.");
        if (user?.id === id) return generateNow(resume);
      },
    );
  }
  return generateNow(resume);
}
async function generateNow(resume) {
  if (!user) return signIn();
  if (busy) return;
  if (!pdf && !video(source))
    return toast("Paste a valid public YouTube link.");
  const held = dateOnly(resume?.held ?? classDateText);
  let duration = resume?.duration ?? seconds(durationText);
  let chapters = resume?.chapters ?? parseChapters(chapterText);
  if (!pdf && mode === 0 && chapterText.trim() && !chapters.length)
    return toast("Use one timestamp and title per line.");
  let exportNotes = false;
  if (pdf && !file) return toast("Choose a PDF first.");
  if (
    !pdf &&
    !resume &&
    !confirm(
      "Send this source and your study preferences to Google Gemini for analysis? Only use material you have permission to share.",
    )
  )
    return;
  const focus = mode,
    context = { ...data.profile },
    input = pdf ? file : null,
    url = video(source);
  sourceError = "";
  let progress,
    reader,
    pendingReview = "",
    completed = 0,
    persisted = true;
  if (!input) videoPanel = creation(isHindi(context.language));
  busy = "Reading your source…";
  render();
  try {
    let result;
    if (input) {
      if (input.size > 100 * 1024 * 1024)
        throw Error("Please use a PDF up to 100 MB.");
      const bytes = await input.arrayBuffer();
      progress = await checkpoint(bytes, user.id, focus, context);
      completed = progress.end;
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.load(bytes).catch(() => {
        throw Error("Choose a readable, unlocked PDF.");
      });
      const n = doc.getPageCount();
      if (!n) throw Error("This PDF has no pages.");
      busy = completed
        ? "Resuming after page " + completed + " of " + n + "…"
        : "Preparing " + n + " pages…";
      render();
      reader = await pdfReader(input).catch(() => null);
      const entries = progress.entries;
      for (let start = completed; start < n;) {
        const batch = await pdfBatch(doc, reader, PDFDocument, start, n);
        const { end, label, tags } = batch;
        busy = "Reading pages " + (start + 1) + "–" + end + " of " + n + "…";
        render();
        const draft =
          progress.pending?.label === label ? progress.pending.item : null;
        const item =
          draft ||
          (await pdfAi({
            mode: modes[focus],
            tags,
            ...batch.source,
            context: {
              ...context,
              label,
              previousThemes: entries
                .map((e) => e.patterns.slice(0, 650))
                .join("\n")
                .slice(-9000),
              request:
                "Use original page numbering. Compare patterns with previous batches if present.",
            },
          }));
        const missing = missingQuestions(tags, item.sections);
        if (missing.length)
          throw Error(
            "Missing question notes: " +
              missing.join(", ") +
              ". Retry these pages.",
          );
        if (!draft)
          persisted = await progress.write(entries, start, { label, item });
        pendingReview = label;
        const { audit: report, added } = await reviewBatch(
          batch,
          item.sections,
          context.language,
        );
        pendingReview = "";
        const audit = tags.length
          ? isHindi(context.language)
            ? tags.length + " प्रश्नों के संदर्भ मिले"
            : tags.length + " numbered questions matched"
          : isHindi(context.language)
            ? "प्रश्न संख्या की स्वतः जाँच उपलब्ध नहीं"
            : "Question numbering not automatically verified";
        entries.push({
          ...item,
          sections: [...item.sections, ...added],
          added: added.length,
          coverage:
            (isHindi(context.language)
              ? label.replace("Pages", "पृष्ठ")
              : label) +
            " · " +
            audit +
            " · " +
            item.coverage +
            " · " +
            report,
          patterns:
            (isHindi(context.language)
              ? label.replace("Pages", "पृष्ठ")
              : label) +
            "\n" +
            item.patterns,
        });
        persisted = await progress.write(entries, end);
        completed = end;
        start = end;
      }
      result = {
        pdfAudit:
          (isHindi(context.language)
            ? n + " पृष्ठों की जाँच हुई। अतिरिक्त विषय: "
            : "Checked " +
              n +
              " pages for missed topics. Additional topics: ") +
          entries.reduce((sum, e) => sum + e.added, 0),
        supplementCount: 0,
        pdfName: input.name,
        pdfSize: input.size,
        title: entries.length === 1 ? entries[0].title : input.name,
        coverage: entries.map((x) => x.coverage).join("\n"),
        patterns: entries.map((x) => x.patterns).join("\n\n"),
        sections: entries.flatMap((x) => x.sections),
        quiz: entries.flatMap((x) => x.quiz),
      };
    } else {
      const owner = user.id;
      const metadata = ai({ mode: "Duration", url }).catch(() => null);
      if (focus === 0 && !resume) {
        busy = "Detecting YouTube duration…";
        render();
        try {
          duration = await Promise.any([
            playerDuration(url),
            metadata.then((r) => {
              if (!r.duration) throw Error();
              return r.duration;
            }),
          ]);
          if (!chapters.length) {
            const meta = await Promise.race([
              metadata.catch(() => null),
              new Promise((resolve) => setTimeout(() => resolve(null), 2000)),
            ]);
            chapters = meta?.chapters || [];
          }
        } catch (error) {
          if (!duration)
            throw Error(
              "Automatic duration unavailable. Enter the full YouTube duration in HH:MM:SS and retry.",
            );
        }
        if (!Number.isInteger(duration) || duration <= 0 || duration > 86400)
          throw Error(
            "Could not verify the duration. Please reload and retry.",
          );
      }
      if (focus === 0) {
        const bytes = new TextEncoder().encode(
          JSON.stringify([
            "lecture-v1",
            url,
            duration,
            context,
            ...(chapters.length ? [chapters] : []),
          ]),
        );
        progress = await checkpoint(bytes, owner, "lecture", context);
      }
      if (focus === 0 && chapters.some((c) => c.start >= duration))
        throw Error("Chapter timestamp exceeds the lecture duration.");
      const active = {
        owner,
        url,
        duration,
        chapters,
        held,
        profile: JSON.stringify(context),
      };
      if (progress) rememberLecture(active);
      const cache = progress?.entries || [];
      const generatePart = async (clip, range, i, count) => {
        if (user?.id !== owner) throw Error("Sign in again.");
        if (cache[i - 1]) return cache[i - 1];
        if (progress) rememberLecture(active);
        const label = "Lecture " + i + "/" + count + " · " + range;
        videoPanel?.section(i, count);
        busy = label;
        render();
        const expected = clip
          ? chapters.filter((c) => c.start >= clip.start && c.start < clip.end)
          : [];
        let result =
          (progress?.pending?.part === i ? progress.pending.draft : null) ??
          (await pdfAi({
            mode: modes[focus],
            url,
            clip,
            fast: !!clip,
            context: { ...context, label, chapters: expected },
          }));
        if (progress)
          persisted = await progress.write(cache, cache.length, {
            part: i,
            draft: result,
          });
        if (!clip || !result.mapped) {
          videoPanel?.section(i, count, true);
          busy =
            label +
            " · " +
            (isHindi(context.language)
              ? "छूटे हुए विषय और उदाहरण जाँचे जा रहे हैं…"
              : "Checking the lecture for missed topics and examples…");
          render();
          try {
            const review = await reviewIntervals(clip, (interval) => {
              const checkLabel =
                interval === clip
                  ? label
                  : label +
                    " · Checking " +
                    interval.start +
                    "–" +
                    interval.end +
                    " s";
              if (interval !== clip) {
                busy = checkLabel;
                render();
              }
              return pdfAi({
                clip: interval,
                mode: "Lecture review",
                url,
                context: {
                  label: checkLabel,
                  requiredChapters: missingChapters(
                    expected,
                    result.sections,
                  ).filter(
                    (c) => c.start >= interval.start && c.start < interval.end,
                  ),
                  language: context.language,
                  focus: modes[focus],
                  outline: result.sections
                    .map((s) => [s.source, s.topic, s.detail.slice(0, 450)])
                    .map((x) => x.join(" • "))
                    .join("\n")
                    .slice(0, 42000),
                },
              });
            });
            result = mergeLecture(result, review);
          } catch (error) {
            if (clip)
              throw Error(
                label +
                  " review failed. " +
                  error.message +
                  " Retry in this tab to resume.",
              );
            result.coverage =
              (isHindi(context.language)
                ? "दूसरी जाँच पूरी नहीं हुई। मूल वीडियो से मिलान करें।"
                : "Second review unavailable. Verify the notes against the video.") +
              "\n" +
              result.coverage;
          }
        }
        if (user?.id !== owner) throw Error("Sign in again.");
        let missing = missingChapters(expected, result.sections);
        if (missing.length) {
          videoPanel?.section(i, count, true);
          busy = label + " · Checking " + missing.length + " chapter(s)…";
          render();
          const repaired = await pdfAi({
            mode: "Chapter repair",
            url,
            clip,
            context: { label, language: context.language, chapters: missing },
          });
          // Let a longer verified explanation replace an earlier short entry.
          const replaced = new Set(
            repaired.sections.map((s) => s.source + s.topic),
          );
          result = mergeLecture(
            {
              ...result,
              sections: result.sections.filter(
                (s) =>
                  s.detail.trim().length >= 80 ||
                  !replaced.has(s.source + s.topic),
              ),
            },
            repaired,
          );
          missing = missingChapters(expected, result.sections);
          if (user?.id !== owner) throw Error("Sign in again.");
        }
        if (missing.length)
          throw Error(
            "Unverified chapters: " + missing.map((c) => c.title).join(", "),
          );
        cache.push(result);
        if (progress) persisted = await progress.write(cache, cache.length);
        return result;
      };
      result =
        focus === 0
          ? await assembleLecture(duration, generatePart)
          : await generatePart(undefined, "Full video", 1, 1);

      if (focus === 0) {
        const hi = isHindi(context.language);
        result.coverage =
          (chapters.length
            ? (hi
                ? "शीर्षक और विवरण मिले: "
                : "Chapter headings with explanations: ") +
              chapters.length +
              "/" +
              chapters.length
            : hi
              ? "अध्याय सूची उपलब्ध नहीं थी। समय खंडों की जाँच की गई।"
              : "No chapter list available. Checked time intervals only.") +
          "\n" +
          result.coverage;
      }
      const meta = await metadata;
      result.videoUrl = url;
      result.uploadDate = dateOnly(meta?.uploadDate);
      result.publishedDate = dateOnly(meta?.publishedDate);
      exportNotes = focus === 0;
    }
    result.classDate = held;
    result.date = day();
    result.language = context.language;
    data.packs.unshift(result);
    contextPack = -1;
    pack = q = 0;
    answers = [];
    drill = null;
    savedOnly = false;
    reviewing = false;
    tab = focus;
    classDateText = "";
    durationText = "";
    chapterText = "";
    source = "";
    file = null;
    save();
    if (progress) {
      const finished = progress;
      progress = null;
      saving
        .then(async () => {
          if (!conflict) await finished.clear();
        })
        .finally(() => finished.close());
    }
    page = 5;
    window.scrollTo(0, 0);
  } catch (err) {
    sourceError =
      err.message +
      (!input && progress
        ? persisted
          ? " Retry with the same video and settings on this device to resume saved clips within seven days."
          : " Keep this tab open and retry to resume."
        : "") +
      (pendingReview
        ? " " +
          pendingReview +
          " draft " +
          (persisted
            ? "saved on this device for seven days. Select the same PDF and settings"
            : "held in memory. Keep this tab open") +
          " and press Generate to resume the review."
        : completed
          ? persisted
            ? " Pages 1–" +
              completed +
              " saved on this device for seven days. Select the same file, format and language and press Generate to resume."
            : " Pages 1–" +
              completed +
              " are in memory. Keep this tab open and press Generate to resume."
          : "");
    if (page !== 0) toast(sourceError);
  } finally {
    if (!input && focus === 0) rememberLecture(null);
    progress?.close();
    await reader?.close().catch(() => {});
    busy = "";
    render();
    const autoButton =
      exportNotes &&
      page === 5 &&
      tab === 0 &&
      !exporting &&
      document.querySelector('.reader-title [data-a="download"]');
    if (autoButton) autoButton.click();
    videoPanel?.finish();
    videoPanel = undefined;
  }
}
async function auditPdf(input, p) {
  if (busy || !p || !user) return;
  const hi = isHindi(p.language);
  if (
    input.name !== (p.pdfName || p.title) ||
    (p.pdfSize && input.size !== p.pdfSize)
  )
    return toast(
      hi ? "मूल PDF चुनें।" : "Select the original PDF: " + (p.pdfName || p.title),
    );
  if (input.size > 100 * 1024 * 1024)
    return toast("Please use a PDF up to 100 MB.");
  if (
    !confirm(
      hi
        ? "मूल PDF और नोट्स Gemini को भेजें? हर भाग का एक AI अनुरोध लगेगा।"
        : "Send the original PDF and saved notes to Gemini? Uses one review request per batch.",
    )
  )
    return;
  busy = hi ? "PDF पढ़ी जा रही है…" : "Reading your PDF…";
  let reader;
  try {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(await input.arrayBuffer());
    const n = doc.getPageCount();
    reader = await pdfReader(input).catch(() => null);
    const added = [],
      reports = [];
    for (let start = 0; start < n;) {
      const batch = await pdfBatch(doc, reader, PDFDocument, start, n);
      // Older packs have no batch boundaries. Prefer sections citing this range.
      const relevant = p.sections.filter((s) => {
        const range = s.source.match(/(\d+)(?:\s*[–-]\s*(\d+))?/);
        return (
          !range || (+range[1] <= batch.end && +(range[2] || range[1]) > start)
        );
      });
      const review = await reviewBatch(
        batch,
        relevant.length ? relevant : p.sections,
        p.language,
      );
      added.push(...review.added);
      reports.push(batch.label + " · " + review.audit);
      start = batch.end;
    }
    p.supplementCount = added.length;
    p.sections.push(...added);
    p.pdfAudit =
      (hi ? "नए विषय" : "Supplementary topics") + " · " + added.length + ".";
    p.coverage += "\n" + reports.join("\n");
    save();
  } catch (e) {
    toast(e.message);
  } finally {
    await reader?.close().catch(() => {});
    busy = "";
    render();
  }
}
async function chat(message) {
  if (!user) return signIn();
  if (busy || !message.trim()) return;
  const p = data.packs[contextPack];
  const context = {
    ...data.profile,
    today: data.tasks.filter((t) => t.date === day()),
    results: data.scores
      .slice(0, 3)
      .map((s) => ({ ...s, missed: s.missed.slice(0, 2) })),
    history: data.history
      .slice(-8)
      .map((m) => ({ ...m, text: m.text.slice(0, 1400) })),
    notes: p ? JSON.stringify(p.sections).slice(0, 36000) : null,
  };
  busy = "Tutor is thinking…";
  render();
  try {
    const { text } = await ai({ mode: "Tutor", message, context });
    data.history.push(
      { role: "student", text: message },
      { role: "tutor", text },
    );
    data.history = data.history.slice(-60);
    save();
  } finally {
    busy = "";
    render();
  }
}
document.addEventListener("input", (e) => {
  if (e.target.id === "find")
    $("#results").innerHTML = packs(
      undefined,
      e.target.value.trim().toLowerCase(),
    );
  if (e.target.id === "url") {
    if (video(source) !== video(e.target.value)) {
      durationText = "";
      chapterText = "";
      if ($("#chapters")) $("#chapters").value = "";
      if ($("#duration")) $("#duration").value = "";
    }
    source = e.target.value;
  }
  if (e.target.id === "chapters") chapterText = e.target.value;
  if (e.target.id === "lectureDay") classDateText = e.target.value;
  if (e.target.id === "duration") durationText = e.target.value;
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.id === "auditFile" && el.files[0]) {
    const input = el.files[0];
    return auditPdf(input, data.packs[pack]);
  }
  if (el.id === "revealPassword") {
    for (const field of el.form.querySelectorAll(
      '[name="password"],[name="confirm"]',
    ))
      field.type = el.checked ? "text" : "password";
  }
  if (el.id === "mode") mode = el.selectedIndex;
  if (el.id === "context") contextPack = Number(el.value);
  if (el.id === "file") {
    sourceError = "";
    file = el.files[0];
    render();
  }
  if (el.id === "day" && el.value) {
    selectedDay = el.value;
    render();
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const params = Object.fromEntries(new FormData(e.target));
  try {
    switch (e.target.id) {
      case "pdf-source": {
        const p = data.packs[pack];
        const url = video(params.url);
        if (params.url && !url) throw Error("Enter a valid YouTube link.");
        if (params.upload && !url)
          throw Error("Add the YouTube link for this upload date.");
        const old = sourceOverrides.get(p) || p;
        const same = video(old.videoUrl) === url;
        const meta =
          url && !params.upload && !same && user
            ? await ai({ mode: "Duration", url }).catch(() => null)
            : null;
        sourceOverrides.set(p, {
          videoUrl: url,
          classDate: dateOnly(params.held),
          uploadDate: dateOnly(params.upload || meta?.uploadDate),
          publishedDate: dateOnly(
            same ? old.publishedDate : meta?.publishedDate,
          ),
        });
        render();
        toast("PDF source updated for this session.");
        break;
      }
      case "create":
        await generate();
        break;
      case "chat":
        await chat(params.message);
        break;
      case "profile": {
        Object.keys(params).forEach((k) => (params[k] = params[k].trim()));
        if (!params.name || !params.exam || !params.language)
          throw Error("Complete your profile.");
        params.subjects = params.subjects.replace(/\r?\n/g, ", ");
        params.minutes = Number(params.minutes);
        data.tasks = replan(params, data.tasks);
        if (!user) data.customName = true;
        data.profile = params;
        updateLanguage(params.language);
        save();
        selectedDay = day();
        go(2);
        break;
      }
      case "password":
      case "email": {
        const form = e.target,
          submit = form.querySelector(
            'button[type="submit"],button:not([type])',
          );
        if (submit.disabled) return;
        const mode = form.dataset.mode || "password";
        if (
          (mode === "password" || mode === "signup") &&
          params.password !== params.confirm
        )
          throw Error("The passwords do not match.");
        const email = params.email?.trim();
        const password = params.password;
        submit.disabled = true;
        form.setAttribute("aria-busy", "true");
        const original = submit.textContent;
        submit.textContent = "Please wait…";
        try {
          let result;
          if (mode === "login")
            result = await db.auth.signInWithPassword({ email, password });
          else if (mode === "signup")
            result = await db.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: location.origin },
            });
          else if (mode === "magic")
            result = await db.auth.signInWithOtp({
              email,
              options: {
                emailRedirectTo: location.origin,
                shouldCreateUser: false,
              },
            });
          else result = await db.auth.updateUser({ password });
          if (!form.isConnected || !dialog.open) return;
          if (result.error) {
            const code = result.error.code;
            if (
              (mode === "signup" || mode === "magic") &&
              result.error.status >= 500
            )
              throw Error(
                "We couldn’t send your email. Please try again later. If you already verified your account, use your password to sign in.",
              );
            if (code === "invalid_credentials")
              throw Error(
                "Check your email and password. Include any +tag used when you registered. Use your study account password, not your email password.",
              );
            if (code === "email_not_confirmed")
              throw Error(
                "Verify your email before signing in. Check your inbox for the confirmation link.",
              );
            if (result.error.status === 429)
              throw Error(
                "Too many attempts. Please wait before trying again.",
              );
            if (
              code === "email_address_not_authorized" ||
              code === "email_address_invalid"
            )
              throw Error(
                "Email delivery is restricted for this address. Check the address or contact support.",
              );
            throw result.error;
          }
          if (mode === "password") {
            form.reset();
            dialog.close();
            toast("Password saved. You can now sign in directly.");
          } else if (
            mode === "magic" ||
            (mode === "signup" && !result.data.session)
          ) {
            modal(
              "<h2>Check your inbox</h2><p>" +
                (mode === "magic"
                  ? "If your account is eligible, open the sign-in link, then choose Set password in the menu."
                  : "Open your confirmation link to verify your email. If you already have an account, sign in instead.") +
                "</p>" +
                btn("login", "Back to sign in", "primary wide"),
            );
          }
        } catch (err) {
          if (form.isConnected && dialog.open) throw err;
        } finally {
          submit.disabled = false;
          submit.textContent = original;
          form.removeAttribute("aria-busy");
        }
        break;
      }
    }
  } catch (err) {
    if (e.target.id === "chat" && $("#chat"))
      $("#chat").elements.message.value = params.message;
    if (dialog.open) {
      dialog.querySelector(".err")?.remove();
      dialog.insertAdjacentHTML(
        "beforeend",
        '<p role="alert" class="err">' + esc(err.message) + "</p>",
      );
      dialog.scrollTop = dialog.scrollHeight;
    } else toast(err.message);
  }
});
function toggleMenu(open) {
  document.body.classList.toggle("open", open);
  $(".menu")?.setAttribute("aria-expanded", String(open));
  for (const element of document.querySelectorAll(
    ".content,.dock,header button:not(.menu)",
  ))
    element.inert = open;
  if (open) {
    $("aside").scrollTop = 0;
    $("aside button")?.focus({ preventScroll: true });
  }
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("open")) {
    toggleMenu(false);
    $(".menu")?.focus({ preventScroll: true });
  }
});
matchMedia("(max-width: 960px)").addEventListener("change", () =>
  toggleMenu(false),
);
document.addEventListener("click", async (e) => {
  const a = e.target.closest("[data-a]")?.dataset.a;
  if (!a) return;
  if (a !== "menu" && !["timer", "reset"].includes(a)) toggleMenu(false);
  if (busy && ["del", "clear", "logout"].some((k) => a.startsWith(k)))
    return toast("Wait for the current request to finish.");
  const i = Number(a.match(/\d+$/)?.[0]);
  switch (a.replace(/\d+$/, "")) {
    case "lang": {
      if (busy) return;
      const draft = $("#chat input")?.value;
      updateLanguage(i ? "Hindi" : "English");
      if (!user || version) save();
      render();
      if (draft) $("#chat input").value = draft;
      return;
    }
    case "nav":
      return go(i);
    case "menu":
      toggleMenu(!document.body.classList.contains("open"));
      return;
    case "password":
      return setPassword();
    case "magic":
    case "signup":
    case "login":
      return signIn(a);
    case "google": {
      const { error } = await db.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin },
      });
      if (error) {
        dialog.close();
        toast(error.message);
      }
      return;
    }
    case "logout":
      await saving;
      await db.auth.signOut();
      location.replace(location.origin);
      return;
    case "close":
      return dialog.close();
    case "settings":
      return settings();
    case "pdf":
      sourceError = "";
      pdf = true;
      break;
    case "video":
      sourceError = "";
      pdf = false;
      break;
    case "quick":
      return i === 3 ? go(4) : pick([1, 4, 3][i]);
    case "tool":
      if (i === 3) return pick(3);
      mode = i;
      pdf = i === 2;
      go(0);
      $("#url")?.focus();
      return;
    case "task":
      if (data.tasks[i].date > day())
        return toast("This session is scheduled for a future day.");
      data.tasks[i].done = !data.tasks[i].done;
      save();
      break;
    case "type":
      data.largeType = !data.largeType;
      $(".document").classList.toggle("large-type", data.largeType);
      $(".type-toggle").setAttribute("aria-pressed", String(data.largeType));
      save();
      return;
    case "review":
      return openDue();
    case "rate": {
      const item = data.packs[pack].sections[q];
      if (item.review?.due > day()) return;
      item.review = rateCard(item, i === 1);
      save();
      if (reviewing) return openDue();
      toast(
        (isHindi(data.profile.language) ? "अगला रिवीजन · " : "Next review · ") +
          shortDate(item.review.due),
      );
      q = (q + 1) % data.packs[pack].sections.length;
      break;
    }
    case "pack":
    case "choose":
      reviewing = false;
      tab = a.startsWith("choose") ? Number($("dialog h2").dataset.tab) : 0;
      pack = i;
      drill = null;
      savedOnly = false;
      q = 0;
      answers = [];
      return go(5);
    case "star": {
      const section = data.packs[pack].sections[i];
      section.starred = !section.starred;
      if (!data.packs[pack].sections.some((s) => s.starred)) savedOnly = false;
      save();
      break;
    }
    case "saved":
      savedOnly = !savedOnly;
      break;
    case "retry":
      drill = (drill || data.packs[pack].quiz).filter(
        (v, j) => v.answer !== answers[j],
      );
      answers = [];
      q = 0;
      break;
    case "tab":
      reviewing = false;
      drill = null;
      if (i >= 2) savedOnly = false;
      tab = i;
      q = 0;
      answers = [];
      break;
    case "next":
      q = (q + 1) % data.packs[pack].sections.length;
      break;
    case "answer": {
      const p = data.packs[pack];
      answers.push(i);
      q++;

      const list = drill || p.quiz;
      if (q === list.length) {
        const missed = list
          .filter((v, j) => v.answer !== answers[j])
          .map((v) => v.question);
        data.scores.unshift({
          title: p.title + (drill ? " · Retry" : ""),
          date: day(),
          missed,
          score: q - missed.length,
          total: q,
        });
        save();
      }
      break;
    }
    case "ask":
      contextPack = pack;
      return go(4);
    case "clear":
      if (confirm("Clear conversation?")) {
        data.history = [];
        save();
      }
      break;
    case "del":
      if (confirm("Delete this pack? Quiz history will be kept.")) {
        data.packs.splice(i, 1);
        contextPack = -1;
        save();
      }
      break;
    case "audit":
      return $("#auditFile")?.click();
    case "download": {
      if (exporting) return toast("PDF generation in progress…");
      const sheet = $(".sheet"),
        button = e.target.closest("button"),
        old = button.innerHTML;
      const hi = sheet.lang === "hi";
      const panel = !busy && videoPanel ? videoPanel : creation(hi, false);
      if (panel === videoPanel) videoPanel = undefined;
      panel.page();
      exporting = button.disabled = true;
      button.textContent = hi ? "बन रहा है…" : "Preparing…";
      try {
        const [{ download }] = await Promise.all([
          import("./download.js"),
          mathReady,
        ]);
        if (!sheet.isConnected) return;
        const link = await download(
          sheet.cloneNode(true),
          $(".sheet-title").textContent +
            " - " +
            $(".sheet-kind").textContent.split("/")[0],
          (n, total) => {
            panel.page(n, total);
            button.textContent = "PDF · " + n + " / " + total;
          },
        );
        if (button.isConnected) {
          link.className = "manual-save";
          link.textContent = hi
            ? "PDF तैयार है · फिर से सहेजें"
            : "PDF ready · Save again";
          $(".manual-save")?.remove();
          $(".reader-title").after(link);
        } else toast(hi ? "PDF तैयार है" : "PDF ready");
      } catch (err) {
        console.error(err);
        toast(
          hi
            ? "PDF नहीं बन पाया। फिर प्रयास करें।"
            : "Couldn’t create PDF. Please try again.",
        );
      } finally {
        panel.finish();
        exporting = button.disabled = false;
        button.innerHTML = old;
      }
      return;
    }
    case "timer":
      if (timer) {
        clearInterval(timer);
        timer = null;
      } else {
        until = Date.now() + remaining * 1000;
        timer = setInterval(() => {
          remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
          clock();
          if (!remaining) {
            reset();
            toast("Focus session complete. Mark your task done!");
          }
        }, 500);
      }
      return refreshTimer();
    case "reset":
      return reset();
    default:
      if (a.startsWith("date")) {
        selectedDay = a.slice(4);
        window.scrollTo(0, 0);
      }
  }
  render();
  if (/^(answer|retry|next|tab|saved)/.test(a)) {
    const target = /^(answer|retry)/.test(a)
      ? $(".document h3")
      : a === "next"
        ? $(".document details")
        : $(".tools");
    if (
      target &&
      (target.getBoundingClientRect().top < (innerWidth <= 960 ? 74 : 8) ||
        (/^(answer|retry|next)/.test(a) &&
          target.getBoundingClientRect().bottom > innerHeight - 100))
    )
      target.scrollIntoView({ block: "start" });
  }
});
boot().catch(
  () =>
    (app.textContent =
      "Unable to open your workspace. Check Supabase configuration, storage permissions and network, then reload."),
);
