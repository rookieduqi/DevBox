import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { clock } from '../../../wailsjs/go/models'
import TimestampToolView from './TimestampToolView.vue'
import { resolveZone } from './useTimestamp'

const mock = vi.hoisted(() => vi.fn())
vi.mock('../../../wailsjs/go/main/App', () => ({ ExecuteTimestamp: mock }))
enableAutoUnmount(afterEach)
const write = vi.fn()
function success(req: clock.Request) {
  const p = req.payload
  return {
    requestId: req.requestId, generation: req.generation, toolId: req.toolId,
    status: 'succeeded', error: null, value: {
      timestamp: p.timestamp ?? '0', unit: p.unit, direction: p.direction,
      dateTime: '1970-01-01 00:00:00' + (p.unit === 'ms' ? '.000' : ''), precisionLost: false,
      zone: { kind: p.zone.kind, name: 'Etc/UTC', offsetSeconds: 0, offsetLabel: 'UTC' }
    }
  }
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.resetAllMocks()
  vi.stubGlobal('navigator', { clipboard: { writeText: write } })
  mock.mockImplementation(async req => success(req))
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
async function open() {
  const view = mount(TimestampToolView)
  await flushPromises()
  expect(mock).toHaveBeenCalledTimes(1)
  expect(view.get('.tm-clock').text()).toContain('Etc/UTC')
  mock.mockClear()
  await view.get('.tm-value').setValue('0')
  return view
}
it('validates fixed hours and minutes separately before creating a bridge request', () => {
  for (const s of ['+05:60', '-12:01', '+14:01', '05:30', '+5:30', ' +05:30', '+14:30', '+99:00']) {
    expect(resolveZone('fixed', s)).toBeNull()
  }
  for (const [s, n] of [['+14:00',840],['-12:00',-720],['+05:30',330],['-00:01',-1]] as const) {
    expect(resolveZone('fixed', s)?.offsetMinutes).toBe(n)
  }
})
it('defaults to system and explicit seconds, keeps strings and supports reverse conversion', async () => {
  const v = await open()
  await v.get('form').trigger('submit')
  await flushPromises()
  expect(mock.mock.calls[0][0].payload).toMatchObject({ timestamp: '0', unit: 's', zone: { kind: 'system' } })
  expect(v.get('.tm-result').text()).toBe('1970-01-01 00:00:00')
  await v.get('.tm-copy').trigger('click')
  expect(write).toHaveBeenCalledWith('1970-01-01 00:00:00')
  await v.get('.tm-reverse').trigger('click')
  expect(v.find('.tm-result').exists()).toBe(false)
  await v.get('form').trigger('submit')
  await flushPromises()
  expect(mock.mock.calls[1][0].payload).toMatchObject({ dateTime: '1970-01-01 00:00:00', direction: 'dateTimeToTimestamp' })
  expect(v.get('.tm-result').text()).toBe('0')
  await v.get('.tm-clear').trigger('click')
  expect(v.get<HTMLButtonElement>('.tm-copy').element.disabled).toBe(true)
  expect(v.get<HTMLInputElement>('.tm-value').element.value).toBe('')
})
it('preserves an invalid offset and input, resets unit, zone and direction', async () => {
  const v = await open()
  await v.get('.tm-zone').setValue('fixed')
  await v.get('.tm-unit').setValue('ms')
  await v.get('.tm-offset').setValue('+05:60')
  await v.get('form').trigger('submit')
  expect(mock).not.toHaveBeenCalled()
  expect(v.get('#tm-message').attributes('data-code')).toBe('TIMESTAMP_INVALID_ZONE')
  expect(v.get<HTMLInputElement>('.tm-value').element.value).toBe('0')
  await v.get('.tm-reset').trigger('click')
  expect(v.get<HTMLSelectElement>('.tm-unit').element.value).toBe('s')
  expect(v.get<HTMLSelectElement>('.tm-zone').element.value).toBe('system')
  expect(v.find('.tm-offset').exists()).toBe(false)
})
it('requires explicit fold choice before copying a result and resubmits it to Go', async () => {
  const v = await open()
  await v.get('.tm-mode button:last-child').trigger('click')
  await v.get('.tm-value').setValue('2024-11-03 01:30:00')
  mock.mockImplementationOnce(async req => ({
    ...success(req), status: 'failed', value: null, error: {
      code: 'TIMESTAMP_LOCAL_AMBIGUOUS', candidates: [
        { disambiguation: 'earlier', offsetSeconds: -14400, offsetLabel: 'UTC-04:00', timestamp: '1730611800' },
        { disambiguation: 'later', offsetSeconds: -18000, offsetLabel: 'UTC-05:00', timestamp: '1730615400' }
      ]
    }
  }))
  await v.get('form').trigger('submit')
  await flushPromises()
  expect(v.findAll('.tm-choices button')).toHaveLength(2)
  expect(v.get<HTMLButtonElement>('.tm-copy').element.disabled).toBe(true)
  await v.get('.tm-choices button:last-child').trigger('click')
  expect(mock.mock.calls[1][0].payload.disambiguation).toBe('later')
  await v.get('.tm-zone').setValue('utc')
  expect(v.find('.tm-choices').exists()).toBe(false)
  expect(v.find('.tm-result').exists()).toBe(false)
})
it('invalidates pending requests, repeated run, copy and delayed rejection on edits', async () => {
  const v = await open()
  const deferred = Promise.withResolvers<unknown>()
  mock.mockReturnValueOnce(deferred.promise)
  await v.get('form').trigger('submit')
  await v.get('form').trigger('submit')
  expect(mock).toHaveBeenCalledTimes(1)
  await v.get('.tm-unit').setValue('ms')
  await v.get('form').trigger('submit')
  await flushPromises()
  deferred.resolve(success(mock.mock.calls[0][0]))
  await flushPromises()
  expect(v.get('.tm-result').text()).toContain('.000')
  const copied = Promise.withResolvers<void>()
  write.mockReturnValueOnce(copied.promise)
  await v.get('.tm-copy').trigger('click')
  await v.get('.tm-value').setValue('10')
  copied.reject(new Error('private'))
  await flushPromises()
  expect(v.get('.tm-notice').text()).toBe('')
  expect(v.get<HTMLButtonElement>('.tm-copy').element.disabled).toBe(true)
})
it('hides bridge exceptions, wrong identities and malformed results', async () => {
  const v = await open()
  mock.mockRejectedValueOnce(new Error('private'))
    .mockImplementationOnce(async req => ({ ...success(req), generation: 0 }))
    .mockImplementationOnce(async req => ({ ...success(req), value: null }))
  for (let i = 0; i < 3; i++) {
    await v.get('form').trigger('submit')
    await flushPromises()
    expect(v.get('#tm-message').attributes('data-status')).toBe('error')
    expect(v.text()).not.toContain('private')
  }
})
it('respects IME and Ctrl+Enter and handles a lost response', async () => {
  const v = await open()
  mock.mockReturnValueOnce(new Promise(() => {}))
  await v.get('.tm-value').trigger('keydown', { key: 'Enter', ctrlKey: true, isComposing: true })
  expect(mock).not.toHaveBeenCalled()
  await v.get('.tm-value').trigger('keydown', { key: 'Enter', ctrlKey: true })
  expect(mock).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(5100)
  expect(v.get('#tm-message').attributes('data-status')).toBe('error')
})
it('stops the live clock and discards late values when disposed', async () => {
  const v = await open()
  const deferred = Promise.withResolvers<unknown>()
  mock.mockReturnValueOnce(deferred.promise)
  await v.get('form').trigger('submit')
  v.unmount()
  deferred.resolve(success(mock.mock.calls[0][0]))
  await vi.advanceTimersByTimeAsync(6000)
  expect(mock).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})
