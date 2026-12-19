import * as T from './vendor/three.js'
import {clamp} from './photos.mjs'

const smooth=t=>(t=clamp(t),t*t*(3-2*t))

// Cut the actual portrait mesh along the lips. Each crossed edge gets two
// coincident vertices with identical photo coordinates and different jaw weights.
export function makeJaw(head,pos,uv,shade,indices,lip){
  const [cx,cy,cz]=lip
  const joint=new T.Bone()
  joint.name='mandible'
  joint.position.set(cx,cy+.036,cz-.342)
  head.add(joint)
  const half=.212
  const distance=[],weights=[],faces=[],cuts=new Map(),walls=[]
  const falloff=(x,z)=>smooth((half-Math.abs(x-cx))/.117)*smooth((z-.14)/.16)
  for(let i=0;i<shade.length;i++){
    const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2]
    const u=Math.abs(x-cx)/half
    const d=y-cy+.014*Math.sin(Math.min(1,u)*Math.PI)-.022*smooth((u-.49)/.51)
    distance.push(d)
    // The chin follows the hinge. Its influence fades into both cheeks.
    const w=falloff(x,z)
    const chin=smooth(-d/.106)*smooth((.31-Math.abs(x-cx))/.21)*smooth((z+.03)/.265)
    weights.push(d<0?Math.max(w,chin)*(1-.21*smooth(-d/.19)):0)
  }
  function cut(a,b){
    if(a>b)[a,b]=[b,a]
    const key=a+':'+b
    if(cuts.has(key))return cuts.get(key)
    const f=distance[a]/(distance[a]-distance[b])
    const mix=(src,n,k)=>src[n*a+k]*(1-f)+src[n*b+k]*f
    const x=mix(pos,3,0),y=mix(pos,3,1),z=mix(pos,3,2)
    const w=falloff(x,z),upper=shade.length
    for(const weight of w?[0,w]:[0]){
      pos.push(x,y,z)
      uv.push(mix(uv,2,0),mix(uv,2,1));shade.push(mix(shade,1,0))
      weights.push(weight)
    }
    const edge={upper,lower:w?upper+1:upper,w}
    cuts.set(key,edge)
    return edge
  }
  for(let i=0;i<indices.length;i+=3){
    const tri=indices.slice(i,i+3)
    const top=[],bottom=[],cross=[]
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3]
      const high=distance[a]>=0
      ;(high?top:bottom).push(a)
      if(high!==(distance[b]>=0)){
        const edge=cut(a,b)
        top.push(edge.upper);bottom.push(edge.lower);cross.push(edge)
      }
    }
    for(const poly of [top,bottom])for(let j=2;j<poly.length;j++)faces.push(poly[0],poly[j-1],poly[j])
    if(cross.some(e=>e.w))walls.push(cross)
  }
  const skin=new T.BufferGeometry()
  const v=new T.Float32BufferAttribute(pos,3)
  skin.setIndex(faces);skin.setAttribute('position',v)
  skin.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  skin.setAttribute('photo',new T.Float32BufferAttribute(shade,1))
  const moving=[]
  weights.forEach((w,i)=>{if(w)moving.push(i)})

  // A recessed strip runs from the palate to the moving lip, including the
  // corners. Its first and last rows share the exact cut positions.
  const lining=new T.BufferGeometry(),colors=[],idx=[]
  const rows=12,cols=2*(rows+1)
  const mouth=new T.BufferAttribute(new Float32Array(walls.length*cols*3),3)
  walls.forEach((_,i)=>{
    for(let j=0;j<=rows;j++){
      const rim=Math.min(j,rows-j)
      const c=new T.Color(rim===0?0x512d32:rim===1?0x9a484c:rim===2?0x672636:0x310f20)
      colors.push(...c.toArray(),...c.toArray())
      const k=i*cols+2*j
      if(j)idx.push(k-2,k-1,k,k,k-1,k+1)
    }
  })
  lining.setIndex(idx);lining.setAttribute('position',mouth)
  lining.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const cavity=new T.Mesh(lining,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  cavity.name='palate';cavity.frustumCulled=false;head.add(cavity)
  const teeth=[],enamel=new T.MeshLambertMaterial({color:0xfff4d8})
  for(const side of [-1,1]){
    const tooth=new T.Mesh(new T.ConeGeometry(.019,.068,12),enamel)
    tooth.position.set(cx+side*.109,cy-.031,cz-.04)
    tooth.rotation.set(.21,0,Math.PI-.09*side)
    teeth.push(tooth);head.add(tooth)
  }
  const tongue=new T.Mesh(new T.SphereGeometry(1,22,14),new T.MeshLambertMaterial({color:0xdf7983}))
  tongue.name='tongue';tongue.scale.set(.084,.024,.108)
  tongue.position.set(0,-.046,.174);joint.add(tongue)
  let previous
  function articulate(open){
    const angle=.023+.72*clamp(open,0,1.1)
    if(Math.abs(angle-previous)<.003)return
    previous=angle
    joint.rotation.x=angle
    for(const tooth of teeth)tooth.visible=angle>.21
    const c=Math.cos(angle),s=Math.sin(angle)
    for(const i of moving){
      const w=weights[i],y=pos[3*i+1]-joint.position.y,z=pos[3*i+2]-joint.position.z
      v.setY(i,pos[3*i+1]+w*((c-1)*y-s*z))
      v.setZ(i,pos[3*i+2]+w*(s*y+(c-1)*z))
    }
    walls.forEach((pair,i)=>pair.forEach(({upper:a,lower:b,w},side)=>{
      for(let j=0;j<=rows;j++){
        const t=j/rows,h=Math.sin(Math.PI*t)
        const recess=w*(.145*h+.02*Math.min(1,h*3))
        mouth.setXYZ(i*cols+2*j+side,v.getX(a),v.getY(a)*(1-t)+v.getY(b)*t+.026*h*w,
          v.getZ(a)*(1-t)+v.getZ(b)*t-recess)
      }
    }))
    mouth.needsUpdate=v.needsUpdate=true
    lining.computeVertexNormals();skin.computeVertexNormals()
  }
  articulate(0)
  return {skin,articulate}
}
