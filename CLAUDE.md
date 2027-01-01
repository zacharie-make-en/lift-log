# Lift log

A strength workout tracker. Web only, designed for computer screens (no mobile layout needed).

Stack: React 19, Vite, TypeScript, Supabase (auth, and Postgres with Row Level Security). Plain CSS, no router, no state library. The repo is on GitHub; the app isn't hosted anywhere yet.

## Working agreements

- **The user runs all SQL themselves in Supabase.** When a change needs the database altered, give them the script and say it must be run before the new code works. Never assume it has been run.
- No exercise demo diagrams.

## Commands

- `npm run dev`: start the dev server
- `npm run build`: type-check (`tsc -b`) and build
- `npm run lint`: oxlint. One existing warning, `set-state-in-effect` in `Templates.tsx`
- There are no tests.

`.env.local` (gitignored) must define `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Files in `src/`

| File | Role |
| --- | --- |
| `main.tsx` | Entry point, renders `AuthGate` |
| `AuthGate.tsx` | Login and sign-up form; renders `App` once there is a session |
| `App.tsx` | Holds the main state (sets, exercises, date, unit) and picks the page |
| `ExerciseList.tsx` | Searchable list of custom and built-in exercises, with the form beside it |
| `History.tsx` | One card per day, newest first, with ticked sets grouped by exercise |
| `Workout.tsx` | The day's sets as one table per exercise: edit, tick, add, reorder, remove |
| `Templates.tsx` | Save, load and delete templates; opens the editor |
| `TemplateEditor.tsx` | Edit a template's name, exercises, sets, reps and order |
| `MoveButtons.tsx`, `move.ts` | The ↑/↓ buttons, and the helper that swaps two list items |
| `MuscleMap.tsx` | Front and back SVG body, shaded by sets worked |
| `ExerciseForm.tsx` | Add or edit a custom exercise, its equipment and muscles |
| `ExercisePicker.tsx` | "+ Add exercise": a searchable list, used by Workout and the template editor |
| `ExerciseSearch.tsx` | The search box and equipment filter, used by the picker and the Exercises page |
| `Settings.tsx` | Account, password, system/light/dark theme, kg/lb |
| `index.css` | The colour variables for both themes |
| `App.css` | All other styles: header, cards, buttons, inputs, tables |
| `Backup.tsx` | Export and import JSON (shown on the Settings page) |
| `db.ts` | Queries for sets and exercises; converts database rows to app types |
| `exercises.ts` | The `MUSCLES` and `EQUIPMENT` lists, the exercise types, and the `label` and `matches` helpers |
| `supabaseClient.ts` | The Supabase client |

`README.md` is still the Vite template's.

## Database

**Pending:** `sql/add-equipment.sql` was written on 2027-01-01 and the code needs it, but the user hasn't confirmed running it. It adds `exercises.equipment` (`text`, not null, default `'None'`, limited to the `EQUIPMENT` values), replaces the unique constraint with `unique nulls not distinct (user_id, name, equipment)`, and brings the built-ins to 227. The tables below describe the structure before it.

`sql/` holds only that script, not the full structure. This is the real structure of the `public` schema, read from Supabase on 2027-01-01. It has only these three tables: no views, functions or triggers. Update this section when the user confirms they have run a script that changes it.

Every column is `not null` except `exercises.user_id`.

**`sets`**

| Column | Type | Default | Constraints |
| --- | --- | --- | --- |
| `id` | `uuid` | `gen_random_uuid()` | primary key |
| `user_id` | `uuid` | `auth.uid()` | references `auth.users`, on delete cascade |
| `date` | `date` | | |
| `reps` | `integer` | | `reps > 0` |
| `weight_kg` | `numeric` | | `weight_kg >= 0` |
| `created_at` | `timestamptz` | `now()` | |
| `exercise_id` | `uuid` | | references `exercises`, no cascade, so an exercise with sets can't be deleted |
| `done` | `boolean` | `true` | |
| `position` | `integer` | | order within the day |

`done` defaults to **true**, so always send it when adding unticked sets.

**`exercises`** (unique on `(user_id, name)`, which the upsert in `saveExercises` relies on)

| Column | Type | Default | Constraints |
| --- | --- | --- | --- |
| `id` | `uuid` | `gen_random_uuid()` | primary key |
| `user_id` | `uuid`, nullable | `auth.uid()` | references `auth.users`, on delete cascade |
| `name` | `text` | | |
| `primary_muscles` | `text[]` | | |
| `secondary_muscles` | `text[]` | `'{}'` | |

- `user_id` null means a built-in exercise, shared by everyone. The app only offers edit and delete for custom ones. When adding built-ins by SQL, write `user_id` as null explicitly.
- The unique constraint is case-sensitive, and doesn't stop duplicate built-ins (nulls count as different) or a custom exercise sharing a built-in's name. Only the check in `App.tsx` prevents those.
- Muscle names aren't checked against `MUSCLES`.

**`templates`** (unique on `(user_id, name)`)

| Column | Type | Default | Constraints |
| --- | --- | --- | --- |
| `id` | `uuid` | `gen_random_uuid()` | primary key |
| `user_id` | `uuid` | `auth.uid()` | references `auth.users`, on delete cascade |
| `name` | `text` | | |
| `items` | `jsonb` | | array of `{ exerciseId, sets, reps }`; the database checks neither its shape nor that the exercises exist |

The only indexes are those behind the primary keys and unique constraints.

**Row Level Security** is on for all three tables. All policies are for the `authenticated` role; `anon` can't read or write rows.

| Table | Policy | Applies to | Rule (`using`, and `with check` for writes) |
| --- | --- | --- | --- |
| `sets` | `own sets` | all | `auth.uid() = user_id` |
| `exercises` | `own exercises` | all | `auth.uid() = user_id` |
| `exercises` | `read default exercises` | select | `user_id is null` |
| `templates` | `own templates` | all | `auth.uid() = user_id` |

`own sets` doesn't check that `exercise_id` is an exercise the user can see (foreign keys ignore RLS).

The client never sends `user_id` or filters by it: the defaults fill it in and RLS limits each user to their own rows. An update or delete that RLS filters out changes zero rows **without returning an error**, so a missing policy looks like a change that doesn't stick. New tables need the same default and policies.

## How it works

- **Pages** come from the URL hash (`#workout`, `#history`, `#exercises`, `#settings`); anything else shows Workout.
- **Saving:** most changes go through `change()` in `App.tsx`, which sets `busy`, runs the action, then reloads all sets and exercises. Ticking or editing a set uses `updateSet()` instead, which updates the screen first and reloads only if saving fails. Templates load and save on their own, straight from `Templates.tsx`.
- **Only ticked sets (`done`) count** for History, the muscle map and "last time" values. In `App.tsx`, use `completed` for these, not `sets`. Backups include unticked sets too.
- **Weights are always stored in kg.** They are converted and rounded to 0.1 for display only. A set's weight is converted back only if the user changed it, so rounding never alters saved values. The unit is saved in Supabase user metadata, with a copy in `localStorage`.
- **Theme:** follows the computer by default. Choosing Light or Dark sets `data-theme` on `<html>` and saves it in `localStorage` only (per browser); a script in `index.html` applies it before the page draws. Colours are `light-dark()` pairs. Use the variables in `index.css` for every colour, never a fixed one, and check both themes.
- **Layout:** Workout and Exercises have two columns (`.columns`): a list on the left, and a sticky muscle map or form on the right, stacked below 960px wide. Other pages are 760px wide.
- **Shared style:** put each section in a `.card` and lay out controls with `.row`. Buttons are plain by default; add `.primary` for the main action or the chosen option, `.danger` for deleting, `.icon` for small symbol buttons, and wrap "pick one" buttons in `.choice`. `.secondary` only marks a secondary muscle.
- **Dates** are `YYYY-MM-DD` text in the user's local time and are compared as text. Avoid `toISOString()` for "today", since it gives the UTC date. The chosen day is kept in `sessionStorage` so it survives a refresh, but only when it isn't today; a new tab starts on today.
- **Set order** within a day comes from `position`; `created_at` only records when a set was logged (and breaks ties), so never change it to reorder. `getSets` sorts by date then position, and `daySets` and `lastSet` rely on that. New sets go after the day's highest position. The ↑/↓ buttons on the Workout page call `reorderSets`, which renumbers the day from 1. Positions can have gaps, and an imported day may not start at 1. An exercise's place in the day is that of its first set. `getSets` reads in pages because Supabase limits rows per request.
- **Adding an exercise** to a workout creates one unticked set using the last completed set's reps and weight, or 8 reps at 20 kg / 45 lb. "+ Add set" copies the set above it.
- **Equipment:** each name and equipment pair is its own exercise, with its own history. Always show an exercise with `label()`, such as "Bench press (Barbell)"; equipment `None` shows just the name. Changing `EQUIPMENT` also needs SQL, as the database checks the values.
- **Exercises are referenced by ID**, so renaming is safe. One with logged sets, ticked or not, can't be deleted.
- **Templates** store exercises, sets and reps, never weights. Saving writes one item per set, in order, and editing does the same with each exercise's sets kept together; loading still honours `sets` > 1 from older templates. Loading adds unticked sets, with weights from the last completed set (same reps preferred, otherwise any, otherwise 0), and skips exercises that no longer exist.
- **Muscle map:** each set gives 1 to primary muscles and 0.5 to secondary ones, over the selected day or the 7 days ending on it. Full colour is reached at 6 (day) or 14 (week).
- **Backups** contain sets and custom exercises, matched by exercise name, equipment and whether it's built-in, because IDs can differ. In older backups without equipment, a name means the custom exercise in that backup, otherwise the built-in (`Barbell` first, then `None`). Templates and the unit are not included. Import replaces existing data, adding the new data before deleting the old, so a failure partway can leave duplicates but shouldn't lose sets. Backups without `done` import as ticked. Sets are listed in order, with `createdAt`; older backups without it get the import time.

## Ideas for later

Not started; don't build these unless asked: progress charts, personal records, putting it online, a nicer muscle diagram, social features.
