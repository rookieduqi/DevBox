<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../../components/AppIcon.vue'
import SplitEditor from '../../components/editor/SplitEditor.vue'
import { hashModes, useHash } from './useHash'

const editor = ref<InstanceType<typeof SplitEditor>>()
const { mode, input, code, notice, status, result, feedback, edit, changeMode, run, clear, copy } = useHash()
</script>

<template>
  <section class="hash-tool" aria-label="哈希和 UUID 工具">
    <header class="hash-heading">
      <div>
        <h1>哈希 / UUID</h1>
        <p>按原始 UTF-8 字节计算摘要，或生成一次性 UUID v4。</p>
      </div>
      <span>摘要输入上限 1 MiB</span>
    </header>
    <div class="hash-mode" role="group" aria-label="哈希模式">
      <button v-for="entry in hashModes" :key="entry.value" type="button"
        :aria-pressed="mode === entry.value" @click="changeMode(entry.value)">{{ entry.label }}</button>
    </div>
    <div v-if="mode !== 'uuid'" class="hash-workspace">
      <div class="hash-actions" role="group" aria-label="摘要操作">
        <button type="button" class="hash-run" :disabled="status === 'running'" @click="run">
          <AppIcon name="check" :size="16" />计算摘要
        </button>
        <button type="button" class="hash-clear" @click="editor?.clearInput()">
          <AppIcon name="trash" :size="16" />清空
        </button>
      </div>
      <SplitEditor ref="editor" :input-value="input" :output-value="result" input-title="原文"
        output-title="摘要" :operation-status="status" :show-operation="false"
        @update:input-value="edit" @clear-input="clear" @clear-output="clear" />
      <p class="hash-warning">MD5 仅用于兼容性校验，不用于密码存储或安全认证。</p>
    </div>
    <div v-else class="uuid-panel">
      <div class="uuid-output" aria-label="UUID 结果">
        <code>{{ result || '—' }}</code>
        <button type="button" class="icon-button" aria-label="复制 UUID" title="复制 UUID" :disabled="!result" @click="copy(result)">
          <AppIcon name="copy" :size="16" />
        </button>
      </div>
      <button type="button" class="hash-run" :disabled="status === 'running'" @click="run">
        <AppIcon name="check" :size="16" />生成 UUID
      </button>
    </div>
    <p class="hash-feedback" role="status" :data-status="status" :data-code="code">{{ feedback }}</p>
    <p v-if="notice" class="hash-notice" role="status">{{ notice }}</p>
  </section>
</template>

<style scoped>
.hash-tool { height: 100%; min-width: 0; padding: 22px 24px 8px; display: flex; flex-direction: column; gap: 14px; }
.hash-heading, .hash-actions, .hash-feedback, .hash-notice { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 13px; }
.hash-heading { justify-content: space-between; color: var(--color-text-muted); }
.hash-heading h1 { color: var(--color-text); margin-bottom: 4px; }
.hash-heading p { margin: 0; line-height: 1.6; }
.hash-heading span { font-size: 12px; }
.hash-mode { display: inline-flex; max-width: 100%; padding: 3px; gap: 3px; border-radius: 8px; background: var(--color-surface-muted); }
.hash-mode button { border: 0; border-radius: var(--radius); background: transparent; color: var(--color-text-muted); cursor: pointer; padding: 7px 14px; }
.hash-mode button[aria-pressed=true] { background: var(--color-page); color: var(--color-accent); font-weight: 600; box-shadow: 0 1px 2px #18232d12; }
.hash-workspace { min-height: 0; flex: 1; display: flex; flex-direction: column; gap: 10px; }
.hash-workspace .split-editor { flex: 1; height: auto; }
.hash-actions button, .uuid-panel > .hash-run { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; border: 1px solid var(--color-border); border-radius: var(--radius); background: var(--color-page); color: var(--color-text); cursor: pointer; padding: 0 14px; }
.hash-actions button:hover, .uuid-panel > .hash-run:hover { background: var(--color-surface); }
.hash-actions .hash-run, .uuid-panel > .hash-run { background: var(--color-primary); border-color: var(--color-primary); color: white; }
.hash-actions .hash-run:hover, .uuid-panel > .hash-run:hover { background: var(--color-primary-hover); }
.hash-actions .hash-clear { margin-left: auto; color: var(--color-text-muted); }
.hash-actions button:disabled, .uuid-panel > .hash-run:disabled { cursor: default; opacity: .55; }
.hash-warning { margin: 0; color: var(--color-text-muted); font-size: 12px; }
.uuid-panel { display: grid; gap: 14px; max-width: 720px; }
.uuid-output { min-height: 92px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 20px; border: 1px solid var(--color-border); border-radius: 8px; background: var(--color-surface); }
.uuid-output code { min-width: 0; overflow-wrap: anywhere; font: 600 20px/1.5 Consolas, "SFMono-Regular", monospace; }
.icon-button { border: 0; background: transparent; color: var(--color-text-muted); cursor: pointer; }
.icon-button:disabled { cursor: default; opacity: .45; }
.hash-feedback { min-height: 26px; color: var(--color-text-muted); }
.hash-feedback[data-status="success"] { color: var(--color-accent); }
.hash-feedback[data-status="error"] { color: var(--color-danger); }
.hash-notice { color: var(--color-text-muted); margin: 0; }
@media (max-width: 760px) {
  .hash-tool { padding: 14px 16px 8px; gap: 10px; }
  .hash-mode button { padding: 6px 8px; }
  .hash-actions button { padding: 0 9px; }
  .uuid-output code { font-size: 16px; }
}
</style>
