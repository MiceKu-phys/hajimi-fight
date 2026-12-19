import {makeJaw} from './jaw.mjs'
import * as T from './vendor/three.js'
import {base,rim,presetFeatures,presetsOutline,traceHead} from './outline.mjs'
import {clamp} from './photos.mjs'

function part(parent,geo,material,x,y,z){
  const m=new T.Mesh(geo,material)
  m.position.set(x,y,z);parent.add(m);return m
}
function oval(parent,mat,x,y,z,w,h,d){
  const m=part(parent,new T.SphereGeometry(1,22,16),mat,x,y,z)
  m.scale.set(w,h,d)
  return m
}
const ink=()=>new T.MeshBasicMaterial({color:0x24212d})
const gauss=(x,y)=>Math.exp(-x*x-y*y)
// Each pinna is a tapered, cupped shell. Its three UV corners stay on the
// photographed ear while the whole shell can turn at the base.
function makeEar(head,side,points,x,y,surface,plain){
  const [inner,tip,outer]=(side>0?[1,2,3]:[11,10,9]).map(i=>points[i])
  const baseX=side*clamp(side*(x(inner[0])*.70+x(outer[0])*.30),.26,.338)
  const baseY=.23
  const pivot=new T.Group()
  pivot.name=side<0?'earL':'earR'
  pivot.position.set(baseX,baseY,.002);head.add(pivot)
  const height=clamp(y(tip[1])-baseY+.051,.47,.646)
  const span=clamp(Math.abs(x(outer[0])-x(inner[0]))+.207,.57,.625)
  const lean=clamp(side*(x(tip[0])-baseX),.092,.199)
  const pos=[],uv=[],colors=[],shade=[],ids=[]
  const cols=20,rows=20,stride=cols+1,offset=stride*(rows+1)
  const white=new T.Color(0xf8f8ff),rose=new T.Color(0xe9a9aa)
  for(const back of [false,true])for(let i=0;i<=rows;i++){
    const t=i/rows,w=(1-t)**.79*(1-.48*Math.exp(-t*6.5))
    for(let j=0;j<=cols;j++){
      const a=j/cols,h=a*2-1
      const bowl=Math.sin(Math.PI*a)**.78
      const notch=clamp((1-Math.abs(h))/.49)*clamp((t-.09)*7)*clamp((.89-t)*8)
      const dx=side*(lean*t+h*span*.5*w)
      const dy=height*t-h*.071*(1-t)
      const rim=.139*w-.016*t-.066*h*w
      const dz=back?rim-(.018+.27*bowl)*w:rim+w*(.014-.095*bowl+.052*(1-notch)*Math.sqrt(bowl))
      pos.push(dx,dy,dz)
      const u=(inner[0]*(1-a)+outer[0]*a)*(1-t)+tip[0]*t
      const v=(inner[1]*(1-a)+outer[1]*a)*(1-t)+tip[1]*t
      uv.push(u,1-v);shade.push(back?0:1)
      colors.push(...white.clone().lerp(rose,back?0:notch).toArray())
      const n=pos.length/3-1
      if(i&&j){
        const face=[n-stride-1,n-stride,n,n-stride-1,n,n-1]
        ids.push(...(back===(side>0)?face.reverse():face))
      }
      if(!back&&i&&(j===0||j===cols)){
        const seam=[n-stride,n,n+offset,n-stride,n+offset,n-stride+offset]
        ids.push(...((j===0)===(side>0)?seam:seam.reverse()))
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(ids)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('photo',new T.Float32BufferAttribute(shade,1))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const mesh=part(pivot,g,plain?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}):surface,0,0,0)
  mesh.castShadow=true
  return (pin,look,twist)=>{
    const fold=clamp(pin*(1+.16*side*twist))
    pivot.rotation.set(-.025-.75*fold,side*(.15+.22*fold)+.16*look,-side*(.054+.76*fold),'ZXY')
  }
}

export function makeHead(head,cat,portrait,fur,plain){
  const [mx,my]=cat.mouth||[0,-.21]
  const fallback=[[.303,.41],[.697,.41],[.5+mx/1.09,.51-(my+.083)/.958]]
  const features=cat.features||presetFeatures[cat.index]||(plain?[[.327,.498],[.673,.498],[.5,.624]]:fallback)
  const points=cat.outline||presetsOutline[cat.index]||(plain?base:traceHead(portrait,features))
  const [nx,ny]=features[2],width=1.5,height=width*clamp(cat.faceAspect||1,.9,1.1)
  const x=u=>(u-.5)*width,y=v=>(.55-v)*height
  // Round off the temples under the independent ears. Keep the original
  // forehead, cheek and chin landmarks and their direct portrait coordinates.
  const dome=points.slice()
  for(const i of [2,10]){
    const [a,b]=points[i===2?1:11],[c,d]=points[i===2?3:9]
    dome[i]=[a+.65*(c-a),b+.36*(d-b)]
  }
  const edge=rim(dome),N=edge.length
  const lip=ny+clamp((points[6][1]-ny)*.29,.026,.067)
  // Intersect a ray with the measured outline for eye and mouth attachments.
  function radius(u,v){
    const dx=u-.5,dy=v-.55
    let r=0
    for(let i=0;i<N;i++){
      const [a,b]=edge[i],[c,d]=edge[(i+1)%N]
      const det=(a-.5)*(d-b)-(b-.55)*(c-a)
      if(Math.abs(det)<1e-8)continue
      const f=(dx*(d-b)-dy*(c-a))/det,k=((a-.5)*dy-(b-.55)*dx)/det
      if(k>=-1e-6&&k<=f+1e-6)r=Math.max(r,f)
    }
    return clamp(r)
  }
  // Project only the portrait onto the front. The rear follows a separate
  // ellipsoid, so whisker pads and a lopsided crop cannot crease the cranium.
  const wide=clamp((points[4][0]-points[8][0])*.8,.562,.638)
  const tall=clamp(height*.335,.477,.534)
  const chinRoom=clamp((ny-.55)/(points[6][1]-.55)-.39,0,.43)
  function project(u,v,r=radius(u,v),rear=false){
    let dx=(u-.5)/.4,dy=(.55-v)/.35
    const m=Math.hypot(dx,dy)||1
    dx/=m;dy/=m
    const f=rear?0:1-r**3
    const q=r/(1+chinRoom*5*(1-r)*Math.max(0,-dy)**3*f)
    const X=wide*dx*q*(1-.119*dy*q)
    const Y=tall*dy*q
    const px=X+f*.48*(x(u)-wide*dx*r)
    const py=Y+f*.34*(y(v)-tall*dy*r)
    const dome=Math.sqrt(Math.max(0,1-q*q))
    const lower=clamp(-dy*q)
    const chin=.125*lower**2
    if(rear)return [X,Y,chin-.46*dome]
    const bridge=.073*gauss((u-nx)/.079,(v-ny+.036)/.12)
    const muzzle=.092*gauss((u-nx)/.159,(v-ny-.049)/.14)
    const pads=.054*gauss((Math.abs(u-nx)-.066)/.063,(v-ny-.045)/.077)
    const cheek=.042*gauss((Math.abs(dx*q)-.56)/.35,(dy*q+.34)/.32)
    return [px,py,.433*dome+chin+(bridge+muzzle+pads+cheek)*(1-q**8)]
  }
  const pos=[],uv=[],ids=[],shade=[]
  // Equal angle sampling rounds the silhouette without an extruded side wall.
  for(let i=0;i<=56;i++){
    const angle=i*Math.PI/56,r=Math.sin(angle),start=pos.length/3
    edge.forEach(([U,V],j)=>{
      const u=.5+(U-.5)*r,v=.55+(V-.55)*r
      const f=clamp((30-i)/9)
      pos.push(...project(u,v,r,i>28))
      uv.push(u,1-v);shade.push(f)
      if(start){
        const a=start+j,b=start+(j+1)%N
        ids.push(a-N,b,a,a-N,b-N,b)
      }
    })
  }
  const snout=project(nx,ny),lipPos=project(nx,lip)
  lipPos[1]=Math.min(lipPos[1],snout[1]-.074)
  const {skin:g,articulate}=makeJaw(head,pos,uv,shade,ids,lipPos)
  let surface=fur
  const gaze={value:0},squint={value:0}
  if(!plain){
    const map=new T.CanvasTexture(portrait);map.colorSpace=T.SRGBColorSpace
    surface=new T.MeshLambertMaterial({map,side:T.DoubleSide})
    surface.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{coat:{value:fur.map},gaze,squint,
        leftEye:{value:new T.Vector2(features[0][0],1-features[0][1])},
        rightEye:{value:new T.Vector2(features[1][0],1-features[1][1])}})
      s.vertexShader='attribute float photo;varying float alphaFace; varying vec2 furUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nalphaFace=photo;furUV=vec2(.5+.23*atan(position.x,max(.01,-position.z))+.18*position.x,.5+position.y*.78);')
      s.fragmentShader='uniform sampler2D coat;uniform vec2 leftEye,rightEye;uniform float gaze,squint; varying float alphaFace; varying vec2 furUV;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        vec2 q=vMapUv;
        vec2 eye=q.x < .5?leftEye:rightEye;
        vec2 delta=(q-eye)/vec2(.102,.078);
        float k=exp(-dot(delta,delta));
        q.x-=gaze*.031*k;
        q.y+=(q.y-eye.y)*squint*1.25*k;
        diffuseColor*=mix(texture2D(coat,furUV),texture2D(map,q),alphaFace);`)
    }
  }
  const ears=[-1,1].map(side=>makeEar(head,side,points,x,y,surface,plain))
  const skull=part(head,g,surface,0,0,0)
  skull.castShadow=true;skull.frustumCulled=false
  const eyes=[],black=ink()
  if(plain){
    for(const [i,[u,w]] of features.slice(0,2).entries()){
      const side=i?1:-1,eye=new T.Group()
      head.add(eye);eye.position.set(...project(u,w));eye.position.z+=.011
      eye.rotation.y=side*.365
      eye.rotation.x=(w-.55)*1.27-.144
      oval(eye,black,0,0,0,.153,.129,.045)
      oval(eye,new T.MeshBasicMaterial({color:0xffffff}),0,0,.009,.139,.114,.043)
      const pupil=oval(eye,black,0,0,.051,.053,.091,.022)
      oval(pupil,new T.MeshBasicMaterial({color:0xffffff}),-.26,.38,.91,.21,.115,.14)
      const lid=oval(eye,black,0,.095,.056,.151,.021,.018)
      eyes.push({eye,pupil,lid,side})
    }
    const nose=part(head,new T.ConeGeometry(.061,.068,3),black,snout[0],snout[1],snout[2]+.012)
    nose.rotation.z=Math.PI
  }
  const air=new T.Group();air.name='breath';head.add(air)
  const airMat=new T.MeshBasicMaterial({color:0xff782f,transparent:true,depthWrite:false})
  for(let i=-1;i<=1;i++){
    const ray=part(air,new T.ConeGeometry(.058,i===0?.54:.38,5),airMat,0,i*.161,.18)
    ray.rotation.x=1.57-i*.43
  }
  return ({open,pin,look,blink,flash,twist,flick=0})=>{
    const k=clamp(open,0,1.18)
    ears.forEach((pose,i)=>pose(clamp(pin+(i?.37:-.37)*flick),look,twist))
    gaze.value=look;squint.value=blink
    eyes.forEach(({eye,pupil,lid,side})=>{
      eye.rotation.z=side*(.08+.31*pin)+.1*twist
      eye.scale.y=1-.75*blink
      pupil.position.x=.071*look
      pupil.scale.x=.056-.027*pin
      lid.position.y=.105-.049*pin
    })
    articulate(k)
    air.visible=flash>.02
    air.position.set(lipPos[0],lipPos[1]-.028,lipPos[2]+.112+.116*(1-flash))
    air.rotation.y=.117*look;air.rotation.z=-.52*twist
    air.scale.setScalar(.32+.77*flash);airMat.opacity=clamp(flash*1.65)
  }
}
