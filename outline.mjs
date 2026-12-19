import {clamp} from './photos.mjs'

// Clockwise in the level crop. Width, jaw and ear height are independent.
export const base=[[.5,.215],[.66,.24],[.891,.079],[.864,.42],[.875,.602],[.752,.807],
  [.5,.906],[.248,.807],[.125,.602],[.136,.42],[.109,.079],[.34,.24]]
export const presetsOutline=[
  [[.48,.201],[.62,.19],[.866,.01],[.851,.379],[.86,.604],[.73,.78],[.5,.895],[.242,.779],[.079,.609],[.09,.37],[.066,.012],[.33,.2]],
  [[.5,.23],[.675,.245],[.886,.146],[.859,.435],[.912,.63],[.799,.816],[.506,.916],[.219,.812],[.105,.615],[.14,.445],[.105,.136],[.325,.24]],
  [[.5,.23],[.651,.24],[.9,.068],[.899,.412],[.89,.61],[.725,.801],[.51,.88],[.279,.805],[.096,.615],[.123,.424],[.128,.074],[.352,.241]],
  [[.5,.25],[.647,.246],[.832,.16],[.84,.363],[.913,.61],[.726,.806],[.526,.889],[.271,.815],[.096,.59],[.175,.368],[.198,.176],[.35,.256]]
]
export const presetFeatures=[
  [[.318,.48],[.658,.47],[.504,.678]],
  [[.354,.55],[.664,.56],[.506,.696]],
  [[.35,.529],[.672,.528],[.518,.706]],
  [[.402,.523],[.653,.52],[.541,.65]]
]
export function featurePoints(box,points,W,H){
  const cs=Math.cos(box.angle),sn=Math.sin(box.angle)
  const local=p=>{
    const x=p.x*W-box.x,y=p.y*H-box.y
    return [.5+(cs*x+sn*y)/box.w,.5+(cs*y-sn*x)/box.h]
  }
  const eyes=points?.[0]&&points[1]?[local(points[1]),local(points[0])]:[[.35,.52],[.65,.52]]
  const nose=points?.[2]?local(points[2]):[.5,.697]
  if(eyes.some(([u,v])=>u<.14||u>.86||v<.28||v>.73))eyes.splice(0,2,[.35,.52],[.65,.52])
  return [...eyes,[clamp(nose[0],.314,.686),clamp(nose[1],.52,.797)]]
}
export function validOutline(points){
  const x=.5,y=.55
  return points.length===12&&points.every(([a,b],i)=>{
    const [c,d]=points[(i+1)%points.length]
    return a>=0&&a<=1&&b>=0&&b<=1&&(a-x)*(d-y)-(b-y)*(c-x)>.004
  })
}
// A short search along each expected edge, not semantic segmentation.
export function traceHead(crop,features){
  const c=document.createElement('canvas'),n=128
  c.width=c.height=n
  const g=c.getContext('2d')
  g.drawImage(crop,0,0,n,n)
  const pixels=g.getImageData(0,0,n,n).data
  function delta(x,y,dx,dy){
    const at=(u,v)=>(clamp(Math.round(u*n),0,n-1)+n*clamp(Math.round(v*n),0,n-1))*4
    const a=at(x+dx,y+dy),b=at(x-dx,y-dy)
    return Math.min(110,Math.hypot(...[0,1,2].map(i=>pixels[a+i]-pixels[b+i])))
  }
  const [l,r,nose]=features,ex=(l[0]+r[0])/2,ey=(l[1]+r[1])/2
  const w=clamp((r[0]-l[0])/.305,.87,1.11)
  const shift=clamp((ex-.5)*1.45,-.09,.09),cy=clamp(ey-.53,-.07,.06)
  let pts=base.map(([u,v])=>[clamp(.5+(u-.5)*w+shift,.02,.98),clamp(v+cy,.02,.98)])
  pts[6]=[clamp(nose[0],.4,.6),clamp(nose[1]+.187,.807,.969)]
  function fit(i,dx,dy){
    const [x,y]=pts[i]
    let best=-Infinity
    for(let j=-10;j<=10;j++){
      const a=x+dx*j/n,b=y+dy*j/n
      if(a<.02||a>.98||b<.02||b>.98)continue
      let score=-j*j*.37
      for(let k=-9;k<=9;k++)score+=delta(a+k*dy/n,b-k*dx/n,dx*.018,dy*.018)/19
      if(score>best){best=score;pts[i]=[a-.009*dx,b-.009*dy]}
    }
  }
  // Estimate the forehead from a broad edge between the ears. A centreline
  // alone is easily fooled by a stripe or a bright object behind the head.
  let bestTop=-Infinity
  for(let j=-9;j<=12;j++){
    const v=.233+cy+j/n
    let score=-j*j*.167+.54*j
    for(let k=-15;k<=15;k++){
      const u=ex+k/n
      score+=delta(u,v+.009*(k/15)**2,0,.019)/31
    }
    if(score>bestTop){bestTop=score;pts[0][1]=v+.016}
  }
  for(const k of [1,11])pts[k][1]=pts[0][1]+.014
  fit(6,0,1)
  for(const s of [-1,1]){
    const idx=i=>s>0?i:12-i
    fit(idx(4),s,0);fit(idx(5),.7*s,.7)
    const inner=pts[idx(1)],outer=pts[idx(3)],tip=pts[idx(2)]
    let best=-Infinity
    for(let dx=-14;dx<=14;dx+=2)for(let dy=-14;dy<=13;dy+=2){
      const x=tip[0]+dx/n,y=tip[1]+dy/n
      if(x<.015||x>.985||y<.01||y>inner[1]-.055)continue
      let score=-.079*(dx*dx+dy*dy)-.15*dy
      for(const [a,b] of [inner,outer]){
        const angle=Math.atan2(b-y,a-x)
        for(let j=0;j<12;j++)score+=delta(x+(a-x)*j/12,y+(b-y)*j/12,.019*Math.sin(angle),-.019*Math.cos(angle))/22
      }
      if(score>best){best=score;pts[idx(2)]=[x-s*.011,y+.004]}
    }
  }
  // An off-centre nose means the far cheek is foreshortened. Keep the
  // patch out of the scene beyond that eye, especially on steep low angles.
  const offset=nose[0]-ex
  const far=clamp((Math.abs(offset)-.043)/.048)
  if(far){
    const sign=Math.sign(offset),eye=offset<0?l:r
    for(const [j,margin] of [[2,.085],[3,.057],[4,.096],[5,.056]]){
      const k=offset<0?12-j:j
      pts[k][0]+=far*(eye[0]+sign*margin-pts[k][0])
      if(j===2){
        const root=pts[offset<0?11:1]
        pts[k][1]=Math.min(pts[k][1]+far*.083,root[1]-.083)
        root[0]=root[0]*(1-far)+far*(eye[0]-sign*.037)
      }
    }
  }
  // Gradually soften invalid estimates instead of losing all the other edges.
  for(let i=0;i<10;i++){
    if(validOutline(pts))return pts
    pts=pts.map(([x,y],j)=>[.85*x+.15*base[j][0],.85*y+.15*base[j][1]])
  }
  return base.map(p=>[...p])
}
// Subdivide the same contour for the editor and mesh. Sharper ear tips.
export function rim(points){
  return points.flatMap(([x,y],i)=>{
    const [a,b]=points[(i+1)%12], [u,v]=points[(i+11)%12], [c,d]=points[(i+2)%12]
    const slope=i=>[2,10].includes(i)?.095:[1,11].includes(i)?.29:.47
    return Array.from({length:6},(_,j)=>{
      const t=j/6,k=t*t*(3-2*t),f=t*(1-t)**2*slope(i),h=t*t*(t-1)*slope((i+1)%12)
      return [x+(a-x)*k+(a-u)*f+(c-x)*h,y+(b-y)*k+(b-v)*f+(d-y)*h]
    })
  })
}
