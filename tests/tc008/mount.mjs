import {resolve} from 'node:path'
import {build} from '../../frontend/node_modules/vite/dist/node/index.js'
import vue from '../../frontend/node_modules/@vitejs/plugin-vue/dist/index.mjs'

export async function mountTest(d,memory) {
  const bundle=await build({
    root:resolve('frontend'),configFile:false,logLevel:'error',plugins:[vue()],
    define:{'process.env.NODE_ENV':JSON.stringify('production')},
    resolve:{alias:{vue:resolve('frontend/node_modules/vue/dist/vue.runtime.esm-bundler.js')}},
    build:{write:false,lib:{entry:resolve('tests/tc008/mount-entry.js'),formats:['iife'],name:'TestMount'}}
  })
  const {code}=bundle[0].output.find(file=>file.type==='chunk')
  await d.eval(code+'\n;true')
  const rows=[]
  for(const kind of ['long','multi']){
    const stats=await d.eval('window.testMount("'+kind+'")')
    await d.send('HeapProfiler.collectGarbage')
    rows.push({...stats,processes:memory(),heapAfterGC:await d.send('Runtime.getHeapUsage')})
  }
  return {rows}
}
