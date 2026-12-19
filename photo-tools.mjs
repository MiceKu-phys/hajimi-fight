import {clamp,locate,region} from './photos.mjs'

// Decode once, respecting the browser's EXIF orientation. Bound the working
// bitmap, not the file size or the fraction of the photo the player can select.
export function workingPhoto(source,turn=0){
  const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height
  const ratio=Math.min(1,2560/Math.max(w,h))
  const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio))
  const c=document.createElement('canvas')
  c.width=turn%2?H:W;c.height=turn%2?W:H
  const g=c.getContext('2d')
  g.translate(c.width/2,c.height/2)
  g.rotate(turn*Math.PI/2)
  g.imageSmoothingQuality='high'
  g.drawImage(source,-W/2,-H/2,W,H)
  return c
}
export function turnBox(b,W,H,turn){
  const {x,y,w,h}=b
  if(turn===2)return {...b,x:W-x,y:H-y,angle:0}
  return {...b,x:turn>0?H-y:y,y:turn>0?x:W-x,w:h,h:w,angle:0}
}
export function initialBoxes(img){
  const boxes=locate(img),d=.74*Math.min(img.width,img.height)
  boxes[0]=region(img,img.width/2,img.height*.45,d,d)
  return boxes
}

// Search the forehead, cheeks, then nearby coat. Match the local fur color,
// preferring visible fine texture over flat background, eyes or hard edges.
// This cosmetic fallback never changes the evidence used to award points.
export function coatSampler(img){
  const W=img.width,H=img.height,c=document.createElement('canvas')
  const scale=Math.min(1,512/Math.max(W,H))
  c.width=Math.max(1,Math.round(W*scale));c.height=Math.max(1,Math.round(H*scale))
  const g=c.getContext('2d',{willReadFrequently:true})
  g.drawImage(img,0,0,c.width,c.height)
  const data=g.getImageData(0,0,c.width,c.height).data
  function inspect(box){
    const cs=Math.cos(box.angle),sn=Math.sin(box.angle)
    let count=0,r=0,b=0,green=0,fine=0,edges=0
    for(let j=0;j<10;j++){
      let prev
      for(let i=0;i<14;i++){
        const dx=box.w*((i+.5)/14-.5),dy=box.h*((j+.5)/10-.5)
        const x=Math.floor((box.x+dx*cs-dy*sn)*c.width/W)
        const y=Math.floor((box.y+dx*sn+dy*cs)*c.height/H)
        const k=4*(x+y*c.width)
        if(x<0||x>=c.width||y<0||y>=c.height||data[k+3]<180){prev=undefined;continue}
        r+=data[k];green+=data[k+1];b+=data[k+2];count++
        const tone=(data[k]+2*data[k+1]+data[k+2])/4
        if(prev!==undefined){
          const d=Math.abs(tone-prev)
          fine+=Math.min(15,d)
          edges+=Math.max(0,d-30)
        }
        prev=tone
      }
    }
    const n=count||1
    return {box,color:[r/n,green/n,b/n],score:(fine-2*edges)/n-40*(1-count/140)}
  }
  return head=>{
    const cs=Math.cos(head.angle),sn=Math.sin(head.angle)
    function sample(u,v,w,h){
      const x=u*head.w,y=v*head.h
      return inspect({x:head.x+x*cs-y*sn,y:head.y+y*cs+x*sn,
        w:w*head.w,h:h*head.h,angle:head.angle})
    }
    const face=[sample(0,-.225,.32,.145),sample(-.305,.13,.16,.165),sample(.305,.13,.16,.165),
      sample(0,-.125,.23,.094)]
    const nearby=[[0,.69],[-.44,.61],[.44,.61],[-.68,.26],[.68,.26]].map(([u,v])=>sample(u,v,.45,.26))
    const reference=face.reduce((a,b)=>a.score>=b.score?a:b)
    for(const patch of nearby){
      const distance=Math.hypot(...patch.color.map((v,i)=>v-reference.color[i]))
      patch.score+=1.1-distance*.065
    }
    const best=[...face,...nearby].sort((a,b)=>b.score-a.score)[0].box
    return region(img,best.x,best.y,best.w,best.h,best.angle)
  }
}

export function fitFace(b,W,H){
  return {...b,x:clamp(b.x,0,W),y:clamp(b.y,0,H),
    w:clamp(b.w,.01*W,1.5*W),h:clamp(b.h,.01*H,1.5*H)}
}
export function scaleFace(b,factor,W,H){
  const f=clamp(factor,Math.max(.01*W/b.w,.01*H/b.h),Math.min(1.5*W/b.w,1.5*H/b.h))
  return fitFace({...b,w:b.w*f,h:b.h*f},W,H)
}

// Keep the diagonal corner fixed, including for a tilted face box.
export function resizeFace(b,sx,sy,dx,dy,W,H){
  const cs=Math.cos(b.angle),sn=Math.sin(b.angle)
  const next=fitFace({...b,w:b.w+sx*(cs*dx+sn*dy),h:b.h+sy*(cs*dy-sn*dx)},W,H)
  const u=sx*(next.w-b.w)/2,v=sy*(next.h-b.h)/2
  return fitFace({...next,x:b.x+cs*u-sn*v,y:b.y+sn*u+cs*v},W,H)
}

export function bindCrop(photo,current,change,locked,remember){
  const pointers=new Map()
  let start,changed=false
  const reset=()=>{pointers.clear();start=null;changed=false}
  function point(e){
    const r=photo.getBoundingClientRect(),{width,height}=photo.querySelector('canvas')
    return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height,px:width/r.width}
  }
  function measure(){
    const [a,b]=pointers.values()
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  photo.onpointerdown=e=>{
    if(locked()||e.button!==0||pointers.size>=2||(!start&&pointers.size))return
    const p=point(e),b=current()
    pointers.set(e.pointerId,p);photo.setPointerCapture(e.pointerId)
    if(pointers.size===2){start={...measure(),b};return}
    const corner=e.target.dataset.corner
    const dx=p.x-b.x,dy=p.y-b.y,cs=Math.cos(b.angle),sn=Math.sin(b.angle)
    const outside=Math.abs(dx*cs+dy*sn)>b.w/2||Math.abs(dy*cs-dx*sn)>b.h/2
    // A second finger may still start a pinch, but never recenter on a tap.
    start={...p,b,corner,outside:!corner&&outside}
  }
  photo.onpointermove=e=>{
    if(locked()||!start||!pointers.has(e.pointerId))return
    const p=point(e),{width:W,height:H}=photo.querySelector('canvas')
    pointers.set(e.pointerId,p)
    const {b,corner,x,y,outside}=start
    const pair=pointers.size===2?measure():null
    if(outside)return
    if(!start.moving){
      const dist=pair?Math.abs(pair.d-start.d):Math.hypot(p.x-x,p.y-y)
      if(dist<p.px*(e.pointerType==='touch'?7:4))return
      if(!changed)remember()
      changed=true;start.moving=true
    }
    if(pair)change(scaleFace(b,pair.d/start.d,W,H))
    else if(corner)change(resizeFace(b,corner[1]==='e'?1:-1,corner[0]==='s'?1:-1,p.x-x,p.y-y,W,H))
    else change(fitFace({...b,x:b.x+p.x-x,y:b.y+p.y-y},W,H))
  }
  photo.onpointerup=photo.onpointercancel=photo.onlostpointercapture=e=>{
    if(!pointers.delete(e.pointerId))return
    start=null // Ignore the remaining finger until it lifts.
    if(!pointers.size)reset()
  }
  return reset
}
