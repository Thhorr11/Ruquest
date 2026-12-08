export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type EquipmentMode = "bodyweight" | "resistance_band" | "dumbbell" | "mixed";

export type ActivityType =
  | "easy_run"
  | "long_run"
  | "tempo_run"
  | "interval"
  | "recovery_run"
  | "race"
  | "other";

export type RecordingMethod = "gps" | "manual" | "strava";
export type ActivityStatus = "in_progress" | "interrupted" | "completed" | "discarded";

export type GoalType =
  | "distance"
  | "pace"
  | "weekly_mileage"
  | "weekly_runs"
  | "weekly_strength"
  | "monthly_consistency";

export type MuscleGroup =
  | "quadriceps"
  | "hamstrings"
  | "glutes"
  | "calves_soleus"
  | "hip_stabilizers"
  | "core"
  | "plyometric";

export type PlannedWorkoutType =
  | "easy_run"
  | "long_run"
  | "quality_run"
  | "strength_a"
  | "strength_b"
  | "recovery"
  | "rest";

export type PlannedWorkoutStatus = "planned" | "completed" | "skipped" | "rescheduled";

export type QuestType = "daily" | "weekly" | "monthly";
export type XpSourceType = "activity" | "workout" | "recovery" | "quest" | "achievement";

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  experience_level: ExperienceLevel;
  preferred_equipment: EquipmentMode;
  weekly_frequency: number;
  current_weekly_mileage_km: number;
  comfortable_distance_km: number;
  current_pace_seconds_per_km: number | null;
  target_race_distance: string;
  fitness_goals: string[];
  available_days: string[];
  preferred_running_days: string[];
  preferred_strength_days: string[];
  workout_duration_minutes: number;
  perceived_fitness: number;
  injury_notes: string | null;
  notifications_enabled: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserGoal {
  id: string;
  user_id: string;
  goal_type: GoalType;
  title: string;
  target_value: number;
  unit: string;
  start_date: string;
  target_date: string | null;
  status: "active" | "completed" | "paused" | "archived";
  created_at: string;
}

export interface GpsPoint {
  id: string;
  activity_id: string;
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy_meters: number;
  recorded_at: string;
  is_valid: boolean;
  rejection_reason?: string | null;
}

export interface RunningSplit {
  id: string;
  activity_id: string;
  split_number: number;
  distance_meters: number;
  duration_seconds: number;
  pace_seconds_per_km: number;
}

export interface RunningActivity {
  id: string;
  user_id: string;
  activity_type: ActivityType;
  recording_method: RecordingMethod;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  distance_meters: number;
  average_pace_seconds_per_km: number | null;
  elevation_gain_meters: number | null;
  average_heart_rate: number | null;
  session_rpe: number | null;
  notes: string | null;
  status: ActivityStatus;
  gps_interrupted: boolean;
  /** Source-system identifier for imported activities (Strava activity id). */
  external_id?: string | null;
  gps_points?: GpsPoint[];
  splits?: RunningSplit[];
  sync_status?: "synced" | "pending";
  created_at: string;
}

export interface ExerciseItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  muscle_group: MuscleGroup;
  difficulty: ExperienceLevel;
  equipment: EquipmentMode[];
  instructions: string[];
  common_mistakes: string[];
  alternatives: string[];
  progression_steps: string[];
  default_sets: number;
  default_reps: string;
  rest_seconds: number;
  media_url: string | null;
}

export interface WorkoutTemplateExercise {
  exercise_slug: string;
  sets_label: string;
  reps_label: string;
  target_sets: number;
  target_reps: number;
}

export interface WorkoutTemplate {
  code: "strength_a" | "strength_b";
  name: string;
  focus: string;
  estimated_minutes: number;
  note: string;
  exercises: WorkoutTemplateExercise[];
}

export interface LoggedWorkoutExercise {
  id: string;
  workout_id: string;
  exercise_id: string;
  exercise_slug: string;
  exercise_name: string;
  exercise_order: number;
  sets_completed: number;
  reps_per_set: number[];
  load_per_set: number[];
  skipped: boolean;
}

export interface StrengthWorkout {
  id: string;
  user_id: string;
  workout_type: string;
  template_code: string | null;
  started_at: string;
  completed_at: string;
  duration_seconds: number;
  session_rpe: number | null;
  notes: string | null;
  exercises: LoggedWorkoutExercise[];
  sync_status?: "synced" | "pending";
  created_at: string;
}

export interface PlannedWorkout {
  id: string;
  plan_id: string;
  user_id: string;
  scheduled_date: string;
  workout_type: PlannedWorkoutType;
  title: string;
  target_duration_minutes: number | null;
  target_distance_km: number | null;
  status: PlannedWorkoutStatus;
  notes: string | null;
}

export interface RecoveryLog {
  id: string;
  user_id: string;
  recorded_date: string;
  sleep_quality: number;
  muscle_soreness: number;
  fatigue: number;
  motivation: number;
  readiness: number;
  pain_reported: boolean;
  pain_location: string | null;
  notes: string | null;
  created_at: string;
}

export interface XpTransaction {
  id: string;
  user_id: string;
  source_type: XpSourceType;
  source_id: string;
  xp_amount: number;
  created_at: string;
}

export interface AchievementDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: "running" | "strength" | "consistency" | "quests";
  requirement: {
    metric: string;
    target: number;
  };
  xp_reward: number;
}

export interface EarnedAchievement {
  achievement_id: string;
  earned_at: string;
}

export interface QuestDefinition {
  id: string;
  slug: string;
  title: string;
  description: string;
  quest_type: QuestType;
  requirements: {
    metric: string;
    target: number;
  };
  xp_reward: number;
}

export interface QuestStatusView {
  quest: QuestDefinition;
  period_key: string;
  current_value: number;
  target_value: number;
  progress_pct: number;
  completed: boolean;
  completed_at: string | null;
}

export interface GamificationProfile {
  total_xp: number;
  current_level: number;
  rank: string;
  level_floor_xp: number;
  next_level_xp: number;
  xp_into_level: number;
  xp_needed_for_level: number;
  level_progress_pct: number;
  weekly_streak: number;
  total_completed_quests: number;
  total_running_distance_m: number;
  total_strength_workouts: number;
  earned_achievements: EarnedAchievement[];
  transactions: XpTransaction[];
}

export interface StravaConnectionRecord {
  user_id: string;
  athlete_id: number;
  athlete_name: string | null;
  access_token: string;
  refresh_token: string;
  /** Token expiry as Unix epoch seconds, as returned by Strava. */
  expires_at: number;
  scope: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Token-free view of a Strava connection that is safe to send to the browser. */
export interface StravaConnectionStatus {
  configured: boolean;
  connected: boolean;
  athlete_name: string | null;
  athlete_id: number | null;
  last_synced_at: string | null;
}

export interface StravaSyncResult {
  imported: number;
  skipped_existing: number;
  xp_awarded: number;
  has_more: boolean;
  last_synced_at: string;
  runs: Array<{
    id: string;
    name: string;
    distance_meters: number;
    started_at: string;
    xp_awarded: number;
  }>;
}

export interface GpsConfig {
  enableHighAccuracy: boolean;
  maxAccuracyMeters: number;
  positionTimeoutMs: number;
  minMovementMeters: number;
  distanceSmoothingThresholdMeters: number;
  maxSpeedMps: number;
}
