import { NextResponse } from "next/server";
import {
  clearLocalSessionCookie,
  getAuthenticatedSession,
} from "@/lib/server/auth-session";
import { deleteLocalAccount } from "@/lib/server/repository";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function DELETE() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) {
      return NextResponse.json(
        { error: "Server admin key required for account deletion." },
        { status: 500 }
      );
    }
    const { error } = await admin.auth.admin.deleteUser(session.userId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  await deleteLocalAccount(session.userId);
  await clearLocalSessionCookie();
  return NextResponse.json({ ok: true });
}
