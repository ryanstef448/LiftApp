# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

"Lift Off": a nutrition and lifting-progress tracker. Two independent npm packages, each with its own `node_modules` and lockfile:

- `server/`: Express 5 + better-sqlite3 (CommonJS), port 3001
- `client/`: React 19 + Vite (aliased to `rolldown-vite`) + react-router 7 + Chart.js (ESM), port 5173

The root `package.json` only holds proxy scripts; it has no dependencies. Run `npm install` inside `server/` and `client/` separately.

## Commands

Run the backend and frontend at the same time, in two terminals:

```bash
npm run server          # from root, or: cd server && npm start   (npm run dev = node --watch)
npm run client          # from root, or: cd client && npm run dev
```

Server (Jest + supertest):
```bash
cd server && npm test
cd server && npx jest auth.test.js              # single file
cd server && npx jest -t "logs in directly"     # single test by name
```

Client (Vitest + Testing Library, jsdom):
```bash
cd client && npm test                            # watch mode
cd client && npx vitest run src/pages/Lifts.test.jsx
cd client && npm run lint
cd client && npm run build
```

## Architecture

**API wiring.** The client always calls relative `/api/...` URLs. In dev, the Vite proxy (`client/vite.config.js`) forwards these to `http://localhost:3001`, so the server must be running for the UI to load data.

**"Auth" is identity selection, not security.** Passwords are stored and compared in plaintext. The login "token" is just the user id as a string. Every request picks its user in `getUserId()` (`server/index.js`): first the `x-user-id` header, then the `?user_id=` query param, and **user 1 if neither is set**. On the client, `AuthContext.jsx` keeps the current user in localStorage (`liftoff_user`, with a fallback to the old `liftapp_user` key) and exposes `authFetch`, which adds the `x-user-id` header. Data-fetching components must use `authFetch` from `useAuth()` rather than plain `fetch`, or their requests will silently act as user 1. When the app starts with no saved user, or after logout, it automatically logs in as the seeded test account through `/api/auth/test-login`.

**Database.** `server/db.js` opens `server/liftapp.db` (git-ignored, WAL mode, foreign keys on) and runs `CREATE TABLE IF NOT EXISTS` every time it is loaded. There is no migration framework. To add a column to an existing database, use the `ensureColumn(table, column, definition)` helper. It then seeds a `testuser` / `password123` account ("Alex (Testing Account)", `is_test_account = 1`) with foods, 7 days of food logs, lifts with progress entries, and weigh-ins, all dated relative to today. Each seed step only runs if that table is empty for the test user. Every data table has a `user_id` column that defaults to 1. `daily_food_logs` stores copied (denormalized) name and macro values, so a log entry keeps its numbers even after its library food is edited or deleted (`food_id` is set to NULL on delete). `server/db.json` is a leftover from an earlier version and is unused.

**Server structure.** All routes are in a single file, `server/index.js`, grouped as auth/profile, foods, logs (including `/api/logs/stats`), lifts (with nested `/:id/progress` and `/:id/entry`), and weights. The file exports `app` and calls `listen` only when `require.main === module`, which lets supertest import it. Server tests run against the real `liftapp.db` (no separate test database), so they create uniquely named users such as `testrunner_<timestamp>` and depend on the seeded test account existing.

**Client structure.** `App.jsx` defines the routes (`/nutrition`, `/lifts`, `/weights`; `/` and `/foods` redirect to `/nutrition`) and wraps the app in `AuthProvider`. The Nutrition page is assembled from the `Nutrition*` and `MacroChart` components. Per-user goals (calories, macros, weight) live on the `users` row and are edited through `PUT /api/auth/profile` in the `AuthModal` "goals" tab. Client tests mock `global.fetch` with handlers keyed on the URL. `src/setupTests.js` mocks `react-chartjs-2` because jsdom has no canvas, so charts appear in tests as `data-testid="mock-line-chart"` / `"mock-bar-chart"`.
