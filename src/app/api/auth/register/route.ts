import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/validation/schemas";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hashPassword, readLocalDb, writeLocalDb } from "@/lib/server/local-store";
import { setLocalSessionCookie } from "@/lib/server/auth-session";
import { updateUserProfile } from "@/lib/server/repository";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const displayName = parsed.data.display_name.trim();

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (!supabase) {
        return NextResponse.json({ error: "Auth client unavailable" }, { status: 500 });
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password: parsed.data.password,
        options: { data: { display_name: displayName } },
      });
      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message ?? "Unable to create account" },
          { status: 400 }
        );
      }
      return NextResponse.json({
        user: { id: data.user.id, email: data.user.email },
        onboarding_completed: false,
      });
    }

    const db = readLocalDb();
    if (db.accounts.some((a) => a.email === email)) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    db.accounts.push({
      id: userId,
      email,
      password_hash: hashPassword(parsed.data.password),
      created_at: new Date().toISOString(),
    });
    writeLocalDb(db);

    await updateUserProfile(userId, email, { display_name: displayName });
    await setLocalSessionCookie(userId);

    return NextResponse.json(
      { user: { id: userId, email }, onboarding_completed: false },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Unable to process registration" }, { status: 500 });
  }
}
