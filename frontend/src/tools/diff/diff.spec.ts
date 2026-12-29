import { describe, expect, it } from 'vitest'
import { compare } from './diff'
import { MAX_BYTES, MAX_LINES } from './limits'

function diff(a: string, b: string) {
  const summary = compare(a, b)
  if (!summary.ok) throw Error('Unexpected rejection')
  return summary
}

describe('TC-013 line alignment', () => {
  it('does not count phantom lines for empty strings or final separators', () => {
    expect(diff('', '')).toMatchObject({ changes: [], left: { lines: 0 }, right: { lines: 0 } })
    expect(diff('', 'x').changes).toEqual([{ kind: 'added', left: null, right: 1 }])
    expect(diff('x', '').changes).toEqual([{ kind: 'removed', left: 1, right: null }])
    expect(diff('', '\r\n').changes).toEqual([{ kind: 'added', left: null, right: 1 }])
    expect(diff('x\n', 'x\n\n').changes).toEqual([{ kind: 'added', left: null, right: 2 }])
  })

  it('matches unmodified lines before pairing replacements and remaining insertions/deletions', () => {
    expect(diff('a\nb', 'a\nc').changes).toEqual([{ kind: 'modified', left: 2, right: 2 }])
    const result = diff('start\nx\nmatch\nend\ntail', 'start\ny\nz\nmatch\nend')
    expect(result.changes).toEqual([
      { kind: 'modified', left: 2, right: 2 }, { kind: 'added', left: null, right: 3 },
      { kind: 'removed', left: 5, right: null }
    ])
  })

  it('preserves case, whitespace, Unicode normalization and punctuation', () => {
    const a = 'Hello\n \n中文😀\nCafé\nabc  \n' + '¥'
    const b = 'hello\n\t\n中文😀\nCafe\u0301\nabc\n' + '$'
    expect(diff(a, b).changes.map(c => c.left)).toEqual([1, 2, 4, 5, 6])
    expect(diff(a, a).changes).toEqual([])
  })

  it('separates CR, CRLF, LF, mixed positions and the final newline', () => {
    const a = diff('a\r\nb\r\n', 'a\nb')
    expect(a).toMatchObject({ changes: [], endingChanges: 1, left: { final: true, ending: 'CRLF' },
      right: { final: false, ending: 'LF' } })
    expect(diff('a\rb\r', 'a\rb')).toMatchObject({ changes: [], endingChanges: 0, right: { final: false } })
    expect(diff('a\r\nb\nc', 'a\nb\r\nc')).toMatchObject({
      changes: [], endingChanges: 2, firstEnding: { left: 1, right: 1 },
      left: { ending: 'mixed' }, right: { ending: 'mixed' }
    })
    expect(diff('a\nb\n', 'a\nb\n')).toMatchObject({ changes: [], firstEnding: null })
  })

  it('round-trips repeated and shifted lines without embedding source text in the result', () => {
    let seed = 11
    function input() {
      const rand = () => (seed = (seed * 48271) % 2147483647)
      return Array.from({ length: rand() % 30 }, () => 'synthetic-' + (rand() % 6))
    }
    for (let k = 0; k < 120; k++) {
      const a = input(), b = input()
      const result = diff(a.join('\n'), b.join('\n'))
      let old = 0
      const output: string[] = []
      for (const row of result.changes) {
        const common = row.left !== null ? row.left - old - 1 : row.right! - output.length - 1
        expect(common).toBeGreaterThanOrEqual(0)
        output.push(...a.slice(old, old + common))
        old += common
        if (row.left !== null) old++
        if (row.right !== null) output.push(b[row.right - 1])
      }
      expect(output.concat(a.slice(old))).toEqual(b)
      expect(JSON.stringify(result)).not.toContain('synthetic-')
    }
  })

  it('accepts exact UTF-8 capacity and rejects over-limit and invalid data per side', () => {
    const exact = '😀'.repeat(MAX_BYTES / 4)
    expect(diff(exact, exact)).toMatchObject({ changes: [], left: { bytes: MAX_BYTES } })
    for (const side of ['left', 'right']) {
      const tryValue = (s: string) => side === 'left' ? compare(s, '') : compare('', s)
      expect(tryValue(exact + 'x')).toEqual({ ok: false, reason: 'bytes', side })
      expect(tryValue('\r\n'.repeat(MAX_LINES) + 'x')).toEqual({ ok: false, reason: 'lines', side })
      expect(tryValue('\ud800')).toEqual({ ok: false, reason: 'unicode', side })
    }
  })

  it('keeps all 5000 changes at the exact byte and line limits on each side', () => {
    const left = 'a\r\n'.repeat(MAX_LINES - 1) + 'x'.repeat(MAX_BYTES - (MAX_LINES - 1) * 3)
    const right = 'b\n'.repeat(MAX_LINES - 1) + 'y'.repeat(MAX_BYTES - (MAX_LINES - 1) * 2)
    const r = diff(left, right)
    expect(r.changes.length).toBe(MAX_LINES)
    expect(r.changes.at(-1)).toEqual({ kind: 'modified', left: MAX_LINES, right: MAX_LINES })
    expect(r.endingChanges).toBe(MAX_LINES - 1)
  })
})
