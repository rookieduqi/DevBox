import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.vue'
import { toolCatalog } from '../generated/toolCatalog'

describe('TC-006 workspace', () => {
  const read = vi.fn<() => Promise<string[]>>()
  const write = vi.fn<(id: string, selected: boolean) => Promise<string[]>>()
  let wrapper: ReturnType<typeof mount<typeof App>>
  beforeEach(() => {
    read.mockReset().mockResolvedValue([])
    write.mockReset()
    vi.stubGlobal('matchMedia', () => ({matches:false}))
    vi.stubGlobal('go', {main:{App:{GetToolCatalog:async () => structuredClone(toolCatalog),
      GetSettings:async () => ({status:'succeeded',value:{theme:'light',sidebarCollapsed:false}}),
      GetFavoriteToolIds: read, SetFavorite: write}}})
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true,
      value(this: HTMLDialogElement) {this.open = true} })
  })
  afterEach(() => {
    wrapper.unmount()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  })
  const start = async () => {
    wrapper = mount(App,{attachTo:document.body})
    await flushPromises()
  }
  const press = async (label: string) => {
    await wrapper.get('button[aria-label="'+label+'"]').trigger('click')
    await flushPromises()
  }
  it('rejects unknown, disabled or absent tools from every collection',async () => {
    read.mockResolvedValue(['unknown','diff','json'])
    await start()
    await press('我的收藏')
    expect(wrapper.findAll('.home-tool').map(b=>b.text())).toHaveLength(1)
    expect(wrapper.get('.home-tool').attributes('aria-label')).toBe('JSON 工具')
  })
  it('keeps confirmed state across duplicate clicks, failures and retries',async () => {
    await start()
    const pending = Promise.withResolvers<string[]>()
    write.mockReturnValueOnce(pending.promise)
    await press('收藏JSON 工具')
    expect(wrapper.get('.favorite-button').attributes('disabled')).toBeDefined()
    await press('收藏JSON 工具')
    expect(write).toHaveBeenCalledTimes(1)
    pending.reject(new Error('private'))
    await flushPromises()
    expect(wrapper.text()).not.toContain('private')
    expect(wrapper.get('.favorite-button').attributes('aria-pressed')).toBe('false')
    write.mockResolvedValueOnce(['json'])
    await press('重试收藏')
    await press('我的收藏')
    expect(wrapper.get('.favorite-button').attributes('aria-pressed')).toBe('true')
    write.mockResolvedValueOnce([])
    await press('取消收藏JSON 工具')
    expect(wrapper.text()).toContain('还没有收藏工具')
    expect(write.mock.calls).toEqual([['json',true],['json',true],['json',false]])
  })
  it('recovers from an unreadable favorite list and accepts the confirmed empty list',async () => {
    read.mockRejectedValueOnce(new Error('private'))
    await start()
    await press('我的收藏')
    expect(wrapper.text()).toContain('暂时无法读取收藏')
    expect(wrapper.text()).not.toContain('还没有收藏工具')
    await press('重试收藏')
    expect(wrapper.text()).toContain('还没有收藏工具')
  })
  it('searches current tool metadata, resets search and restores focus on dismissal',async () => {
    await start()
    const launch=wrapper.get<HTMLButtonElement>('.search-launch')
    launch.element.focus()
    await launch.trigger('keydown',{key:'k',ctrlKey:true})
    await flushPromises()
    const input=wrapper.get('input[role=combobox]')
    expect(document.activeElement).toBe(input.element)
    for (const [search,name] of [['FoRmAtTeR','JSON 工具'],['毫秒','时间戳转换'],['校验','JSON 工具']]) {
      await input.setValue(search)
      expect(wrapper.findAll('[role=option]')).toHaveLength(1)
      expect(wrapper.get('[role=option]').text()).toContain(name)
    }
    for (const search of ['UUID', 'Diff', '文本差异']) {
      await input.setValue(search)
      await input.trigger('keydown', { key: 'Enter' })
      expect(wrapper.text()).toContain('没有匹配')
    }
    await input.setValue('')
    expect(wrapper.findAll('[role=option]')).toHaveLength(3)
    await input.trigger('keydown',{key:'Enter',isComposing:true})
    expect(wrapper.find('dialog').exists()).toBe(true)
    await input.trigger('keydown',{key:'Escape'})
    expect(document.activeElement).toBe(launch.element)
    await press('最近使用')
    expect(wrapper.text()).toContain('本次会话还没有使用记录')
  })
})
