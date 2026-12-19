import {separateHeads} from './clearance.mjs'
import * as T from './vendor/three.js'
import {blocking,accents,bounds,battleElevation} from './motion.mjs'
import {makeLimb,footTarget} from './limbs.mjs'
import {makeTail} from './tail.mjs'
import {makeHead} from './head.mjs'
import {gesture} from './gesture.mjs'
import {power} from './rules.mjs'
const pi=Math.PI, sin=Math.sin
import {arena} from './arena.mjs'
import {loadImage,clamp} from './photos.mjs'
export const rigSettings={arch:1,jump:1,stride:1,jaw:1,recoil:1,pace:1}
function tex(img){
  const t=new T.CanvasTexture(img)
  t.colorSpace=T.SRGBColorSpace
  t.wrapS=t.wrapT=T.MirroredRepeatWrapping
  t.anisotropy=4
  return t
}
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
function mesh(parent,geo,material,x,y,z){
  const m=new T.Mesh(geo,material)
  m.position.set(x,y,z)
  m.castShadow=m.receiveShadow=true
  parent.add(m)
  return m
}
function oval(parent,mat,x,y,z,sx,sy,sz){
  const m=mesh(parent,new T.SphereGeometry(1,20,14),mat,x,y,z)
  m.scale.set(sx,sy,sz)
  return m
}
function shadow(parent,x,z,w,d,alpha){
  const c=document.createElement('canvas')
  c.width=c.height=96
  const g=c.getContext('2d'),grad=g.createRadialGradient(48,48,2,48,48,48)
  grad.addColorStop(0,'#35445a')
  grad.addColorStop(.54,'#434d6480')
  grad.addColorStop(1,'#434d6400')
  g.fillStyle=grad;g.fillRect(0,0,96,96)
  const m=mesh(parent,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
    map:tex(c),transparent:true,opacity:alpha,depthWrite:false}),x,.007,z)
  m.rotation.x=-pi/2
  m.castShadow=m.receiveShadow=false;return m
}
function bone(parent,name,x=0,y=0,z=0){
  const b=new T.Bone()
  b.name=name;b.position.set(x,y,z);parent.add(b);return b
}
// Every cross section is attached to two neighbouring bones with continuous weights.
function torso(parent,material,sections,lo,hi){
  const v=[],uv=[],ids=[],weights=[],tri=[],N=24
  const curve=new T.CatmullRomCurve3(sections.map(p=>new T.Vector3(...p)))
  const pts=curve.getPoints(sections.length*4)
  pts.forEach(({x:a,y:r,z:mid},i)=>{
    const f=(a-sections[0][0])/(sections.at(-1)[0]-sections[0][0])
    const blend=clamp((a-lo)/(hi-lo))
    for(let j=0;j<=N;j++){
      const theta=j*2*pi/N,rad=Math.max(.002,r)
      const u=rad*sin(theta),k=rad*Math.cos(theta)
      v.push(u,mid+k,a)
      uv.push(f,clamp(.5+(mid+k-.89)*.85))
      ids.push(0,1,0,0);weights.push(1-blend,blend,0,0)
      const n=i*(N+1)+j
      if(i&&j)tri.push(n-N-2,n-1,n,n-N-2,n,n-N-1)
    }
  })
  const g=new T.BufferGeometry()
  g.setIndex(tri);g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));g.computeVertexNormals()
  material.side=T.DoubleSide
  const obj=new T.SkinnedMesh(g,material)
  const joint=bone(obj,'rump'),tip=bone(joint,'chest',0,0,(lo+hi)/2)
  obj.bind(new T.Skeleton([joint,tip]))
  obj.frustumCulled=false
  obj.castShadow=obj.receiveShadow=true;parent.add(obj)
  return {obj,tip}
}
export const builds=['大脸团子','长腿弹簧','矮脚壮汉']
export function bodyType(cat){
  return cat.build??(cat.index!=null?[0,1,2,0][cat.index]:cat.stripe>66?1:cat.paws.filter(Boolean).length>2?2:0)
}
const shapes=[
  {width:1.05,length:.98,leg:1,paw:1,face:1.16,bounce:.89},
  {width:.97,length:1.015,leg:1.08,paw:.96,face:.92,bounce:1.14},
  {width:1.12,length:1,leg:.88,paw:1.09,face:1.05,bounce:.78}
]
// Bend the actual dorsal silhouette, keeping the ends joined to the hips and chest.
function dorsal(mesh,shape){
  const g=mesh.geometry,v=g.attributes.position,arc=v.clone()
  for(let i=0;i<v.count;i++){
    const z=v.getZ(i),x=v.getX(i)*shape.width,y=v.getY(i)
    const peak=Math.exp(-((z+.12)**2)*2.65),top=clamp(y-.4)
    v.setXYZ(i,x,y,z)
    arc.setXYZ(i,x*(1-.05*peak),y+peak*(.34+.19*top)-.025,z*.975)
  }
  g.computeVertexNormals()
  const bent=new T.BufferGeometry()
  bent.setIndex(g.index)
  bent.setAttribute('position',arc);bent.computeVertexNormals()
  g.morphAttributes.normal=[bent.attributes.normal]
  g.morphAttributes.position=[arc]
  mesh.updateMorphTargets()
}
export function model(scene,cat,images,side){
  const dir=side?-1:1,root=group(scene),frame=group(root),body=bone(frame,'pelvis')
  const shape=shapes[bodyType(cat)],strength=power(cat)/920
  const material=img=>new T.MeshLambertMaterial({map:tex(img),side:T.DoubleSide})
  const coat=material(images[1])
  const spine=torso(body,coat,[[-1.078,.002,.93],[-1.015,.238,.91],[-.852,.398,.91],
    [-.625,.476,.917],[-.36,.439,.938],[-.106,.408,.944],[.26,.474,.934],
    [.523,.462,.952],[.742,.401,1.011],[.925,.261,1.092],[1.035,.002,1.12]],
    -.52,.56)
  dorsal(spine.obj,shape)
  spine.obj.scale.z=shape.length
  spine.obj.scale.x=.85+strength*.15
  const legs=[]
  for(let i=0;i<4;i++){
    const s=i%2?1:-1,front=i<2
    const w=(cat.paws[i]?.94+strength*.09:.92)*shape.paw
    const legmat=material(images[i+2]||images[1])
    legmat.onBeforeCompile=shader=>{
      shader.uniforms.coat={value:coat.map}
      shader.vertexShader='attribute vec2 coatUv; varying vec2 vCoatUv;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vCoatUv=coatUv;')
      shader.fragmentShader='uniform sampler2D coat; varying vec2 vCoatUv;\n'+shader.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor*=mix(texture2D(map,vMapUv),texture2D(coat,vCoatUv),smoothstep(.24,.69,vMapUv.y));')
    }
    const bend=makeLimb(frame,legmat,s,front,shape,w)
    legs.push({bend,s,front,foot:shadow(root,0,0,.51,.63,.42)})
  }
  const neck=bone(body,'neck',0,1.07,.65)
  oval(neck,coat,0,.093,.066,.324,.373,.33)
  const head=bone(neck,'skull',0,.284,.239)
  head.scale.setScalar(.97+.32*(shape.face-1))
  const express=makeHead(head,cat,images[0],coat)
  const wag=makeTail(body,coat,shape.length)
  const dust=mesh(root,new T.RingGeometry(.79,1,40),new T.MeshBasicMaterial({
    color:0xfff3cb,transparent:true,depthWrite:false,side:T.DoubleSide}),0,.016,0)
  dust.rotation.x=-pi/2;dust.castShadow=dust.receiveShadow=false
  const bellyShadow=shadow(root,0,0,1.65,2.45,.32)
  let turn=0,focus=0
  const target=new T.Vector3()
  // Aim after both cats have moved. The rival's actual skull position includes
  // the height of its jump, sidestep and recoil, not just its floor marker.
  function faceRival(other){
    if(!focus)return
    other.getWorldPosition(target)
    neck.worldToLocal(target).sub(head.position)
    const yaw=Math.atan2(target.x,target.z),pitch=-Math.atan2(target.y,Math.hypot(target.x,target.z))
    const r=head.rotation
    r.y+=clamp(yaw-r.y,-.65,.65)*focus
    r.x+=clamp(pitch-r.x,-.50,.50)*focus
  }
  function update(t,state){
    // A planted pose has no gait, tail clock or gaze tracking. The rival
    // continues on its own clock, even while this cat is locked out.
    if(state.still)t=state.clock
    const {challenge=0,rush=0,press=0,follow=0,startled=0,brace=0,act=-1,motion={},clash=0,flee=0,prep=0,roll=0}=state
    const {near=0,lane=0,tick=0,flinch=0}=state
    const pose=gesture(t,state,dir)
    const {a,b,hiss,howl,chew,glance,tilt,twist,grind,recoil,voice}=pose
    const {sway,note,spit,shiver,bob,inhale,prance}=pose
    const {sideStep=0,hitPose={}}=state
    const {duck=0,shock=0,land:thud=0,peek=0,reach=0,turn:swerve=0}=hitPose
    const {up,load,lag,pitch,lean}=b
    const {arch,rigid,jolt,wind,land,thrust}=a
    const lift=a.lift*shape.bounce*rigSettings.jump
    const air=up*shape.bounce*rigSettings.jump
    const fear=recoil*rigSettings.recoil
    const push=hiss*thrust*(motion.lean??1)
    const {curl=0,recoil:yieldToKick=0}=state
    const extra=state.routine||{}
    const {turn:prowl=0,low=0,bank:leanSide=0,sway:shift=0,rise=0,nod=0,tilt:cock=0,reach:extend=0}=extra
    const cloud=extra.dust||0
    dust.visible=cloud>0&&cloud<1
    if(dust.visible){
      dust.scale.setScalar(.48+1.15*Math.sqrt(cloud))
      dust.material.opacity=.68*(1-cloud)**2
    }
    const grapple=clash*(1-curl)
    // +Z runs along the spine. Roll about the ribcage, keeping the
    // lower flank planted and each cat's belly facing its opponent.
    const bank=curl*(pi/2+.13*sin(roll*4*pi)+.08*yieldToKick)
    frame.rotation.z=bank
    frame.position.set(.94*sin(bank),.94*(1-Math.cos(bank))-.42*curl+.05*yieldToKick,0)
    const pawBeat=sin(roll*43+side*2)
    const crab=dir*((.29+.22*(motion.twist||0))*hiss+.14*howl+.13*fear+.09*glance)
    root.rotation.y=dir*(1.29+.17*challenge)+turn+(state.yaw||0)-crab
    // Let the hips lead the side step, then turn the neck back to the rival.
    const sidle=.32*sideStep+dir*(.103*sway+.13*spit+swerve)
    root.rotation.y-=sidle+curl*(pi/2+dir*(1.29+.17*challenge-pi/2))
    root.rotation.y-=dir*prowl
    const squat=.21*duck+.12*thud+.115*peek+.08*inhale+.15*load+.193*wind+.135*land+.12*prep+.084*chew
    const jump=.39*lift+.49*air+.24*Math.sin(pi*clash)
    body.rotation.z=.105*prance+dir*(.115*sway+.085*shiver+.16*peek+.116*lean+.084*lift+.065*jolt+grapple*(.2*sin(roll*12)+.09*pawBeat))
    body.position.z=.17*grapple-.073*fear+.101*reach-.11*shock+.051*note
    body.position.x=.39*grapple+.055*prance+dir*(.074*sway+.06*chew*grind+.031*jolt+.056*lift)+.12*grapple*pawBeat
    body.position.y=.045+.53*bob+(shape.leg-1)+.014*sin(t*3)*(1-rigid)+jump-.72*squat-.102*brace-.04*press-.108*flee+grapple*(.16+.055*pawBeat)
    body.rotation.x=-.115*note+.17*thud-.18*shock+.147*peek+.24*pitch-.074*howl+.094*press-.123*startled+.083*lift-.048*land+grapple*(-.31+.068*pawBeat)
    spine.tip.position.y=.083*note-.106*spit-.09*duck-.11*thud-.077*lag-.081*prep-.088*push+.069*howl-.096*press-.057*wind+.026*jolt
    spine.obj.morphTargetInfluences[0]=clamp(arch*rigSettings.arch*(.57+.43*(motion.arch??1))+.16*fear+.18*load+.1*up,0,1.13)
    neck.rotation.x=-.097*note+.17*spit+.13*inhale-.16*shock+.28*lag+.28*prep+.48*hiss-.12*howl+.26*press-.25*fear-.19*near+.13*jolt+.21*land+.184*brace
    neck.position.y=1.065+bob-.132*thud-.106*duck-.115*peek-.113*lag-.18*prep-.04*challenge-.134*hiss+.118*howl-.205*press+.06*follow+.09*fear+.09*voice-.096*chew+.085*jolt-.172*flee-.065*near*lane*dir+.067*tick
    neck.position.z=.63*shape.length+.107*note+.126*reach-.068*inhale+.106*push+.058*rush+.064*press-.127*fear-.069*wind
    head.position.set(dir*(.102*glance-.161*tilt),.285+.081*tilt,.224+.109*push+.114*howl-.04*wind+.098*near-.17*flinch)
    head.position.x+=.253*lane*near+dir*(.12*peek+.077*sway)
    head.rotation.order='YXZ'
    const facing=-.69+.451*challenge
    head.rotation.y=crab+.84*sidle+pose.turn+dir*(facing-(.55-.41*challenge)*glance+.162*rush+.208*press+.167*follow-.04*howl+.11*jolt+.22*tilt)+near*(-.40*lane+.08*dir)+.19*tick*dir
    head.rotation.z=twist*(1-.33*howl-.2*press)-dir*(.245*lean+.32*startled)
    head.rotation.x=.22*peek-.22*thud-.14*note+.085*shiver+.31*grapple-.28*pitch+.18*lag-.38+.159*challenge-.106*howl-.53*hiss-.115*press-.141*voice-.18*startled+.18*chew+.114*wind-.12*jolt+.108*grind-.26*flinch+.12*tick-.085*near
    body.position.y+=rise*.46-low
    body.position.x+=dir*(shift+.76*leanSide)
    body.rotation.x-=rise*.51
    body.rotation.z+=dir*leanSide
    spine.obj.morphTargetInfluences[0]=clamp(spine.obj.morphTargetInfluences[0]+(extra.arch||0),0,1.22)
    neck.position.z+=extend*.56
    head.position.z+=extend*.44
    head.rotation.y+=dir*prowl*.92
    head.rotation.x+=nod
    head.rotation.z+=dir*cock
    if(curl){
      const blend=(a,b)=>T.MathUtils.lerp(a,b,curl)
      body.rotation.x=blend(body.rotation.x,.11-.17*yieldToKick)
      body.position.y=blend(body.position.y,.015)
      spine.tip.position.y=blend(spine.tip.position.y,-.16)
      spine.obj.morphTargetInfluences[0]=blend(spine.obj.morphTargetInfluences[0],.76+.23*yieldToKick)
      neck.position.y=blend(neck.position.y,.81)
      neck.position.z=blend(neck.position.z,.635*shape.length)
      neck.rotation.x=blend(neck.rotation.x,.69)
      head.position.y=blend(head.position.y,.08)
      head.position.z=blend(head.position.z,.30)
      head.rotation.x=blend(head.rotation.x,.48-.24*yieldToKick)
      head.rotation.y=blend(head.rotation.y,.49)
      head.rotation.z=blend(head.rotation.z,-.23+.14*yieldToKick)
    }
    focus=state.still?0:challenge*(1-.8*near)*(1-clash)*(1-flee)*clamp(.17+.37*peek+.28*reach+.19*howl+.38*hiss+.34*press+.117*rush+.18*fear)
    const chatter=state.chatter
    if(chatter!=null){
      head.rotation.x-=.11*chatter
      head.rotation.z+=dir*.095*chatter
    }
    const vowel=chatter!=null?.17+.87*chatter:state.warble?.13+.96*voice**2:.22+.74*voice
    const opening=act===1?vowel*clamp(voice*5):act===3?.37*voice:
      act===0?.44*hiss+.62*voice:.97*voice
    const open=act===7?0:(opening+.29*clash+.29*yieldToKick)*rigSettings.jaw*(motion.voice||1)
    express({...pose,open})
    body.updateMatrix()
    pose.swish+=(extra.tail||0)*2.6
    wag(t,pose,dir,clash,flee,state.still,curl)
    bellyShadow.material.opacity=.32/(1+jump*1.8)
    legs.forEach(({bend,s,front,foot})=>{
      const sole=footTarget(s,front,dir,shape,state,pose,jump,rigSettings.stride)
      bend(body.matrix,spine.tip.position.y,sole,spine.obj.morphTargetInfluences[0])
      foot.position.set(sole.x,.007,sole.z+.048)
      foot.material.opacity=.42*(1-curl)*clamp(1-sole.y*2.3)
    })
  }
  function dispose(){
    const materials=new Set()
    root.traverse(o=>{if(o.isMesh){o.skeleton?.dispose();o.geometry.dispose();materials.add(o.material)}})
    materials.forEach(m=>{m.map?.dispose();m.dispose()});root.removeFromParent()
  }
  return {root,body,head,faceRival,cat,images,side,update,rotate:angle=>turn+=angle,reset:()=>turn=0,dispose}
}

function startDistance(a,reach){
  if(a.intro)return 11.45-4.3*reach
  return a.actors?7.35:7.26
}
export async function createScene(canvas,onProjection){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.07,55)
  const frameBackdrop=arena(scene)
  let models=[],action=null,clash=0,loser=-1,last=0,version=0,yaw=0,tilt=0,drag
  let w,h
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    renderer.setPixelRatio(Math.min(1.65,devicePixelRatio))
    renderer.setSize(w,h,false)
    camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  resize();new ResizeObserver(resize).observe(canvas)
  async function setPair(pair){
    const current=++version
    const skins=await Promise.all(pair.map(c=>c.images||Promise.all([c.face,c.fur,...(c.legs||[])].map(loadImage))))
    if(current!==version)return
    models.forEach(m=>m.dispose())
    action=null;loser=-1;clash=0
    models=pair.map((c,i)=>model(scene,c,skins[i],i))
  }
  canvas.onpointerdown=e=>{
    drag={x:e.clientX,y:e.clientY}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag)return
    yaw+=(drag.x-e.clientX)*.009;tilt=clamp(tilt+(e.clientY-drag.y)*.005,-.20,1.23)
    drag={x:e.clientX,y:e.clientY}
  }
  canvas.onlostpointercapture=()=>drag=null
  canvas.ondblclick=()=>{yaw=tilt=0}
  let lastAngle=0,room=0
  function frame(ms){
    requestAnimationFrame(frame)
    if(ms-last<(action||clash?15:30)||document.hidden||canvas.closest('.at-home'))return
    const dt=Math.min(.1,(ms-last)/1000);last=ms
    const t=ms*.001,a=action||{},p=a.progress||0
    const ratio=camera.aspect
    const states=blocking(action,clash,loser,ratio)
    const scale=Math.min(1,ratio*clamp(.81-.19*ratio,.625,.718))
    const reach=states[0].zoom
    const contact=states[0].clash
    const {impact,brace}=states[0]
    const press=Math.max(...states.map(s=>s.press)),follow=Math.max(...states.map(s=>s.follow))
    // Keep the first two bounds in shot. Ease back to the winner before
    // the runner's increasing distance could pull the camera off the stage.
    const release=a.finish?T.MathUtils.smoothstep(p,.35,.71):0
    const pullBack=a.finish?1.96*T.MathUtils.smoothstep(p,0,.38)*(1-T.MathUtils.smoothstep(p,.55,1)):0
    // Track the midpoint, not the full orbit. Let the pair visibly exchange
    // sides and leave space for the nearer cat as it passes the camera.
    const targetAngle=states[0].drift*.62
    lastAngle+=(targetAngle-lastAngle)*(1-Math.exp(-dt*4))
    const angle=lastAngle+yaw
    const depth=a.actors?Math.abs(sin(states[0].axis-angle)):0
    const gap=Math.hypot(states[0].x-states[1].x,states[0].z-states[1].z)
    const margin=a.actors?scale*(.56+4.1*depth**1.6+Math.max(0,gap-3.32)*(.85+1.1*depth)):0
    room+=(margin-room)*(1-Math.exp(-dt*(room<margin?11:5)))
    const elevation=battleElevation(a,clash,tilt)
    const radius=room+pullBack+startDistance(a,reach)-contact*1.04-states[0].curl*(.28+1.5*(1-scale))
      -.18*impact+.32*brace-.18*press-.16*follow
    const center=new T.Vector3()
    models.forEach((m,i)=>{
      const state=states[i]
      m.root.position.set(state.x*scale,0,state.z*scale)
      m.root.scale.setScalar(scale)
      m.update(state.clock??t,state)
      center.addScaledVector(m.root.position,.5+(i===loser?-.5:.5)*release)
    })
    if(models.length===2){
      models[0].faceRival(models[1].head)
      models[1].faceRival(models[0].head)
      separateHeads(...models)
    }
    center.y=(1.07-.41*states[0].curl-.26*depth*depth+.17*states[0].challenge+.13*Math.max(...states.map(s=>s.act===0?sin(pi*s.p):0)))*scale
    // Leave the upper stage clear for projected voices without pushing
    // the nearer cat into the speed control during an end-on view.
    if(a.actors)center.y+=.31*scale*(1-depth*depth)
    if(a.intro)center.y+=.27*scale*Math.max(...states.map(s=>s.routine?.stretch||0))
    camera.position.set(radius*sin(angle)*Math.cos(elevation),radius*sin(elevation),
      radius*Math.cos(angle)*Math.cos(elevation)).add(center)
    camera.lookAt(center)
    frameBackdrop(camera.position)
    renderer.render(scene,camera)
    // Read the rendered skeleton after head separation and camera tracking.
    // Coordinates are CSS pixels, independent of the WebGL pixel ratio.
    // The final simulation tick also clears the overlay before the pounce.
    // Do not republish that tick if rendering follows it by one frame.
    if(a.actors&&a.progress<1&&onProjection&&models.length===2){
      const screen=(bone,y)=>{
        const v=new T.Vector3(0,y,0).applyMatrix4(bone.matrixWorld)
        v.applyMatrix4(camera.matrixWorldInverse)
        const unit=scale*h*camera.projectionMatrix.elements[5]/(-2*v.z)
        v.applyMatrix4(camera.projectionMatrix)
        return {x:(1+v.x)*w/2,y:(1-v.y)*h/2,unit}
      }
      onProjection(models.map(m=>({body:screen(m.body,.98),head:screen(m.head,0)})),a.actors,w,h)
    }
  }
  requestAnimationFrame(frame)
  return {setPair,pose:(a,c=0,d=-1)=>{action=a;clash=c;loser=d},
    reset:()=>{drag=null;room=lastAngle=yaw=tilt=0;models.forEach(m=>m.reset())}}
}
export function preview(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setSize(512,370,false)
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,512/370,.1,16)
  cam.position.set(0,2.68,5.05);cam.lookAt(0,1.26,0)
  const light=new T.DirectionalLight(0xfff7e7,1.86);light.position.set(-2,4,3)
  scene.add(light,new T.HemisphereLight(0xffffff,0xffdbb2,1.8))
  let m,turn=-.19,start,action=-1,stamp=0,sound
  canvas.onpointerdown=e=>{start=e.clientX;canvas.setPointerCapture(e.pointerId)}
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){turn+=(e.clientX-start)*.015;start=e.clientX}}
  renderer.setAnimationLoop(ms=>{
    if(!canvas.isConnected||!canvas.closest("dialog")?.open){renderer.setAnimationLoop(null);m?.dispose();renderer.dispose();return}
    if(!m)return
    m.reset();m.rotate(turn);const p=clamp((ms-stamp)*rigSettings.pace/(sound?.duration||1700))
    const beat=sound?.sync(p,rigSettings.pace)
    if(p===1){action=-1;sound=null}
    m.root.position.x=action===0?-.32*accents({act:0,p,...beat}).slip:0
    m.update(ms*.001,{act:action,p,...beat,bounce:action===5?bounds(p,3):undefined,walk:action===4?sin(p*pi):0,step:p*pi*4,react:action===4?sin(p*pi):0})
    renderer.render(scene,cam)
  })
  return {draw(cat,images){m?.dispose();m=model(scene,cat,images,0)},
    play(move,audio){action=move;sound=audio;stamp=performance.now()}}
}
