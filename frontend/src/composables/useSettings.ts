import { onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { GetSettings, SaveSettings } from '../../wailsjs/go/main/App'
import type { settings } from '../../wailsjs/go/models'

export type Theme = 'light' | 'dark'
type Patch = { theme?: Theme; sidebarCollapsed?: boolean }
const warning = '无法保存偏好。更改仅在当前窗口生效，请关闭其他 DevBox 窗口或检查写入权限后重试。'

function preferences(response: settings.Response) {
  const value = response.value
  if (response.status !== 'succeeded' || response.error || !value ||
      (value.theme !== 'light' && value.theme !== 'dark') || typeof value.sidebarCollapsed !== 'boolean') {
    throw new Error('Invalid settings response')
  }
  return { theme: value.theme as Theme, sidebarCollapsed: value.sidebarCollapsed }
}

export function useSettings() {
  const theme = ref<Theme>('light')
  const desktopCollapsed = ref(false)
  const message = ref('')
  const busy = ref(true)
  const canRetry = ref(false)
  let pending: Patch = {}
  let disposed = false
  let timer: number | undefined

  watchEffect(() => { document.documentElement.dataset.theme = theme.value })

  function apply(patch: Patch) {
    if (patch.theme !== undefined) theme.value = patch.theme
    if (patch.sidebarCollapsed !== undefined) desktopCollapsed.value = patch.sidebarCollapsed
  }

  // Keep one write in flight and merge newer edits per field. A delayed load
  // or save must not roll back a change made while the bridge was busy.
  async function save() {
    if (busy.value || disposed) return
    busy.value = true
    canRetry.value = false
    message.value = ''
    const patch = pending
    pending = {}
    timer = window.setTimeout(() => {
      message.value = '保存尚未完成，暂时无法确认更改是否已写入。'
    }, 5000)
    try {
      const current = preferences(await SaveSettings(patch))
      if (disposed) return
      if ((patch.theme !== undefined && current.theme !== patch.theme) ||
          (patch.sidebarCollapsed !== undefined && current.sidebarCollapsed !== patch.sidebarCollapsed)) {
        throw new Error('Unexpected settings result')
      }
      message.value = ''
      apply({ ...current, ...pending })
    } catch {
      if (disposed) return
      pending = { ...patch, ...pending }
      message.value = warning
      canRetry.value = true
    } finally {
      window.clearTimeout(timer)
      busy.value = false
      if (!canRetry.value && Object.keys(pending).length) void save()
    }
  }

  async function load() {
    busy.value = true
    canRetry.value = false
    let expired = false
    timer = window.setTimeout(() => {
      expired = true
      readFailed()
    }, 5000)
    try {
      const response = await GetSettings()
      if (disposed || expired) return
      apply({ ...preferences(response), ...pending })
      message.value = response.recovery === 'backup' ? '本地配置不可用，已从备份恢复偏好。'
        : response.recovery === 'defaults' ? '配置和备份均不可用，已使用默认偏好。' : ''
      finishRead()
    } catch {
      if (!disposed && !expired) readFailed()
    }
  }

  function readFailed() {
    message.value = '无法读取偏好，请关闭其他 DevBox 窗口或检查配置目录。工具仍可使用。'
    canRetry.value = true
    finishRead()
  }

  function finishRead() {
    window.clearTimeout(timer)
    busy.value = false
    if (Object.keys(pending).length) void save()
  }

  function change(patch: Patch) {
    apply(patch)
    pending = { ...pending, ...patch }
    void save()
  }

  onMounted(load)
  onBeforeUnmount(() => {
    disposed = true
    window.clearTimeout(timer)
    delete document.documentElement.dataset.theme
  })

  return {
    theme, desktopCollapsed, message, busy, canRetry,
    setTheme: (value: Theme) => change({ theme: value }),
    setCollapsed: (value: boolean) => change({ sidebarCollapsed: value }),
    retry: () => { if (!busy.value) void (Object.keys(pending).length ? save() : load()) },
  }
}
