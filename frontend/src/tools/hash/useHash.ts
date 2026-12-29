import { computed, ref } from 'vue'
import { ExecuteHash } from '../../../wailsjs/go/main/App'
import { hash } from '../../../wailsjs/go/models'
import { hasUnpairedSurrogate } from '../../components/editor/textMetrics'
import { useOperationState } from '../../composables/useOperationState'

export type HashMode = 'md5' | 'sha256' | 'uuid'

export const hashModes: ReadonlyArray<{ value: HashMode; label: string }> = [
  { value: 'md5', label: 'MD5' },
  { value: 'sha256', label: 'SHA-256' },
  { value: 'uuid', label: 'UUID v4' }
]

const limit = 1024 * 1024
const messages: Record<string, string> = {
  INPUT_LIMIT: '输入超过 1 MiB，请减少内容后重试。',
  HASH_INVALID_UTF8: '输入不是有效的 UTF-8 文本。',
  INVALID_UTF16: '输入含未配对代理字符，请修正后重试。',
  UUID_RANDOM_UNAVAILABLE: '无法取得安全随机数，请重试；旧结果已清除。',
  INVALID_REQUEST: '请求参数无效，请重试。',
  UNAVAILABLE: '工具暂时不可用，请重试。'
}

function request(generation: number, operation: HashMode, text: string) {
  const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
  return new hash.Request({ requestId, generation, toolId: 'hash', operation, text: operation === 'uuid' ? '' : text })
}

function valid(req: hash.Request, response: hash.Response) {
  return response && response.requestId === req.requestId && response.generation === req.generation && response.toolId === 'hash'
}

function isResult(req: hash.Request, response: hash.Response): response is hash.Response & { value: hash.Result } {
  const value = response?.value
  if (!valid(req, response) || response.status !== 'succeeded' || response.error || !value || value.operation !== req.operation) return false
  if (req.operation === 'uuid') return typeof value.uuid === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value.uuid)
  const algorithm = req.operation === 'md5' ? 'MD5' : 'SHA-256'
  const size = req.operation === 'md5' ? 32 : 64
  return value.algorithm === algorithm && typeof value.digest === 'string' && new RegExp(`^[0-9a-f]{${size}}$`).test(value.digest)
}

export function useHash() {
  const state = useOperationState()
  const mode = ref<HashMode>('md5')
  const input = ref('')
  const code = ref('')
  const notice = ref('')
  let responseTimer: number | undefined
  let copySequence = 0

  function clearFeedback() {
    window.clearTimeout(responseTimer)
    code.value = ''
    notice.value = ''
    state.invalidate()
  }

  function edit(value: string) {
    input.value = value
    clearFeedback()
  }

  function changeMode(value: HashMode) {
    mode.value = value
    clearFeedback()
  }

  function fail(token: ReturnType<typeof state.begin>, reason: string) {
    if (!state.isCurrent(token) || state.status.value !== 'running') return
    code.value = reason
    state.fail(token, messages[reason] ?? messages.UNAVAILABLE)
  }

  async function run() {
    if (state.status.value === 'running') return
    clearFeedback()
    const token = state.begin()
    if (mode.value !== 'uuid') {
      if (hasUnpairedSurrogate(input.value)) return fail(token, 'INVALID_UTF16')
      if (new TextEncoder().encode(input.value).byteLength > limit) return fail(token, 'INPUT_LIMIT')
    }
    const req = request(token.generation, mode.value, input.value)
    responseTimer = window.setTimeout(() => fail(token, 'UNAVAILABLE'), 5000)
    try {
      const response = await ExecuteHash(req)
      if (!state.isCurrent(token)) return
      if (isResult(req, response)) {
        const output = mode.value === 'uuid' ? response.value.uuid : `${response.value.algorithm ?? ''}: ${response.value.digest ?? ''}`
        if (!output) return fail(token, 'UNAVAILABLE')
        state.succeed(token, output)
        return
      }
      fail(token, response && response.status === 'failed' && response.error ? response.error.code : 'UNAVAILABLE')
    } catch {
      fail(token, 'UNAVAILABLE')
    } finally {
      if (state.isCurrent(token)) window.clearTimeout(responseTimer)
    }
  }

  function clear() {
    input.value = ''
    clearFeedback()
  }

  async function copy(value: string | null) {
    if (!value) return
    const id = ++copySequence
    notice.value = ''
    try {
      await navigator.clipboard.writeText(value)
      if (id === copySequence) notice.value = '已复制'
    } catch {
      if (id === copySequence) notice.value = '剪贴板不可用，请手动选择复制。'
    }
  }

  const feedback = computed(() => state.status.value === 'running' ? '正在计算…'
    : state.status.value === 'success' ? '计算完成'
      : state.status.value === 'error' ? state.error.value ?? '计算失败' : '输入文本后选择算法')

  return { mode, input, code, notice, status: state.status, result: state.result, feedback,
    edit, changeMode, run, clear, copy }
}
