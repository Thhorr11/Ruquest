# RUNQUEST

**Run Smarter. Get Stronger. Stay Consistent.**

RUNQUEST is a mobile-first Progressive Web Application (PWA) built with Next.js App Router, TypeScript, Tailwind CSS, MapLibre GL JS, Recharts, IndexedDB, and Supabase. It combines live browser GPS and manual running logs, runner-focused home strength templates, a weekly training planner, performance analytics, recovery check-ins, and server-authoritative RPG progression.

## Features Included in MVP

- **Authentication & Onboarding**: Email/password registration, sign-in, sign-out, password reset flow, and a 3-step runner onboarding profile (personal info, running baseline, goals, preferred days, equipment mode, private injury notes).
- **Running Tracker**: Browser Geolocation (`watchPosition`) with configurable accuracy/smoothing filters, live pace and distance telemetry, IndexedDB interrupted-session recovery, MapLibre GL JS route map, cumulative-distance kilometer splits, and full manual running entry.
- **Home Strength Training**: Starter templates (Workout A: Lower Body Foundation, Workout B: Posterior Chain & Stability), interactive set/rep/load logger with skip and exercise replacement, progressive overload guidance, and a 14-exercise catalog across all 7 runner muscle groups.
- **Weekly Training Planner & Recovery**: 7-day configurable schedule, reschedule/skip/replace modal, weekly adherence (excluding planned rest days), daily 1-5 readiness/sleep/soreness/fatigue/motivation check-in with separate pain tracking and non-medical guidance.
- **Healthy RPG Gamification**: Runner character level, rank progression (`Beginner Runner` to `Legendary Runner`), idempotent server-authoritative XP transactions with daily/weekly volume caps, adaptive daily/weekly/monthly quests, 10 database-defined achievements, and rest-day-safe weekly streaks.
- **Performance Analytics**: Weekly distance, pace progression, session training load (`duration x RPE`), strength consistency charts, valid-run Personal Records (1K, 3K, 5K, 10K), and goal progress tracking.
- **PWA & Privacy**: Web App Manifest, Service Worker caching, IndexedDB offline sync queue, private-by-default data, JSON full data export, and account deletion.

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Leave `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` blank to run immediately with the built-in local dev server persistence + IndexedDB offline sync, or populate them to connect to Supabase.
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

See `.env.example`:

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | For cloud mode | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For cloud mode | Supabase public anon key (safe for browser; protected by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | For cloud mode | Server-only service role key used strictly inside server routes for XP ledger RPC and account deletion. Never expose to the client. |
| `NEXT_PUBLIC_APP_URL` | Optional | Base URL for auth redirects (default `http://localhost:3000`) |
| `NEXT_PUBLIC_MAP_TILE_URL` | Optional | OpenStreetMap-compatible raster tile template |

## Supabase Database Setup

Apply the SQL migrations in order via the Supabase CLI or SQL Editor:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_and_functions.sql`
3. `supabase/seed.sql`

## Testing & Verification

```bash
npm run typecheck
npm run test
npm run build
```

## Deployment (Vercel + Supabase)

1. Create a Supabase project and execute the two migration files and `supabase/seed.sql`.
2. Push this repository to GitHub and import it into Vercel.
3. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_APP_URL` in Vercel Project Settings.
4. Deploy over HTTPS (required for Browser Geolocation and Service Worker registration).

## Limitations

See [docs/ARCHITECTURE_AND_LIMITATIONS.md](docs/ARCHITECTURE_AND_LIMITATIONS.md) for browser GPS background limitations and scientific scope notes.
