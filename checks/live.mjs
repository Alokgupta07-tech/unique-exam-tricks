// Opt-in integration check. Uses synthetic content and up to four Gemini requests plus transient retries.
// Run only in a trusted environment with the deployment variables configured.
import handler from "../api/study.js";
import { PDFDocument } from "pdf-lib";
import { validPack } from "../src/core.js";
const {
  VITE_SUPABASE_URL: url,
  VITE_SUPABASE_ANON_KEY: apikey,
  GEMINI_API_KEY: key,
} = process.env;
if (!url || !apikey || !key) throw Error("Missing service configuration");
const settings = await fetch(url + "/auth/v1/settings", {
  headers: { apikey },
});
const providers = (await settings.json()).external;
console.log(
  "CHECK Supabase",
  settings.status,
  "email",
  !!providers?.email,
  "google",
  !!providers?.google,
);
const db = await fetch(url + "/rest/v1/workspaces?select=id&limit=0", {
  headers: { apikey },
});
console.log("CHECK anonymous workspace access", db.status);
const pdf = await PDFDocument.create();
pdf
  .addPage()
  .drawText(
    "Physics practice: Force equals mass times acceleration. F = ma.\nQ1: Find the force on a 2 kg mass accelerating at 3 m/s squared.\nQ2: Explain the difference between mass and force.",
    { size: 12, x: 38, y: 700 },
  );
const models = await fetch(
  "https://generativelanguage.googleapis.com/v1beta/models",
  { headers: { "x-goog-api-key": key } },
);
const catalog = await models.json();
console.log(
  "CHECK catalog",
  models.status,
  catalog.models
    ?.filter((m) => /^models\/gemini-[0-9.]+-flash(-lite)?$/.test(m.name))
    .map((m) => m.name)
    .join(","),
);
const real = globalThis.fetch;
// Simulate only the authenticated user and quota gate. All model calls are real.
globalThis.fetch = async (target, opts) => {
  const u = new URL(target);
  if (u.origin === new URL(url).origin && u.pathname === "/auth/v1/user")
    return Response.json({ id: "test", email_confirmed_at: "2026-01-01" });
  if (
    u.origin === new URL(url).origin &&
    u.pathname === "/rest/v1/rpc/take_credit"
  )
    return Response.json(true);
  if (u.origin !== "https://generativelanguage.googleapis.com")
    throw Error("Unexpected provider");
  const r = await real(target, opts);
  const payload = await r.clone().json();
  console.log(
    "CHECK Gemini HTTP",
    r.status,
    payload.error?.status || payload.candidates?.[0]?.finishReason,
  );
  if (payload.error) {
    const msg = payload.error.message || "";
    const reasons = [
      "API key",
      "not valid",
      "expired",
      "model",
      "not found",
      "not supported",
      "location",
      "billing",
      "quota",
      "limit",
      "JSON",
      "token",
      "permission",
      "disabled",
      "unregistered",
      "invalid",
      "auth",
      "access",
      "video",
      "YouTube",
      "URL",
      "format",
      "responseMimeType",
    ];
    console.log(
      "CHECK provider hints",
      reasons
        .filter((t) => msg.toLowerCase().includes(t.toLowerCase()))
        .join(","),
      payload.error.details
        ?.map((x) => x.reason)
        .filter((r) => /^[A-Z_]{3,60}$/.test(r))
        .join(","),
    );
  }
  return r;
};
let failures = 0;
for (const body of [
  { mode: "Tutor", message: "What is 7 times 8? Return only the number." },
  { mode: "Paper analysis", pdf: await pdf.saveAsBase64() },
  { mode: "Quick revision", pdf: await pdf.saveAsBase64() },
  {
    mode: "Detailed notes",
    url: "https://www.youtube.com/watch?v=WUvTyaaNkzM",
  },
]) {
  const res = {
    code: 200,
    setHeader() {},
    status(n) {
      this.code = n;
      return this;
    },
    json(result) {
      return result;
    },
  };
  const output = await handler(
    { method: "POST", body, headers: { authorization: "Bearer synthetic" } },
    res,
  );
  const pass =
    res.code === 200 &&
    (body.mode === "Tutor" ? output.text?.includes("56") : validPack(output));
  console.log(
    "CHECK",
    body.mode,
    res.code,
    pass ? "PASS" : "FAIL",
    output.error || "",
    output.sections?.length,
  );
  if (!pass) {
    failures++;
    if (body.mode === "Tutor") break;
  }
}
globalThis.fetch = real;
if (failures) process.exitCode = 1;
