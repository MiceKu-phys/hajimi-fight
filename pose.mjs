// The optional model stays completely out of the initial download.
let enabled = false
export async function detect(image) {
  const note = document.getElementById('note')
  if (!enabled && !await window.hajimiModelCached()) {
    if (!note?.isConnected) throw new Error('editor closed')
    note.textContent = '可直接手动框选，照片仅留在本机。'
    const load = document.createElement('button')
    load.textContent = '下载自动定位包（约 66 MB）'
    note.append(' ', load)
    await new Promise((resolve, reject) => {
      // The editor replaces the note on manual calibration or on leaving.
      const observer = new MutationObserver(() => {
        if (!load.isConnected) stop()
      })
      const dialog = document.getElementById('modal')
      function finish() {
        observer.disconnect()
        dialog.removeEventListener('close', stop)
      }
      function stop() { finish(); reject(new Error('manual mode')) }
      dialog.addEventListener('close', stop, {once:true})
      observer.observe(document.getElementById('box'), {childList:true, subtree:true})
      load.onclick = () => { finish(); resolve() }
    })
  }
  if (!note?.isConnected) throw new Error('editor closed')
  note.textContent = '正在准备本机自动定位…'
  const local = await import('./pose-local.mjs')
  const result = await local.detect(image)
  enabled = true
  return result
}
