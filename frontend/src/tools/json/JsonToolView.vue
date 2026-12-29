<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../../components/AppIcon.vue'
import SplitEditor from '../../components/editor/SplitEditor.vue'
import { useJson } from './useJson'

const editor = ref<InstanceType<typeof SplitEditor>>()
const { input, edit, run, reset, cancel, feedback, code, offset, status, result } = useJson()
function shortcut(event: KeyboardEvent) {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey &&
      !event.isComposing && !event.repeat && !event.defaultPrevented) {
    event.preventDefault()
    void run('format')
  }
}
</script>

<template>
  <section class="json-tool" aria-label="JSON 工具" @keydown="shortcut">
    <header class="json-heading">
      <div>
        <h1>JSON 工具</h1>
        <p>格式化、压缩或校验 JSON，保留原始数值、键顺序和转义。</p>
      </div>
      <span>缩进 2 空格 · 输入和输出各 4 MiB · 最多 256 层</span>
    </header>
    <div class="json-actions" role="group" aria-label="JSON 操作">
      <button type="button" class="json-format" title="格式化 (Ctrl + Enter)" :disabled="status === 'running'" @click="run('format')">
        <AppIcon name="format" :size="16" />格式化
      </button>
      <button type="button" class="json-minify" :disabled="status === 'running'" @click="run('minify')">
        <AppIcon name="minify" :size="16" />压缩
      </button>
      <button type="button" class="json-validate" :disabled="status === 'running'" @click="run('validate')">
        <AppIcon name="check" :size="16" />校验
      </button>
      <button v-if="status === 'running' || status === 'cancelling'" type="button" class="json-cancel"
        :disabled="status === 'cancelling'" @click="cancel"><AppIcon name="x" :size="16" />取消</button>
      <button type="button" class="json-clear" @click="editor?.clearInput()">
        <AppIcon name="trash" :size="16" />清空
      </button>
    </div>
    <SplitEditor ref="editor" language="json" :input-value="input" :output-value="result"
      :operation-status="status" :show-operation="false"
      @update:input-value="edit" @clear-input="reset" @clear-output="reset" />
    <div class="json-feedback" role="status" :data-status="status" :data-code="code">
      <AppIcon v-if="status === 'success'" name="check" :size="16" />
      <span>{{ feedback }}</span>
      <button v-if="offset !== undefined" type="button" class="locate" @click="editor?.locate(offset)">定位错误</button>
    </div>
  </section>
</template>

<style scoped>
.json-tool {
  height: 100%; min-width: 0; padding: 22px 24px 8px;
  display: flex; flex-direction: column; gap: 14px;
}
.json-tool .split-editor { flex: 1; height: auto; }
.json-heading, .json-actions, .json-feedback {
  display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 13px;
}
.json-heading { justify-content: space-between; color: var(--color-text-muted); }
.json-heading h1 { color: var(--color-text); margin-bottom: 4px; }
.json-heading p { margin: 0; line-height: 1.6; }
.json-heading span { font-size: 12px; }
.json-actions button, .locate {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  border: 1px solid var(--color-border); border-radius: var(--radius);
  background: var(--color-page); color: var(--color-text); cursor: pointer; padding: 0 14px; height: 34px;
}
.json-actions button:hover { background: var(--color-surface); }
.json-actions .json-format { background: var(--color-primary); border-color: var(--color-primary); color: white; }
.json-actions .json-format:hover { background: var(--color-primary-hover); }
.json-actions .json-clear { margin-left: auto; color: var(--color-text-muted); }
.json-actions button:disabled { cursor: default; opacity: .55; }
.json-feedback { min-height: 26px; color: var(--color-text-muted); }
.json-feedback[data-status="success"] { color: var(--color-accent); }
.json-feedback[data-status="error"] { color: var(--color-danger); }
.locate { height: 26px; padding: 0 8px; color: var(--color-danger); border-color: currentColor; }
@media (max-width: 760px) {
  .json-tool { padding: 14px 16px 8px; gap: 10px; }
  .json-actions button { padding: 0 9px; }
}
</style>
