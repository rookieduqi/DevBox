// Synthetic input. Keep only receipts and timing data between calls.
export async function lifecycle(d,memory){
  const rows=[]
  const snapshot=async(stage,obs)=>{
    const before=await d.send('Runtime.getHeapUsage')
    await d.send('HeapProfiler.collectGarbage')
    const after=await d.send('Runtime.getHeapUsage')
    rows.push({stage,obs,before,after,processes:memory()})
  }
  await snapshot('home')
  for(const mode of ['html','html','html','navigate','clear']){
    const obs=await d.eval('('+ (async action=>{
      click('.home-tool')
      await wait(()=>input())
      await put(large(action==='html'?'html':'long'))
      let key, status
      const off=window.runtime.EventsOnMultiple('devbox:json-completed',msg=>{
        const {requestId,generation,toolId,operationId}=msg
        key={requestId,generation,toolId,operationId}
        status=msg.status
      },-1)
      const start=performance.now()
      if(action==='html'){
        await run('minify')
        copy(large('html'),'输出')
        click('.nav-item')
      }else{
        click('.json-format')
        await Promise.resolve()
        click(action==='navigate'?'.nav-item':'.json-clear')
      }
      await wait(()=>key)
      off()
      const elapsed=performance.now()-start
      check(status===(action==='html'?'succeeded':'cancelled'),'unexpected terminal '+status)
      if(action==='clear'){
        check(state()==='idle'&&output().disabled&&!input().textContent,'stale clear')
        click('.nav-item')
      }
      await wait(()=>$('.home-tool'))
      await new Promise(ok=>setTimeout(ok,2200))
      const response=await window.go.main.App.GetJsonStatus(key)
      check(response.error?.code==='RESULT_STALE'&&!response.result,'expired')
      return {elapsed,status,expired:true}
    }).toString()+')("'+mode+'")')
    await snapshot(mode,obs)
  }
  return rows
}
