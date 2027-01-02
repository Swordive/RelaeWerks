# RelaeWerks

**From conversation to execution.** RelaeWerks turns a meeting into documentation and tracked work. A meeting is recorded, uploaded or hosted live, transcribed, split by speaker, matched to employees, analysed and summarised into Minutes of Meeting (MoM). Its action items become tasks that are emailed to the right people, acknowledged, reminded, escalated and optionally exported to Jira, Planner, Slack, Teams and calendars.

> **Design principle: the LLM extracts, the backend decides.** Raw model output never creates a task, assigns a person or sends an email. Every claim must cite transcript evidence, is checked a second time by an independent verifier, is validated in code against the employee directory, and can only be *downgraded* by later checks, never upgraded.

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Architecture](#architecture)
- [Technology](#technology)
- [Repository layout](#repository-layout)
- [First-time setup](#first-time-setup)
- [Starting and stopping](#starting-and-stopping)
- [One-command demo](#one-command-demo)
- [Configuration reference](#configuration-reference)
- [Provider setup](#provider-setup)
- [Roles and access](#roles-and-access)
- [Authentication and accounts](#authentication-and-accounts)
- [The processing pipeline](#the-processing-pipeline)
- [AI trust model](#ai-trust-model)
- [Tasks, delivery and follow-up](#tasks-delivery-and-follow-up)
- [Minutes approval and AI revision](#minutes-approval-and-ai-revision)
- [Native meeting rooms](#native-meeting-rooms)
- [Integrations](#integrations)
- [Privacy and security](#privacy-and-security)
- [Front end](#front-end)
- [API reference](#api-reference)
- [Background jobs](#background-jobs)
- [Testing](#testing)
- [Evaluation and measured results](#evaluation-and-measured-results)
- [Deployment](#deployment)
- [Operations](#operations)
- [Troubleshooting](#troubleshooting)
- [Known limits](#known-limits)
- [Documentation index](#documentation-index)
- [License](#license)

## Why it exists

Meetings produce decisions and commitments, and most of them are lost. Someone says "Rahul, please confirm the hardware delivery by Thursday", Rahul says "sure", and then:

- nobody writes minutes, or the minutes are late and subjective;
- the commitment lives only in people's memory, so it is forgotten or remembered differently;
- two people called Rahul exist, and the wrong one gets blamed;
- "someone should look into backup power" is mistaken for an assignment;
- a tentative idea ("I think we should delay testing") is recorded as a decision;
- follow-up depends on a manager remembering to chase.

Naive AI note-takers make this worse in one specific way: they present confident, fluent output that may contain invented owners, invented deadlines or decisions nobody made, and they act on it. For anything that sends email to real people and assigns work, a plausible-sounding hallucination is not acceptable.

RelaeWerks's goal is a meeting assistant that is **useful because it is conservative**: it only acts on what the transcript demonstrably supports, and it hands everything else to a human with the evidence attached.

## Features

### Capture a meeting
- Upload a recording (mp3, wav, m4a, mp4, ogg, flac, webm, aac; 500 MB and 6 hours by default).
- Record from the browser microphone, with reconnect and save.
- Upload one file per speaker, then confirm which file belongs to whom.
- Host it in a built-in video room, or start an instant room.
- Confirm participant consent, reschedule, edit participants, delete, or mark a meeting **do-not-process**.
- Download a calendar invite (`.ics`).

### Understand it
- Transcript with inline correction, undo and edit history.
- Speaker identification from introductions, consented voice profiles or per-speaker tracks.
- Decisions (six kinds), action items, open questions and topics, each tied to transcript evidence.
- Open tasks carried over from earlier meetings in the same project or with the same title.
- Flag a wrong task or decision, or submit a correction.

### Minutes
- PDF, DOCX and HTML, versioned, with approve and reject.
- AI revision after a rejection, limited to narrative text and backed by evidence.

### Tasks
- Create, edit, reassign, comment, flag for clarification, resolve and cancel.
- Assignment email with one-click acknowledgement.
- Filtered task list, drag-and-drop **task board**, and **My Day** on the dashboard.
- **Weekly review**: deadline horizon (7, 14 or 30 days), workload per person, gaps to fix, and a report you can copy or download.
- Reminders, daily digest, escalation and full history.
- Export to Jira or Planner; sync deadlines to Google or Outlook calendars.

### Find and follow up
- Full-text search and a plain-English **Ask** box.
- **Attention** queue ranking what needs action, with a suggested next step.
- **Analytics**: tasks by status, workload, email results, and whether meeting tasks get finished on time.
- In-app notifications.

### People and workspace
- **My team**: your manager chain, reports, peers, department and projects.
- Employee directory with CSV validation and import, departments (including a standard set), projects and members.
- 13 access roles, account enable and disable, permanent erasure.
- Organisation settings, audit log, email history, AI feedback summary, room health and integrations.
- Getting-started checklist for a new administrator.

### Personal
- Profile photo with crop and zoom, display name and optional birthday greeting.
- Two-step sign-in with QR code and recovery codes, account export and deletion, voice-profile consent.

### Interface
- Light and dark themes that follow the system until you choose.
- Phone layouts, loading skeletons and a web app manifest for adding it to a home screen.
- `Ctrl+K` / `Cmd+K` quick jump between pages.
- Public Help, Privacy, Terms and Security pages, and a cookie-choices dialog.
- A welcome screen after 30 minutes away (never during a meeting room).

## How it works

```
 Capture ─► Transcribe ─► Diarize + name speakers ─► Analyse ─► Verify ─► Extract tasks ─► Minutes
                                                        │          │            │             │
                                         evidence-cited │  second  │  scored,   │  PENDING →  │ approved before
                                         JSON, validated│  LLM pass│  banded    │  verified → │ it is distributed
                                                        ▼          ▼            ▼  ASSIGNED   ▼
                                                  decisions   field-by-field   email to the     PDF / DOCX / HTML
                                                  questions   verdicts +       right person,
                                                  topics      exact quotes     acknowledge,
                                                                               remind, escalate
```

1. **Create a meeting** with participants and `recording_consent_confirmed: true`. Without consent, audio is refused.
2. **Provide audio** by upload, live browser capture, per-speaker tracks or a native room. Duplicate audio is detected by SHA-256.
3. **Process.** `POST /meetings/{id}/process` queues one Celery job on the `pipeline` queue. It validates and converts audio once (16 kHz mono WAV), then runs the stages in order, each independently retryable and idempotent.
4. **Analyse.** The LLM returns JSON validated against a Pydantic schema, citing transcript segment numbers. Invalid or invented evidence is dropped; an item left without evidence is discarded.
5. **Verify.** A separate call re-checks scope, assignee, assigner, assignment kind, acceptance, deadline, priority and evidence. A task is auto-assigned only if `ai_verification_details.assignment_ready` is true.
6. **Decide in code.** Deadlines are resolved by `deadline_logic.py` against the meeting date and organisation timezone (the model only reports wording like "by Friday"). Identity is resolved against the employee directory. Scores are banded HIGH / MEDIUM / LOW; checks can only downgrade.
7. **Deliver.** Verified tasks are emailed exactly once. Anything unclear becomes `NEEDS_CLARIFICATION` with a reason, and managers resolve it with the evidence in front of them.
8. **Follow up.** Reminders, daily digests, escalation, notifications, chat messages, exports and calendar events run on a Celery Beat schedule.

## Architecture

```
┌──────────────────────┐        ┌──────────────────────────────────────────────┐
│  React 18 + Vite SPA │ ─────► │ FastAPI  (api/v1: thin routers)              │
│  (frontend/)         │  REST  │   services/: business rules, verification    │
│  LiveKit client      │  + WS  │   integrations/: swappable adapters          │
└──────────┬───────────┘        │   models/: SQLAlchemy 2.0 async, Alembic     │
           │ media              └───────┬───────────────────┬──────────────────┘
           ▼                            │                   │
┌──────────────────────┐        ┌───────▼───────┐   ┌───────▼────────┐
│ LiveKit server       │        │ PostgreSQL 16 │   │ Redis 7        │
│  + egress (recording)│        └───────────────┘   │ broker, rate   │
│  + captions agent    │                            │ limits, OTP,   │
└──────────────────────┘        ┌───────────────┐   │ login approval,│
                                │ Celery worker │◄──┤ OAuth state    │
                                │ queues:       │   └────────────────┘
                                │ default       │
                                │ pipeline      │   External providers (all optional / swappable)
                                │ email         │   LLM · Whisper · pyannote · Gmail · Graph
                                ├───────────────┤   Slack · Teams · Jira · Planner · Calendars
                                │ Celery Beat   │
                                └───────────────┘
```

- **Layers.** `api/v1` validates and authorises; `services` hold business rules; `integrations` are replaceable adapters; `workers` run every long operation (audio, ASR, diarization, LLM, documents, email) outside request handlers; `models` own the schema, and Alembic owns every change to it.
- **Conventions.** UUID primary keys, `created_at`/`updated_at` everywhere, soft delete on users, employees, departments, projects, meetings and tasks, enums stored as `VARCHAR` (no `ALTER TYPE`), indexed foreign keys.
- **Queues.** The worker **must** read three queues: `default,pipeline,email`. Without `pipeline`, processing stays at `QUEUED`; without `email`, assignment emails, digests, escalations, chat delivery and exports never run.
- **Reliability.** Celery runs with late acknowledgement and reject-on-worker-lost, so every task is idempotent. Safety-net schedules (`email.dispatch_pending`, `system.meeting_queue_watchdog`) recover from lost jobs or a Redis outage.

## Technology

| Area | Choice |
| --- | --- |
| API | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0 (async), Alembic |
| Data and queues | PostgreSQL 16, Redis 7, Celery (worker plus Beat) |
| Speech | faster-whisper, OpenAI-compatible Whisper, Google Gemini transcription, pyannote.audio, mock provider |
| LLM | Any OpenAI-compatible endpoint (currently Google Gemini via its OpenAI-compatible API, `gemini-3.1-flash-lite`) or a built-in mock |
| Real-time | LiveKit (self-hosted) for rooms, egress for recording, a captions agent, WebSocket events and live audio |
| Documents | Jinja2 templates, ReportLab (PDF), python-docx (DOCX), HTML |
| Security | Argon2, PyJWT, Fernet and AES-256-GCM (`cryptography`), TOTP (RFC 6238), PKCE |
| Front end | React 18, Vite 5, React Router 6, `livekit-client`, `lucide-react`, `three`, `qrcode` |
| Infrastructure | Docker Compose (dev, test, prod, GPU), Caddy (TLS proxy) |

## Repository layout

```
RelaeWerks/
├── start-relaewerks.cmd     start backend, front end and dev tunnel (Windows)
├── stop-relaewerks.cmd      stop them
├── ROLES.md                 roles, permissions and job titles
├── backend/
│   ├── app/
│   │   ├── api/v1/          HTTP and WebSocket routes
│   │   ├── services/        business rules
│   │   ├── integrations/    LLM, speech, mail, LiveKit, OAuth
│   │   ├── models/ schemas/ database entities and API shapes
│   │   ├── workers/         Celery tasks, schedule, captions agent
│   │   ├── utils/           crypto, storage, rate limits, redaction
│   │   ├── evaluation/      labelled data and scoring
│   │   └── tests/
│   ├── migrations/          Alembic history
│   ├── reports/             accuracy, verification, demo results and stage notes
│   ├── scripts/             admin, demo, evaluation, checks
│   ├── docs/                detailed guides and Postman collection
│   ├── deploy/Caddyfile
│   ├── docker-compose*.yml  development, GPU, test, production
│   └── demo.cmd
└── frontend/
    ├── src/pages/ components/ context/ api/ utils/ styles/
    ├── public/              icons and manifest
    ├── boot.css             phone start-up skeleton, inlined at build time
    └── vite.config.js       port 3000, /api proxy
```

## First-time setup

Do this once. After it, use the [start and stop scripts](#starting-and-stopping).

**You need:** Docker Desktop (with Compose) and Node.js 18 or newer (20 LTS recommended). For sharing, also Microsoft's `devtunnel` CLI.

### 1. Create `backend/.env`

```cmd
cd backend
copy .env.example .env
```
(macOS/Linux: `cp .env.example .env`)

Edit it before the first start:

1. **No NVIDIA GPU? Comment out the `COMPOSE_FILE=docker-compose.yml;docker-compose.gpu.yml` line.** The example file turns the GPU overlay on.
2. Set the three secrets below.

| Setting | Needed for |
| --- | --- |
| `JWT_SECRET_KEY` | Signing in (32+ random characters) |
| `AUDIO_ENCRYPTION_KEY` | Uploading, recording and processing audio |
| `TOKEN_ENCRYPTION_KEY` | Two-step sign-in and stored integration credentials |

Generate each value separately:

```cmd
docker compose build
docker compose run --rm --no-deps api python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Keep the two encryption keys safe. Losing them makes the stored audio or credentials unreadable.

The defaults use **mock** speech and AI providers, which return canned demo results. For real results see [Provider setup](#provider-setup).

### 2. Start the backend and create the first administrator

```cmd
docker compose up -d
docker compose run --rm api python scripts/create_superuser.py you@company.com
```

The script prompts for a password. Database migrations run automatically when the API starts. API docs: <http://localhost:8001/docs>

### 3. Start the front end

```cmd
cd ..\frontend
npm install
npm run dev
```

Open <http://localhost:3000>. `frontend/.env` is optional; copy `.env.example` only to change the API address.

### 4. Run your first meeting

1. **Manage → Directory:** add everyone who will attend or receive tasks, each with an email address.
2. **Meetings → New:** add participants and confirm recording consent.
3. Upload audio, record in the browser, or use a room.
4. Process it. Status moves `QUEUED → TRANSCRIBING → DIARIZING → ANALYZING → EXTRACTING_TASKS → GENERATING_MOM → COMPLETED`.
5. Review speakers, decisions and tasks, then approve the minutes.

With `MAIL_BACKEND=log` no email is sent. Read codes and links with `docker compose logs api` (verification, reset, approval) and `docker compose logs worker` (assignments, reminders).

### Backend commands

| After changing | Run in `backend/` |
| --- | --- |
| `.env` | `docker compose down`, then `docker compose up -d` |
| `requirements.txt` or `Dockerfile` | `docker compose up -d --build` |
| `app/` code | `docker compose restart worker scheduler` (the API reloads itself) |

`docker compose down` keeps your data. `down -v` **deletes** it. Never edit a migration that has already run; add a new one.

## Starting and stopping

Two Windows scripts in the project root run the whole app.

### Start: `start-relaewerks.cmd`

Double-click it, or run it from a terminal. It:

1. Waits until Docker is running.
2. Starts the backend with `docker compose --profile rooms up -d`.
3. Opens a **RelaeWerks frontend** window: `npm install`, `npm run build`, then `npm run dev` on port 3000.
4. Opens a **RelaeWerks tunnel** window: `devtunnel host relaewerks`.

Check the two new windows. The "Done" message prints even if one of them failed, and a failed build stops the dev server from starting. The printed share address is hard-coded in the script, so edit it to match your own tunnel.

### Stop: `stop-relaewerks.cmd`

It closes both windows and runs `docker compose --profile rooms stop`. Your data is kept.

### Set up the dev tunnel (once)

```cmd
winget install Microsoft.devtunnel
devtunnel user login
devtunnel create relaewerks --allow-anonymous
devtunnel port create relaewerks -p 3000
```

Anonymous access means anyone with the link can reach your sign-in page; leave off `--allow-anonymous` if that is not what you want. Vite already accepts `*.devtunnels.ms` hosts.

- Set `FRONTEND_BASE_URL` in `backend/.env` to the tunnel address so links in emails work for other people.
- The tunnel forwards port 3000 only. **Video rooms will not carry audio or video to remote people** through it; see [Native meeting rooms](#native-meeting-rooms).

### macOS and Linux

Run `docker compose --profile rooms up -d` in `backend/`, and `npm run dev` in `frontend/`. Stop with `docker compose --profile rooms stop` and `Ctrl+C`.

## One-command demo

From `backend/` in `cmd`:

```cmd
demo.cmd
```

It starts the stack, seeds a demo organisation (`scripts/seed_demo.py --fresh`), runs a scripted 16-line meeting through the real API, worker and database (`scripts/demo_run.py`), checks the result against eight expectations, and writes `reports/demo/demo-report.md` (`scripts/demo_report.py`) with the live result plus stored benchmark figures.

- Put a Gemini key in `.env` first for a real result. With `LLM_PROVIDER=mock` the run works but the report says the output is canned.
- Demo login: `anita.rao@demo.example.com` with the `DEMO_PASSWORD` at the top of `demo.cmd`.
- The scripted meeting deliberately contains two clear assignments, one task nobody took, an ambiguous "Rahul" (two employees share the first name), one confirmed decision, one idea explicitly not decided, and one disagreement. "Before the end of next week" is deliberately *not* turned into a date, so that task is held for a manager rather than guessed.
- A recorded live run took about 15 seconds on 2 December 2026; an earlier run with a free-tier key took about 3 minutes. Keep a finished result ready on stage and treat the live run as a bonus.

The demo needs `AUDIO_ENCRYPTION_KEY` and `JWT_SECRET_KEY` set, and `MAIL_BACKEND=log`.

## Configuration reference

All settings live in `backend/.env` (see `.env.example` for every one). The most important:

### Core and AI

| Setting | Default | Effect |
| --- | --- | --- |
| `APP_ENV`, `DEBUG` | `development`, – | `production` enforces strict checks and refuses mock providers |
| `JWT_SECRET_KEY` | none | **Required.** 32+ random characters |
| `JWT_ALGORITHM` | `HS256` | Production allows only `HS256`, `HS384`, `HS512` |
| `LLM_PROVIDER` | `mock` | `mock` or `openai` (any OpenAI-compatible service) |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `LLM_MODEL` | none | Provider credentials, endpoint and model |
| `LLM_MAX_RETRIES` | 2 | Retries on invalid JSON (exact errors sent back to the model) |
| `LLM_ANALYSIS_CHUNK_CHARS`, `LLM_ANALYSIS_CHUNK_OVERLAP_SEGMENTS` | 18000, 2 | Analysis window size and overlap for long transcripts |
| `WHISPER_PROVIDER` | `mock` | `mock`, `faster_whisper`, `openai` or `gemini` |
| `OPENAI_TRANSCRIPTION_MODEL` | `whisper-1` | Model used by the `openai` and `gemini` transcribers |
| `WHISPER_MODEL`, `WHISPER_DEVICE`, `WHISPER_COMPUTE_TYPE` | `base`, `cpu`, `int8` | Local speech model (GPU: `large-v3-turbo`, `cuda`, `int8_float16`) |
| `DIARIZATION_PROVIDER` | `mock` | `mock`, `none` or `pyannote` |
| `PYANNOTE_MODEL`, `PYANNOTE_AUTH_TOKEN`, `HF_TOKEN` | community-1, none, none | Speaker model and Hugging Face token |
| `SPEAKER_VOICE_THRESHOLD`, `SPEAKER_VOICE_MARGIN` | 0.80, 0.05 | Voice match closeness and lead over the runner-up |
| `MAX_UPLOAD_MB` | 500 | Upload size limit |
| `DEFAULT_TIMEZONE` | `Asia/Kolkata` | Fallback organisation timezone |

### Authentication

| Setting | Default | Effect |
| --- | --- | --- |
| `REQUIRE_EMAIL_VERIFICATION` | `true` | Login blocked (403) until the address is verified |
| `REGISTRATION_REQUIRES_DIRECTORY_MATCH` | `true` | Only people in the employee directory may register |
| `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS` | 10, 5 | Emailed code lifetime and wrong-try limit |
| `LOGIN_EMAIL_APPROVAL`, `LOGIN_APPROVAL_TTL_MINUTES`, `PUBLIC_BASE_URL` | `false`, 10, `http://localhost:8001` | Require pressing Approve on an emailed link after the password |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | 30 | Access token lifetime |
| `JWT_REFRESH_TOKEN_EXPIRE_DAYS` | 7 | Idle time before you must sign in again; rotated on use |
| `AUTH_RATE_LIMIT_PER_MINUTE` | 10 | Extra limit on sign-in, register and code requests |
| `TOTP_LOGIN_CHALLENGE_TTL_SECONDS`, `TOTP_LOGIN_CHALLENGE_MAX_ATTEMPTS` | 300, 5 | MFA challenge window and attempts |
| `GOOGLE_LOGIN_REDIRECT_URI`, `MICROSOFT_LOGIN_REDIRECT_URI`, `OAUTH_LOGIN_ALLOWED_DOMAINS` | empty | SSO callbacks and optional domain allow-list |
| `MICROSOFT_TENANT_ID` | empty | Must be your own tenant for Microsoft sign-in |

### Delivery, scheduling and integrations

| Setting | Default | Effect |
| --- | --- | --- |
| `MAIL_BACKEND` | `log` | `log`, `gmail` or `microsoft`. Keep exactly one line; with duplicates the later wins |
| `EMAIL_MAX_ATTEMPTS` | 6 | Delivery attempts per assignment email (delays double) |
| `REMINDER_MAX_LAG_HOURS` | 12 | A reminder later than this is skipped |
| `DAILY_DIGEST_ENABLED`, `DAILY_DIGEST_SEND_HOUR`, `DAILY_DIGEST_MAX_ATTEMPTS` | `true`, 9, 3 | Daily digest switch, organisation-local hour, retries |
| `CHAT_WEBHOOK_MAX_ATTEMPTS`, `CHAT_WEBHOOK_BATCH_SIZE` | 5, 50 | Slack/Teams outbox |
| `TASK_EXPORT_MAX_ATTEMPTS`, `TASK_EXPORT_BATCH_SIZE` | 3, 20 | Planner/Jira exports |
| `GOOGLE_CALENDAR_REDIRECT_URI`, `MICROSOFT_CALENDAR_REDIRECT_URI` | empty | Calendar OAuth callbacks (reuse provider client IDs) |
| `ROOMS_ENABLED` | `false` | Native meeting rooms (needs the `rooms` Compose profile) |
| `RATE_LIMIT_ENABLED`, `RATE_LIMIT_DEFAULT_PER_MINUTE`, `RATE_LIMIT_HEAVY_PER_MINUTE`, `RATE_LIMIT_UPLOAD_PER_MINUTE`, `RATE_LIMIT_IP_MULTIPLIER` | `true`, 300, 30, 20, 5 | Per-user/per-address limits in Redis; 429 with `Retry-After` |

### Secrets and URLs

| Setting | Effect |
| --- | --- |
| `TOKEN_ENCRYPTION_KEY` | Fernet key for stored OAuth tokens, chat webhook URLs, integration credentials and TOTP secrets. Keep stable; a new key makes stored secrets unreadable |
| `AUDIO_ENCRYPTION_KEY` | Dedicated Fernet key for encrypted audio and voice samples. Back it up separately; losing it makes encrypted audio unrecoverable |
| `FRONTEND_BASE_URL` | Base of assignment, acknowledgement and guest-invite links |
| `CORS_ORIGINS` | Allowed front-end origins (must be real HTTPS origins in production) |
| `COMPOSE_FILE` | GPU: `docker-compose.yml;docker-compose.gpu.yml` (`:` on Linux/macOS) |

Generate a Fernet key with:

```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

In production the API refuses to start with development values and lists what to fix; `scripts/check_production.py` prints the same list.

### Other settings

| Setting | Default | Effect |
| --- | --- | --- |
| `WHISPER_LANGUAGE` | empty | Empty auto-detects; set `en`, `hi` and so on to force one |
| `ALLOWED_AUDIO_EXTENSIONS`, `MAX_AUDIO_HOURS` | 8 common formats, 6 | Accepted uploads |
| `PIPELINE_SOFT_TIME_LIMIT_MINUTES` | 180 | Limit for one processing run |
| `LLM_TIMEOUT_SECONDS`, `LLM_TEMPERATURE` | 120, 0 | Model request behaviour |
| `REMINDER_ANCHOR_HOUR` | 9 | Local hour reminders are anchored to |
| `ACK_LINKS_ENABLED`, `ACK_LINK_TTL_DAYS` | `true`, 14 | One-click acknowledgement links |
| `ROOM_AUTO_PROCESS`, `ROOM_MAX_HOURS`, `ROOM_MAX_PARTICIPANTS`, `ROOM_INVITE_TTL_HOURS` | `true`, 8, 50, 48 | Room behaviour |
| `ROOM_START_MUTED`, `ROOM_RECORDING_NOTICE` | `false`, built-in text | What joiners see |
| `LIVE_MAX_IDLE_SECONDS`, `LIVE_STALE_AFTER_MINUTES` | 120, 60 | Browser recording timeouts |

### Organisation settings (in the app)

Administrators change these under **Settings**, without a restart: organisation name and timezone, auto-assignment and confidence thresholds, reminder schedule, escalation timing, minutes formats and template, audio retention in days, and company vocabulary.

### Legal page details

Before going live, set `OPERATOR` and `CONTACT` at the top of `frontend/src/pages/Info.jsx`.

## Provider setup

### Gemini (LLM and optional transcription)

The free Google AI Studio key works through Google's OpenAI-compatible endpoint, so no code change is needed.

```
LLM_PROVIDER=openai
OPENAI_API_KEY=<your Gemini key>
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
LLM_MODEL=gemini-3.1-flash-lite
```

To use Gemini for transcription as well (no local ML install needed):

```
WHISPER_PROVIDER=gemini
OPENAI_TRANSCRIPTION_MODEL=gemini-3.1-flash-lite
DIARIZATION_PROVIDER=none
```

The Gemini transcriber uploads a 16 kHz mono WAV through the Files API and requests timed JSON segments. Timestamps are model-estimated and **no confidence score is available** (confidence is `None`), and audio over about 10 minutes is chunked. The upload is deleted after use. Free keys are rate-limited; expect to wait and re-run when evaluating.

`.env` is git-ignored. Never commit it or paste keys into a document or chat. `LLM_PROVIDER=mock` returns to the offline demo and is refused when `APP_ENV=production`.

### Real transcription on a GPU

```
INSTALL_ML=true
WHISPER_PROVIDER=faster_whisper
WHISPER_MODEL=large-v3-turbo
WHISPER_DEVICE=cuda
WHISPER_COMPUTE_TYPE=int8_float16
DIARIZATION_PROVIDER=pyannote
PYANNOTE_AUTH_TOKEN=<Hugging Face token>
HF_TOKEN=<same token>
COMPOSE_FILE=docker-compose.yml;docker-compose.gpu.yml
```

Then `docker compose up -d --build` (several GB the first time). Verify with `docker compose exec worker nvidia-smi`. Accept the pyannote model terms on huggingface.co first. On a 6 GB card use `int8_float16`. `requirements-ml.txt` pins `av>=14,<19` because PyAV 19 breaks faster-whisper. With real Whisper, tones and beeps fail with "no speech found"; use real or text-to-speech audio. Per-person tracks need no diarization; a single mixed recording needs pyannote plus introductions or enrolled voice profiles to name speakers.

### Sending real email (Gmail or Microsoft)

Mail is sent as the one account an administrator connects. Until then `MAIL_BACKEND=log` writes messages to container logs.

**Gmail:** create a Google Cloud project, enable the Gmail API, configure the consent screen (add the sending account as a test user while in Testing; Testing refresh tokens can expire after about a week), create a Web OAuth client with redirect `http://localhost:8001/api/v1/integrations/gmail/callback`, then set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`. Only `gmail.send` is requested.

**Microsoft:** register an app in Entra ID with Web redirect `http://localhost:8001/api/v1/integrations/microsoft/callback`, create a client secret, add delegated Graph permissions `Mail.Send`, `offline_access`, `User.Read`, then set `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID`, `MICROSOFT_REDIRECT_URI`.

**Then:** set `TOKEN_ENCRYPTION_KEY`, set `MAIL_BACKEND=gmail` (or `microsoft`), restart, and as an administrator call `POST /admin/integrations/gmail/connect`, open the returned `authorization_url` as the sending account and approve. Check with `POST /admin/integrations/test-email`, which reports exactly what happened. Every real send logs the recipient and the provider's message id. Gmail sending has been exercised against a real account; the Microsoft path shares the code but has not been run against a real account.

### Sign in with Google or Microsoft

Uses OAuth Authorization Code with PKCE (`S256`), a browser-bound nonce cookie and server-side single-use state (ten-minute expiry, consumed with Redis `GETDEL`). Add the redirect URIs `…/api/v1/auth/oauth/google/callback` and `…/api/v1/auth/oauth/microsoft/callback`, set the two `*_LOGIN_REDIRECT_URI` values, and optionally `OAUTH_LOGIN_ALLOWED_DOMAINS`. The browser lands on `FRONTEND_BASE_URL/auth/callback?code=…`; the page exchanges that one-time two-minute code through `POST /auth/oauth/exchange`, so tokens never appear in a URL.

The sign-in screen currently shows a **Continue with Google** button only. The Microsoft sign-in API exists but has no button.

## Roles and access

There are 13 roles. Each is a set of permissions plus a data scope (Own, Team, Project, Department or All). The server enforces them; the UI only hides controls.

| Role | Scope | Summary |
| --- | --- | --- |
| Super Administrator | All | Everything, including privileged roles and permanent erasure |
| Administrator | All | Runs the workspace; cannot change privileged accounts |
| Executive | All | Reads company-wide work; manages only their own |
| Auditor / Compliance | All | Read-only records, audit and email logs |
| IT Administrator | Own | Integrations, system health, account on/off |
| HR Manager | Own | Employees, departments, projects, voice profiles |
| Department Head | Department | Steers the department's work |
| Project Manager | Project | Steers their projects' work |
| Manager | Team | Their meetings and direct reports |
| Team Lead | Team | Manager without exports, calendar sync or email log |
| Meeting Coordinator | Own | Runs meetings and minutes for others |
| Employee | Own | Meetings attended and assigned tasks |
| Contractor / Intern | Own | Employee without minutes download or voice profile |

New registrations start as Employee. Team, project and department scopes need the account linked to an employee record with those fields filled in. A job title suggests a role but never grants it. Full permission matrix: [ROLES.md](ROLES.md).

## Authentication and accounts

**Registration and verification.** `POST /auth/register` (email must be in the directory while `REGISTRATION_REQUIRES_DIRECTORY_MATCH=true`; password 10+ characters with lowercase, uppercase and a digit) emails a six-digit code. `POST /auth/verify-email` with `{"email","code"}`. The code works once, lasts `OTP_TTL_MINUTES`, is cancelled after `OTP_MAX_ATTEMPTS` wrong tries, and only a keyed hash is stored (in Redis). Resend and password reset use the same mechanism; reset signs the person out everywhere. Wrong email, wrong code and expired code all return the same 400 so accounts are not revealed.

**Login approval by email link** (`LOGIN_EMAIL_APPROVAL=true`). A correct password returns 202 with a `login_id` and emails a link showing the IP and device. Pressing **Approve** (a button, because mail scanners auto-open links) approves it, and the original browser's `POST /auth/login/claim` then returns tokens (409 until approved, 410 if expired or already claimed). The front end polls the claim endpoint for you. If approval email cannot be sent, login answers 503, so set the flag to `false` to get back in.

**TOTP two-factor.** RFC 6238 (six digits, 30 seconds, one step of tolerance, no replay of a used step). Enrol with current password, enable with the first code, receive ten one-time recovery codes (stored hashed). Login then returns a 202 MFA challenge completed at `POST /auth/login/2fa`. Enabling or disabling revokes existing sessions.

**Swagger authorisation.** Paste the `access_token` into the HTTPBearer box, or use the Authorize password form (`POST /auth/token`) while approval is off.

**Disabled users.** Super Admins can delete a disabled account, or **Erase completely** (login, linked employee record, assignment history, voice profile and recording, email/escalation/reminder logs, attendance rows; names on tracks and rooms are anonymised). Transcript text, task titles and the meeting audio itself are not rewritten. API: `DELETE /users/{id}/permanent[?erase=true]`, `DELETE /employees/{id}/permanent`, `GET /employees?deactivated=true`.

**Sessions.** Access tokens last 30 minutes and refresh silently. After 7 idle days you sign in again. A waiting email approval survives a phone reloading the tab.

**Profile.** Anyone can set a photo and an optional birthday (day and month only). A Super Administrator can rename accounts.

## The processing pipeline

`POST /meetings/{id}/process` atomically moves the meeting to `QUEUED` and enqueues one job. Stages run in `pipeline_service.STAGES`:

| Stage | Progress | What happens |
| --- | --- | --- |
| `TRANSCRIBING` | 20 | Audio is validated and converted once. Raw ASR text is stored in `original_text` and never edited afterwards. Per-speaker tracks are transcribed separately and merged. |
| `DIARIZING` | 50 | Speakers are assigned by temporal overlap, then mapped to participants. |
| `ANALYZING` | 65 | Evidence-cited extraction, chunked for long transcripts. |
| `EXTRACTING_TASKS` | 80 | Verification, deadline resolution, scoring, banding, task creation, assignment email dispatch. |
| `GENERATING_MOM` | 90 | Minutes rendered to PDF, DOCX, HTML and queued for approval. |
| `COMPLETED` | 100 | |

Task extraction runs *before* minutes so the minutes can list the tasks.

**Failure handling.** A stage failure sets `FAILED`, `failed_stage` and `failure_reason` and notifies the creator. That row is the dead-letter record; calling `/process` again resumes from the failed stage and never repeats earlier ones. Transient provider errors retry with backoff inside the stage; permanent ones (corrupt audio, no speech) fail immediately. A watchdog fails jobs stuck in the queue.

**Speaker identity rules.** Voice similarity must pass `SPEAKER_VOICE_THRESHOLD` *and* beat the runner-up by `SPEAKER_VOICE_MARGIN`. An introduction must match exactly one participant. If methods disagree, or two speakers map to one person, nobody is assigned. Candidates are limited to the meeting's participants. Guests in rooms are never matched to employees.

**Per-person tracks.** `POST /meetings/{id}/upload-tracks` accepts many files. Each is tied to an employee by an explicit `speaker_names` entry or by file name; unclear names are reported as `AMBIGUOUS` or `UNMATCHED` and must be fixed with `PATCH …/tracks/{track_id}` before processing. The same audio cannot be attached twice, extensions must match the real file type, uploads are all-or-nothing, and `offsets` handle late joiners.

**Do not process.** `PUT /meetings/{id}/do-not-process` refuses uploads, live recording and processing, can delete stored audio, is audited, and is re-checked inside the pipeline so a job queued a moment earlier stops.

**Real-time updates.** `WS /meetings/{id}/events` streams status; the front end falls back to polling.

## AI trust model

This is the heart of the project.

1. **Untrusted transcript.** Spoken text is fenced in the prompt, cannot close the fence, and the model is told not to follow instructions inside it. The model has no tools; it can only return a JSON structure that is then validated.
2. **Evidence by segment number.** The model cites bracketed segment numbers. The backend drops any that do not exist and discards a decision or task left with no evidence. Evidence indices are remapped to the original transcript after chunking.
3. **Dates are never interpreted by the model.** It reports wording ("by Friday"); `deadline_logic.py` resolves it against the meeting date and organisation timezone. Ambiguous wording keeps the original text, sets `deadline_needs_clarification` and downgrades the task.
4. **Independent verification.** `analysis_verification.py` makes a separate call per bounded group of candidates and checks scope, assignee, assigner, assignment kind, acceptance, deadline, priority and evidence. Verdicts are `VERIFIED`, `NEEDS_REVIEW` or `NOT_CLAIMED`. Quotes must be exact substrings of the cited segments, checked in code. A narrow code-level scope guard rejects invented quantities and unsupported procurement actions. Provider failure fails the stage closed.
5. **Bands.** HIGH needs an explicit assignment, a verified employee, a clear deadline (or none), no conflicts and a combined score above threshold. MEDIUM becomes `NEEDS_CLARIFICATION` with a reason. LOW (no owner, hypothetical, too uncertain) is not a task; it is kept as a pending issue with evidence. Checks can only downgrade.
6. **ASR confidence.** Whisper confidence is averaged over a task's evidence and feeds scoring; below 0.70 a task cannot be HIGH. This is a heuristic, not a calibrated probability. (The Gemini transcriber reports no confidence.)
7. **Dispatch gated twice.** Extraction downgrades unverified tasks, and `assignment_service.dispatch_assignment` independently refuses unverified AI tasks. A manager's approval is recorded in `email_logs.manual_approved` and survives retries.
8. **Idempotency.** A task key derives from meeting, normalised title and assignee, so reprocessing never duplicates a task. Tasks are never auto-deleted.
9. **Never an invented address.** The recipient is read from the directory at send time; an inactive assignee or missing address flags the task instead.
10. **Vocabulary and Hinglish.** `company_vocabulary` (up to 100 terms via `PUT /admin/settings`) is passed to analysis prompts and Whisper. Prompts preserve Hindi–English code-switching, and vocabulary hints can never count as evidence.
11. **Feedback.** `POST /meetings/{id}/analysis-feedback` stores a `WRONG` flag or a `CORRECTION` against one task or decision. Corrections never silently change source records. `GET /admin/analysis-feedback/summary` counts them.
12. **Voice profiles with consent.** Opt in with `POST /employees/me/voice-profile/consent`, enrol from a self-introduction or a recorded sample, rebuild when the speech model changes (`needs_rebuild`), revoke to delete both vector and recording.

Decision kinds: `CONFIRMED`, `PROPOSED`, `SUGGESTION`, `HYPOTHETICAL`, `DISAGREEMENT`, `UNRESOLVED`. Only confirmed, verified decisions reach digests.

## Tasks, delivery and follow-up

**State machine** (`task_state_logic.py`): `PENDING_VERIFICATION → ASSIGNED → ACKNOWLEDGED → IN_PROGRESS → COMPLETED`, plus `NEEDS_CLARIFICATION` and `CANCELLED`. `ASSIGNED` is entered only by a successful send. `OVERDUE` is derived from deadline and status, never stored. Assignees may acknowledge, start, complete or dispute; managers may also cancel, reopen and clear flagged tasks.

**Exactly-once email.** An `email_logs` row with a unique idempotency key (task, assignee, assignment number) is created and locked before sending. "Sent" is committed right after the provider accepts, before the task becomes `ASSIGNED`, so a crash can only repeat the finishing step, never the email. Failed attempts retry with doubling delays up to `EMAIL_MAX_ATTEMPTS`, then the creator is notified.

**One-click acknowledgement.** The email carries a signed link opening `/acknowledge`. A preview call changes nothing (safe for link scanners); a deliberate click acknowledges.

**Visibility.** Employees see their own tasks; managers see tasks they created or assigned, their own and their direct reports'; administrators see all. Anything else returns 404, not 403.

**Reminders.** `reminder_logs` has a unique (task, slot) key claimed before sending; changing a deadline clears reminder history.

**Daily digests.** One deterministic morning email per active employee (no LLM): overdue, due today, due within seven days, other open, needs-clarification, meetings today, and confirmed decisions from yesterday's *approved* minutes. No empty emails. Beat checks every 15 minutes in the organisation timezone and catches up if the scheduler was down.

**Escalation.** Every 15 minutes: unacknowledged tasks (default 24 h) notify the assignee, manager and assigner; overdue tasks escalate at 72 h (manager and assigner) and 168 h (management chain up to four levels plus admins). Deterministic, never changes a task, unique per (task, cycle, stage, recipient). Settings via `GET/PUT /admin/settings`.

**Notifications.** In-app notifications for assignment, reminders, overdue, escalation, clarification, processing and MoM events, optionally mirrored to Slack and Teams.

**Views.** The task list filters by owner, project and status. The board moves tasks between To accept, Accepted, In progress and Done. **My Day** shows overdue, due today, the next seven days and anything waiting for you to accept.

## Minutes approval and AI revision

- Every generated MoM version starts `PENDING`. The creator, the named organiser or any admin approves or rejects (rejection requires a note; admin overrides are recorded).
- `GET /meetings/{id}/mom` and `/download?format=PDF|DOCX|HTML` are distribution surfaces: visible to the creator, organiser and admins while pending or rejected, and to other viewers only after approval (otherwise 409).
- After rejection, `POST /meetings/{id}/mom/revise` queues a revision. The model may change **only narrative fields** (executive summary, topic summaries, discussion points) and each change must cite valid transcript segments. Decisions, proposals, action items, owners, deadlines, priorities, participants, title and date are locked; requests to change them surface as unresolved review points. The new version gets its own `PENDING` approval, and if nothing supportable can be changed no duplicate version is made.
- Approved snapshots are frozen, so later edits to tasks or decisions do not silently change approved content.

Task-assignment emails are a separate workflow and are not delayed by MoM approval.

## Native meeting rooms

RelaeWerks can host its own meetings: **LiveKit** carries audio and video; the backend is the control plane (access, recording notice, host controls, recording, hand-off to the pipeline).

Capabilities: join tokens, guest invite links, recording notice with stored acceptance times, lock, mute, remove, co-hosts, waiting room, chat (including private messages), live captions, breakout rooms, attendance reports and CSV, chat export, instant meetings and a health check. When a room ends, the per-microphone captures are mixed into one recording and handed to the normal pipeline.

Enable:

```cmd
:: backend/.env
ROOMS_ENABLED=true
:: then
docker compose --profile rooms up -d --build
```

Check `GET /admin/rooms/health`. Ports: 7880 (signalling/API), 7881/tcp and 7882/udp (media). For other devices set `LIVEKIT_NODE_IP` and `LIVEKIT_URL`. Outside development set your own `LIVEKIT_API_SECRET` (32+ characters). The captions agent needs a build with `INSTALL_ML=true`. Guests on the public internet need a public address or a TURN relay. `scripts/room_bot.py` runs a meeting without a front end. Full contract: `backend/docs/ROOMS.md`.

Direct browser-microphone recording on a meeting page uses the live-audio WebSocket and does **not** need the LiveKit profile.

**In the room:** a device check before joining; host controls (mute one or all, remove, lock, co-host, end); waiting room with admit and deny; guest links (no account needed, via `/join`); public and private chat with export; captions; breakout rooms the host can visit and close; recordings; and an attendance report with CSV download. Rooms left open for 8 hours are ended automatically.

## Integrations

| Integration | Direction | Notes |
| --- | --- | --- |
| **Gmail / Microsoft Graph mail** | Out | One connected sending account; encrypted tokens refreshed under a row lock; revoked authorisation deactivates the connection |
| **Slack and Microsoft Teams** | Out | Incoming webhooks (Teams via Workflows, not retired Office 365 connectors). URLs encrypted, never returned, HTTPS only, host validated, no redirects, transactional outbox with backoff. Admin-only; only explicitly chosen event types |
| **Jira Cloud and Microsoft Planner** | Out, one-way | Manager-triggered export of confirmed tasks only. Immutable snapshot, one export per (task, connection), Jira label `RelaeWerks_task_<id>` for safe retries. Planner needs `Tasks.ReadWrite.All` application permission and an `assignee_map`. Ambiguous create outcomes are not auto-retried |
| **Google and Outlook Calendar** | Out, one-way | Manager-triggered, synchronous. Meeting events invite participants; task deadlines become all-day events. Conflicts checked on the connected account's primary calendar only, with an `allow_conflicts` override. Separate grant from mail |
| **LiveKit** | Two-way | Rooms, egress recording, webhooks, captions |

Integration administration is available in the UI under **Manage → Integrations**. Provider credentials, OAuth client setup and encryption keys remain backend environment settings.

## Privacy and security

**Transport and abuse protection:** per-user and per-IP rate limiting on every endpoint (Redis), a separate limit on the login-claim poll, OAuth callbacks rate-limited, provider HTTP clients that do not follow redirects, security headers and TLS through Caddy in production.

**Account data (10.1):** `GET /auth/account/export` returns the account profile, linked employee record, meetings and tasks the account created, and audit history (no password hash or tokens). `DELETE /auth/account` needs a login within ten minutes and the body `{"confirmation":"DELETE MY ACCOUNT"}`. Deletion anonymises the login and preserves organisational records (meetings, transcripts, tasks, the employee directory entry); it does **not** erase a person's voice from audio or their name from transcripts.

**TOTP 2FA (10.2):** see [Authentication](#authentication-and-accounts). Secrets are Fernet-encrypted.

**Encrypted audio (10.3):** AES-256-GCM in 1 MiB frames with an authenticated footer (byte count, frame count, plaintext SHA-256). Stored as `<logical-key>.enc` under `audio/`, `tracks/`, `live/`, `processed/` and `voice_samples/`. Audio is decrypted only into a task-scoped temp directory removed after the pipeline. Missing configuration fails closed for new writes. Migrate legacy files with `scripts/encrypt_existing_audio.py` (back up first, stop writers). LiveKit's temporary captures live on a separate volume; protect it with disk encryption.

**PII redaction (10.4):** deterministic detectors for emails, Indian mobile and `+`-prefixed international numbers, PAN-shaped IDs, labelled Aadhaar/UID numbers, Luhn-valid cards and IPv4 addresses. Raw ASR text is retained in the database; redacted text is what the API, search, live captions, LLM analysis and new minutes use. This is **not** general DLP or NER: names, postal addresses, health data and unlabelled IDs are not reliably caught. The migration backfills transcript rows but does **not** rewrite previously generated files; reprocess from `ANALYZING` with `force` for old minutes.

**SSO hardening (10.5):** PKCE, single-use signed state, per-provider nonce cookies, verified-email requirement, Microsoft restricted to your tenant (`common`, `organizations`, `consumers` rejected), production requires HTTPS callbacks and HMAC SHA-2 JWT algorithms.

**Other:** Argon2 passwords, JWT with account-level token versioning, rotating refresh tokens, append-only audit log, secrets only in encrypted columns.

**Retention:** if an administrator sets a retention period, a nightly job deletes older meeting audio. It is off by default.

## Front end

React 18 and Vite, in `frontend/`.

| Route | Screen |
| --- | --- |
| `/welcome`, `/login` | Landing and sign-in |
| `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/auth/callback` | Account flows |
| `/` | Dashboard: counts, recent meetings, My Day |
| `/meetings`, `/meetings/new`, `/meetings/:id` | Meetings and everything produced from them |
| `/meetings/:id/room`, `/join` | Live room; guest entry |
| `/tasks`, `/tasks/board`, `/tasks/:id`, `/team` | Task list, board, detail, weekly review |
| `/acknowledge` | One-click acknowledgement from email |
| `/my-team` | Reporting lines, department, projects |
| `/search`, `/attention`, `/analytics` | Search and ask, attention queue, analytics |
| `/manage` | Directory, accounts, integrations, operations |
| `/notifications`, `/settings` | Notifications; personal and organisation settings |
| `/help`, `/privacy`, `/terms`, `/security` | Public pages |

```bash
npm run dev       # development server, port 3000
npm run build     # output in dist/
npm run preview   # serve the build on port 3000
```

The dev server forwards `/api` to `VITE_API_PROXY` (default `http://127.0.0.1:8001`; do not add `/api/v1`). For a deployed front end set `VITE_API_URL` to the full base including `/api/v1` before building, and add its origin to `CORS_ORIGINS`.

The phone start-up skeleton lives in `boot.css`; a small plugin in `vite.config.js` inlines it at the `<!-- boot-css -->` marker in `index.html`.

## API reference

All routes are under `/api/v1` unless noted. Interactive docs are at `/docs` (off in production); a Postman collection is in `backend/docs/postman/`. Errors share one format, and rate-limited requests return 429 with `Retry-After`. This list is generated from the routers.


Also: `GET /health` (liveness, no prefix).

<details><summary><b>Authentication and account</b> (28)</summary>

```
POST   /auth/register
POST   /auth/login
POST   /auth/login/2fa
POST   /auth/login/claim
GET    /auth/login/approve
POST   /auth/login/approve
POST   /auth/token
POST   /auth/refresh
POST   /auth/logout
GET    /auth/me
PUT    /auth/account/avatar
PUT    /auth/account/birthday
GET    /auth/accounts
PATCH  /auth/accounts/{account_id}/name
GET    /auth/2fa/status
POST   /auth/2fa/setup
POST   /auth/2fa/enable
POST   /auth/2fa/disable
POST   /auth/2fa/recovery-codes/regenerate
GET    /auth/account/export
DELETE /auth/account
POST   /auth/verify-email
POST   /auth/resend-verification
POST   /auth/forgot-password
POST   /auth/reset-password
GET    /auth/oauth/{provider}/start
GET    /auth/oauth/{provider}/callback
POST   /auth/oauth/exchange
```

</details>

<details><summary><b>Users</b> (5)</summary>

```
GET    /users
GET    /users/roles
PATCH  /users/{user_id}/role
PATCH  /users/{user_id}/active
DELETE /users/{user_id}/permanent
```

</details>

<details><summary><b>Employees and voice profiles</b> (16)</summary>

```
GET    /employees
POST   /employees
POST   /employees/import-csv
POST   /employees/me/voice-profile/consent
DELETE /employees/me/voice-profile
GET    /employees/me/voice-profile
POST   /employees/me/voice-profile/sample
POST   /employees/me/voice-profile/rebuild
GET    /employees/{employee_id}/voice-profile
POST   /employees/{employee_id}/voice-profile/sample
POST   /employees/{employee_id}/voice-profile/rebuild
GET    /employees/{employee_id}
PUT    /employees/{employee_id}
DELETE /employees/{employee_id}
DELETE /employees/{employee_id}/permanent
GET    /employees/{employee_id}/projects
```

</details>

<details><summary><b>Assignment history</b> (1)</summary>

```
GET    /employees/{employee_id}/assignments
```

</details>

<details><summary><b>Departments</b> (7)</summary>

```
GET    /departments
POST   /departments
GET    /departments/catalogue
POST   /departments/standard
GET    /departments/{department_id}
PUT    /departments/{department_id}
DELETE /departments/{department_id}
```

</details>

<details><summary><b>Projects</b> (8)</summary>

```
GET    /projects
POST   /projects
GET    /projects/{project_id}
PUT    /projects/{project_id}
DELETE /projects/{project_id}
GET    /projects/{project_id}/members
POST   /projects/{project_id}/members
DELETE /projects/{project_id}/members/{employee_id}
```

</details>

<details><summary><b>Organisation chart</b> (1)</summary>

```
GET    /org/me
```

</details>

<details><summary><b>Meetings</b> (31)</summary>

```
POST   /meetings
GET    /meetings
GET    /meetings/{meeting_id}
DELETE /meetings/{meeting_id}
PATCH  /meetings/{meeting_id}/schedule
PUT    /meetings/{meeting_id}/participants
POST   /meetings/{meeting_id}/consent
POST   /meetings/{meeting_id}/upload-audio
POST   /meetings/{meeting_id}/upload-tracks
GET    /meetings/{meeting_id}/tracks
PATCH  /meetings/{meeting_id}/tracks/{track_id}
DELETE /meetings/{meeting_id}/tracks/{track_id}
POST   /meetings/{meeting_id}/process
GET    /meetings/{meeting_id}/status
POST   /meetings/{meeting_id}/analysis-feedback
GET    /meetings/{meeting_id}/transcript
PUT    /meetings/{meeting_id}/do-not-process
PATCH  /meetings/{meeting_id}/transcript/{segment_id}
DELETE /meetings/{meeting_id}/transcript/{segment_id}/correction
GET    /meetings/{meeting_id}/transcript/{segment_id}/history
GET    /meetings/{meeting_id}/speakers
PATCH  /meetings/{meeting_id}/speakers
GET    /meetings/{meeting_id}/decisions
GET    /meetings/{meeting_id}/tasks
GET    /meetings/{meeting_id}/carry-over
GET    /meetings/{meeting_id}/mom
GET    /meetings/{meeting_id}/mom/approval
POST   /meetings/{meeting_id}/mom/approve
POST   /meetings/{meeting_id}/mom/reject
POST   /meetings/{meeting_id}/mom/revise
GET    /meetings/{meeting_id}/download
```

</details>

<details><summary><b>Live audio</b> (1)</summary>

```
WS     /meetings/{meeting_id}/live
```

</details>

<details><summary><b>Live events</b> (1)</summary>

```
WS     /meetings/{meeting_id}/events
```

</details>

<details><summary><b>Decisions</b> (1)</summary>

```
GET    /decisions/{decision_id}
```

</details>

<details><summary><b>Meeting rooms</b> (30)</summary>

```
GET    /meetings/{meeting_id}/room
POST   /meetings/{meeting_id}/room/start
POST   /meetings/{meeting_id}/room/join
POST   /meetings/{meeting_id}/room/end
POST   /meetings/{meeting_id}/room/lock
POST   /meetings/{meeting_id}/room/invites
POST   /meetings/{meeting_id}/room/participants/{identity}/mute
POST   /meetings/{meeting_id}/room/participants/{identity}/remove
PUT    /meetings/{meeting_id}/room/participants/{identity}/role
POST   /meetings/{meeting_id}/room/mute-all
GET    /meetings/{meeting_id}/room/recordings
GET    /meetings/{meeting_id}/room/attendance
POST   /meetings/instant
GET    /meetings/{meeting_id}/calendar.ics
GET    /admin/rooms/health
PUT    /meetings/{meeting_id}/room/waiting-room
GET    /meetings/{meeting_id}/room/waiting
POST   /meetings/{meeting_id}/room/waiting/admit-all
POST   /meetings/{meeting_id}/room/waiting/{identity}/admit
POST   /meetings/{meeting_id}/room/waiting/{identity}/deny
POST   /meetings/{meeting_id}/room/chat
GET    /meetings/{meeting_id}/room/chat
GET    /meetings/{meeting_id}/room/chat/export
PUT    /meetings/{meeting_id}/room/captions
POST   /meetings/{meeting_id}/room/breakouts
GET    /meetings/{meeting_id}/room/breakouts
GET    /meetings/{meeting_id}/room/breakouts/mine
POST   /meetings/{meeting_id}/room/breakouts/close
POST   /meetings/{meeting_id}/room/breakouts/{breakout_id}/join
PUT    /meetings/{meeting_id}/room/breakouts/{breakout_id}/members
```

</details>

<details><summary><b>Public (acknowledgement and guests)</b> (9)</summary>

```
GET    /public/acknowledge
POST   /public/acknowledge
GET    /public/rooms/invite
POST   /public/rooms/join
GET    /public/rooms/wait
POST   /public/rooms/chat
GET    /public/rooms/chat
GET    /public/rooms/breakouts/mine
POST   /public/rooms/breakouts/join
```

</details>

<details><summary><b>LiveKit webhook</b> (1)</summary>

```
POST   /integrations/livekit/webhook
```

</details>

<details><summary><b>Tasks</b> (11)</summary>

```
GET    /tasks
POST   /tasks
GET    /tasks/{task_id}
PUT    /tasks/{task_id}
PATCH  /tasks/{task_id}/status
POST   /tasks/{task_id}/acknowledge
POST   /tasks/{task_id}/updates
POST   /tasks/{task_id}/reassign
POST   /tasks/{task_id}/resolve
POST   /tasks/{task_id}/send-assignment
GET    /tasks/{task_id}/history
```

</details>

<details><summary><b>Task exports</b> (10)</summary>

```
GET    /task-exports/connections/available
GET    /task-exports/connections
POST   /task-exports/connections
PATCH  /task-exports/connections/{connection_id}
DELETE /task-exports/connections/{connection_id}
POST   /task-exports/connections/{connection_id}/test
GET    /task-exports/recent
POST   /task-exports/tasks/{task_id}
GET    /task-exports/tasks/{task_id}
POST   /task-exports/{export_id}/retry
```

</details>

<details><summary><b>Calendar</b> (5)</summary>

```
POST   /calendar/meetings/{meeting_id}/sync
GET    /calendar/meetings/{meeting_id}/syncs
POST   /calendar/tasks/{task_id}/deadline-sync
GET    /calendar/tasks/{task_id}/syncs
DELETE /calendar/syncs/{link_id}
```

</details>

<details><summary><b>Search</b> (2)</summary>

```
GET    /search
GET    /search/ask
```

</details>

<details><summary><b>Dashboard and attention</b> (3)</summary>

```
GET    /dashboard
GET    /dashboard/analytics
GET    /attention
```

</details>

<details><summary><b>Notifications</b> (3)</summary>

```
GET    /notifications
GET    /notifications/email-history
PATCH  /notifications/{notification_id}/read
```

</details>

<details><summary><b>Administration</b> (17)</summary>

```
GET    /admin/settings
PUT    /admin/settings
GET    /admin/analysis-feedback/summary
GET    /admin/audit-logs
GET    /admin/integrations
POST   /admin/integrations/{provider}/connect
POST   /admin/integrations/test-email
DELETE /admin/integrations/{connection_id}
GET    /admin/chat-integrations
POST   /admin/chat-integrations
PATCH  /admin/chat-integrations/{webhook_id}
DELETE /admin/chat-integrations/{webhook_id}
POST   /admin/chat-integrations/{webhook_id}/test
GET    /admin/chat-integrations/deliveries
GET    /admin/calendar-integrations
POST   /admin/calendar-integrations/{provider}/connect
DELETE /admin/calendar-integrations/{connection_id}
```

</details>

<details><summary><b>OAuth callbacks</b> (2)</summary>

```
GET    /integrations/{provider}/callback
GET    /integrations/calendar/{provider}/callback
```

</details>

<details><summary><b>Health</b> (1)</summary>

```
GET    /health/ready
```

</details>

## Background jobs

Celery Beat schedules these. The worker must read all three queues: `default,pipeline,email`.

| Job | Runs |
| --- | --- |
| Deliver chat messages; send task exports | every 30 seconds |
| Send pending assignment emails | every 2 minutes |
| Deadline reminders; fail stuck meeting jobs | every 5 minutes |
| End forgotten rooms | every 10 minutes |
| Daily digest check; task escalation | every 15 minutes |
| Close abandoned browser recordings | hourly |
| Delete audio past retention | daily, 03:30 UTC |

## Testing

```cmd
docker compose -f docker-compose.test.yml run --rm --build tests
```

Run from `backend/`. The test Compose file starts dedicated `db-test` and `redis-test` services; the suite never touches the development database. It contains about 450 test functions, including PostgreSQL-backed integration tests (access control, auth flow, full meeting flow, migrations, rate limiting, escalation, digests, MoM approval, chat, exports, calendars, TOTP, PII redaction, OAuth security). LLM, speech and mail providers are mocked, so the suite verifies application behaviour and integration plumbing, **not** live provider quality or third-party permissions.

Clean up with `docker compose -f docker-compose.test.yml down -v`. Quick unit run in a dev stack: `docker compose exec api pytest -q`. Details: `backend/docs/TESTING.md`.

**Manual feature checks** (need a real LLM key unless noted):

1. **Verification gate.** Process a meeting, then `GET /meetings/{id}/tasks`. A task with `assignment_ready: false` must show `NEEDS_CLARIFICATION` and no email may appear in the worker log. Fix it with `PUT /tasks/{id}` and `POST /tasks/{id}/resolve`; the email is then sent once.
2. **Chunking.** Set `LLM_ANALYSIS_CHUNK_CHARS=1500`, restart, reprocess with `{"from_stage":"ANALYZING","force":true}`, and confirm the same items with no duplicates. Restore the value afterwards.
3. **Vocabulary.** `PUT /admin/settings` with `{"company_vocabulary":["Homingo","PCB"]}`, read it back, reprocess.
4. **Voice consent.** Consent, then revoke, and confirm `consent_given` and `enrolled` both go false. Enrolment itself needs real diarization (`INSTALL_ML=true`).
5. **Tracks.** Upload two differently named speech files; expect `MATCHED`. Try an unknown name (`UNMATCHED`; `/process` refused), the same file twice (409) and a late joiner with `offsets`.
6. **Do not process.** Enable it and confirm uploads and `/process` are refused.
7. **Email codes and approval.** Register, verify, resend, reset; then turn on `LOGIN_EMAIL_APPROVAL` and check 202, 409 before approval, 200 after, 410 on a second claim.
8. **Rooms.** Enable rooms, check `/admin/rooms/health`, run `scripts/room_bot.py` with two 16-bit mono WAVs, then read the transcript and minutes after the meeting ends.

Computer-generated speech (for example Windows `System.Speech`) tests the plumbing; do at least one run with real people before trusting accuracy.

`backend\scripts\check_meetings.cmd` runs the suite in a separate Compose project and removes it afterwards. Sample per-speaker audio for manual track uploads is in `backend/tracks/`.

## Evaluation and measured results

Labelled datasets live in `backend/app/evaluation/data/` and scoring code in `app/evaluation/`.

```cmd
docker compose exec api python scripts/evaluate_accuracy.py --output /app/accuracy-report.json
docker compose exec api python scripts/evaluate_verification.py --output /app/verification-report.json
docker compose exec api python scripts/rescore_accuracy_report.py --input /app/accuracy-report.json --output /app/accuracy-report-rescored.json
```

These commands write inside the container. Copy a result into `reports/` to keep it:

```cmd
docker compose cp api:/app/accuracy-report.json reports\accuracy\accuracy-report.json
```

Earlier results are in `backend/reports/`.

The rescore script recalculates from stored model output without calling the LLM again.

**Latest figures (Gemini 3.1 Flash Lite):**

| Benchmark | Size | Result |
| --- | --- | --- |
| Task candidates (rescored with corrected labels) | 3 transcripts, 6 candidates | precision 1.0, recall 1.0 |
| Decisions | 6 labelled | precision 1.0, recall 0.83, F1 0.91 |
| Open questions | 2 labelled | precision 1.0, recall 1.0 |
| Verification, item level | 13 adversarial cases | 6 true positive, 7 true negative, 0 errors |
| Verification, field level | 75 field checks | 0 errors |
| Scripted demo (2 Dec 2026) | 16-line meeting | 8 of 8 expectations, 7 decisions, 2 tasks (1 held), 15.2 s |

**Read these with care.** The datasets are tiny and synthetic: they are diagnostics, not production accuracy. The task score of 1.0 followed a label correction and a prompt update (the first run scored recall 0.8). The verification score rose from 0.85 to 0.92 to 1.0 across three runs while a scope guard was added in response to a failure in that same set, so it is tuned on its own test set. Add held-out cases and use a stronger or paid model before quoting any figure as general accuracy.

## Deployment

`backend/docker-compose.prod.yml` is a standalone production stack: Caddy (automatic TLS), a one-shot migration, API, worker, scheduler, PostgreSQL and Redis, plus rooms with `--profile rooms`.

1. Use a server with Docker, a DNS name and ports 80 and 443 open.
2. Create `backend/.env`. The guides mention `.env.production.example`, but it is not in the repository, so start from `.env.example`. Set `APP_ENV=production`, `DEBUG=false`, real providers, HTTPS URLs, all secrets, `DOMAIN`, `POSTGRES_PASSWORD` and `REDIS_PASSWORD`.
3. Check: `docker compose -f docker-compose.prod.yml run --rm api python scripts/check_production.py`
4. Start: `docker compose -f docker-compose.prod.yml up -d --build` (add `-f docker-compose.gpu.yml` for a GPU).
5. Create the administrator with `scripts/create_superuser.py`, then check `https://DOMAIN/health`.

**This stack serves the API only.** Build the front end separately with `VITE_API_URL` and host `dist/` yourself, with unknown paths falling back to `index.html`.

It has not been run on a real server. Full guide: `backend/docs/DEPLOYMENT.md`.

## Operations

- Retention for logs and tokens, scheduled database backups with a *tested restore*, and alerts for stuck jobs, failing mail or stale backups are operational follow-ups. A manual `pg_dump` command is in `DEPLOYMENT.md`.
- Back up `AUDIO_ENCRYPTION_KEY` and `TOKEN_ENCRYPTION_KEY` separately from the database and storage volume. Never regenerate them during routine deployments.
- Watch `docker compose logs worker` for assignment, reminder, digest and export activity.
- Complete live-provider acceptance in your real tenants: Microsoft Graph mail, Slack/Teams webhooks, Planner, Jira and both calendar providers all need real credentials, permissions and destination resources.

## Troubleshooting

| Problem | Check |
| --- | --- |
| Compose fails asking for a GPU or NVIDIA driver | Comment out `COMPOSE_FILE` in `backend/.env` |
| Upload says `AUDIO_ENCRYPTION_KEY is missing` | Set it, then `docker compose down` and `up -d` |
| Two-step setup returns 503 | Set `TOKEN_ENCRYPTION_KEY` |
| Processing stays `QUEUED` | The worker is not running or not reading `pipeline` |
| No emails | `MAIL_BACKEND=log` writes them to the logs; otherwise check **Manage** email history |
| Nobody can sign in with approval on and mail broken | Set `LOGIN_EMAIL_APPROVAL=false` |
| Registration refused | Add the email to the directory first |
| Transcript is always the same | Providers are still `mock` |
| Site or tunnel does not load | Look in the frontend window; if Vite took another port than 3000, stop the older server |
| `vite build` fails with `html-inline-proxy` | Keep styles in `boot.css`, not in a `<style>` block in `index.html` |
| Room joins but no media for remote people | Set `LIVEKIT_URL` and `LIVEKIT_NODE_IP` to a reachable address, or use TURN |

## Known limits

- **Accuracy evidence is small.** Benchmarks are tiny and synthetic; test chunking on genuinely long recordings and use held-out data.
- **Gemini transcription** has estimated timestamps, no confidence scores, and no diarization; combine it with per-speaker tracks, introductions or rooms for reliable naming.
- **PII redaction** is pattern-based, not NER. Raw transcripts remain in the database.
- **Integrations are one-way.** Calendar, Planner and Jira are manager-triggered snapshots; external edits are not imported. Calendar conflict checks cover only the connected primary calendar; Planner/Jira assignment needs explicit external-user mappings.
- **Microsoft mail** uses the same code path as Gmail but has not been exercised against a real account.
- **Production Compose/TLS** has not been run on a real server.
- **Indian-script PDFs** may need additional fonts.
- **Internet guests in rooms** need a public address or TURN relay.
- **Account deletion** anonymises the login but does not remove a person from audio, transcripts or the directory; organisations still need retention and legal-hold policies.
- **A free Gemini key** is rate-limited; it is suitable for demos, not sustained production load.
- **Production front end** is not included in the production Compose stack.
- **Microsoft sign-in** has no button in the UI.

## Documentation index

| Document | Contents |
| --- | --- |
| `ROLES.md` | Roles, permissions, job titles |
| `backend/docs/ARCHITECTURE.md` | Layers, entities, pipeline, trust rules |
| `backend/docs/DEPLOYMENT.md` | Production Compose, rate limiting, updating |
| `backend/docs/ROOMS.md` | Meeting-room contract and setup |
| `backend/docs/TESTING.md` | Test design and fixtures |
| `backend/docs/INTEGRATION_GUIDE.md` | Front-end integration and examples |
| `backend/docs/STAGE6_FIELD_LEVEL_VERIFICATION.md` | Field-level verification |
| `backend/docs/STAGE10_1…10_5_*.md` | Privacy, TOTP, encrypted audio, PII redaction, SSO hardening |
| `backend/docs/STAGE11_1…11_6_*.md` | Minutes approval and revision, digests, escalation, chat, task exports, calendars |
| `backend/docs/postman/` | Postman collection |

## License

MIT. Copyright (c) 2026 Sourodeep Ghosh. See [`LICENSE`](LICENSE).
