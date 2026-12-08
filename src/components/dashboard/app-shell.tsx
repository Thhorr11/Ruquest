"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Calendar,
  CloudOff,
  Dumbbell,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Trophy,
  User,
} from "lucide-react";
import { RunquestLogo, RunnerAvatar } from "@/components/ui/brand-mark";
import { ThemeToggleButton } from "@/components/theme-provider";
import { useWorkspace } from "@/hooks/use-workspace-data";
import { cn } from "@/lib/utils";

const NAV_GROUPS = [
  {
    label: "Training",
    items: [
      { href: "/home", label: "Home", icon: Home },
      { href: "/run", label: "Run", icon: Activity },
      { href: "/train", label: "Train", icon: Dumbbell },
      { href: "/planner", label: "Planner", icon: Calendar },
    ],
  },
  {
    label: "Progress",
    items: [
      { href: "/quests", label: "Quests", icon: Trophy },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Account",
    items: [{ href: "/profile", label: "Profile", icon: User }],
  },
];

const MOBILE_TABS = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/run", label: "Run", icon: Activity },
  { href: "/train", label: "Train", icon: Dumbbell },
  { href: "/quests", label: "Quests", icon: Trophy },
  { href: "/profile", label: "Profile", icon: User },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { profile, gamification, online, pendingSyncCount, syncNow } = useWorkspace();

  const isHome = pathname === "/home";

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:flex">
      {/* Desktop collapsible navigation rail */}
      <aside
        aria-label="Workspace navigation"
        className={cn(
          "hidden shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between",
          collapsed ? "lg:w-20" : "lg:w-64"
        )}
      >
        <div className="flex flex-col gap-5 p-3">
          <div className="flex items-center justify-between gap-2 px-1 pt-1">
            <Link href="/home" aria-label="RUNQUEST Home">
              <RunquestLogo compact={collapsed} />
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? "Expand sidebar navigation" : "Collapse sidebar navigation"}
              className="surface-enter inline-flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <nav aria-label="Main navigation" className="space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                {!collapsed && (
                  <p className="mb-1.5 px-2.5 text-xs font-semibold text-[var(--text-muted)]">
                    {group.label}
                  </p>
                )}
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          aria-label={collapsed ? item.label : undefined}
                          title={collapsed ? item.label : undefined}
                          className={cn(
                            "surface-enter relative flex min-h-11 items-center gap-3 rounded-[12px] px-3 text-sm font-semibold",
                            collapsed && "justify-center px-0",
                            active
                              ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-inset ring-[var(--accent)]/40"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="space-y-3 border-t border-[var(--border-subtle)] p-3">
          {profile && !collapsed && (
            <Link
              href="/profile"
              className="surface-enter flex items-center gap-2.5 rounded-[12px] p-1.5 hover:bg-[var(--bg-muted)]"
            >
              <RunnerAvatar
                name={profile.display_name}
                level={gamification?.current_level ?? 1}
                size="sm"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {profile.display_name}
                </p>
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {gamification?.rank ?? "Beginner Runner"}
                </p>
              </div>
            </Link>
          )}
          <div className={cn("flex items-center gap-2", collapsed && "justify-center")}>
            <ThemeToggleButton compact={collapsed} />
          </div>
        </div>
      </aside>

      {/* Main viewport column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop status bar + compact Android bar on non-Home screens or when offline/syncing */}
        <header
          className={cn(
            "sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-md",
            isHome && online && pendingSyncCount === 0 ? "hidden lg:block" : "block"
          )}
        >
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex items-center gap-3 lg:hidden">
              <Link href="/home" aria-label="RUNQUEST Home">
                <RunquestLogo />
              </Link>
            </div>

            <div className="hidden items-center gap-2 text-xs text-[var(--text-secondary)] lg:flex">
              {profile && (
                <span>
                  Signed in as{" "}
                  <strong className="font-semibold text-[var(--text-primary)]">
                    {profile.display_name}
                  </strong>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!online && (
                <span
                  role="status"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[8px] border border-[var(--status-warning)]/40 bg-[var(--status-warning-soft)] px-2.5 text-xs font-semibold text-[var(--status-warning)]"
                >
                  <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Offline</span>
                </span>
              )}
              {pendingSyncCount > 0 && (
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  className="surface-enter inline-flex min-h-11 items-center gap-1.5 rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>Sync ({pendingSyncCount})</span>
                </button>
              )}
              <div className="lg:hidden">
                <ThemeToggleButton compact />
              </div>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className={cn(
            "mx-auto w-full flex-1 px-4 pb-28 sm:px-6 lg:max-w-5xl lg:pb-10",
            isHome ? "max-w-lg pt-5 lg:pt-6" : "max-w-5xl pt-5"
          )}
        >
          {children}
        </main>
      </div>

      {/* Android-first fixed bottom navigation bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 pb-[env(safe-area-inset-bottom)] shadow-[var(--shadow-nav)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5 gap-1 px-2 py-1.5">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "surface-enter relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-[12px] px-1 text-[11px] font-semibold",
                    active
                      ? "text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 h-0.5 w-6 rounded-full bg-[var(--accent)]"
                    />
                  )}
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
