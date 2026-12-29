import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HashToolView from './HashToolView.vue'

const editorStub = defineComponent({
  props: ['inputValue', 'outputValue', 'operationStatus'],
  emits: ['update:input-value', 'clear-input', 'clear-output'],
  setup(_, { emit, expose }) {
    expose({ clearInput: () => emit('clear-input') })
    return () => h('div', { class: 'editor-stub' })
  }
})

describe('T011 hash tool page', () => {
  it('switches to UUID mode and exposes the generation command', async () => {
    const wrapper = mount(HashToolView, { global: { stubs: { SplitEditor: editorStub } } })
    await wrapper.findAll('.hash-mode button')[2].trigger('click')
    expect(wrapper.text()).toContain('生成 UUID')
    expect(wrapper.find('.uuid-output').exists()).toBe(true)
  })
})
