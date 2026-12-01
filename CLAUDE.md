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
cd client && npx vitest run src/pages/Nutrition.test.jsx
cd client && npm run lint
cd client && npm run build
```

## Architecture

**API wiring.** The client always calls relative `/api/...` URLs. In dev, the Vite proxy (`client/vite.config.js`) forwards these to `http://localhost:3001`, so the server must be running for the UI to load data.

**"Auth" is identity selection, not security.** Passwords are stored and compared in plaintext. The login "token" is just the user id as a string. Every request picks its user in `getUserId()` (`server/index.js`): first the `x-user-id` header, then the `?user_id=` query param, and **user 1 if neither is set**. On the client, `AuthContext.jsx` keeps the current user in localStorage (`liftoff_user`, with a fallback to the old `liftapp_user` key) and exposes `authFetch`, which adds the `x-user-id` header. Data-fetching components must use `authFetch` from `useAuth()` rather than plain `fetch`, or their requests will silently act as user 1. When the app starts with no saved user, or after logout, it automatically logs in as the seeded test account through `/api/auth/test-login`.

**Dates and times are always local.** Never derive a calendar date with `toISOString()`: that is UTC and puts evening entries on tomorrow. The client computes dates with `client/src/lib/dates.js` (`localDateString`, `addDays`, `nowTimeHHMM`) and always sends `date` to the log API, because "today" depends on the user's timezone, not the server's. `server/db.js` has its own `localDateString` for seeding. Client tests run with `TZ=America/New_York` (set in `vite.config.js`) so UTC mistakes fail them. (The Lifts and Weights pages still use `toISOString()`; they have not been reworked yet.)

**Database.** `server/db.js` opens `server/liftapp.db` (git-ignored, WAL mode, foreign keys on), or the path in `LIFTAPP_DB` if set (server tests use `:memory:` via `server/jest.setup.js`) and runs `CREATE TABLE IF NOT EXISTS` every time it is loaded. There is no migration framework. To add a column to an existing database, use the `ensureColumn(table, column, definition)` helper. It then seeds a `testuser` / `password123` account ("Alex (Testing Account)", `is_test_account = 1`) with foods, 7 days of food logs, lifts with progress entries, and weigh-ins, all dated relative to today. Each seed step only runs if that table is empty for the test user. Every data table has a `user_id` column that defaults to 1. `daily_food_logs` stores copied (denormalized) name and macro values, so a log entry keeps its numbers even after its library food is edited or deleted (`food_id` is set to NULL on delete). Each entry also has `logged_at` (local time of day, `HH:MM`; there are no breakfast/lunch/dinner slots, the day is a timeline) and `cal_/protein_/carbs_/fat_per_serving`, so `PUT /api/logs/:id` can rescale macros exactly when servings change. Older rows are backfilled on startup by `backfillLogColumns()`. `server/db.json` is a leftover from an earlier version and is unused.

**Server structure.** All routes are in a single file, `server/index.js`, grouped as auth/profile, foods, logs (including `/api/logs/stats`), lifts (with nested `/:id/progress` and `/:id/entry`), and weights. The file exports `app` and calls `listen` only when `require.main === module`, which lets supertest import it. Food and log routes are wrapped in `handle()`, which turns a thrown `BadRequest` (from the `nonNegative` / `requiredName` / `validDate` / `validTime` helpers) into a 400 with a readable message; every food and log query is scoped by `user_id`, so other profiles get 404. `GET /api/logs` requires `?date=YYYY-MM-DD`. Server tests run against a fresh in-memory database per test file (seeded the same way as the real one); `logs.test.js` covers the log and food rules, including cross-profile isolation.

**Client structure.** `App.jsx` defines the routes (`/nutrition`, `/lifts`, `/weights`; `/` and `/foods` redirect to `/nutrition`) and wraps the app in `AuthProvider`. The Nutrition page (`pages/Nutrition.jsx`) has three tabs: **Today** (`components/nutrition/DayNav`, `DailyProgress`, `AddEntryForm`, `EntryTimeline`, with data from `hooks/useDayLog.js`), **My Foods** (`FoodLibrary`), and **Stats** (the older `NutritionStats` + `MacroChart`). API calls go through `lib/api.js` (`apiJson`), which surfaces the server's error message; forms show errors inline rather than with `alert()`. Nutrition styles live in `styles/nutrition.css` with an `nt-` prefix. `index.html` loads Pico CSS globally, which makes buttons full-width and adds block margins, so that stylesheet starts with a small reset scoped to `.nt-page`. `authFetch` is memoized on the user id, so it is safe as an effect dependency. Per-user goals (calories, macros, weight) live on the `users` row and are edited through `PUT /api/auth/profile` in the `AuthModal` "goals" tab. Client tests mock `global.fetch` with handlers keyed on the URL. `src/setupTests.js` mocks `react-chartjs-2` because jsdom has no canvas, so charts appear in tests as `data-testid="mock-line-chart"` / `"mock-bar-chart"`.
