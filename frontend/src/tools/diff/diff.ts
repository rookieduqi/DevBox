import diffSequence from '../../vendor/diff-sequences.js'
import { inspect, type InputError, type InputSummary } from './limits'

export type Side = 'left' | 'right'
export type Change = {
  kind: 'added' | 'removed' | 'modified'
  left: number | null
  right: number | null
}
export interface DiffResult {
  ok: true
  left: InputSummary
  right: InputSummary
  changes: Change[]
  endingChanges: number
  firstEnding: { left: number; right: number } | null
}
export type DiffResponse = DiffResult | { ok: false; side: Side; reason: InputError }

// Keep a terminator per line. Comparing only the aggregate type would miss
// two mixed-ending files with the same counts but different positions.
function split(value: string) {
  const lines: string[] = []
  const endings: string[] = []
  let from = 0
  for (const match of value.matchAll(/\r\n?|\n/g)) {
    lines.push(value.slice(from, match.index))
    endings.push(match[0])
    from = match.index + match[0].length
  }
  if (from < value.length) lines.push(value.slice(from))
  return { lines, endings }
}

export function compare(left: string, right: string): DiffResponse {
  const a = inspect(left)
  if (!a.ok) return { ok: false, side: 'left', reason: a.reason }
  const b = inspect(right)
  if (!b.ok) return { ok: false, side: 'right', reason: b.reason }
  const oldText = split(left)
  const newText = split(right)
  const result: DiffResult = {
    ok: true, left: a.info, right: b.info, changes: [], endingChanges: 0, firstEnding: null
  }
  let i = 0, j = 0
  const compareBreak = () => {
    const x = oldText.endings[i], y = newText.endings[j]
    if (x && y && x !== y) {
      result.endingChanges++
      result.firstEnding ??= { left: i + 1, right: j + 1 }
    }
  }

  // Consecutive unmatched lines form a replacement block. Pair only lines
  // inside the same block, leaving any surplus as additions or deletions.
  const visit = (count: number, startA: number, startB: number) => {
    while (i < startA && j < startB) {
      compareBreak()
      result.changes.push({ kind: 'modified', left: ++i, right: ++j })
    }
    while (i < startA) result.changes.push({ kind: 'removed', left: ++i, right: null })
    while (j < startB) result.changes.push({ kind: 'added', left: null, right: ++j })
    for (let k = 0; k < count; k++) {
      compareBreak()
      i++
      j++
    }
  }
  diffSequence(a.info.lines, b.info.lines, (x, y) => oldText.lines[x] === newText.lines[y], visit)
  visit(0, a.info.lines, b.info.lines)
  return result
}
