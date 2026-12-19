// The optional model stays completely out of the initial download.
let enabled = false
export async function detect(image,signal) {
  const note = document.getElementById('note')
  const cached=enabled||await window.hajimiModelCached()
  if (!note?.isConnected||signal?.aborted) throw new Error('editor closed')
  if(!cached){
    note.textContent = '手动框选不用下载。自动定位仅在本机运行，建议用 Wi-Fi，缓存后可离线用。'
    const load = document.createElement('button')
    load.className='gold wide'
    load.textContent = '下载自动定位包（约 39 MB）'
    note.append(' ', load)
    await new Promise((resolve,reject)=>{
      const observer=new MutationObserver(()=>{if(!load.isConnected)stop()})
      function finish(){observer.disconnect();signal?.removeEventListener('abort',stop)}
      function stop(){finish();reject(new Error('manual mode'))}
      observer.observe(document.getElementById('box'),{childList:true,subtree:true})
      signal?.addEventListener('abort',stop,{once:true})
      load.onclick=()=>{finish();resolve()}
    })
  }
  if(!note.isConnected||signal?.aborted)throw new Error('editor closed')
  if(!enabled){
    note.innerHTML='<span role="status"></span><progress class="hfMeter" aria-label="自动定位包"></progress>'
    const [line,bar]=note.children
    line.textContent=cached?'正在加载已缓存的识猫包…':'正在准备下载…'
    let last=-1
    const update=(loaded,total)=>{
      const pct=Math.floor(100*loaded/total)
      if(pct===last||!line.isConnected)return
      last=pct
      bar.max=total;bar.value=loaded
      line.textContent=pct===100?'已接收，正在校验并启动识别…':
        (cached?'加载缓存 ':'识猫包 ')+pct+'% · '+(loaded/1e6).toFixed(1)+' / '+(total/1e6).toFixed(1)+' MB'
    }
    const local=await import('./pose-local.mjs')
    const result=await local.detect(image,update,signal)
    enabled=true
    return result
  }
  return (await import('./pose-local.mjs')).detect(image)
}
