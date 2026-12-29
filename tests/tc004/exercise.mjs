import assert from 'node:assert/strict'
import { chmodSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

export async function checkSettings(device, dir, probes, save) {
  const { eval: evaluate, send } = device
  const stage = fn => evaluate('(' + fn.toString() + ')()')
  const shot = async name => {
    await delay(170)
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    save(name, data)
  }
  const resize = async (width, height) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await delay(260)
  }
  const path = resolve(dir, 'config.json')
  const read = () => JSON.parse(readFileSync(path, 'utf8'))
  const saved = async (theme, collapsed) => {
    for (let i = 0; i < 100; i++) {
      await delay(30)
      let data
      try { data = read() } catch { continue }
      if (data.theme === theme && data.settings.sidebarCollapsed === collapsed) return
    }
    throw Error('preferences not persisted')
  }
  await resize(1280, 800)
  await stage(async () => {
    check(document.documentElement.dataset.theme === 'light', 'initial theme')
    check(all('.home-tool').length === 2 && all('.sidebar-nav .nav-item:not(.collection-link)').length === 3, 'tool inventory')
    const res = await window.go.main.App.SaveSettings({ theme: 'dark', extra: 'invalid' })
    check(res.status === 'rejected' && res.error.code === 'INVALID_REQUEST' && !res.value, 'strict patch')
  })
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ',', code: 'Comma', modifiers: 2, windowsVirtualKeyCode: 188 })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ',', code: 'Comma', modifiers: 2, windowsVirtualKeyCode: 188 })
  await stage(async () => {
    await wait(() => $('.settings-view'))
    check($('[aria-current=page]') === $('.settings-link'), 'selection')
    check(document.activeElement === $('main'), 'shortcut focus')
  })
  await shot('light')
  await stage(() => click('[data-preview=dark]'))
  await saved('dark', false)
  await shot('dark')
  await stage(() => click('.sidebar-choice button:last-child'))
  await saved('dark', true)
  await delay(200)
  const palette = await stage(async () => {
    check($('.app-shell.is-collapsed'), 'desktop collapsed')
    click('.sidebar-nav [aria-label="JSON 工具"]')
    await wait(() => input())
    const view = input()
    await put(sample)
    await run('format')
    await tick()
    const tokens = () => [...new Set(all('.cm-line span').map(el => getComputedStyle(el).color))]
    const dark = tokens()
    click('.theme-toggle')
    await tick()
    const light = tokens()
    check(dark.length >= 4 && light.length >= 4 && dark.every(c => !light.includes(c)), 'syntax colors')
    check(view === input() && !output().disabled, 'editor remounted')
    copy(sample)
    click('.theme-toggle')
    await tick()
    check(JSON.stringify(tokens()) === JSON.stringify(dark), 'theme did not revert')
    check(state() === 'success' && !output().disabled, 'lost output')
    return { dark, light }
  })
  await saved('dark', true)
  await shot('editor')
  const marker = randomUUID()
  probes.push(marker)
  await evaluate('window.probe=' + JSON.stringify(marker) + ';true')
  await stage(async () => {
    await put(JSON.stringify([window.probe]))
    await run('format')
    await put('[' + window.probe)
    await run('validate', 'error')
    click('.json-clear')
    await tick()
    await put('[1,]')
    await run('format', 'error')
    check(getComputedStyle($('.json-feedback')).color === 'rgb(255, 148, 164)', 'error foreground')
    click('.locate')
  })
  await shot('error')
  await stage(async () => {
    click('.sidebar-nav [aria-label="时间戳转换"]')
    await wait(() => $('.tm-run'))
    click('.tm-run')
    await wait(() => $('.tm-error'))
    check(getComputedStyle($('.tm-error')).color === 'rgb(255, 148, 164)', 'timestamp error foreground')
    check(getComputedStyle($('.tm-run')).backgroundColor === 'rgb(9, 121, 97)', 'primary contrast')
  })
  await shot('timestamp')
  await resize(740, 490)
  await stage(async () => {
    click('.header-toggle')
    await tick()
    check($('.workspace').inert && $('.sidebar.is-drawer-open') && !$('.app-shell.is-collapsed'), 'narrow drawer')
    click('.settings-link')
    await tick()
    check(document.activeElement === $('.header-toggle') && $('.settings-view'), 'drawer focus')
    check($('.workspace-main').scrollWidth <= $('.workspace-main').clientWidth, 'settings overflow')
  })
  await shot('narrow')
  await resize(1280, 800)
  await stage(() => {
    check($('.app-shell.is-collapsed'), 'desktop preference lost')
    click('.sidebar-choice button:first-child')
  })
  await saved('dark', false)
  const before = readFileSync(path)
  chmodSync(path, 0o400)
  try {
    await stage(async () => {
      click('.theme-toggle')
      await wait(() => $('.preferences-notice button'))
      check($('.preferences-notice').textContent.includes('无法保存'), 'missing failure warning')
      click('.sidebar-nav button')
      await tick()
      check(all('.home-tool').length === 2, 'tools blocked')
    })
    assert.ok(before.equals(readFileSync(path)), 'changed previous config on failure')
    await shot('failure')
  } finally {
    chmodSync(path, 0o600)
  }
  const storage = await stage(async () => {
    click('.preferences-notice button')
    await wait(() => !$('.preferences-notice span'))
    click('.home-tool')
    await wait(() => input())
    check(input().textContent === '' && output().disabled, 'stale data')
    let counts = null
    if (location.protocol !== 'about:') {
      const dbs = await indexedDB.databases()
      counts = { local: localStorage.length, session: sessionStorage.length, indexedDB: dbs.length }
      check(!JSON.stringify([localStorage, sessionStorage, dbs]).includes(window.probe), 'storage marker')
    }
    delete window.probe
    return counts
  })
  await saved('light', false)
  const files = readdirSync(dir).sort()
  assert.deepEqual(files, ['config.json', 'config.json.bak', 'config.lock'])
  for (const file of files.slice(0, 2)) {
    const bytes = readFileSync(resolve(dir, file))
    assert.ok(!bytes.includes(marker), 'marker retained')
    const config = JSON.parse(bytes)
    assert.deepEqual(Object.keys(config).sort(), ['favoriteToolIds', 'schemaVersion', 'settings', 'theme'])
    assert.deepEqual(Object.keys(config.settings), ['sidebarCollapsed'])
    assert.deepEqual(config.favoriteToolIds, [])
  }
  return { ua: await evaluate('navigator.userAgent'), palette, persistence: 'light and dark',
    shortcut: true, drawer: true, readOnlyPreserved: true, retry: true, files,
    configKeys: Object.keys(read()), preferenceKeys: Object.keys(read().settings), configMarkerHits: 0, storage }
}

// Scan only the disposable profiles and current test evidence. Never print a probe or file contents.
export function scanAfterExit(roots, probes) {
  assert.equal(probes.length, 2)
  const patterns = probes.flatMap(p => [Buffer.from(p), Buffer.from(p, 'utf16le')])
  const counts = { files: 0, hits: 0, unreadable: 0, logs: 0, temp: 0, storage: 0 }
  for (const root of roots) {
    for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue
      const file = resolve(entry.parentPath, entry.name)
      try {
        const data = readFileSync(file)
        counts.files++
        if (file.endsWith('.log')) counts.logs++
        if (file.startsWith(resolve(root, 'temp'))) counts.temp++
        if (/IndexedDB|Local Storage|Session Storage/.test(file)) counts.storage++
        if (patterns.some(p => data.includes(p))) counts.hits++
      } catch {
        counts.unreadable++
      }
    }
  }
  return counts
}
