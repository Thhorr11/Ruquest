import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readLocalDb, writeLocalDb } from "./local-store";

export const LOCAL_SESSION_COOKIE = "runquest_local_session";

export interface AuthenticatedSession {
  userId: string;
  email: string;
  mode: "supabase" | "local";
}

export async function getAuthenticatedSession(): Promise<AuthenticatedSession | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    return {
      userId: user.id,
      email: user.email ?? "",
      mode: "supabase",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = readLocalDb();
  const session = db.sessions[token];
  if (!session) return null;

  const account = db.accounts.find((a) => a.id === session.user_id);
  if (!account) return null;

  return {
    userId: account.id,
    email: account.email,
    mode: "local",
  };
}

export async function setLocalSessionCookie(userId: string): Promise<string> {
  const token = crypto.randomUUID();
  const db = readLocalDb();
  db.sessions[token] = { user_id: userId, created_at: new Date().toISOString() };
  writeLocalDb(db);

  const cookieStore = await cookies();
  cookieStore.set(LOCAL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return token;
}

export async function clearLocalSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (token) {
    const db = readLocalDb();
    delete db.sessions[token];
    writeLocalDb(db);
  }
  cookieStore.delete(LOCAL_SESSION_COOKIE);
}
