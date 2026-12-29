import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { EditorView } from '@codemirror/view'
import { undo, undoDepth } from '@codemirror/commands'
import SplitEditor from './SplitEditor.vue'
import EditorPane from './EditorPane.vue'

enableAutoUnmount(afterEach)
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
if (!Range.prototype.getClientRects) Range.prototype.getClientRects = () => [] as unknown as DOMRectList
if (!Range.prototype.getBoundingClientRect) Range.prototype.getBoundingClientRect = () => new DOMRect()

function comparison(inputValue = 'one\r\nA \t', outputValue = 'one\nB\t\n') {
  const wrapper = mount(SplitEditor, {
    attachTo: document.body,
    props: { inputValue, outputValue, inputTitle: '原文', outputTitle: '新文本', compare: true }
  })
  const [left, right] = wrapper.findAll<HTMLElement>('.cm-content').map(el => EditorView.findFromDOM(el.element)!)
  return { wrapper, left, right }
}

it('marks modified lines without changing text, selection, undo or full-value copy', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  const { wrapper, left, right } = comparison()
  vi.stubGlobal('navigator', { userAgent: navigator.userAgent, clipboard: { writeText } })
  const marks = [{ line: 2, kind: 'modified' }] as const
  await wrapper.setProps({ leftMarks: marks, rightMarks: marks })
  expect(wrapper.get('.cm-diff-gutter .cm-diff-before').text()).toBe('−')
  expect(wrapper.get('.cm-diff-gutter .cm-diff-after').text()).toBe('+')
  expect(wrapper.findAll('.cm-line.cm-diff-modified')).toHaveLength(2)
  expect(wrapper.get('.cm-diff-before .cm-highlightSpace').element.textContent).toBe(' ')
  expect(wrapper.get('.cm-diff-after .cm-highlightTab').element.textContent).toBe('\t')
  expect(wrapper.findAll('.editor-pane-metrics span:first-child').map(el => el.text())).toEqual(['2 行', '2 行'])
  await wrapper.get('[aria-label="复制原文"]').trigger('click')
  await wrapper.get('[aria-label="复制新文本"]').trigger('click')
  expect(writeText.mock.calls).toEqual([['one\r\nA \t'], ['one\nB\t\n']])
  for (const view of [left, right]) {
    expect(view.contentDOM.getAttribute('aria-readonly')).toBe('false')
    expect(undoDepth(view.state)).toBe(0)
  }
  const button = wrapper.get<HTMLButtonElement>('[aria-label="复制新文本"]').element
  button.focus()
  wrapper.vm.scrollToLines(1, 2)
  wrapper.vm.scrollToLines(null, 5001)
  expect(document.activeElement).toBe(button)
  expect(left.state.selection.main.head).toBe(0)
  expect(right.state.selection.main.head).toBe(0)
  expect(wrapper.emitted('update:inputValue')).toBeUndefined()
  expect(wrapper.emitted('update:outputValue')).toBeUndefined()
})

it('emits independent edits and clears, including a full paste changing only line endings', async () => {
  const { wrapper, left, right } = comparison('', 'a\nb')
  await wrapper.setProps({ rightMarks: [{ line: 2, kind: 'added' }] })
  expect(wrapper.get('.cm-diff-gutter .cm-diff-added').text()).toBe('+')
  expect(wrapper.get('.editor-pane-metrics span').text()).toBe('0 行')
  right.dispatch({ selection: { anchor: 0, head: 3 } })
  const paste = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(paste, 'clipboardData', { value: { types: ['text/plain'], getData: () => 'a\r\nb' } })
  right.contentDOM.dispatchEvent(paste)
  expect(wrapper.emitted('update:outputValue')?.at(-1)).toEqual(['a\r\nb'])
  expect(wrapper.find('.cm-diff-added').exists()).toBe(false)
  expect(undo(right)).toBe(true)
  expect(wrapper.emitted('update:outputValue')?.at(-1)).toEqual(['a\nb'])
  left.dispatch({ changes: { from: 0, insert: 'A' } })
  await nextTick()
  expect(wrapper.emitted('update:inputValue')?.at(-1)).toEqual(['A'])
  expect(right.state.doc.toString()).toBe('a\nb')
  await wrapper.get('[aria-label="清空新文本"]').trigger('click')
  expect(wrapper.emitted('clearOutput')).toHaveLength(1)
  expect(wrapper.emitted('update:outputValue')?.at(-1)).toEqual([''])
  expect(undoDepth(right.state)).toBe(0)
  expect(document.activeElement).toBe(right.contentDOM)
  expect(left.state.doc.toString()).toBe('A')
  await wrapper.get('[aria-label="清空原文"]').trigger('click')
  expect(wrapper.emitted('clearInput')).toHaveLength(1)
  expect(undoDepth(left.state)).toBe(0)
})

it('clears undo on both sides even after manual deletion, then returns focus to the left', async () => {
  const { wrapper, left, right } = comparison('one', 'two')
  for (const editor of [left, right]) {
    editor.dispatch({ changes: { from: 0, to: 3 } })
    expect(undoDepth(editor.state)).toBe(1)
  }
  await wrapper.setProps({ inputValue: '', outputValue: '' })
  wrapper.vm.clearBoth()
  expect(undo(left)).toBe(false)
  expect(undo(right)).toBe(false)
  expect(document.activeElement).toBe(left.contentDOM)
})

it('renders all 5000 data rows through CodeMirror decorations and removes stale marks on swap', async () => {
  const original = 'x\r\n'.repeat(5000)
  const { wrapper, left } = comparison(original, '')
  const marks = Array.from({ length: 5000 }, (_, index) => ({ line: index + 1, kind: 'removed' as const }))
  await wrapper.setProps({ leftMarks: marks })
  expect(wrapper.get('.cm-diff-gutter .cm-diff-removed').text()).toBe('−')
  expect(wrapper.get('.editor-pane-metrics span').text()).toBe('5000 行')
  const decorations = left.state.facet(EditorView.decorations)
  expect(decorations.some(value => typeof value !== 'function' && value.size === 5000)).toBe(true)
  await wrapper.setProps({ leftMarks: [], inputValue: '', outputValue: original })
  expect(wrapper.find('.cm-diff-removed').exists()).toBe(false)
  expect(wrapper.findAllComponents(EditorPane)[1].vm.getValue()).toBe(original)
  expect(wrapper.emitted('update:outputValue')).toBeUndefined()
})

it('leaves the default output read-only and hides comparison decorations outside comparison mode', () => {
  const wrapper = mount(SplitEditor, { props: {
    inputValue: 'first', outputValue: 'second', operationStatus: 'success',
    leftMarks: [{ line: 1, kind: 'removed' }], rightMarks: [{ line: 1, kind: 'added' }]
  } })
  expect(wrapper.find('.cm-diff-gutter').exists()).toBe(false)
  expect(wrapper.findAll('.cm-content')[1].attributes('aria-readonly')).toBe('true')
})
