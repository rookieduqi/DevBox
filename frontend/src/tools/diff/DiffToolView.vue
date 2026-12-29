<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import AppIcon from '../../components/AppIcon.vue'
import SplitEditor from '../../components/editor/SplitEditor.vue'
import type { LineMark } from '../../components/editor/comparison'
import type { InputSummary } from './limits'
import { useDiff } from './useDiff'

const { left, right, result, status, error, run, edit, swap, cancel, clear } = useDiff()
const editor = ref<InstanceType<typeof SplitEditor>>()
const index = ref(0)
const names = { added: '新增', removed: '删除', modified: '修改' }
const current = computed(() => result.value?.changes[index.value])
const summary = computed(() => {
  const counts = { added: 0, removed: 0, modified: 0 }
  const before: LineMark[] = [], after: LineMark[] = []
  for (const row of result.value?.changes ?? []) {
    counts[row.kind]++
    if (row.left !== null) before.push({ line: row.left, kind: row.kind })
    if (row.right !== null) after.push({ line: row.right, kind: row.kind })
  }
  return { counts, before, after }
})

function endings(info: InputSummary) {
  const label = info.ending === 'mixed' ? '混合换行' : info.ending === 'none' ? '无换行' : info.ending
  return label + (info.final ? ' · 有末尾换行' : ' · 无末尾换行')
}

const endingNote = computed(() => {
  const r = result.value
  if (!r) return ''
  const notes: string[] = []
  if (r.firstEnding) {
    notes.push('换行风格不同（' + r.endingChanges + ' 处，首处左 ' + r.firstEnding.left + ' / 右 ' + r.firstEnding.right + ' 行）')
  }
  if (r.left.final !== r.right.final) notes.push((r.left.final ? '右侧' : '左侧') + '缺少末尾换行')
  return notes.join('。')
})

function locate(delta: number) {
  const count = result.value?.changes.length ?? 0
  if (!count) return
  index.value = (index.value + delta + count) % count
  const row = current.value
  if (row) editor.value?.scrollToLines(row.left, row.right)
}
watch(result, async value => {
  index.value = 0
  if (!value) return
  await nextTick()
  if (value !== result.value) return
  if (value.changes.length) locate(0)
  else if (value.firstEnding) editor.value?.scrollToLines(value.firstEnding.left, value.firstEnding.right)
})
function clearAll() {
  editor.value?.clearBoth()
  clear()
  editor.value?.focusInput()
}
function shortcut(event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 ||
      event.shiftKey || event.altKey) return
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    if (status.value !== 'running') run()
  } else if (event.key === 'Escape' && status.value === 'running') {
    event.preventDefault()
    cancel()
  }
}
</script>

<template>
  <section class="diff-tool" aria-labelledby="diff-title" @keydown="shortcut">
    <header>
      <h1 id="diff-title">文本差异</h1>
      <span>每侧 256 KiB · 5000 行</span>
    </header>
    <div class="diff-actions" role="group" aria-label="比较操作">
      <button v-if="status === 'running'" type="button" class="command diff-cancel" title="取消比较 (Esc)" @click="cancel">
        <AppIcon name="x" :size="16" />取消
      </button>
      <button v-else type="button" class="command diff-run" title="比较 (Ctrl + Enter)" @click="run">
        <AppIcon name="git-compare-arrows" :size="16" />比较
      </button>
      <button type="button" class="command diff-swap" title="交换左右文本" @click="swap">
        <AppIcon name="arrow-right-left" :size="16" />交换
      </button>
      <button type="button" class="command diff-clear" title="清空两侧文本" @click="clearAll">
        <AppIcon name="trash" :size="16" />清空
      </button>
      <div v-if="result && current" class="diff-navigation">
        <span aria-live="polite">{{ names[current.kind] }} ·
          <template v-if="current.left !== null">左 {{ current.left }} 行 </template>
          <template v-if="current.right !== null">右 {{ current.right }} 行</template>
        </span>
        <button type="button" class="icon-button diff-prev" title="上一处差异" aria-label="上一处差异" @click="locate(-1)">
          <AppIcon name="chevron-up" />
        </button>
        <span>{{ index + 1 }} / {{ result.changes.length }}</span>
        <button type="button" class="icon-button diff-next" title="下一处差异" aria-label="下一处差异" @click="locate(1)">
          <AppIcon name="chevron-down" />
        </button>
      </div>
    </div>
    <SplitEditor ref="editor" compare :show-operation="false" :operation-status="status"
      :input-value="left" :output-value="right" input-title="原文" output-title="对比文本"
      :left-marks="summary.before" :right-marks="summary.after"
      @update:input-value="edit('left', $event)" @update:output-value="edit('right', $event)"
      @clear-input="edit('left', '')" @clear-output="edit('right', '')" />
    <div class="diff-status" role="status" :data-status="status">
      <template v-if="result">
        <div v-if="result.changes.length" class="diff-counts">
          <span>+ 新增 {{ summary.counts.added }}</span>
          <span>− 删除 {{ summary.counts.removed }}</span>
          <span>修改 {{ summary.counts.modified }}</span>
        </div>
        <strong v-else>{{ endingNote ? '仅换行不同' : '无差异' }}</strong>
        <div class="diff-endings">
          <span>左侧 {{ endings(result.left) }}</span><span>右侧 {{ endings(result.right) }}</span>
          <strong v-if="endingNote">{{ endingNote }}</strong>
        </div>
      </template>
      <span v-else-if="status === 'error'">{{ error }}</span>
      <span v-else-if="status === 'running'">正在比较…</span>
      <span v-else-if="status === 'cancelled'">已取消比较</span>
      <span v-else>尚未比较</span>
    </div>
  </section>
</template>

<style scoped>
.diff-tool {
  display: flex; flex-direction: column; min-width: 0; height: 100%;
  padding: 22px 24px 12px; gap: 14px; font-size: 13px;
}
header, .diff-actions, .diff-status, .diff-counts, .diff-endings, .diff-navigation {
  display: flex; align-items: center; flex-wrap: wrap; gap: 8px 14px;
}
h1 { margin: 0; color: var(--color-text); }
header { justify-content: space-between; color: var(--color-text-muted); font-size: 12px; }
.diff-tool .split-editor { flex: 1; height: auto; }
.diff-actions { gap: 8px; }
.command {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  height: 34px; padding: 0 14px; color: var(--color-text); background: var(--color-page);
  border: 1px solid var(--color-border); border-radius: var(--radius); cursor: pointer;
}
.command:hover { background: var(--color-surface); }
.diff-run { color: white; background: var(--color-primary); border-color: var(--color-primary); }
.diff-run:hover { background: var(--color-primary-hover); }
.diff-cancel { color: var(--color-danger); border-color: currentColor; }
.diff-navigation { margin-left: auto; gap: 4px; font-variant-numeric: tabular-nums; }
.diff-navigation span:first-child { padding-right: 6px; color: var(--color-text-muted); }
.diff-status { min-height: 26px; font-variant-numeric: tabular-nums; color: var(--color-text-muted); }
.diff-status > strong, .diff-counts span:first-child { color: var(--color-accent); }
.diff-status[data-status=error], .diff-counts span:nth-child(2) { color: var(--color-danger); }
.diff-counts { color: var(--code-key); font-weight: 600; }
.diff-endings { margin-left: auto; font-size: 12px; }
.diff-endings strong { color: var(--code-number); }
@media (max-width: 760px) {
  .diff-tool { padding: 14px 16px; gap: 10px; }
  .command { padding: 0 9px; }
  .diff-endings { margin-left: 0; }
}
</style>
