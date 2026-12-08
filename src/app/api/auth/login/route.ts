import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/schemas";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readLocalDb, verifyPassword } from "@/lib/server/local-store";
import { setLocalSessionCookie } from "@/lib/server/auth-session";
import { getUserProfile } from "@/lib/server/repository";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email or password" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (!supabase) {
        return NextResponse.json({ error: "Auth client unavailable" }, { status: 500 });
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: parsed.data.password,
      });
      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message ?? "Invalid login credentials" },
          { status: 401 }
        );
      }
      const profile = await getUserProfile(data.user.id, email);
      return NextResponse.json({
        user: { id: data.user.id, email },
        onboarding_completed: profile.onboarding_completed,
      });
    }

    const db = readLocalDb();
    const account = db.accounts.find((a) => a.email === email);
    if (!account || !verifyPassword(parsed.data.password, account.password_hash)) {
      return NextResponse.json(
        { error: "Email or password did not match any account." },
        { status: 401 }
      );
    }

    await setLocalSessionCookie(account.id);
    const profile = await getUserProfile(account.id, account.email);

    return NextResponse.json({
      user: { id: account.id, email: account.email },
      onboarding_completed: profile.onboarding_completed,
    });
  } catch {
    return NextResponse.json({ error: "Unable to sign in right now" }, { status: 500 });
  }
}
