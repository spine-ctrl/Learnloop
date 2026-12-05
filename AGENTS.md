# LearnLoop agent rules

Read this file at the start of every work session. It is the contract for how this
project is built. Never use Git unless the user explicitly asks for it.

## 1. Approved stack

- **Web:** React + TypeScript + Vite.
- **Routing and data:** React Router, TanStack Query, React Hook Form, Zod (confirmed at B0).
- **Styling:** CSS variables plus CSS Modules, Outfit, Tabler icons.
- **Backend:** Python 3.14 with Flask 3, API-first under `/api/v1`.
- **API layer:** flask-smorest and marshmallow, generating OpenAPI 3 and Swagger UI.
- **Data access:** SQLAlchemy 2 and Alembic.
- **Database:** PostgreSQL 18 locally during development.
- **File storage:** a storage interface with a local-disk adapter now; object storage only after hosting is chosen.
- **Authentication:** token-capable opaque sessions, `HttpOnly` cookie for web and bearer token for a future Android client. No JWTs. Passwords use Argon2id.
- **Later:** Kotlin and Jetpack Compose for Android, sharing the same backend.

Excluded from the MVP: Redis, Celery, Elasticsearch, Kubernetes, microservices,
GraphQL, machine learning, dark mode, Follow/Following, and a points ledger.

## 2. API-first rules

- Every API route lives under `/api/v1`. Breaking changes require `/api/v2`.
- Use JSON, UTF-8, `snake_case`, UUID IDs, and ISO 8601 UTC timestamps.
- Wrap a single object as `{ "data": ... }`. Lists add `meta` with pagination.
- Errors are always RFC 9457 `application/problem+json`, never HTML. Include a stable `code`, `request_id`, and field errors when relevant.
- Put business rules only in the backend. Web and Android are thin clients of one API.
- Keep storage behind an interface. Application code must not know whether bytes are on local disk or in object storage.
- Use parameterized queries through SQLAlchemy. Never build SQL with string interpolation of user input.
- Public GETs may use an `ETag`; authenticated responses are `private, no-store`.
- Pagination uses `page` and `page_size`, default 20, maximum 50.

## 3. Design rules

The authoritative design file is `/design/DESIGN.md` (repo-relative `design/DESIGN.md`).
Images in `design/` are reference only; never infer rules from them when text and images disagree.

- Define every colour as a CSS variable. Design tokens come from `/design/DESIGN.md`.
- Use Outfit in `rem` for all type; fallback to `system-ui, sans-serif`.
- Use Tabler outline icons at about 22 px. Import icons individually (one icon module per import), not as a whole icon set.
- No photos, no emoji, no 3D avatars, no gradients, no stock imagery.
- Light mode only for the MVP, but keep colours tokenized so dark mode can be added later.
- Use black chrome, pastel meaning-based cards, the dashed green study path, and flat depth as specified.
- Every icon-only button needs an `aria-label`. Active navigation uses `aria-current`. Touch targets are at least 44 px.

## 4. Quality rules

- Hand-written source files stay under 300 lines. Generated lockfiles, build output, and virtual environments are exempt.
- No TODO markers, placeholder prose such as lorem ipsum, or abandoned commented-out code.
- All SQL is parameterized. Use SQLAlchemy ORM or `text()` with bound parameters.
- Every feature ships with tests. A change without a test, or a test that only repeats the implementation, is not finished.
- `check` means lint + tests + build, and it must be green before a stage ends. Run it with `./scripts/check.sh`.
- Keep files small, named clearly, and consistent with nearby code. Explain new dependencies in beginner terms before adding them.

## 5. Stage protocol

1. Read `AGENTS.md`, `BLUEPRINT-SUMMARY.md`, and `PROGRESS.md`.
2. Do ONLY the current stage. Do not start later stages.
3. Run `check` and fix everything until it is green.
4. Smoke-test what you built (start it and exercise the real endpoints or screens).
5. Re-read the files you changed and look for bugs, unsafe defaults, and rule violations.
6. Update `PROGRESS.md` with what was done, what was verified, known issues, and every file created or changed.
7. Write a short beginner-friendly note on what you built and why.
8. After `check` is green, publish with `./scripts/publish.sh "<stage-name>" "<message>"`. If there is nothing to commit, say so.
9. Stop and report.

Git rules: use the publish script for commits/pushes. Never use `git add -f`, never use `--no-verify`, and never force-push. If a hook blocks something, fix the cause instead of bypassing it.
