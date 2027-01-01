import { useState } from 'react'
import { MUSCLES } from './exercises'
import type { Exercise, Muscle } from './exercises'

type Shapes = Partial<Record<Muscle, string>>

// An oval written as an SVG path
const oval = (x: number, y: number, a: number, b: number) =>
  `M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0`

// Only one half of the body is drawn here. The other half is mirrored.
const FRONT: Shapes = {
  Traps: 'M92 60V72L74 74Z',
  Shoulders: oval(66, 86, 13, 14),
  Chest: 'M98 80L78 82Q72 102 84 112Q92 116 98 110Z',
  Biceps: oval(57, 120, 10, 21),
  Forearms: oval(47, 173, 9, 27),
  Abs: 'M98 118H85Q82 150 88 180L98 190Z',
  Quads: oval(82, 256, 15, 47),
  Calves: oval(78, 352, 9, 32),
}
const BACK: Shapes = {
  Traps: 'M98 60L92 62V73L72 80L98 128Z',
  Shoulders: oval(65, 87, 13, 14),
  Triceps: oval(57, 119, 10, 23),
  Forearms: FRONT.Forearms,
  Lats: 'M96 132L74 92Q72 125 88 160L96 154Z',
  'Lower back': 'M98 150L87 165L89 186H98Z',
  Glutes: oval(85, 206, 14, 19),
  Hamstrings: oval(82, 264, 14, 42),
  Calves: oval(79, 345, 12, 33),
}
const BODY = [
  oval(100, 36, 18, 22),
  'M91 52h9v22h-9Z',
  'M100 68H92L68 76Q56 82 59 104L76 118L82 175L72 214L100 222Z',
  'M66 80Q52 86 49 120L35 195L32 222L45 228L53 198L70 140L78 100Z',
  'M72 205Q62 250 72 305L68 345L73 398L64 416H86L88 398L91 345V305L100 220Z',
]

function Figure({ shapes, score, top }: { shapes: Shapes; score: Partial<Record<Muscle, number>>; top: number }) {
  const half = (
    <>
      {BODY.map((d) => <path key={d} d={d} className="body" />)}
      {MUSCLES.filter((m) => shapes[m]).map((m) => {
        const sets = score[m] ?? 0
        return (
          <path key={m} d={shapes[m]} className={sets ? 'muscle hit' : 'muscle'}
            fillOpacity={sets ? 0.3 + 0.7 * Math.min(sets / top, 1) : 1}>
            <title>{`${m}: ${sets} sets`}</title>
          </path>
        )
      })}
    </>
  )
  return (
    <svg viewBox="0 0 200 420">
      {half}
      <g transform="matrix(-1 0 0 1 200 0)">{half}</g>
    </svg>
  )
}

type Props = { sets: { date: string; exerciseId: string }[]; exercises: (Exercise & { id: string })[]; date: string }

export default function MuscleMap({ sets, exercises, date }: Props) {
  const [days, setDays] = useState(1)

  // Dates are text like 2026-12-31, so they compare correctly as text
  const start = new Date(`${date}T12:00:00Z`)
  start.setUTCDate(start.getUTCDate() - (days - 1))
  const first = start.toISOString().slice(0, 10)

  const score: Partial<Record<Muscle, number>> = {}
  for (const set of sets.filter((s) => s.date >= first && s.date <= date)) {
    const exercise = exercises.find((e) => e.id === set.exerciseId)
    exercise?.primary.forEach((m) => (score[m] = (score[m] ?? 0) + 1))
    exercise?.secondary.forEach((m) => (score[m] = (score[m] ?? 0) + 0.5))
  }
  const top = days === 1 ? 6 : 14

  return (
    <section className="card">
      <h2>Muscles worked</h2>
      <div className="choice">
        <button className={days === 1 ? 'primary' : ''} aria-pressed={days === 1} onClick={() => setDays(1)}>This day</button>
        <button className={days === 7 ? 'primary' : ''} aria-pressed={days === 7} onClick={() => setDays(7)}>7 days to this date</button>
      </div>
      <div className="figures">
        <Figure shapes={FRONT} score={score} top={top} />
        <Figure shapes={BACK} score={score} top={top} />
      </div>
    </section>
  )
}
