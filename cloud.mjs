// The release builder injects the approved HTTPS endpoint before hashing.
export const endpoint=''
export async function cloudPose(img,signal){
  const c=document.createElement('canvas'),scale=Math.min(1,384/Math.max(img.width,img.height))
  const w=c.width=Math.round(img.width*scale),h=c.height=Math.round(img.height*scale)
  if(Math.min(w,h)<16)throw Error('image dimensions')
  const g=c.getContext('2d')
  g.fillStyle='#bababa';g.fillRect(0,0,w,h);g.drawImage(img,0,0,w,h)
  const bytes=new Uint8Array(4+w*h*4),header=new DataView(bytes.buffer)
  header.setUint16(0,w);header.setUint16(2,h)
  bytes.set(g.getImageData(0,0,w,h).data,4)
  const response=await fetch(endpoint,{method:'POST',body:bytes,signal,credentials:'omit',redirect:'error',
    referrerPolicy:'no-referrer',cache:'no-store',headers:{'Content-Type':'application/octet-stream'}})
  if(!response.ok)throw Error('pose service '+response.status)
  const r=await response.json()
  if(r.points?.length!==17||r.paws?.length!==4||r.bodyVisible?.length!==2||
    !r.points.every(p=>[p.x,p.y,p.score].every(Number.isFinite)))throw Error('invalid pose')
  return r
}
