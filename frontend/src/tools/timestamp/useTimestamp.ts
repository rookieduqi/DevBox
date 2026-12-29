import { computed, onMounted, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { ExecuteTimestamp } from '../../../wailsjs/go/main/App'
import { clock } from '../../../wailsjs/go/models'
import { useOperationState } from '../../composables/useOperationState'

type ZoneChoice = 'system' | 'utc' | 'east' | 'fixed'
type Occurrence = 'earlier' | 'later'
type Choice = Omit<clock.Candidate, 'disambiguation'> & { disambiguation: Occurrence }
const messages: Record<string, string> = {
  TIMESTAMP_INVALID_INTEGER: '请输入十进制整数时间戳，可使用负数，不支持小数或科学计数法。',
  TIMESTAMP_INVALID_DATE: '请检查日期和时间，格式为 YYYY-MM-DD HH:mm:ss，可加三位毫秒。',
  TIMESTAMP_INVALID_UNIT: '请选择秒或毫秒。',
  TIMESTAMP_INVALID_ZONE: '偏移格式应为 ±HH:mm，范围为 -12:00 至 +14:00，分钟须在 00 至 59 之间。',
  TIMESTAMP_RANGE: '日期年份须在 0001 至 9999 之间，请检查数值和单位。',
  TIMESTAMP_LOCAL_GAP: '该时间因本地时钟向前调整而不存在，请修正时间或明确选择固定偏移。',
  TIMESTAMP_LOCAL_AMBIGUOUS: '这个本地时间出现了两次，请选择实际偏移后再转换。',
  TIMESTAMP_ZONE_UNAVAILABLE: '无法获取系统时区规则，请改用 UTC 或固定偏移。',
  PRECISION_LOSS: '转换为秒会丢失毫秒精度，请将单位改为毫秒。',
  UNAVAILABLE: '暂时无法完成转换，请稍后重试。'
}

export function resolveZone(selection: ZoneChoice, offset: string): clock.Zone | null {
  if (selection === 'system' || selection === 'utc') return { kind: selection }
  if (selection === 'east') return { kind: 'fixed', offsetMinutes: 480 }
  const parts = /^([+-])(\d{2}):([0-5]\d)$/.exec(offset)
  if (!parts) return null
  const minutes = (Number(parts[2]) * 60 + Number(parts[3])) * (parts[1] === '-' ? -1 : 1)
  if (minutes < -720 || minutes > 840) return null
  return { kind: 'fixed', offsetMinutes: minutes }
}

function request(generation: number, payload: Omit<clock.Payload, 'convertValues'>) {
  const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
  return new clock.Request({ requestId, generation, toolId: 'timestamp', payload })
}

function valid(req: clock.Request, res: clock.Response) {
  return res && req.requestId === res.requestId && req.generation === res.generation && res.toolId === 'timestamp'
}

function isResult(req: clock.Request, res: clock.Response): res is clock.Response & { value: clock.Result } {
  const v = res?.value
  return !!(valid(req, res) && res.status === 'succeeded' && !res.error && v &&
    v.direction === req.payload.direction && v.unit === req.payload.unit && v.precisionLost === false &&
    v.zone?.kind === req.payload.zone.kind && Number.isInteger(v.zone.offsetSeconds) && v.zone.offsetLabel &&
    typeof v.timestamp === 'string' && /^-?\d+$/.test(v.timestamp) &&
    typeof v.dateTime === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d{3})?$/.test(v.dateTime))
}

export function useTimestamp() {
  const state = useOperationState()
  const fromTimestamp = ref(true)
  const timestamp = ref('')
  const dateTime = ref('')
  const unit = ref<'s' | 'ms'>('s')
  const zone = ref<ZoneChoice>('system')
  const offset = ref('+05:30')
  const input = computed({
    get: () => fromTimestamp.value ? timestamp.value : dateTime.value,
    set(value: string) {
      if (fromTimestamp.value) timestamp.value = value
      else dateTime.value = value
    }
  })
  const choices = shallowRef<Choice[]>([])
  const info = shallowRef<clock.ZoneInfo>()
  const code = ref('')
  const notice = ref('')
  const now = ref('')
  const local = shallowRef<clock.Result>()
  let disposed = false
  let copyId = 0
  let noticeTimer: number | undefined
  let responseTimer: number | undefined
  let liveTimer: number | undefined

  function clearFeedback() {
    ++copyId
    notice.value = ''
    window.clearTimeout(noticeTimer)
    window.clearTimeout(responseTimer)
    code.value = ''
    info.value = undefined
    choices.value = []
    state.invalidate()
  }
  watch([fromTimestamp, timestamp, dateTime, unit, zone, offset], clearFeedback, { flush: 'sync' })

  function running() { return state.status.value === 'running' }

  async function convert(choice?: Occurrence) {
    if (disposed || running()) return
    if ((!choice && choices.value.length) || (choice && !choices.value.some(c => c.disambiguation === choice))) return
    clearFeedback()
    const token = state.begin()
    function fail(reason: string) {
      if (!state.isCurrent(token) || !running()) return
      code.value = Object.hasOwn(messages, reason) ? reason : 'UNAVAILABLE'
      state.fail(token, messages[code.value])
    }
    const selected = resolveZone(zone.value, offset.value)
    if (!selected) return fail('TIMESTAMP_INVALID_ZONE')
    const req = request(token.generation, {
      direction: fromTimestamp.value ? 'timestampToDateTime' : 'dateTimeToTimestamp',
      unit: unit.value, zone: selected, disambiguation: choice,
      ...(fromTimestamp.value ? { timestamp: timestamp.value } : { dateTime: dateTime.value })
    })
    responseTimer = window.setTimeout(() => fail('UNAVAILABLE'), 5000)
    try {
      const res = await ExecuteTimestamp(req)
      if (!state.isCurrent(token) || !running()) return
      if (!valid(req, res)) return fail('UNAVAILABLE')
      if (isResult(req, res)) {
        info.value = res.value.zone
        state.succeed(token, fromTimestamp.value ? res.value.dateTime : res.value.timestamp)
        return
      }
      const err = res.error
      if (res.status !== 'failed' || !err || res.value) return fail('UNAVAILABLE')
      if (err.code === 'TIMESTAMP_LOCAL_AMBIGUOUS') {
        const list = err.candidates
        if (!Array.isArray(list) || list.length !== 2 || !list.every((c, i) =>
          c.disambiguation === (i ? 'later' : 'earlier') && /^-?\d+$/.test(c.timestamp) &&
          Number.isInteger(c.offsetSeconds) && c.offsetLabel)) return fail('UNAVAILABLE')
        choices.value = list.map((c, i) => ({ ...c, disambiguation: i ? 'later' : 'earlier' }))
      }
      fail(err.code)
    } catch {
      fail('UNAVAILABLE')
    } finally {
      if (state.isCurrent(token)) window.clearTimeout(responseTimer)
    }
  }

  function clear(reset = false) {
    timestamp.value = dateTime.value = ''
    if (reset) {
      unit.value = 's'
      zone.value = 'system'
      offset.value = '+05:30'
      fromTimestamp.value = true
    }
    clearFeedback()
  }

  function reverse() {
    const value = state.result.value
    if (value === null) return
    fromTimestamp.value = !fromTimestamp.value
    input.value = value
  }

  async function copy(value?: string | null) {
    if (!value || disposed) return
    const id = ++copyId
    window.clearTimeout(noticeTimer)
    notice.value = ''
    let text = '已复制'
    try { await navigator.clipboard.writeText(value) }
    catch { text = '剪贴板不可用，请手动选择复制。' }
    if (disposed || id !== copyId) return
    notice.value = text
    noticeTimer = window.setTimeout(() => { notice.value = '' }, 2400)
  }

  // The live clock is separate from user conversions and never carries user input.
  let sequence = 0
  async function tick() {
    const second = String(Math.floor(Date.now() / 1000))
    now.value = second
    const req = request(++sequence, {
      direction: 'timestampToDateTime', timestamp: second, unit: 's', zone: { kind: 'system' }
    })
    try {
      const res = await ExecuteTimestamp(req)
      if (!disposed) local.value = isResult(req, res) ? res.value : undefined
    } catch { if (!disposed) local.value = undefined }
    if (!disposed) liveTimer = window.setTimeout(tick, 1000 - Date.now() % 1000)
  }
  onMounted(tick)
  onScopeDispose(() => {
    disposed = true
    window.clearTimeout(liveTimer)
    clear()
    local.value = undefined
  })
  return { fromTimestamp, input, unit, zone, offset, choices, code, notice, info, now, local,
    status: state.status, result: state.result, error: state.error, convert, clear, reverse, copy }
}
