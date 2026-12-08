import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  BarChart3,
  Calendar,
  Dumbbell,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { RunquestLogo } from "@/components/ui/brand-mark";
import { ThemeToggleButton } from "@/components/theme-provider";

export default async function LandingPage() {
  const session = await getAuthenticatedSession();
  if (session) {
    redirect("/home");
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="RUNQUEST home">
            <RunquestLogo />
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-3">
            <ThemeToggleButton compact />
            <Link
              href="/login"
              className="surface-enter inline-flex min-h-11 items-center rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="surface-enter inline-flex min-h-11 items-center rounded-[12px] bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              Create Account
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
        <section className="grid gap-8 lg:grid-cols-[1.3fr_0.9fr] lg:items-start">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl sm:leading-[1.08]">
              Run smarter. Build home strength. Stay consistent week after week.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              RUNQUEST combines browser GPS run tracking, runner-focused home strength templates,
              a flexible weekly planner, and structured RPG progression built around healthy
              training adherence instead of chasing high volume.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="surface-enter inline-flex min-h-12 items-center rounded-[12px] bg-[var(--accent)] px-5 text-base font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
              >
                Create Runner Account
              </Link>
              <Link
                href="/login"
                className="surface-enter inline-flex min-h-12 items-center rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-elevated)] px-5 text-base font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              >
                Sign In to Existing Plan
              </Link>
            </div>
          </div>

          <aside
            aria-label="Core principles"
            className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5"
          >
            <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              Built on seven training rules
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-primary)]">
              <li className="flex items-start gap-2.5">
                <span className="font-telemetry mt-0.5 text-xs font-bold text-[var(--accent)]">
                  01
                </span>
                <span>Consistency matters more than single-day intensity.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-telemetry mt-0.5 text-xs font-bold text-[var(--accent)]">
                  02
                </span>
                <span>Planned rest days never break your training streak.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-telemetry mt-0.5 text-xs font-bold text-[var(--accent)]">
                  03
                </span>
                <span>Home strength supports running durability without needing a gym.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-telemetry mt-0.5 text-xs font-bold text-[var(--accent)]">
                  04
                </span>
                <span>All runs, GPS routes, and notes stay private by default.</span>
              </li>
            </ul>
          </aside>
        </section>

        <section aria-labelledby="modules-heading" className="mt-14 border-t border-[var(--border-subtle)] pt-10">
          <h2
            id="modules-heading"
            className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl"
          >
            What lives inside your training workspace
          </h2>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:col-span-2">
              <div className="flex items-center gap-2.5">
                <Activity className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-base font-bold">GPS Running Tracker & Manual Log</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Record runs with Browser Geolocation, accuracy filtering, cumulative kilometer
                splits, and MapLibre route maps. Pending runs persist in IndexedDB so brief
                offline drops do not lose your session, and manual logging is always one tap away.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center gap-2.5">
                <Dumbbell className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-base font-bold">Home Strength for Runners</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Two starter templates (Lower Body Foundation and Posterior Chain & Stability) plus
                an exercise library across seven runner muscle groups with bodyweight, band, and
                dumbbell options.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center gap-2.5">
                <Calendar className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-base font-bold">Weekly Planner & Readiness Log</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Schedule easy runs, long runs, strength days, and rest days. Reschedule or skip
                sessions without stacking back-to-back hard workouts, and log sleep, soreness, and
                pain separately.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-base font-bold">Healthy RPG Progression</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Earn server-validated XP for completed runs, strength sessions, planned recovery,
                quests, and achievements, with daily and weekly caps that prevent rewarding
                overtraining.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center gap-2.5">
                <BarChart3 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-base font-bold">Performance Analytics & PRs</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Track weekly distance, pace trend, strength consistency, session training load
                (duration times RPE), and personal records across 1K, 3K, 5K, and 10K.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-label="Privacy and technical transparency"
          className="mt-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-5"
        >
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-primary)]" aria-hidden="true" />
            <div className="text-sm leading-relaxed text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                Privacy-first & transparent about browser GPS
              </p>
              <p className="mt-1">
                Location access is requested only when you press Start GPS Run, and your routes are
                never published to a social feed. Because web browsers may pause geolocation when a
                phone screen locks, RUNQUEST saves points locally and lets you recover interrupted
                sessions or enter runs manually.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-secondary)]">
        <div className="mx-auto max-w-5xl px-4">
          RUNQUEST PWA. Evidence-informed endurance and strength tracking. Not a medical or injury
          diagnosis tool.
        </div>
      </footer>
    </div>
  );
}
