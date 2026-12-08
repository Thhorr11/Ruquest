import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { listPlannedWorkouts } from "@/lib/server/repository";
import { calculateWeeklyAdherence, getWeekStartIso } from "@/lib/calculations/training";

export async function GET(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const weekParam = searchParams.get("week_start");
  const targetWeekStart = weekParam || getWeekStartIso(new Date());

  const all = await listPlannedWorkouts(session.userId, session.email);
  const weekItems = all.filter((item) => {
    const dt = new Date(`${item.scheduled_date}T00:00:00`);
    return getWeekStartIso(dt) === targetWeekStart;
  });

  const adherence = calculateWeeklyAdherence(weekItems);
  return NextResponse.json({
    week_start: targetWeekStart,
    planned_workouts: weekItems,
    all_planned_workouts: all,
    adherence,
  });
}
