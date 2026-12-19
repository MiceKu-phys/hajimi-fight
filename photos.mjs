export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
export async function loadImage(src){
  if(typeof src!=='string')return src
  const img=new Image()
  img.src=src
  await img.decode()
  return img
}
function canvas(w,h=w){
  const c=document.createElement('canvas');c.width=w;c.height=h
  return c
}
export const width=img=>img.naturalWidth||img.width
export const height=img=>img.naturalHeight||img.height
export function region(img,x,y,w,h,angle=0){
  const W=width(img),H=height(img)
  w=clamp(w,1,W);h=clamp(h,1,H)
  return {x:clamp(x,w/2,W-w/2),y:clamp(y,h/2,H-h/2),w,h,angle}
}
function cut(img,b,size,flip=false,face=false){
  const c=canvas(size),g=c.getContext('2d')
  g.translate(size/2,size/2)
  g.scale((flip?-1:1)*size/b.w,size/b.h)
  g.rotate(-b.angle)
  // Extend border pixels for the head. Mirroring a cropped eye can create a third eye.
  const r=Math.hypot(b.w,b.h)/2,W=width(img),H=height(img)
  for(const x of [0,-1,1])for(const y of [0,-1,1]){
    if((x===-1&&b.x>=r)||(x===1&&W-b.x>=r)||(y===-1&&b.y>=r)||(y===1&&H-b.y>=r))continue
    g.save();g.translate((x>0?2*W:0)-b.x,(y>0?2*H:0)-b.y)
    g.scale(x?-1:1,y?-1:1)
    if(face&&(x||y))g.drawImage(img,x>0?W-1:0,y>0?H-1:0,x?1:W,y?1:H,0,0,W,H)
    else g.drawImage(img,0,0)
    g.restore()
  }
  // PNG cut-outs must not turn black when saved to JPEG. Extend the nearest
  // opaque texel through transparency in the sampled patch only.
  const image=g.getImageData(0,0,size,size),data=image.data
  const pixels=new Uint32Array(data.buffer)
  let any=false
  for(let i=3;i<data.length;i+=4)if(data[i]<255){any=true;break}
  if(any){
    const queue=new Int32Array(pixels.length)
    let end=0
    for(let k=0;k<pixels.length;k++)if(data[k*4+3]>127){
      data[k*4+3]=255;queue[end++]=k
    }
    function extend(k,from){
      if(data[k*4+3]<=127){pixels[k]=pixels[from];queue[end++]=k}
    }
    for(let i=0;i<end;i++){
      const k=queue[i]
      if(k%size)extend(k-1,k)
      if(k%size<size-1)extend(k+1,k)
      if(k>=size)extend(k-size,k)
      if(k+size<pixels.length)extend(k+size,k)
    }
    if(end)g.putImageData(image,0,0)
    else {
      g.resetTransform()
      g.drawImage(img,W*.42,H*.42,W*.16,H*.16,0,0,size,size)
    }
  }
  return c
}
export function patches(img,boxes,small=false){
  const flip=boxes[0].x<boxes[1].x
  return boxes.map((b,i)=>cut(img,b,small?128:i<2?512:192,i===1&&flip,i===0))
}
export const jpg=c=>c.toDataURL('image/jpeg',.92)
export function locate(img,result){
  const W=width(img),H=height(img),unit=Math.min(W,H)
  const {points=[],face,paws=[]}=result||{}
  const box=(x,y,w,h,a)=>region(img,x,y,w,h,a)
  const x=(face?.x??.5)*W,y=(face?.y??.39)*H,d=(face?.size??.55)*unit
  const [l,r,,neck,tail]=points
  let angle=face?Math.atan2((l.y-r.y)*H,(l.x-r.x)*W):0
  const head=box(x,y,d*.979,d,angle)
  if(face){
    // Centre on the nose in the local eye frame even for a cat lying on its side.
    const n=points[2],cs=Math.cos(angle),sn=Math.sin(angle)
    const shift=((n.x-(l.x+r.x)/2)*W*cs+(n.y-(l.y+r.y)/2)*H*sn)*.53
    head.x=n.x*W+sn*d*.141-cs*shift;head.y=n.y*H-cs*d*.141-sn*shift
  }
  let body=box(head.x+Math.sin(angle)*d*.318,head.y-Math.cos(angle)*d*.318,d*.49,d*.15,angle)
  if(neck?.score>.5&&tail?.score>.5&&Math.hypot((neck.x-tail.x)*W,(neck.y-tail.y)*H)>d*.6){
    const dx=(tail.x-neck.x)*W,dy=(tail.y-neck.y)*H,len=Math.hypot(dx,dy)
    body=box((neck.x+tail.x)*W/2,(neck.y+tail.y)*H/2,len*.74,len*.36,Math.atan2(dy,dx))
  }else if(neck?.score>.5&&neck.x>0&&neck.x<1&&neck.y>0&&neck.y<1){
    body=box(neck.x*W,neck.y*H,d*.5,d*.32,angle)
  }else if(!result)body=box(W*.45,H*.57,W*.43,H*.22)
  const legs=[7,10,13,16].map((k,i)=>{
    const p=paws[i],q=points[k-1]
    if(!p||!q)return {...body}
    const dx=(p.x-q.x)*W,dy=(p.y-q.y)*H
    return box(p.x*W-dx*.42,p.y*H-dy*.42,d*.22,Math.hypot(dx,dy)*.96,-Math.atan2(dx,dy))
  })
  if(face){
    head.w=head.h=d*1.34
    head.x+=Math.sin(angle)*d*.132
    head.y-=Math.cos(angle)*d*.132
  }
  return [head,body,...legs]
}
// Sample coordinates are in the original photographs. No fur swatches are bundled.
export async function preparePresets(cats){
  const [a,b,c]=await Promise.all(['ginger','gray','pair'].map(n=>loadImage('./assets/'+n+'.webp')))
  const data=[
    [a,[1047,317,278,257,-.19],[602,510,575,263],[1008,820,68,195,-.32],[842,833,68,227],[495,785,54,184,-.4],[253,815,73,249,.18]],
    [b,[249,309,354,322],[805,525,599,373],[442,895,80,224,.32],[205,901,88,199],[1201,910,95,193],[888,883,78,183]],
    [c,[1030,145,206,184],[643,285,532,237],[900,507,67,165],[970,514,49,148],[362,516,64,153],[454,512,63,131]],
    [c,[1021,790,266,236],[622,955,499,306],[904,1174,95,188],[1006,1179,76,174],[355,1175,76,166],[480,1189,80,134]]
  ]
  cats.forEach((cat,i)=>{
    const [img,...regions]=data[i]
    const boxes=regions.map(r=>region(img,...r))
    const head=boxes[0],d=head.h
    head.x+=Math.sin(head.angle)*d*.132;head.y-=Math.cos(head.angle)*d*.132
    head.w=head.h=d*1.4
    const parts=patches(img,boxes)
    cat.images=parts
    cat.thumb=jpg(parts[0])
  })
  return [a.src,b.src]
}
