import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { useOperationState } from '../../composables/useOperationState'
import { hasUnpairedSurrogate } from '../../components/editor/textMetrics'
import {
  PATTERN_LIMIT, RESULT_LIMIT, TEXT_LIMIT,
  type RegexErrorCode, type RegexMatch, type RegexSuccess
} from './regex'

const encoder = new TextEncoder()
const messages: Record<RegexErrorCode | 'REGEX_TIMEOUT' | 'REGEX_UNAVAILABLE', string> = {
  REGEX_EMPTY: '请输入正则表达式。',
  REGEX_SYNTAX: '正则表达式语法错误。',
  REGEX_FLAGS: '只支持 g、i、m 选项，且不能重复。',
  REGEX_PATTERN_LIMIT: '正则表达式超过 2 KiB 限制。',
  REGEX_TEXT_LIMIT: '待匹配文本超过 64 KiB 限制。',
  REGEX_INVALID_UTF16: '输入含未配对代理字符，请修正后重试。',
  REGEX_RESULT_LIMIT: `匹配结果超过 ${RESULT_LIMIT} 项。`,
  REGEX_TIMEOUT: '正则匹配超过 1 秒，Worker 已停止。',
  REGEX_UNAVAILABLE: '正则 Worker 暂时不可用，请重试。'
}

function validResult(value: unknown): value is RegexSuccess {
  if (!value || typeof value !== 'object' || !('ok' in value) || value.ok !== true ||
      !('engine' in value) || value.engine !== 'ECMAScript RegExp' || !('matches' in value) ||
      !Array.isArray(value.matches) || value.matches.length > RESULT_LIMIT) return false
  return value.matches.every(item => {
    if (!item || typeof item !== 'object') return false
    const match = item as Partial<RegexMatch>
    const start = match.start
    const end = match.end
    if (typeof match.text !== 'string' || typeof start !== 'number' || typeof end !== 'number' ||
        !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || !Array.isArray(match.captures)) return false
    return end >= start &&
      match.captures.every(capture => capture === null || typeof capture === 'string')
  })
}

function validFailure(value: unknown): value is { ok: false; code: RegexErrorCode } {
  return !!value && typeof value === 'object' && 'ok' in value && value.ok === false && 'code' in value &&
    typeof value.code === 'string' && value.code in messages
}

function flagsOf(global: boolean, ignoreCase: boolean, multiline: boolean): string {
  return `${global ? 'g' : ''}${ignoreCase ? 'i' : ''}${multiline ? 'm' : ''}`
}

export function useRegex() {
  const state = useOperationState()
  const pattern = ref('')
  const text = ref('')
  const global = ref(true)
  const ignoreCase = ref(false)
  const multiline = ref(false)
  const code = ref('')
  const matches = shallowRef<readonly RegexMatch[]>([])
  const engine = ref('')
  let worker: Worker | undefined
  let timeout: number | undefined

  function disposeWorker() {
    window.clearTimeout(timeout)
    timeout = undefined
    worker?.terminate()
    worker = undefined
  }

  function reset() {
    disposeWorker()
    code.value = ''
    matches.value = []
    engine.value = ''
    state.invalidate()
  }

  function setPattern(value: string) { pattern.value = value; reset() }
  function setText(value: string) { text.value = value; reset() }
  function setOption(name: 'global' | 'ignoreCase' | 'multiline', value: boolean) {
    if (name === 'global') global.value = value
    else if (name === 'ignoreCase') ignoreCase.value = value
    else multiline.value = value
    reset()
  }

  function fail(token: ReturnType<typeof state.begin>, reason: string) {
    if (!state.isCurrent(token)) return
    code.value = reason
    state.fail(token, messages[reason as keyof typeof messages] ?? messages.REGEX_UNAVAILABLE)
  }

  function run() {
    if (state.status.value === 'running') return
    reset()
    const token = state.begin()
    const flags = flagsOf(global.value, ignoreCase.value, multiline.value)
    if (hasUnpairedSurrogate(pattern.value) || hasUnpairedSurrogate(text.value)) return fail(token, 'REGEX_INVALID_UTF16')
    if (encoder.encode(pattern.value).byteLength > PATTERN_LIMIT) return fail(token, 'REGEX_PATTERN_LIMIT')
    if (encoder.encode(text.value).byteLength > TEXT_LIMIT) return fail(token, 'REGEX_TEXT_LIMIT')
    try {
      worker = new Worker(new URL('./regex.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      return fail(token, 'REGEX_UNAVAILABLE')
    }
    const current = worker
    current.onmessage = event => {
      if (worker !== current || !state.isCurrent(token)) return
      disposeWorker()
      const value: unknown = event.data
      if (validResult(value)) {
        matches.value = value.matches
        engine.value = value.engine
        state.succeed(token, String(value.matches.length))
      } else if (validFailure(value)) {
        fail(token, value.code)
      } else {
        fail(token, 'REGEX_UNAVAILABLE')
      }
    }
    current.onerror = () => {
      if (worker !== current || !state.isCurrent(token)) return
      disposeWorker()
      fail(token, 'REGEX_UNAVAILABLE')
    }
    timeout = window.setTimeout(() => {
      if (worker !== current || !state.isCurrent(token)) return
      disposeWorker()
      fail(token, 'REGEX_TIMEOUT')
    }, 1000)
    current.postMessage({ pattern: pattern.value, text: text.value, flags })
  }

  onScopeDispose(() => { reset() })
  const feedback = computed(() => state.status.value === 'running' ? '匹配中…'
    : state.status.value === 'success' ? `找到 ${matches.value.length} 项`
      : state.status.value === 'error' ? state.error.value ?? '匹配失败' : '输入表达式和待匹配文本')
  return { pattern, text, global, ignoreCase, multiline, code, matches, engine,
    status: state.status, feedback, setPattern, setText, setOption, run, reset }
}
