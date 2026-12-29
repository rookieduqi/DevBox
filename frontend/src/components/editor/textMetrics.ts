export type LineEndingKind = 'none' | 'LF' | 'CRLF' | 'CR' | 'mixed'

export interface TextMetrics {
  readonly lines: number
  readonly utf16CodeUnits: number
  readonly utf8Bytes: number
  readonly lineEnding: LineEndingKind
  readonly hasUnpairedSurrogate: boolean
}

export function normalizeEditorText(value: string): string {
  return value.replace(/\r\n?/g, '\n')
}

function endings(value: string) {
  let lines = 1
  let kind: LineEndingKind = 'none'
  for (let i = 0; i < value.length; i++) {
    if (value[i] !== '\r' && value[i] !== '\n') continue
    const next = value[i] === '\n' ? 'LF' : value[i + 1] === '\n' ? 'CRLF' : 'CR'
    if (next === 'CRLF') i++
    lines++
    kind = kind === 'none' || kind === next ? next : 'mixed'
  }
  return { lines, lineEnding: kind }
}

export function lineEndingKind(value: string): LineEndingKind {
  return endings(value).lineEnding
}

// Clamp invalid offsets and snap a byte inside a scalar or CRLF to its start.
export function utf8OffsetToEditorPosition(value: string, offset: number): number {
  let bytes = 0, pos = 0
  if (!Number.isSafeInteger(offset) || offset < 0) return 0
  for (let i = 0; i < value.length && bytes < offset;) {
    const cp = value.codePointAt(i)!
    const pair = cp === 13 && value[i + 1] === '\n'
    bytes += pair ? 2 : cp < 128 ? 1 : cp < 2048 ? 2 : cp < 65536 ? 3 : 4
    if (bytes > offset) break
    i += pair || cp > 65535 ? 2 : 1
    pos += cp > 65535 ? 2 : 1
  }
  return pos
}

export function preferredLineEnding(kind: LineEndingKind): '\n' | '\r\n' | '\r' {
  return kind === 'CRLF' ? '\r\n' : kind === 'CR' ? '\r' : '\n'
}

export function hasUnpairedSurrogate(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const unit = value.charCodeAt(index)
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(index + 1)
      if (next >= 0xdc00 && next <= 0xdfff) {
        index += 1
      } else {
        return true
      }
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      return true
    }
  }
  return false
}

export function measureText(value: string): TextMetrics {
  return {
    ...endings(value),
    utf16CodeUnits: value.length,
    utf8Bytes: new TextEncoder().encode(value).byteLength,
    hasUnpairedSurrogate: hasUnpairedSurrogate(value)
  }
}

export function serializeEditedText(editorValue: string, originalKind: LineEndingKind): {
  readonly value: string
  readonly normalizedLineEndings: boolean
} {
  const normalized = normalizeEditorText(editorValue)
  const separator = preferredLineEnding(originalKind)
  return {
    value: separator === '\n' ? normalized : normalized.replaceAll('\n', separator),
    normalizedLineEndings: originalKind === 'mixed'
  }
}
