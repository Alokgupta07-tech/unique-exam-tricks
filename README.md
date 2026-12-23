# Unique Exam Tricks

A personal exam workspace for students. Build a daily plan from an exam date, available minutes, subjects and a weak topic. Turn a public YouTube lesson or a PDF into a study pack. Review the source references, practise with flashcards and MCQs, then bring missed questions to the tutor.

Students can switch between English and हिंदी on the dashboard or in the tutor. The choice applies to new study packs and tutor responses. Saved packs keep their original language. On phones, use the bottom navigation for the five main views and the menu for the timer and preferences.

## Try the demo

Use Node 24. Run `npm ci`, then `npm run dev`. No credentials are required for the demo. Open **Practice test** and select the included electrostatics lesson. Complete a quiz, check **Progress**, then open **My library → Electrostatics essentials → Notes → Save PDF** and choose Save as PDF in your browser's print dialog.

The demo contains fictional activity and stores changes on this browser. A real account starts separately. Generation and chat require a verified account and the server endpoint.

## Connect the services

1. Create a Supabase project. Open its SQL editor and run [schema.sql](schema.sql) once on a fresh database. This creates per-user workspaces, row policies and a daily request meter.
2. Enable email magic links and Google in Supabase Auth. Configure a Google OAuth web client with the callback URL shown by Supabase. Put its client ID and secret in the Supabase Google provider settings. Set the Supabase site URL and allow the exact app origins for redirects, including local development if needed. Use a production mail provider before opening registration.
3. Create a Gemini API key. Configure the variables below using [.env.example](.env.example). Keep local values in an ignored .env.local. Use Vercel project environment settings for hosted values.

| Variable | Value |
| --- | --- |
| VITE_SUPABASE_URL | Supabase project URL |
| VITE_SUPABASE_ANON_KEY | Public anon or publishable key only |
| GEMINI_API_KEY | Private server key, never prefix with VITE_ |
| GEMINI_MODEL | Optional model override. Default is gemini-3.5-flash-lite. Must support generateContent, public YouTube URIs, PDFs and JSON output. |

4. For the full local stack, use `npx vercel dev` with Vite as the framework. Plain Vite serves only the UI. For hosting, import this repository in Vercel, select Vite, use the repository root, build with `npm run build` and serve `dist`. The /api/study function needs a plan supporting the duration in vercel.json. Set environment values before building. Update the Supabase redirect list to match the final domain.
5. Before public access, test both sign-in methods with separate accounts, cross-account isolation, a known short public lesson, a scanned paper, PDF printing, chat, refresh and logout. Compare notes against a human checklist for the source. Set provider budgets, anti-abuse controls and privacy/retention policies appropriate to your students.

## How it works

- Each PDF is split in the browser into batches of up to 12 pages, reduced further for large scans. Up to 20 MB and 120 pages per file, approximately 3 MB per encoded batch before base64. Locked files and oversized pages require a new copy. Page ranges stay visible. A failed batch stops generation without saving a partial pack. Combine past papers in one PDF to compare them. Later batches get short excerpts of prior analysis.
- A public YouTube URL goes directly to Gemini in one request. Availability, context and output limits apply. Check for skipped segments and verify diagrams, citations and calculations. Coverage is model-reported. No automated process guarantees exhaustive notes or predicts an actual future paper.
- The server verifies the Supabase user and charges one of 40 daily requests per AI call, including retries after provider errors. Long PDFs can consume several calls. The server checks completion and pack structure. Generated text renders as plain text. No raw files are kept in the workspace. Generation sends source material and preferences to Google. Chat includes study preferences, recent messages, results and up to 36,000 characters of selected sections. Use only material you can share.
- Accounts save a versioned JSON workspace in Supabase with a 4 MB limit. Concurrent or oversized saves display a warning. Export work before reloading. Avoid editing the same account in multiple tabs. The timer is for focus. Activity totals use the planned duration of sessions marked complete. Replanning preserves completed and historical work.
- Three.js renders the animated books and graduation cap on demand with a static fallback and reduced-motion support. The PDF parser also loads only when needed.

## Verification

Run `npm test`, `npm run test:db` and `npm run build`. The database check runs the migration in PGlite with simulated auth roles. The Node tests mock external services.

Optional Chromium checks require Python with Playwright and PyMuPDF plus a Playwright Chromium install or CHROMIUM_PATH. Run each server in a separate terminal, stopping the first before the second.

1. Serve the production demo with `python -m http.server 8765 -d dist`. Run `python checks/check.py` to check mobile through desktop widths, study flows and PDF text.
2. For simulated signed-in flows, build a disposable output using `VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=mock npm run build -- --outDir dist/mock` in a POSIX shell. Serve with `python -m http.server 8765 -d dist/mock` and run `python checks/auth.py` and `python checks/password.py`. Rebuild normally before hosting.

## Project map

- src/main.js handles navigation, sign-in, workspace sync, generation and practice.
- src/core.js contains scheduling, study metrics, URL normalization and pack validation.
- src/sample.js holds the demo. src/art.js and src/style.css handle visuals.
- api/study.js handles authentication, usage checks and Gemini requests.
- schema.sql and vercel.json configure persistence and hosting.

## Signing in

Existing email-link users can choose **Set password** in the signed-in sidebar. On mobile, open the menu first. New users can create a password and verify their address using the confirmation email. Enable custom SMTP for public signups and recovery. Keep email confirmation enabled. For recovery, use **Forgot password? Email me a link**, sign in and set a new password. Google appears only when enabled by Supabase. Never store passwords in the study workspace.

The optional `node checks/live.mjs` check requires production-like environment variables and makes real Gemini requests with sample data. It simulates the user and quota checks, so it does not test a student session.
