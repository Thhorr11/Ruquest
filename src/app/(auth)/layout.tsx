import Link from "next/link";
import { RunquestLogo } from "@/components/ui/brand-mark";
import { ThemeToggleButton } from "@/components/theme-provider";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" aria-label="RUNQUEST home">
            <RunquestLogo />
          </Link>
          <ThemeToggleButton compact />
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-xl px-4 py-8 sm:py-12">
        {children}
      </main>
    </div>
  );
}
