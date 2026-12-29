import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterEach, it, expect, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { EditorView } from '@codemirror/view'
import { redo, undo, undoDepth } from '@codemirror/commands'
import EditorPane from './EditorPane.vue'
import SplitEditor from './SplitEditor.vue'
import { useOperationState } from '../../composables/useOperationState'
import { utf8OffsetToEditorPosition } from './textMetrics'

enableAutoUnmount(afterEach)
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
if (!Range.prototype.getClientRects) Range.prototype.getClientRects = () => [] as unknown as DOMRectList
if (!Range.prototype.getBoundingClientRect) Range.prototype.getBoundingClientRect = () => new DOMRect()
function pane(value = '') {
  const wrapper = mount(EditorPane, { attachTo: document.body, props: { title: '输入', value, language: 'json' } })
  const view = EditorView.findFromDOM(wrapper.get<HTMLElement>('.cm-content').element)!
  return { wrapper, view }
}

it('colors actual JSON tokens, edits bad syntax and switches to plain mode', async () => {
  const { wrapper, view } = pane('{"key":"😀","n":1,"b":true}')
  expect(new Set(wrapper.findAll('.cm-line span').map(el => el.attributes('class'))).size).toBeGreaterThanOrEqual(4)
  view.dispatch({ changes: { from: 0, insert: '?' } })
  expect(wrapper.vm.getValue()).toMatch(/^\?/)
  await wrapper.setProps({ language: 'plain' })
  expect(wrapper.find('.cm-line span').exists()).toBe(false)
})

it('pastes mixed line endings, reports edits, undoes and redoes with the original token spelling', async () => {
  const { wrapper, view } = pane()
  const raw = '\t9007199254740993\r\n\\u0041\r文e\u0301\n'
  const paste = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(paste, 'clipboardData', { value: { types: ['text/plain'], getData: () => raw } })
  view.contentDOM.dispatchEvent(paste)
  expect(wrapper.vm.getValue()).toBe(raw)
  view.dispatch({ changes: { from: 0, insert: ' ' }, userEvent: 'input.type' })
  await nextTick()
  expect(wrapper.text()).toContain('混合行尾')
  expect(wrapper.vm.getValue()).not.toContain('\r')
  undo(view)
  expect(wrapper.vm.getValue()).toBe(raw)
  redo(view)
  expect(wrapper.vm.getValue()).toMatch(/^ /)
  wrapper.vm.clearValue()
  expect(undoDepth(view.state)).toBe(0)
  expect(undo(view)).toBe(false)
  expect(wrapper.vm.getValue()).toBe('')
})

it('updates aria and focus and replaces state without history or echo', async () => {
  const { wrapper, view } = pane('a')
  wrapper.vm.focusEditor()
  expect(wrapper.emitted('focus')).toHaveLength(1)
  view.dispatch({ changes: { from: 1, insert: '2' } })
  await wrapper.setProps({ value: 'b\r\n', readOnly: true })
  expect(wrapper.emitted('update:value')).toHaveLength(1)
  expect(view.contentDOM.getAttribute('aria-readonly')).toBe('true')
  expect(undoDepth(view.state)).toBe(0)
  expect(wrapper.vm.getValue()).toBe('b\r\n')
  await wrapper.setProps({ disabled: true, readOnly: false })
  expect(view.contentDOM.getAttribute('aria-disabled')).toBe('true')
  await wrapper.setProps({ disabled: false, value: '\udc00' })
  expect(view.contentDOM.getAttribute('aria-readonly')).toBe('false')
  expect(wrapper.text()).toContain('替代字符')
  expect(wrapper.get('button[title^="复制"]').attributes('disabled')).toBeDefined()
  const destroy = vi.spyOn(view, 'destroy')
  wrapper.unmount()
  expect(destroy).toHaveBeenCalledOnce()
})

it.each(['change','unmount','reject'])('discards late clipboard feedback on %s', async mode => {
  const job = Promise.withResolvers<void>()
  vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText: () => job.promise } } }))
  const { wrapper } = pane('a')
  await wrapper.get('button[title^="复制"]').trigger('click')
  if (mode === 'unmount') wrapper.unmount()
  else await wrapper.setProps({ value: 'b' })
  if (mode === 'reject') job.reject()
  else job.resolve()
  await flushPromises()
  expect(wrapper.emitted('copy')).toBeUndefined()
  expect(wrapper.emitted('copyFailed')).toBeUndefined()
})

it('never exposes a stale result or enables copying a validation verdict', async () => {
  const wrapper = mount(SplitEditor, { props: { inputValue: 'a', outputValue: 'stale' } })
  const copy = () => wrapper.findAll<HTMLButtonElement>('button[title^="复制"]')[1].element
  for (const operationStatus of ['idle','running','cancelling','error','cancelled'] as const) {
    await wrapper.setProps({ operationStatus })
    expect(copy().disabled).toBe(true)
    expect(wrapper.text()).not.toContain('stale')
  }
  await wrapper.setProps({ operationStatus: 'success', outputValue: null })
  expect(copy().disabled).toBe(true)
  await wrapper.setProps({ outputValue: '' })
  expect(copy().disabled).toBe(false)
  await wrapper.setProps({ inputValue: 'b' })
  expect(copy().disabled).toBe(true)
})

it('maps raw UTF-8 to LF view offsets without splitting scalar pairs', () => {
  const raw = '中\r\n😀\r1\n'
  expect([0,1,3,4,5,6,9,10,11,12,300,-1].map(i => utf8OffsetToEditorPosition(raw, i)))
    .toEqual([0,0,1,1,2,2,4,5,6,7,7,0])
})

it('isolates cancellation receipts, stale promises and scope disposal', async () => {
  const scope = effectScope()
  const op = scope.run(() => useOperationState())!
  const token = op.begin()
  const late = Promise.withResolvers<void>()
  const outcome = late.promise.then(() => op.cancel(token))
  expect(op.requestCancel(token)).toBe(true)
  const retry = op.begin()
  late.resolve()
  expect(await outcome).toBe(false)
  expect(op.succeed(retry, null)).toBe(true)
  expect(op.status.value).toBe('success')
  for (const action of [op.inputChanged, op.clear, () => scope.stop()]) {
    const active = op.begin()
    action()
    expect(op.fail(active, 'late')).toBe(false)
    expect(op.succeed(active, 'late')).toBe(false)
    expect(op.requestCancel(active)).toBe(false)
  }
  expect(op.result.value).toBeNull()
})
