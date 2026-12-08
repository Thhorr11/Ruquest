import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { getGamificationSnapshot } from "@/lib/server/repository";
import { ACHIEVEMENT_CATALOG } from "@/lib/catalog/static-catalog";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const snapshot = await getGamificationSnapshot(session.userId, session.email);
  const earnedMap = new Map(
    snapshot.profile.earned_achievements.map((a) => [a.achievement_id, a.earned_at])
  );

  const achievements = ACHIEVEMENT_CATALOG.map((item) => ({
    ...item,
    earned: earnedMap.has(item.id),
    earned_at: earnedMap.get(item.id) ?? null,
  }));

  return NextResponse.json({ achievements });
}
