<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../../components/AppIcon.vue'
import SplitEditor from '../../components/editor/SplitEditor.vue'
import { codecModes, useCodec } from './useCodec'

const editor = ref<InstanceType<typeof SplitEditor>>()
const { mode, input, edit, changeMode, run, reset, feedback, code, status, result } = useCodec()
</script>

<template>
  <section class="codec-tool" aria-label="Base64 和 URL 工具">
    <header class="codec-heading">
      <div>
        <h1>Base64 / URL</h1>
        <p>处理 UTF-8 文本和单个 URL 组件，不解析整条 URL。</p>
      </div>
      <span>原文 1 MiB · 编码串 4 MiB</span>
    </header>
    <div class="codec-actions" role="group" aria-label="编码操作">
      <label class="codec-mode">模式
        <select :value="mode" aria-label="编码模式" @change="changeMode(($event.target as HTMLSelectElement).value as typeof mode)">
          <option v-for="entry in codecModes" :key="entry.value" :value="entry.value">{{ entry.label }}</option>
        </select>
      </label>
      <button type="button" class="codec-run" :disabled="status === 'running'" @click="run">
        <AppIcon name="check" :size="16" />执行
      </button>
      <button type="button" class="codec-clear" @click="editor?.clearInput()">
        <AppIcon name="trash" :size="16" />清空
      </button>
    </div>
    <SplitEditor ref="editor" :input-value="input" :output-value="result" :operation-status="status"
      :show-operation="false" @update:input-value="edit" @clear-input="reset" @clear-output="reset" />
    <div class="codec-feedback" role="status" :data-status="status" :data-code="code">
      <AppIcon v-if="status === 'success'" name="check" :size="16" />
      <span>{{ feedback }}</span>
    </div>
  </section>
</template>

<style scoped>
.codec-tool { height: 100%; min-width: 0; padding: 22px 24px 8px; display: flex; flex-direction: column; gap: 14px; }
.codec-tool .split-editor { flex: 1; height: auto; }
.codec-heading, .codec-actions, .codec-feedback { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 13px; }
.codec-heading { justify-content: space-between; color: var(--color-text-muted); }
.codec-heading h1 { color: var(--color-text); margin-bottom: 4px; }
.codec-heading p { margin: 0; line-height: 1.6; }
.codec-heading span { font-size: 12px; }
.codec-mode { display: inline-flex; align-items: center; gap: 6px; color: var(--color-text-muted); }
.codec-mode select, .codec-actions button { height: 34px; border: 1px solid var(--color-border); border-radius: var(--radius); background: var(--color-page); color: var(--color-text); padding: 0 10px; }
.codec-actions button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer; }
.codec-actions button:hover { background: var(--color-surface); }
.codec-actions .codec-run { background: var(--color-primary); border-color: var(--color-primary); color: white; }
.codec-actions .codec-run:hover { background: var(--color-primary-hover); }
.codec-actions .codec-clear { margin-left: auto; color: var(--color-text-muted); }
.codec-actions button:disabled { cursor: default; opacity: .55; }
.codec-feedback { min-height: 26px; color: var(--color-text-muted); }
.codec-feedback[data-status="success"] { color: var(--color-accent); }
.codec-feedback[data-status="error"] { color: var(--color-danger); }
@media (max-width: 760px) {
  .codec-tool { padding: 14px 16px 8px; gap: 10px; }
  .codec-actions button { padding: 0 9px; }
}
</style>
