import { describe, expect, it } from 'vitest'
import { executeRegex } from './regex'

describe('T012 ECMAScript regex execution', () => {
  it('returns matches, UTF-16 positions, and captures', () => {
    const result = executeRegex('a(\\d)', 'a1 a2', 'g')
    expect(result).toMatchObject({ ok: true, engine: 'ECMAScript RegExp' })
    if (result.ok) expect(result.matches).toEqual([
      { text: 'a1', start: 0, end: 2, captures: ['1'] },
      { text: 'a2', start: 3, end: 5, captures: ['2'] }
    ])
  })

  it('handles flags, Unicode, multiline text, and no matches', () => {
    const result = executeRegex('^é$', 'É\né', 'im')
    expect(result).toMatchObject({ ok: true })
    if (result.ok) expect(result.matches[0]).toMatchObject({ text: 'É', start: 0 })
    expect(executeRegex('xyz', 'abc', 'g')).toEqual({ ok: true, matches: [], engine: 'ECMAScript RegExp' })
  })

  it('rejects empty and invalid expressions', () => {
    expect(executeRegex('', 'abc', 'g')).toEqual({ ok: false, code: 'REGEX_EMPTY' })
    expect(executeRegex('[', 'abc', 'g')).toEqual({ ok: false, code: 'REGEX_SYNTAX' })
    expect(executeRegex('a', 'abc', 'gg')).toEqual({ ok: false, code: 'REGEX_FLAGS' })
  })

  it('advances zero-width global matches and enforces result and byte limits', () => {
    const zero = executeRegex('(?=a)', 'aa', 'g')
    expect(zero).toMatchObject({ ok: true })
    if (zero.ok) expect(zero.matches.map(match => match.start)).toEqual([0, 1])
    expect(executeRegex('a?', 'a'.repeat(1001), 'g')).toEqual({ ok: false, code: 'REGEX_RESULT_LIMIT' })
    expect(executeRegex('a'.repeat(2049), 'abc', 'g')).toEqual({ ok: false, code: 'REGEX_PATTERN_LIMIT' })
    expect(executeRegex('a', 'a'.repeat(64 * 1024 + 1), 'g')).toEqual({ ok: false, code: 'REGEX_TEXT_LIMIT' })
  })
})
