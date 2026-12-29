import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, type EffectScope } from 'vue'
import type { jsonjob } from '../../../wailsjs/go/models'
import { useJson } from './useJson'

const calls = vi.hoisted(() => ({
  start: vi.fn(), cancel: vi.fn(), query: vi.fn(), off: vi.fn(), listen: vi.fn()
}))
vi.mock('../../../wailsjs/go/main/App', () => ({
  StartJson: calls.start, CancelJson: calls.cancel, GetJsonStatus: calls.query
}))
vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: calls.listen }))

let scope: EffectScope
let ui: ReturnType<typeof useJson>
let emit: (msg: unknown) => void
function receipt(request: jsonjob.Request) {
  return { generation: request.generation, requestId: request.requestId, toolId: 'json', operationId: 'op', status: 'accepted' }
}
function done(index = 0) {
  return {
    ...receipt(calls.start.mock.calls[index][0]), status: 'succeeded', error: null,
    result: { operation: 'format', text: '1', inputBytes: 1, outputBytes: 1, valid: true, changed: false }
  }
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.resetAllMocks()
  calls.listen.mockImplementation((_, fn) => { emit = fn; return calls.off })
  calls.start.mockImplementation(async request => receipt(request))
  calls.cancel.mockImplementation(async key => ({ ...key, status: 'cancelling' }))
  scope = effectScope()
  ui = scope.run(useJson)!
  ui.edit('1')
})
afterEach(() => {
  scope.stop()
  vi.useRealTimers()
})
it('subscribes before StartJson and reconciles an early event exactly once', async () => {
  calls.start.mockImplementationOnce(async request => {
    emit(done())
    expect(ui.status.value).toBe('running')
    return receipt(request)
  })
  await ui.run('format')
  expect(calls.listen).toHaveBeenCalledWith('devbox:json-completed', expect.any(Function))
  emit({ ...done(), status: 'failed' })
  expect(ui.result.value).toBe('1')
  await ui.run('validate')
  expect(ui.result.value).toBeNull()
  emit({ ...done(1), result: { ...done(1).result, operation: 'validate', text: null, outputBytes: 0 } })
  expect(ui.status.value).toBe('success')
  expect(ui.result.value).toBeNull()
})
it('ignores wrong operation, tool, generation, request and malformed success', async () => {
  await ui.run('format')
  for (const key of ['toolId', 'requestId', 'generation', 'operationId']) emit({ ...done(), [key]: 'wrong' })
  expect(ui.status.value).toBe('running')
  emit({ ...done(), result: { ...done().result, outputBytes: 2 } })
  expect(ui.code.value).toBe('TRANSFER')
  expect(ui.result.value).toBeNull()
})
it('cancels before acceptance, retries, and rejects a late cancel confirmation', async () => {
  const ack = Promise.withResolvers<unknown>()
  const late = Promise.withResolvers<unknown>()
  calls.start.mockReturnValueOnce(ack.promise)
  calls.cancel.mockReturnValueOnce(late.promise)
  const pending = ui.run('format')
  await ui.run('validate')
  expect(calls.start).toHaveBeenCalledTimes(1)
  ui.cancel()
  expect(ui.status.value).toBe('cancelling')
  expect(calls.cancel.mock.calls[0][0].operationId).toBe('')
  await ui.run('format')
  ack.resolve(receipt(calls.start.mock.calls[0][0]))
  await pending
  expect(calls.cancel).toHaveBeenLastCalledWith(expect.objectContaining({ operationId: 'op' }))
  late.resolve({ ...done(), status: 'cancelled' })
  emit(done())
  await Promise.resolve()
  expect(ui.status.value).toBe('running')
  emit(done(1))
  expect(ui.result.value).toBe('1')
})
it('acknowledges only a genuine backend cancellation', async () => {
  await ui.run('format')
  ui.cancel()
  emit({ ...done(), status: 'cancelled', result: null })
  expect(ui.status.value).toBe('cancelled')
  await ui.run('format')
  ui.cancel()
  emit(done(1))
  expect(ui.code.value).toBe('FINISHED')
  expect(ui.result.value).toBeNull()
})
it('times out an unconfirmed cancellation without claiming it stopped', async () => {
  await ui.run('format')
  calls.query.mockResolvedValue({ ...done(), status: 'cancelling' })
  ui.cancel()
  await vi.advanceTimersByTimeAsync(2000)
  expect(ui.code.value).toBe('CANCEL_PENDING')
})
it('does not fabricate a lost body from a status receipt and permits retry', async () => {
  await ui.run('format')
  calls.query.mockResolvedValue({ ...done(), result: undefined })
  await vi.advanceTimersByTimeAsync(1300)
  expect(ui.code.value).toBe('TRANSFER')
  expect(ui.result.value).toBeNull()
  await ui.run('format')
  emit(done(1))
  expect(ui.status.value).toBe('success')
})
it('uses a safe failure from polling, ignores late events and clears on edit', async () => {
  await ui.run('format')
  calls.query.mockResolvedValue({ ...done(), status: 'failed', result: null,
    error: { code: 'JSON_SYNTAX', message: 'private', offsetBytes: 0, line: 1, columnBytes: 1 } })
  await vi.advanceTimersByTimeAsync(351)
  expect(ui.offset.value).toBe(0)
  expect(ui.feedback.value).not.toContain('private')
  emit(done())
  expect(ui.status.value).toBe('error')
  ui.edit('0')
  expect(ui.offset.value).toBeUndefined()
})
it('cancels edits and disposal, unregisters only its listener and drops late text', async () => {
  await ui.run('format')
  ui.edit('1')
  await ui.run('format')
  scope.stop()
  emit(done(1))
  expect(calls.cancel).toHaveBeenCalledTimes(2)
  expect(calls.off).toHaveBeenCalledTimes(1)
  expect(ui.input.value).toBe('')
  expect(ui.result.value).toBeNull()
  expect(vi.getTimerCount()).toBe(0)
})
it('rejects unpaired UTF-16 and oversized input before any Go call', async () => {
  ui.edit('"\ud800"')
  await ui.run('validate')
  expect(ui.code.value).toBe('JSON_INVALID_UTF16')
  ui.edit('😀'.repeat(1024 * 1024) + ' ')
  await ui.run('format')
  expect(ui.code.value).toBe('INPUT_LIMIT')
  expect(ui.feedback.value).toContain('4194305')
  expect(calls.start).not.toHaveBeenCalled()
  ui.edit('"\\ud800"')
  await ui.run('validate')
  expect(calls.start).toHaveBeenCalledTimes(1)
})
it('handles backpressure and bridge errors without echoing text', async () => {
  calls.start.mockResolvedValueOnce({ status: 'rejected', error: { code: 'BUSY' } })
  await ui.run('format')
  expect(ui.code.value).toBe('BUSY')
  calls.start.mockRejectedValueOnce(new Error('private'))
  await ui.run('format')
  expect(ui.feedback.value).not.toContain('private')
  expect(ui.status.value).toBe('error')
})
