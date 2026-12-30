import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, type Component } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.vue'
import AppSidebar from '../components/AppSidebar.vue'
import type { Tool } from './useToolNavigation'

const { snapshot, pages } = vi.hoisted(() => ({
  snapshot: [] as Tool[],
  pages: new Map<string, Component>(),
}))
vi.mock('../generated/toolCatalog', () => ({ toolCatalog: snapshot }))
vi.mock('./toolPages', () => ({ toolPages: pages }))

const production = await vi.importActual<typeof import('../generated/toolCatalog')>('../generated/toolCatalog')
const load = vi.fn<() => Promise<unknown>>()
const favorites = vi.fn<() => Promise<string[]>>()
const sample = (overrides: Partial<Tool> = {}): Tool => ({
  ...production.toolCatalog[0], name: 'TC005 示例甲', implemented: true, ...overrides,
})
const alternate = sample({ ...production.toolCatalog[1], name: 'TC005 示例乙', implemented: true })
const page = (name: string) => defineComponent({
  setup: () => () => h('div', { class: 'test-page' }, name),
})

describe('TC-005 in-memory navigation with a simulated Wails catalog', () => {
  let wrapper: VueWrapper<InstanceType<typeof App>>
  let host: HTMLDivElement
  let narrow: boolean

  beforeEach(() => {
    narrow = false
    vi.stubGlobal('matchMedia', () => ({ matches: narrow }))
    favorites.mockReset().mockResolvedValue([])
    vi.stubGlobal('go', { main: { App: { GetToolCatalog: load, GetFavoriteToolIds: favorites,
      GetSettings: async () => ({ status: 'succeeded', value: { theme: 'light', sidebarCollapsed: false } }),
    } } })
    load.mockReset().mockImplementation(async () => structuredClone(snapshot))
    host = document.createElement('div')
    document.body.append(host)
    snapshot.length = 0
    pages.clear()
  })

  afterEach(() => {
    wrapper?.unmount()
    host.remove()
    vi.unstubAllGlobals()
    vi.useRealTimers()
    window.history.replaceState(null, '', '/')
  })

  const start = async (...rows: Tool[]) => {
    snapshot.push(...rows)
    wrapper = mount(App, { attachTo: host })
    await flushPromises()
    expect(load).toHaveBeenCalledTimes(1)
  }
  const entries = () => wrapper.findAll('.home-tool').map(el => el.attributes('aria-label'))
  const nav = () => wrapper.findAll('.sidebar-nav .nav-item:not(.collection-link)').map(el => el.attributes('aria-label'))
  const expectLocation = (name: string) => {
    expect(wrapper.get('.breadcrumb strong').text()).toBe(name)
    const selected = wrapper.findAll('.nav-item[aria-current="page"]')
    expect(selected).toHaveLength(1)
    expect(selected[0].attributes('aria-label')).toBe(name)
    expect(selected[0].classes()).toContain('is-active')
  }
  const route = async (input: unknown) => {
    wrapper.getComponent(AppSidebar).vm.$emit('navigate', input as string)
    await nextTick()
  }

  it('maps exactly the internal acceptance scope and fails closed when pages are absent', async () => {
    const realPages = await vi.importActual<typeof import('./toolPages')>('./toolPages')
    expect([...realPages.toolPages.keys()]).toEqual(['json', 'timestamp', 'encoding', 'hash', 'regex', 'diff'])
    expect(production.toolCatalog.map(t => [t.id, t.enabled, t.supportsM1, t.implemented]))
      .toEqual([
        ['json', true, true, true], ['timestamp', true, true, true],
        ['encoding', true, false, true], ['hash', true, false, true],
        ['regex', true, false, true], ['diff', true, false, true],
      ])
    await start(...production.toolCatalog)
    expect(nav()).toEqual(['首页'])
    expect(entries()).toEqual([])
    expect(wrapper.text()).toContain('当前没有可用工具')
    expect(wrapper.text()).not.toMatch(/JSON|时间戳|TC005 示例/)
    for (const tool of production.toolCatalog) {
      await route(tool.id)
      expectLocation('首页')
      expect(wrapper.get('[role="alert"]').text()).toContain('已返回首页')
    }
  })

  it('opens all six real pages from home and the sidebar with matching labels', async () => {
    // Use a stable page shell here; real CodeMirror lifecycles are covered by each tool suite.
    for (const tool of production.toolCatalog) pages.set(tool.id, defineComponent({ setup: () => () => h('h1', tool.name) }))
    await start(...production.toolCatalog)
    expect(entries()).toEqual(production.toolCatalog.map(tool => tool.name))
    expect(nav()).toEqual(['首页', ...entries()])
    for (const tool of production.toolCatalog) {
      await wrapper.get('.home-tool[aria-label="' + tool.name + '"]').trigger('click')
      expectLocation(tool.name)
      expect(wrapper.get('main h1').text()).toBe(tool.name)
      await route('home')
      await wrapper.get('.sidebar-nav button[aria-label="' + tool.name + '"]').trigger('click')
      expectLocation(tool.name)
      expect(wrapper.get('main h1').text()).toBe(tool.name)
      await route('home')
    }
  })

  it('blocks disabled V0.1 tools even when the static pages and saved favorites exist', async () => {
    const realPages = await vi.importActual<typeof import('./toolPages')>('./toolPages')
    for (const [id, component] of realPages.toolPages) pages.set(id, component)
    favorites.mockResolvedValue(['diff', 'encoding', 'json'])
    await start(...production.toolCatalog.map(tool => ({ ...tool, enabled: tool.supportsM1 })))
    expect(entries()).toEqual(['JSON 工具', '时间戳转换'])
    expect(nav()).toEqual(['首页', 'JSON 工具', '时间戳转换'])
    await wrapper.get('button[aria-label="我的收藏"]').trigger('click')
    expect(entries()).toEqual(['JSON 工具'])
    for (const id of ['encoding', 'hash', 'regex', 'diff']) {
      await route(id)
      expectLocation('首页')
      expect(wrapper.get('[role="alert"]').text()).toContain('已返回首页')
    }
  })

  it('displays the same entries on home and sidebar, with one active page and no duplicate mounts', async () => {
    pages.set('json', page('alpha'))
    pages.set('timestamp', page('beta'))
    const first = sample()
    await start(first, alternate)
    expect(entries()).toEqual([first.name, alternate.name])
    expect(nav()).toEqual(['首页', ...entries()])
    expectLocation('首页')
    const button = wrapper.get<HTMLButtonElement>('.home-tool')
    button.element.focus()
    await button.trigger('click')
    await nextTick()
    expect(document.activeElement).toBe(wrapper.get('main').element)
    expectLocation(first.name)
    const original = wrapper.get('.test-page').element
    expect(original.textContent).toBe('alpha')
    await wrapper.findAll('.sidebar-nav .nav-item:not(.collection-link)')[1].trigger('click')
    expect(wrapper.get('.test-page').element).toBe(original)
    await wrapper.findAll('.sidebar-nav .nav-item:not(.collection-link)')[2].trigger('click')
    expectLocation(alternate.name)
    expect(wrapper.get('.test-page').text()).toBe('beta')
    await wrapper.get('.nav-item').trigger('click')
    expectLocation('首页')
    expect(wrapper.find('.test-page').exists()).toBe(false)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(entries()).toHaveLength(2)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('keeps the drawer focus cycle and restores the trigger after tool navigation', async () => {
    narrow = true
    pages.set('json', page('alpha'))
    await start(sample())
    await wrapper.get('.header-toggle').trigger('click')
    await nextTick()
    expect(document.activeElement).toBe(wrapper.get('.sidebar-toggle').element)
    await wrapper.get('.sidebar-toggle').trigger('keydown', { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(wrapper.get('.settings-link').element)
    await wrapper.get('.settings-link').trigger('keydown', { key: 'Tab' })
    expect(document.activeElement).toBe(wrapper.get('.sidebar-toggle').element)
    const item = wrapper.findAll('.sidebar-nav .nav-item:not(.collection-link)')[1]
    ;(item.element as HTMLButtonElement).focus()
    expect(document.activeElement).toBe(item.element)
    await item.trigger('click')
    await nextTick()
    expectLocation(sample().name)
    expect(document.activeElement).toBe(wrapper.get('.header-toggle').element)
    expect(wrapper.find('.drawer-backdrop').exists()).toBe(false)
  })

  it.each([
    ['disabled', { enabled: false }],
    ['not implemented', { implemented: false }],
    ['inconsistent M1 flag', { supportsM1: false }],
    ['inconsistent version', { since: 'V0.1' }],
    ['future release', { since: 'V0.2', supportsM1: false }],
    ['noncanonical route', { route: '../json' }],
    ['missing page', {}],
  ] as const)('blocks %s in menus and when navigating directly', async (reason, change) => {
    if (reason !== 'missing page') pages.set('json', page('blocked'))
    pages.set('timestamp', page('beta'))
    await start(sample(change), alternate)
    expect(nav()).toEqual(['首页', alternate.name])
    expect(entries()).toEqual([alternate.name])
    await route('timestamp')
    expectLocation(alternate.name)
    await route('json')
    expectLocation('首页')
    expect(wrapper.get('[role="alert"]').text()).toContain('已返回首页')
    expect(wrapper.find('.test-page').exists()).toBe(false)
  })

  it('rejects untrusted routes without echoing them or interpreting an external hash', async () => {
    window.history.replaceState(null, '', '/#json')
    pages.set('json', page('alpha'))
    await start(sample())
    expectLocation('首页')
    for (const invalid of ['other-secret', '../json', '/json', 'JSON', 'json ', '%6ason', 'constructor',
      '__proto__', 'https://example.invalid/secret', 'javascript:secret', '', null, undefined, 7, ['json'], { id: 'json' }]) {
      await route('json')
      expectLocation(sample().name)
      await route(invalid)
      expectLocation('首页')
      expect(wrapper.get('[role="alert"]').text()).toBe('暂时无法打开该工具，已返回首页。')
      expect(wrapper.text()).not.toContain('secret')
      expect(wrapper.find('.test-page').exists()).toBe(false)
    }
    await route('home')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(window.location.hash).toBe('#json')
  })

  it('renders an empty validated list safely', async () => {
    await start()
    expect(nav()).toEqual(['首页'])
    expect(wrapper.text()).toContain('当前没有可用工具')
  })

  it.each(['error', 'null', 'wrong structure', 'missing', 'unexpected field', 'reordered', 'keyword drift',
    'expanded scope', 'readiness drift'])('fails closed on %s', async mode => {
    const row = sample()
    pages.set('json', page('alpha'))
    const responses: Record<string, unknown> = {
      null: null, 'wrong structure': {}, missing: [row], 'unexpected field': [{ ...row, secret: true }, alternate],
      reordered: [alternate, row], 'keyword drift': [{ ...row, keywords: ['secret'] }, alternate],
      'expanded scope': [row, alternate, { ...row, id: 'secret' }],
      'readiness drift': [{ ...row, implemented: false }, alternate],
    }
    if (mode === 'error') load.mockRejectedValueOnce(new Error('secret'))
    else load.mockResolvedValueOnce(responses[mode])
    await start(row, alternate)
    expectLocation('首页')
    expect(nav()).toEqual(['首页'])
    expect(entries()).toEqual([])
    expect(wrapper.get('[role="alert"]').text()).toContain('工具目录不可用')
    expect(wrapper.text()).not.toContain('secret')
    await route('json')
    expectLocation('首页')
    expect(wrapper.find('.test-page').exists()).toBe(false)
  })

  it('keeps tools unavailable after a timeout even if the request resolves later', async () => {
    vi.useFakeTimers()
    const request = Promise.withResolvers<unknown>()
    load.mockReturnValueOnce(request.promise)
    pages.set('json', page('alpha'))
    await start(sample())
    expect(wrapper.text()).toContain('正在读取工具目录')
    expect(entries()).toEqual([])
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.text()).toContain('工具目录不可用')
    request.resolve(snapshot)
    await flushPromises()
    expect(nav()).toEqual(['首页'])
    expect(entries()).toEqual([])
    expect(wrapper.text()).toContain('工具目录不可用')
  })
})
