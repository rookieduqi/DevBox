// This entry is bundled in memory only. It never participates in the application build.
import {createApp, h, nextTick, ref} from 'vue'
import EditorPane from '../../frontend/src/components/editor/EditorPane.vue'

window.testMount = async function (kind) {
  const long = kind==='long'
  const text = window.large(kind)
  const value = ref(text)
  const container = document.createElement('div')
  container.style.cssText='position:fixed;inset:0;z-index:50;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)'
  document.body.append(container)
  const app = createApp({render:()=>h(EditorPane,{
    title:'输入', language:'json', value:value.value,
    'onUpdate:value':s=>{value.value=s}
  })})
  const frames=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  const start=performance.now()
  app.mount(container)
  await nextTick()
  await frames()
  const mountMs=performance.now()-start
  const check=window.check
  try {
    check(window.size(value.value)===4194304,'initial bytes')
    check(container.querySelector('.editor-language').textContent==='大文本','large mode')
    check(!container.querySelector('.cm-line span'),'unexpected highlighting')
    const area=container.querySelector('.cm-scroller')
    const scrollStart=performance.now()
    const axis=long?'scrollLeft':'scrollTop'
    area[axis]=99999999
    await frames()
    const end=area[axis]
    check(end>0,'end scroll')
    area[axis]=0
    await frames()
    check(area[axis]===0,'start scroll')
    const scrollMs=performance.now()-scrollStart
    const before=performance.now()
    window.copy(text)
    const copyMs=performance.now()-before
    const editStart=performance.now()
    window.paste(' ')
    await nextTick()
    await frames()
    check(value.value===' '+text,'mount edit')
    const editMs=performance.now()-editStart
    window.copy(' '+text)
    await nextTick()
    return {kind,mountMs,scrollMs,end,copyMs,editMs}
  } finally {
    app.unmount()
    container.remove()
    value.value=''
  }
}
