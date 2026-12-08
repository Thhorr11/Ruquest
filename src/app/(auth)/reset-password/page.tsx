"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button, FieldLabel, Panel, TextInput } from "@/components/ui/primitives";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to process password reset.");
        return;
      }
      setMessage(json.message);
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Panel>
      <h1 className="text-2xl font-extrabold tracking-tight">Reset password</h1>
      <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
        Enter the email linked to your RUNQUEST account to receive reset instructions.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <FieldLabel htmlFor="reset-email">Account email</FieldLabel>
          <TextInput
            id="reset-email"
            type="email"
            required
            placeholder="email@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-3 py-2 text-sm text-[var(--status-danger)]"
          >
            {error}
          </p>
        )}

        {message && (
          <p
            role="status"
            className="rounded-lg border border-[var(--status-success)]/40 bg-[var(--status-success-soft)] px-3 py-2 text-sm text-[var(--status-success)]"
          >
            {message}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Sending request..." : "Send Reset Link"}
        </Button>
      </form>

      <p className="mt-5 text-sm text-[var(--text-secondary)]">
        <Link href="/login" className="font-semibold text-[var(--accent)] hover:underline">
          Back to sign in
        </Link>
      </p>
    </Panel>
  );
}
