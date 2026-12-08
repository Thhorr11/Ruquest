import { NextResponse } from "next/server";
import { getStravaConfig } from "@/lib/integrations/strava";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { getStravaConnection } from "@/lib/server/repository";
import type { StravaConnectionStatus } from "@/types/domain";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const configured = Boolean(getStravaConfig());
  const connection = await getStravaConnection(session.userId);

  const status: StravaConnectionStatus = {
    configured,
    connected: Boolean(connection),
    athlete_name: connection?.athlete_name ?? null,
    athlete_id: connection?.athlete_id ?? null,
    last_synced_at: connection?.last_synced_at ?? null,
  };

  return NextResponse.json(status);
}
