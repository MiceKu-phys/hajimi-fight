import * as T from './vendor/three.js'
import {grappleBeat} from './motion.mjs'
import {clamp} from './photos.mjs'

// Local +Z points towards the nose. Target the sole in the standing frame,
// independently of shoulder roll. Front elbows and rear knees bend opposite ways.
export function footTarget(s,front,dir,shape,state,pose,jump,stride){
  const {step=0,walk=0,clash:hug=0,roll=0}=state
  const {hiss,paw,b:{up,pitch},a:{lift,land}}=pose
  const near=s===-dir
  const {sideStep=0,sidePhase=0,hitPose={}}=state
  const {shock=0,recover=0}=hitPose
  const cross=sidePhase+(s>0?Math.PI:0)+(front?0:Math.PI)+.29
  const loaded=Math.max(0,Math.cos(cross))*Math.abs(sideStep)
  const sidestep=-sideStep*Math.sin(cross)*(front?.133:.18)
  const cycle=step+(s===1?Math.PI:0)+(front?0:Math.PI)
  const flight=clamp(lift+up)
  const reach=front&&near?paw*(1-clamp(land*1.45))*(1-.7*Math.abs(sideStep)):0
  const beat=Math.sin(roll*43+(dir<0?2:0))
  const x=sidestep+s*(.13*shock+.062*(pose.spit||0))+s*(.281*shape.width+.035*hiss+.036*land+.094*reach)+hug*(.39+.12*beat)
  const y=jump+.185*loaded+(front?.16*shock:0)+.22*walk*Math.max(0,Math.cos(cycle))+
    flight*(front?(near?.16:.055):(near?.06:.17))+.365*reach+
    hug*(front?.72+s*.17*beat:.07)
  const z=(front?-.26:.17)*shock+(front?.14*recover:0)+((front?.58:-.645)+s*.073)*shape.length+.34*walk*stride*Math.sin(cycle)+
    (front?.268*reach+.081*hiss:0)+flight*(front?(near?.225:-.12):(near?-.19:.16))+
    .27*pitch+hug*(front?.49+s*.105*beat:.36)
  if(state.routine){
    const {stretch=0,paw:raise=0,swat=0,spread=0,reach:extend=0}=state.routine
    const lead=front&&near
    return {x:x+s*(spread+.095*stretch),y:y+(lead?raise:0)+.06*stretch,
      z:z+(front?.43:-.38)*stretch+(lead?swat:0)+(front?extend:0)}
  }
  if(!state.curl)return {x,y,z}
  // In the rolled frame downward reaches across the opponent's belly.
  // Hook the shoulders with the front paws, fold and extend the hocks.
  const {curl,kick,recoil}=state
  const drive=grappleBeat(kick+(s<0?.22:0))
  const tx=s*(front?.375:.305)+.052*drive
  const ty=front?-.13+.12*recoil:.45-.74*drive
  const tz=front?.285+.104*s-.08*drive:-.18-.255*drive
  return {x:x+(tx-x)*curl,y:y+(ty-y)*curl,z:z+(tz-z)*curl}
}

// A continuous surface through shoulder, elbow, carpus and paw, or through
// haunch, knee, hock and paw. The wide upper rings merge into the torso.
export function makeLimb(frame,material,s,front,shape,w){
  const columns=18,rows=12,sub=3,uv=[],idx=[]
  const points=Array.from({length:rows},()=>new Float32Array(5))
  const geo=new T.BufferGeometry()
  for(let i=0;i<=(rows-1)*sub;i++)for(let j=0;j<=columns;j++){
    uv.push(.5+.47*Math.cos(2*Math.PI*j/columns),1-i/((rows-1)*sub))
    const k=i*(columns+1)+j
    if(i&&j)idx.push(k-columns-2,k-1,k,k-columns-2,k,k-columns-1)
  }
  const pos=new T.BufferAttribute(new Float32Array(uv.length*1.5),3).setUsage(T.DynamicDrawUsage)
  geo.setIndex(idx);geo.setAttribute('position',pos)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const coatUv=new T.BufferAttribute(new Float32Array(uv.length),2).setUsage(T.DynamicDrawUsage)
  const inverse=new T.Matrix4(),local=new T.Vector3()
  geo.setAttribute('coatUv',coatUv)
  const limb=new T.Mesh(geo,material)
  limb.name=(front?'foreleg':'hindleg')+s
  limb.frustumCulled=false;limb.castShadow=limb.receiveShadow=true;frame.add(limb)
  const anchor=new T.Vector3(),ring=new Float32Array(5)
  const angles=Array.from({length:columns+1},(_,j)=>{
    const a=j*2*Math.PI/columns
    return [Math.sin(a),Math.cos(a)]
  })
  return (matrix,chest,foot,arch=0)=>{
    inverse.copy(matrix).invert()
    anchor.set(s*shape.width*(front?.28:.299),.93+(front?chest:0),
      ((front?.55:-.60)+s*.034)*shape.length).applyMatrix4(matrix)
    const {x,y,z}=foot
    const h=Math.max(.28,anchor.y-y)
    const bend=clamp((.96-h)*1.9)
    const row=(i,u,dy,dz,rx,rz)=>{
      const p=points[i]
      p[0]=anchor.x+(x-anchor.x)*u
      p[1]=y+dy
      p[2]=anchor.z+(z-anchor.z)*u+dz
      p[3]=rx*w;p[4]=rz*w
    }
    row(0,0,h+.29,0,0,0)
    row(1,0,h+.21,0,front?.128:.16,front?.144:.19)
    row(2,0,h+.055,0,front?.185:.222,front?.215:.288)
    const elbow=front?-.063-.094*bend:.083+.13*bend
    row(3,.17,h*.87,elbow*.65,front?.183:.222,front?.204:.28)
    row(4,.32,h*.68,elbow,front?.159:.201,front?.164:.234)
    row(5,.53,h*.48+.046,elbow*.64,front?.126:.145,front?.135:.16)
    const hock=front?.012:-.097-.06*bend
    row(6,.78,h*.224+.108,hock,.107,front?.105:.119)
    row(7,.94,.182,hock*.55,.105,.103)
    row(8,1,.139,.025,.124,.142)
    row(9,1,.087,.046,.137,.169)
    row(10,1,.026,.052,.116,.144)
    row(11,1,0,.06,0,0)
    for(let i=0;i<=(rows-1)*sub;i++){
      const k=Math.floor(i/sub),u=i/sub-k
      const a=points[Math.max(0,k-1)],b=points[k],c=points[Math.min(k+1,rows-1)],d=points[Math.min(k+2,rows-1)]
      for(let q=0;q<5;q++){
        const delta=c[q]-b[q],v=(c[q]-a[q])*.5,r=(d[q]-b[q])*.5
        ring[q]=b[q]+u*(v+u*(3*delta-2*v-r+u*(v+r-2*delta)))
      }
      for(let j=0;j<=columns;j++){
        const [sin,cos]=angles[j]
        const index=i*(columns+1)+j
        pos.setXYZ(index,ring[0]+ring[3]*sin,ring[1],ring[2]+ring[4]*cos)
        // Project the upper leg onto the torso's side UVs in its rest pose.
        // Undo chest lift and approximate the inverse of dorsal() during a hiss.
        if(uv[index*2+1]>.20){
          local.fromBufferAttribute(pos,index).applyMatrix4(inverse)
          const z=local.z/(shape.length*(1-.025*arch))
          const peak=arch*Math.exp(-((z+.12)**2)*2.65)
          const y=local.y-chest*clamp((z+.52)/1.08)+.025*arch
          const rest=y-peak*(.34+.19*clamp((y-.34*peak-.4)/(1+.19*peak)))
          coatUv.setXY(index,clamp((z+1.078)/2.113),clamp(.5+(rest-.89)*.85))
        }
      }
    }
    coatUv.needsUpdate=true
    pos.needsUpdate=true;geo.computeVertexNormals()
  }
}
