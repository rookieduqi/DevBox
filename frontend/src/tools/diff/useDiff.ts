import { onScopeDispose, ref, shallowRef } from 'vue'
import { useOperationState, type OperationToken } from '../../composables/useOperationState'
import { inspect, TIMEOUT_MS, type InputError, type InputSummary } from './limits'
import type { Change, DiffResult, Side } from './diff'

const messages: Record<InputError, string> = {
  unicode: '含未配对的 UTF-16 代理字符',
  bytes: '超过 256 KiB 的 UTF-8 容量限制',
  lines: '超过 5000 行限制'
}

function matchesSummary(value: InputSummary | undefined, expected: InputSummary) {
  return value?.lines === expected.lines && value.bytes === expected.bytes &&
    value.final === expected.final && value.ending === expected.ending
}

// Reject partial or out-of-order responses before passing positions to CodeMirror.
function validResult(value: unknown, a: InputSummary, b: InputSummary): value is DiffResult {
  if (!value || typeof value !== 'object') return false
  const data = value as DiffResult
  if (data.ok !== true || !matchesSummary(data.left, a) || !matchesSummary(data.right, b) ||
      !Array.isArray(data.changes) || data.changes.length > a.lines + b.lines ||
      !Number.isSafeInteger(data.endingChanges) || data.endingChanges < 0 ||
      data.endingChanges > Math.min(a.lines, b.lines)) return false
  const validLine = (n: number | null, upper: number) => n !== null && Number.isSafeInteger(n) && n > 0 && n <= upper
  const first = data.firstEnding
  if (data.endingChanges === 0 ? first !== null :
    !first || !validLine(first.left, a.lines) || !validLine(first.right, b.lines)) return false
  let i = 0, j = 0
  for (const row of data.changes as Change[]) {
    if (!row || !['added', 'removed', 'modified'].includes(row.kind)) return false
    const { left, right, kind } = row
    if ((left === null) !== (kind === 'added') || (right === null) !== (kind === 'removed')) return false
    const gap = left !== null ? left - i - 1 : (right ?? 0) - j - 1
    if (gap < 0 || (left !== null && !validLine(left, a.lines)) ||
        (right !== null && (!validLine(right, b.lines) || right !== j + gap + 1))) return false
    i += gap + Number(left !== null)
    j += gap + Number(right !== null)
  }
  return a.lines - i === b.lines - j && i <= a.lines && j <= b.lines
}

export function useDiff() {
  const state = useOperationState()
  const left = ref('')
  const right = ref('')
  const result = shallowRef<DiffResult | null>(null)
  let active: { worker: Worker; token: OperationToken; timer: number } | null = null

  function stop() {
    if (!active) return
    const { worker, timer } = active
    active = null
    window.clearTimeout(timer)
    worker.onmessage = worker.onmessageerror = worker.onerror = null
    worker.terminate()
  }

  function reset() {
    stop()
    result.value = null
    state.invalidate()
  }

  function edit(side: Side, value: string) {
    reset()
    if (side === 'left') left.value = value
    else right.value = value
  }

  function swap() {
    reset()
    const before = left.value
    left.value = right.value
    right.value = before
  }

  function clear() {
    reset()
    left.value = right.value = ''
  }

  function cancel() {
    if (!active) return
    const { token } = active
    if (!state.requestCancel(token)) return
    stop()
    state.cancel(token)
  }

  function run() {
    reset()
    const token = state.begin()
    const before = inspect(left.value)
    const after = inspect(right.value)
    if (!before.ok || !after.ok) {
      const errors = [before.ok ? '' : '左侧' + messages[before.reason], after.ok ? '' : '右侧' + messages[after.reason]]
      state.fail(token, errors.filter(Boolean).join('。') + '。')
      return
    }

    const deadline = performance.now() + TIMEOUT_MS
    const current = () => active?.token === token && state.isCurrent(token)
    const timeout = '比较超过 2 秒，已停止。请缩小文本范围后重试。'
    const unavailable = '无法完成比较，请重试。'
    function fail(message: string) {
      if (!state.isCurrent(token)) return
      stop()
      state.fail(token, message)
    }
    try {
      const worker = new Worker(new URL('./diff.worker.ts', import.meta.url), { type: 'module' })
      const timer = window.setTimeout(() => { if (current()) fail(timeout) }, TIMEOUT_MS)
      active = { worker, token, timer }
      worker.onerror = worker.onmessageerror = () => { if (current()) fail(unavailable) }
      worker.onmessage = ({ data }: MessageEvent<unknown>) => {
        if (!current()) return
        if (performance.now() >= deadline) return fail(timeout)
        if (!validResult(data, before.info, after.info)) return fail(unavailable)
        stop()
        if (state.succeed(token, null)) result.value = data
      }
      worker.postMessage({ left: left.value, right: right.value })
    } catch {
      fail(unavailable)
    }
  }

  onScopeDispose(() => { stop(); result.value = null })
  return { left, right, result, status: state.status, error: state.error, edit, run, cancel, clear, swap }
}
