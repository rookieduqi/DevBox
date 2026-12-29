import { hasUnpairedSurrogate } from '../../components/editor/textMetrics'

export const PATTERN_LIMIT = 2 * 1024
export const TEXT_LIMIT = 64 * 1024
export const RESULT_LIMIT = 1000

export type RegexErrorCode =
  | 'REGEX_EMPTY'
  | 'REGEX_SYNTAX'
  | 'REGEX_FLAGS'
  | 'REGEX_PATTERN_LIMIT'
  | 'REGEX_TEXT_LIMIT'
  | 'REGEX_INVALID_UTF16'
  | 'REGEX_RESULT_LIMIT'

export interface RegexMatch {
  readonly text: string
  readonly start: number
  readonly end: number
  readonly captures: readonly (string | null)[]
}

export interface RegexSuccess {
  readonly ok: true
  readonly matches: readonly RegexMatch[]
  readonly engine: 'ECMAScript RegExp'
}

export interface RegexFailure {
  readonly ok: false
  readonly code: RegexErrorCode
}

export type RegexResult = RegexSuccess | RegexFailure

const encoder = new TextEncoder()

function bytes(value: string): number {
  return encoder.encode(value).byteLength
}

export function executeRegex(pattern: string, text: string, flags: string): RegexResult {
  if (hasUnpairedSurrogate(pattern) || hasUnpairedSurrogate(text)) return { ok: false, code: 'REGEX_INVALID_UTF16' }
  if (!pattern) return { ok: false, code: 'REGEX_EMPTY' }
  if (bytes(pattern) > PATTERN_LIMIT) return { ok: false, code: 'REGEX_PATTERN_LIMIT' }
  if (bytes(text) > TEXT_LIMIT) return { ok: false, code: 'REGEX_TEXT_LIMIT' }
  if (!/^[gim]*$/.test(flags) || new Set(flags).size !== flags.length) return { ok: false, code: 'REGEX_FLAGS' }

  let expression: RegExp
  try {
    expression = new RegExp(pattern, flags)
  } catch {
    return { ok: false, code: 'REGEX_SYNTAX' }
  }

  const matches: RegexMatch[] = []
  while (true) {
    const match = expression.exec(text)
    if (!match) break
    matches.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
      captures: match.slice(1).map(value => value ?? null)
    })
    if (matches.length > RESULT_LIMIT) return { ok: false, code: 'REGEX_RESULT_LIMIT' }
    if (!expression.global) break
    if (match[0].length === 0) expression.lastIndex = match.index + 1
  }
  return { ok: true, matches, engine: 'ECMAScript RegExp' }
}
