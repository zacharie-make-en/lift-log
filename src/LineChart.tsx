import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { readable } from './format'
import { clock } from './measures'
import type { Metric } from './records'

const HEIGHT = 230
const LEFT = 50, RIGHT = 14, TOP = 14, BOTTOM = 30

// Round numbers for the left axis that cover every value
function axis(values: number[], metric: Metric) {
  const min = Math.min(...values), max = Math.max(...values)
  const rough = Math.max(metric.minStep, (max - min || max * 0.1) / 3)
  const power = 10 ** Math.floor(Math.log10(rough))
  // Times go up in steps like 15 seconds or 5 minutes instead
  const steps = metric.clock ? [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600] : [1, 2, 5, 10].map((n) => n * power)
  const step = steps.find((n) => n >= rough) ?? Math.ceil(rough / 3600) * 3600
  const first = Math.floor(min / step)
  const last = Math.max(Math.ceil(max / step), first + 1)
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(6)))
}

type Props = { metric: Metric; points: { date: string; value: number }[] }

// One line over time. Point at it, touch it or use the arrow keys to read each workout
export default function LineChart({ metric, points }: Props) {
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
  const ticks = axis(points.map((p) => p.value), metric)
  const times = points.map((p) => Date.parse(p.date))
  const start = times[0], span = times[times.length - 1] - start
  const x = (i: number) => (span === 0 ? (LEFT + width - RIGHT) / 2 : LEFT + ((times[i] - start) / span) * (width - LEFT - RIGHT))
  // Better is always up, so a faster pace is higher
  const y = (value: number) => {
    const part = (value - ticks[0]) / (ticks[ticks.length - 1] - ticks[0])
    return HEIGHT - BOTTOM - (metric.lower ? 1 - part : part) * (HEIGHT - TOP - BOTTOM)
  }
  const text = (value: number) => (metric.clock ? clock(value) : String(value))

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
      <p aria-live="polite"><strong>{text(points[index].value)} {metric.unit}</strong> <span className="muted">{readable(points[index].date)}</span></p>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" tabIndex={0}
          aria-label={`${metric.name} over ${points.length} workouts. Use the left and right arrow keys to read each one.`}
          onPointerDown={choose} onPointerMove={choose} onKeyDown={onKeyDown}>
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} />
              <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">{text(t)}</text>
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
