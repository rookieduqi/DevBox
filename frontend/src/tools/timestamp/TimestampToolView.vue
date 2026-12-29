<script setup lang="ts">
import { nextTick, ref } from 'vue'
import AppIcon from '../../components/AppIcon.vue'
import { useTimestamp } from './useTimestamp'

const { fromTimestamp, input, unit, zone, offset, choices, code, notice, info,
  now, local, status, result, error, convert, clear, reverse, copy } = useTimestamp()
const field = ref<HTMLInputElement>()
function focusInput() { nextTick(() => field.value?.focus()) }
function clearForm(reset = false) { clear(reset); focusInput() }
function shortcut(e: KeyboardEvent) {
  if (e.key !== 'Enter' || (!e.ctrlKey && !e.metaKey) || e.shiftKey || e.altKey || e.repeat || e.isComposing || e.keyCode === 229) return
  e.preventDefault()
  if (!choices.value.length) void convert()
}
</script>

<template>
  <section class="timestamp-tool" aria-label="时间戳转换" @keydown="shortcut">
    <h1>时间戳转换</h1>
    <div class="tm-clock">
      <div>
        <div class="tm-caption"><AppIcon name="clock-3" :size="15" />当前时间戳 <span>秒</span></div>
        <div class="tm-live">
          <time>{{ now || '—' }}</time>
          <button type="button" class="icon-button" aria-label="复制当前时间戳" title="复制当前时间戳" :disabled="!now" @click="copy(now)"><AppIcon name="copy" :size="16" /></button>
        </div>
      </div>
      <div>
        <div class="tm-caption">系统本地时间 <span v-if="local">{{ local.zone.name }} · {{ local.zone.offsetLabel }}</span></div>
        <div class="tm-live">
          <time v-if="local">{{ local.dateTime }}</time>
          <span v-else>无法获取本地时间</span>
          <button type="button" class="icon-button" aria-label="复制本地时间" title="复制本地时间" :disabled="!local" @click="copy(local?.dateTime)"><AppIcon name="copy" :size="16" /></button>
        </div>
      </div>
    </div>
    <div class="tm-mode" role="group" aria-label="转换方向">
      <button type="button" :aria-pressed="fromTimestamp" @click="fromTimestamp = true">时间戳 → 日期时间</button>
      <button type="button" :aria-pressed="!fromTimestamp" @click="fromTimestamp = false">日期时间 → 时间戳</button>
    </div>
    <div class="tm-converter">
      <form class="tm-fields" autocomplete="off" @submit.prevent="convert()">
        <label>{{ fromTimestamp ? 'Unix 时间戳' : '日期时间' }}
          <input ref="field" v-model="input" class="tm-value" type="text" spellcheck="false" autocorrect="off"
            :aria-invalid="!!error && !choices.length && code !== 'TIMESTAMP_INVALID_ZONE'" aria-describedby="tm-message"
            :placeholder="fromTimestamp ? '请输入十进制整数' : 'YYYY-MM-DD HH:mm:ss.SSS'" />
        </label>
        <div class="tm-pair">
          <label>时间戳单位
            <select v-model="unit" class="tm-unit">
              <option value="s">秒 (s)</option><option value="ms">毫秒 (ms)</option>
            </select>
          </label>
          <label>时区
            <select v-model="zone" class="tm-zone">
              <option value="system">系统本地</option><option value="utc">UTC</option>
              <option value="east">UTC+08:00</option><option value="fixed">固定偏移</option>
            </select>
          </label>
        </div>
        <label v-if="zone === 'fixed'">固定偏移（-12:00 至 +14:00）
          <input v-model="offset" class="tm-offset" type="text" spellcheck="false" placeholder="+05:30"
            :aria-invalid="code === 'TIMESTAMP_INVALID_ZONE'" aria-describedby="tm-message" />
        </label>
        <div class="tm-actions">
          <button class="tm-run" type="submit" title="转换 (Ctrl + Enter)" :disabled="status === 'running' || !!choices.length">转换 →</button>
          <button type="button" class="icon-button tm-clear" aria-label="清空输入和结果" title="清空输入和结果" @click="clearForm()"><AppIcon name="trash" :size="16" /></button>
          <button type="button" class="tm-link tm-reset" @click="clearForm(true)">重置</button>
        </div>
      </form>
      <section class="tm-output" aria-label="转换结果">
        <header>转换结果
          <button type="button" class="icon-button tm-copy" :disabled="result === null" aria-label="复制转换结果" title="复制转换结果" @click="copy(result)"><AppIcon name="copy" :size="16" /></button>
        </header>
        <div id="tm-message" role="status" :data-status="status" :data-code="code">
          <template v-if="info && result !== null">
            <strong class="tm-result">{{ result }}</strong>
            <p class="tm-details">{{ unit === 's' ? '秒 (s)' : '毫秒 (ms)' }} · {{ info.offsetLabel }}<template v-if="info.kind === 'system'"> · {{ info.name }}</template></p>
          </template>
          <p v-else-if="error" class="tm-error">{{ error }}</p>
          <p v-else>{{ status === 'running' ? '正在转换…' : '输入数值并选择单位和时区后，点击转换。' }}</p>
        </div>
        <button v-if="result !== null" type="button" class="tm-link tm-reverse" @click="reverse(); focusInput()">将结果用于反向转换</button>
        <div v-if="choices.length" class="tm-choices" role="group" aria-label="选择具体偏移">
          <button v-for="item in choices" :key="item.disambiguation" type="button" @click="convert(item.disambiguation)">
            {{ item.disambiguation === 'earlier' ? '第一次' : '第二次' }} · {{ item.offsetLabel }} · {{ item.timestamp }} {{ unit }}
          </button>
        </div>
      </section>
    </div>
    <p class="tm-notice" role="status">{{ notice }}</p>
  </section>
</template>

<style scoped>
.timestamp-tool {
  padding: 22px 24px; container-type: inline-size; font-size: 13px; line-height: 1.55;
  color: var(--color-text); --mono: Consolas, "SFMono-Regular", monospace;
}
h1 { margin-bottom: 20px; }
.tm-clock, .tm-converter { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.tm-clock { row-gap: 12px; padding-bottom: 20px; border-bottom: 1px solid var(--color-border); }
.tm-caption, .tm-live, .tm-actions, .tm-output header { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.tm-caption { color: var(--color-text-muted); }
.tm-caption span { font-size: 12px; color: var(--color-accent); }
.tm-live { margin-top: 4px; }
.tm-live time, .tm-result { font: 600 21px/1.45 var(--mono); overflow-wrap: anywhere; }
.tm-mode { display: inline-flex; max-width: 100%; margin: 22px 0 14px; padding: 3px; gap: 3px; border-radius: 8px; background: var(--color-surface-muted); }
button { cursor: pointer; color: inherit; background: transparent; border: none; border-radius: var(--radius); }
button:disabled { opacity: .45; cursor: default; }
.icon-button { color: var(--color-text-muted); }
.tm-mode button { padding: 7px 14px; color: var(--color-text-muted); }
.tm-mode button[aria-pressed=true] { background: var(--color-page); color: var(--color-accent); font-weight: 600; box-shadow: 0 1px 2px #18232d12; }
.tm-converter { border: 1px solid var(--color-border); border-radius: 8px; }
.tm-fields { padding: 22px; display: grid; align-content: start; gap: 18px; min-width: 0; }
.tm-pair { display: grid; grid-template-columns: minmax(100px, 2fr) minmax(130px, 3fr); gap: 12px; }
label { display: grid; min-width: 0; gap: 6px; font-weight: 500; }
select, input { height: 36px; width: 100%; min-width: 0; font: inherit; font-weight: normal; border: 1px solid var(--color-control); color: inherit; background: var(--color-page); border-radius: var(--radius); padding: 0 10px; }
input { font: 14px var(--mono); }
input:focus, select:focus { outline: 2px solid var(--color-focus); outline-offset: 1px; }
input[aria-invalid=true] { border-color: var(--color-danger); }
.tm-run { min-height: 35px; padding: 0 20px; color: white; background: var(--color-primary); }
.tm-run:hover { background: var(--color-primary-hover); }
.tm-link { color: var(--color-accent); padding: 6px 0; }
.tm-link:hover { text-decoration: underline; }
.tm-reset { margin-left: auto; }
.tm-output { background: var(--color-surface); padding: 14px 22px 22px; border-left: 1px solid var(--color-border); border-radius: 0 7px 7px 0; }
.tm-output header { justify-content: space-between; font-weight: 600; margin-bottom: 22px; }
.tm-output p { color: var(--color-text-muted); margin: 6px 0 14px; overflow-wrap: anywhere; }
.tm-output .tm-error { color: var(--color-danger); }
.tm-choices { display: grid; gap: 8px; }
.tm-choices button { border: 1px solid var(--color-control); padding: 8px; background: var(--color-page); overflow-wrap: anywhere; }
.tm-choices button:hover { color: var(--color-accent); border-color: currentColor; }
.tm-notice { color: var(--color-text); margin: 12px 0 0; }
@container (max-width: 700px) {
  .tm-converter { grid-template-columns: minmax(0, 1fr); }
  .tm-output { border: none; border-top: 1px solid var(--color-border); border-radius: 0 0 7px 7px; }
  .tm-fields { padding: 16px; gap: 12px; }
  .tm-output header { margin-bottom: 10px; }
  .tm-clock { grid-template-columns: 2fr 3fr; }
  .tm-live time { font-size: 17px; }
}
@container (max-width: 510px) {
  .tm-clock, .tm-pair { grid-template-columns: 1fr; }
  .tm-mode button { padding: 6px; }
}
</style>
