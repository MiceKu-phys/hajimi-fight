import {clamp,patches} from './photos.mjs'

// Store controls in the unwarped crop. Map through its true pixel aspect
// before computing angles, so rectangular selections don't tilt the face.
export function inCrop(box,x,y){
  const c=Math.cos(box.angle),s=Math.sin(box.angle)
  return [.5+((x-box.x)*c+(y-box.y)*s)/box.w,.5+((y-box.y)*c-(x-box.x)*s)/box.h]
}
export function inPhoto(box,[u,v]){
  const c=Math.cos(box.angle),s=Math.sin(box.angle),x=(u-.5)*box.w,y=(v-.5)*box.h
  return [box.x+x*c-y*s,box.y+x*s+y*c]
}
export const defaults=[[.34,.52],[.66,.52],[.5,.69]]
// side = -1 copies screen left, +1 copies screen right. The hidden eye
// contributes nothing. Map the visible eye and nose to the same two sockets.
export function solveFace(box,{points,side=0,profile=false}){
  const [a,b,n]=points.map(p=>inPhoto(box,p))
  const eye=side>0?b:a
  const dx=side?n[0]-eye[0]:b[0]-a[0],dy=side?n[1]-eye[1]:b[1]-a[1]
  const dist=Math.hypot(dx,dy)
  if(dist<Math.max(3,Math.min(box.w,box.h)*.044))return null
  const w=dist/(side?Math.hypot(.16,.17):.32)
  const angle=Math.atan2(dy,dx)-(side?Math.atan2(.17,-side*.16):0)
  const c=Math.cos(angle),s=Math.sin(angle)
  const [u,v]=side?[.16*side,.02]:[-.16,.02]
  const crop={x:eye[0]-w*(c*u-s*v),y:eye[1]-w*(s*u+c*v),w,h:w,angle}
  const [nx,ny]=inCrop(crop,...n)
  if(!side&&(ny<.584||ny>.88||Math.abs(nx-.5)>.21||Math.cos(angle-box.angle)<.15))return null
  return {crop,side,profile,offset:side?0:nx-.5,ny,features:[[.34,.52],[.66,.52],[.5,clamp(ny,.635,.755)]]}
}

// The eyes define a similarity transform. Ease the remaining nose offset
// into the muzzle below the eyes, leaving the eye line and forehead intact.
export function sourceAt(plan,v){
  const y=plan.features[2][1],t=clamp((v-.52)/(y-.52))
  const weight=t*t*(3-2*t)
  return [plan.offset*weight,v+(plan.ny-y)*t]
}
// A true profile has background between the brow and the vertical line
// through the nose. Stay inside the visible cheek, then mirror that patch.
// Rows: output height, source positions at temple, eye column and center.
const rails=[
  [0,  .018,.172, .102,.19, .14,.212],
  [.22,.032,.232, .145,.263, .18,.295],
  [.39,.102,.39, .254,.39, .282,.42],
  [.52,.167,.53, .34,.52, .374,.55],
  [.60,.145,.65, .328,.60, .397,.622],
  [.665,.108,.727, .326,.688, .46,.676],
  [.69,.11,.76, .325,.72, .50,.69],
  [.75,.105,.799, .315,.755, .454,.727],
  [.83,.082,.87, .265,.815, .373,.785],
  [1,.04,.99, .156,.922, .25,.882]
]
export function profileRow(v){
  let k=1
  while(k<rails.length-1&&rails[k][0]<v)k++
  const a=rails[k-1],b=rails[k],f=(v-a[0])/(b[0]-a[0])
  return a.slice(1).map((x,i)=>x+f*(b[i+1]-x))
}
function profileHalf(source,ctx,side){
  const n=source.width,src=source.getContext('2d').getImageData(0,0,n,n).data
  const image=ctx.createImageData(n,n),data=image.data
  for(let j=0;j<n;j++){
    const row=profileRow((j+.5)/n)
    for(let i=0;i<n/2;i++){
      const u=(i+.5)/n,k=u<.34?0:2
      const t=k?(u-.34)/.16:clamp((u-.08)/.26)
      const x=row[k]+(row[k+2]-row[k])*t
      const y=row[k+1]+(row[k+3]-row[k+1])*t
      const idx=(Math.floor(y*n)*n+Math.floor((side<0?x:1-x)*n))*4
      for(let c=0;c<4;c++)data[(j*n+i)*4+c]=data[(j*n+n-i-1)*4+c]=src[idx+c]
    }
  }
  ctx.putImageData(image,0,0)
}

// patches also expects a body region, which is unused for a face-only crop.
export const portraitCrop=(img,box)=>patches(img,[box,box])[0]
export function renderFace(img,plan){
  const source=portraitCrop(img,plan.crop)
  const size=source.width,out=document.createElement('canvas')
  out.width=out.height=size
  const ctx=out.getContext('2d')
  if(plan.side&&plan.profile)profileHalf(source,ctx,plan.side)
  else if(plan.side){
    const x=plan.side<0?0:size/2
    ctx.drawImage(source,x,0,size/2,size,x,0,size/2,size)
    ctx.translate(size,0);ctx.scale(-1,1)
    ctx.drawImage(source,x,0,size/2,size,x,0,size/2,size)
  }else{
    for(let i=0;i<size;i++){
      const [dx,v]=sourceAt(plan,(i+.5)/size)
      const y=clamp(v*size-.5,0,size-1)
      ctx.drawImage(source,0,y,size,1,-dx*size,i,size,1)
      if(dx)ctx.drawImage(source,dx>0?size-1:0,y,1,1,dx>0?size*(1-dx)-1:0,i,Math.abs(dx)*size+1,1)
    }
  }
  return {portrait:out,features:plan.features}
}
