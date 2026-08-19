# WebGrowth AI — Authentication Backend

Real authentication API for the WebGrowth AI frontend: registration, login, logout and DB-backed sessions. Express 5 + SQLite (Node built-in `node:sqlite`). Authentication only — no crawler, AI, or analytics modules yet.

## Requirements

- Node.js >= 24 (uses the built-in `node:sqlite` module — no native builds, no external DB server)

## Setup

```bash
npm install
cp .env.example .env   # then edit secrets
npm run migrate        # creates backend/data/webgrowth.db
npm start              # starts on port 4000 (http://127.0.0.1:4000)
```

Development (auto-restart):

```bash
npm run dev
```

## Configuration (.env)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `DATABASE_PATH` | `./data/webgrowth.db` | SQLite file (or `:memory:`) |
| `ALLOWED_ORIGIN` | `http://127.0.0.1:8000,http://localhost:8000` | Comma-separated CORS allowlist (must match the site origin exactly — no `*`) |
| `SESSION_SECRET` | `dev-secret-change-me` | Signed-cookie secret. A warning is logged when left at default |
| `BCRYPT_COST` | `12` | bcrypt hash rounds |
| `NODE_ENV` | `development` | `production` enables HSTS + `Secure` session cookies |

## Endpoints

Base: `http://127.0.0.1:4000`. All responses use `{ success, data }` or `{ success: false, error: { code, message } }`.

| Method & path | Description |
| --- | --- |
| `GET /api/health` | Liveness probe (`{ status: "ok" }`) |
| `POST /api/auth/register` | Create account. `{ name, email, password }` → `201` + auto-login session cookie. `409 EMAIL_EXISTS`, `400 VALIDATION_ERROR` |
| `POST /api/auth/login` | `{ email, password, remember? }` → `200` + session cookie (24h, or 30d with `remember: true`). Generic `401 INVALID_CREDENTIALS` for wrong password or unknown email |
| `POST /api/auth/logout` | Invalidates the current session; clears the cookie |
| `GET /api/auth/me` | Current user (safe object, no hash). `401 UNAUTHENTICATED` when not logged in |
| `GET /api/auth/protected` | Test endpoint reachable only with a valid session |

Validation rules: name required (register only), email format required, password 8–128 characters with at least one letter and one number.

## Security

- Passwords hashed with bcrypt (cost 12). Hashes are never returned.
- Sessions are random 64-hex tokens stored server-side; cookie `wga_session` is `HttpOnly`, `SameSite=Lax`, `Secure` in production.
- Generic login errors (no user enumeration); emails normalized lowercase, unique case-insensitively.
- Rate limiting: 10 failed logins / 15 min (successful attempts don't count), 20 registrations / 15 min, global 120 req / min.
- CORS: explicit origin allowlist only; requests from other origins get no CORS headers.
- Helmet defaults + frame-denial (`X-Frame-Options: DENY`), non-JSON POST bodies rejected (415), no stack traces in errors.
- Session cleanup task deletes expired rows; TTL is enforced both in SQL and on read.

## Tests

```bash
npm test    # node --test, in-memory DB, 37 checks
```

Covers registration/login/logout/me flows, validation, duplicate emails, enumeration resistance, expired-session handling, remember-me cookie ages, rate-limit lockout, and security headers/CORS.

## Swapping SQLite for Postgres later

Database access is isolated in `src/database/` and models. The schema (`src/database/migrations/001_auth.sql`) is plain SQL; a Postgres adapter can replace `connection.js` with a driver built on the same interface (`DatabaseSync`-compatible `prepare`/`run`/`all`/`get`), and the migrations runner switch to a Postgres client. No route or service code changes are required.

## Error codes

`VALIDATION_ERROR` (400), `EMAIL_EXISTS` (409), `INVALID_CREDENTIALS` (401), `UNAUTHENTICATED` (401), `RATE_LIMITED` (429), `NOT_FOUND` (404), `INTERNAL` (500).