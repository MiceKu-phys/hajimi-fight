const browserCanvas=()=>document.createElement('canvas')
const mirror=[1,0,2,3,4,8,9,10,5,6,7,14,15,16,11,12,13]

// Additional views use exactly the current detector. All coordinates are
// returned in the original frame. Mirror both the coordinates and the joint IDs.
export async function poseViews(img,detect,canvas=browserCanvas){
  const w=img.width,h=img.height
  const views=[await detect(img)]

  for(const [zoom,flip] of [[1,true],[.85,false],[.85,true],[1.12,false],[1.12,true]]){
    const c=canvas(),max=1024/Math.max(w,h)
    c.width=Math.round(w*max);c.height=Math.round(h*max)
    const ctx=c.getContext('2d',{willReadFrequently:true})
    ctx.fillStyle='#bababa';ctx.fillRect(0,0,c.width,c.height)
    ctx.translate(c.width/2,c.height/2);ctx.scale(flip?-zoom:zoom,zoom)
    ctx.drawImage(img,-c.width/2,-c.height/2,c.width,c.height)
    const r=await detect(c)
    const points=r.points.map((_,i)=>{
      const p=r.points[flip?mirror[i]:i]
      return {x:.5+(p.x-.5)*(flip?-1:1)/zoom,y:.5+(p.y-.5)/zoom,
        score:p.x>0&&p.x<1&&p.y>0&&p.y<1?p.score:0}
    })
    views.push({points,face:!!r.face,quality:r.quality})
  }
  return views
}

// For distant subjects, put a tighter box around the stable points and
// resample the original image. Never enlarge a full-frame close-up.
export async function focusedViews(img,detect,views,canvas=browserCanvas){
  const W=img.width,H=img.height,L=Math.max(W,H)
  const support=views[0].points.filter(p=>p.score>.5&&p.x>0&&p.x<1&&p.y>0&&p.y<1)
  if(support.length<6)return []
  const xs=support.map(p=>p.x*W),ys=support.map(p=>p.y*H)
  const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))
  const side=Math.max(.42*L,1.48*span)
  if(side>.94*L)return []
  const x=(Math.max(...xs)+Math.min(...xs)-side)/2,y=(Math.max(...ys)+Math.min(...ys)-side)/2
  const extra=[]
  for(const flip of [false,true]){
    const c=canvas()
    c.width=c.height=768
    const ctx=c.getContext('2d',{willReadFrequently:true})
    ctx.fillStyle='#bababa';ctx.fillRect(0,0,768,768)
    if(flip){ctx.translate(768,0);ctx.scale(-1,1)}
    ctx.drawImage(img,x,y,side,side,0,0,768,768)
    const r=await detect(c)

    const points=r.points.map((_,i)=>{
      const p=r.points[flip?mirror[i]:i]
      return {x:(x+side*(flip?1-p.x:p.x))/W,y:(y+side*p.y)/H,score:p.x>0&&p.x<1&&p.y>0&&p.y<1?p.score:0}
    })
    extra.push({points,face:!!r.face,quality:r.quality,focused:true})
  }
  return extra
}

const jointIds=[7,10,13,16]
const med=nums=>{
  const a=nums.slice().sort((x,y)=>x-y)
  return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2
}
const inFrame=p=>p&&p.x>0&&p.x<1&&p.y>0&&p.y<1&&Number.isFinite(p.score)

// The CPU model can give high scores to invisible joints. Require evidence
// from a local cluster of predictions and a plausible limb, not just one peak.
// Distances use a 222-unit long edge, matching pose.mjs regardless of aspect.
export function refinePose(views,w,h){
  if(!views.length||!Number.isFinite(w+h)||w<=0||h<=0)throw new RangeError('缺少姿态或照片尺寸')
  const base=views[0],unit=222/Math.max(w,h)
  const dist=(a,b)=>Math.hypot((a.x-b.x)*w,(a.y-b.y)*h)*unit
  const center=list=>({x:med(list.map(p=>p.x)),y:med(list.map(p=>p.y)),score:med(list.map(p=>p.score))})
  const fuse=i=>{
    const candidates=views.map(v=>v.points[i]).filter(p=>inFrame(p)&&p.score>.34)
    const radius=i<3?5:i<5?10:i%3===1?8:11
    const groups=candidates.map(p=>candidates.filter(q=>dist(p,q)<radius))
    const rank=g=>g.reduce((s,p)=>s+Math.min(1.25,p.score),0)
    const group=groups.sort((a,b)=>rank(b)-rank(a))[0]
    if(!group||group.length<Math.ceil(views.length/2))return {...base.points[i],score:0,votes:group?.length||0}
    const p=center(group)
    return {...p,votes:group.length,spread:med(group.map(q=>dist(p,q)))}
  }
  const points=base.points.map((_,i)=>fuse(i))
  // Resolve two paws collapsed onto a single strong response only if both
  // enlarged views independently separate them and keep the joints attached.
  const focused=views.filter(v=>v.focused)
  if(focused.length===2)for(const i of [7,13]){
    const j=i+3
    if(dist(points[i],points[j])>10)continue
    const agree=[i,j].every(k=>focused.every(v=>
      inFrame(v.points[k])&&v.points[k].score>.62&&v.points[k-1].score>.55&&v.points[k-2].score>.55
    )&&dist(focused[0].points[k],focused[1].points[k])<5)
    if(!agree||!focused.every(v=>dist(v.points[i],v.points[j])>8))continue
    for(const k of [i,j])for(let l=k-2;l<=k;l++){
      const pair=focused.map(v=>v.points[l])
      points[l]={...center(pair),votes:2,spread:dist(...pair)/2,focused:true}
    }
  }
  const [a,b,n,neck,tail]=points
  const gap=dist(a,b),noseReach=Math.max(dist(a,n),dist(b,n))
  const faceOK=base.face&&views.filter(v=>v.face).length>=views.length/2&&Math.min(a.score,b.score,n.score)>.72&&gap>5&&noseReach<1.48*gap
  const face=faceOK?base.face:null
  // Leave the two-eye mesh input empty for profiles. This model locates
  // the nose, not a separate mouth. Do not treat a mirrored eye as observed.
  const eye=a.score>b.score?a:b
  const profile=!face&&eye.score>.87&&n.score>.84&&noseReach>9&&gap<noseReach*.55&&
    eye.spread<3.5&&n.spread<3.5?{eye,nose:n}:null
  const visibleHead=!!(face||profile)
  const close=face&&gap>.32*Math.min(w,h)*unit
  const neckOK=neck.score>=.55&&neck.spread<=7&&(!face||
    Math.min(dist(a,neck),dist(b,neck))>gap*.62)
  const tailEvidence=tail.score
  const tailOK=tail.score>=.73&&tail.spread<=6&&inFrame(neck)&&dist(neck,tail)>14&&
    (tail.score>1.1||[11,14].some(i=>points[i].score>.55&&dist(tail,points[i])<Math.max(18,dist(neck,tail)*.68)))
  if(!neckOK)neck.score=0
  if(!tailOK)tail.score=0
  const paws=[null,null,null,null]
  const order=jointIds.slice().sort((i,j)=>points[j].score-points[i].score)
  for(const i of order){
    const foot=points[i],bend=points[i-1],root=points[i-2],rear=i>10
    const length=dist(root,foot),lower=dist(bend,foot)
    if(close||foot.score<.65||foot.spread>5||bend.score<.45||root.score<.42||lower<6||length<12)continue
    if(n.score>.4&&dist(foot,n)<Math.max(13,face?gap:0))continue
    if(!visibleHead&&tailOK&&neckOK){
      const trunk=dist(neck,tail)
      if(length<trunk*.37||dist(foot,rear?tail:neck)<.35*trunk)continue
      if(n.score>.4&&dist(foot,n)<trunk*.5)continue
    }
    // Hind paws under a seated cat can be inferred even under fur or a tail.
    if(rear&&!tailOK){
      if(length<23||foot.score<1&&tailEvidence>.4&&dist(foot,tail)<14)continue
      if(foot.score<.94&&(!face||foot.score<.8||bend.score<.72||dist(foot,neck)<gap*2))continue
    }
    if(rear&&tailOK&&(dist(foot,tail)<12||foot.score<.8&&dist(foot,tail)>1.3*dist(neck,tail)))continue
    if(paws.some(other=>other&&dist(foot,other)<Math.max(6,.16*length)))continue
    paws[jointIds.indexOf(i)]=foot
  }
  return {points,paws,face,profile,bodyVisible:[neckOK,tailOK]}
}

export async function detectRefined(img,detect,canvas=browserCanvas){
  const views=await poseViews(img,detect,canvas)
  views.push(...await focusedViews(img,detect,views,canvas))
  return localCheck(img,refinePose(views,img.width,img.height),canvas)
}

// Use with web/power.mjs for controlled comparisons. Only observed
// landmarks earn points, independent of any mirrored texture.
export function refinedRecognition(pose,recognition){
  const result=recognition(pose)
  if(!pose.face&&pose.profile){
    const {eye,nose}=pose.profile
    result.face=recognition({face:true,points:[eye,{score:0},nose]}).face
  }
  return result
}

// Side portrait experiment. Map the visible eye to one front-facing eye
// socket, then reflect the sampled half. Output is a texture, never evidence.
export function profilePortrait(img,{eye,nose}){
  const w=img.width,h=img.height
  const dx=(nose.x-eye.x)*w,dy=(nose.y-eye.y)*h
  const length=Math.hypot(dx,dy)
  if(length<3)throw new RangeError('侧脸参照不足')
  const src=document.createElement('canvas'),s=Math.min(1,1600/Math.max(w,h))
  src.width=Math.round(w*s);src.height=Math.round(h*s)
  const g=src.getContext('2d',{willReadFrequently:true})
  g.drawImage(img,0,0,src.width,src.height)
  const pixels=g.getImageData(0,0,src.width,src.height).data
  const portrait=document.createElement('canvas')
  const size=512
  portrait.width=portrait.height=size
  const ctx=portrait.getContext('2d'),tex=ctx.createImageData(size,size)
  const side=dx>=0?1:-1
  // Side-view UV guide normalized by eye-to-nose distance. Sample closer
  // to the back of the head above the eye to avoid projecting open sky.
  // Per row: v, then (along,down) at the midline, eye column and temple.
  const rails=[
    [0,-1.36,-.28,-1.66,-.38,-2.13,-.56],
    [.23,-.51,-.29,-.87,-.28,-1.92,-.26],
    [.40,.28,-.171,-.19,-.24,-1.56,-.05],
    [.52,.66,.022,0,0,-1.09,.25],
    [.59,.83,.082,.027,.292,-1.27,.76],
    [.68,.99,.105,.13,.48,-1.33,1.04],
    [.78,.74,.42,.22,.77,-1.29,1.31],
    [1,.37,.95,-.05,1.17,-1.08,1.47]
  ]
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=Math.abs((i+.5)/size-.5),v=(j+.5)/size
    const row=rails.findIndex(r=>r[0]>=v)
    const prev=rails[row-1],next=rails[row]
    const t=(v-prev[0])/(next[0]-prev[0])
    const k=u<=.16?1:3,f=u<=.16?u/.16:Math.min(1,(u-.16)/.24)
    const interp=a=>prev[a]*(1-t)+next[a]*t
    const nearEye=Math.exp(-(((v-.52)/.105)**2))
    const along=(interp(k)*(1-f)+interp(k+2)*f)*(1-.28*nearEye*Math.min(1,u/.105))
    const down=interp(k+1)*(1-f)+interp(k+3)*f
    const x=(eye.x*w+dx*along-side*dy*down)*s
    const y=(eye.y*h+dy*along+side*dx*down)*s
    const ix=Math.max(0,Math.min(src.width-1,Math.round(x)))
    const iy=Math.max(0,Math.min(src.height-1,Math.round(y)))
    const from=4*(iy*src.width+ix),to=4*(j*size+i)
    tex.data.set(pixels.subarray(from,from+4),to)
  }
  ctx.putImageData(tex,0,0)
  return {portrait,features:[[.34,.52],[.66,.52],[.5,.68]]}
}

// Optional local check for a missed light sock. Use only where at least two
// other detected feet give a light reference and a missing limb is plausible.
// This must never grant points for an unrelated highlight anywhere in the frame.
export function recoverSocks(pose,W,H,light){
  const {points,paws,face}=pose
  const found=paws.filter(Boolean)
  if(!face||found.length<2||found.length===4)return pose
  const at=(x,y)=>light(Math.round(x),Math.round(y))
  const d=(p,q)=>Math.hypot((p.x-q.x)*W,(p.y-q.y)*H)
  if(found.filter(p=>at(p.x*W,p.y*H)>175).length<2)return pose
  const result={...pose,points:points.slice(),paws:paws.slice()}
  for(const i of jointIds){
    const [a,b,p]=points.slice(i-2,i+1),slot=jointIds.indexOf(i)
    if(paws[slot]||p.score<.54||a.score<.45||b.score<.45||!inFrame(p))continue
    const X=Math.round(p.x*W),Y=Math.round(p.y*H),radius=Math.round(d(a,p)*.18)
    let best=18,match=null
    for(let y=Y-26;y<=Y+26;y+=2)for(let x=X-26;x<=X+26;x+=2){
      const q={x:x/W,y:y/H},move=d(p,q)
      if(move>26||x<9||x>W-10||y<9||y>H-10||d(points[2],q)<18||
        d(a,q)<d(a,b)*1.2||d(a,q)<32||d(a,q)>2*d(a,p)||
        result.paws.some(o=>o&&d(o,q)<24))continue
      for(const k of [.5,.7,1,1.3]){
        const R=Math.max(5,Math.min(15,radius*k))
        if(Math.min(x,W-x-1,y,H-y-1)<1.55*R)continue
        const ring=rho=>Array.from({length:16},(_,j)=>
          at(x+rho*R*Math.cos(j*Math.PI/8),y+rho*R*Math.sin(j*Math.PI/8))).sort((a,b)=>a-b)
        const core=ring(.63)
        if(core[7]<175)continue
        const contrast=core[3]-ring(1.55)[11]-.55*move
        if(contrast>best){best=contrast;match={...p,...q,localContrast:contrast}}
      }
    }
    if(match)result.points[i]=result.paws[slot]=match
  }
  return result
}

export function localCheck(img,pose,canvas=browserCanvas){
  const c=canvas(),s=444/Math.max(img.width,img.height)
  const W=c.width=Math.max(1,Math.round(img.width*s)),H=c.height=Math.max(1,Math.round(img.height*s))
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(img,0,0,W,H)
  const data=ctx.getImageData(0,0,W,H).data
  return recoverSocks(pose,W,H,(x,y)=>{
    const i=4*(y*W+x)
    return data[i]*.3+data[i+1]*.59+data[i+2]*.11
  })
}
