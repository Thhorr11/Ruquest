# DESIGN.md: RUNQUEST Visual Direction (Android-First Dark Volt-Lime)

## Identity & Tone
RUNQUEST is a mobile-first Progressive Web Application (PWA) built for Android smartphone runners combining GPS and manual running tracking, home strength training, weekly planning, analytics, and healthy RPG progression.
The aesthetic is **Night Track Tactical**: deep forest-obsidian surfaces paired with crisp volt-lime telemetry and actions, engineered for quick thumb-first one-handed use before and after runs.

## Dials
Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

- **ENERGY 2 (Balanced):** Focused visual hierarchy with high-contrast volt-lime primary calls to action on deep obsidian surfaces. Zero decorative glow clouds, fake glass blur, or clutter.
- **RHYTHM 2 (Consistent with deliberate breaks):** Every screen opens with its primary action card (Today's Workout on Home, Live Telemetry on Run, Active Session on Train), followed by secondary progression and logging cards.
- **MOTION 1 (Calm):** Purposeful state transitions (`120ms ease-out`), smooth XP progress fills (`450ms cubic-bezier(0.2, 0, 0, 1)`), and subtle surface entries (`240ms`), honoring `prefers-reduced-motion: reduce`.

## Color Palette

### Dark Theme (Default, Android Night Track)
- Canvas (`--bg-canvas`): `#0B0F0E`
- Surface (`--bg-surface`): `#151B18`
- Surface Elevated (`--bg-elevated`): `#1D2520`
- Surface Muted (`--bg-muted`): `#252E28`
- Primary Ink (`--text-primary`): `#F3F5F2` (17.59:1 on canvas, 15.94:1 on surface, 14.32:1 on elevated)
- Secondary Ink (`--text-secondary`): `#A3ADA6` (8.34:1 on canvas, 7.56:1 on surface, 6.79:1 on elevated)
- Muted Ink (`--text-muted`): `#8E9991` (5.92:1 on surface, upgraded from `#737D76` to exceed WCAG AA 4.5:1)
- Accent (`--accent`): `#B7F34A` (volt-lime; 14.63:1 on canvas, 11.91:1 on elevated)
- Accent Hover (`--accent-hover`): `#A4DD38` (11.92:1 with `#0B0F0E` ink)
- Accent Foreground (`--accent-fg`): `#0B0F0E` (14.63:1 on accent)
- Secondary Brand (`--secondary`): `#4C9B65`
- Structural Hairline (`--border-subtle`): `#29332C`
- Control Border (`--border-control`): `#667A6E` (3.42:1 on elevated, meets WCAG 1.4.11 non-text 3:1)
- Success (`--status-success`): `#55C987` (8.40:1 on surface)
- Warning (`--status-warning`): `#F3B64B` (8.67:1 on elevated)
- Danger (`--status-danger`): `#F06B6B` (5.84:1 on surface)
- Info (`--status-info`): `#62B7EA` (7.89:1 on surface)

### Light Theme (Daylight Outdoor Fallback)
- Canvas (`--bg-canvas`): `#F4F6F3`
- Surface (`--bg-surface`): `#FFFFFF`
- Surface Elevated (`--bg-elevated`): `#EDF1EC`
- Surface Muted (`--bg-muted`): `#E2E8E0`
- Primary Ink (`--text-primary`): `#0B0F0E` (17.75:1 on canvas)
- Secondary Ink (`--text-secondary`): `#434E47` (7.99:1 on canvas)
- Muted Ink (`--text-muted`): `#525F56` (6.17:1 on canvas)
- Accent (`--accent`): `#2B6B40` (6.40:1 with `#FFFFFF` CTA text, 5.89:1 on canvas)
- Accent Hover (`--accent-hover`): `#1E5A34` (8.18:1 with `#FFFFFF`)
- Accent Foreground (`--accent-fg`): `#FFFFFF`
- Structural Hairline (`--border-subtle`): `#D3DCD5`
- Control Border (`--border-control`): `#5A675E` (5.94:1 on white)

## Typography
- **Display, Headings & Metrics:** `Space Grotesk` (weights 500, 600, 700) for display titles (`30px/36px`), H1 (`28px`), H2 (`24px`), H3 (`20px`), and large tabular telemetry metrics (`32px` mobile / `44px` desktop with `font-variant-numeric: tabular-nums`).
- **Body, Labels & Controls:** `Inter` (weights 400, 500, 600, 700) for crisp Android small-screen legibility across cards, forms, and navigation labels (`12px` caption, `13px` label, `14px` body, `16px` body-large).

## Geometry & Android PWA Layout
- **Selective Border Radii:** `8px` (`sm` tags), `10px` (`input` fields), `12px` (`button` and character crest), `16px` (`card` structural panels), `24px` (`xl` modal sheets), `9999px` (circular avatar, icon buttons, progress tracks).
- **Mobile Navigation:** Fixed 5-tab Android bottom bar (`Home`, `Run`, `Train`, `Quests`, `Profile`) with `safe-area-inset-bottom`, `44px+` touch targets, and `pb-28` main content clearance so cards never hide beneath navigation.
- **Desktop Adaptation:** Collapsible left navigation rail on `lg+` screens with centered readable content width.
