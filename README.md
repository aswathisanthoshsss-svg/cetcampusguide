# CET Campus Guide

A campus guide & interactive map web app for College of Engineering
Trivandrum (CET) freshers — academics, campus map with routing,
community/clubs, student life info, and an admin panel for editing
content.

## Project structure

```
cet-guide/
├── server.js              Backend: zero-dependency Node HTTP server (ESM)
├── package.json
├── data/
│   ├── cet-data.json       Curated CET content (contacts, HODs, locations, brand tokens)
│   └── users.json          Created automatically on first signup
└── public/                 Frontend (everything the browser loads)
    ├── index.html
    ├── style.css            External stylesheet (CET heritage-blue / champagne-gold theme)
    ├── api-client.js        fetch() wrapper for talking to /api/*
    ├── app.js               App logic: auth, nav, sections, Leaflet map, admin tools
    └── assets/
        ├── logo.jpeg
        ├── campus-building.jpeg
        └── campus-story.jpeg
```

This split is the standard separation:
- **Frontend** = everything in `public/` (HTML, CSS, JS, images). This is what
  the browser downloads and runs.
- **Backend** = `server.js` + `data/`. This is what runs on the server, stores
  data on disk, and exposes the JSON API.

## Run it

No `npm install` needed — the server only uses Node's built-in modules.

```bash
node server.js
```

Then open **http://localhost:3000**.

To use a different port:

```bash
PORT=4000 node server.js
```

## Logging in

- **Admin demo account:** `admin@cet.edu` / `admin123`
- **Student:** sign up with any email + a password of 4+ characters, or
  click **"Try Student Demo"** on the login screen for an instant account.
- Signing up as **Administrator** requires the admin access code `admin123`
  (set in `server.js`, change it before deploying anywhere public).

## API reference

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/session` | Current logged-in user (reads the auth cookie) |
| POST | `/api/auth/register` | Create an account (`name`, `email`, `password`, `role`, `adminCode`) |
| POST | `/api/auth/login` | Log in (`email`, `password`) |
| POST | `/api/auth/logout` | Clear the auth cookie |
| GET | `/api/profile` | Logged-in user's profile |
| POST | `/api/profile` | Update profile fields |
| GET | `/api/cet` | Full curated dataset |
| GET | `/api/contacts` | Office / hostel / emergency contacts |
| GET | `/api/hods` | Heads of department |
| GET | `/api/facilities` | Labs, library, research centres |
| GET | `/api/locations` | Campus map locations |
| POST | `/api/locations` | Add a location (admin tool) |
| PUT | `/api/locations/:id` | Update a location |
| DELETE | `/api/locations/:id` | Remove a location |
| GET | `/api/guide` | Editable guide content (checklist, academics, clubs, life info) |
| POST | `/api/guide` | Save edited guide content (admin tool) |
| GET | `/api/style-guide` | Brand palette / typography tokens |

## Data

`data/cet-data.json` holds the curated CET content — contacts, HODs,
facilities, brand palette, and starter map locations — sourced from
`cet.ac.in`. `data/users.json` is created the first time someone signs up
and stores hashed passwords (PBKDF2, salted) — never plaintext.

## Notes on the auth model

This is a lightweight demo-grade auth system intended for a guide app, not
a production identity system:
- Passwords are hashed with PBKDF2 + per-user salt.
- Sessions are a signed (HMAC) cookie token, not a database session table.
- There's a hardcoded admin login (`admin@cet.edu` / `admin123`) for quick
  testing — change or remove this before any real deployment.
