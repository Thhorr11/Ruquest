# RUNQUEST Architecture, Scientific Rules, and Known Limitations

## Architecture Layers

1. **UI Layer (`src/app`, `src/components`)**: Next.js 15 App Router mobile-first screens (`Home`, `Run`, `Train`, `Planner`, `Quests`, `Analytics`, `Profile`) and accessible primitives with light/dark theme tokens (`DESIGN.md`).
2. **Domain & Calculation Layer (`src/lib/calculations`, `src/lib/gps`, `src/features`)**: Pure, tested TypeScript functions for Haversine GPS filtering, cumulative-distance kilometer splits, pace and speed, personal record eligibility, weekly adherence (excluding rest days), goal progress (including inverse pace logic), session load (`duration x RPE`), recovery guidance, and RPG XP/level/rank progression.
3. **Validation Layer (`src/lib/validation/schemas.ts`)**: Zod schemas validating all payloads on the server before persistence.
4. **Persistence Layer (`src/lib/supabase`, `src/lib/server`, `src/lib/storage/indexeddb.ts`)**:
   - Production: Supabase Auth + PostgreSQL with Row Level Security (`supabase/migrations/0001_initial_schema.sql`, `0002_rls_and_functions.sql`) and server-authoritative `award_xp_transaction` RPC.
   - Offline & Local Development Fallback: IndexedDB (`gps_drafts`, `sync_queue`, `workspace_cache`) for interrupted GPS recovery and retryable offline sync, plus a server-side local JSON store when Supabase environment variables are intentionally left blank.

## Known Technical Limitations

- **Browser Geolocation in Background / Locked Screen**: Browser `navigator.geolocation.watchPosition()` cannot guarantee continuous tracking when the operating system suspends the browser tab or locks the screen. RUNQUEST displays an explicit notice on the Run screen, persists incoming points to IndexedDB, flags interrupted sessions honestly, and supports manual entry as a first-class fallback.
- **Map Tile Availability Offline**: MapLibre GL JS loads OpenStreetMap raster tiles over the network. Recorded GPS coordinates remain stored locally offline, while map background tiles require connectivity.
- **Training Load Metric**: Session Load (`minutes x RPE`) is a simple monitoring indicator, not a validated medical injury prediction model.
- **Non-Medical Guidance**: Recovery recommendations flag localized pain separately from soreness and fatigue, and never diagnose injuries or medical conditions.
