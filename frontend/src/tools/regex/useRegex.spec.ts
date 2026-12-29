import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useRegex } from './useRegex'

const workers: FakeWorker[] = []
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: (() => void) | null = null
  terminated = false
  payload: unknown
  constructor() { workers.push(this) }
  postMessage(payload: unknown) { this.payload = payload }
  terminate() { this.terminated = true }
  send(value: unknown) { this.onmessage?.({ data: value } as MessageEvent) }
}

beforeEach(() => {
  workers.length = 0
  vi.stubGlobal('Worker', FakeWorker)
})

describe('T012 Worker state', () => {
  it('terminates the worker and invalidates old results when input changes', () => {
    const ui = useRegex()
    ui.setPattern('a')
    ui.setText('a')
    ui.run()
    expect(workers).toHaveLength(1)
    ui.setText('b')
    expect(workers[0].terminated).toBe(true)
    workers[0].send({ ok: true, matches: [{ text: 'a', start: 0, end: 1, captures: [] }], engine: 'ECMAScript RegExp' })
    expect(ui.status.value).toBe('idle')
    expect(ui.matches.value).toEqual([])
  })

  it('accepts a Worker result and reports timeout', async () => {
    vi.useFakeTimers()
    const ui = useRegex()
    ui.setPattern('a')
    ui.setText('a')
    ui.run()
    workers[0].send({ ok: true, matches: [], engine: 'ECMAScript RegExp' })
    expect(ui.status.value).toBe('success')
    ui.run()
    await vi.advanceTimersByTimeAsync(1000)
    expect(workers[1].terminated).toBe(true)
    expect(ui.code.value).toBe('REGEX_TIMEOUT')
    vi.useRealTimers()
  })
})
