-- Counts four built-in timed exercises as cardio. Distance is optional for cardio, so you can still log only a time.
-- Run in the Supabase SQL Editor, after add-kinds.sql. Logged sets aren't changed.
-- It should list 4 exercises when it finishes.
update public.exercises
set kind = 'cardio'
where user_id is null
  and name in ('Jump rope', 'Battle ropes', 'High knees', 'Jumping jacks')
returning name, equipment, kind;
