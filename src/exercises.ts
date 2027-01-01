export const MUSCLES = ['Chest', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Abs', 'Traps',
  'Lats', 'Lower back', 'Glutes', 'Quads', 'Hamstrings', 'Calves'] as const

export type Muscle = (typeof MUSCLES)[number]
export type Exercise = { name: string; primary: Muscle[]; secondary: Muscle[] }
