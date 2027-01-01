import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { readable } from './format'

const HEIGHT = 230
const LEFT = 44, RIGHT = 14, TOP = 14, BOTTOM = 30

// Round numbers for the left axis that cover every value
function axis(values: number[]) {
  const min = Math.min(...values), max = Math.max(...values)
  // At least 1 apart, as half a rep means nothing
  const rough = Math.max(1, (max - min || max * 0.1) / 3)
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!
  const first = Math.floor(min / step)
  const last = Math.max(Math.ceil(max / step), first + 1)
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(6)))
}

type Props = { label: string; unit: string; points: { date: string; value: number }[] }

// One line over time. Point at it, touch it or use the arrow keys to read each workout
export default function LineChart({ label, unit, points }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null) // null means the latest

  // Draw at the real width, so text stays the same size on every screen
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const index = Math.min(chosen ?? points.length - 1, points.length - 1)
  const ticks = axis(points.map((p) => p.value))
  const times = points.map((p) => Date.parse(p.date))
  const start = times[0], span = times[times.length - 1] - start
  const x = (i: number) => (span === 0 ? (LEFT + width - RIGHT) / 2 : LEFT + ((times[i] - start) / span) * (width - LEFT - RIGHT))
  const y = (value: number) =>
    HEIGHT - BOTTOM - ((value - ticks[0]) / (ticks[ticks.length - 1] - ticks[0])) * (HEIGHT - TOP - BOTTOM)

  function choose(event: PointerEvent<SVGSVGElement>) {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left
    const distance = (i: number) => Math.abs(x(i) - at)
    setChosen(points.reduce((near, _, i) => (distance(i) < distance(near) ? i : near), 0))
  }

  function onKeyDown(event: KeyboardEvent) {
    const by = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (!by) return
    event.preventDefault()
    setChosen(Math.max(0, Math.min(points.length - 1, index + by)))
  }

  const shortDate = (date: string) => readable(date).split(' ').slice(1).join(' ')
  const showDots = points.length * 14 < width

  return (
    <div ref={box} className="chart">
      <p aria-live="polite"><strong>{points[index].value} {unit}</strong> <span className="muted">{readable(points[index].date)}</span></p>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" tabIndex={0}
          aria-label={`${label} over ${points.length} workouts. Use the left and right arrow keys to read each one.`}
          onPointerDown={choose} onPointerMove={choose} onKeyDown={onKeyDown}>
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} />
              <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{t}</text>
            </g>
          ))}
          <text x={span === 0 ? x(0) : LEFT} y={HEIGHT - 8} textAnchor={span === 0 ? 'middle' : 'start'}>{shortDate(points[0].date)}</text>
          {span > 0 && <text x={width - RIGHT} y={HEIGHT - 8} textAnchor="end">{shortDate(points[points.length - 1].date)}</text>}
          <line className="pointer" x1={x(index)} x2={x(index)} y1={TOP} y2={HEIGHT - BOTTOM} />
          <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
          {points.map((p, i) => (showDots || i === index) && (
            <circle key={p.date} cx={x(i)} cy={y(p.value)} r={i === index ? 6 : 4} />
          ))}
        </svg>
      )}
    </div>
  )
}
