import { setTimeout as delay } from 'node:timers/promises'

// Installed only in the test page. Count real dedicated workers without mocking their messages.
function setup() {
  const one = selector => document.querySelector(selector)
  const all = selector => Array.from(document.querySelectorAll(selector))
  const check = (success, stage) => { if (!success) throw Error('TC-013 ' + stage) }
  const state = () => one('.diff-status')?.dataset.status
  const click = selector => one(selector).click()
  const pause = ms => new Promise(ok => setTimeout(ok, ms))
  const bytes = value => new TextEncoder().encode(value).length
  check(all('.diff-tool .cm-content').length === 2, 'mount')
  const ledger = { started: 0, terminated: 0 }
  window.Worker = class extends Worker {
    constructor(...args) { super(...args); ledger.started++ }
    terminate() { ledger.terminated++; super.terminate() }
  }
  let copied
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { copied = value } } })
  function verifyCopy(index, expected) {
    copied = undefined
    all('.editor-pane-actions button[aria-label^="复制"]')[index].click()
    check(copied === expected, 'exact editor copy ' + index)
    copied = undefined
  }
  function paste(index, value) {
    const field = all('.diff-tool .cm-content')[index]
    const data = new DataTransfer()
    data.setData('text/plain', value)
    field.focus()
    field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }
  async function put(left, right) {
    click('.diff-clear')
    await pause(30)
    if (left) paste(0, left)
    if (right) paste(1, right)
    await pause(35)
    check(state() === 'idle', 'fresh comparison')
  }
  function counts() {
    const text = one('.diff-counts')?.textContent ?? ''
    return ['新增', '删除', '修改'].map(label => Number(text.match(new RegExp(label + '\\s*(\\d+)'))?.[1] ?? 0))
  }
  async function compare(left, right, expected) {
    await put(left, right)
    const started = performance.now()
    click('.diff-run')
    await Promise.resolve()
    while (state() === 'running' && performance.now() - started < 4000) await pause(8)
    const elapsedMs = Math.round(performance.now() - started)
    const observed = counts()
    check(state() === (expected ? 'success' : 'error'), 'terminal state ' + state())
    check(observed.join() === (expected ?? [0, 0, 0]).join(), 'change counts ' + observed.join())
    return { bytes: [bytes(left), bytes(right)], counts: observed, elapsedMs, status: state() }
  }
  function layout(stacked) {
    const [a, b] = all('.editor-pane').map(el => el.getBoundingClientRect())
    const host = one('.workspace-main')
    check(host.scrollWidth <= host.clientWidth + 1, 'horizontal overflow')
    check(a.height > 200 && b.height > 200, 'pane height')
    check(stacked ? a.bottom <= b.top : a.right <= b.left, 'pane placement')
    return { width: innerWidth, height: innerHeight, stacked, paneWidths: [a.width, b.width] }
  }
  Object.assign(window, { one, check, state, click, pause, bytes, ledger, verifyCopy, paste, put, counts, compare, layout })
}

export async function exercise({ send, evaluate }, save) {
  const step = fn => evaluate('(' + fn.toString() + ')()')
  const resize = async (width, height) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await delay(240)
  }
  const shot = async name => {
    await delay(140)
    save(name, (await send('Page.captureScreenshot', { format: 'png' })).data)
  }
  const report = { environment: 'isolated Vue component', ua: await evaluate('navigator.userAgent') }
  await resize(1240, 780)
  await step(setup)
  report.change = await step(() => compare(
    'project = DevBox\nmode = local\nworkers = 2\nlanguage = zh-CN\noutput = text',
    'project = DevBox\nmode = local\nworkers = 4\nlanguage = zh-CN\noutput = text',
    [0, 0, 1]))
  report.wide = await step(() => layout(false))
  const center = () => step(() => {
    const rect = one('.split-editor-separator').getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  })
  const mouse = (type, point, buttons, clickCount) => send('Input.dispatchMouseEvent',
    { type, ...point, button: 'left', buttons, clickCount })
  const start = await center()
  const end = { ...start, x: start.x + 120 }
  await mouse('mousePressed', start, 1, 1)
  await mouse('mouseMoved', end, 1, 0)
  await mouse('mouseReleased', end, 0, 1)
  await delay(100)
  report.drag = await step(() => {
    const result = layout(false)
    check(result.paneWidths[0] > result.paneWidths[1], 'split drag')
    return result.paneWidths
  })
  const reset = await center()
  await mouse('mousePressed', reset, 1, 2)
  await mouse('mouseReleased', reset, 0, 2)
  await delay(80)
  report.reset = await step(() => {
    const { paneWidths } = layout(false)
    check(Math.abs(paneWidths[0] - paneWidths[1]) <= 1, 'double click reset')
    return paneWidths
  })
  await shot('modified')
  await step(() => {
    check(document.querySelectorAll('.cm-line.cm-diff-modified').length === 2, 'both modified rows')
    check(one('.cm-diff-gutter .cm-diff-before')?.textContent === '−', 'left marker')
    check(one('.cm-diff-gutter .cm-diff-after')?.textContent === '+', 'right marker')
  })
  report.addRemove = await step(() => compare(
    '项目计划\n待归档\n代码检查\n功能测试\n交付', '项目计划\n代码检查\n功能测试\n文档审查\n交付', [1, 1, 0]))
  await shot('added-removed')
  await step(() => check(one('.cm-line.cm-diff-added') && one('.cm-line.cm-diff-removed'), 'added/removed rows'))
  report.navigation = await step(async () => {
    const caption = () => one('.diff-navigation span').textContent.replace(/\s/g, '')
    check(caption().includes('左2行'), 'initial location')
    click('.diff-next')
    await pause(35)
    check(caption().includes('右4行'), 'next location')
    click('.diff-prev')
    await pause(35)
    check(caption().includes('左2行'), 'previous location')
    return { previous: 2, next: 4 }
  })
  await step(() => { document.documentElement.dataset.theme = 'dark' })
  await shot('dark')
  await resize(630, 820)
  report.narrow = await step(() => layout(true))
  await shot('narrow')
  await resize(1240, 780)
  report.endings = await step(async () => {
    document.documentElement.dataset.theme = 'light'
    const left = '示例一\r\n示例二\r\n'
    const right = '示例一\n示例二'
    const result = await compare(left, right, [0, 0, 0])
    const text = one('.diff-endings')?.textContent ?? ''
    check(text.includes('CRLF') && text.replaceAll('CRLF', '').includes('LF'), 'newline summary')
    check(text.includes('末尾') && !one('.cm-diff-modified'), 'separate ending status')
    return { ...result, left: 'CRLF', right: 'LF', trailing: [true, false] }
  })
  await shot('endings')
  report.fidelity = await step(async () => {
    const left = '中文\t🙂\r\nX \nY\rZ'
    const right = '中文\t🙂\r\nx\t\nY\rZ'
    const result = await compare(left, right, [0, 0, 1])
    verifyCopy(0, left)
    verifyCopy(1, right)
    click('.diff-swap')
    await pause(50)
    verifyCopy(0, right)
    verifyCopy(1, left)
    await compare('', 'text', [1, 0, 0])
    await compare('text', '', [0, 1, 0])
    await compare('', '', [0, 0, 0])
    return { ...result, swap: true, empty: true, exactCopy: true }
  })
  report.boundaries = await step(async () => {
    const full = '中'.repeat(87381) + 'a'
    const rows = Array.from({ length: 5000 }, (_, i) => String(i)).join('\n')
    check(bytes(full) === 262144, 'byte fixture')
    const exactBytes = await compare(full, full.slice(0, -1) + 'b', [0, 0, 1])
    verifyCopy(0, full)
    const exactLines = await compare(rows, rows + 'x', [0, 0, 1])
    verifyCopy(0, rows)
    const excessBytes = await compare(full + 'a', full, null)
    check(/左侧.*256\s*KiB/.test(one('.diff-status').textContent), 'left byte limit')
    verifyCopy(0, full + 'a')
    const excessLines = await compare(rows, rows + '\nx', null)
    check(/右侧.*5000\s*行/.test(one('.diff-status').textContent), 'right line limit')
    verifyCopy(1, rows + '\nx')
    return { exactBytes, exactLines, excessBytes, excessLines, rows: [5000, 5001] }
  })
  report.cancellation = await step(async () => {
    const rows = prefix => Array.from({ length: 5000 }, (_, i) => prefix + i).join('\n')
    await put(rows('left'), rows('right'))
    const before = ledger.started
    click('.diff-run')
    await Promise.resolve()
    check(state() === 'running' && ledger.started === before + 1, 'worker launch')
    const started = performance.now()
    click('.diff-cancel')
    await Promise.resolve()
    const cancelMs = performance.now() - started
    check(state() === 'cancelled' && ledger.started === ledger.terminated, 'worker termination')
    await pause(2100)
    check(state() === 'cancelled' && !counts().some(Boolean), 'late response')
    await compare('a\nb', 'a\nc', [0, 0, 1])
    paste(0, 'x')
    await pause(50)
    check(state() === 'idle' && !counts().some(Boolean), 'edit invalidation')
    check(ledger.started === ledger.terminated, 'worker cleanup')
    return { cancelMs, observedMs: 2100, retry: true, editInvalidation: true, ...ledger }
  })
  return report
}
