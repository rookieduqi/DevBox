import { getCurrentScope, onScopeDispose, readonly, ref } from 'vue'

export type OperationStatus = 'idle' | 'running' | 'cancelling' | 'success' | 'error' | 'cancelled'

export interface OperationToken {
  readonly generation: number
}

export function useOperationState() {
  let disposed = false
  let current: OperationToken | null = null
  const status = ref<OperationStatus>('idle')
  const generation = ref(0)
  const result = ref<string | null>(null)
  const error = ref<string | null>(null)

  const begin = (): OperationToken => {
    if (disposed) throw new Error('Operation scope closed')
    generation.value += 1
    status.value = 'running'
    result.value = null
    error.value = null
    current = { generation: generation.value }
    return current
  }

  const isCurrent = (token: OperationToken): boolean => !disposed && current === token

  const succeed = (token: OperationToken, value: string | null): boolean => {
    if (!isCurrent(token) || status.value !== 'running') return false
    status.value = 'success'
    result.value = value
    error.value = null
    return true
  }

  const fail = (token: OperationToken, message: string): boolean => {
    if (!isCurrent(token) || status.value !== 'running') return false
    status.value = 'error'
    result.value = null
    error.value = message
    return true
  }

  const invalidate = () => {
    if (disposed) return
    current = null
    generation.value += 1
    status.value = 'idle'
    result.value = null
    error.value = null
  }

  const inputChanged = () => invalidate()
  const clear = () => invalidate()

  const requestCancel = (token: OperationToken): boolean => {
    if (!isCurrent(token) || status.value !== 'running') return false
    status.value = 'cancelling'
    result.value = null
    error.value = null
    return true
  }

  // Acknowledge only the cancellation that is still on screen.
  const cancel = (token: OperationToken, failure?: string): boolean => {
    if (!isCurrent(token) || status.value !== 'cancelling') return false
    invalidate()
    status.value = failure ? 'error' : 'cancelled'
    error.value = failure ?? null
    return true
  }

  if (getCurrentScope()) onScopeDispose(() => {
    invalidate()
    disposed = true
  })

  return {
    status: readonly(status),
    generation: readonly(generation),
    result: readonly(result),
    error: readonly(error),
    begin,
    isCurrent,
    succeed,
    fail,
    invalidate,
    inputChanged,
    clear,
    requestCancel,
    cancel
  }
}
