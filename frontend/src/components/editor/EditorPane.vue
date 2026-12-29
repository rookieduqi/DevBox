<script setup lang="ts">
import { Compartment, EditorState, StateEffect, StateField } from '@codemirror/state'
import { invertedEffects, isolateHistory, defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { tags } from '@lezer/highlight'
import AppIcon from '../AppIcon.vue'
import { json } from '@codemirror/lang-json'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightSpecialChars,
  keymap,
  lineNumbers
} from '@codemirror/view'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { comparison, setMarks, type CompareSide, type LineMark } from './comparison'
import {
  utf8OffsetToEditorPosition,
  lineEndingKind,
  measureText,
  normalizeEditorText,
  serializeEditedText,
  type LineEndingKind
} from './textMetrics'

const props = withDefaults(defineProps<{
  value: string
  title: string
  language?: 'plain' | 'json'
  readOnly?: boolean
  disabled?: boolean
  role?: string
  ariaLabel?: string
  copyable?: boolean
  hasResult?: boolean
  clearable?: boolean
  loading?: boolean
  error?: string
  compareSide?: CompareSide
  marks?: readonly LineMark[]
}>(), {
  language: 'plain',
  readOnly: false,
  disabled: false,
  role: 'textbox',
  ariaLabel: undefined,
  copyable: true,
  hasResult: true,
  clearable: true,
  loading: false,
  error: undefined
})

const emit = defineEmits<{
  'update:value': [value: string]
  clear: []
  copy: [value: string]
  copyFailed: [message: string]
  lineEndingChanged: [kind: LineEndingKind]
  focus: []
}>()

const host = ref<HTMLDivElement | null>(null)
const view = shallowRef<EditorView>()
const raw = ref(props.value)
const metrics = computed(() => measureText(raw.value))
const lineCount = computed(() => props.compareSide && (!raw.value || /[\r\n]$/.test(raw.value))
  ? metrics.value.lines - 1 : metrics.value.lines)
const copyMessage = ref('')
const lineEndingNotice = ref(false)
const large = computed(() => props.language === 'json' && raw.value.length > 256 * 1024)
const isReadOnly = computed(() => props.readOnly || props.disabled)
const canCopy = computed(() => props.copyable && props.hasResult && !props.disabled &&
  !props.loading && !props.error && !metrics.value.hasUnpairedSurrogate)
let copyTimer: number | undefined
let copyGeneration = 0
let disposed = false

function resetCopy() {
  ++copyGeneration
  clearTimeout(copyTimer)
  copyMessage.value = ''
}

async function copyValue() {
  if (!canCopy.value) return
  resetCopy()
  const request = copyGeneration
  const value = raw.value
  try {
    await navigator.clipboard.writeText(value)
    if (disposed || request !== copyGeneration) return
    copyMessage.value = '已复制'
    emit('copy', value)
  } catch {
    if (disposed || request !== copyGeneration) return
    copyMessage.value = '剪贴板不可用，请手动选择复制。'
    emit('copyFailed', 'CLIPBOARD_UNAVAILABLE')
  }
  if (!disposed) copyTimer = window.setTimeout(resetCopy, 2500)
}

const languageMode = new Compartment()
const comparisonMode = new Compartment()
const accessibility = new Compartment()
const colors = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--code-key)' },
  { tag: tags.string, color: 'var(--code-string)' },
  { tag: tags.number, color: 'var(--code-number)' },
  { tag: [tags.bool, tags.null], color: 'var(--code-constant)' }
])
function syntax() {
  return props.language === 'json' && !large.value ? [json(), syntaxHighlighting(colors)] : []
}
function attributes() {
  return [
    EditorState.readOnly.of(isReadOnly.value),
    EditorView.editable.of(!isReadOnly.value),
    EditorView.contentAttributes.of({
      role: props.role, 'aria-label': props.ariaLabel ?? props.title,
      'aria-readonly': String(isReadOnly.value), 'aria-disabled': String(props.disabled),
      tabindex: props.disabled ? '-1' : '0', spellcheck: 'false', autocorrect: 'off'
    })
  ]
}

// Keep the raw baseline with the undo item when replacing a whole document by paste.
const origin = StateEffect.define<string>()
const baseline = StateField.define({
  create: () => raw.value,
  update(value, tr) {
    for (const effect of tr.effects) if (effect.is(origin)) return effect.value
    return value
  }
})
function makeState() {
  return EditorState.create({
    doc: normalizeEditorText(raw.value),
    extensions: [
      lineNumbers(), history(), drawSelection(), highlightActiveLine(), highlightSpecialChars(),
      comparisonMode.of(comparison(props.compareSide, raw.value ? props.marks : undefined)),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      baseline, invertedEffects.of(tr => tr.effects.some(e => e.is(origin))
        ? [origin.of(tr.startState.field(baseline))] : []),
      accessibility.of(attributes()), languageMode.of(syntax()),
      EditorView.domEventHandlers({
        focus() { emit('focus') },
        paste(event, editor) {
          if (isReadOnly.value || !event.clipboardData?.types.includes('text/plain')) return false
          const pasted = event.clipboardData.getData('text/plain')
          const { from, to } = editor.state.selection.main
          const insert = normalizeEditorText(pasted)
          editor.dispatch({
            changes: { from, to, insert }, selection: { anchor: from + insert.length },
            effects: from === 0 && to === editor.state.doc.length ? origin.of(pasted) : [],
            annotations: isolateHistory.of('full'), userEvent: 'input.paste', scrollIntoView: true
          })
          return true
        },
        copy(event, editor) {
          const { from, to } = editor.state.selection.main
          if (from === to || metrics.value.hasUnpairedSurrogate) return true
          if (!event.clipboardData) return false
          event.clipboardData.setData('text/plain', editor.state.sliceDoc(from, to))
          return true
        }
      }),
      EditorView.updateListener.of(update => {
        if (disposed || !update.docChanged) return
        resetCopy()
        const source = update.state.field(baseline)
        const text = update.state.doc.toString()
        const original = text === normalizeEditorText(source)
        const kind = lineEndingKind(source)
        raw.value = original ? source : serializeEditedText(text, kind).value
        const mixed = !original && kind === 'mixed'
        if (mixed && !lineEndingNotice.value) emit('lineEndingChanged', kind)
        lineEndingNotice.value = mixed
        emit('update:value', raw.value)
      })
    ]
  })
}

function replace(value: string) {
  resetCopy()
  raw.value = value
  lineEndingNotice.value = false
  // Fresh state drops the old history, selections and raw text without remounting the view.
  view.value?.setState(makeState())
}

const focusEditor = () => view.value?.focus()
function clearValue() {
  if (props.disabled) return
  if (!props.readOnly) {
    replace('')
    emit('update:value', '')
    focusEditor()
  } else resetCopy()
  emit('clear')
}

function locate(offsetBytes: number) {
  const anchor = utf8OffsetToEditorPosition(raw.value, offsetBytes)
  view.value?.dispatch({ selection: { anchor }, scrollIntoView: true })
  focusEditor()
}

function scrollToLine(line: number | null) {
  const editor = view.value
  if (!editor || line === null || !Number.isInteger(line) || line < 1 || line > editor.state.doc.lines) return
  const position = editor.state.doc.line(line).from
  editor.dispatch({ effects: EditorView.scrollIntoView(position, { y: 'center' }) })
}

watch(() => props.value, value => { if (value !== raw.value) replace(value) })
watch(() => props.compareSide, side => {
  view.value?.dispatch({ effects: comparisonMode.reconfigure(comparison(side, props.marks)) })
})
watch(() => props.marks, marks => {
  if (props.compareSide) view.value?.dispatch({ effects: setMarks.of({ side: props.compareSide, marks }) })
})
watch([() => props.language, large], () => {
  view.value?.dispatch({ effects: languageMode.reconfigure(syntax()) })
})
watch([isReadOnly, () => props.disabled, () => props.title, () => props.ariaLabel, () => props.role], () => {
  resetCopy()
  view.value?.dispatch({ effects: accessibility.reconfigure(attributes()) })
})
watch([canCopy, () => props.error], resetCopy)
onMounted(() => {
  view.value = new EditorView({ state: makeState(), parent: host.value! })
  nextTick(() => view.value?.requestMeasure())
})
onBeforeUnmount(() => {
  disposed = true
  resetCopy()
  view.value?.destroy()
  view.value = undefined
  raw.value = ''
})

defineExpose({ focusEditor, getValue: () => raw.value, locate, clearValue, scrollToLine })
</script>

<template>
  <section class="editor-pane" :class="{ 'is-comparing': compareSide }" :aria-label="title" :aria-busy="loading || undefined">
    <header class="editor-pane-header">
      <h2>{{ title }}</h2>
      <span class="editor-language">{{ large ? '大文本' : language === 'json' ? 'JSON' : '文本' }}</span>
      <span v-if="loading" role="status">处理中</span>
      <div class="editor-pane-actions">
        <button v-if="copyable" type="button" class="icon-button" :disabled="!canCopy"
          :aria-label="'复制' + title" title="复制当前栏内容" @click="copyValue"><AppIcon name="copy" :size="16" /></button>
        <button v-if="clearable" type="button" class="icon-button" :disabled="disabled"
          :aria-label="'清空' + title" title="清空当前栏" @click="clearValue"><AppIcon name="trash" :size="16" /></button>
      </div>
    </header>
    <div ref="host" class="editor-surface" />
    <p v-if="copyMessage" class="editor-pane-notice" role="status">{{ copyMessage }}</p>
    <p v-if="lineEndingNotice" class="editor-pane-notice" role="status">混合行尾编辑后使用 LF，撤销至原文可恢复原行尾。</p>
    <p v-if="metrics.hasUnpairedSurrogate" class="editor-pane-error" role="alert">未配对代理字符，UTF-8 按替代字符计数。</p>
    <p v-if="error" class="editor-pane-error" role="alert">{{ error }}</p>
    <footer class="editor-pane-metrics">
      <span>{{ lineCount }} 行</span><span v-if="!compareSide">{{ metrics.utf16CodeUnits }} UTF-16 码元</span>
      <span>{{ metrics.utf8Bytes }} UTF-8 字节</span><span>{{ metrics.lineEnding === 'none' ? '无换行' : metrics.lineEnding }}</span>
    </footer>
  </section>
</template>
