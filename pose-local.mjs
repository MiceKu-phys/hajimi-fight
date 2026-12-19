let runtime,ready=false
export const modelSize='66 MB'
export async function modelAvailable(){return ready}
async function load(progress,signal){
  const ort=await import('./vendor/ort.wasm.min.mjs')
  ort.env.wasm.numThreads=1
  const bytes=restoreModel(await loadModel(ort,progress,signal))
  signal?.throwIfAborted()
  const session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']})
  return {session,ort}
}
async function modelBytes(ort,progress,signal){
  const response=await fetch('./vendor/animal.onnx',{signal})
  if(!response.ok)throw Error('Missing model')
  return new Uint8Array(await response.arrayBuffer())
}
export async function prepareModel(progress,signal){
  // Cancelled downloads can be retried immediately, even before the old
  // fetch rejects. A late rejection must never clear a newer attempt.
  signal?.throwIfAborted()
  if(!runtime||runtime.signal?.aborted&&!ready){
    const request={signal,promise:load(progress,signal)}
    runtime=request
    request.promise.then(()=>{if(runtime===request)ready=true},()=>{
      if(runtime===request)runtime=null
    })
  }
  return runtime.promise
}
const size=256, plane=size*size
export async function detect(img,signal){
  const {session,ort}=await prepareModel(null,signal)
  signal?.throwIfAborted()
  return runPose(img,session,ort)
}
export async function runPose(img,session,ort,canvas=()=>document.createElement('canvas')){
  // Rotate only the small inference input. Map all landmarks back into the
  // unmodified original, including the paws and the angle of the eye line.
  const front=await infer(img,session,ort,0,canvas)
  if(front.face&&front.quality>.96&&front.upright>.5)return front
  let best=front
  for(const angle of [Math.PI,Math.PI/2,-Math.PI/2]){
    const other=await infer(img,session,ort,angle,canvas)
    if(other.face&&other.quality>.72&&(!best.face||other.quality>best.quality+.06))best=other
  }
  // A turned head and visible feet may have different best orientations.
  if(best!==front&&front.paws.filter(Boolean).length>best.paws.filter(Boolean).length){
    best.paws=front.paws
    best.points.splice(5,12,...front.points.slice(5))
  }
  return best
}
async function infer(img,session,ort,angle,canvas){
  const c=canvas()
  c.width=c.height=size
  const g=c.getContext('2d')
  const scale=222/Math.max(img.width,img.height)
  const w=img.width*scale,h=img.height*scale
  g.fillStyle='#bababa';g.fillRect(0,0,size,size)
  g.translate(128,128);g.rotate(angle);g.drawImage(img,-w/2,-h/2,w,h)
  const cs=Math.cos(angle),sn=Math.sin(angle)
  const pixels=g.getImageData(0,0,size,size).data, input=new Float32Array(3*plane)
  const mean=[123.675,116.28,103.53],std=[58.395,57.12,57.375]
  for(let i=0;i<plane;i++) for(let j=0;j<3;j++) input[plane*j+i]=(pixels[4*i+j]-mean[j])/std[j]
  const results=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',input,[1,3,size,size])})
  const [xs,ys]=session.outputNames.map(key=>results[key].data)
  function peak(axis,i){
    const arr=axis.subarray(i*512,(i+1)*512)
    const value=Math.max(...arr)
    return [arr.indexOf(value)/2-128,value]
  }
  const points=Array.from({length:17},(_,i)=>{
    const [x,sx]=peak(xs,i),[y,sy]=peak(ys,i)
    return {x:(cs*x+sn*y)/w+.5,y:(cs*y-sn*x)/h+.5,score:Math.min(sx,sy)}
  })
  const inside=(p,s)=>p.score>s && p.x>0 && p.y>0 && p.x<1 && p.y<1
  const dist=(p,q)=>Math.hypot((p.x-q.x)*w,(p.y-q.y)*h)
  const [l,r,nose]=points
  // Side profiles and backs often produce two nearly coincident "eyes".
  const gap=dist(l,r),snout=(dist(l,nose)+dist(r,nose))*.5
  const dx=(l.x-r.x)*w,dy=(l.y-r.y)*h
  const vertical=(dx*(nose.y-l.y)*h-dy*(nose.x-l.x)*w)/Math.max(1,gap*gap)
  const upright=(dx*cs-dy*sn)/Math.max(1,gap)
  const quality=(l.score+r.score+nose.score)/3+.11*upright
  const eyes=vertical>.11&&inside(l,.36)&&inside(r,.36)&&inside(nose,.35)&&gap>6&&snout<gap*1.45
  const face=eyes?{x:(l.x+r.x)/2,y:(l.y+r.y)/2+dist(l,r)*.22/h,
    size:Math.min(1,dist(l,r)*2.55/Math.min(w,h))}:null
  const seen=[]
  const paws=[7,10,13,16].map(i=>{
    const p=points[i]
    const ok=inside(p,.52)&&inside(points[i-1],.4)&&inside(points[i-2],.38)&&dist(p,points[i-1])>6 &&
      (!eyes||dist(l,r)<.32*Math.min(w,h)) && (!inside(nose,.25)||dist(p,nose)>22) &&
      !seen.some(other=>dist(p,other)<8)
    if(ok)seen.push(p)
    return ok?p:null
  })
  return {face,paws,points,quality,upright}
}

const wasmFile = "vendor/ort-wasm-simd-threaded.wasm", binary = {"vendor/animal.0.bin": {"size": 10485760, "hash": "tgfLyy4NePa/nd2gLo7Udy0+SL21Uuoq109AWRrBOnE="}, "vendor/animal.1.bin": {"size": 10485760, "hash": "jnmodgEdSaRTMgDnIagvaBdlAMUnOfSiEDi+aLjIFG0="}, "vendor/animal.2.bin": {"size": 6292364, "hash": "nqY0SiHmmbBEeiVJvw1+KJo2m0bv9kR/oZNxLZ50M8U="}, "vendor/ort-wasm-simd-threaded.wasm": {"size": 11246032, "hash": "IH0CvkWRwVawqY8CTz1YAFtbBMkidNdZ+zkDOMY1Weo="}}
// Fetch each large file once. Reuse the service worker's content-addressed
// cache, including complete chunks left behind by an interrupted download.
async function loadModel(ort,progress,signal) {
  const scope = new URL('./',import.meta.url)
  let cache
  try { cache=await caches.open('hajimi-assets:'+scope.href) } catch {}
  const total=Object.values(binary).reduce((n,f)=>n+f.size,0)
  const bytes=new Uint8Array(total-binary[wasmFile].size)
  let done=0,offset=0
  for(const [file,{size,hash}] of Object.entries(binary)){
    signal?.throwIfAborted?.()
    const key=new URL('.hf-cache/'+encodeURIComponent(hash)+'/'+file,scope)
    const hit=await cache?.match(key).catch(()=>null)
    // Separate URL bypasses the normal integrity-buffered path so slow mobile
    // downloads report bytes before completing. Verify before execution or cache.
    const response=hit||await fetch(new URL(file+'?stream=1',scope),{signal,redirect:'error'})
    if(!response.ok)throw Error('Missing model file')
    const part=file===wasmFile?new Uint8Array(size):bytes.subarray(offset,offset+size)
    let used=0
    function append(value){
      part.set(value,used)
      used+=value.length
      progress?.(done+used,total)
    }
    if(response.body?.getReader){
      const reader=response.body.getReader()
      while(true){
        const chunk=await reader.read()
        if(chunk.done)break
        append(chunk.value)
      }
    }else append(new Uint8Array(await response.arrayBuffer()))
    if(used!==size||btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',part))))!==hash){
      if(hit)await cache.delete(key)
      throw Error('Damaged model chunk')
    }
    if(cache&&!hit)await cache.put(key,new Response(part,{headers:{
      'Content-Type':file===wasmFile?'application/wasm':'application/octet-stream'
    }})).catch(()=>{})
    done+=size
    if(file===wasmFile)ort.env.wasm.wasmBinary=part
    else offset+=size
  }
  signal?.throwIfAborted?.()
  return bytes
}

// Only the beta download uses FP16 storage. Restore the original tensor layout
// for WASM, including on mobile browsers that lack Float16Array.
export function restoreModel(src){
  const header=new DataView(src.buffer,src.byteOffset,src.byteLength)
  const count=header.getUint32(0,true)
  const floats=new Float32Array(65536)
  for(let h=0;h<65536;h++){
    const sign=h&32768?-1:1,exp=(h>>>10)&31,m=h&1023
    floats[h]=sign*(exp===0?m*2**-24:exp===31?NaN:(1024+m)*2**(exp-25))
  }
  let size=src.length-4-8*count
  for(let i=0;i<count;i++)size+=(header.getUint32(8+8*i,true)-header.getUint32(4+8*i,true))/2
  if(size<1||size>65000000)throw Error('Invalid model size')
  const out=new Uint8Array(size)
  const view=new DataView(out.buffer)
  let pos=4+8*count,dest=0
  for(let i=0;i<count;i++){
    const start=header.getUint32(4+8*i,true),end=header.getUint32(8+8*i,true)
    if(start<dest||end<=start||end>out.length||(end-start)%4)throw Error('Invalid tensor range')
    const gap=start-dest
    out.set(src.subarray(pos,pos+gap),dest)
    pos+=gap
    for(let j=start;j<end;j+=4,pos+=2)view.setFloat32(j,floats[header.getUint16(pos,true)],true)
    dest=end
  }
  if(out.length-dest!==src.length-pos)throw Error('Invalid model length')
  out.set(src.subarray(pos),dest)
  return out
}
