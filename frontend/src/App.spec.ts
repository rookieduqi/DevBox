// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { toolCatalog } from './generated/toolCatalog'

vi.mock('../wailsjs/go/main/App', () => ({
  GetFavoriteToolIds: async () => [],
  GetToolCatalog: async () => structuredClone(toolCatalog),
  GetSettings: async () => ({ status: 'succeeded', value: { theme: 'light', sidebarCollapsed: false } }),
  SaveSettings: async (patch: object) => ({ status: 'succeeded', value: { theme: 'light', ...patch } }),
}))

// jsdom verifies DOM state and explicit focus moves. Native Tab order, inert
// enforcement, CSS visibility and scrolling are exercised separately in TC-003.
describe('T003 workspace shell', () => {
  let wrapper: VueWrapper<InstanceType<typeof App>>
  let host: HTMLElement
  let narrow: boolean

  beforeEach(async () => {
    narrow = false
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: narrow })))
    host = document.createElement('div')
    document.body.append(host)
    wrapper = mount(App, { attachTo: host })
    await flushPromises()
  })

  afterEach(() => {
    wrapper.unmount()
    host.remove()
    vi.unstubAllGlobals()
  })

  const element = (selector: string) => wrapper.get<HTMLElement>(selector).element
  const trigger = () => element('.header-toggle')
  const toggle = () => element('.sidebar-toggle')
  const home = () => element('.nav-item')
  const sidebar = () => element('#devbox-sidebar')
  const workspace = () => element('.workspace')

  const resize = async (isNarrow: boolean) => {
    narrow = isNarrow
    window.dispatchEvent(new Event('resize'))
    await nextTick()
  }

  const press = async (key: string, options: KeyboardEventInit = {}, target: EventTarget = window) => {
    const event = new KeyboardEvent('keydown', { key, ...options, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    await nextTick()
    return event.defaultPrevented
  }

  const openDrawer = async () => {
    await resize(true)
    trigger().focus()
    trigger().click()
    await nextTick()
  }

  it('shows all six tools and the named home control', () => {
    expect(workspace().getAttribute('aria-label')).toBe('DevBox 工作区')
    const names = ['JSON 工具', '时间戳转换', 'Base64 / URL', '哈希 / UUID', '正则测试', '文本差异']
    expect(wrapper.findAll('.home-tool').map(item => item.attributes('aria-label'))).toEqual(names)
    expect(wrapper.findAll('.collection-link').map(el => el.text())).toEqual(['我的收藏', '最近使用'])
    expect(element('.settings-link').getAttribute('aria-label')).toBe('设置')
    expect(wrapper.findAll('.sidebar-nav button').map(item => item.attributes('aria-label')))
      .toEqual(['首页', '我的收藏', '最近使用', ...names])
    expect(home().getAttribute('aria-current')).toBe('page')
    expect(home().getAttribute('aria-label')).toBe('首页')
    expect(home().title).toBe('首页')
  })

  it('keeps the desktop preference without applying collapsed styles to the drawer', async () => {
    toggle().click()
    await nextTick()
    expect(wrapper.classes()).toContain('is-collapsed')
    expect(toggle().getAttribute('aria-label')).toBe('展开导航栏')
    expect(home().getAttribute('aria-label')).toBe('首页')
    await openDrawer()
    expect(wrapper.classes()).not.toContain('is-collapsed')
    expect(element('.brand-name').textContent).toBe('DevBox')
    expect(element('.nav-item .nav-label').textContent).toBe('首页')
    expect(element('.sidebar-footer .nav-label').textContent).toBe('本地离线')
    await press('Escape')
    expect(wrapper.classes()).not.toContain('is-collapsed')
    await resize(false)
    expect(wrapper.classes()).toContain('is-collapsed')
    expect(await press('b', { ctrlKey: true })).toBe(true)
    expect(wrapper.classes()).not.toContain('is-collapsed')
    expect(await press('B', { metaKey: true })).toBe(true)
    expect(wrapper.classes()).toContain('is-collapsed')
  })

  it('isolates the background and keeps the pointer backdrop out of Tab order', async () => {
    await resize(true)
    expect(sidebar().hasAttribute('inert')).toBe(true)
    expect(trigger().getAttribute('aria-controls')).toBe(sidebar().id)
    await openDrawer()
    expect(document.activeElement).toBe(toggle())
    expect(sidebar().getAttribute('role')).toBe('dialog')
    expect(sidebar().getAttribute('aria-modal')).toBe('true')
    expect(sidebar().hasAttribute('inert')).toBe(false)
    expect(workspace().hasAttribute('inert')).toBe(true)
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(element('.drawer-backdrop').tabIndex).toBe(-1)
    expect(document.activeElement?.closest('[aria-hidden="true"]')).toBeNull()
  })

  it.each(['Escape', 'close', 'home', 'backdrop', 'shortcut'])('restores the visible trigger after %s', async (action) => {
    await openDrawer()
    expect(document.activeElement).toBe(toggle())
    if (action === 'Escape') await press('Escape')
    if (action === 'close') toggle().click()
    if (action === 'home') home().click()
    if (action === 'backdrop') {
      // A pointer down can leave focus on body before the click.
      toggle().blur()
      element('.drawer-backdrop').click()
    }
    if (action === 'shortcut') expect(await press('b', { metaKey: true })).toBe(true)
    await nextTick()
    expect(document.activeElement).toBe(trigger())
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
    expect(workspace().hasAttribute('inert')).toBe(false)
    expect(sidebar().hasAttribute('inert')).toBe(true)
    expect(sidebar().hasAttribute('aria-modal')).toBe(false)
    expect(wrapper.find('.drawer-backdrop').exists()).toBe(false)
  })

  it('wraps both ways using current available controls, including after removal', async () => {
    await resize(true)
    expect(await press('b', { ctrlKey: true })).toBe(true)
    expect(document.activeElement).toBe(toggle())
    const extra = document.createElement('button')
    sidebar().append(extra)
    expect(await press('Tab', { shiftKey: true })).toBe(true)
    expect(document.activeElement).toBe(extra)
    expect(await press('Tab')).toBe(true)
    expect(document.activeElement).toBe(toggle())
    extra.disabled = true
    await press('Tab', { shiftKey: true })
    expect(document.activeElement).toBe(element('.settings-link'))
    extra.disabled = false
    extra.hidden = true
    await press('Tab')
    expect(document.activeElement).toBe(toggle())
    extra.remove()
    element('.settings-link').remove()
    wrapper.findAll('.sidebar-nav button').forEach(item => item.element.remove())
    expect(await press('Tab')).toBe(true)
    expect(document.activeElement).toBe(toggle())
  })

  it('moves focus both ways when resizing hides the focused control', async () => {
    home().focus()
    await resize(true)
    expect(document.activeElement).toBe(trigger())
    await resize(false)
    expect(document.activeElement).toBe(toggle())
    expect(sidebar().hasAttribute('inert')).toBe(false)
    expect(workspace().hasAttribute('inert')).toBe(false)
  })

  it('preserves visible focus across resize, navigation and desktop shortcuts', async () => {
    await openDrawer()
    home().focus()
    await resize(false)
    expect(document.activeElement).toBe(home())
    expect(workspace().hasAttribute('inert')).toBe(false)
    expect(wrapper.find('.drawer-backdrop').exists()).toBe(false)
    home().click()
    await nextTick()
    expect(document.activeElement).toBe(home())
    const main = element('main')
    main.focus()
    await resize(true)
    await resize(false)
    await press('b', { ctrlKey: true })
    expect(document.activeElement).toBe(main)
  })

  it('leaves text controls, editable descendants, composition and repeated keys alone', async () => {
    const editor = document.createElement('div')
    editor.innerHTML = '<input><textarea></textarea><select></select>' +
      '<div contenteditable><span></span></div><div contenteditable="plaintext-only"><b></b></div>' +
      '<div role="textbox"><i></i></div>'
    element('main').append(editor)
    for (const child of editor.querySelectorAll('*')) {
      expect(await press('b', { ctrlKey: true }, child)).toBe(false)
      expect(await press('b', { metaKey: true }, child)).toBe(false)
    }
    for (const flags of [{ isComposing: true }, { repeat: true }, { altKey: true }, { shiftKey: true }]) {
      expect(await press('b', { ctrlKey: true, ...flags })).toBe(false)
    }
    expect(wrapper.classes()).not.toContain('is-collapsed')
    await openDrawer()
    expect(await press('Escape', { isComposing: true })).toBe(false)
    expect(document.activeElement).toBe(toggle())
  })

  it('removes global listeners on unmount', async () => {
    wrapper.unmount()
    expect(await press('b', { ctrlKey: true })).toBe(false)
  })
})
