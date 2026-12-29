<script setup lang="ts">
import { ref } from 'vue'
import { collectionNames, type Collection } from '../tools/useLibrary'
import AppIcon from './AppIcon.vue'
import type { Tool } from '../tools/useToolNavigation'

defineProps<{
  collapsed: boolean
  drawerOpen: boolean
  narrowWindow: boolean
  tools: readonly Tool[]
  activeId?: string
}>()
const emit = defineEmits<{ toggle: []; navigate: [route: string]; settings: []; collection: [value: Collection] }>()
const root = ref<HTMLElement | null>(null)
const toggleButton = ref<HTMLButtonElement | null>(null)
const focusToggle = () => toggleButton.value?.focus()
const containsFocus = () => root.value?.contains(document.activeElement)

const trapTab = (event: KeyboardEvent) => {
  if (!root.value) return
  const controls = Array.from(root.value.querySelectorAll<HTMLElement>(
    'button, a[href], input, select, textarea, [tabindex]'
  )).filter((control) =>
    control.tabIndex >= 0 && !control.matches(':disabled, input[type="hidden"]') &&
    !control.closest('[hidden], [inert], [aria-hidden="true"]') &&
    (control.checkVisibility?.({ visibilityProperty: true }) ?? true)
  )
  const first = controls[0]
  const last = controls[controls.length - 1]
  if (!controls.length || !controls.includes(document.activeElement as HTMLElement) ||
      document.activeElement === (event.shiftKey ? first : last)) {
    event.preventDefault()
    const target = event.shiftKey ? last : first
    target?.focus()
  }
}
defineExpose({ focusToggle, containsFocus, trapTab })
</script>

<template>
  <aside
    ref="root"
    id="devbox-sidebar"
    class="sidebar"
    :class="{ 'is-drawer-open': drawerOpen }"
    aria-label="主导航"
    :aria-modal="narrowWindow && drawerOpen ? 'true' : undefined"
    :role="narrowWindow ? 'dialog' : 'navigation'"
    :inert="narrowWindow && !drawerOpen ? true : undefined"
  >
    <div class="sidebar-brand">
      <span class="brand-mark" aria-hidden="true">D</span>
      <span class="brand-name">DevBox</span>
    </div>
    <button
      ref="toggleButton"
      class="icon-button sidebar-toggle"
      type="button"
      :aria-label="narrowWindow ? (drawerOpen ? '关闭导航栏' : '打开导航栏') : (collapsed ? '展开导航栏' : '折叠导航栏')"
      :title="narrowWindow ? (drawerOpen ? '关闭导航栏' : '打开导航栏') : (collapsed ? '展开导航栏' : '折叠导航栏')"
      :aria-expanded="narrowWindow ? drawerOpen : !collapsed"
      aria-controls="devbox-sidebar"
      @click="emit('toggle')"
    >
      <AppIcon :name="narrowWindow && drawerOpen ? 'x' : 'menu'" />
    </button>
    <nav class="sidebar-nav" aria-label="工作区导航">
      <button class="nav-item" :class="{ 'is-active': !activeId }" type="button" aria-label="首页" title="首页"
        :aria-current="!activeId ? 'page' : undefined" @click="emit('navigate', 'home')">
        <AppIcon class="nav-icon" name="house" :size="18" />
        <span class="nav-label">首页</span>
      </button>
      <button v-for="(label, key) in collectionNames" :key="key" class="nav-item collection-link"
        type="button" :aria-label="label" :title="label" :class="{ 'is-active': activeId === key }"
        :aria-current="activeId === key ? 'page' : undefined" @click="emit('collection', key)">
        <AppIcon class="nav-icon" :name="key === 'favorites' ? 'star' : 'history'" />
        <span class="nav-label">{{ label }}</span>
      </button>
      <button v-for="tool in tools" :key="tool.id" class="nav-item" type="button"
        :class="{ 'is-active': activeId === tool.id }" :aria-current="activeId === tool.id ? 'page' : undefined"
        :aria-label="tool.name" :title="tool.name" @click="emit('navigate', tool.route)">
        <AppIcon class="nav-icon" :name="tool.icon" :size="18" />
        <span class="nav-label">{{ tool.name }}</span>
      </button>
    </nav>
    <button type="button" class="nav-item settings-link" aria-label="设置" title="设置 (Ctrl+,)"
      :class="{ 'is-active': activeId === 'settings' }"
      :aria-current="activeId === 'settings' ? 'page' : undefined" @click="emit('settings')">
      <AppIcon class="nav-icon" name="settings" />
      <span class="nav-label">设置</span>
    </button>
    <div class="sidebar-footer">
      <span class="offline-dot" aria-hidden="true" />
      <span class="nav-label">本地离线</span>
    </div>
  </aside>
</template>
