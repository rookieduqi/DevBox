// Isolated synthetic sessions only. No app test switch, remote service or system clipboard.
import { spawn, execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { exercise, init } from './exercise.mjs'

const preview = process.argv.includes('--preview')
const root = resolve(preview ? '.tools/t006/preview' : '.')
const output = resolve('evidence/20261225-win10-t006/TC-006')
const library = process.argv.includes('--library')
const settings = process.argv.includes('--settings')
const timestamp = process.argv.includes('--timestamp')
const fixture = process.argv.includes('--new-york')
const offline = process.argv.includes('--offline')
const prefix = (offline?'offline-':'')+(preview ? 'preview-' : '')+(library?'library-':settings?'settings-':timestamp?(fixture?'ny-':'clock-'):'json-')
mkdirSync(output,{recursive:true})
const sessions = []
const probes = []
function report(name, data) {
  console.log(name,JSON.stringify(data))
  writeFileSync(resolve(output,prefix+name+'.json'),JSON.stringify(data,null,2)+'\n')
}

async function attach(kind) {
  const reservation = createServer()
  await new Promise(ok=>reservation.listen(0,'127.0.0.1',ok))
  let port = reservation.address().port
  await new Promise(ok=>reservation.close(ok))
  const profile = resolve('.tools/t006/profiles',kind+'-'+Date.now())
  mkdirSync(profile,{recursive:true})
  const temp = resolve(profile,'temp')
  mkdirSync(temp,{recursive:true})
  const args = ['--remote-debugging-address=127.0.0.1','--remote-debugging-port='+port,'--disable-background-networking']
  const proc = kind==='wails'
    ? spawn(resolve('.tools/t006/WebViewTest.exe'),[],{windowsHide:true,env:{...process.env,
        APPDATA:resolve(profile,'prefs'), TEMP:temp, TMP:temp, DEVBOX_TEST_PROFILE:profile}})
    : spawn(resolve(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),[
        ...args,'--headless=new','--no-first-run','--no-default-browser-check','--disable-sync','--user-data-dir='+profile,'about:blank'
      ],{windowsHide:true,env:{...process.env,TEMP:temp,TMP:temp}})
  proc.stderr.resume()
  proc.stdout.resume()
  const device = {kind, proc, profile, errors:0}
  sessions.push(device)
  let target
  for(let i=0;i<150&&!target;i++) {
    await delay(100)
    if(kind==='wails'){
      try{port=Number(readFileSync(resolve(profile,'EBWebView/DevToolsActivePort'),'utf8').split('\n')[0])}catch{continue}
    }
    const items=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json()).catch(()=>[])
    target=items.find(t=>t.type==='page'&&(kind==='browser'?t.url==='about:blank':t.url.includes('wails.localhost')))
  }
  if(!target) throw Error(kind+' missing target, exit '+proc.exitCode)
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no})
  device.ws = ws
  let seq=0
  const calls = new Map()
  ws.onmessage=({data})=>{
    const {id,method,params,result,error}=JSON.parse(data)
    if(method==='Runtime.exceptionThrown') device.errors++
    if(method==='Runtime.bindingCalled') device.binding(params)
    if(!id||!calls.has(id))return
    const [ok,no,timeout]=calls.get(id)
    calls.delete(id)
    clearTimeout(timeout)
    if(error) no(Error(error.message))
    else ok(result)
  }
  const send = device.send = (method,params={})=> new Promise((ok,no)=>{
    const id=++seq
    calls.set(id,[ok,no,setTimeout(()=>{calls.delete(id);no(Error(method+' timeout'))},40000)])
    ws.send(JSON.stringify({method,params,id}))
  })
  device.eval = async expression=>{
    const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})
    if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description??'evaluation failed').slice(0,240))
    return r.result.value
  }
  await send('Runtime.enable')
  console.log(kind,await device.eval('navigator.userAgent'))
  return device
}

// Proxy only the catalog and tool calls from Chrome's separate DOM to the actual test app.
async function browserFrontend(w,b) {
  await b.send('Runtime.addBinding',{name:'deliver'})
  await w.send('Runtime.addBinding',{name:'forward'})
  // Keep CDP frames small even with heavily escaped 4 MiB strings.
  let serial=0
  async function relay(target,expr) {
    if(expr.length<64000)return target.eval(expr)
    const name='window.testParts'+(++serial)
    await target.eval(name+'=[];true')
    for(let i=0;i<expr.length;i+=64000){
      await target.eval(name+'.push('+JSON.stringify(expr.slice(i,i+64000))+')')
    }
    try { return await target.eval('(0,eval)('+name+'.join(""))') }
    finally { await target.eval('delete '+name) }
  }
  function frames(handle){
    let data=''
    return ({name,payload})=>{
      data+=payload.slice(1)
      if(payload.startsWith('!')){
        const full=data
        data=''
        handle({name,payload:full})
      }
    }
  }
  w.binding=frames(({name,payload})=>{
    if(name==='forward') void relay(b,'notify('+payload+')')
  })
  b.binding=frames(async({name,payload})=>{
    if(name!=='deliver')return
    const {method,id,args}=JSON.parse(payload)
    if(!['GetFavoriteToolIds','SetFavorite','GetSettings','SaveSettings','GetToolCatalog','ExecuteTimestamp','StartJson','GetJsonStatus','CancelJson'].includes(method)||!Number.isInteger(id))return
    let response
    try {
      response=await relay(w,'window.go.main.App.'+method+'(...'+JSON.stringify(args)+')')
    } catch {
      await b.eval('reply('+id+',null,true)')
      return
    }
    await b.eval('reply('+id+','+JSON.stringify(response)+')')
  })
  await w.eval("window.relayOff=window.runtime.EventsOnMultiple('devbox:json-completed',data=>{const str=JSON.stringify(data);for(let i=0;i<str.length;i+=64000)forward((i+64000>=str.length?'!':'+')+str.slice(i,i+64000))},-1);true")
  const assets=resolve(root,'frontend/dist/assets')
  const asset=ext=>readFileSync(resolve(assets,readdirSync(assets).find(n=>n.endsWith(ext))),'utf8')
  await b.eval('('+function setup(css,js) {
    const pending=new Map(), listeners=new Set()
    let next=0
    window.notify=data=>listeners.forEach(fn=>fn(data))
    window.reply=(id,response,failed=false)=>{
      const call=pending.get(id)
      pending.delete(id)
      if(failed)call.reject(Error('Bridge request failed'))
      else call.resolve(response)
    }
    window.runtime={EventsOnMultiple(name,fn){
      if(name!=='devbox:json-completed')throw Error('unexpected event')
      listeners.add(fn)
      return ()=>listeners.delete(fn)
    }}
    window.go={main:{App:Object.fromEntries(['GetFavoriteToolIds','SetFavorite','GetSettings','SaveSettings','GetToolCatalog','ExecuteTimestamp','StartJson','CancelJson','GetJsonStatus'].map(method=>
      [method,(...args)=>new Promise((resolve,reject)=>{
        const id=++next
        pending.set(id,{resolve,reject})
        const str=JSON.stringify({method,id,args})
        for(let i=0;i<str.length;i+=64000)deliver((i+64000>=str.length?'!':'+')+str.slice(i,i+64000))
      })]))}}
    document.documentElement.lang='zh-CN'
    document.body.innerHTML='<div id="app"></div>'
    const style=document.createElement('style')
    style.textContent=css
    document.head.append(style)
    const script=document.createElement('script')
    script.type='module'
    script.textContent=js
    document.body.append(script)
  }.toString()+')('+JSON.stringify(asset('.css'))+','+JSON.stringify(asset('.js'))+')')
}

function memory(pid) {
  const command = '$rows=Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId; $ids=@('+pid+'); '+
    'foreach($i in 1..5){$ids+=@($rows|Where-Object {$_.ParentProcessId -in $ids -and $_.ProcessId -notin $ids}|Select-Object -ExpandProperty ProcessId)}; '+
    'Get-Process -Id $ids -ErrorAction SilentlyContinue | Select-Object ProcessName,WorkingSet64,PeakWorkingSet64 | ConvertTo-Json -Compress -AsArray'
  return JSON.parse(execFileSync('pwsh',['-NoProfile','-Command',command],{windowsHide:true,encoding:'utf8'}))
}

try {
  const w=await attach('wails')
  for(const kind of ['wails','browser']) {
    if(kind==='wails'&&process.argv.includes('--browser-only'))continue
    const d=kind==='wails'?w:await attach('browser')
    if(d!==w)await browserFrontend(w,d)
    // Wails may expose its target while the initial document is still being replaced.
    let ready=false
    for(let i=0;i<150 && !ready;i++){
      await delay(70)
      ready=await d.eval("document.readyState==='complete' && !!document.querySelector('.home-tool')").catch(()=>false)
    }
    if(!ready)throw Error(kind+' catalog failed to become ready')
    await d.eval('('+init.toString()+')()')
    if(library){
      const {exerciseLibrary}=await import('../tc006/exercise.mjs')
      const result=await exerciseLibrary(d,resolve(w.profile,'prefs/DevBox'),probes,(name,data)=>writeFileSync(resolve(output,prefix+kind+'-'+name+'.png'),Buffer.from(data,'base64')))
      report(kind,{...result,exceptions:d.errors})
      if(d.errors)throw Error('library exceptions')
      continue
    }
    if(settings){
      const {checkSettings}=await import('../tc004/exercise.mjs')
      const result=await checkSettings(d,resolve(w.profile,'prefs/DevBox'),probes,(name,data)=>writeFileSync(resolve(output,prefix+kind+'-'+name+'.png'),Buffer.from(data,'base64')))
      report(kind,{...result,exceptions:d.errors})
      if(d.errors)throw Error('settings exceptions')
      continue
    }
    if(timestamp){
      if(offline){
        await d.send('Network.enable')
        await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
        if(await d.eval('navigator.onLine'))throw Error('offline emulation unavailable')
      }
      const {checkTime}=await import('../tc009/exercise.mjs')
      const result=await checkTime(d, fixture, (name,data)=>writeFileSync(resolve(output,prefix+kind+'-'+name+'.png'),Buffer.from(data,'base64')))
      report(kind,{...result,offline,exceptions:d.errors})
      if(d.errors)throw Error('timestamp exceptions')
      continue
    }
    if(process.argv.includes('--lifecycle')){
      const {lifecycle}=await import('./lifecycle.mjs')
      const rows=await lifecycle(d,()=>memory(d.proc.pid))
      report(kind+'-lifecycle',{rows,exceptions:d.errors})
      if(d.errors)throw Error('lifecycle exceptions')
      break
    }
    if(process.argv.includes('--mount-only')){
      const {mountTest}=await import('./mount.mjs')
      const m=await mountTest(d,()=>memory(d.proc.pid))
      report(kind+'-mount',{...m,exceptions:d.errors})
      if(d.errors)throw Error('mount exceptions')
      continue
    }
    const r=await exercise(d,(name,base64)=>writeFileSync(resolve(output,prefix+kind+'-'+name+'.png'),Buffer.from(base64,'base64')),()=>memory(d.proc.pid))
    r.exceptions=d.errors
    report(kind,r)
    if(d.errors)throw Error('unhandled exceptions')
  }
} finally {
  for(const d of sessions.reverse()){
    if(d.ws?.readyState===1) {
      if(d.kind==='wails')await d.eval('window.runtime.Quit();true').catch(()=>{})
      else await d.send('Browser.close').catch(()=>{})
      d.ws.close()
    }
    await delay(500)
    if(d.proc.exitCode===null)d.proc.kill()
  }
}
if(settings || library) {
  const {scanAfterExit}=await import('../tc004/exercise.mjs')
  await delay(800)
  const summary=scanAfterExit([...sessions.map(s=>s.profile),output],probes)
  report('privacy',summary)
  if(summary.hits || summary.unreadable)throw Error('privacy scan incomplete or hit')
}
