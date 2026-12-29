// @vitest-environment jsdom
import {flushPromises, mount} from '@vue/test-utils'
import {beforeEach, describe, expect, it, vi} from 'vitest'
import {Greet} from '../../wailsjs/go/main/App'
import BridgeDiagnostics from './BridgeDiagnostics.vue'

vi.mock('../../wailsjs/go/main/App', () => ({Greet: vi.fn()}))
const mockedGreet = vi.mocked(Greet)

describe('internal bridge diagnostics', () => {
  beforeEach(() => mockedGreet.mockReset())

  it('keeps the successful bridge check outside the formal home view', async () => {
    mockedGreet.mockResolvedValue('DevBox bridge ready: T001')
    const wrapper = mount(BridgeDiagnostics)
    await flushPromises()

    expect(mockedGreet).toHaveBeenCalledWith('T001')
    expect(wrapper.text()).toContain('Go / Vue 桥接已连接')
    expect(wrapper.text()).toContain('DevBox bridge ready: T001')
  })

  it('shows a visible diagnostic error when the bridge rejects', async () => {
    const wrapper = mount(BridgeDiagnostics, {
      props: {
        bridgeCall: () => {
          throw new Error('bridge unavailable')
        }
      }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('桌面桥接不可用')
  })
})
