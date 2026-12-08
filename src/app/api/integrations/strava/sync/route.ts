import { NextResponse } from "next/server";
import { StravaApiError } from "@/lib/integrations/strava";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { syncStravaRunsForUser } from "@/lib/server/strava-sync";

export async function POST() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await syncStravaRunsForUser(session.userId, session.email);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof StravaApiError) {
      const message = err.isRateLimited
        ? "Strava rate limit reached. Wait 15 minutes and try syncing again."
        : err.isUnauthorized
          ? "Strava authorization expired. Disconnect and reconnect Strava in Profile."
          : err.message;
      return NextResponse.json({ error: message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to sync Strava runs right now." },
      { status: 500 }
    );
  }
}
