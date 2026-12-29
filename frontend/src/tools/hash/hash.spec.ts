import { beforeEach, describe, expect, it, vi } from 'vitest'

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }))
vi.mock('../../../wailsjs/go/main/App', () => ({ ExecuteHash: execute }))

import { hash } from '../../../wailsjs/go/models'
import { useHash } from './useHash'

function response(request: hash.Request, value: hash.Result | null, error: hash.Problem | null = null) {
  return new hash.Response({ requestId: request.requestId, generation: request.generation, toolId: 'hash', status: error ? 'failed' : 'succeeded', value, error })
}

beforeEach(() => {
  execute.mockReset()
  vi.stubGlobal('crypto', { getRandomValues: (bytes: Uint8Array) => { bytes.fill(1); return bytes } })
  vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
})

describe('T011 hash and UUID tool state', () => {
  it('sends exact input and displays the named digest', async () => {
    const ui = useHash()
    ui.edit('abc ')
    ui.changeMode('sha256')
    execute.mockImplementation(async (req: hash.Request) => response(req, new hash.Result({ operation: 'sha256', algorithm: 'SHA-256', digest: 'a'.repeat(64) })))
    await ui.run()
    expect(execute.mock.calls[0][0].text).toBe('abc ')
    expect(ui.result.value).toBe(`SHA-256: ${'a'.repeat(64)}`)
    expect(ui.status.value).toBe('success')
  })

  it('generates UUID without input and clears old value on random failure', async () => {
    const ui = useHash()
    ui.changeMode('uuid')
    execute.mockImplementationOnce(async (req: hash.Request) => response(req, new hash.Result({ operation: 'uuid', uuid: '123e4567-e89b-42d3-a456-426614174000' })))
    await ui.run()
    expect(execute.mock.calls[0][0].text).toBe('')
    expect(ui.result.value).toBe('123e4567-e89b-42d3-a456-426614174000')
    execute.mockImplementationOnce(async (req: hash.Request) => response(req, null, new hash.Problem({ code: 'UUID_RANDOM_UNAVAILABLE', message: 'failed' })))
    await ui.run()
    expect(ui.result.value).toBe(null)
    expect(ui.code.value).toBe('UUID_RANDOM_UNAVAILABLE')
  })
})
