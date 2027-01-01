export const MUSCLES = ['Chest', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Abs', 'Traps',
  'Lats', 'Lower back', 'Glutes', 'Quads', 'Hamstrings', 'Calves'] as const

export type Muscle = (typeof MUSCLES)[number]
export type Exercise = { name: string; primary: Muscle[]; secondary: Muscle[] }

export const DEFAULT_EXERCISES: Exercise[] = [
  { name: 'Bench press', primary: ['Chest'], secondary: ['Triceps', 'Shoulders'] },
  { name: 'Squat', primary: ['Quads', 'Glutes'], secondary: ['Hamstrings', 'Lower back'] },
  { name: 'Deadlift', primary: ['Glutes', 'Hamstrings', 'Lower back'], secondary: ['Traps', 'Forearms', 'Quads'] },
  { name: 'Overhead press', primary: ['Shoulders'], secondary: ['Triceps', 'Traps'] },
  { name: 'Pull-up', primary: ['Lats'], secondary: ['Biceps', 'Forearms'] },
]
