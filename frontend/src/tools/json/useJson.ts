import { computed, onScopeDispose, ref } from 'vue'
import { CancelJson, GetJsonStatus, StartJson } from '../../../wailsjs/go/main/App'
import { jsonjob } from '../../../wailsjs/go/models'
import { EventsOn } from '../../../wailsjs/runtime/runtime'
import { hasUnpairedSurrogate } from '../../components/editor/textMetrics'
import { useOperationState, type OperationToken } from '../../composables/useOperationState'

type Mode = 'format' | 'minify' | 'validate'
type Key = jsonjob.Lookup
interface Job {
  token: OperationToken
  key: Key
  mode: Mode
  bytes: number
  early?: Message
  poll?: number
  deadline?: number
}
interface Message extends Key {
  status: string
  error?: { code: string, offsetBytes?: number, line?: number, columnBytes?: number } | null
  result?: {
    operation: string, valid: boolean, text: string | null,
    inputBytes: number, outputBytes: number, changed: boolean
  } | null
}

const limit = 4 * 1024 * 1024
const bytes = (text: string) => new TextEncoder().encode(text).length
const labels = { format: '格式化完成', minify: '压缩完成', validate: '校验通过，JSON 语法正确' }
const errors: Record<string, string> = {
  JSON_EMPTY: '请输入 JSON 文本。', JSON_SYNTAX: 'JSON 语法错误',
  INPUT_LIMIT: '输入超限', OUTPUT_LIMIT: '输出超限，限制为 4 MiB，请尝试压缩或减少输入。',
  JSON_INVALID_UTF16: '输入含未配对的代理字符，请修正后重试。',
  JSON_INVALID_UTF8: '输入不是有效的 UTF-8 文本。', JSON_DEPTH_LIMIT: '嵌套超过 256 层。',
  BUSY: '上一个任务仍在结束，请稍后重试。', TIMEOUT: '处理超时，请重试。',
  TRANSFER: '未收到完整结果，请重试。', UNAVAILABLE: 'JSON 工具暂时不可用，请重试。',
  CANCEL_PENDING: '无法确认取消结果，请重试。', FINISHED: '任务已先结束，结果已丢弃。'
}

export function useJson() {
  const state = useOperationState()
  const input = ref('')
  const offset = ref<number>()
  const code = ref('')
  const success = ref('')
  let current: Job | undefined
  let unsubscribe: (() => void) | undefined

  function release(job: Job) {
    window.clearTimeout(job.poll)
    window.clearTimeout(job.deadline)
    job.early = undefined
    if (current === job) current = undefined
  }

  function fail(job: Job, reason: string, err?: Message['error']) {
    if (current !== job) return
    release(job)
    code.value = Object.hasOwn(errors, reason) ? reason : 'UNAVAILABLE'
    let message = errors[code.value]
    if (reason === 'INPUT_LIMIT') message += '，当前 ' + job.bytes + ' 字节，限制为 4 MiB，请减少输入。'
    if (err && (reason === 'JSON_SYNTAX' || reason === 'JSON_DEPTH_LIMIT') &&
        Number.isSafeInteger(err.offsetBytes) && Number.isSafeInteger(err.line) && Number.isSafeInteger(err.columnBytes)) {
      offset.value = err.offsetBytes
      message += ' · 第 ' + err.line + ' 行，第 ' + err.columnBytes + ' 字节（UTF-8）'
    }
    if (state.status.value === 'cancelling') state.cancel(job.token, message)
    else state.fail(job.token, message)
  }

  function matches(job: Job, msg: Message) {
    return msg && msg.toolId === 'json' && msg.requestId === job.key.requestId &&
      msg.generation === job.key.generation && typeof msg.operationId === 'string' &&
      /^[A-Za-z0-9_-]{1,64}$/.test(msg.operationId) &&
      (!job.key.operationId || msg.operationId === job.key.operationId)
  }

  function terminal(job: Job, msg: Message) {
    if (current !== job || !matches(job, msg)) return
    const cancelling = state.status.value === 'cancelling'
    if (msg.status === 'cancelled' && cancelling) {
      release(job)
      state.cancel(job.token)
    } else if (msg.status === 'failed' || msg.status === 'timed_out') {
      fail(job, msg.error?.code ?? 'UNAVAILABLE', msg.error)
    } else if (msg.status === 'succeeded') {
      if (cancelling) return fail(job, 'FINISHED')
      const r = msg.result
      if (!r || msg.error || r.operation !== job.mode || r.valid !== true || r.inputBytes !== job.bytes ||
          (job.mode === 'validate' ? r.text !== null || r.outputBytes !== 0 || r.changed !== false :
            typeof r.text !== 'string' || !r.text.length || hasUnpairedSurrogate(r.text) ||
            r.outputBytes > limit || r.outputBytes !== bytes(r.text) || r.changed !== (input.value !== r.text))) {
        return fail(job, 'TRANSFER')
      }
      release(job)
      success.value = labels[job.mode]
      state.succeed(job.token, r.text)
    } else fail(job, 'TRANSFER')
  }

  function event(msg: Message) {
    const job = current
    if (!job || !matches(job, msg)) return
    if (!job.key.operationId) job.early ??= msg
    else terminal(job, msg)
  }

  try { unsubscribe = EventsOn('devbox:json-completed', event) } catch { /* show a local error on run */ }

  function schedule(job: Job) {
    job.poll = window.setTimeout(async () => {
      if (current !== job) return
      try {
        const msg = await GetJsonStatus(job.key)
        if (current !== job) return
        if (!matches(job, msg)) return fail(job, 'TRANSFER')
        if (msg.status === 'succeeded' && state.status.value === 'running') {
          // Status has no body. Allow an in-flight event to finish crossing the bridge.
          job.poll = window.setTimeout(() => fail(job, 'TRANSFER'), 900)
        } else if (['running', 'accepted', 'cancelling'].includes(msg.status)) schedule(job)
        else terminal(job, msg)
      } catch { if (current === job) schedule(job) }
    }, 350)
  }

  async function stop(job: Job) {
    try {
      const msg = await CancelJson({ ...job.key })
      if (current === job && job.key.operationId && matches(job, msg) && msg.status !== 'cancelling') {
        terminal(job, msg)
      }
    } catch { /* status polling and the local deadline remain active */ }
  }

  function cancel() {
    const job = current
    if (!job || !state.requestCancel(job.token)) return
    window.clearTimeout(job.deadline)
    job.deadline = window.setTimeout(() => fail(job, 'CANCEL_PENDING'), 2000)
    void stop(job)
  }

  function reset() {
    if (current) {
      const job = current
      release(job)
      void stop(job)
    }
    offset.value = undefined
    code.value = ''
    success.value = ''
    state.invalidate()
  }

  function edit(text: string) {
    reset()
    input.value = text
  }

  async function run(mode: Mode) {
    if (state.status.value === 'running') return
    reset()
    const token = state.begin()
    const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      b => b.toString(16).padStart(2, '0')).join('')
    const key = { requestId, generation: token.generation, toolId: 'json', operationId: '' }
    const job: Job = { token, key, mode, bytes: 0 }
    current = job
    if (hasUnpairedSurrogate(input.value)) return fail(job, 'JSON_INVALID_UTF16')
    job.bytes = bytes(input.value)
    if (job.bytes > limit) return fail(job, 'INPUT_LIMIT')
    if (!unsubscribe) return fail(job, 'UNAVAILABLE')
    job.deadline = window.setTimeout(() => {
      if (current !== job) return
      fail(job, 'TRANSFER')
      void stop(job)
    }, 12000)
    try {
      const receipt = await StartJson(new jsonjob.Request({
        requestId, generation: token.generation, toolId: 'json',
        payload: { operation: mode, text: input.value, indent: 2 }
      }))
      if (receipt.status === 'rejected') return fail(job, receipt.error?.code ?? 'UNAVAILABLE')
      if (receipt.status !== 'accepted' || !matches(job, receipt)) return fail(job, 'TRANSFER')
      key.operationId = receipt.operationId
      if (current !== job) return void stop(job)
      if (job.early) terminal(job, job.early)
      job.early = undefined
      if (current !== job) return
      schedule(job)
      if (state.status.value === 'cancelling') void stop(job)
    } catch {
      if (current === job) {
        fail(job, 'UNAVAILABLE')
        void stop(job)
      }
    }
  }

  onScopeDispose(() => {
    reset()
    input.value = ''
    unsubscribe?.()
  })
  const feedback = computed(() => ({
    idle: '在输入栏粘贴或输入 JSON', running: '处理中…', cancelling: '正在取消…',
    success: success.value, error: state.error.value, cancelled: '已取消'
  }[state.status.value]))
  return { input, edit, run, reset, cancel, feedback, code, offset, status: state.status, result: state.result }
}
