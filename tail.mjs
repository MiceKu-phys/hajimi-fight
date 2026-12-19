import * as T from './vendor/three.js'
import {clamp} from './photos.mjs'

// Neutral hangs in a loose curve. A curious glance raises the tail, a hiss
// starts with a lift and snaps down, and a bounding cat trails it behind.
function carriage({hiss,howl,mew,glance,recoil,a,b},grapple){
  const alert=clamp(Math.max(glance,mew,a.wind))
  const low=clamp(Math.max(hiss*(1-a.wind),howl,recoil,grapple))
  const trail=clamp(b.up+.13*a.lift)
  return [alert*(1-low)*(1-trail),low*(1-trail),trail]
}

// Sweep a round tube along the animated centreline. The last rings close the tip.
export function makeTail(body,coat,length){
  const tail=new T.Bone()
  tail.name='tail';body.add(tail);tail.position.set(0,1.074,-.896*length)
  const A=12,B=28,uv=[],index=[]
  for(let i=0;i<=B;i++)for(let j=0;j<=A;j++){
    uv.push(.12+.76*Math.sin(Math.PI*j/A),i/B)
    const a=i*(A+1)+j
    if(i&&j)index.push(a-A-2,a-1,a,a-A-2,a,a-A-1)
  }
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(uv.length*1.5),3)
  geo.setIndex(index);geo.setAttribute('position',pos);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const mesh=new T.Mesh(geo,coat)
  tail.add(mesh);mesh.frustumCulled=false;mesh.castShadow=true
  const tangent=new T.Vector3(),center=new T.Vector3(),across=new T.Vector3(),cross=new T.Vector3()
  const normal=new T.Vector3()
  const bands=Array.from({length:3},()=>new Float32Array(3))
  const segment=1.48*length/(B-2)
  let previous
  return (t,pose,dir,grapple,flee=0,still=false,curl=0)=>{
    const {swish,hiss,b:{lag}}=pose
    const dt=t-previous
    previous=t
    // Follow the root with two damped stages. Snap on first sample or seek.
    const target=carriage(pose,grapple)
    bands.forEach((band,i)=>{
      const follow=!still&&dt>=0&&dt<.25?1-Math.exp(-dt/(i?.062:.035)):1
      const source=i?bands[i-1]:target
      for(let k=0;k<3;k++)band[k]+=(source[k]-band[k])*follow
    })
    const e=body.matrix.elements
    normal.set(e[1],e[5],e[9])
    const height=normal.dot(tail.position)+e[13]
    center.set(0,0,0)
    across.set(1,0,0)
    for(let i=0;i<=B;i++){
      const u=Math.min(i/(B-2),1),cap=Math.max(0,i-B+2)*Math.PI/4
      const band=u<.5?0:1,f=2*u-band
      const from=bands[band],to=bands[band+1]
      const high=from[0]*(1-f)+to[0]*f,low=from[1]*(1-f)+to[1]*f,trail=from[2]*(1-f)+to[2]*f
      const rest=-.16-.57*Math.sin(Math.PI*u)+.68*u**3
      const raised=.21+1.41*Math.sin(1.8*u)+.79*u**5
      const lowered=-.36-.91*Math.sin(3.31*u)+.37*u**4
      const flick=(1-.65*low)*u**3*(.23*Math.sin(t*3.3-dir)+.33*swish)
      const free=rest*(1-high-low-trail)+raised*high+lowered*low+
        trail*(.15-.37*lag+.39*Math.sin(u*5))+flick
      // Pull the tip forward under the pelvis between the hind legs.
      const tucked=-.68-2.47*Math.sin(u*Math.PI*.5)
      const pitch=free*(1-flee-curl)+tucked*flee-curl*(.35+2.58*u)
      const sway=(1-flee)*(1-curl)*dir*u*(.29*Math.sin(t*2+dir-2*u)+.21*swish)
      tangent.set(Math.sin(sway),Math.sin(pitch),-Math.cos(pitch)).normalize()
      const size=(.094-.012*u-.025*u**3)*(1+.21*hiss)
      // Turn along the floor before crossing it, keeping every link rigid.
      const clearance=height+normal.dot(center)-size-.025
      const slope=normal.dot(tangent)
      if(slope<0&&clearance<.29){
        const vertical=slope*clamp(clearance/.29)
        tangent.addScaledVector(normal,-slope).normalize()
          .multiplyScalar(Math.sqrt(1-vertical*vertical)).addScaledVector(normal,vertical)
      }
      if(i&&i<=B-2)center.addScaledVector(tangent,segment)
      cross.crossVectors(tangent,across).normalize()
      across.crossVectors(cross,tangent).normalize()
      if(i>B-2)center.addScaledVector(tangent,size*(Math.sin(cap)-Math.sin(cap-Math.PI/4)))
      for(let j=0;j<=A;j++){
        const angle=2*Math.PI*j/A,r=Math.cos(cap)*size
        const a=r*Math.cos(angle),b=r*Math.sin(angle)
        pos.setXYZ(i*(A+1)+j,center.x+a*across.x+b*cross.x,center.y+a*across.y+b*cross.y,center.z+a*across.z+b*cross.z)
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals()
  }
}
