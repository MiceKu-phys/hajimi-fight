// Only compact game data travels to the room. No original photo or remote URL.
import {base,validOutline} from './outline.mjs'
import {loadImage,clamp} from './photos.mjs'
import {perks} from './perks.mjs'
import {count} from './power.mjs'

const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const decode=str=>Uint8Array.from(atob(str.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
function check(ok){if(!ok)throw Error('邀请链接不完整或版本不兼容')}
function canvas(w,h){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el
}
const tiles=[[0,0,48,48],[0,48,24,12],[24,48,6,12],[30,48,6,12],[36,48,6,12],[42,48,6,12]]
async function thumbnail(cat){
  const atlas=canvas(48,60),g=atlas.getContext('2d')
  const parts=await Promise.all([cat.face,cat.fur,...(cat.legs||[])].map(loadImage))
  tiles.forEach((box,i)=>g.drawImage(parts[i]||parts[1],...box))
  // Skip ICC profiles and other container metadata; only send the VP8 pixels.
  for(const quality of [.46,.28,.14]){
    const src=atlas.toDataURL('image/webp',quality)
    if(!src.startsWith('data:image/webp;'))break
    const data=decode(src.split(',')[1]),view=new DataView(data.buffer)
    for(let i=12;i+8<=data.length;){
      const size=view.getUint32(i+4,true)
      if(view.getUint32(i)===0x56503820&&size<=570)return 'w'+encode(data.slice(i+8,i+8+size))
      i+=8+size+(size%2)
    }
  }
  // Browsers without a WebP encoder can still exchange a small RGB332 image.
  const tiny=canvas(24,30),ctx=tiny.getContext('2d')
  ctx.drawImage(atlas,0,0,24,30)
  const rgba=ctx.getImageData(0,0,24,30).data
  return 'r'+encode(Uint8Array.from({length:720},(_,i)=>
    (rgba[4*i]&224)|((rgba[4*i+1]>>3)&28)|(rgba[4*i+2]>>6)))
}
function atlasBytes(value){
  const bytes=decode(value.slice(1))
  if(value[0]==='r')check(bytes.length===720)
  else{
    const v=new DataView(bytes.buffer)
    check(value[0]==='w'&&bytes.length>=10&&bytes.length<=570&&
      v.getUint16(6,true)===48&&v.getUint16(8,true)===60)
  }
  return bytes
}
async function unpackAtlas(value){
  const bytes=atlasBytes(value),atlas=canvas(48,60),g=atlas.getContext('2d')
  if(value[0]==='r'){
    const tiny=canvas(24,30),ctx=tiny.getContext('2d'),image=ctx.createImageData(24,30)
    bytes.forEach((n,i)=>image.data.set([(n>>5)*255/7,((n>>2)&7)*255/7,(n&3)*85,255],4*i))
    ctx.putImageData(image,0,0);g.drawImage(tiny,0,0,48,60)
  }else{
    // Only a single, small, lossy VP8 frame from our canvas encoder.
    const riff=new Uint8Array(20+bytes.length+bytes.length%2),header=new DataView(riff.buffer)
    riff.set(new TextEncoder().encode('RIFF    WEBPVP8 '))
    header.setUint32(4,riff.length-8,true);header.setUint32(16,bytes.length,true)
    riff.set(bytes,20)
    const url=URL.createObjectURL(new Blob([riff],{type:'image/webp'}))
    try{g.drawImage(await loadImage(url),0,0)}finally{URL.revokeObjectURL(url)}
  }
  return tiles.map(([x,y,w,h])=>{
    const part=canvas(w,h)
    part.getContext('2d').drawImage(atlas,x,y,w,h,0,0,w,h)
    return part
  })
}
export async function packCat(c){
  if(c.index!=null)return 'p'+c.index
  const {face,body}=c.recognition??{face:.5,body:.5}
  const paws=c.paws.reduce((n,p,i)=>n|(Number(!!p)<<i),0)
  const points=[...(c.features||[[.35,.52],[.65,.52],[.5,.69]]),...(c.outline||base)]
  const data=[c.name,c.stripe,c.sharp,count(c),paws,c.build??null,face,body,c.perks||[],
    Math.round(100*clamp(c.faceAspect||1,.9,1.1)),encode(points.flat().map(n=>Math.round(clamp(n)*255)))]
  return encode(new TextEncoder().encode(JSON.stringify(data)))+'~'+await thumbnail(c)
}
export function readCat(token,presets){
  check(typeof token==='string'&&token.length<=1500&&/^[\w~-]+$/.test(token))
  if(/^p[0-3]$/.test(token))return presets[+token[1]]
  const parts=token.split('~')
  check(parts.length===2&&parts[0].length<=512&&parts[1].length<=3000)
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(parts[0])))
  check(Array.isArray(data)&&data.length===11)
  atlasBytes(parts[1])
  const [name,stripe,sharp,ratedPaws,mask,build,face,body,list,aspect,points]=data
  const int=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
  check(typeof name==='string'&&name.length>0&&name.length<=12&&int(stripe,100)&&int(sharp,100)&&
    int(ratedPaws,4)&&int(mask,15)&&(build===null||int(build,2))&&int(aspect,110)&&aspect>=90&&
    [face,body].every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&typeof points==='string'&&
    Array.isArray(list)&&list.length<=5&&list.every(id=>typeof id==='string'&&Object.hasOwn(perks,id)))
  const bytes=decode(points)
  check(bytes.length===30)
  const pairs=Array.from({length:15},(_,i)=>[bytes[2*i]/255,bytes[2*i+1]/255])
  const outline=pairs.slice(3)
  return {name,stripe,sharp,ratedPaws,paws:[1,2,4,8].map(b=>!!(mask&b)),build,
    recognition:{face,body},perks:list,faceAspect:aspect/100,features:pairs.slice(0,3),
    outline:validOutline(outline)?outline:base}
}
export async function unpackCat(token,presets){
  const cat=readCat(token,presets)
  if(cat.index!=null)return cat
  return {...cat,images:await unpackAtlas(token.split('~')[1])}
}
export function pickRival(cats,player,draw=Math.random()){
  const pool=cats.filter(c=>c!==player)
  return pool[Math.floor(draw*pool.length)]
}
