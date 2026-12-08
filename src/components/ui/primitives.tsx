"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    const variantClasses = {
      primary:
        "bg-[var(--accent)] text-[var(--accent-fg)] border border-transparent hover:bg-[var(--accent-hover)] font-bold active:scale-[0.98] disabled:opacity-50",
      secondary:
        "bg-[var(--bg-muted)] text-[var(--text-primary)] border border-[var(--border-control)] hover:border-[var(--accent)]/60 hover:bg-[var(--bg-elevated)] font-semibold active:scale-[0.98] disabled:opacity-50",
      ghost:
        "bg-transparent text-[var(--text-primary)] border border-transparent hover:bg-[var(--bg-muted)] font-semibold active:scale-[0.98] disabled:opacity-50",
      danger:
        "bg-[var(--status-danger)] text-[#0B0F0E] border border-transparent hover:opacity-90 font-bold active:scale-[0.98] disabled:opacity-50",
    }[variant];

    const sizeClasses = {
      sm: "min-h-11 px-3.5 text-sm",
      md: "min-h-11 px-4 py-2.5 text-sm",
      lg: "min-h-12 px-5 py-3 text-[15px]",
    }[size];

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "surface-enter inline-flex items-center justify-center gap-2 rounded-[12px]",
          variantClasses,
          sizeClasses,
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export function Panel({
  className,
  elevated = false,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { elevated?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[16px] border border-[var(--border-subtle)] p-4 sm:p-5",
        elevated ? "bg-[var(--bg-elevated)]" : "bg-[var(--bg-surface)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function StatusTag({
  tone = "neutral",
  children,
  className,
}: {
  tone?: "neutral" | "accent" | "success" | "warning" | "danger" | "info";
  children: React.ReactNode;
  className?: string;
}) {
  const toneClasses = {
    neutral: "bg-[var(--bg-muted)] text-[var(--text-primary)] border-[var(--border-subtle)]",
    accent: "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/35",
    success:
      "bg-[var(--status-success-soft)] text-[var(--status-success)] border-[var(--status-success)]/35",
    warning:
      "bg-[var(--status-warning-soft)] text-[var(--status-warning)] border-[var(--status-warning)]/35",
    danger:
      "bg-[var(--status-danger-soft)] text-[var(--status-danger)] border-[var(--status-danger)]/35",
    info:
      "bg-[var(--status-info-soft)] text-[var(--status-info)] border-[var(--status-info)]/35",
  }[tone];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-0.5 text-xs font-semibold",
        toneClasses,
        className
      )}
    >
      {children}
    </span>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  hint,
}: {
  htmlFor: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label
        htmlFor={htmlFor}
        className="text-[13px] font-semibold text-[var(--text-primary)]"
      >
        {children}
      </label>
      {hint && <span className="text-xs text-[var(--text-muted)]">{hint}</span>}
    </div>
  );
}

export const TextInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "min-h-11 w-full rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-60",
      className
    )}
    {...props}
  />
));
TextInput.displayName = "TextInput";

export const SelectInput = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "min-h-11 w-full rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] disabled:opacity-60",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
SelectInput.displayName = "SelectInput";

export const TextArea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "min-h-24 w-full rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-60",
      className
    )}
    {...props}
  />
));
TextArea.displayName = "TextArea";

export function ModalDialog({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      prevFocused?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2
              id="modal-dialog-title"
              className="font-display text-lg font-bold text-[var(--text-primary)]"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {description}
              </p>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="surface-enter inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function StatePanel({
  kind,
  title,
  message,
  action,
}: {
  kind: "loading" | "empty" | "error";
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <Panel
      role={kind === "error" ? "alert" : "status"}
      aria-live="polite"
      className="flex flex-col items-start gap-2.5"
    >
      <p className="font-display text-base font-bold text-[var(--text-primary)]">{title}</p>
      <p className="text-sm text-[var(--text-secondary)]">{message}</p>
      {action && <div className="pt-1">{action}</div>}
    </Panel>
  );
}
