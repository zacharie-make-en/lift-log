# Lift log

A workout tracker for hybrid training: strength and cardio in one log. A website for computers and phones. The user also uses it on their iPhone, in Safari or added to the Home Screen.

Stack: React 19, Vite, TypeScript, Supabase (auth, and Postgres with Row Level Security). Plain CSS, no router, no state library. The repo is on GitHub.

## Working agreements

- **The user runs all SQL themselves in Supabase.** When a change needs the database altered, give them the script and say it must be run before the new code works. Never assume it has been run.
- No exercise demo diagrams.

## Commands

- `npm run dev`: start the dev server
- `npm run build`: type-check (`tsc -b`) and build
- `npm run lint`: oxlint. One existing warning, `set-state-in-effect` in `Templates.tsx`
- There are no tests.

`.env.local` (gitignored) must define `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Hosting

Live on Cloudflare Workers since 2027-01-01 (static assets only, no server code). Settings are in `wrangler.jsonc`. Cloudflare builds and deploys every push to `main`, so **pushing publishes**: any SQL a change needs must be run before the push. The two `VITE_` variables are build variables in the Cloudflare dashboard. `packageManager` in `package.json` makes Cloudflare install with the same npm version.

## Files in `src/`

| File | Role |
| --- | --- |
| `main.tsx` | Entry point, renders `AuthGate` |
| `AuthGate.tsx` | Login and sign-up form; renders `App` once there is a session |
| `App.tsx` | Holds the main state (sets, exercises, date, units) and picks the page |
| `ExerciseList.tsx` | Searchable list of custom and built-in exercises, with the form beside it |
| `History.tsx` | The week summary, then one card per day, newest first, with ticked sets grouped by exercise |
| `WeekSummary.tsx` | One week's strength and cardio side by side, at the top of History |
| `Workout.tsx` | The day's sets as one table per exercise: edit, tick, add, reorder, remove |
| `Templates.tsx` | Save, load and delete templates; opens the editor |
| `TemplateEditor.tsx` | Edit a template's name, exercises, sets, reps and order |
| `MoveButtons.tsx`, `move.ts` | The ↑/↓ buttons, and the helper that swaps two list items |
| `MuscleMap.tsx` | Front and back SVG body, shaded by sets worked |
| `Progress.tsx` | One exercise's records, chart and past workouts |
| `LineChart.tsx` | The SVG line chart, drawn without a library |
| `records.ts` | What each kind of exercise has records for, the best set, and whether a set is a record |
| `measures.ts` | The four kinds of exercise, and how each value is typed, converted, stored and described |
| `FieldInput.tsx` | One weight, reps, distance or time box, used by Workout and the template editor |
| `ExerciseForm.tsx` | Add or edit a custom exercise, its equipment and muscles |
| `ExercisePicker.tsx` | "+ Add exercise": a searchable list, used by Workout and the template editor |
| `ExerciseSearch.tsx` | The search box and equipment filter, used by the picker and the Exercises page |
| `Settings.tsx` | Account, password, system/light/dark theme, kg/lb |
| `index.css` | The colour variables for both themes |
| `App.css` | All other styles: header, cards, buttons, inputs, tables |
| `Backup.tsx` | Export and import JSON (shown on the Settings page) |
| `db.ts` | Queries for sets and exercises; converts database rows to app types |
| `format.ts` | The `Units` type, and helpers that group lists, work with days and show weights and dates |
| `exercises.ts` | The `MUSCLES` and `EQUIPMENT` lists, the exercise types, and the `label` and `matches` helpers |
| `supabaseClient.ts` | The Supabase client |

`README.md` is still the Vite template's.

## Database

`sql/` holds only the scripts since 2027-01-01, not the full structure; the user ran `add-equipment.sql` and then `add-kinds.sql` that day. **Pending:** `timed-to-cardio.sql`, which changes four built-ins (jump rope, battle ropes, high knees, jumping jacks) from `time` to `cardio`; the code works with or without it. This is the real structure of the `public` schema, read from Supabase on 2027-01-01. It has only these three tables: no views, functions or triggers. Update this section when the user confirms they have run a script that changes it.

Every column is `not null` except `exercises.user_id`.

**`sets`**

| Column | Type | Default | Constraints |
| --- | --- | --- | --- |
| `id` | `uuid` | `gen_random_uuid()` | primary key |
| `user_id` | `uuid` | `auth.uid()` | references `auth.users`, on delete cascade |
| `date` | `date` | | |
| `reps` | `integer` | | `reps >= 0` |
| `weight_kg` | `numeric` | | `weight_kg >= 0` |
| `created_at` | `timestamptz` | `now()` | |
| `exercise_id` | `uuid` | | references `exercises`, no cascade, so an exercise with sets can't be deleted |
| `done` | `boolean` | `true` | |
| `position` | `integer` | | order within the day |
| `seconds` | `integer` | `0` | `seconds >= 0` |
| `distance_m` | `numeric` | `0` | `distance_m >= 0` |

A check (`sets_measured_check`) also requires reps, seconds or distance to be above 0.

`done` defaults to **true**, so always send it when adding unticked sets.

**`exercises`** (unique on `(user_id, name, equipment)`, nulls not distinct, which the upsert in `saveExercises` relies on)

| Column | Type | Default | Constraints |
| --- | --- | --- | --- |
| `id` | `uuid` | `gen_random_uuid()` | primary key |
| `user_id` | `uuid`, nullable | `auth.uid()` | references `auth.users`, on delete cascade |
| `name` | `text` | | |
| `primary_muscles` | `text[]` | | |
| `secondary_muscles` | `text[]` | `'{}'` | |
| `equipment` | `text` | `'None'` | one of the `EQUIPMENT` values |
| `kind` | `text` | `'reps'` | `reps`, `time`, `cardio` or `carry` |

- `user_id` null means a built-in exercise, shared by everyone. The app only offers edit and delete for custom ones. When adding built-ins by SQL, write `user_id` as null explicitly.
- There are 267 built-ins. The unique constraint also stops duplicate built-ins, but it is case-sensitive and doesn't stop a custom exercise sharing a built-in's name and equipment. Only the check in `App.tsx` prevents those.
- Muscle names aren't checked against `MUSCLES`.

**`templates`** (unique on `(user_id, name)`)

| Column | Type | Default | Constraints |
| --- | --- | --- | --- |
| `id` | `uuid` | `gen_random_uuid()` | primary key |
| `user_id` | `uuid` | `auth.uid()` | references `auth.users`, on delete cascade |
| `name` | `text` | | |
| `items` | `jsonb` | | array of `{ exerciseId, sets, reps, seconds?, distance? }`; the database checks neither its shape nor that the exercises exist |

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

- **Pages** come from the URL hash (`#workout`, `#history`, `#exercises`, `#settings`); anything else shows Workout. `#exercise/<id>` shows one exercise's progress, opened by clicking its name.
- **Saving:** most changes go through `change()` in `App.tsx`, which sets `busy`, runs the action, then reloads all sets and exercises. Ticking or editing a set uses `updateSet()` instead, which updates the screen first and reloads only if saving fails. Templates load and save on their own, straight from `Templates.tsx`.
- **Only ticked sets (`done`) count** for History, the muscle map and "last time" values. In `App.tsx`, use `completed` for these, not `sets`. Backups include unticked sets too.
- **Values are always stored in kg, metres and seconds.** They are converted and rounded for display only (weights to 0.1, km and miles to 0.01). A value is converted back only if the user changed it, so rounding never alters saved ones. The units (kg/lb and km/mi) are saved in Supabase user metadata as `unit` and `distanceUnit`, with copies in `localStorage`.
- **Kinds:** an exercise's `kind` decides which boxes a set has (`FIELDS` in `measures.ts`): `reps` (weight, reps), `time` (time), `cardio` (distance, time) or `carry` (weight, and distance always in metres). Every set has all four values, with unused ones at 0. Changing a custom exercise's kind leaves its old sets alone, so use `kindOf(set, kind)` to tell how a set was really measured. Times are typed as digits that fill in from the right (2530 is 25:30), because phone number pads have no colon.
- **Theme:** follows the computer by default. Choosing Light or Dark sets `data-theme` on `<html>` and saves it in `localStorage` only (per browser); a script in `index.html` applies it before the page draws. Colours are `light-dark()` pairs. Use the variables in `index.css` for every colour, never a fixed one, and check both themes.
- **Layout:** Workout and Exercises have two columns (`.columns`): a list on the left, and a sticky muscle map or form on the right, stacked below 960px wide. Other pages are 760px wide.
- **Phones:** the layout for 600px and below is at the end of `App.css`, with the menu as a bar along the bottom; below 360px the set number is hidden. Check every change at 375px wide as well as on a wide screen. Keep controls 44px tall and input text at least 16px (Safari zooms in on anything smaller), and never rely on hovering. On phones the exercise form is hidden until "+ New exercise" or Edit.
- **Home Screen:** `public/manifest.webmanifest` and the `icon-*.png` files give the name and icon. It needs a connection; there is no offline mode.
- **Shared style:** put each section in a `.card` and lay out controls with `.row`. Buttons are plain by default; add `.primary` for the main action or the chosen option, `.danger` for deleting, `.icon` for small symbol buttons, and wrap "pick one" buttons in `.choice`. `.secondary` only marks a secondary muscle.
- **Dates** are `YYYY-MM-DD` text in the user's local time and are compared as text. Avoid `toISOString()` for "today", since it gives the UTC date. The chosen day is kept in `sessionStorage` so it survives a refresh, but only when it isn't today; a new tab starts on today.
- **Set order** within a day comes from `position`; `created_at` only records when a set was logged (and breaks ties), so never change it to reorder. `getSets` sorts by date then position, and `daySets` and `lastSet` rely on that. New sets go after the day's highest position. The ↑/↓ buttons on the Workout page call `reorderSets`, which renumbers the day from 1. Positions can have gaps, and an imported day may not start at 1. An exercise's place in the day is that of its first set. `getSets` reads in pages because Supabase limits rows per request.
- **Adding an exercise** to a workout creates one unticked set using the last completed set's values, or `firstValues` (such as 8 reps at 20 kg / 45 lb, or 20 minutes). "+ Add set" copies the set above it.
- **Equipment:** each name and equipment pair is its own exercise, with its own history. Always show an exercise with `label()`, such as "Bench press (Barbell)"; equipment `None` shows just the name. Changing `EQUIPMENT` also needs SQL, as the database checks the values.
- **Last time:** under each set's boxes, Workout shows the same set number from the last day before the one on screen with completed sets of that exercise. Sets beyond that day's count show nothing.
- **Records** are worked out from `completed`, never stored, so editing or deleting a set updates them. A set is a record if it beats every earlier completed set of that exercise on any of the metrics from `metricsFor`: weight or estimated one-rep max (Epley), or reps when no weight was ever used; longest time; longest distance; or heaviest or longest carry. Cardio also counts a faster time at one of `DISTANCES` (a set from 0.5% under to 5% over it, using its actual time). Overall pace is shown but never marks a record, as any sprint would win. The first day of an exercise never counts.
- **Exercises are referenced by ID**, so renaming is safe. One with logged sets, ticked or not, can't be deleted.
- **Templates** store exercises, sets, reps, time and distance, never weights. Items from before kinds have no `seconds` or `distance`; `fitKind` fills the gaps. Saving writes one item per set, in order, and editing does the same with each exercise's sets kept together; loading still honours `sets` > 1 from older templates. Loading adds unticked sets, with weights from the last completed set (same reps preferred, otherwise any, otherwise 0), and skips exercises that no longer exist.
- **Week summary:** weeks run Monday to Sunday and count `completed` only. Sets whose `kindOf` is `cardio` are cardio, and everything else, including holds and carries, is strength. Distances are totalled per exercise, never across them.
- **Muscle map:** each set gives 1 to primary muscles and 0.5 to secondary ones, over the selected day or the 7 days ending on it. Full colour is reached at 6 (day) or 14 (week).
- **Backups** contain sets and custom exercises, matched by exercise name, equipment and whether it's built-in, because IDs can differ. In older backups without equipment, a name means the custom exercise in that backup, otherwise the built-in (`Barbell` first, then `None`). Templates and units are not included. Older backups have no `kind`, `seconds` or `distance`. Import replaces existing data, adding the new data before deleting the old, so a failure partway can leave duplicates but shouldn't lose sets. Backups without `done` import as ticked. Sets are listed in order, with `createdAt`; older backups without it get the import time.

## Ideas for later

Not started; don't build these unless asked: a rest timer, offline support, a nicer muscle diagram, social features.
