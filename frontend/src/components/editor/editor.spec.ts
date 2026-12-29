// @vitest-environment jsdom
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import EditorPane from './EditorPane.vue'
import SplitEditor from './SplitEditor.vue'
import {
  hasUnpairedSurrogate,
  lineEndingKind,
  measureText,
  normalizeEditorText,
  serializeEditedText
} from './textMetrics'
import { useOperationState } from '../../composables/useOperationState'

if (!Range.prototype.getClientRects) {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
}

describe('T007 text fidelity adapter', () => {
  it.each([
    ['', 'none'],
    ['a\nb', 'LF'],
    ['a\r\nb', 'CRLF'],
    ['a\rb', 'CR'],
    ['a\r\nb\nc', 'mixed']
  ] as const)('detects %s as %s', (value, expected) => {
    expect(lineEndingKind(value)).toBe(expected)
  })

  it('keeps raw text metrics and detects unpaired UTF-16 surrogates', () => {
    const value = '9007199254740993\r\n中文\remoji 😀\r'
    const metrics = measureText(value)
    expect(metrics.lines).toBe(4)
    expect(metrics.utf16CodeUnits).toBe(value.length)
    expect(metrics.utf8Bytes).toBe(new TextEncoder().encode(value).byteLength)
    expect(metrics.lineEnding).toBe('mixed')
    expect(metrics.hasUnpairedSurrogate).toBe(false)
    expect(hasUnpairedSurrogate('\ud800')).toBe(true)
    expect(normalizeEditorText(value)).toBe('9007199254740993\n中文\nemoji 😀\n')
  })

  it('makes edited mixed line endings explicit instead of claiming raw fidelity', () => {
    expect(serializeEditedText('a\nb', 'mixed')).toEqual({ value: 'a\nb', normalizedLineEndings: true })
    expect(serializeEditedText('a\nb', 'CRLF')).toEqual({ value: 'a\r\nb', normalizedLineEndings: false })
    expect(serializeEditedText('a\nb', 'LF')).toEqual({ value: 'a\nb', normalizedLineEndings: false })
  })

  it('measures a 4 MiB long-line sample without truncating the application string', () => {
    const value = 'x'.repeat(4 * 1024 * 1024 - 1) + '\n'
    const metrics = measureText(value)
    expect(value.length).toBe(4 * 1024 * 1024)
    expect(metrics.lines).toBe(2)
    expect(metrics.utf16CodeUnits).toBe(4 * 1024 * 1024)
    expect(metrics.utf8Bytes).toBe(4 * 1024 * 1024)
    expect(normalizeEditorText(value)).toHaveLength(value.length)
  })
})

describe('T007 EditorPane', () => {
  let host: HTMLDivElement
  let clipboard: { writeText: ReturnType<typeof vi.fn> }

  afterEach(() => {
    vi.restoreAllMocks()
    host?.remove()
  })

  const mountPane = (props: Record<string, unknown> = {}) => {
    host = document.createElement('div')
    document.body.append(host)
    clipboard = { writeText: vi.fn().mockResolvedValue(undefined) }
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard })
    return mount(EditorPane, {
      attachTo: host,
      props: { title: '输入', value: '第一行\r\n第二行\r第三行', ...props }
    })
  }

  it('preserves an untouched mixed-line source and exposes metrics', () => {
    const wrapper = mountPane()
    const vm = wrapper.vm as unknown as { getValue: () => string }
    expect(vm.getValue()).toBe('第一行\r\n第二行\r第三行')
    expect(wrapper.find('.cm-gutters').exists()).toBe(true)
    expect(wrapper.find('.editor-pane-metrics').text()).toContain('3 行')
    expect(wrapper.find('.editor-pane-metrics').text()).toContain('mixed')
  })

  it('copies the complete application value and reports clipboard failure', async () => {
    const wrapper = mountPane()
    await wrapper.get('button[title="复制当前栏内容"]').trigger('click')
    expect(clipboard.writeText).toHaveBeenCalledWith('第一行\r\n第二行\r第三行')
    expect(wrapper.emitted('copy')?.[0]).toEqual(['第一行\r\n第二行\r第三行'])

    clipboard.writeText.mockRejectedValueOnce(new Error('denied'))
    await wrapper.get('button[title="复制当前栏内容"]').trigger('click')
    expect(wrapper.emitted('copyFailed')?.[0]).toEqual(['CLIPBOARD_UNAVAILABLE'])
    expect(wrapper.text()).toContain('剪贴板不可用，请手动选择复制。')
  })

  it('treats an empty string as a valid value instead of an absent result', async () => {
    const wrapper = mountPane({ value: '' })
    await wrapper.get('button[title="复制当前栏内容"]').trigger('click')
    expect(clipboard.writeText).toHaveBeenCalledWith('')
    expect(wrapper.emitted('copy')?.[0]).toEqual([''])
  })

  it('keeps output read-only and does not mutate it when clear is requested', async () => {
    const wrapper = mountPane({ readOnly: true, clearable: true })
    expect(wrapper.find('.cm-content').attributes('contenteditable')).toBe('false')
    await wrapper.get('button[title="清空当前栏"]').trigger('click')
    expect(wrapper.emitted('clear')).toHaveLength(1)
    expect(wrapper.emitted('update:value')).toBeUndefined()
    expect(clipboard.writeText).not.toHaveBeenCalled()
  })

  it('clears editable input and emits an empty value without reading the clipboard', async () => {
    const wrapper = mountPane({ readOnly: false, value: 'input' })
    await wrapper.get('button[title="清空当前栏"]').trigger('click')
    expect(wrapper.emitted('clear')).toHaveLength(1)
    expect(wrapper.emitted('update:value')?.at(-1)).toEqual([''])
    expect(clipboard.writeText).not.toHaveBeenCalled()
  })

  it('replaces the CodeMirror model once when the parent supplies a new value', async () => {
    const wrapper = mountPane({ value: 'old' })
    await wrapper.setProps({ value: 'new\r\nvalue' })
    await nextTick()
    const vm = wrapper.vm as unknown as { getValue: () => string }
    expect(vm.getValue()).toBe('new\r\nvalue')
    expect(wrapper.findAll('.cm-editor')).toHaveLength(1)
  })
})

describe('T007 SplitEditor and operation generations', () => {
  it('keeps the separator between 30 and 70 and supports keyboard reset', async () => {
    const wrapper = mount(SplitEditor, { props: { inputValue: 'a', outputValue: 'b' } })
    const separator = wrapper.get('[role="separator"]')
    expect(separator.attributes('aria-valuenow')).toBe('50')
    await separator.trigger('keydown', { key: 'ArrowRight' })
    expect(separator.attributes('aria-valuenow')).toBe('55')
    await separator.trigger('keydown', { key: 'Home' })
    expect(separator.attributes('aria-valuenow')).toBe('30')
    await separator.trigger('keydown', { key: 'End' })
    expect(separator.attributes('aria-valuenow')).toBe('70')
    await separator.trigger('keydown', { key: 'Enter' })
    expect(separator.attributes('aria-valuenow')).toBe('50')
    await separator.trigger('dblclick')
    expect(separator.attributes('aria-valuenow')).toBe('50')
    wrapper.unmount()
  })

  it('renders the shared operation status without creating a tool entry', () => {
    const wrapper = mount(SplitEditor, { props: { inputValue: 'a', outputValue: '', operationStatus: 'error' } })
    expect(wrapper.get('[role="status"]').text()).toBe('操作失败')
    expect(wrapper.get('.split-editor-operation').classes()).toContain('is-error')
    wrapper.unmount()
  })

  it('rejects stale, duplicate and cancelled responses while accepting a valid empty result', () => {
    const operations = useOperationState()
    const first = operations.begin()
    const second = operations.begin()
    expect(operations.succeed(first, 'old')).toBe(false)
    expect(operations.succeed(second, '')).toBe(true)
    expect(operations.result.value).toBe('')
    expect(operations.succeed(second, 'duplicate')).toBe(false)

    const third = operations.begin()
    expect(operations.requestCancel(third)).toBe(true)
    expect(operations.fail(third, 'late failure')).toBe(false)
    expect(operations.cancel(third)).toBe(true)
    expect(operations.status.value).toBe('cancelled')
    expect(operations.result.value).toBeNull()
  })
})
