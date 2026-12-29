// @vitest-environment jsdom
import {mount} from '@vue/test-utils'
import {describe, expect, it} from 'vitest'
import EmptyState from './EmptyState.vue'
import ErrorState from './ErrorState.vue'
import LoadingState from './LoadingState.vue'

describe('shared workspace states', () => {
  it('renders empty, loading and error semantics', () => {
    expect(mount(EmptyState, {props: {title: '空', description: '没有内容'}}).get('[role="status"]').text()).toContain('空')
    expect(mount(LoadingState, {props: {label: '加载中'}}).get('[aria-live="polite"]').text()).toContain('加载中')
    expect(mount(ErrorState, {props: {title: '错误', description: '失败'}}).get('[role="alert"]').text()).toContain('错误')
  })
})
