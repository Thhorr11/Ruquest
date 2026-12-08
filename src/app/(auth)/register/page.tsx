"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, FieldLabel, Panel, TextInput } from "@/components/ui/primitives";

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (displayName.trim().length < 2) {
      setError("Display name must be at least 2 characters.");
      return;
    }
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to create your account.");
        return;
      }
      router.push("/onboarding");
      router.refresh();
    } catch {
      setError("Network error while creating your account. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Panel>
      <h1 className="text-2xl font-extrabold tracking-tight">Create your runner account</h1>
      <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
        Your profile, routes, and workouts stay private by default. Next, we will tailor your
        starting weekly plan.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <FieldLabel htmlFor="reg-name">Display name</FieldLabel>
          <TextInput
            id="reg-name"
            type="text"
            autoComplete="name"
            required
            placeholder="Your Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="reg-email">Email</FieldLabel>
          <TextInput
            id="reg-email"
            type="email"
            autoComplete="email"
            required
            placeholder="email@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="reg-password" hint="Minimum 8 characters">
            Password
          </FieldLabel>
          <TextInput
            id="reg-password"
            type="password"
            autoComplete="new-password"
            required
            placeholder="Create a password"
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
          {submitting ? "Creating account..." : "Create Account & Continue"}
        </Button>
      </form>

      <p className="mt-5 text-sm text-[var(--text-secondary)]">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[var(--accent)] hover:underline"
        >
          Sign in
        </Link>
      </p>
    </Panel>
  );
}
