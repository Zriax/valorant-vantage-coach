# THE COACH — Implementation Plan

Your Personal Valorant Performance Coach. Interface in Brazilian Portuguese, built so other languages can be added later.

Approving this plan starts the build immediately. All five stages are built in one continuous run, each one tested before the next begins, with no further approval needed between stages. The backend (Lovable Cloud) is already switched on and the empty app is in place.

## 1. What gets built

A multi-user web app where each player has a private account and can:

- Register, sign in, recover a password and complete a 7-step onboarding.
- Record matches by hand, or import them from CSV / JSON files with a preview.
- See a dashboard and performance charts calculated only from their own saved records.
- Request an AI Analyst report grounded in their saved statistics.
- Talk to an AI Coach that knows their profile, reports, matches and training history.
- Create training plans, run timed sessions and follow a weekly calendar.
- Upload gameplay recordings privately, link them to a match and add timestamped notes.

## 2. Decisions I am making (tell me if any should change)

| Topic | Choice | Why |
| --- | --- | --- |
| Backend | Lovable Cloud (PostgreSQL, sign-in, private file storage; it runs on Supabase) | Matches the requested stack without you managing a separate account |
| AI provider | Lovable AI Gateway, called only from the server | Real model, no key in the browser, no key for you to supply |
| Sign-in | Email and password, with email confirmation before first sign-in | Safest default for a public product |
| Recording size limit | 500 MB per file, MP4 / WebM / MOV | Full matches at high bitrate exceed this; the limit can be raised up to 5 GB |
| Tracker.gg | Link to the public profile, manual entry, file import | No scraping and no undocumented endpoints, as you required |
| Riot API | Present in code as a disabled module, shown as "not available" in settings | Needs Riot production approval and Riot Sign On consent |
| Server code | Server functions inside the app instead of separate Edge Functions | Same guarantee (keys never reach the browser), simpler to test |

## 3. Screens and routes

```text
Public
  /                    landing page
  /auth                sign in / register
  /forgot-password     request reset email
  /reset-password      set new password

Signed-in only
  /onboarding          7-step player setup
  /app/dashboard       overview, charts, date range
  /app/performance     trends, per-map and per-agent breakdowns, Tracker.gg snapshots
  /app/matches         list, filters, sort, create / edit / delete, import
  /app/analyst         generate and read analysis reports
  /app/coach           conversations with the AI Coach
  /app/training        plans, weekly calendar, session history
  /app/training/session/$id   live session with timer
  /app/vod             uploads, list, review history
  /app/vod/$id         player, timestamps, notes
  /app/settings        profile, Riot ID, data sources, account
```

Shared pieces: sidebar layout (drawer on mobile), stat card, chart card, empty state, error state, confirm dialog, data table, form fields, rank and agent pickers, date-range picker.

## 4. Sign-in flow

```text
Register -> confirm email -> sign in -> onboarding incomplete? -> /onboarding -> /app/dashboard
                                         onboarding complete?   -> /app/dashboard
Forgot password -> email link -> /reset-password -> sign in
Any /app page while signed out -> /auth
```

Onboarding collects: Riot ID (Name#TAG, format-checked), region, current rank (optional), main agent, preferred role (Duelist, Initiator, Controller, Sentinel), main goal, competitive experience. The Riot ID is stored and displayed as "not verified". No Riot password, code or cookie is ever requested.

## 5. Data model

```text
profiles (1 per user)
  └─ player_accounts      Riot ID, region, rank + rank source, agents, role, goal, experience, verified=false
       ├─ matches               date, map, agent, role, mode, result, K, D, A, HS%, ACS, ADR, notes, source, import batch
       ├─ performance_snapshots career-level numbers typed in from Tracker.gg, dated
       ├─ import_batches        file name, type, rows accepted / rejected
       ├─ ai_reports            structured analysis, data window, match count, model
       ├─ coach_conversations ─ coach_messages
       ├─ training_plans ─ training_exercises
       ├─ training_sessions ─ session_exercise_progress   status, pauses, elapsed time, notes
       └─ vod_reviews ─ vod_timestamps                    file path, match link, notes, analysis status
agent_statistics, map_statistics   calculated from matches, never typed separately
```

Rules:

- Every table has created and updated timestamps and belongs to one user.
- Row Level Security on every table: a player can read and change only their own rows.
- K/D is calculated by the database from kills and deaths; with zero deaths it equals kills.
- Match-level numbers (matches) and career-level numbers (performance_snapshots) are stored and labelled separately and are never averaged together.
- Recordings sit in a private storage bucket, one folder per user, opened only through short-lived signed links.

## 6. AI design

AI Analyst
- The server reads the player's saved matches, calculates the aggregates in code (averages, variance, recent-versus-earlier trend, per-map and per-agent splits) and sends those numbers to the model.
- The model returns structured JSON: summary, strengths, weaknesses, trends, three priorities, next steps. Every item is tagged as measured fact, statistical observation, AI interpretation or recommendation, and the screen shows that tag.
- Minimum-data rules are enforced in code: with too few matches overall, or per map or agent, the report states the limitation instead of a conclusion.
- Each report is saved with the data window and match count it was based on.

AI Coach
- Streaming chat, saved per conversation.
- Each reply receives the profile, latest analyst report, recent matches and training history, and is told it has nothing beyond that.
- Can propose a training plan that the player saves with one click. Plans are capped to a reasonable weekly volume.

If the AI service is unavailable or out of credits, both screens show a clear configuration or error state. No canned answers.

## 7. Import

CSV and JSON, parsed in the browser, validated again on the server before saving.

```text
Choose file -> check type and size -> check required columns -> validate each row
 -> preview (valid, invalid with the failing field named, duplicates) -> confirm -> save
```

A duplicate is the same date, map, agent, result and K / D / A as an existing match or another row in the file. A downloadable template is provided for each format.

## 8. Stages

Stage 1 — Foundation
- Design system: #090811 background, charcoal panels, #9565FF accent, fine borders, restrained glow, Lucide icons.
- Database tables and access rules, sign-in, password recovery, onboarding, sidebar, working dashboard with empty states.
- Tested: registration, sign-in and sign-out, onboarding, persistence, mobile navigation.

Stage 2 — Player data
- Match history with filters and sorting, Riot ID and Tracker.gg section, manual snapshots, CSV / JSON import, performance charts.
- Tested: match create, edit, delete, dashboard calculations, both imports.

Stage 3 — Intelligence
- AI Analyst reports, AI Coach chat, recommendations on the dashboard.
- Tested: real requests to the model, insufficient-data behaviour, unavailable-service state.

Stage 4 — Training and VOD
- Plans, live sessions with pause and resume, weekly calendar, progress comparison, private uploads, timestamps, review history.
- Tested: full session completion, upload and playback.

Stage 5 — Hardening
- Security scan, data-isolation test with two separate accounts, responsive pass, performance, publish preparation.

## 9. Limitations to know

- Tracker.gg offers no public Valorant data feed, so statistics arrive only by manual entry or file import.
- Riot integration stays switched off. No rank, match or account data is fetched automatically.
- No automatic recognition of gameplay events in recordings. The analysis status field and a separate processing entry point are prepared; the status stays "not analysed" until a real pipeline exists.
- Large recordings upload slowly from a browser, and stored video counts toward your storage usage.
- AI replies consume workspace AI credits per request.
- Confirmation and reset emails use the default sender until you set up your own email domain.
- No rank prediction, alternative MMR, opponent lookup or live overlay will be built. The product makes no claim of Riot affiliation and carries the standard disclaimer.

## Technical details

- Stack: TanStack Start (React, TypeScript), Tailwind CSS, Recharts, Lovable Cloud.
- Validation with Zod, shared between forms and server functions.
- Server functions for AI, import commit and signed video links; all verify the signed-in user.
- agent_statistics and map_statistics are database views that respect the caller's access rules, so they cannot drift from matches.
- Storage policies restrict each object path to the folder named after the owner's user id.
- AI calls use the Lovable AI Gateway SDK with a strict JSON schema for analyst output and streaming for the coach.
- Interface text lives in a pt-BR dictionary keyed by message id, ready for more locales.
- Unit tests cover K/D with zero deaths, averages, trend calculation, duplicate detection and import validation.
- Data-source layer: one interface with three implementations (manual, file import, Riot disabled).

## Optional ideas (not included unless you ask)

- Google sign-in.
- Report export to PDF.
- Email reminders for planned training days.
