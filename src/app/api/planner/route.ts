import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { createPlannedWorkout } from "@/lib/server/repository";
import { plannedWorkoutSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = plannedWorkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid planned workout" },
      { status: 400 }
    );
  }

  const created = await createPlannedWorkout(session.userId, {
    ...parsed.data,
    target_duration_minutes: parsed.data.target_duration_minutes ?? null,
    target_distance_km: parsed.data.target_distance_km ?? null,
    notes: parsed.data.notes ?? null,
  });

  return NextResponse.json({ planned_workout: created }, { status: 201 });
}
