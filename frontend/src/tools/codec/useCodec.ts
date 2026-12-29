import { computed, ref } from 'vue'
import { useOperationState } from '../../composables/useOperationState'
import { executeCodec, type CodecErrorCode, type CodecMode } from './codec'

export const codecModes: ReadonlyArray<{ value: CodecMode; label: string }> = [
  { value: 'base64-encode', label: 'Base64 编码' },
  { value: 'base64-decode', label: 'Base64 解码' },
  { value: 'url-encode', label: 'URL 组件编码' },
  { value: 'url-decode', label: 'URL 组件解码' }
]

const messages: Record<CodecErrorCode, string> = {
  INPUT_LIMIT: '输入超过限制，请减少内容后重试。',
  OUTPUT_LIMIT: '输出超过限制，未生成部分结果。',
  INVALID_UTF16: '输入含未配对代理字符，请修正后重试。',
  BASE64_INVALID_CHAR: 'Base64 含有非法字符。',
  BASE64_INVALID_PADDING: 'Base64 填充格式错误。',
  BASE64_INVALID_UTF8: 'Base64 解码结果不是有效的 UTF-8 文本。',
  URL_INVALID_ESCAPE: 'URL 百分号转义格式错误。',
  URL_INVALID_UTF8: 'URL 解码结果不是有效的 UTF-8 文本。'
}

export function useCodec() {
  const state = useOperationState()
  const mode = ref<CodecMode>('base64-encode')
  const input = ref('')
  const code = ref<CodecErrorCode | ''>('')
  const success = ref('')

  function reset() {
    code.value = ''
    success.value = ''
    state.invalidate()
  }

  function edit(value: string) {
    reset()
    input.value = value
  }

  function changeMode(value: CodecMode) {
    mode.value = value
    reset()
  }

  function run() {
    reset()
    const token = state.begin()
    const result = executeCodec(mode.value, input.value)
    if (!result.ok) {
      code.value = result.code
      state.fail(token, messages[result.code])
      return
    }
    success.value = '转换完成'
    state.succeed(token, result.value)
  }

  const feedback = computed(() => {
    if (state.status.value === 'error') return state.error.value ?? '转换失败'
    if (state.status.value === 'success') return success.value
    return state.status.value === 'idle' ? '输入文本后选择操作' : '处理中…'
  })

  return {
    mode, input, edit, changeMode, run, reset,
    status: state.status, result: state.result, feedback, code
  }
}
