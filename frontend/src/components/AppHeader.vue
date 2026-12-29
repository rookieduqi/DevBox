<script setup lang="ts">
import { ref } from 'vue'
import FavoriteButton from './FavoriteButton.vue'
import AppIcon from './AppIcon.vue'

defineProps<{ collapsed: boolean; narrowWindow: boolean; drawerOpen: boolean; currentName?: string; dark: boolean; toolName?: string; favorite: boolean; favoriteDisabled: boolean }>()
defineEmits<{ toggleSidebar: []; toggleTheme: []; search: []; favorite: [] }>()
const platform = navigator.platform
const toggleButton = ref<HTMLButtonElement | null>(null)
const focusToggle = () => toggleButton.value?.focus()
defineExpose({ focusToggle })
</script>

<template>
  <header class="app-header">
    <button
      ref="toggleButton"
      class="icon-button header-toggle"
      type="button"
      aria-label="切换导航栏"
      title="切换导航栏"
      aria-controls="devbox-sidebar"
      :aria-expanded="narrowWindow ? drawerOpen : !collapsed"
      @click="$emit('toggleSidebar')"
    >
      <AppIcon name="menu" />
    </button>
    <div class="breadcrumb" aria-label="当前位置">
      <span class="breadcrumb-muted">工作区</span>
      <span aria-hidden="true">/</span>
      <strong>{{ currentName ?? '首页' }}</strong>
    </div>
    <FavoriteButton v-if="toolName" :name="toolName" :selected="favorite" :disabled="favoriteDisabled" @click="$emit('favorite')" />
    <button class="search-launch" type="button" aria-label="搜索工具和操作" title="搜索工具和操作 (Ctrl/Cmd+K)"
      aria-haspopup="dialog" @click="$emit('search')">
      <AppIcon name="search" :size="16" /><span>搜索工具和操作</span><kbd>{{ /Mac/i.test(platform) ? '⌘ K' : 'Ctrl K' }}</kbd>
    </button>
    <div class="header-status" role="status">
      <span class="offline-dot" aria-hidden="true" />
      <span>离线运行</span>
    </div>
    <button class="icon-button theme-toggle" type="button" @click="$emit('toggleTheme')"
      :title="dark ? '切换到浅色主题' : '切换到深色主题'" :aria-label="dark ? '切换到浅色主题' : '切换到深色主题'">
      <AppIcon :name="dark ? 'sun' : 'moon'" />
    </button>
  </header>
</template>
