// Exact support along a horizontal separating axis, using the current jaw,
// ears, teeth and eye meshes. The breath streaks are deliberately non-solid.
function edge(head,x,z){
  let far=-Infinity
  head.traverseVisible(obj=>{
    if(!obj.isMesh||obj.parent.name==='breath')return
    const m=obj.matrixWorld.elements,v=obj.geometry.attributes.position.array
    const a=x*m[0]+z*m[2],b=x*m[4]+z*m[6],c=x*m[8]+z*m[10]
    let extent=-Infinity
    for(let i=0;i<v.length;i+=3)
      extent=Math.max(extent,a*v[i]+b*v[i+1]+c*v[i+2])
    far=Math.max(far,extent+x*m[12]+z*m[14])
  })
  return far
}

export function separateHeads(left,right){
  left.head.updateWorldMatrix(true,true)
  right.head.updateWorldMatrix(true,true)
  const a=left.head.matrixWorld.elements,b=right.head.matrixWorld.elements
  const dx=b[12]-a[12],dz=b[14]-a[14],length=Math.hypot(dx,dz)
  const scale=left.root.scale.x
  if(length>2.4*scale)return
  const x=length?dx/length:1,z=length?dz/length:0
  const delta=(edge(left.head,x,z)+edge(right.head,-x,-z)+.036*scale)/2
  if(delta<=0)return
  // Share the correction evenly so it cannot drag the tracking camera.
  left.root.position.x-=x*delta;left.root.position.z-=z*delta
  right.root.position.x+=x*delta;right.root.position.z+=z*delta
}
