import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clearLocalSessionCookie } from "@/lib/server/auth-session";

export async function POST() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut();
  } else {
    await clearLocalSessionCookie();
  }
  return NextResponse.json({ ok: true });
}
