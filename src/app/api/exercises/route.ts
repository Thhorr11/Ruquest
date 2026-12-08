import { NextResponse } from "next/server";
import { EXERCISE_CATALOG, WORKOUT_TEMPLATES } from "@/lib/catalog/static-catalog";

export async function GET() {
  return NextResponse.json({
    exercises: EXERCISE_CATALOG,
    templates: WORKOUT_TEMPLATES,
  });
}
