import { hasUnpairedSurrogate } from '../../components/editor/textMetrics'

export const TEXT_LIMIT = 1024 * 1024
export const ENCODED_LIMIT = 4 * 1024 * 1024

export type CodecMode = 'base64-encode' | 'base64-decode' | 'url-encode' | 'url-decode'
export type CodecErrorCode =
  | 'INPUT_LIMIT'
  | 'OUTPUT_LIMIT'
  | 'INVALID_UTF16'
  | 'BASE64_INVALID_CHAR'
  | 'BASE64_INVALID_PADDING'
  | 'BASE64_INVALID_UTF8'
  | 'URL_INVALID_ESCAPE'
  | 'URL_INVALID_UTF8'

export interface CodecSuccess {
  readonly ok: true
  readonly value: string
}

export interface CodecFailure {
  readonly ok: false
  readonly code: CodecErrorCode
}

export type CodecResult = CodecSuccess | CodecFailure

const encoder = new TextEncoder()
const safeUrlByte = (value: number) =>
  (value >= 0x41 && value <= 0x5a) || (value >= 0x61 && value <= 0x7a) ||
  (value >= 0x30 && value <= 0x39) || value === 0x2d || value === 0x2e || value === 0x5f || value === 0x7e
const hex = '0123456789ABCDEF'

function byteLength(value: string): number {
  return encoder.encode(value).byteLength
}

function failure(code: CodecErrorCode): CodecFailure {
  return { ok: false, code }
}

function textBytes(value: string): Uint8Array | CodecFailure {
  if (hasUnpairedSurrogate(value)) return failure('INVALID_UTF16')
  return encoder.encode(value)
}

function decodeUtf8(value: Uint8Array, code: 'BASE64_INVALID_UTF8' | 'URL_INVALID_UTF8'): CodecResult {
  try {
    return { ok: true, value: new TextDecoder('utf-8', { fatal: true }).decode(value) }
  } catch {
    return failure(code)
  }
}

function encodeBase64(value: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < value.length; index += chunk) {
    binary += String.fromCharCode(...value.subarray(index, index + chunk))
  }
  return btoa(binary)
}

function decodeBase64(value: string): Uint8Array | CodecFailure {
  if (value.length % 4 !== 0) return failure('BASE64_INVALID_PADDING')
  let padding = 0
  const firstPadding = value.indexOf('=')
  const body = firstPadding < 0 ? value : value.slice(0, firstPadding)
  for (const character of value) {
    if (!/[A-Za-z0-9+/=]/.test(character)) return failure('BASE64_INVALID_CHAR')
  }
  if (firstPadding >= 0) {
    padding = value.length - firstPadding
    if (padding > 2 || firstPadding < 2 || value.slice(firstPadding) !== '='.repeat(padding)) {
      return failure('BASE64_INVALID_PADDING')
    }
  }
  if (body.length % 4 === 1 || (padding === 1 && body.length % 4 !== 3) ||
      (padding === 2 && body.length % 4 !== 2)) {
    return failure('BASE64_INVALID_PADDING')
  }
  try {
    const binary = atob(value)
    return Uint8Array.from(binary, character => character.charCodeAt(0))
  } catch {
    return failure('BASE64_INVALID_PADDING')
  }
}

function encodeUrl(value: Uint8Array): string {
  let output = ''
  for (const byte of value) {
    output += safeUrlByte(byte) ? String.fromCharCode(byte) : `%${hex[byte >> 4]}${hex[byte & 0x0f]}`
  }
  return output
}

function hexValue(value: number): number {
  if (value >= 0x30 && value <= 0x39) return value - 0x30
  if (value >= 0x41 && value <= 0x46) return value - 0x41 + 10
  if (value >= 0x61 && value <= 0x66) return value - 0x61 + 10
  return -1
}

function decodeUrl(value: string): Uint8Array | CodecFailure {
  const bytes: number[] = []
  for (let index = 0; index < value.length;) {
    if (value.charCodeAt(index) === 0x25) {
      if (index + 2 >= value.length) return failure('URL_INVALID_ESCAPE')
      const high = hexValue(value.charCodeAt(index + 1))
      const low = hexValue(value.charCodeAt(index + 2))
      if (high < 0 || low < 0) return failure('URL_INVALID_ESCAPE')
      bytes.push((high << 4) | low)
      index += 3
      continue
    }
    const codePoint = value.codePointAt(index)!
    const characterLength = codePoint > 0xffff ? 2 : 1
    const character = value.slice(index, index + characterLength)
    const encoded = textBytes(character)
    if ('ok' in encoded && !encoded.ok) return encoded
    bytes.push(...(encoded as Uint8Array))
    index += characterLength
  }
  return Uint8Array.from(bytes)
}

function inputLimit(value: string, limit: number): CodecFailure | undefined {
  return byteLength(value) > limit ? failure('INPUT_LIMIT') : undefined
}

export function executeCodec(mode: CodecMode, input: string): CodecResult {
  if (hasUnpairedSurrogate(input)) return failure('INVALID_UTF16')
  const encoding = mode.endsWith('encode')
  const inputFailure = inputLimit(input, encoding ? TEXT_LIMIT : ENCODED_LIMIT)
  if (inputFailure) return inputFailure

  if (mode === 'base64-encode') {
    const source = encoder.encode(input)
    const value = encodeBase64(source)
    return byteLength(value) > ENCODED_LIMIT ? failure('OUTPUT_LIMIT') : { ok: true, value }
  }
  if (mode === 'base64-decode') {
    const bytes = decodeBase64(input)
    if ('ok' in bytes && !bytes.ok) return bytes
    if ((bytes as Uint8Array).byteLength > TEXT_LIMIT) return failure('OUTPUT_LIMIT')
    const decoded = decodeUtf8(bytes as Uint8Array, 'BASE64_INVALID_UTF8')
    return decoded.ok && byteLength(decoded.value) > TEXT_LIMIT ? failure('OUTPUT_LIMIT') : decoded
  }
  if (mode === 'url-encode') {
    const value = encodeUrl(encoder.encode(input))
    return byteLength(value) > ENCODED_LIMIT ? failure('OUTPUT_LIMIT') : { ok: true, value }
  }
  const bytes = decodeUrl(input)
  if ('ok' in bytes && !bytes.ok) return bytes
  if ((bytes as Uint8Array).byteLength > TEXT_LIMIT) return failure('OUTPUT_LIMIT')
  const decoded = decodeUtf8(bytes as Uint8Array, 'URL_INVALID_UTF8')
  return decoded.ok && byteLength(decoded.value) > TEXT_LIMIT ? failure('OUTPUT_LIMIT') : decoded
}
