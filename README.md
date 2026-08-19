# WebGuard AI (WebGrowth AI)

Website growth intelligence: analyze a site, surface what matters, and grow faster. Static frontend served over HTTP, paired with a real authentication backend (`backend/`).

## Pages

- `index.html` — Landing page (hero, features, how it works, AI advisor chat, growth score, growth plan, pricing)
- `signin.html` — Sign-in page (real API login, validation, remember-me, redirect to dashboard)
- `signup.html` — Create account (real API registration, inline validation)
- `dashboard/index.html` — Dashboard app (score overview, issues, pages, AI advisor, growth plan, help center)
- `dashboard/index.html#/help` — Help & Support center (searchable guides, FAQ, troubleshooting)

## Structure

```
├── index.html              Landing page
├── signin.html             Sign-in page
├── signup.html             Sign-up page
├── css/
│   ├── style.css           Landing + auth page styles
│   └── signin.css          Auth pages styles
├── js/
│   ├── config.js           Public API configuration (WGA_CONFIG.apiBase)
│   ├── script.js           Landing page logic
│   ├── signin.js           Real sign-in flow (POST /api/auth/login)
│   └── signup.js           Real sign-up flow (POST /api/auth/register)
├── dashboard/
│   ├── index.html
│   ├── css/style.css
│   └── js/
│       ├── config.js       Dashboard API configuration
│       ├── data.js         Demo dashboard data
│       ├── api.js          Data services
│       ├── script.js       Dashboard logic
│       └── auth-guard.js   Session guard (/me) + logout hook
└── backend/                Express + SQLite auth API (see backend/README.md)
```

## Run locally

Terminal 1 — static site:

```
python -m http.server 8000 --bind 127.0.0.1
```

Terminal 2 — auth API (requires Node.js >= 24):

```
cd backend
npm install
npm run migrate
npm start
```

Then open `http://127.0.0.1:8000/index.html`. Both servers must run from **127.0.0.1** (the API's CORS allowlist only permits the local origins declared in `ALLOWED_ORIGIN`).

## Backend

Authentication only — registration, login, logout, session persistence. See [`backend/README.md`](backend/README.md) for setup, endpoints, and tests.

## Notes

- Auth, AI replies, and analytics data are simulated client-side except for real user accounts and sessions.
- The dashboard falls back to demo mode when the API is unreachable, and redirects to sign-in when the session expires.