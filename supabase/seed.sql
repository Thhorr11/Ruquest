-- RUNQUEST Catalog Seed Data (Exercises, Achievements, Quests)
-- Contains zero fake user activities.

-- Exercise Library across all 7 runner-focused categories
INSERT INTO public.exercise_library (
  slug, name, description, muscle_group, difficulty, equipment,
  instructions, common_mistakes, alternatives, progression_steps,
  default_sets, default_reps, rest_seconds
) VALUES
  (
    'bodyweight-squat',
    'Bodyweight Squat',
    'Foundational lower-body pattern that builds knee and hip strength for running impact absorption.',
    'quadriceps', 'beginner', ARRAY['bodyweight', 'dumbbell'],
    '["Stand with feet shoulder-width apart and toes turned slightly out.", "Brace your trunk and sit hips back and down until thighs approach parallel.", "Keep knees tracking over mid-foot and drive through the whole foot to stand."]'::jsonb,
    '["Letting knees cave inward during the ascent.", "Lifting heels off the floor at the bottom.", "Rounding the lower back under fatigue."]'::jsonb,
    '["Box Squat", "Goblet Squat", "Wall Sit"]'::jsonb,
    '["Level 1: Basic squat", "Level 2: Tempo squat (3 sec lower)", "Level 3: Split squat", "Level 4: Weighted goblet squat"]'::jsonb,
    3, '10-12', 60
  ),
  (
    'reverse-lunge',
    'Reverse Lunge',
    'Unilateral knee-dominant movement that trains single-leg control and stride stability.',
    'quadriceps', 'beginner', ARRAY['bodyweight', 'dumbbell'],
    '["Stand tall with hands on hips or dumbbells at your sides.", "Step one foot backward and lower the back knee toward the floor.", "Push through the front foot to return to standing while keeping torso upright."]'::jsonb,
    '["Front knee collapsing inward.", "Taking too narrow a stance and losing balance.", "Pushing mostly off the rear toes instead of the front leg."]'::jsonb,
    '["Split Squat", "Assisted Reverse Lunge"]'::jsonb,
    '["Level 1: Assisted reverse lunge", "Level 2: Bodyweight reverse lunge", "Level 3: Dumbbell reverse lunge", "Level 4: Deficit reverse lunge"]'::jsonb,
    2, '8/leg', 60
  ),
  (
    'step-up',
    'Step-Up',
    'Single-leg drive exercise that mimics uphill running mechanics without excessive joint impact.',
    'quadriceps', 'beginner', ARRAY['bodyweight', 'dumbbell'],
    '["Place one full foot on a sturdy knee-height step or bench.", "Lean slightly forward from the ankles and drive up through the elevated heel.", "Lower back down slowly with control for 2 seconds."]'::jsonb,
    '["Springing off the bottom foot instead of lifting with the top leg.", "Dropping back down without eccentric control."]'::jsonb,
    '["Low-Box Step-Up", "Split Squat"]'::jsonb,
    '["Level 1: Low step-up", "Level 2: Knee-height step-up", "Level 3: Weighted step-up", "Level 4: Step-up with knee drive"]'::jsonb,
    2, '8/leg', 60
  ),
  (
    'hip-hinge',
    'Hip Hinge (Romanian Deadlift Pattern)',
    'Teaches posterior-chain loading across the hamstrings and glutes to support strong hip extension.',
    'hamstrings', 'beginner', ARRAY['bodyweight', 'resistance_band', 'dumbbell'],
    '["Stand with feet hip-width apart and a soft bend in the knees.", "Push hips straight back while keeping your spine neutral.", "Stop when you feel a clear hamstring stretch, then drive hips forward to stand."]'::jsonb,
    '["Bending mostly at the knees like a squat.", "Rounding the upper or lower back.", "Hyperextending the lower back at lockout."]'::jsonb,
    '["Banded Good Morning", "Single-Leg Romanian Deadlift"]'::jsonb,
    '["Level 1: Wall-tap hip hinge", "Level 2: Banded hip hinge", "Level 3: Dumbbell RDL", "Level 4: Single-leg RDL"]'::jsonb,
    3, '12', 60
  ),
  (
    'hamstring-walkout',
    'Glute Bridge Hamstring Walkout',
    'Eccentric hamstring loading drill that builds resilience for faster tempo and interval running.',
    'hamstrings', 'intermediate', ARRAY['bodyweight'],
    '["Lie on your back and lift into a strong glute bridge.", "Take small controlled steps forward on your heels until legs are nearly straight.", "Walk heels back in without letting your pelvis drop to the floor."]'::jsonb,
    '["Allowing hips to sag as feet walk out.", "Arching the lower back instead of bracing the glutes."]'::jsonb,
    '["Hamstring Heel Dig Hold", "Slider Leg Curl"]'::jsonb,
    '["Level 1: Isometric bridge heel dig", "Level 2: Short walkout", "Level 3: Full extension walkout", "Level 4: Single-leg slider curl"]'::jsonb,
    2, '6-8', 75
  ),
  (
    'glute-bridge',
    'Glute Bridge',
    'Builds hip-extension strength and reinforces pelvic control for efficient running posture.',
    'glutes', 'beginner', ARRAY['bodyweight', 'resistance_band', 'dumbbell'],
    '["Lie supine with knees bent and feet flat hip-width apart.", "Brace your core and drive through the heels to lift hips until shoulders, hips, and knees align.", "Pause for 1 second at the top, then lower smoothly."]'::jsonb,
    '["Overarching the lower back to gain extra height.", "Placing feet too far forward so hamstrings cramp immediately."]'::jsonb,
    '["Banded Glute Bridge", "Single-Leg Glute Bridge"]'::jsonb,
    '["Level 1: Bodyweight bridge", "Level 2: Banded bridge", "Level 3: Weighted bridge", "Level 4: Single-leg bridge"]'::jsonb,
    3, '12', 45
  ),
  (
    'single-leg-glute-bridge',
    'Single-Leg Glute Bridge',
    'Unilateral glute strength exercise targeting side-to-side imbalances during mid-stance.',
    'glutes', 'intermediate', ARRAY['bodyweight'],
    '["Start in bridge position and hug or extend one leg off the floor.", "Drive through the planted heel to raise hips while keeping both hip bones level.", "Lower slowly and repeat all reps before switching sides."]'::jsonb,
    '["Allowing the unsupported side of the pelvis to rotate downward.", "Pushing off the toes instead of a flat foot."]'::jsonb,
    '["Marching Glute Bridge", "Double-Leg Glute Bridge"]'::jsonb,
    '["Level 1: Marching glute bridge", "Level 2: Single-leg glute bridge", "Level 3: Elevated single-leg bridge"]'::jsonb,
    2, '10/leg', 60
  ),
  (
    'single-leg-calf-raise',
    'Single-Leg Calf Raise',
    'Strengthens the gastrocnemius and Achilles tendon complex, key force absorbers in every stride.',
    'calves_soleus', 'beginner', ARRAY['bodyweight', 'dumbbell'],
    '["Stand on a flat floor or step edge with light fingertip support for balance.", "Rise smoothly onto the ball of one foot to full height.", "Lower slowly over 2 to 3 seconds with control."]'::jsonb,
    '["Bouncing quickly at the bottom.", "Rolling outward toward the pinky toe instead of pressing over the big toe."]'::jsonb,
    '["Double-Leg Calf Raise", "Eccentric Calf Lowering"]'::jsonb,
    '["Level 1: Double-leg calf raise", "Level 2: Floor single-leg calf raise", "Level 3: Step-edge single-leg raise", "Level 4: Weighted single-leg raise"]'::jsonb,
    3, '10/leg', 45
  ),
  (
    'bent-knee-calf-raise',
    'Bent-Knee Calf Raise (Soleus)',
    'Targets the soleus muscle, which carries the highest relative load during distance running.',
    'calves_soleus', 'beginner', ARRAY['bodyweight', 'dumbbell'],
    '["Stand facing a wall with knees bent roughly 25 to 30 degrees.", "Maintain that exact knee bend while lifting both heels as high as possible.", "Lower smoothly without straightening the knees."]'::jsonb,
    '["Straightening the knees while rising.", "Rushing the lowering phase."]'::jsonb,
    '["Seated Weighted Calf Raise", "Single-Leg Bent-Knee Raise"]'::jsonb,
    '["Level 1: Double-leg bent-knee raise", "Level 2: Single-leg bent-knee raise", "Level 3: Weighted bent-knee raise"]'::jsonb,
    3, '12', 45
  ),
  (
    'banded-lateral-walk',
    'Banded Lateral Walk',
    'Activates the gluteus medius and hip abductors to limit pelvic drop over longer runs.',
    'hip_stabilizers', 'beginner', ARRAY['resistance_band', 'bodyweight'],
    '["Loop a light resistance band above the ankles or knees and take a slight quarter-squat.", "Step laterally with control while keeping toes pointed forward.", "Avoid dragging the trailing foot so tension stays steady."]'::jsonb,
    '["Swaying the torso side to side to create momentum.", "Letting knees collapse inward against the band."]'::jsonb,
    '["Side-Lying Hip Abduction", "Standing Hip Hitch"]'::jsonb,
    '["Level 1: Side-lying hip abduction", "Level 2: Band above knees", "Level 3: Band around ankles"]'::jsonb,
    2, '12/side', 45
  ),
  (
    'plank',
    'Forearm Plank',
    'Anti-extension trunk stability drill that helps hold running posture when late-run fatigue builds.',
    'core', 'beginner', ARRAY['bodyweight'],
    '["Place forearms under shoulders and extend legs with feet hip-width apart.", "Tuck pelvis slightly, tighten glutes and abs, and breathe steadily.", "Hold a straight line from ears to ankles for the target time."]'::jsonb,
    '["Letting the lower back sag toward the floor.", "Holding your breath instead of breathing smoothly."]'::jsonb,
    '["Incline Plank", "Dead Bug"]'::jsonb,
    '["Level 1: Incline plank", "Level 2: 30s forearm plank", "Level 3: 45s forearm plank", "Level 4: Plank with shoulder taps"]'::jsonb,
    3, '30 sec', 45
  ),
  (
    'side-plank',
    'Side Plank',
    'Lateral core and hip-abductor hold that resists side-to-side trunk collapse during single-leg stance.',
    'core', 'beginner', ARRAY['bodyweight'],
    '["Lie on one side with elbow directly beneath your shoulder.", "Lift hips until your body forms a straight line from head to feet.", "Hold steadily without letting top shoulder roll forward."]'::jsonb,
    '["Dropping hips halfway through the hold.", "Shrugging the supporting shoulder toward the ear."]'::jsonb,
    '["Bent-Knee Side Plank", "Copenhagen Hold (Short Lever)"]'::jsonb,
    '["Level 1: Bent-knee side plank", "Level 2: Full side plank", "Level 3: Side plank with top-leg lift"]'::jsonb,
    2, '20 sec/side', 45
  ),
  (
    'bird-dog',
    'Bird Dog',
    'Cross-body rotational stability drill linking shoulder, trunk, and hip control.',
    'core', 'beginner', ARRAY['bodyweight'],
    '["Start on hands and knees with wrists under shoulders and knees under hips.", "Extend opposite arm and leg straight out while keeping hips square to the floor.", "Pause for 1 second, return cleanly, and switch sides."]'::jsonb,
    '["Swinging the back leg too high and arching the lumbar spine.", "Shifting weight heavily onto the planted hip."]'::jsonb,
    '["Dead Bug", "Quadruped Leg Extension"]'::jsonb,
    '["Level 1: Leg-only extension", "Level 2: Alternating bird dog", "Level 3: Bird dog with 3-second pause"]'::jsonb,
    2, '10/side', 45
  ),
  (
    'pogo-hops',
    'Low-Amplitude Pogo Hops',
    'Light elastic tendon drill that trains ankle stiffness for running economy. Use only when legs feel fresh and pain-free.',
    'plyometric', 'intermediate', ARRAY['bodyweight'],
    '["Stand tall with soft, nearly straight knees and ankles ready.", "Perform quick, quiet hops from the balls of the feet with minimal ground contact time.", "Stop the set early if landings feel heavy or any tendon discomfort appears."]'::jsonb,
    '["Bending the knees deeply between hops.", "Performing plyometrics while fatigued or experiencing lower-leg pain."]'::jsonb,
    '["Marching Ankle Switches", "Single-Leg Calf Raise"]'::jsonb,
    '["Level 1: Two-foot pogo hops (15 reps)", "Level 2: Forward pogo hops", "Level 3: Alternating single-leg hops"]'::jsonb,
    2, '15', 75
  )
ON CONFLICT (slug) DO NOTHING;

-- Achievements Catalog (All 10 PRD Achievements)
INSERT INTO public.achievements (slug, name, description, category, requirement, xp_reward) VALUES
  ('first-run', 'First Run', 'Complete and save your first valid running activity.', 'running', '{"metric":"total_runs","target":1}'::jsonb, 50),
  ('first-1k', 'First 1K', 'Complete a single valid run of at least 1.0 km.', 'running', '{"metric":"max_run_distance_m","target":1000}'::jsonb, 50),
  ('first-5k', 'First 5K', 'Complete a single valid run of at least 5.0 km.', 'running', '{"metric":"max_run_distance_m","target":5000}'::jsonb, 100),
  ('first-10k', 'First 10K', 'Complete a single valid run of at least 10.0 km.', 'running', '{"metric":"max_run_distance_m","target":10000}'::jsonb, 150),
  ('first-strength', 'First Strength Workout', 'Finish your first home strength training session.', 'strength', '{"metric":"total_strength_workouts","target":1}'::jsonb, 50),
  ('iron-legs', 'Iron Legs', 'Complete 10 home strength workouts.', 'strength', '{"metric":"total_strength_workouts","target":10}'::jsonb, 150),
  ('endurance-builder', 'Endurance Builder', 'Accumulate 50 km of recorded running distance.', 'running', '{"metric":"total_distance_m","target":50000}'::jsonb, 150),
  ('consistency-champion', 'Consistency Champion', 'Maintain a 4-week training adherence streak.', 'consistency', '{"metric":"weekly_streak","target":4}'::jsonb, 200),
  ('weekly-quest-master', 'Weekly Quest Master', 'Complete 5 weekly quests.', 'quests', '{"metric":"completed_weekly_quests","target":5}'::jsonb, 150),
  ('monthly-challenge-finisher', 'Monthly Challenge Finisher', 'Finish a full monthly training challenge.', 'quests', '{"metric":"completed_monthly_quests","target":1}'::jsonb, 250)
ON CONFLICT (slug) DO NOTHING;

-- Quests Catalog (Daily, Weekly, Monthly)
INSERT INTO public.quests (slug, title, description, quest_type, requirements, xp_reward, active) VALUES
  ('daily-scheduled-session', 'Complete Today''s Session', 'Finish the workout scheduled for today on your weekly planner.', 'daily', '{"metric":"today_planned_completed","target":1}'::jsonb, 40, TRUE),
  ('daily-recovery-checkin', 'Log Daily Readiness', 'Record your sleep, soreness, fatigue, and readiness check-in today.', 'daily', '{"metric":"today_recovery_logged","target":1}'::jsonb, 20, TRUE),
  ('weekly-3-runs', 'Weekly Run Rhythm', 'Complete 3 running sessions this week.', 'weekly', '{"metric":"weekly_runs","target":3}'::jsonb, 150, TRUE),
  ('weekly-2-strength', 'Runner Strength Anchor', 'Complete 2 home strength sessions this week.', 'weekly', '{"metric":"weekly_strength","target":2}'::jsonb, 150, TRUE),
  ('weekly-long-run', 'Weekend Endurance Run', 'Complete 1 long run this week.', 'weekly', '{"metric":"weekly_long_runs","target":1}'::jsonb, 150, TRUE),
  ('weekly-adherence-80', '80% Plan Adherence', 'Complete at least 80% of your eligible planned workouts this week.', 'weekly', '{"metric":"weekly_adherence_pct","target":80}'::jsonb, 150, TRUE),
  ('monthly-12-runs', '12 Runs This Month', 'Complete 12 running sessions over the current month.', 'monthly', '{"metric":"monthly_runs","target":12}'::jsonb, 500, TRUE),
  ('monthly-8-strength', '8 Strength Sessions', 'Complete 8 home strength sessions over the current month.', 'monthly', '{"metric":"monthly_strength","target":8}'::jsonb, 500, TRUE),
  ('monthly-distance-target', 'Monthly Distance Target', 'Accumulate 40 km of running distance this month (scales with your goal).', 'monthly', '{"metric":"monthly_distance_km","target":40}'::jsonb, 500, TRUE)
ON CONFLICT (slug) DO NOTHING;
