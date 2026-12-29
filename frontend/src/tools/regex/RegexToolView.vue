<script setup lang="ts">
import AppIcon from '../../components/AppIcon.vue'
import { useRegex } from './useRegex'

const { pattern, text, global, ignoreCase, multiline, code, matches, engine, status, feedback,
  setPattern, setText, setOption, run, reset } = useRegex()

function shortcut(event: KeyboardEvent) {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && !event.isComposing) {
    event.preventDefault()
    run()
  }
}
</script>

<template>
  <section class="regex-tool" aria-label="正则测试" @keydown="shortcut">
    <header class="regex-heading">
      <div>
        <h1>正则测试</h1>
        <p>使用 ECMAScript RegExp 引擎匹配文本，不支持 PCRE 语法或用户代码。</p>
      </div>
      <span>表达式 2 KiB · 文本 64 KiB · 结果 1000 项 · 超时 1 秒</span>
    </header>
    <div class="regex-fields">
      <label>正则表达式
        <input type="text" :value="pattern" spellcheck="false" autocomplete="off" aria-describedby="regex-message"
          :aria-invalid="status === 'error'" placeholder="例如 a(\d)" @input="setPattern(($event.target as HTMLInputElement).value)" />
      </label>
      <div class="regex-options" role="group" aria-label="匹配选项">
        <label><input type="checkbox" :checked="global" @change="setOption('global', ($event.target as HTMLInputElement).checked)" />全局</label>
        <label><input type="checkbox" :checked="ignoreCase" @change="setOption('ignoreCase', ($event.target as HTMLInputElement).checked)" />忽略大小写</label>
        <label><input type="checkbox" :checked="multiline" @change="setOption('multiline', ($event.target as HTMLInputElement).checked)" />多行</label>
      </div>
      <label>待匹配文本
        <textarea :value="text" spellcheck="false" autocomplete="off" aria-describedby="regex-message"
          @input="setText(($event.target as HTMLTextAreaElement).value)" />
      </label>
    </div>
    <div class="regex-actions">
      <button type="button" class="regex-run" :disabled="status === 'running'" title="运行匹配 (Ctrl + Enter)" @click="run">
        <AppIcon name="check" :size="16" />运行匹配
      </button>
      <button type="button" class="regex-clear" @click="reset"><AppIcon name="trash" :size="16" />清空</button>
    </div>
    <section class="regex-results" aria-label="匹配结果">
      <header><strong>匹配结果</strong><span v-if="engine">{{ engine }}</span></header>
      <ol v-if="status === 'success' && matches.length" class="regex-list">
        <li v-for="(match, index) in matches" :key="`${match.start}-${index}`">
          <code>{{ match.text || '空匹配' }}</code>
          <span>位置 {{ match.start }}–{{ match.end }}</span>
          <span v-if="match.captures.length">捕获：{{ match.captures.map(value => value ?? '未参与').join(' · ') }}</span>
        </li>
      </ol>
      <p v-else-if="status === 'success'">没有匹配项。</p>
      <p v-else>运行后显示匹配片段、UTF-16 位置和捕获组。</p>
    </section>
    <p id="regex-message" class="regex-feedback" role="status" :data-status="status" :data-code="code">{{ feedback }}</p>
  </section>
</template>

<style scoped>
.regex-tool { height: 100%; min-width: 0; padding: 22px 24px 8px; display: flex; flex-direction: column; gap: 14px; overflow: auto; }
.regex-heading, .regex-options, .regex-actions, .regex-feedback, .regex-results header { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 13px; }
.regex-heading { justify-content: space-between; color: var(--color-text-muted); }
.regex-heading h1 { color: var(--color-text); margin-bottom: 4px; }
.regex-heading p { margin: 0; line-height: 1.6; }
.regex-heading span { font-size: 12px; }
.regex-fields { display: grid; gap: 12px; max-width: 920px; }
label { display: grid; gap: 6px; color: var(--color-text); font-weight: 500; }
input[type="text"], textarea { width: 100%; min-width: 0; border: 1px solid var(--color-control); border-radius: var(--radius); background: var(--color-page); color: var(--color-text); font: 14px/1.5 Consolas, "SFMono-Regular", monospace; padding: 9px 10px; }
input[type="text"] { height: 38px; }
textarea { min-height: 150px; resize: vertical; }
input:focus, textarea:focus { outline: 2px solid var(--color-focus); outline-offset: 1px; }
.regex-options { color: var(--color-text-muted); }
.regex-options label { display: inline-flex; align-items: center; gap: 6px; font-weight: 400; }
.regex-actions button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; border: 1px solid var(--color-border); border-radius: var(--radius); background: var(--color-page); color: var(--color-text); cursor: pointer; padding: 0 14px; }
.regex-actions button:hover { background: var(--color-surface); }
.regex-actions .regex-run { background: var(--color-primary); border-color: var(--color-primary); color: white; }
.regex-actions .regex-run:hover { background: var(--color-primary-hover); }
.regex-actions .regex-clear { margin-left: auto; color: var(--color-text-muted); }
.regex-actions button:disabled { cursor: default; opacity: .55; }
.regex-results { max-width: 920px; min-height: 130px; border: 1px solid var(--color-border); border-radius: 8px; background: var(--color-surface); padding: 14px 16px; }
.regex-results header { justify-content: space-between; margin-bottom: 8px; }
.regex-results header span, .regex-results p { color: var(--color-text-muted); }
.regex-list { display: grid; gap: 8px; margin: 0; padding-left: 28px; max-height: 360px; overflow: auto; }
.regex-list li { display: flex; align-items: baseline; flex-wrap: wrap; gap: 8px; color: var(--color-text-muted); }
.regex-list code { color: var(--color-text); overflow-wrap: anywhere; font-family: Consolas, "SFMono-Regular", monospace; }
.regex-list span { font-size: 12px; }
.regex-feedback { min-height: 26px; color: var(--color-text-muted); }
.regex-feedback[data-status="success"] { color: var(--color-accent); }
.regex-feedback[data-status="error"] { color: var(--color-danger); }
@media (max-width: 760px) {
  .regex-tool { padding: 14px 16px 8px; gap: 10px; }
  .regex-actions button { padding: 0 9px; }
}
</style>
