# WebGuard AI

A frontend-only demo product for website growth intelligence: analyze a site, surface what matters, and grow faster.

## Pages

- `index.html` — Landing page (hero with dashboard preview, features, how it works, AI advisor chat, growth score, growth plan, pricing)
- `signin.html` — Sign-in page (demo auth, validation, remember-me, redirect to dashboard)
- `dashboard/index.html` — Dashboard app (score overview, issues, pages, growth plan)

## Structure

```
├── index.html              Landing page
├── signin.html             Sign-in page
├── css/
│   ├── style.css           Landing + sign-in styles
│   └── signin.css          Sign-in page styles
├── js/
│   ├── script.js           Landing page logic
│   └── signin.js           Sign-in logic
└── dashboard/
    ├── index.html
    ├── css/style.css
    └── js/
        ├── data.js         Demo dashboard data
        └── script.js       Dashboard logic
```

## Run locally

```
python -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000/index.html`.

## Notes

- Frontend-only: no backend, no build step, no dependencies.
- All auth, AI replies, and data are simulated client-side.