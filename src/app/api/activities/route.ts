import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import {
  createActivityAndEvaluate,
  listActivities,
} from "@/lib/server/repository";
import { activityCreatePayloadSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const activities = await listActivities(session.userId);
  return NextResponse.json({ activities });
}

export async function POST(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = activityCreatePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid activity payload" },
      { status: 400 }
    );
  }

  const result = await createActivityAndEvaluate(session.userId, session.email, {
    ...parsed.data,
    average_pace_seconds_per_km: parsed.data.average_pace_seconds_per_km ?? null,
    elevation_gain_meters: parsed.data.elevation_gain_meters ?? null,
    average_heart_rate: parsed.data.average_heart_rate ?? null,
    session_rpe: parsed.data.session_rpe ?? null,
    notes: parsed.data.notes ?? null,
    gps_points: parsed.data.gps_points?.map((pt, idx) => ({
      id: pt.id ?? `pt-${idx}`,
      activity_id: parsed.data.id ?? "",
      latitude: pt.latitude,
      longitude: pt.longitude,
      altitude: pt.altitude ?? null,
      accuracy_meters: pt.accuracy_meters,
      recorded_at: pt.recorded_at,
      is_valid: pt.is_valid,
      rejection_reason: pt.rejection_reason ?? null,
    })),
  });

  return NextResponse.json(result, { status: 201 });
}
