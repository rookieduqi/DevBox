import { onBeforeUnmount, onMounted, ref, shallowRef, type Component } from 'vue'
import { GetToolCatalog } from '../../wailsjs/go/main/App'
import type { catalog } from '../../wailsjs/go/models'
import { toolCatalog } from '../generated/toolCatalog'
import { toolPages } from './toolPages'

export type Tool = Readonly<Omit<catalog.ToolDescriptor, 'keywords' | 'icon'> & {
  keywords: readonly string[]
  icon: 'braces' | 'clock-3' | 'binary' | 'fingerprint' | 'regex' | 'diff'
}>
type Entry = Tool & { readonly page: Component }
export type CatalogState = 'loading' | 'ready' | 'unavailable'
const snapshot: readonly Tool[] = toolCatalog

// Match every field, including ordered keywords, without depending on JSON object key order.
function matchesSnapshot(value: unknown): boolean {
  if (!Array.isArray(value) || value.length !== snapshot.length) return false
  return snapshot.every((expected, index) => {
    const row: unknown = value[index]
    if (!row || typeof row !== 'object' || Array.isArray(row)) return false
    const fields = Object.entries(expected)
    return Object.keys(row).length === fields.length && fields.every(([key, wanted]) => {
      if (!Object.hasOwn(row, key)) return false
      const actual: unknown = Reflect.get(row, key)
      return Array.isArray(wanted)
        ? Array.isArray(actual) && actual.length === wanted.length && wanted.every((word, i) => actual[i] === word)
        : actual === wanted
    })
  })
}

function availableTools(): Entry[] {
  const entries: Entry[] = []
  for (const tool of snapshot) {
    const page = toolPages.get(tool.id)
    const approvedVersion = tool.since === 'M1' || tool.since === 'V0.1'
    if (tool.enabled && tool.implemented && approvedVersion &&
        tool.supportsM1 === (tool.since === 'M1') &&
        tool.route === tool.id && page) {
      entries.push({ ...tool, page })
    }
  }
  return entries
}

export function useToolNavigation() {
  const tools = shallowRef<readonly Entry[]>([])
  const activeTool = shallowRef<Entry | null>(null)
  const state = ref<CatalogState>('loading')
  const rejected = ref(false)
  let timeout: number | undefined
  let disposed = false

  onMounted(async () => {
    timeout = window.setTimeout(() => { state.value = 'unavailable' }, 5000)
    try {
      const response = await GetToolCatalog()
      if (disposed || state.value !== 'loading') return
      if (!matchesSnapshot(response)) {
        state.value = 'unavailable'
        return
      }
      tools.value = availableTools()
      state.value = 'ready'
    } catch {
      if (!disposed) state.value = 'unavailable'
    } finally {
      window.clearTimeout(timeout)
    }
  })
  onBeforeUnmount(() => {
    disposed = true
    window.clearTimeout(timeout)
  })

  // Memory-only routes: exact match, no coercion, decoding, history or external navigation.
  const navigate = (route: unknown) => {
    const target = tools.value.find(tool => tool.route === route)
    activeTool.value = target ?? null
    rejected.value = !target && route !== 'home'
  }

  return { tools, activeTool, state, rejected, navigate }
}
