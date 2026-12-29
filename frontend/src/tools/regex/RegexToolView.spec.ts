import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import RegexToolView from './RegexToolView.vue'

vi.stubGlobal('Worker', class { postMessage() {} terminate() {} })

describe('T012 regex tool page', () => {
  it('renders expression fields and match options', () => {
    const wrapper = mount(RegexToolView)
    expect(wrapper.get('input[placeholder]').attributes('placeholder')).toContain('a')
    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(3)
    expect(wrapper.text()).toContain('ECMAScript RegExp')
  })
})
