import { describe, expect, it } from 'vitest'
import { executeCodec } from './codec'

function value(mode: Parameters<typeof executeCodec>[0], input: string): string {
  const result = executeCodec(mode, input)
  if (!result.ok) throw new Error(result.code)
  return result.value
}

describe('T010 Base64 and URL codec', () => {
  it('encodes and decodes UTF-8 Base64 without changing text', () => {
    expect(value('base64-encode', '中文')).toBe('5Lit5paH')
    expect(value('base64-encode', 'a')).toBe('YQ==')
    expect(value('base64-encode', '')).toBe('')
    expect(value('base64-decode', '5Lit5paH')).toBe('中文')
    expect(value('base64-decode', '')).toBe('')
  })

  it('distinguishes Base64 characters, padding, and UTF-8 failures', () => {
    expect(executeCodec('base64-decode', 'a?==')).toEqual({ ok: false, code: 'BASE64_INVALID_CHAR' })
    expect(executeCodec('base64-decode', 'a===')).toEqual({ ok: false, code: 'BASE64_INVALID_PADDING' })
    expect(executeCodec('base64-decode', '/w==')).toEqual({ ok: false, code: 'BASE64_INVALID_UTF8' })
  })

  it('strictly percent-encodes a single URL component', () => {
    const source = "中 文+/!()*'"
    expect(value('url-encode', 'AZaz09-._~')).toBe('AZaz09-._~')
    expect(value('url-encode', source)).toBe('%E4%B8%AD%20%E6%96%87%2B%2F%21%28%29%2A%27')
    expect(value('url-decode', '%E4%B8%AD%20%E6%96%87%2B%2F%21%28%29%2A%27')).toBe(source)
    expect(value('url-decode', '+')).toBe('+')
    expect(value('url-decode', '%2520')).toBe('%20')
  })

  it('rejects malformed URL escapes and invalid UTF-8', () => {
    expect(executeCodec('url-decode', '%G1')).toEqual({ ok: false, code: 'URL_INVALID_ESCAPE' })
    expect(executeCodec('url-decode', '%')).toEqual({ ok: false, code: 'URL_INVALID_ESCAPE' })
    expect(executeCodec('url-decode', '%FF')).toEqual({ ok: false, code: 'URL_INVALID_UTF8' })
    expect(executeCodec('base64-decode', 'YQ')).toEqual({ ok: false, code: 'BASE64_INVALID_PADDING' })
  })

  it('enforces text and encoded input limits', () => {
    expect(executeCodec('base64-encode', 'a'.repeat(1024 * 1024 + 1))).toEqual({ ok: false, code: 'INPUT_LIMIT' })
    expect(executeCodec('base64-decode', 'A'.repeat(4 * 1024 * 1024 + 4))).toEqual({ ok: false, code: 'INPUT_LIMIT' })
  })
})
