import * as T from './vendor/three.js'

export function arena(scene){
  // A seamless white cyclorama. Only contact shadows provide scale.
  scene.background=new T.Color(0xf7f8fa)
  const floor=new T.Mesh(new T.PlaneGeometry(96,96),new T.ShadowMaterial({color:0x4d5d76,opacity:.18}))
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
  const key=new T.DirectionalLight(0xfff8f2,2.08)
  key.position.set(-3,7,4);key.castShadow=true
  key.shadow.mapSize.set(1536,1536)
  Object.assign(key.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.4,far:20})
  key.shadow.bias=-.00028;key.shadow.normalBias=.009
  const rim=new T.DirectionalLight(0xc4dcff,1.04);rim.position.set(3,4,-4)
  scene.add(key,rim,new T.HemisphereLight(0xe6edff,0xc7c9de,1.45))
}
