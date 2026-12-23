# Unique Exam Tricks

A personal exam workspace for students. Build a daily plan from an exam date, available minutes, subjects and a weak topic. Turn a public YouTube lesson or a PDF into a study pack. Review the source references, practise with flashcards and MCQs, then bring missed questions to the tutor.

Students can switch between English and हिंदी on the dashboard or in the tutor. The choice applies to new study packs and tutor responses. Saved packs keep their original language. On phones, use the bottom navigation for the five main views and the menu for the timer and preferences.

## Try the demo
 
The ZIP includes a prebuilt demo in `dist`. From the extracted project folder, run `python -m http.server 8765 --bind 127.0.0.1 -d dist` and visit http://127.0.0.1:8765. On Windows you can use `py` in place of `python`. Rebuild after configuring hosted services.

Use Node 24. Run `npm ci`, then `npm run dev`. No credentials are required for the demo. Open **Practice test** and select the included electrostatics lesson. Complete a quiz, check **Progress**, then open **My library → Electrostatics essentials → Notes → Download PDF**.

The demo contains fictional activity and stores changes on this browser. A real account starts separately. Generation and chat require a verified account and the server endpoint.

## Connect the services

1. Create a Supabase project. Open its SQL editor and run [schema.sql](schema.sql) once on a fresh database. This creates per-user workspaces, row policies and a usage counter. Existing deployments can run [remove_daily_cap.sql](remove_daily_cap.sql) to keep counting past 40 requests.
2. Enable email magic links and Google in Supabase Auth. Configure a Google OAuth web client with the callback URL shown by Supabase. Put its client ID and secret in the Supabase Google provider settings. Set the Supabase site URL and allow the exact app origins for redirects, including local development if needed. Use a production mail provider before opening registration.
3. Create a Gemini API key. Configure the variables below using [.env.example](.env.example). Keep local values in an ignored .env.local. Use Vercel project environment settings for hosted values.

| Variable | Value |
| --- | --- |
| VITE_SUPABASE_URL | Supabase project URL |
| VITE_SUPABASE_ANON_KEY | Public anon or publishable key only |
| GEMINI_API_KEY | Private server key, never prefix with VITE_ |
| GEMINI_MODEL | Optional model override. Default is gemini-3.5-flash-lite. Must support generateContent, public YouTube URIs, PDFs and JSON output. |

4. For the full local stack, use `npx vercel dev` with Vite as the framework. Plain Vite serves only the UI. For hosting, import this repository in Vercel, select Vite, use the repository root, build with `npm run build` and serve `dist`. The /api/study function needs a plan supporting the duration in vercel.json. Set environment values before building. Update the Supabase redirect list to match the final domain.
5. Before public access, test both sign-in methods with separate accounts, cross-account isolation, a known short public lesson, a scanned paper, PDF downloads, chat, refresh and logout. Compare notes against a human checklist for the source. Set provider budgets, anti-abuse controls and privacy/retention policies appropriate to your students.

## How it works

- Each PDF is split in the browser into batches of up to 12 pages (normally up to nine detected numbered questions per batch, keeping each page intact), reduced further for large scans. Up to 100 MiB per file, with no fixed page-count cutoff, up to 3.5 million base64 characters per request. Oversized single scans are rendered at reduced resolution. Locked or unreadable files require a readable copy. Page ranges stay visible. Completed batches are checkpointed on this device in IndexedDB. Re-select the same PDF with the same account, exam, mode and language and press Generate to resume. Checkpoints clear on successful sync and expire after seven days, with expired records removed on the next upload. If persistent storage is unavailable, keep the tab open. Combine past papers in one PDF to compare them. Later batches get short excerpts of prior analysis.
- A public YouTube URL goes directly to Gemini for generation and a second, separately metered review for missing concepts. If this review fails, the notes show a warning. Availability, context and output limits apply. Check for skipped segments and verify diagrams, citations and calculations. Coverage is model-reported. No automated process guarantees exhaustive notes or predicts an actual future paper.
- The server verifies the Supabase user and counts usage without enforcing a daily app limit. Monitor Gemini billing and provider quotas. Short Gemini rate limits and transient outages trigger up to two automatic retries with backoff per provider operation within one request. For a temporary service outage the browser can retry just the current PDF step up to three times after 15, 30 and 60 seconds, respecting longer provider delays up to two minutes. Longer waits and provider quotas can still pause generation. Long PDFs can consume several calls. The server checks completion and pack structure. Generated text renders as plain text. No raw files are kept in the workspace. Generation sends source material and preferences to Google. Chat includes study preferences, recent messages, results and up to 36,000 characters of selected sections. Use only material you can share.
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

The optional `node checks/live.mjs` check requires production-like environment variables and makes real Gemini requests with sample data. It simulates the user and metering calls, so it does not test a student session.

## Downloads and review

Select **Download PDF** on Notes, Revision, Exam questions, Flashcards or Practice test. Export happens locally. The button shows page progress. A temporary **Save again** link below the study pack title offers a second tap if the browser blocks automatic downloads. Some mobile browsers may open a PDF viewer or ask for a save location. The direct export renders page images to preserve equations and Hindi shaping, so the body text is not searchable. Browser printing remains available through the browser menu for selectable text.

Use **Save topic** in Notes or Revision, then **Saved** to review or export that subset. Library search matches pack titles and topic names. After a practice test, **Retry missed questions** creates a shorter drill with its own result. **Try again** starts the full test. Progress records both attempts. The daily bar tracks minutes from completed tasks.

With the production demo served as described above, run `python checks/download.py` for direct PDF downloads, mobile touch, math, bookmarks, search and retries. The tests use demo data only.

## Daily review and reading preferences

Open **Review now** on the dashboard to work through due and new flashcards across the library. Tap a topic to reveal the answer. **Again tomorrow** resets its interval to one day. **Got it** schedules reviews after 3, 7, 14 and eventually 30 days. Dates use the local calendar. Review timing and the **AA** large text preference are stored with the workspace. You can still browse individual packs without rating cards.

Use the local demo server described above to run `python checks/touch.py` with Playwright Chromium and WebKit. This exercises the Pixel 7 and iPhone 13 browser profiles, including a direct Hindi PDF download and navigating straight to the focus timer. These are emulation tests. Use `python checks/layout.py` for the wider responsive suite.


## Automatic PDF review

Choose a PDF and press **Generate** once. Each batch uses two AI requests, one to generate and one to check the draft against the same pages. Extra topics appear alongside the batch in Notes and exports. This applies to all formats and both languages. Gemini provider limits can pause long jobs. Drafts are checkpointed before review so resuming a failed review does not regenerate that batch. For older unreviewed packs, choose **Check for missed topics** in Notes and reselect the original file. Review can still miss material, especially on poor scans.
