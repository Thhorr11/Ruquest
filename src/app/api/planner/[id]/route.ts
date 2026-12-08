import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { updatePlannedWorkout } from "@/lib/server/repository";
import { plannedWorkoutSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = plannedWorkoutSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid schedule update" },
      { status: 400 }
    );
  }

  const updated = await updatePlannedWorkout(
    session.userId,
    session.email,
    id,
    parsed.data
  );
  if (!updated) {
    return NextResponse.json({ error: "Planned workout not found" }, { status: 404 });
  }

  return NextResponse.json({ planned_workout: updated });
}
