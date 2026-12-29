<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import AppHeader from './components/AppHeader.vue'
import AppSidebar from './components/AppSidebar.vue'
import AppStatusBar from './components/AppStatusBar.vue'
import HomeView from './components/HomeView.vue'
import ToolSearch from './components/ToolSearch.vue'
import ToolCards from './components/ToolCards.vue'
import { collectionNames, useLibrary, type Collection } from './tools/useLibrary'
import SettingsView from './components/SettingsView.vue'
import { useSettings } from './composables/useSettings'
import { useToolNavigation } from './tools/useToolNavigation'

const { tools, activeTool, state, rejected, navigate } = useToolNavigation()
const sidebar = ref<InstanceType<typeof AppSidebar> | null>(null)
const header = ref<InstanceType<typeof AppHeader> | null>(null)
const main = ref<HTMLElement | null>(null)
const isNarrow = () => window.matchMedia('(max-width: 760px)').matches
const narrowWindow = ref(isNarrow())
const { theme, desktopCollapsed, message, busy, canRetry, setTheme, setCollapsed, retry } = useSettings()
const page = ref<Collection | 'settings' | null>(null)
const { favorites, favoriteTools, recentTools, recordOpened, clearRecent, toggleFavorite, retryFavorites,
  favoriteError, favoriteDisabled, favoriteLoaded } = useLibrary(tools)
const collection = computed(() => page.value === 'favorites' || page.value === 'recent' ? page.value : null)
const currentName = computed(() => collection.value ? collectionNames[collection.value]
  : page.value === 'settings' ? '设置' : activeTool.value?.name)
const collectionTools = computed(() => collection.value === 'favorites' ? favoriteTools.value : recentTools.value)
async function toggleCollectionFavorite(id: string) {
  const origin = document.activeElement
  await toggleFavorite(id)
  await nextTick()
  if (page.value === 'favorites' && origin && !origin.isConnected && document.activeElement === document.body) {
    const next = main.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')
    next?.focus()
  }
}
const searchOpen = ref(false)
let searchOrigin: HTMLElement | null = null
const collapsed = computed(() => !narrowWindow.value && desktopCollapsed.value)
const drawerOpen = ref(false)

const updateViewport = async () => {
  const narrow = isNarrow()
  if (narrow === narrowWindow.value) return

  // Inspect focus before changing visibility or applying inert.
  const active = document.activeElement
  const losingFocus = narrow
    ? sidebar.value?.containsFocus()
    : active?.matches('.header-toggle, .drawer-backdrop') || (drawerOpen.value && active === document.body)
  narrowWindow.value = narrow
  drawerOpen.value = false
  if (!losingFocus) return

  await nextTick()
  if (narrow !== narrowWindow.value || drawerOpen.value) return
  if (document.activeElement !== active && document.activeElement !== document.body) return
  if (narrow) header.value?.focusToggle()
  else sidebar.value?.focusToggle()
}

const closeDrawer = async () => {
  if (!drawerOpen.value) return
  drawerOpen.value = false
  await nextTick()
  if (narrowWindow.value && !drawerOpen.value) header.value?.focusToggle()
}

const openRoute = async (route: unknown) => {
  page.value = null
  const previous = activeTool.value
  const fromMain = main.value?.contains(document.activeElement)
  navigate(route)
  if (activeTool.value) recordOpened(activeTool.value)
  if (drawerOpen.value) return closeDrawer()
  if (fromMain && previous !== activeTool.value) {
    await nextTick()
    main.value?.focus()
  }
}

const openPage = async (value: Collection | 'settings') => {
  navigate('home')
  page.value = value
  if (drawerOpen.value) return closeDrawer()
  await nextTick()
  main.value?.focus()
}

async function openSearch() {
  if (searchOpen.value) return
  if (drawerOpen.value) await closeDrawer()
  searchOrigin = document.activeElement instanceof HTMLElement ? document.activeElement : null
  searchOpen.value = true
}

async function closeSearch(route?: string) {
  searchOpen.value = false
  await nextTick()
  if (route !== undefined) {
    await openRoute(route)
    main.value?.focus()
  } else if (searchOrigin?.isConnected && searchOrigin.checkVisibility?.() !== false) {
    searchOrigin.focus()
  } else {
    header.value?.focusToggle()
  }
  searchOrigin = null
}

const toggleSidebar = async () => {
  if (!narrowWindow.value) {
    setCollapsed(!desktopCollapsed.value)
    return
  }
  if (drawerOpen.value) return closeDrawer()
  drawerOpen.value = true
  await nextTick()
  if (drawerOpen.value) sidebar.value?.focusToggle()
}

const isEditableTarget = (event: KeyboardEvent) => event.composedPath().some((target) =>
  target instanceof HTMLElement && (target.isContentEditable ||
    target.matches('input, textarea, select, [role="textbox"], [contenteditable]:not([contenteditable="false"])'))
)

const handleGlobalKeydown = (event: KeyboardEvent) => {
  if (searchOpen.value || event.defaultPrevented || event.isComposing || event.keyCode === 229) return
  if (event.key === 'Tab' && drawerOpen.value) {
    sidebar.value?.trapTab(event)
    return
  }
  if (event.repeat) return
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    void openSearch()
    return
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === ',') {
    event.preventDefault()
    void openPage('settings')
    return
  }
  if (event.key === 'Escape' && drawerOpen.value) {
    event.preventDefault()
    void closeDrawer()
    return
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey &&
      event.key.toLowerCase() === 'b' && !isEditableTarget(event)) {
    event.preventDefault()
    void toggleSidebar()
  }
}

onMounted(() => {
  window.addEventListener('resize', updateViewport)
  window.addEventListener('keydown', handleGlobalKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport)
  window.removeEventListener('keydown', handleGlobalKeydown)
})
</script>

<template>
  <div class="app-shell" :class="{ 'is-collapsed': collapsed, 'is-narrow': narrowWindow }">
    <AppSidebar
      ref="sidebar"
      :tools="tools"
      :active-id="page ?? activeTool?.id"
      :collapsed="collapsed"
      :drawer-open="drawerOpen"
      :narrow-window="narrowWindow"
      @toggle="toggleSidebar"
      @navigate="openRoute"
      @settings="openPage('settings')" @collection="openPage"
    />
    <div
      v-if="drawerOpen"
      class="drawer-backdrop"
      aria-hidden="true"
      @mousedown.prevent
      @click="closeDrawer"
    />
    <section class="workspace" aria-label="DevBox 工作区" :inert="drawerOpen || undefined">
      <AppHeader ref="header" :collapsed="collapsed" :narrow-window="narrowWindow" :drawer-open="drawerOpen"
        :current-name="currentName" :tool-name="activeTool?.name" :favorite="favorites.includes(activeTool?.id ?? '')"
        :favorite-disabled="favoriteDisabled" @favorite="activeTool && toggleFavorite(activeTool.id)" @search="openSearch" @toggle-sidebar="toggleSidebar"
        :dark="theme === 'dark'" @toggle-theme="setTheme(theme === 'dark' ? 'light' : 'dark')" />
      <div class="preferences-notice" role="status">
        <template v-if="message">
          <span>{{ message }}</span>
          <button v-if="canRetry" type="button" @click="retry">重试</button>
        </template>
        <template v-if="favoriteError">
          <span>{{ favoriteError }}</span>
          <button type="button" aria-label="重试收藏" @click="retryFavorites">重试收藏</button>
        </template>
      </div>
      <main ref="main" class="workspace-main" tabindex="-1">
        <SettingsView v-if="page === 'settings'" :recent-count="recentTools.length" :favorite-loaded="favoriteLoaded"
          :favorite-count="favoriteTools.length" @favorites="openPage('favorites')" @clear="clearRecent" :theme="theme" :collapsed="desktopCollapsed" :busy="busy"
          :message="message" @theme="setTheme" @collapse="setCollapsed" />
        <section v-else-if="collection" class="home-view" :aria-label="collectionNames[collection]">
          <header class="collection-heading"><h1>{{ collectionNames[collection] }}</h1>
            <button v-if="collection === 'recent' && recentTools.length" type="button" class="text-action" @click="clearRecent">清空记录</button>
          </header>
          <ToolCards v-if="collectionTools.length" :tools="collectionTools" :favorites="favorites" :disabled="favoriteDisabled"
            @favorite="toggleCollectionFavorite" @navigate="openRoute" />
          <p v-else-if="state !== 'ready'" role="status">{{ state === 'loading' ? '正在读取工具目录…' : '工具目录不可用。' }}</p>
          <p v-else-if="collection === 'favorites' && !favoriteLoaded" role="status">{{ favoriteError || '正在读取收藏…' }}</p>
          <div v-else class="collection-empty">
            <h2>{{ collection === 'favorites' ? '还没有收藏工具' : '本次会话还没有使用记录' }}</h2>
            <p>{{ collection === 'favorites' ? '点击工具旁的星标，即可在这里找到它。' : '打开过的工具会按最近使用顺序显示在这里。' }}</p>
            <button class="text-action" type="button" @click="openRoute('home'); main?.focus()">返回首页</button>
          </div>
        </section>
        <component v-else-if="activeTool" :is="activeTool.page" :key="activeTool.id" />
        <HomeView v-else :favorites="favorites" :disabled="favoriteDisabled" :recent="recentTools" @clear="clearRecent" @favorite="toggleFavorite" :tools="tools" :state="state" :rejected="rejected" @navigate="openRoute" />
      </main>
      <AppStatusBar />
    </section>
    <ToolSearch v-if="searchOpen" :tools="tools" :dark="theme === 'dark'" @dismiss="closeSearch()" @navigate="closeSearch"
      @theme="setTheme(theme === 'dark' ? 'light' : 'dark'); closeSearch()" />
  </div>
</template>
