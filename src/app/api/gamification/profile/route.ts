import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { getGamificationSnapshot } from "@/lib/server/repository";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const snapshot = await getGamificationSnapshot(session.userId, session.email);
  return NextResponse.json({ gamification: snapshot.profile });
}
