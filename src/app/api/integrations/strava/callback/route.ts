import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  exchangeStravaCode,
  formatAthleteName,
  getStravaConfig,
  hasActivityReadScope,
  STRAVA_STATE_COOKIE,
} from "@/lib/integrations/strava";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { getStravaConnection, upsertStravaConnection } from "@/lib/server/repository";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", origin));
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(STRAVA_STATE_COOKIE)?.value;
  cookieStore.delete(STRAVA_STATE_COOKIE);

  const errorParam = url.searchParams.get("error");
  if (errorParam) {
    return NextResponse.redirect(new URL("/profile?strava=denied", origin));
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const scope = url.searchParams.get("scope");

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/profile?strava=invalid_state", origin));
  }

  if (!hasActivityReadScope(scope)) {
    return NextResponse.redirect(new URL("/profile?strava=missing_scope", origin));
  }

  const config = getStravaConfig();
  if (!config) {
    return NextResponse.redirect(new URL("/profile?strava=not_configured", origin));
  }

  try {
    const tokenData = await exchangeStravaCode(config, code);
    const existing = await getStravaConnection(session.userId);

    await upsertStravaConnection({
      user_id: session.userId,
      athlete_id: tokenData.athlete?.id ?? existing?.athlete_id ?? 0,
      athlete_name: formatAthleteName(tokenData.athlete) ?? existing?.athlete_name ?? null,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      expires_at: tokenData.expires_at,
      scope: scope ?? existing?.scope ?? null,
      last_synced_at: existing?.last_synced_at ?? null,
      created_at: existing?.created_at,
    });

    return NextResponse.redirect(new URL("/profile?strava=connected", origin));
  } catch {
    return NextResponse.redirect(new URL("/profile?strava=error", origin));
  }
}
