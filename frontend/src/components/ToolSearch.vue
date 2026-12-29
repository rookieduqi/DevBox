<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import type { Tool } from '../tools/useToolNavigation'
import AppIcon from './AppIcon.vue'

const props = defineProps<{ tools: readonly Tool[]; dark: boolean }>()
const emit = defineEmits<{ dismiss: []; navigate: [route: string]; theme: [] }>()
const dialog = ref<HTMLDialogElement>()
const input = ref<HTMLInputElement>()
const query = ref('')
const selected = ref(0)
const rows = computed(() => {
  const needle = query.value.trim().toLowerCase()
  const matches = (fields: readonly string[]) => fields.some(field => field.toLowerCase().includes(needle))
  const tools = props.tools.filter(tool => matches([tool.name, tool.englishAlias, ...tool.keywords]))
    .map(tool => ({ id: tool.id, title: tool.name, detail: tool.englishAlias, icon: tool.icon, action: false }))
  const title = props.dark ? '切换到浅色主题' : '切换到深色主题'
  return [...tools, ...(matches([title, '切换主题', 'theme', props.dark ? 'light' : 'dark'])
    ? [{ id: 'theme', title, detail: '外观', icon: props.dark ? 'sun' as const : 'moon' as const, action: true }] : [])]
})
watch(rows, () => { selected.value = 0 }, { flush: 'sync' })
const choose = (index: number) => {
  const row = rows.value[index]
  if (!row) return
  if (row.action) emit('theme')
  else emit('navigate', row.id)
}
function keydown(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('dismiss')
  } else if (event.key === 'Enter' && event.target === input.value) {
    event.preventDefault()
    choose(selected.value)
  } else if (rows.value.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    event.preventDefault()
    selected.value = (selected.value + (event.key === 'ArrowDown' ? 1 : -1) + rows.value.length) % rows.value.length
    void nextTick(() => dialog.value?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }))
  }
}
onMounted(() => { dialog.value?.showModal(); input.value?.focus() })
</script>

<template>
  <dialog ref="dialog" class="search-dialog" aria-label="搜索工具和操作" @keydown.stop="keydown"
    @cancel.prevent @click="($event.target === dialog) && $emit('dismiss')">
    <section class="search-body">
      <div class="search-field">
        <AppIcon name="search" />
        <input ref="input" v-model="query" role="combobox" aria-label="搜索工具和操作" aria-autocomplete="list"
          aria-controls="tool-search-results" aria-expanded="true" :aria-activedescendant="rows.length ? 'choice-' + selected : undefined"
          placeholder="搜索工具或操作…" autocomplete="off" spellcheck="false" />
        <button type="button" class="icon-button" aria-label="关闭搜索" @click="$emit('dismiss')"><AppIcon name="x" /></button>
      </div>
      <div id="tool-search-results" role="listbox" aria-label="匹配结果">
        <div v-for="(row,i) in rows" :id="'choice-' + i" :key="row.id" role="option" :aria-selected="selected === i"
          @pointermove="selected = i" @mousedown.prevent @click="choose(i)">
          <AppIcon :name="row.icon" /><span>{{ row.title }}</span><small>{{ row.detail }}</small>
        </div>
      </div>
      <p v-if="!rows.length" role="status">没有匹配的工具或操作</p>
      <footer>↑ ↓ 选择　 Enter 打开　 Esc 关闭</footer>
    </section>
  </dialog>
</template>
