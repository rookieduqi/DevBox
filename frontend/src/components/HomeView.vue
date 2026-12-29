<script setup lang="ts">
import EmptyState from './EmptyState.vue'
import LoadingState from './LoadingState.vue'
import ErrorState from './ErrorState.vue'
import ToolCards from './ToolCards.vue'
import type { Tool, CatalogState } from '../tools/useToolNavigation'

defineProps<{ tools: readonly Tool[]; state: CatalogState; rejected: boolean; favorites: readonly string[]; disabled: boolean; recent: readonly Tool[] }>()
defineEmits<{ navigate: [route: string]; favorite: [id: string]; clear: [] }>()
</script>

<template>
  <section class="home-view" aria-labelledby="home-title">
    <header class="home-heading">
      <p class="eyebrow">DevBox</p>
      <h1 id="home-title">工作区</h1>
      <p class="home-description">本地优先的开发工具箱。</p>
    </header>
    <p v-if="rejected" role="alert" class="error-state">暂时无法打开该工具，已返回首页。</p>
    <LoadingState v-if="state === 'loading'" label="正在读取工具目录…" />
    <ErrorState v-else-if="state === 'unavailable'" title="工具目录不可用" description="请重新启动 DevBox 后再试。" />
    <EmptyState v-else-if="!tools.length"
      title="当前没有可用工具"
      description="工具将在通过对应任务验收后启用。"
    />
    <ToolCards v-else :tools="tools" :favorites="favorites" :disabled="disabled"
      @navigate="$emit('navigate', $event)" @favorite="$emit('favorite', $event)" />
    <section v-if="tools.length" class="home-recent" aria-label="最近使用">
      <div class="collection-heading"><h2>最近使用</h2>
        <button v-if="recent.length" class="text-action" type="button" @click="$emit('clear')">清空记录</button>
      </div>
      <p v-if="!recent.length">本次会话还没有打开过工具。</p>
      <button v-for="tool in recent" :key="tool.id" class="recent-link" type="button" @click="$emit('navigate', tool.route)">{{ tool.name }}</button>
    </section>
  </section>
</template>
