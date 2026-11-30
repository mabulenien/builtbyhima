# BuiltByHima backend (Supabase)

Project `builtbyhima` (ref `hsfirgbhkzzfxeabxmsq`, region eu-central-1, free plan).
The app connects with the publishable key in `src/lib/supabase.ts`; row-level
security decides what each login can see.

## Who is who

- **Coach**: the account whose email equals `app_config.coach_email` gets `role = 'coach'` on sign-up.
- **Client**: everyone else. A client who picked "Train with Hima" (`coached = true`) is linked to the coach (`coach_id`); a self-coached user is not, so nobody else can see their data.
- A client can read only their own rows and photos. The coach can read their clients' rows and photos and write their plans.

## Tables

| table | what |
|---|---|
| `profiles` | one per login: name, sex, goal, coached, check-in day, height, start/goal weight, package (`package_name`, `package_weeks`, `package_start`), `health_sync` (for later) |
| `workout_plans` | the client's own plan. `days` = JSON array of 7 days, same shape as `src/data/plan.ts` (`last` is not stored). `start_date` = day 1 of the cycle. One active plan per client. |
| `nutrition_plans` | `kcal`, `protein_g`, `carbs_g`, `fat_g`, `water_ml`, `meals` (JSON array like `mealPlan.meals` in `src/data/sample.ts`). One active per client. |
| `plan_changes` | automatic history of every plan insert/update (`before`/`after`), so any change can be undone |
| `plan_templates` | `default-workout` and `default-nutrition`: copied to every new client |
| `checkins` | weight, waist, neck, hips, body fat, 1–5 ratings, photo paths, `coach_reply` |
| `set_logs` | sets the client ticked (kg × reps), for "last time" and the streak |
| `health_samples` | Apple Health / Health Connect numbers (not used yet) |

Photos: private bucket `checkin-photos`, path `<client id>/<check-in id>/<front|side|back>.jpg`.
Photo rule: the app keeps the FIRST check-in's photos for good plus the latest 2 check-ins' photos; older photo sets are deleted after each new check-in (numbers are kept forever). Progress compares the previous vs latest photos, and first vs latest from day 90.

Server functions: `sign-up` (creates a ready-to-use login, no email needed) and
`delete-account` (removes photos, then the login; every row goes with it).

## Changing a client's plan through the Supabase connector

Find the client, then update their **active** plan. History is kept automatically.

```sql
-- find them
select id, full_name, email from profiles where full_name ilike '%omar%';

-- "lower Omar's calories by 200" (scale carbs to match: 200 kcal ≈ 50 g carbs)
update nutrition_plans
set kcal = kcal - 200, carbs_g = carbs_g - 50
where client_id = '<id>' and is_active;

-- change one exercise's sets in the workout plan (day 'push', exercise 'bench')
update workout_plans
set days = (
  select jsonb_agg(
    case when d->>'id' = 'push' then jsonb_set(d, '{exercises}', (
      select jsonb_agg(case when e->>'id' = 'bench' then e || '{"sets":5,"reps":"3–5"}' else e end)
      from jsonb_array_elements(d->'exercises') e))
    else d end order by ord)
  from jsonb_array_elements(days) with ordinality as t(d, ord))
where client_id = '<id>' and is_active;

-- undo the last change
select before from plan_changes where client_id = '<id>' and plan_table = 'nutrition_plans' order by changed_at desc limit 1;
```

When the meal list changes, keep each meal's `kcal`/macros adding up to the plan totals,
and write both `en` and `ar` (Egyptian Arabic, written as Hima would say it).
A whole new plan from a PDF: build the full JSON, then `update ... set days = '<json>'::jsonb`
(or `meals`) on the active row.
