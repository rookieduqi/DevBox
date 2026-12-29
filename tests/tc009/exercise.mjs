import {setTimeout as delay} from 'node:timers/promises'

// Runs against actual production JS, never a registered mock page.
export async function checkTime(device, ny, save) {
  const {eval:e,send}=device
  const stage=fn=>e('('+fn.toString()+')()')
  const shot=async name=>{
    await delay(120)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    save(name,data)
  }
  const resize=async(width,height)=>{
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
    await delay(260)
  }
  await resize(1280,800)
  const environment=await stage(async()=>{
    const ready=()=>document.querySelectorAll('.tm-live time').length===2
    check(all('.sidebar-nav .nav-item:not(.collection-link)').length===3&&all('.home-tool').length===2,'M1 inventory')
    click('.home-tool[aria-label="时间戳转换"]')
    await wait(ready)
    check($('.tm-zone').value==='system'&&$('.tm-unit').value==='s','defaults')
    check($('.tm-copy').disabled,'blank copy')
    const field=async (cls,value)=>{
      const node=$('.tm-'+cls)
      node.value=value
      node.dispatchEvent(new Event(node.tagName==='SELECT'?'change':'input',{bubbles:true}))
      await Promise.resolve()
      check($('.tm-copy').disabled,'stale copy '+cls)
    }
    const status=()=>$('#tm-message').dataset.status
    const perform=async (expected,error='',trigger='.tm-run')=>{
      const t=performance.now()
      click(trigger)
      await Promise.resolve()
      await wait(()=>!['running','idle'].includes(status()))
      const elapsed=performance.now()-t
      check($('#tm-message').dataset.code===error,'unexpected error code '+$('#tm-message').dataset.code)
      check($('.tm-copy').disabled===!!error,'copy gate')
      if(!error){
        check($('.tm-result').textContent===expected,'result mismatch')
        const button=$('.tm-copy')
        const prev=navigator.clipboard
        let value
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{value=text}},configurable:true})
        button.click()
        Object.defineProperty(navigator,'clipboard',{value:prev,configurable:true})
        check(value===expected,'copy mismatch')
      }
      return elapsed
    }
    const mode=async forward=>{
      const btn=all('.tm-mode button')[forward?0:1]
      if(btn.getAttribute('aria-pressed')==='false')btn.click()
      await Promise.resolve()
    }
    Object.assign(window,{field,perform,mode})
    return {zone:$('.tm-clock .tm-caption:last-of-type span')?.textContent||all('.tm-caption span')[1].textContent,ua:navigator.userAgent}
  })
  const data={environment,fixture:ny}
  if(ny){
    await stage(async()=>{
      check($('.tm-clock').textContent.includes('America/New_York'),'NY fixture')
      await mode(false)
      await field('value','2024-03-10 02:30:00')
      await perform(null,'TIMESTAMP_LOCAL_GAP')
    })
    await shot('gap')
    await stage(async()=>{
      await field('value','2024-11-03 01:30:00')
      await perform(null,'TIMESTAMP_LOCAL_AMBIGUOUS')
      check(all('.tm-choices button').length===2&&$('.tm-run').disabled,'choose required')
      check($('.tm-choices').textContent.includes('UTC-04:00')&&$('.tm-choices').textContent.includes('UTC-05:00'),'choices')
    })
    await shot('fold')
    data.selected=await stage(async()=>{
      const answers=[]
      for(const [i,stamp,offset] of [[1,'1730611800','UTC-04:00'],[2,'1730615400','UTC-05:00']]){
        if(i===2)await perform(null,'TIMESTAMP_LOCAL_AMBIGUOUS')
        await perform(stamp,'','.tm-choices button:nth-child('+i+')')
        check($('.tm-details').textContent.includes(offset),'fold result')
        answers.push({stamp,offset})
        click('.tm-reverse')
        await tick()
        await perform('2024-11-03 01:30:00')
        check($('.tm-details').textContent.includes(offset),'reverse occurrence')
        await mode(false)
      }
      return answers
    })
    await stage(()=>click('.nav-item'))
    return data
  }
  await stage(async()=>{
    check($('.tm-clock').textContent.includes('Asia/Shanghai'),'expected local configuration on this test machine')
    $('.tm-value').focus()
  })
  await send('Input.insertText',{text:'0'})
  await stage(async()=>{
    await perform('1970-01-01 08:00:00')
    check($('.tm-details').textContent.includes('UTC+08:00'),'local offset')
  })
  await shot('system')
  data.offsets=await stage(async()=>{
    await mode(false)
    const labels=[]
    for(const [date,offset] of [['1990-07-01 12:00:00','UTC+09:00'],['2024-07-01 12:00:00','UTC+08:00']]){
      await field('value',date)
      click('.tm-run')
      await wait(()=>$('.tm-result'))
      check($('.tm-details').textContent.includes(offset),'local history')
      labels.push(offset)
    }
    await mode(true)
    await field('zone','utc')
    await field('value','1000')
    await perform('1970-01-01 00:16:40')
    await field('unit','ms')
    await perform('1970-01-01 00:00:01.000')
    await field('value','-1')
    await perform('1969-12-31 23:59:59.999')
    return labels
  })
  await shot('negative')
  await stage(async()=>{
    await field('zone','east')
    await field('value','1123')
    await perform('1970-01-01 08:00:01.123')
    click('.tm-reverse')
    await tick()
    await perform('1123')
  })
  await shot('reverse')
  await stage(async()=>{
    await field('unit','s')
    await perform(null,'PRECISION_LOSS')
  })
  await shot('precision')
  data.invalid=await stage(async()=>{
    const errors=[]
    const reject=async (cls,value,code)=>{
      await field(cls,value)
      await perform(null,code)
      errors.push(code)
    }
    await reject('value','2025-02-29 00:00:00','TIMESTAMP_INVALID_DATE')
    await field('zone','utc')
    await field('value','2024-02-29 00:00:00')
    await perform('1709164800')
    await mode(true)
    await reject('value','1.23','TIMESTAMP_INVALID_INTEGER')
    await reject('value','','TIMESTAMP_INVALID_INTEGER')
    await reject('value','253402300800','TIMESTAMP_RANGE')
    await field('value','-62135596800')
    await perform('0001-01-01 00:00:00')
    await field('unit','ms')
    await field('value','253402300799999')
    await perform('9999-12-31 23:59:59.999')
    await field('zone','fixed')
    await field('value','0')
    for(const z of ['+05:60','+14:01','-12:01'])await reject('offset',z,'TIMESTAMP_INVALID_ZONE')
    await field('offset','+14:00')
    await perform('1970-01-01 14:00:00.000')
    await field('offset','-12:00')
    await perform('1969-12-31 12:00:00.000')
    await field('offset','+05:30')
    await perform('1970-01-01 05:30:00.000')
    return errors
  })
  await resize(900,720)
  data.stacked=await stage(()=>{
    const stacked=$('.tm-output').getBoundingClientRect().top>=$('.tm-fields').getBoundingClientRect().bottom
    check(stacked,'narrow stacked')
    return stacked
  })
  await shot('fixed')
  await resize(760,520)
  await stage(async()=>{
    $('.tm-output').scrollIntoView({block:'end'})
    await tick()
    check($('.workspace-main').scrollWidth<=$('.workspace-main').clientWidth,'short horizontal overflow')
    check($('.tm-result').getBoundingClientRect().bottom<=$('.workspace-main').getBoundingClientRect().bottom,'result reachable')
  })
  await shot('short')
  await resize(1280,800)
  data.route=await stage(async()=>{
    click('.tm-clear')
    await tick()
    check(!$('.tm-value').value&&$('.tm-copy').disabled,'clear')
    click('.tm-reset')
    await tick()
    check($('.tm-unit').value==='s'&&$('.tm-zone').value==='system','reset')
    await field('value','0')
    click('.tm-run')
    click('.nav-item[aria-label="JSON 工具"]')
    await wait(()=>$('.cm-content'))
    await put('{"n":1}')
    await run('minify')
    copy('{"n":1}','输出')
    click('.nav-item[aria-label="时间戳转换"]')
    await wait(()=>$('.tm-value'))
    check(!$('.tm-value').value&&$('.tm-copy').disabled,'late clock after navigation')
    click('.nav-item[aria-label="JSON 工具"]')
    await wait(()=>$('.cm-content'))
    check(!$('.cm-content').textContent&&output().disabled,'JSON state disposal')
    click('.nav-item')
    await wait(()=>$('.home-tool'))
    return 'timestamp-json-timestamp-json-home'
  })
  return data
}
