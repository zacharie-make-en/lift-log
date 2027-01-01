export type Unit = 'kg' | 'lb'
export const LB_PER_KG = 2.20462262

// Weights are always saved in kg and only converted for the screen
export const fromKg = (kg: number, unit: Unit) => Math.round((unit === 'lb' ? kg * LB_PER_KG : kg) * 10) / 10

// Text like "Fri 1 Jan 2027". Noon keeps it on the right day in every time zone
export const readable = (day: string) => new Date(`${day}T12:00:00`)
  .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  .replace(',', '')
