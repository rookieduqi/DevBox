<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import EditorPane from './EditorPane.vue'
import type { LineMark } from './comparison'
import type { OperationStatus } from '../../composables/useOperationState'

const props = withDefaults(defineProps<{
  inputValue: string
  outputValue: string | null
  inputTitle?: string
  outputTitle?: string
  language?: 'plain' | 'json'
  inputError?: string
  outputError?: string
  inputLoading?: boolean
  outputLoading?: boolean
  operationStatus?: OperationStatus
  showOperation?: boolean
  compare?: boolean
  leftMarks?: readonly LineMark[]
  rightMarks?: readonly LineMark[]
}>(), {
  inputTitle: '输入',
  outputTitle: '输出',
  language: 'plain',
  operationStatus: 'idle',
  showOperation: true
})

const emit = defineEmits<{
  'update:inputValue': [value: string]
  'update:outputValue': [value: string]
  clearInput: []
  clearOutput: []
  copyInput: [value: string]
  copyOutput: [value: string]
  lineEndingChanged: [kind: string]
}>()

const input = ref<InstanceType<typeof EditorPane> | null>(null)
const output = ref<InstanceType<typeof EditorPane> | null>(null)
const inputId = useId()
const focusInput = () => input.value?.focusEditor()
const locate = (offsetBytes: number) => input.value?.locate(offsetBytes)
const clearInput = () => input.value?.clearValue()
function clearBoth() {
  if (!props.compare) return
  // Reset both undo stacks even if an editor was already emptied by hand.
  output.value?.clearValue()
  input.value?.clearValue()
}
function scrollToLines(left: number | null, right: number | null) {
  input.value?.scrollToLine(left)
  output.value?.scrollToLine(right)
}
defineExpose({ focusInput, locate, clearInput, clearBoth, scrollToLines })

// Invalidate immediately, even before a controlled parent echoes the edit.
const stale = ref(false)
function edit(value: string) {
  stale.value = true
  emit('update:inputValue', value)
}
function clearOutput() {
  stale.value = true
  emit('clearOutput')
  if (!props.compare) focusInput()
}
watch(() => props.inputValue, () => { stale.value = true })
watch([() => props.operationStatus, () => props.outputValue], () => { stale.value = false })
const hasOutput = computed(() => !stale.value && props.operationStatus === 'success' &&
  props.outputValue !== null && !props.inputError && !props.outputError &&
  !props.inputLoading && !props.outputLoading)
const operationLabel = computed(() => ({
  idle: '',
  running: '处理中',
  cancelling: '正在取消',
  success: stale.value ? '' : '已完成',
  error: '操作失败',
  cancelled: '已取消'
}[props.operationStatus]))

const workspace = ref<HTMLElement | null>(null)
const separator = ref<HTMLElement | null>(null)
const stacked = ref(false)
const percent = ref(50)
const pointer = ref<number | null>(null)
let observer: ResizeObserver | undefined
let gripOffset = 0
const splitStyle = computed(() => ({
  '--input-share': percent.value + 'fr',
  '--output-share': (100 - percent.value) + 'fr'
}))

function stopResize(event?: PointerEvent) {
  const id = pointer.value
  if (id === null || (event && event.pointerId !== id)) return
  pointer.value = null
  if (separator.value?.hasPointerCapture(id)) separator.value.releasePointerCapture(id)
}

function updateLayout(width: number) {
  stacked.value = width <= 700
  if (stacked.value) {
    stopResize()
    if (separator.value && document.activeElement === separator.value) focusInput()
  }
}

function beginResize(event: PointerEvent) {
  const divider = separator.value
  if (!divider || stacked.value || pointer.value !== null || event.button !== 0 || !event.isPrimary) return
  gripOffset = event.clientX - divider.getBoundingClientRect().left
  divider.setPointerCapture(event.pointerId)
  pointer.value = event.pointerId
  divider.focus({ preventScroll: true })
  event.preventDefault()
}

function setPercent(value: number) {
  percent.value = Math.max(30, Math.min(70, Math.round(value)))
}

function moveResize(event: PointerEvent) {
  if (pointer.value !== event.pointerId || !separator.value || !workspace.value) return
  const bounds = workspace.value.getBoundingClientRect()
  const available = bounds.width - separator.value.getBoundingClientRect().width
  if (available > 0) setPercent((event.clientX - bounds.left - gripOffset) * 100 / available)
  event.preventDefault()
}

function handleSeparatorKey(event: KeyboardEvent) {
  if (stacked.value || event.isComposing) return
  switch (event.key) {
    case 'ArrowLeft': setPercent(percent.value - 5); break
    case 'ArrowRight': setPercent(percent.value + 5); break
    case 'Home': setPercent(30); break
    case 'End': setPercent(70); break
    case 'Enter': setPercent(50); break
    default: return
  }
  event.preventDefault()
}

function endDrag() { stopResize() }

onMounted(() => {
  window.addEventListener('blur', endDrag)
  if (workspace.value && typeof ResizeObserver !== 'undefined') {
    updateLayout(workspace.value.getBoundingClientRect().width)
    observer = new ResizeObserver(([entry]) => updateLayout(entry.contentRect.width))
    observer.observe(workspace.value)
  }
})
onBeforeUnmount(() => {
  stopResize()
  observer?.disconnect()
  window.removeEventListener('blur', endDrag)
})
</script>

<template>
  <section class="split-editor" :class="{ 'is-resizing': pointer !== null, 'is-stacked': stacked }"
    :style="splitStyle" aria-label="公共编辑器">
    <div ref="workspace" class="split-editor-workspace">
      <EditorPane
        :id="inputId"
        ref="input"
        :value="inputValue"
        :title="inputTitle"
        :language="language"
        :compare-side="compare ? 'left' : undefined"
        :marks="leftMarks"
        :error="inputError"
        :loading="inputLoading"
        @update:value="edit"
        @clear="emit('clearInput')"
        @copy="emit('copyInput', $event)"
        @line-ending-changed="emit('lineEndingChanged', $event)"
      />
      <div
        v-if="!stacked"
        ref="separator"
        class="split-editor-separator"
        role="separator"
        tabindex="0"
        :aria-label="compare ? '调整左右文本宽度' : '调整输入和输出宽度'"
        aria-orientation="vertical"
        :aria-controls="inputId"
        aria-valuemin="30"
        aria-valuemax="70"
        :aria-valuenow="percent"
        :aria-valuetext="`${percent}% ${inputTitle}，${100 - percent}% ${outputTitle}`"
        @pointerdown="beginResize"
        @pointermove="moveResize"
        @pointerup="stopResize"
        @pointercancel="stopResize"
        @lostpointercapture="stopResize"
        @blur="endDrag"
        @dblclick="setPercent(50)"
        @keydown="handleSeparatorKey"
      >
        <span aria-hidden="true" />
      </div>
      <EditorPane
        ref="output"
        :value="compare || hasOutput ? outputValue ?? '' : ''"
        :has-result="compare || hasOutput"
        :title="outputTitle"
        :language="language"
        :compare-side="compare ? 'right' : undefined"
        :marks="rightMarks"
        :read-only="!compare"
        :error="outputError"
        :loading="outputLoading"
        @update:value="emit('update:outputValue', $event)"
        @line-ending-changed="emit('lineEndingChanged', $event)"
        @clear="clearOutput"
        @copy="emit('copyOutput', $event)"
      />
    </div>
    <p v-if="showOperation && operationLabel && !inputError && !outputError && !outputLoading"
      class="split-editor-operation" :class="`is-${operationStatus}`" role="status">{{ operationLabel }}</p>
  </section>
</template>
