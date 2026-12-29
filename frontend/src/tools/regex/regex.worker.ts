import { executeRegex, type RegexResult } from './regex'

interface RegexRequest {
  readonly pattern: string
  readonly text: string
  readonly flags: string
}

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<RegexRequest>) => void) | null
  postMessage: (value: RegexResult) => void
}

scope.onmessage = event => {
  const request = event.data
  scope.postMessage(executeRegex(request.pattern, request.text, request.flags))
}
