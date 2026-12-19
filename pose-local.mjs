let runtime
async function load(){
  const ort=await import('./vendor/ort.wasm.min.mjs')
  ort.env.wasm.numThreads=1
  const session=await ort.InferenceSession.create(await loadModel(),{executionProviders:['wasm']})
  return {session,ort}
}
const size=256, plane=size*size
export async function detect(img){
  runtime??=load().catch(e=>{runtime=null;throw e})
  const {session,ort}=await runtime
  // Rotate only the small inference input. Map all landmarks back into the
  // unmodified original, including the paws and the angle of the eye line.
  const front=await infer(img,session,ort,0)
  if(front.face&&front.quality>.96&&front.upright>.5)return front
  let best=front
  for(const angle of [Math.PI,Math.PI/2,-Math.PI/2]){
    const other=await infer(img,session,ort,angle)
    if(other.face&&other.quality>.72&&(!best.face||other.quality>best.quality+.06))best=other
  }
  // A turned head and visible feet may have different best orientations.
  if(best!==front&&front.paws.filter(Boolean).length>best.paws.filter(Boolean).length){
    best.paws=front.paws
    best.points.splice(5,12,...front.points.slice(5))
  }
  return best
}
async function infer(img,session,ort,angle){
  const c=document.createElement('canvas')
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

const chunks = {"vendor/animal.0.bin": 20971520, "vendor/animal.1.bin": 20971520, "vendor/animal.2.bin": 12535080}
async function loadModel() {
  const bytes = new Uint8Array(Object.values(chunks).reduce((a,b) => a + b, 0))
  let offset = 0
  for (const [file, size] of Object.entries(chunks)) {
    const response = await fetch('./' + file)
    if (!response.ok) throw new Error('Missing model chunk')
    const part = new Uint8Array(await response.arrayBuffer())
    if (part.length !== size) throw new Error('Unexpected model length')
    bytes.set(part, offset)
    offset += size
  }
  return bytes
}
