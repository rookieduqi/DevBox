import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CodecToolView from './CodecToolView.vue'

const editorStub = defineComponent({
  props: ['inputValue', 'outputValue', 'operationStatus'],
  emits: ['update:input-value', 'clear-input', 'clear-output'],
  setup(_, { emit, expose }) {
    expose({ clearInput: () => emit('clear-input') })
    return () => h('div', { class: 'editor-stub' })
  }
})

function render() {
  return mount(CodecToolView, { global: { stubs: { SplitEditor: editorStub } } })
}

describe('T010 codec tool page', () => {
  it('switches mode and exposes the converted output', async () => {
    const wrapper = render()
    const editor = wrapper.findComponent(editorStub)
    editor.vm.$emit('update:input-value', '中 文+/!()*\'')
    await wrapper.find('select').setValue('url-encode')
    await wrapper.get('.codec-run').trigger('click')
    await flushPromises()
    expect(editor.props('outputValue')).toBe('%E4%B8%AD%20%E6%96%87%2B%2F%21%28%29%2A%27')
    expect(wrapper.get('[role="status"]').attributes('data-status')).toBe('success')
  })

  it('shows a specific decode error and clears the editor state', async () => {
    const wrapper = render()
    const editor = wrapper.findComponent(editorStub)
    editor.vm.$emit('update:input-value', 'a?==')
    await wrapper.find('select').setValue('base64-decode')
    await wrapper.get('.codec-run').trigger('click')
    expect(wrapper.get('[role="status"]').text()).toContain('非法字符')
    await wrapper.get('.codec-clear').trigger('click')
    expect(wrapper.get('[role="status"]').attributes('data-status')).toBe('idle')
    expect(editor.props('outputValue')).toBe(null)
  })
})
