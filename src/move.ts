// A copy of the list with one item swapped with the one before (-1) or after (1) it
export function move<T>(list: T[], index: number, by: -1 | 1) {
  const copy = [...list]
  copy[index] = list[index + by]
  copy[index + by] = list[index]
  return copy
}
