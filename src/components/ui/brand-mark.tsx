import React from "react";
import { cn } from "@/lib/utils";

export function RunquestLogo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="9"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <path
          d="M7 22C10.5 22 14 19.5 16.5 14L18.2 10.5H24.5"
          stroke="var(--accent)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M7 16.5C9.5 16.5 11.5 15 13.2 12L14.5 9.5H22"
          stroke="var(--secondary)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24.5" cy="10.5" r="2.2" fill="var(--accent)" />
      </svg>
      {!compact && (
        <span className="font-display text-base font-bold tracking-tight text-[var(--text-primary)]">
          RUNQUEST
        </span>
      )}
    </span>
  );
}

export function RunnerAvatar({
  name,
  level,
  size = "md",
  variant = "circle",
  showLevel = true,
  className,
}: {
  name: string;
  level: number;
  size?: "sm" | "md" | "lg" | "character";
  variant?: "circle" | "crest";
  showLevel?: boolean;
  className?: string;
}) {
  const initials = (name || "R")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const dims =
    size === "character"
      ? "h-16 w-16 text-xl"
      : size === "lg"
        ? "h-14 w-14 text-lg"
        : size === "sm"
          ? "h-10 w-10 text-xs"
          : "h-11 w-11 text-sm";

  if (variant === "crest") {
    return (
      <div
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-display font-bold text-[var(--text-primary)]",
          dims,
          className
        )}
        aria-label={`${name}, Level ${level}`}
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full opacity-35"
        >
          <path
            d="M4 52C18 52 28 42 36 22L42 12H60"
            stroke="var(--secondary)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M4 60C22 60 34 48 44 26L49 18H60"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
        <span className="relative z-10 tracking-tight" aria-hidden="true">
          {initials || "R"}
        </span>
        {showLevel && (
          <span
            className="font-telemetry absolute right-1 bottom-1 z-10 rounded-[6px] bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[var(--accent-fg)]"
            title={`Level ${level}`}
          >
            L{level}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-display font-bold text-[var(--text-primary)]",
        dims,
        className
      )}
      aria-label={`${name}, Level ${level}`}
    >
      <span aria-hidden="true">{initials || "R"}</span>
      {showLevel && (
        <span
          className="font-telemetry absolute -right-1 -bottom-1 rounded-full border border-[var(--bg-canvas)] bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[var(--accent-fg)]"
          title={`Level ${level}`}
        >
          L{level}
        </span>
      )}
    </div>
  );
}
