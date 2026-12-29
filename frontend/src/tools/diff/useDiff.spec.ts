import { effectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { compare } from './diff'
import { TIMEOUT_MS } from './limits'
import { useDiff } from './useDiff'

const workers: TestWorker[] = []
class TestWorker {
  onmessage!: (event: { data: unknown }) => void
  onmessageerror!: () => void
  onerror!: () => void
  postMessage = vi.fn()
  terminate = vi.fn()
  constructor() { workers.push(this) }
}
const latest = () => workers[workers.length - 1]

describe('TC-013 comparison lifetime', () => {
  let scope: ReturnType<typeof effectScope>
  let model: ReturnType<typeof useDiff>
  beforeEach(() => {
    workers.length = 0
    vi.stubGlobal('Worker', TestWorker)
    vi.useFakeTimers()
    scope = effectScope()
    model = scope.run(useDiff)!
    model.edit('left', 'ab')
    model.edit('right', 'cd')
  })
  afterEach(() => {
    scope.stop()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('terminates each task and ignores results after cancellation, retry and editing', () => {
    model.run()
    const old = latest()
    expect(old.postMessage).toHaveBeenCalledWith({ left: 'ab', right: 'cd' })
    const late = old.onmessage
    const error = old.onerror
    model.cancel()
    expect(old.terminate).toHaveBeenCalledTimes(1)
    expect(model.status.value).toBe('cancelled')
    model.run()
    late({ data: compare('ab', 'cd') })
    error()
    expect(model.status.value).toBe('running')
    expect(model.result.value).toBeNull()
    const current = latest()
    current.onmessage({ data: compare('ab', 'cd') })
    expect(current.terminate).toHaveBeenCalledTimes(1)
    expect(model.status.value).toBe('success')
    expect(model.result.value?.changes).toHaveLength(1)
    model.edit('right', 'ab')
    expect(model.result.value).toBeNull()
    expect(model.status.value).toBe('idle')
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(['edit', 'swap', 'clear', 'unmount'] as const)('cleans up running workers on %s', mode => {
    model.run()
    const worker = latest()
    const late = worker.onmessage
    if (mode === 'edit') model.edit('left', 'other')
    if (mode === 'swap') model.swap()
    if (mode === 'clear') model.clear()
    if (mode === 'unmount') scope.stop()
    late({ data: compare('ab', 'cd') })
    expect(worker.terminate).toHaveBeenCalledTimes(1)
    expect(model.result.value).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('checks both sides before starting a worker, clearing the previous result', () => {
    model.run()
    latest().onmessage({ data: compare('ab', 'cd') })
    model.edit('left', '😀'.repeat(65537))
    model.edit('right', '\n'.repeat(5001))
    model.run()
    expect(model.error.value).toMatch(/左侧.*256 KiB.*右侧.*5000 行/)
    expect(workers).toHaveLength(1)
    expect(model.result.value).toBeNull()
  })

  it('terminates at the deadline even if a result arrives afterwards', () => {
    model.run()
    const late = latest().onmessage
    vi.advanceTimersByTime(TIMEOUT_MS - 1)
    expect(model.status.value).toBe('running')
    vi.advanceTimersByTime(1)
    late({ data: compare('ab', 'cd') })
    expect(model.error.value).toContain('2 秒')
    expect(model.result.value).toBeNull()
    expect(latest().terminate).toHaveBeenCalledTimes(1)
  })

  it('rejects a late success even when the timeout callback has not yet run', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(10)
    model.run()
    now.mockReturnValue(2011)
    latest().onmessage({ data: compare('ab', 'cd') })
    now.mockRestore()
    expect(model.status.value).toBe('error')
    expect(model.result.value).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('handles worker initialization, postMessage and deserialization failures', () => {
    vi.stubGlobal('Worker', class { constructor() { throw Error('secret') } })
    model.run()
    expect(model.status.value).toBe('error')
    expect(model.error.value).not.toContain('secret')
    vi.stubGlobal('Worker', class extends TestWorker {
      constructor() { super(); this.postMessage.mockImplementation(() => { throw Error('secret') }) }
    })
    model.run()
    expect(latest().terminate).toHaveBeenCalledTimes(1)
    expect(model.status.value).toBe('error')
    vi.stubGlobal('Worker', TestWorker)
    model.run()
    latest().onmessageerror()
    expect(model.status.value).toBe('error')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('rejects malformed positions instead of displaying a partial result', () => {
    model.run()
    latest().onmessage({ data: { ...compare('ab', 'cd'), changes: [{ kind: 'modified', left: 10, right: 10 }] } })
    expect(model.status.value).toBe('error')
    expect(model.result.value).toBeNull()
  })
})
