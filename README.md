# LearnLoop

LearnLoop is a peer-to-peer learning resource repository. This repository is being
built one stage at a time from `BLUEPRINT-SUMMARY.md` and `design/DESIGN.md`.

## Current stage

Stage C10: admin part 1. Staff get an overview with workload tiles, a 14-day
views and downloads chart, content gaps and top lists; a role-gated moderation
queue with status tabs and a review dialog containing a checklist, reason and
note; and a reports inbox with status filters, resolve/dismiss decisions,
hide/remove actions, stored decision metadata and an admin-only audit panel.
The moderation and reports cards stack cleanly on mobile. The contributor
profiles, settings, updates timeline and feedback dialog from C9 remain, as do
the library from C8, the upload wizard and my uploads from C7, the resource page
from C6 and Explore and Topics from C5. The API still supports
the B3 upload lifecycle, B4 search, B5 library and moderation, admin analytics,
user controls, announcements, a feedback inbox, category management, public
contributor pages, process probes, and a generated OpenAPI document covering
every endpoint. See `API.md` for the client contract.

## Requirements

- Fedora Workstation 44 or another Unix-like machine
- Python 3.14.10 (a local virtual environment is created by setup)
- Node 24.18.0 and npm 11.16.0
- PostgreSQL 18.6 running locally with role `learnloop` and databases `learnloop`
  and `learnloop_test`

## First setup

1. Copy `.env.example` to `.env` and fill in your own database password and a
   random secret key. Do not share the real `.env`.
2. Run `./scripts/setup.sh`. This creates `.venv`, installs Python packages, and
   installs web packages.

## Run locally

- API: `make run-api` (serves `http://127.0.0.1:5000`)
- Web: `make run-web` (serves `http://127.0.0.1:5173` and proxies `/api` to the API)

The web dev server proxies API traffic, so no browser CORS setup is needed.

Apply the schema and seed the eight subjects with:

```bash
make migrate
make seed
```

Both commands read `DATABASE_URL` from `.env`. `make seed` is safe to run again.

## Dev login

The subject seed does not create a user. Create the local demo account, then start
the API and web app:

```bash
make migrate
make seed-demo
make run-api
```

In another terminal:

```bash
make run-web
```

If `make` is not installed, the same steps are:

```bash
(cd backend && ../.venv/bin/python -m alembic -c alembic.ini upgrade head)
.venv/bin/python scripts/seed_demo.py
(cd backend && ../.venv/bin/python -m flask --app app:create_app run --port 5000)
```

Then in another terminal: `(cd web && npm run dev)`.

Open `http://localhost:5173` and log in with:

- Email: `demo@learnloop.test`
- Password: `DemoPass123!`

`make seed-demo` is safe to run again. It resets the demo password, marks the
email verified, unlocks the account and restores the grade 10 Science and
Mathematics profile. It refuses to run outside `FLASK_ENV=development`.

If the login page still says the email or password is incorrect, check that
`make run-api` and `make seed-demo` use the same `DATABASE_URL` from `.env`, then
run `make seed-demo` again. Repeated failed attempts are rate limited: wait 60
seconds after five failures from one address, or run `make seed-demo` to clear
the 15-minute lock caused by five wrong passwords.

## Varied sample data

For Explore filters, pagination, reports and moderation screens, load the larger
development data set:

```bash
make sample-data
```

It creates 36 resources across every subject and file type, pending and rejected
uploads, reviews, saved items, collections, reports, feedback and announcements.
It also creates three role accounts:

- Student: `student@learnloop.test` / `StudentPass123!`
- Moderator: `moderator@learnloop.test` / `ModeratorPass123!`
- Admin: `admin@learnloop.test` / `AdminPass123!`

`make sample-data` refuses to run outside `FLASK_ENV=development` and is safe to
run again.

## Check

Run `./scripts/check.sh` or `make check`. It runs lint, backend tests, frontend
tests, and a production build. A stage is not finished until this is green.

## Git setup (one time)

This project publishes source code to `https://github.com/spine-ctrl/Learnloop.git`.
Only allowlisted source/config files are committed. Personal files, docs, uploads,
databases, secrets, and build output stay local and are ignored.

Enable the committed hooks once per clone:

```bash
git config --local core.hooksPath scripts/git-hooks
git config --local user.name "spine-ctrl"
git config --local user.email "<github-id>+spine-ctrl@users.noreply.github.com"
```

Use your GitHub noreply email (`<id>+spine-ctrl@users.noreply.github.com`).
The hooks block commits/pushes that include non-allowlisted files, files over 2 MB,
likely secrets, or personal data. If a hook blocks something, fix the cause (do not
bypass it). `gitleaks` is used when installed; otherwise the built-in regex scan runs.

## Publish a stage

Run this only after `./scripts/check.sh` is green:

```bash
./scripts/publish.sh "<stage-name>" "<message>"
```

The script verifies the `origin` remote, runs checks, shows what will be added,
runs the pre-commit checks, commits, and pushes to `origin main` (never force).

Rules: never use `git add -f`, never use `--no-verify`, and never force-push.

## API surface at B6

| Route group | Purpose |
|---|---|
| `GET /api/v1/health` | Reports service and database status |
| `GET /api/v1/openapi.json`, `GET /api/v1/docs` | Generated OpenAPI 3 document and Swagger UI |
| `/api/v1/auth/csrf` | Issues the double-submit CSRF cookie and token |
| `/api/v1/auth/register`, `/login`, `/token`, `/refresh`, `/logout` | Sessions for web cookies and Android bearer tokens |
| `/api/v1/auth/me`, `PATCH /auth/me`, `PUT /auth/me/subjects` | Profile and onboarding |
| `/api/v1/auth/email/...`, `/auth/password/...` | Verification, email change, forgot and reset |
| `/api/v1/auth/sessions`, `/auth/export`, `/auth/account` | Session list, data export, account deletion |
| `/api/v1/admin/users/{id}/status` | Administrator suspend and unsuspend |
| `GET /api/v1/meta` | Upload limits, file types, hosts, grades, levels and categories |
| `GET /api/v1/categories`, `/categories/{slug}` | Browse categories; `active=true` limits to upload choices |
| `GET /api/v1/tags?q=` | Tag autocomplete with resource counts |
| `POST|GET /api/v1/resources` | Create a file or video-link resource; search, filter, sort and page published resources |
| `GET|PATCH|DELETE /api/v1/resources/{id}` | Read, edit and soft-delete a resource |
| `GET /api/v1/resources/recent`, `/popular`, `/{id}/related` | Discovery lists bounded by `limit` |
| `POST /api/v1/resources/{id}/view` | Count one view per visitor session |
| `GET /api/v1/resources/{id}/download`, `/preview` | Issue a short-lived signed file URL |
| `POST /api/v1/admin/tags/merge` | Admin-only tag merge with an audit action |
| `GET /api/v1/admin/overview` | 14-day views/downloads, top resources, searches and contributors |
| `POST /api/v1/feedback`, `GET\|PATCH /api/v1/admin/feedback` | Feedback submission and moderator inbox |
| `GET /api/v1/announcements`, `/contributors/top`, `/users/{id}` | Public announcements and read-only contributor profiles |
| `GET\|POST\|PATCH\|DELETE /api/v1/admin/announcements` | Admin announcement composer with audiences and scheduling |
| `GET\|PATCH /api/v1/admin/users`, `POST /admin/users/{id}/sign-out-everywhere` | Admin user search, roles, suspension and session revocation |
| `GET\|POST\|PATCH\|DELETE /api/v1/admin/categories`, `PUT /admin/categories/order` | Admin category create, edit, tint, active flag and order |
| `GET /api/v1/admin/audit` | Admin audit trail of moderation and admin actions |
| `GET /healthz`, `GET /readyz` | Process liveness and database/storage readiness |
| `GET /api/v1/me/uploads` | List the signed-in contributor's resources |
| `PUT\|DELETE /api/v1/me/saved/{id}`, `GET /api/v1/me/saved` | Save, unsave and list resources with study status |
| `PUT /api/v1/me/saved/{id}/study-status`, `GET /api/v1/me/library/stats` | Study toggle and library counts |
| `/api/v1/me/collections` | Create, list, rename, delete, reorder and share ordered study paths |
| `GET /api/v1/collections/share/{token}` | Read-only public collection |
| `GET /api/v1/me/dashboard`, `/me/updates` | Dashboard aggregates and uploader review updates |
| `GET\|PUT /api/v1/resources/{id}/ratings`, `/rating` | Rating summary and my editable rating |
| `GET\|POST /api/v1/resources/{id}/comments`, `/comments/{id}` | Comments with author edit and delete |
| `POST /api/v1/resources/{id}/reports`, `/admin/reports` | Reports and moderator decisions |
| `/api/v1/admin/moderation`, `/admin/resources/{id}/...` | Queue and approve, reject, request changes, hide, remove, restore |
| `GET /api/v1/files/{key}` | Serve signed bytes with safe download or inline headers |
| Any unknown `/api/v1` route | RFC 9457 `application/problem+json` error |

All API responses include `X-Request-ID`. Web state changes need
`X-CSRF-Token` from `GET /api/v1/auth/csrf`; bearer-token requests do not.
Verification and password-reset tokens are printed to the API console during
development because no email provider is configured yet. Uploading requires a
verified email, accepts at most 20 MiB per file, checks real file content, and
only allows HTTPS video links from the approved host list. Search accepts
`q`, `category`, `grade`, `level`, `language`, `file_type`, `tag`, `min_rating`,
`owner_id`, `sort`, `page` and `page_size`; only published resources appear.
File URLs are HMAC signed, expire after five minutes, and stop working when a
resource is hidden or deleted. `API.md` explains the browser and Android
authentication flows and summarizes every route; `/api/v1/openapi.json` is the
machine-readable source of truth.

## Project map

- `AGENTS.md` — working rules and stage protocol.
- `API.md` — human guide to authentication and every API route group.
- `BLUEPRINT-SUMMARY.md` — approved product and stack decisions.
- `design/DESIGN.md` — authoritative visual specification.
- `PROGRESS.md` — stage log, verification, and known issues.
- `backend/app` — Flask application factory, config, database, errors, storage.
- `backend/app/core` — session, CSRF, password hashing, upload limits, and rate limits.
- `backend/app/services` — business rules for identity, accounts, uploads,
  resources, search, taxonomy, discovery, library, collections, dashboard,
  community, moderation, admin operations, announcements, feedback, public
  profiles, system probes, serializers, and counters.
- `backend/app/models` — SQLAlchemy tables for the whole approved schema.
- `backend/app/seed.py` — repeatable seed for the eight subject categories.
- `backend/migrations` — eight Alembic revisions covering the full schema.
- `backend/tests` — backend tests, including migration and constraint tests.
- `web/src` — React, TypeScript, routing, API client, and design tokens.
- `scripts/setup.sh` — dependency installation.
- `scripts/check.sh` — lint + tests + build.

## Beginner note

The backend is the single source of truth. The web app asks it for data through a
small client and displays what comes back. Uploaded bytes live behind a storage
interface: today they are files on disk, later they can move to cloud storage
without changing the resource rules. Download links are signed, so a client never
needs a special permission to fetch a file — it must present a short-lived URL
that the API created. Search is also a backend rule: the same keyword, filter,
sort and page contract will drive the web screens and a future Android app, so
neither client can accidentally expose a resource that is still in review.

The API contract is also a backend rule. `API.md` explains it in words, and
`/api/v1/openapi.json` is generated from the real Flask routes and schemas, so
a future Android client can generate its models instead of copying web
assumptions. Admin changes and their audit entries commit together; a change
cannot be applied silently if the audit write fails.

Colours live in CSS variables so the visual rules in `design/DESIGN.md` stay in
one place.


