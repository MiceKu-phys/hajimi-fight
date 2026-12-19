import {clamp} from './photos.mjs'
import {turnBox} from './photo-tools.mjs'

// Interleave four mirrored copies of one circular sample on a periodic grid.
// The feather reaches zero, with zero slope, at the rim. Transparent pixels
// carry no weight. Equal boundary texels keep the atlas continuous on wrap.
export function blendCoat(source,n){
  const size=n*2,out=new Uint8ClampedArray(size*size*4)
  let red=0,green=0,blue=0,total=0
  const weights=new Float32Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i,x=(2*i+1-n)/n,y=(2*j+1-n)/n
    const a=Math.max(0,1-x*x-y*y)**2*source[k*4+3]/255
    weights[k]=a
    red+=source[4*k]*a;green+=source[4*k+1]*a;blue+=source[4*k+2]*a;total+=a
  }
  if(total<1)return null
  const color=[red,green,blue].map(c=>Math.round(c/total))
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x*3/(size-1),v=y*3/(size-1)
    const ix=Math.floor(u),iy=Math.floor(v)
    let sum=0,r=0,g=0,b=0
    for(let j=iy;j<=iy+1;j++)for(let i=ix;i<=ix+1;i++){
      const dx=(u-i)*.56,dy=(v-j)*.56
      const px=Math.floor(n*(.5+dx*(i%3===1?-1:1)))
      const py=Math.floor(n*(.5+dy*(j%3===2?-1:1)))
      if(px<0||py<0||px>=n||py>=n)continue
      const k=py*n+px,a=weights[k]
      sum+=a;r+=source[4*k]*a;g+=source[4*k+1]*a;b+=source[4*k+2]*a
    }
    const k=4*(y*size+x)
    out[k]=sum?r/sum:color[0];out[k+1]=sum?g/sum:color[1];out[k+2]=sum?b/sum:color[2];out[k+3]=255
  }
  return {pixels:out,color}
}

function texture(img,{x,y,d},size){
  const canvas=document.createElement('canvas'),n=size/2
  canvas.width=canvas.height=n
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(img,x-d/2,y-d/2,d,d,0,0,n,n)
  const result=blendCoat(ctx.getImageData(0,0,n,n).data,n)
  if(!result)return null
  canvas.width=canvas.height=size
  ctx.putImageData(new ImageData(result.pixels,size,size),0,0)
  return {canvas,color:result.color}
}

export function coatPicker(photo,panel,refresh){
  const circle=document.createElement('div')
  circle.id='coatCircle';circle.setAttribute('aria-hidden','true')
  photo.append(circle)
  const pick=panel.querySelector('#pickCoat'),auto=panel.querySelector('#autoCoat')
  const swatch=panel.querySelector('#swatch'),scale=panel.querySelector('#coatSize')
  const feedback=panel.querySelector('small')
  let selected=null,sample,drag,cache,previous,diameter
  const enabled=()=>pick.getAttribute('aria-pressed')==='true'
  function enable(value){
    pick.setAttribute('aria-pressed',String(value))
    photo.classList.toggle('pickingCoat',value)
  }
  function move(e){
    const r=photo.getBoundingClientRect(),img=photo.querySelector('canvas')
    diameter??=sample.d/Math.min(img.width,img.height)
    selected={x:clamp((e.clientX-r.left)/r.width)*img.width,y:clamp((e.clientY-r.top)/r.height)*img.height}
    refresh()
  }
  // Isolate fur gestures from the face's drag and pinch handler.
  photo.addEventListener('pointerdown',e=>{
    if(document.getElementById('pinNose')?.getAttribute('aria-pressed')==='true')return
    if(!enabled()&&e.target!==circle)return
    e.stopImmediatePropagation()
    if(drag!=null)return
    drag=e.pointerId;photo.setPointerCapture(drag)
    move(e)
  },true)
  for(const type of ['pointermove','pointerup','pointercancel','lostpointercapture']){
    photo.addEventListener(type,e=>{
      if(e.pointerId!==drag)return
      e.stopImmediatePropagation()
      if(type==='pointermove')move(e)
      else {drag=null;enable(false)}
    },true)
  }
  pick.onclick=()=>{
    document.getElementById('pinNose')?.setAttribute('aria-pressed','false')
    enable(!enabled())
  }
  auto.onclick=()=>{selected=diameter=null;enable(false);refresh()}
  scale.oninput=()=>{diameter=Number(scale.value)/100;selected??={x:sample.x,y:sample.y};refresh()}
  function locate(img,box){
    const W=img.width,H=img.height,unit=Math.min(W,H)
    const d=unit*(diameter??clamp(Math.min(box.w,box.h)/unit,.075,.19))
    const x=clamp((selected||box).x,d/2,W-d/2),y=clamp((selected||box).y,d/2,H-d/2)
    sample={x,y,d}
    Object.assign(circle.style,{width:100*d/W+'%',height:100*d/H+'%',left:100*x/W+'%',top:100*y/H+'%'})
    scale.value=100*d/unit
  }
  function apply(img,parts,full=false){
    const key=[sample.x,sample.y,sample.d,full].join(',')
    if(previous!==img||cache?.key!==key){
      cache={key,result:texture(img,sample,full?384:128)}
      previous=img
    }
    const result=cache.result
    swatch.style.background=result?'rgb('+result.color.join(',')+')':'transparent'
    feedback.textContent=!result?'这里是透明区域，请挪到毛发上。':selected?'已手动取毛 · 拖动蓝圈可修改':'自动取毛 · 拖蓝圈或点「取毛色」'
    if(result)parts[1]=result.canvas
    // A deliberate swatch override applies even to detected feet. Keep the
    // observed paw flags and stats intact, but drop their old image patches.
    if(result&&selected)parts.length=2
    return parts
  }
  return {locate,apply,turn(W,H,turn){
    if(selected)selected=turnBox({...selected,w:0,h:0},W,H,turn)
    enable(false)
  },cancel:()=>enable(false)}
}
