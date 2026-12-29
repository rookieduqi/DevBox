import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export async function exerciseLibrary(device, dir, probes, save) {
  const { eval: evaluate, send } = device
  const step = fn => evaluate('(' + fn.toString() + ')()')
  const screenshot = async name => save(name, (await send('Page.captureScreenshot',{format:'png'})).data)
  const file = join(dir, 'config.json')
  const hash = () => existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex') : null
  const before = hash()
  const probe = randomUUID()
  probes.push(probe)
  await evaluate('window.tcProbe='+JSON.stringify(probe))
  await step(async () => {
    const press = label => click('button[aria-label="'+label+'"]')
    const search = async () => {
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true,cancelable:true}))
      await wait(() => $('dialog:modal input') === document.activeElement)
    }
    const type = value => {
      const field = $('dialog input')
      field.value = value
      field.dispatchEvent(new Event('input',{bubbles:true}))
    }
    const key = (value, composing=false) => $('dialog input').dispatchEvent(new KeyboardEvent('keydown',
      {key:value,bubbles:true,cancelable:true,isComposing:composing}))
    Object.assign(window,{press,search,type,key})
    press('最近使用')
    await wait(() => $('main h2')?.textContent === '本次会话还没有使用记录')
    press('我的收藏')
    await wait(() => $('main h2')?.textContent === '还没有收藏工具')
    press('首页')
    await tick()
    $('.search-launch').focus()
    await search()
    check(all('[role=option]').length===3,'ready search entries')
    key('ArrowDown')
    await tick()
    check($('[aria-selected=true]').textContent.includes('时间戳转换'),'arrow choice')
    key('ArrowUp')
    type(window.tcProbe)
    await tick()
    key('Enter')
    check($('dialog:modal') && all('[role=option]').length===0,'unmatched query')
    type('fOrMaTtEr')
    await tick()
    key('Enter',true)
    check($('dialog:modal'),'IME')
    key('Escape')
    await wait(() => !$('dialog') && document.activeElement === $('.search-launch'))
    check($('.home-recent p'),'search counted as open')
    await search()
    type('格式化')
    await tick()
    check(all('[role=option]').length===1,'keyword')
  })
  await screenshot('search')
  await step(async () => {
    key('Enter')
    await wait(() => input() && document.activeElement === $('main'))
    await put(JSON.stringify([window.tcProbe]))
    await run('format')
    await search()
    type(window.tcProbe)
    await tick()
    check(all('[role=option]').length===0,'indexed editor body')
    key('Escape')
    await wait(() => !$('dialog'))
    check(state()==='success'&&!output().disabled,'cancel search lost result')
    press('收藏JSON 工具')
    await wait(() => $('.app-header .favorite-button')?.getAttribute('aria-pressed')==='true')
    await search()
    type('UNIX')
    await tick()
    key('Enter')
    await wait(() => $('.tm-value'))
    press('JSON 工具')
    await wait(() => input())
    check(input().textContent===''&&output().disabled,'old body after navigation')
    press('最近使用')
    await wait(() => all('.home-tool').length===2)
    check(all('.home-tool').map(b=>b.getAttribute('aria-label')).join(',')==='JSON 工具,时间戳转换','recent order')
  })
  await screenshot('recent')
  await step(async () => {
    click('.collection-heading .text-action')
    await tick()
    check($('main h2').textContent==='本次会话还没有使用记录','clear recent')
    press('我的收藏')
    await wait(() => all('.home-tool').length===1)
    check($('.home-tool').getAttribute('aria-label')==='JSON 工具','favorites survived clear')
  })
  const afterAdd = hash()
  assert.deepEqual(JSON.parse(readFileSync(file)).favoriteToolIds,['json'])
  chmodSync(file,0o400)
  try {
    await step(async () => {
      click('.favorite-button')
      await wait(() => $('button[aria-label="重试收藏"]'))
      check($('.home-tool') && $('.favorite-button').getAttribute('aria-pressed')==='true','failed removal updated UI')
    })
    assert.equal(hash(),afterAdd)
    await screenshot('save-failure')
  } finally {chmodSync(file,0o600)}
  await step(async () => {
    press('重试收藏')
    await wait(() => $('main h2')?.textContent === '还没有收藏工具')
    await search()
    type('theme')
    await tick()
    key('Enter')
    await wait(() => !$('dialog'))
    check(document.documentElement.dataset.theme==='dark','theme action')
    await search()
    key('Enter')
    await wait(() => input())
    press('设置')
    await tick()
    click('.setting-row button.text-action:not(:disabled):last-child')
    await wait(() => $('.breadcrumb strong').textContent==='我的收藏')
    delete window.tcProbe
  })
  const afterRemove=hash()
  assert.deepEqual(JSON.parse(readFileSync(file)).favoriteToolIds,[])
  // Reset the theme before Chrome attaches to this shared Go service.
  await step(async () => {
    click('.theme-toggle')
    await wait(() => document.documentElement.dataset.theme==='light')
    check(!(await window.go.main.App.GetFavoriteToolIds()).length,'expected empty favorite list')
  })
  return { cases:['metadata search','empty results','composition','keyboard and focus','open deduplication',
    'clear independently','persistent favorites','write failure and retry','theme command','settings link'],
    configBefore:before,configAfterAdd:afterAdd,configAfterRetry:afterRemove }
}
