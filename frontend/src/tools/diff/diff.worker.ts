import { compare, type DiffResponse } from './diff'

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<{ left: string; right: string }>) => void
  postMessage: (value: DiffResponse) => void
}

scope.onmessage = ({ data }) => {
  scope.postMessage(compare(data.left, data.right))
}
