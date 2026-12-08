import { NextResponse } from "next/server";
import { deauthorizeStrava } from "@/lib/integrations/strava";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { deleteStravaConnection, getStravaConnection } from "@/lib/server/repository";

export async function POST() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await getStravaConnection(session.userId);
  if (existing) {
    try {
      await deauthorizeStrava(existing.access_token);
    } catch {
      // Always complete local disconnection even if Strava is unreachable.
    }
    await deleteStravaConnection(session.userId);
  }

  return NextResponse.json({ ok: true });
}
