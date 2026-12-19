import * as T from './vendor/three.js'

// The texture and skyline belong to the venue, never to the duel RNG.
function generator(){
  let n=709
  return ()=>((n=(1664525*n+1013904223)>>>0)/4294967296)
}
function court(){
  const random=generator(),size=1024
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  c.fillStyle='#bcb8ab';c.fillRect(0,0,size,size)
  for(let i=0;i<3500;i++){
    c.fillStyle=i%2?'#fff4d709':'#494c5c06'
    c.beginPath();c.ellipse(size*random(),size*random(),random()*64,random()*28,random()*3,0,2*Math.PI);c.fill()
  }
  c.translate(512,512)
  for(let i=-448;i<512;i+=128){
    c.fillStyle='#595e614a';c.fillRect(i,-512,1.2,size);c.fillRect(-512,i,size,1.2)
    c.fillStyle='#ffffff59';c.fillRect(i+1,-512,1,size);c.fillRect(-512,i+1,size,1)
  }
  // Worn double chalk line, four broken arcs and a stencilled paw.
  function ring(r,width,color){
    c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  ring(213,5,'#fff6d7cb');ring(220,1.7,'#fff8e3cc')
  for(let i=0;i<4;i++){
    c.beginPath();c.arc(0,0,232,.11,Math.PI/2-.11)
    c.lineWidth=10;c.strokeStyle=i%2?'#527d87a8':'#e99332bf';c.stroke()
    c.fillStyle='#fff9e6c0';c.fillRect(-3,201,6,39)
    c.rotate(Math.PI/2)
  }
  c.fillStyle='#fff7dc8c'
  for(const [x,y,w,h,a] of [[0,12,20,14,0],[-23,-5,6,9,-.44],[-9,-15,7,10,-.17],[9,-15,7,10,.17],[23,-5,6,9,.44]]){
    c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill()
  }
  const pixels=c.getImageData(0,0,size,size),d=pixels.data
  for(let i=0;i<d.length;i+=4){
    const grain=(random()-.5)*16+(random()<.055?-26:0)
    d[i]+=grain;d[i+1]+=grain;d[i+2]+=grain
  }
  c.putImageData(pixels,0,0)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

// Bake all four sides into one static mesh. Dragging the camera reveals
// the backs of the parapets, laundry, water tanks and neighboring buildings.
function rooftops(){
  const random=generator(),xyz=[],rgb=[],normals=[]
  const box=new T.BoxGeometry(),tank=new T.CylinderGeometry(.5,.5,1,14),leaves=new T.IcosahedronGeometry(.5,0)
  const v=new T.Vector3(),m=new T.Matrix4(),n=new T.Matrix3()
  const color=new T.Color(),rotation=new T.Quaternion(),yaw=new T.Matrix4()
  function add(x,y,z,w,h,d,paint,geo=box,roll=0){
    rotation.setFromAxisAngle(v.set(0,0,1),roll)
    m.makeRotationFromQuaternion(rotation).scale(v.set(w,h,d)).setPosition(x,y,z).premultiply(yaw)
    n.getNormalMatrix(m);color.set(paint)
    const {position,normal}=geo.attributes
    for(let j=0;j<(geo.index?.count??position.count);j++){
      const i=geo.index?geo.index.getX(j):j
      v.fromBufferAttribute(position,i).applyMatrix4(m);xyz.push(v.x,v.y,v.z)
      v.fromBufferAttribute(normal,i).applyNormalMatrix(n);normals.push(v.x,v.y,v.z)
      rgb.push(color.r,color.g,color.b)
    }
  }
  const geo=new T.BufferGeometry(),sides=[]
  for(let side=0;side<4;side++){
    const start=xyz.length/3
    yaw.makeRotationY(side*Math.PI/2)
    const rail=0x426173
    add(0,.26,-7.25,14.65,.54,.28,0xc4bfae)
    add(0,.14,-7.09,14.55,.24,.045,0x698e90)
    add(0,.55,-7.25,14.65,.08,.37,0xe8e0c9)
    for(let j=-7;j<=7;j+=2)add(j,.98,-7.25,.055,.88,.055,rail)
    for(const y of [.8,1.35])add(0,y,-7.25,14.55,.055,.055,rail)
    for(let j=-3;j<=3;j++){
      const x=j*5.2+.8,z=-12-random()*5,y=1.2+random()*3.3
      const wall=[0xdbc59e,0xabbec4,0xebddbe,0xa1b6b8][Math.floor(random()*4)]
      add(x,y-4,z,5,8,4,wall)
      add(x,y,z,5.2,.19,4.2,0xf5e6c9)
      for(let col=-1;col<=1;col++)for(let row=0;row<3;row++){
        const xx=x+col*1.51,yy=y-.92-row*1.44
        add(xx,yy,z+2,.87,.84,.06,random()<.2?0xfde6ba:0x597583)
        add(xx,yy,z+2.045,.055,.84,.05,wall)
        add(xx,yy-.43,z+2.05,1,.08,.2,0xf3e2be)
      }
      if(j%2){
        add(x,y+.75,z,1.32,1.42,1.32,0x82a1ac,tank)
        for(const h of [.22,1.23,1.47])add(x,y+h,z,1.39,.08,1.39,rail,tank)
      }else{
        add(x-.4,y+.94,z,.045,2,.045,rail)
        add(x-.4,y+1.75,z,1.1,.05,.05,rail)
      }
      add(j*8,-1,-24,7,11+random()*9,6,0x8aaabd)
    }
    for(const x of [-5.5,5.2]){
      for(let i=0;i<15;i++)add(x+random()*3-1.5,.45+random()*1.42,-8.7-random(),
        1.2+random(),1.1+random(),1.7,[0x62846f,0x80a573,0xafbc69,0x547b72][i%4],leaves,random())
      add(x,.32,-6.46,.72,.64,.72,0xbc6947,tank)
      add(x,.63,-6.46,.8,.14,.8,0xe0915e,tank)
      for(let i=-2;i<=2;i++)add(x+.15*i,.91,-6.45+random()*.25,.25,.7+random()*.55,.28,i%2?0x518671:0x87a74f,leaves,-.39*i)
    }
    if(side%2===0){
      for(const x of [-4.6,1.5])add(x,1.75,-9,.06,3.5,.06,rail)
      add(-1.55,3.22,-9,6.1,.021,.025,rail)
      for(let i=0;i<5;i++){
        const x=-4+i*1.03,h=[.81,1.13,.62,.74,1.01][i]
        add(x,3.22-h/2,-9,.81,h,.045,[0xf8ead3,0x5495aa,0xf29363,0xf5e7c2,0xeeb349][i],box,.045*(i%3-1))
        for(const dx of [-.31,.31])add(x+dx,3.22,-8.95,.045,.14,.06,rail)
      }
    }
    geo.addGroup(start,xyz.length/3-start,side)
    sides.push(new T.MeshLambertMaterial({vertexColors:true}))
  }
  box.dispose();tank.dispose();leaves.dispose()
  for(const [key,array] of [['position',xyz],['color',rgb],['normal',normals]])
    geo.setAttribute(key,new T.Float32BufferAttribute(array,3))
  return new T.Mesh(geo,sides)
}

export function arena(scene){
  scene.background=new T.Color(0xbfe4f6)
  scene.fog=new T.Fog(0xd3e9f4,9,31)
  const backdrop=rooftops()
  scene.add(backdrop)
  const floor=new T.Mesh(new T.PlaneGeometry(18,18),new T.MeshLambertMaterial({map:court()}))
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
  const key=new T.DirectionalLight(0xffefd4,2.12)
  key.position.set(-3,7,4);key.castShadow=true
  key.shadow.mapSize.set(1536,1536)
  Object.assign(key.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.4,far:20})
  key.shadow.bias=-.00028;key.shadow.normalBias=.009
  const rim=new T.DirectionalLight(0xc4dcff,1.04);rim.position.set(3,4,-4)
  scene.add(key,rim,new T.HemisphereLight(0xe6edff,0xc7c9de,1.45))
  // Cut away only the near side on pullback or manual orbit.
  return ({x,z})=>{
    backdrop.material[0].visible=z>-5.8
    backdrop.material[1].visible=x>-5.8
    backdrop.material[2].visible=z<5.8
    backdrop.material[3].visible=x<5.8
  }
}
