import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { getUserProfile, updateUserProfile } from "@/lib/server/repository";
import { profileUpdateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const profile = await getUserProfile(session.userId, session.email);
  return NextResponse.json({ profile, mode: session.mode });
}

export async function PATCH(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile update" },
      { status: 400 }
    );
  }

  const { current_pace_minutes, ...rest } = parsed.data;
  const patch = {
    ...rest,
    ...(current_pace_minutes !== undefined
      ? {
          current_pace_seconds_per_km:
            current_pace_minutes !== null ? Math.round(current_pace_minutes * 60) : null,
        }
      : {}),
  };

  const profile = await updateUserProfile(session.userId, session.email, patch);
  return NextResponse.json({ profile });
}
