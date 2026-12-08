import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  buildStravaAuthorizeUrl,
  getStravaConfig,
  STRAVA_STATE_COOKIE,
} from "@/lib/integrations/strava";
import { getAuthenticatedSession } from "@/lib/server/auth-session";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", origin));
  }

  const config = getStravaConfig();
  if (!config) {
    return NextResponse.redirect(new URL("/profile?strava=not_configured", origin));
  }

  const state = crypto.randomBytes(24).toString("hex");
  const cookieStore = await cookies();
  cookieStore.set(STRAVA_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  const redirectUri = `${origin}/api/integrations/strava/callback`;
  const authorizeUrl = buildStravaAuthorizeUrl({
    clientId: config.clientId,
    redirectUri,
    state,
  });

  return NextResponse.redirect(authorizeUrl);
}
