import { EQUIPMENT } from './exercises'
import type { Filter } from './exercises'

type Props = {
  filter: Filter
  autoFocus?: boolean
  onChange: (filter: Filter) => void
}

// The search box and equipment choice, used by the Exercises page and the picker
export default function ExerciseSearch({ filter, autoFocus, onChange }: Props) {
  return (
    <>
      <input type="search" className="search" aria-label="Search exercises" placeholder="Search by name or muscle"
        autoFocus={autoFocus} value={filter.text} onChange={(e) => onChange({ ...filter, text: e.target.value })} />
      <select aria-label="Filter by equipment" value={filter.equipment}
        onChange={(e) => onChange({ ...filter, equipment: e.target.value as Filter['equipment'] })}>
        <option value="">Any equipment</option>
        {EQUIPMENT.map((q) => <option key={q} value={q}>{q === 'None' ? 'No equipment' : q}</option>)}
      </select>
    </>
  )
}
