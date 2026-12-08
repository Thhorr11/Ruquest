import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import {
  createWorkoutAndEvaluate,
  listWorkouts,
} from "@/lib/server/repository";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const all = await listWorkouts(session.userId);
  const existing = all.find((w) => w.id === id);
  if (!existing) {
    return NextResponse.json({ error: "Workout not found" }, { status: 404 });
  }

  const result = await createWorkoutAndEvaluate(session.userId, session.email, {
    ...existing,
    completed_at: existing.completed_at || new Date().toISOString(),
    id: existing.id,
  });

  return NextResponse.json(result);
}
