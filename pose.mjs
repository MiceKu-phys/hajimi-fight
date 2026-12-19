// The entry screen and the photo editor share the same optional runtime.
// An aborted attempt may leave verified chunks in Cache Storage, never a
// rejected promise that prevents the next attempt.
let local
export const modelSize='39 MB'
export async function modelAvailable(){
  if(local)return true
  try{return !!await window.hajimiModelCached?.()}catch{return false}
}
export async function prepareModel(progress,signal){
  if(local)return
  const module=await import('./pose-local.mjs')
  signal.throwIfAborted()
  await module.prepareModel(progress,signal)
  signal.throwIfAborted()
  local=module
}
export async function detect(image,signal){
  signal.throwIfAborted()
  return local.detect(image,signal)
}
