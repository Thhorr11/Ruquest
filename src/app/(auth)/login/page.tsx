"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, FieldLabel, Panel, TextInput } from "@/components/ui/primitives";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not sign in.");
        return;
      }
      if (json.onboarding_completed) {
        router.push("/home");
      } else {
        router.push("/onboarding");
      }
      router.refresh();
    } catch {
      setError("Network error while signing in. Check your connection and retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Panel>
      <h1 className="text-2xl font-extrabold tracking-tight">Sign in to RUNQUEST</h1>
      <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
        Access your private running logs, home strength workouts, and weekly schedule.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <FieldLabel htmlFor="login-email">Email</FieldLabel>
          <TextInput
            id="login-email"
            type="email"
            autoComplete="email"
            required
            placeholder="runner@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label
              htmlFor="login-password"
              className="text-sm font-semibold text-[var(--text-primary)]"
            >
              Password
            </label>
            <Link
              href="/reset-password"
              className="text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <TextInput
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-3 py-2 text-sm font-medium text-[var(--status-danger)]"
          >
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Signing in..." : "Sign In"}
        </Button>
      </form>

      <p className="mt-5 text-sm text-[var(--text-secondary)]">
        New to RUNQUEST?{" "}
        <Link
          href="/register"
          className="font-semibold text-[var(--accent)] hover:underline"
        >
          Create a runner account
        </Link>
      </p>
    </Panel>
  );
}
