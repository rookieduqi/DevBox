// The optional WebView2 host embeds only this component and no application bindings.
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { extname, join, relative, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { exercise } from './exercise.mjs'

const root = resolve(import.meta.dirname, '../..')
const frontend = createRequire(join(root, 'frontend/package.json'))
const { build } = frontend('vite')
const vue = frontend('@vitejs/plugin-vue').default
const temp = join(root, '.tools/t013')
mkdirSync(temp, { recursive: true })
const webview = process.argv.includes('--webview')
const mode = webview ? 'webview' : 'chrome'
const run = mkdtempSync(join(temp, mode + '-'))
const dist = join(run, 'dist')
const profile = join(run, 'profile')
const output = join(root, 'evidence/20261229-win10-t013/TC-013', webview ? 'webview' : '')
await build({
  configFile: false, root: import.meta.dirname, envDir: false, publicDir: false,
  plugins: [vue()], cacheDir: join(run, 'cache'), logLevel: 'warn',
  resolve: { alias: { vue: frontend.resolve('vue/dist/vue.runtime.esm-bundler.js') } },
  build: { outDir: dist, emptyOutDir: false }
})

// The server can return only the files just built, regardless of the requested URL.
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const assets = new Map()
for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  const type = types[extname(entry.name)]
  if (!entry.isFile() || !type) continue
  const path = join(entry.parentPath, entry.name)
  assets.set('/' + relative(dist, path).replaceAll('\\', '/'), { type, content: readFileSync(path) })
}
const server = createServer((req, res) => {
  const asset = req.method === 'GET' && assets.get(req.url)
  if (!asset) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': asset.type + '; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(asset.content)
})

async function connect(proc) {
  const file = join(profile, webview ? 'EBWebView' : '', 'DevToolsActivePort')
  for (let i = 0; i < 150; i++) {
    if (proc.exitCode !== null) throw Error(mode + ' exited before test ' + proc.exitCode)
    await delay(100)
    if (!existsSync(file)) continue
    const port = Number(readFileSync(file, 'utf8').split('\n')[0])
    if (!port) continue
    const pages = await fetch('http://127.0.0.1:' + port + '/json/list')
      .then(response => response.json()).catch(() => [])
    const page = pages.find(item => item.type === 'page' &&
      (webview ? item.url.includes('wails.localhost') : item.url === 'about:blank'))
    if (!page) continue
    const ws = new WebSocket(page.webSocketDebuggerUrl)
    await once(ws, 'open')
    return ws
  }
  throw Error(mode + ' not available')
}

function protocol(ws) {
  const waiting = new Map()
  let seq = 0
  let errors = 0
  ws.onmessage = event => {
    const { id, result, error, method } = JSON.parse(event.data)
    if (method === 'Runtime.exceptionThrown') errors++
    const pending = waiting.get(id)
    if (!pending) return
    clearTimeout(pending.timer)
    waiting.delete(id)
    if (error) pending.reject(Error(error.message))
    else pending.resolve(result)
  }
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq
    const timer = setTimeout(() => {
      waiting.delete(id)
      reject(Error(method + ' timeout'))
    }, 20000)
    waiting.set(id, { resolve, reject, timer })
    ws.send(JSON.stringify({ id, method, params }))
  })
  const evaluate = async expression => {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description ?? 'Evaluation failed')
    return response.result.value
  }
  return { send, evaluate, exceptions: () => errors }
}

async function launch() {
  const env = { ...process.env, TEMP: run, TMP: run }
  const flags = ['--disable-background-networking', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0']
  if (webview) {
    execFileSync('pwsh', ['-NoProfile', '-File', join(import.meta.dirname, 'build-host.ps1'), '-Run', run],
      { windowsHide: true, stdio: 'inherit', env })
    return spawn(join(run, 'DiffTest.exe'), [], {
      windowsHide: true, stdio: 'ignore', cwd: run,
      env: { ...env, APPDATA: run, LOCALAPPDATA: run, DEVBOX_TEST_PROFILE: profile },
    })
  }
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const chrome = join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe')
  if (!existsSync(chrome)) throw Error('Chrome is required for the isolated UI check')
  return spawn(chrome, [
    ...flags, '--headless=new', '--disable-sync', '--no-first-run', '--no-default-browser-check',
    '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore', windowsHide: true, env })
}

let proc, ws, cdp
try {
  proc = await launch()
  ws = await connect(proc)
  cdp = protocol(ws)
  await cdp.send('Runtime.enable')
  if (!webview) await cdp.send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + '/index.html' })
  for (let i = 0; i < 120; i++) {
    await delay(80)
    if (await cdp.evaluate("document.querySelectorAll('.diff-tool .cm-content').length === 2").catch(() => false)) break
  }
  const shots = new Map()
  const report = await exercise(cdp, (name, data) => shots.set(name, Buffer.from(data, 'base64')))
  if (cdp.exceptions()) throw Error('Unhandled exception in ' + mode)
  report.host = mode
  report.exceptions = 0
  mkdirSync(output, { recursive: true })
  const destination = existsSync(join(output, mode + '.json')) ? mkdtempSync(join(output, 'rerun-')) : output
  for (const [name, bytes] of shots) writeFileSync(join(destination, mode + '-' + name + '.png'), bytes)
  writeFileSync(join(destination, mode + '.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(relative(root, destination), JSON.stringify(report))
} finally {
  if (ws?.readyState === WebSocket.OPEN) {
    if (webview) await cdp.evaluate('window.runtime.Quit();true').catch(() => {})
    else ws.send(JSON.stringify({ id: 0, method: 'Browser.close' }))
    ws.close()
  }
  if (proc && proc.exitCode === null) {
    await Promise.race([once(proc, 'exit'), delay(2000)])
    if (proc.exitCode === null) proc.kill()
  }
  if (server.listening) {
    server.close()
    server.closeAllConnections()
  }
}
