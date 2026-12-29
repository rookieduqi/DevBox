// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { toolCatalog } from './generated/toolCatalog'

const read = vi.fn<() => Promise<unknown>>()
const write = vi.fn<(patch: object) => Promise<unknown>>()
const ok = (theme = 'light', sidebarCollapsed = false, recovery = '') =>
  ({ status: 'succeeded', error: null, value: { theme, sidebarCollapsed }, recovery })
const theme = () => document.documentElement.dataset.theme
const shortcut = (flags: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { key: ',', cancelable: true, ...flags })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

describe('TC-004 preferences and keyboard access', () => {
  let wrapper: VueWrapper<InstanceType<typeof App>>
  let narrow: boolean
  beforeEach(() => {
    narrow = false
    vi.stubGlobal('matchMedia', () => ({ matches: narrow }))
    read.mockReset().mockResolvedValue(ok())
    let data = ok().value
    write.mockReset().mockImplementation(async patch => {
      data = { ...data, ...patch }
      return { ...ok(), value: data }
    })
    vi.stubGlobal('go', { main: { App: {
      GetSettings: read, GetFavoriteToolIds: async () => [], SaveSettings: write, GetToolCatalog: async () => structuredClone(toolCatalog),
    } } })
  })
  const start = async () => {
    wrapper = mount(App, { attachTo: document.body })
    await flushPromises()
  }
  const click = async (selector: string) => {
    await wrapper.get(selector).trigger('click')
    await flushPromises()
  }
  afterEach(() => {
    wrapper.unmount()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('uses a separate settings entry, with an immediate theme toggle and no implicit writes', async () => {
    await start()
    expect(theme()).toBe('light')
    expect(write).not.toHaveBeenCalled()
    expect(shortcut({ ctrlKey: true, isComposing: true })).toBe(false)
    expect(shortcut({ ctrlKey: true, repeat: true })).toBe(false)
    expect(shortcut({ ctrlKey: true })).toBe(true)
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('main').element)
    expect(wrapper.get('[aria-current=page]').attributes('aria-label')).toBe('设置')
    expect(wrapper.get('.breadcrumb strong').text()).toBe('设置')
    await click('[data-preview=dark]')
    expect(theme()).toBe('dark')
    expect(write).toHaveBeenCalledWith({ theme: 'dark' })
    expect(wrapper.get('.theme-toggle').attributes('aria-label')).toBe('切换到浅色主题')
    await click('.theme-toggle')
    expect(wrapper.get('[data-preview=light]').attributes('aria-pressed')).toBe('true')
    await click('.sidebar-choice button:last-child')
    expect(wrapper.classes()).toContain('is-collapsed')
    expect(write).toHaveBeenLastCalledWith({ sidebarCollapsed: true })
    await click('.sidebar-nav button')
    expect(wrapper.findAll('.home-tool')).toHaveLength(2)
    expect(shortcut({ metaKey: true })).toBe(true)
    await nextTick()
    expect(wrapper.find('.settings-view').exists()).toBe(true)
  })

  it('restores desktop preferences without collapsing or persisting the narrow drawer', async () => {
    narrow = true
    read.mockResolvedValue(ok('dark', true, 'backup'))
    await start()
    expect(theme()).toBe('dark')
    expect(wrapper.text()).toContain('已从备份恢复')
    expect(wrapper.classes()).not.toContain('is-collapsed')
    await click('.header-toggle')
    await click('.settings-link')
    expect(document.activeElement).toBe(wrapper.get('.header-toggle').element)
    expect(wrapper.find('.drawer-backdrop').exists()).toBe(false)
    expect(write).not.toHaveBeenCalled()
    narrow = false
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(wrapper.classes()).toContain('is-collapsed')
  })

  it('serializes and coalesces changes without rolling back later edits', async () => {
    const reading = Promise.withResolvers<unknown>()
    const saving = Promise.withResolvers<unknown>()
    read.mockReturnValueOnce(reading.promise)
    write.mockReturnValueOnce(saving.promise)
    await start()
    await click('.theme-toggle')
    reading.resolve(ok('light', true))
    await flushPromises()
    expect(theme()).toBe('dark')
    expect(wrapper.classes()).toContain('is-collapsed')
    await click('.sidebar-toggle')
    await click('.theme-toggle')
    expect(write).toHaveBeenCalledTimes(1)
    saving.resolve(ok('dark', true))
    await flushPromises()
    expect(write).toHaveBeenLastCalledWith({ theme: 'light', sidebarCollapsed: false })
    expect(write).toHaveBeenCalledTimes(2)
    expect(theme()).toBe('light')
    expect(wrapper.classes()).not.toContain('is-collapsed')
  })

  it('retains the latest unsaved edits for retry and keeps the tool list usable', async () => {
    write.mockResolvedValueOnce({ status: 'failed', error: { code: 'PERSISTENCE_UNAVAILABLE', message: 'private' } })
    await start()
    await click('.theme-toggle')
    expect(theme()).toBe('dark')
    expect(wrapper.text()).toContain('无法保存')
    expect(wrapper.text()).not.toContain('private')
    expect(wrapper.findAll('.home-tool')).toHaveLength(2)
    await click('.preferences-notice button')
    expect(write).toHaveBeenLastCalledWith({ theme: 'dark' })
    expect(wrapper.text()).not.toContain('无法保存')
  })

  it('ignores an expired load and never applies arbitrary themes', async () => {
    vi.useFakeTimers()
    const reading = Promise.withResolvers<unknown>()
    read.mockReturnValueOnce(reading.promise).mockResolvedValueOnce(ok('invalid'))
    await start()
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.text()).toContain('无法读取')
    await click('.preferences-notice button')
    expect(wrapper.text()).toContain('无法读取')
    reading.resolve(ok('dark', true))
    await flushPromises()
    expect(theme()).toBe('light')
    expect(wrapper.classes()).not.toContain('is-collapsed')
    expect(write).not.toHaveBeenCalled()
  })

  it('warns on a stalled save and never lets its late completion alter a new mount', async () => {
    vi.useFakeTimers()
    const saving = Promise.withResolvers<unknown>()
    write.mockReturnValueOnce(saving.promise)
    await start()
    await click('.theme-toggle')
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.text()).toContain('保存尚未完成')
    wrapper.unmount()
    await start()
    saving.resolve(ok('dark', true))
    await flushPromises()
    expect(theme()).toBe('light')
    expect(wrapper.classes()).not.toContain('is-collapsed')
  })
})
