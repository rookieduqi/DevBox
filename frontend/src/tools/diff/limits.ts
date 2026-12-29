import { measureText, type LineEndingKind } from '../../components/editor/textMetrics'

export const MAX_BYTES = 256 * 1024
export const MAX_LINES = 5000
export const TIMEOUT_MS = 2000

export interface InputSummary {
  bytes: number
  lines: number
  ending: LineEndingKind
  final: boolean
}

export type InputError = 'bytes' | 'lines' | 'unicode'
export type CheckedInput = { ok: true; info: InputSummary } | { ok: false; reason: InputError }

export function inspect(value: string): CheckedInput {
  if (value.length > MAX_BYTES) return { ok: false, reason: 'bytes' }
  const m = measureText(value)
  if (m.hasUnpairedSurrogate) return { ok: false, reason: 'unicode' }
  if (m.utf8Bytes > MAX_BYTES) return { ok: false, reason: 'bytes' }
  const final = /[\r\n]$/.test(value)
  const lines = value === '' ? 0 : m.lines - Number(final)
  if (lines > MAX_LINES) return { ok: false, reason: 'lines' }
  return { ok: true, info: { bytes: m.utf8Bytes, lines, ending: m.lineEnding, final } }
}
