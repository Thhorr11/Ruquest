import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import {
  createWorkoutAndEvaluate,
  listWorkouts,
} from "@/lib/server/repository";
import { workoutCreateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const workouts = await listWorkouts(session.userId);
  return NextResponse.json({ workouts });
}

export async function POST(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = workoutCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid workout payload" },
      { status: 400 }
    );
  }

  const result = await createWorkoutAndEvaluate(session.userId, session.email, {
    ...parsed.data,
    template_code: parsed.data.template_code ?? null,
    session_rpe: parsed.data.session_rpe ?? null,
    notes: parsed.data.notes ?? null,
    exercises: parsed.data.exercises.map((ex, i) => ({
      ...ex,
      id: `ex-log-${i}`,
      workout_id: parsed.data.id ?? "",
    })),
  });

  return NextResponse.json(result, { status: 201 });
}
