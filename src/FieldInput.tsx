import { useState } from 'react'
import { FIELD_NAMES, fromText, toText, typeClock } from './measures'
import type { Field, Kind } from './measures'
import type { Units } from './format'

type Props = {
  field: Field
  kind: Kind
  units: Units
  value: number
  onChange: (value: number) => void // called as you type, whenever the box holds something valid
  onBlur?: () => void
}

// One box for a weight, reps, distance or time
export default function FieldInput({ field, kind, units, value, onChange, onBlur }: Props) {
  const [first] = useState(() => ({ value, text: toText(field, value, kind, units) }))
  const [text, setText] = useState(first.text)

  function change(typed: string) {
    const next = field === 'seconds' ? typeClock(typed) : typed
    setText(next)
    // Typing the original text back restores the exact value, so rounding never alters a saved one
    const read = next === first.text ? first.value : fromText(field, next, kind, units)
    if (read !== undefined) onChange(read)
  }

  // Tidy up, going back to the last valid value if the box is empty or invalid
  function leave() {
    setText(toText(field, value, kind, units))
    onBlur?.()
  }

  const shared = { 'aria-label': FIELD_NAMES[field], value: text, onBlur: leave }
  if (field === 'seconds') {
    return <input {...shared} className="clock" inputMode="numeric" placeholder="0:00"
      onFocus={(e) => e.target.select()} onChange={(e) => change(e.target.value)} />
  }
  return <input {...shared} type="number" min={field === 'reps' ? 1 : 0} step={field === 'reps' ? 1 : 'any'}
    inputMode={field === 'reps' ? 'numeric' : 'decimal'} onChange={(e) => change(e.target.value)} />
}
