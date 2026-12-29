import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { GetFavoriteToolIds, SetFavorite } from '../../wailsjs/go/main/App'
import type { Tool } from './useToolNavigation'

export type Collection = 'favorites' | 'recent'
export const collectionNames = { favorites: '我的收藏', recent: '最近使用' } as const

export function useLibrary(tools: Readonly<Ref<readonly Tool[]>>) {
  const favorites = ref<string[]>([])
  const recent = ref<string[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref('')
  let disposed = false
  let pending: { id: string; selected: boolean } | undefined
  function resolveIds(ids: string[]) {
    return ids.flatMap(id => tools.value.find(tool => tool.id === id) ?? [])
  }
  const favoriteTools = computed(() => resolveIds(favorites.value))
  const recentTools = computed(() => resolveIds(recent.value))

  async function sync() {
    if (loading.value || disposed) return
    loading.value = true
    error.value = ''
    const request = pending
    try {
      const ids = request ? await SetFavorite(request.id, request.selected) : await GetFavoriteToolIds()
      if (disposed) return
      if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string') ||
          new Set(ids).size !== ids.length || (request && ids.includes(request.id) !== request.selected)) {
        throw new Error('Invalid favorites response')
      }
      favorites.value = ids
      loaded.value = true
      pending = undefined
    } catch {
      if (!disposed) error.value = request ? '收藏更改未能确认，请重试。' : '暂时无法读取收藏，请重试。'
    } finally {
      loading.value = false
    }
  }
  function toggleFavorite(id: string) {
    if (!loaded.value || loading.value || !tools.value.some(tool => tool.id === id)) return
    pending = { id, selected: !favorites.value.includes(id) }
    return sync()
  }
  function recordOpened(tool: Tool) {
    recent.value = [tool.id, ...recent.value.filter(id => id !== tool.id)]
  }
  onMounted(sync)
  onBeforeUnmount(() => { disposed = true })
  return { favorites, favoriteTools, recentTools, recordOpened, clearRecent: () => { recent.value = [] },
    toggleFavorite, retryFavorites: sync, favoriteError: error, favoriteLoaded: loaded,
    favoriteDisabled: computed(() => loading.value || !loaded.value) }
}
