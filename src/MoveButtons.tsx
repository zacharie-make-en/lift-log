type Props = {
  label: string
  first: boolean
  last: boolean
  busy: boolean
  onMove: (by: -1 | 1) => void
}

// Up and down arrows for changing the order of something
export default function MoveButtons({ label, first, last, busy, onMove }: Props) {
  return (
    <span className="move">
      <button type="button" className="icon" aria-label={`Move ${label} up`} disabled={busy || first} onClick={() => onMove(-1)}>↑</button>
      <button type="button" className="icon" aria-label={`Move ${label} down`} disabled={busy || last} onClick={() => onMove(1)}>↓</button>
    </span>
  )
}
