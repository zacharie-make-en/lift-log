-- Lets exercises be logged by time or distance, and adds cardio, timed and carry exercises.
-- Run once in the Supabase SQL Editor, after add-equipment.sql. If any step fails, nothing is changed.
-- Logged sets keep all their values. The app that is live now keeps working after this runs.
begin;

-- What you log: reps (weight and reps), time, cardio (distance and time) or carry (weight and distance)
alter table public.exercises
  add column kind text not null default 'reps'
  check (kind in ('reps', 'time', 'cardio', 'carry'));

-- A set leaves the values it doesn't use at 0
alter table public.sets
  add column seconds integer not null default 0 check (seconds >= 0),
  add column distance_m numeric not null default 0 check (distance_m >= 0);

alter table public.sets drop constraint sets_reps_check;
alter table public.sets
  add constraint sets_reps_check check (reps >= 0),
  add constraint sets_measured_check check (reps > 0 or seconds > 0 or distance_m > 0);

-- A plate pinch is a hold
update public.exercises set kind = 'time' where user_id is null and name = 'Plate pinch';

-- New built-in exercises (user_id null means shared by everyone)
insert into public.exercises (user_id, name, equipment, kind, primary_muscles, secondary_muscles) values
  -- Time
  (null, 'Plank', 'None', 'time', '{Abs}', '{Shoulders,Glutes}'),
  (null, 'Side plank', 'None', 'time', '{Abs}', '{Shoulders}'),
  (null, 'Hollow hold', 'None', 'time', '{Abs}', '{Quads}'),
  (null, 'L-sit', 'None', 'time', '{Abs}', '{Triceps,Quads}'),
  (null, 'Wall sit', 'None', 'time', '{Quads}', '{Glutes}'),
  (null, 'Dead hang', 'None', 'time', '{Forearms}', '{Lats}'),
  (null, 'Handstand hold', 'None', 'time', '{Shoulders}', '{Triceps,Abs}'),
  (null, 'Battle ropes', 'Other', 'time', '{Shoulders}', '{Abs,Forearms}'),
  (null, 'Jump rope', 'Other', 'time', '{Calves}', '{Shoulders,Forearms}'),
  (null, 'High knees', 'None', 'time', '{Quads}', '{Calves,Abs}'),
  (null, 'Jumping jacks', 'None', 'time', '{Calves}', '{Shoulders}'),
  -- Distance and time
  (null, 'Running', 'None', 'cardio', '{Quads,Hamstrings,Calves}', '{Glutes}'),
  (null, 'Sprint', 'None', 'cardio', '{Hamstrings,Glutes,Quads}', '{Calves}'),
  (null, 'Treadmill', 'Machine', 'cardio', '{Quads,Hamstrings,Calves}', '{Glutes}'),
  (null, 'Incline walk', 'Machine', 'cardio', '{Glutes,Calves}', '{Hamstrings,Quads}'),
  (null, 'Walking', 'None', 'cardio', '{Calves}', '{Quads,Glutes}'),
  (null, 'Hiking', 'None', 'cardio', '{Quads,Glutes}', '{Calves,Hamstrings}'),
  (null, 'Rucking', 'Other', 'cardio', '{Quads,Glutes}', '{Calves,Traps}'),
  (null, 'Cycling', 'Other', 'cardio', '{Quads}', '{Glutes,Hamstrings,Calves}'),
  (null, 'Stationary bike', 'Machine', 'cardio', '{Quads}', '{Glutes,Hamstrings,Calves}'),
  (null, 'Air bike', 'Machine', 'cardio', '{Quads}', '{Glutes,Hamstrings,Shoulders}'),
  (null, 'Rowing machine', 'Machine', 'cardio', '{Lats,Quads}', '{Biceps,Hamstrings,"Lower back"}'),
  (null, 'Ski erg', 'Machine', 'cardio', '{Lats,Triceps}', '{Abs,Shoulders}'),
  (null, 'Elliptical', 'Machine', 'cardio', '{Quads}', '{Glutes,Hamstrings}'),
  (null, 'Stair climber', 'Machine', 'cardio', '{Quads,Glutes}', '{Calves}'),
  (null, 'Swimming', 'None', 'cardio', '{Lats,Shoulders}', '{Triceps,Abs}'),
  -- Weight and distance
  (null, 'Farmer''s carry', 'Dumbbell', 'carry', '{Forearms,Traps}', '{Abs}'),
  (null, 'Farmer''s carry', 'Kettlebell', 'carry', '{Forearms,Traps}', '{Abs}'),
  (null, 'Farmer''s carry', 'Other', 'carry', '{Forearms,Traps}', '{Abs}'),
  (null, 'Suitcase carry', 'Dumbbell', 'carry', '{Forearms,Abs}', '{Traps}'),
  (null, 'Suitcase carry', 'Kettlebell', 'carry', '{Forearms,Abs}', '{Traps}'),
  (null, 'Overhead carry', 'Dumbbell', 'carry', '{Shoulders}', '{Abs,Traps}'),
  (null, 'Overhead carry', 'Kettlebell', 'carry', '{Shoulders}', '{Abs,Traps}'),
  (null, 'Front rack carry', 'Kettlebell', 'carry', '{Abs}', '{Shoulders,Quads}'),
  (null, 'Sandbag carry', 'Other', 'carry', '{Abs,Glutes}', '{Biceps,"Lower back"}'),
  (null, 'Sled push', 'Other', 'carry', '{Quads,Glutes}', '{Calves,Hamstrings}'),
  (null, 'Sled pull', 'Other', 'carry', '{Hamstrings,Lats}', '{Biceps,Glutes,Forearms}'),
  (null, 'Sandbag lunge', 'Other', 'carry', '{Quads,Glutes}', '{Hamstrings}'),
  (null, 'Burpee broad jump', 'None', 'carry', '{Quads,Chest}', '{Shoulders,Glutes}'),
  -- Weight and reps
  (null, 'Wall ball', 'Other', 'reps', '{Quads,Shoulders}', '{Glutes}')
on conflict do nothing;

commit;
