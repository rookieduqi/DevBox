import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

export function init() {
  const $=s=>document.querySelector(s)
  const all=s=>[...document.querySelectorAll(s)]
  const wait=async fn=>{
    for(let i=0;i<1500;i++){
      if(fn())return
      await new Promise(ok=>setTimeout(ok,10))
    }
    throw Error('UI timeout')
  }
  const check=(test,stage)=>{if(!test)throw Error(stage)}
  const tick=()=>new Promise(ok=>setTimeout(ok,35))
  const size=s=>new TextEncoder().encode(s).length
  const click=s=>$(s).click()
  const input=()=>$('.cm-content')
  const state=()=>$('.json-feedback')?.dataset.status
  const code=()=>$('.json-feedback')?.dataset.code
  const output=()=>$('[aria-label="复制输出"]')
  const paste=txt=>{
    const data=new DataTransfer()
    data.setData('text/plain',txt)
    input().focus()
    input().dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))
  }
  let copied=null
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async txt=>{copied=txt}}, configurable:true})
  function copy(txt,which='输入'){
    copied=null
    click('[aria-label="复制'+which+'"]')
    check(txt===copied,'copy '+which)
    copied=null
  }
  const put=async txt=>{
    click('.json-clear')
    await Promise.resolve()
    paste(txt)
    await tick()
    check(output().disabled && state()==='idle','clear stale')
  }
  const run=async (op,expected='success')=>{
    const start=performance.now()
    click('.json-'+op)
    await Promise.resolve()
    if(state()==='running'){
      await new Promise((ok,no)=>{
        const observer=new MutationObserver(()=>{
          if(state()!=='running'){
            observer.disconnect()
            clearTimeout(timer)
            ok()
          }
        })
        const timer=setTimeout(()=>{observer.disconnect();no(Error('terminal timeout'))},16000)
        observer.observe($('.json-feedback'),{attributes:true})
      })
    }
    const elapsed=performance.now()-start
    check(state()===expected,op+' '+expected+' actual '+state()+' '+code())
    check(output().disabled===(expected!=='success'||op==='validate'),'result gating')
    return elapsed
  }
  const sample=String.raw`{"project":"DevBox","active":true,"items":[1.00,1e+30,-0],"id":9007199254740993,"id":1e9999,"text":"中文 😀 \/ \u4E2D"}`
  const max=4*1024*1024
  const large=kind=>{
    if(kind==='long')return '"'+ 'x'.repeat(max-2)+'"'
    if(kind==='multi')return '0'+' '.repeat(126)+'\n'+(' '.repeat(127)+'\n').repeat(32767)
    if(kind==='output'||kind==='overflow')return '["'+'a'.repeat(max-(kind==='output'?8:7))+'"]'
    if(kind==='input')return '"'+ 'x'.repeat(max-1)+'"'
    const part=String.raw`<>&\"\\\n\t中😀`
    const unit=kind==='html'?'<':part
    const repeated=unit.repeat(Math.floor((max-2)/size(unit)))
    return '"'+repeated+'a'.repeat(max-2-size(repeated))+'"'
  }
  const boundary=async kind=>{
    const text=large(kind)
    const start=performance.now()
    await put(text)
    const initMs=performance.now()-start
    const beforeCopy=performance.now()
    copy(text)
    const copyMs=performance.now()-beforeCopy
    const area=$('.cm-scroller')
    const vertical=kind==='multi'
    const axis=vertical?'scrollTop':'scrollLeft'
    area[axis]=0
    await tick()
    area[axis]=99999999
    await tick()
    const scroll=area[axis]
    check(scroll>0 && all('.cm-scroller')[1][axis]===0,'independent scroll '+kind)
    check($('.editor-language').textContent==='大文本','highlight cutoff')
    const expected=kind==='overflow'?'OUTPUT_LIMIT':kind==='input'?'INPUT_LIMIT':''
    const op=kind==='multi'||kind==='long'||kind==='html'||kind==='escaped'?'minify':'format'
    const elapsed=await run(op,expected?'error':'success')
    check(code()===expected,'limit '+kind)
    const result=expected?'':kind==='multi'?'0':kind==='output'?'[\n  '+text.slice(1,-1)+'\n]':text
    if(!expected)copy(result,'输出')
    if(expected==='OUTPUT_LIMIT')await run('validate')
    const beginEdit=performance.now()
    paste(' ')
    await Promise.resolve()
    const editMs=performance.now()-beginEdit
    check(output().disabled&&state()==='idle','edit clears result')
    copy(text+' ')
    click('.json-clear')
    await tick()
    const wire=s=>size(JSON.stringify(s))
    return {kind,input:size(text),output:size(result),expected,initMs,editMs,copyMs,scroll,elapsed,
      requestTextSerialized:expected==='INPUT_LIMIT'?null:wire(text),
      resultTextSerialized:expected?null:wire(result),
      goEscapedResult:expected?null:wire(result)+5*(result.match(/[<>&]/g)?.length??0)}
  }
  Object.assign(window,{ $,all,wait,check,tick,size,click,input,state,code,output,paste,copy,put,run,sample,large,boundary })
}

export async function exercise(d,save,memory) {
  const {eval:e,send}=d
  const step=fn=>e('('+fn.toString()+')()')
  const r={ua:await e('navigator.userAgent'),layouts:[],boundaries:[],memory:[]}
  const resize=async(width,height=800)=>{
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
    await delay(260)
  }
  const shot=async name=>{
    await delay(140)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    save(name,data)
  }
  await resize(1280)
  await step(async()=>{
    await wait(()=>$('.home-tool'))
    check(all('.sidebar-nav .nav-item:not(.collection-link)').length===3&&all('.home-tool').length===2&&$('.home-tool').textContent.includes('JSON'),'catalog')
    click('.home-tool')
    await wait(()=>input())
    check(output().disabled,'initial copy')
    input().focus()
  })
  await send('Input.insertText',{text:'[1,]'})
  await delay(80)
  await step(async()=>{
    copy('[1,]')
    await run('validate','error')
    check(code()==='JSON_SYNTAX','typed')
    await put(sample)
    await run('format')
  })
  await e("$('.cm-scroller').scrollLeft=0")
  await shot('format')
  r.tokens=await step(()=>{
    check(all('.cm-lineNumbers .cm-gutterElement').length>=4,'line numbers')
    const colors=[...new Set(all('.cm-line span').map(el=>getComputedStyle(el).color))]
    check(colors.length>=4,'token colors')
    return colors
  })
  await step(async()=>{await run('minify')})
  await shot('minify')
  await step(async()=>{copy(sample,'输出');await run('validate')})
  await shot('validate')
  await step(async()=>{
    await put('[\r\n"中文😀",\r  ?\n]')
    await run('format','error')
    check(code()==='JSON_SYNTAX'&&$('.locate'),'syntax')
    click('.locate')
    check(document.activeElement===input(),'error focus')
  })
  await shot('syntax')
  await send('Input.insertText',{text:'0'})
  await delay(70)
  await step(async()=>{
    copy('[\n"中文😀",\n  0?\n]')
    check(!$('.locate'),'changed')
    await put('1\r\n \r\n')
    copy('1\r\n \r\n')
  })
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2})
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',windowsVirtualKeyCode:65})
  await step(async()=>{
    const data=new DataTransfer()
    input().dispatchEvent(new ClipboardEvent('copy',{clipboardData:data,bubbles:true,cancelable:true}))
    check(data.getData('text/plain')==='1\n \n','selection LF')
    await put(sample)
    await run('format')
  })
  const layout=async()=>{
    const info=await step(()=>{
      const workspace=$('.split-editor-workspace').getBoundingClientRect().width
      const stacked=!$('.split-editor-separator')
      const [a,b]=all('.editor-pane').map(el=>el.getBoundingClientRect())
      check(stacked===(workspace<=700)&&stacked===(b.top>a.top),'breakpoint')
      check(document.body.scrollWidth===innerWidth,'body overflow')
      return {width:innerWidth,height:innerHeight,workspace,stacked}
    })
    r.layouts.push(info)
  }
  for(const w of [760,900,1024,1280]){
    await resize(w,w===760?520:800)
    await layout()
    if(w===760)await shot('narrow')
    if(w===900){
      await shot('stacked')
      await e("click('.sidebar-toggle')")
      await delay(260)
      await layout()
      await e("click('.sidebar-toggle')")
    }
  }
  for(const w of [700,701]){
    await e("$('.split-editor').style.width='"+w+"px'")
    await delay(80)
    await layout()
    assert.equal(r.layouts.at(-1).workspace,w)
  }
  await e("$('.split-editor').style.width=''")
  await delay(80)
  const {x,y}=await step(()=>{
    const a=$('.split-editor-separator').getBoundingClientRect()
    return {x:a.left+6,y:a.top+35}
  })
  for(const [type,dx] of [['mousePressed',0],['mouseMoved',130],['mouseReleased',130]]){
    await send('Input.dispatchMouseEvent',{type,x:x+dx,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1})
  }
  r.drag=await step(async()=>{
    const divider=$('[role=separator]')
    const pct=()=>Number(divider.getAttribute('aria-valuenow'))
    const drag=pct()
    check(drag>50&&drag<=70&&!$('.is-resizing'),'drag')
    for(const [key,n] of [['Home',30],['End',70],['ArrowLeft',65],['Enter',50]]){
      divider.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
      await Promise.resolve()
      check(pct()===n,'divider key')
    }
    return drag
  })
  r.depth=await step(async()=>{
    const cases=[]
    for(const n of [256,257]){
      await put('['.repeat(n)+'0'+']'.repeat(n))
      await run('format',n===256?'success':'error')
      check(code()===(n===256?'':'JSON_DEPTH_LIMIT'),'depth')
      cases.push({n,status:state(),code:code()})
    }
    await put(' '.repeat(5))
    await run('validate','error')
    check(code()==='JSON_EMPTY','empty')
    return cases
  })
  if(d.kind==='wails'){
    r.direct=await step(async()=>{
      const req={requestId:'test001',generation:1,toolId:'json',payload:{text:large('input'),operation:'validate',indent:2}}
      const a=await window.go.main.App.StartJson(req)
      check(a.status==='rejected'&&a.error.code==='INPUT_LIMIT','Go limit')
      req.payload.text='0'
      req.toolId='timestamp'
      const b=await window.go.main.App.StartJson(req)
      check(b.status==='rejected','tool gate')
      return {oversize:a.error.code,unapproved:b.error.code}
    })
  }
  console.log(d.kind,'layout and text ok')
  r.perf=await step(async()=>{
    const head='['+'{"x":1,"y":true},'.repeat(500)+'"'
    const text=head+'x'.repeat(10240-head.length-2)+'"]'
    check(size(text)===10240,'perf bytes')
    await put(text)
    const warm=[],samples=[]
    for(let i=0;i<23;i++){
      const start=performance.now()
      await run('format')
      await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
      const time=performance.now()-start
      ;(i<3?warm:samples).push(time)
    }
    const sorted=[...samples].sort((a,b)=>a-b)
    return {warm,samples,p50:sorted[9],p95:sorted[18],max:sorted[19]}
  })
  const snapshot=async stage=>r.memory.push({stage,heap:await send('Runtime.getHeapUsage'),processes:memory()})
  await snapshot('after 23')
  for(const kind of ['long','multi','output','overflow','input','escaped','html']){
    if(d.kind==='browser'&&!['long','multi'].includes(kind))continue
    console.log(d.kind,kind)
    const row=await e('boundary("'+kind+'")')
    r.boundaries.push(row)
    await snapshot(kind)
  }
  if(d.kind==='wails'){
    r.cancel=await step(async()=>{
      await put(large('long'))
      let event
      const off=window.runtime.EventsOnMultiple('devbox:json-completed',m=>{event={status:m.status,time:performance.now()}},-1)
      click('.json-format')
      await Promise.resolve()
      const started=performance.now()
      click('.json-cancel')
      await Promise.resolve()
      check(state()==='cancelling','cancelling UI')
      const ui=performance.now()-started
      await wait(()=>event&&state()!=='cancelling')
      off()
      check(output().disabled&&event.status==='cancelled'&&state()==='cancelled','backend cancellation '+event.status)
      const backend=event.time-started
      check(backend<2000&&ui<2000,'cancel deadline')
      return {ui,backend,checkpoints:[100,500,2000].map(ms=>({ms,cancellingBy:ui<=ms,terminalBy:backend<=ms}))}
    })
  }
  r.route=await step(async()=>{
    await put(large('multi'))
    click('.json-format')
    await Promise.resolve()
    const start=performance.now()
    click('.nav-item')
    await wait(()=>$('.home-tool'))
    const nav=performance.now()-start
    click('.home-tool')
    await wait(()=>input())
    await new Promise(ok=>setTimeout(ok,2200))
    check(state()==='idle'&&output().disabled&&input().textContent==='','route stale')
    await put('0')
    await run('minify')
    copy('0','输出')
    click('.json-clear')
    await tick()
    check(state()==='idle'&&output().disabled&&document.activeElement===input(),'clear')
    click('.nav-item')
    await wait(()=>$('.home-tool'))
    return nav
  })
  await snapshot('returned home')
  return r
}
