export function showLandmarks(container,r,onlyHead){
  const ns='http://www.w3.org/2000/svg'
  const add=(parent,tag,attrs)=>{
    const el=document.createElementNS(ns,tag)
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value)
    parent.append(el)
    return el
  }
  const layer=add(container,'svg',{id:'landmarks','aria-label':'自动识别位置',viewBox:'0 0 1000 1000',preserveAspectRatio:'none'})
  function group(color,points){
    const valid=points.filter(p=>p&&p.score>0&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)
    if(valid.length>1)add(layer,'polyline',{points:valid.map(p=>[p.x*1000,p.y*1000].join(',')).join(' '),fill:'none',stroke:color,'stroke-width':2.5,'vector-effect':'non-scaling-stroke'})
    for(const p of valid)add(layer,'circle',{fill:color,cx:p.x*1000,cy:p.y*1000,r:12,stroke:'#171827','stroke-width':1.4,'vector-effect':'non-scaling-stroke'})
  }
  const p=r.points
  if(r.face)group('#ffdc38',[p[0],p[2],p[1]])
  else if(r.profile)group('#ffdc38',[r.profile.eye,r.profile.nose])
  if(onlyHead)return
  group('#54e6ff',r.bodyVisible.map((v,i)=>v&&p[3+i]))
  r.paws.forEach((foot,i)=>{if(foot)group('#6aff8a',[p[5+3*i],p[6+3*i],foot])})
}
export function tips(r){
  const text=[]
  if(r.profile)text.push('侧脸已计分，另一侧用镜像预览。可在图鉴补拍正脸。')
  else if(!r.face)text.push('眼鼻没看清，可在图鉴补拍正脸。')
  if(!r.bodyVisible.every(Boolean))text.push('换到侧面，让脖子和尾根都入镜。')
  if(!r.paws.every(Boolean))text.push('等猫迈步、四爪错开时再拍一张。')
  return text.join('')||'脸、躯干和四只爪子都已定位。'
}
