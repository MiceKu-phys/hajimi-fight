import {entrances,entries} from './routines.mjs'
import {pickRival} from './challenge.mjs'
import {installRooms} from './rooms.mjs'
import {installRing} from './ring.mjs'
import {approachMs,clashMs,finishMs,celebrateMs,liveTimeline} from './room-clock.mjs'
import {arenaSignals} from './signals.mjs'
import {rates} from './power.mjs'
import {createScene,preview,rigSettings,builds,bodyType} from './scene.mjs'
import {loadImage,preparePresets,patches,locate,region,jpg,clamp} from './photos.mjs'
import {cooldown,moves,duel,advance,recognition,serial,count,power,presets} from './rules.mjs'
import {base,featurePoints,traceHead,rim,validOutline} from './outline.mjs'
import {detectRefined,profilePortrait,refinedRecognition} from './identify.mjs'
import {showLandmarks,tips} from './landmarks.mjs'
import {drawPerks,perkLabels,fingerprint} from './perks.mjs'
import {cloudPose,endpoint} from './cloud.mjs'
import {detect} from './pose.mjs'

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const icon=id=>'<svg><use href="#'+id+'"/></svg>'
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const players=$$('.player'),dialog=$('#modal'),box=$('#box')
let scene, pair=presets.slice(0,2), owned=[],history=[],busy=false,muted=false,db
function hud(cats=pair,side=null){
  cats.forEach((cat,i)=>{
    players[i].innerHTML='<div class="line"><div class="info"><small>'+(side!==null?(i===side?'我方':'好友'):i?(cat.index==null?'对手':'擂主'):'我方')+'</small><b>'+safe(cat.name)+'</b></div><span class="serial">'+(side!==null?'好友对战':serial(cat))+'</span></div><div class="stat">'+icon('bolt')+'战力 <strong>'+power(cat)+'</strong></div><div class="buffs"></div><span class="scoreNote" hidden></span>'
  })
}
hud()
const signals=arenaSignals($('#matchup'),$('.hud'))
// Older cached photo modules fill cat.images but return no poster URLs.
let posters,loading='内置猫照片'
try{
  posters=await preparePresets(presets)
  loading='三维场景'
  scene=await createScene($('#view'),signals.draw)
  loading='出战猫咪'
  await scene.setPair(pair)
  $('#fight').disabled=false
}catch(e){
  console.error(loading,e)
  $('#status').textContent=loading==='三维场景'&&/webgl/i.test(e.message)
    ?'无法启动 WebGL，请换用支持 3D 的浏览器'
    :loading+'加载失败，请刷新重试'
}
$$('.posters image').forEach((el,i)=>{
  const fallback=['./assets/ginger.png','./assets/gray.png']
  el.setAttribute('href',posters?.[i]||fallback[i])
})

let timer,revision=0
function toast(msg){
  clearTimeout(timer);$('#toast').textContent=msg
  timer=setTimeout(()=>$('#toast').textContent='',2700)
}
function modal(title,body){
  revision++
  box.innerHTML='<div class="split"><h2>'+title+'</h2><button class="close" aria-label="关闭">×</button></div>'+body
  $('.close').onclick=()=>dialog.close()
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('hajimi',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('cats',{keyPath:'id',autoIncrement:true})
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
function store(method,data){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('cats',method==='getAll'?'readonly':'readwrite')
    const req=tx.objectStore('cats')[method](data)
    tx.oncomplete=()=>resolve(req.result)
    tx.onabort=()=>reject(tx.error)
  })
}
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
function save(key,value){
  try{localStorage.setItem(key,JSON.stringify(value))}
  catch{toast('浏览器存储不可用，设置和战绩仅在本页有效')}
}
const all=()=>[...owned,...presets]
const byId=id=>all().find(c=>c.id===id)
let changing=0
async function lineup(){
  if(!scene)return
  const id=++changing
  const selected=pair.slice()
  $('#fight').disabled=true
  hud()
  try{
    await scene.setPair(selected)
    if(id!==changing)return
    save('pair',selected.map(c=>c.id))
    $('#fight').disabled=false
  }catch(e){
    if(id===changing)toast('贴图加载失败，请重新选择猫咪')
  }
}
try{
  db=await openDB()
  owned=(await store('getAll')).reverse().map(c=>({...c,id:c.id+4}))
  const last=read('pair',[]).map(byId)
  if(scene&&last.length===2&&last.every(Boolean)&&last[0]!==last[1]){
    pair=last;await lineup()
    if($('#fight').disabled){pair=presets.slice(0,2);await lineup()}
  }
}catch{toast('存储不可用，仍可用内置猫咪试玩')}
history=read('history',[])
function choose(cat,side){
  if(pair[1-side]===cat)pair[1-side]=pair[side]
  pair[side]=cat
  dialog.close();enterArena();lineup()
}
function gallery(side=null,onPick=null){
  if(busy)return
  const cats=all()
  const cards=list=>list.map(c=>'<button class="card '+(c===pair[side]?'selected':'')+'"><img alt="" src="'+(c.face||c.thumb)+'"><b>'+safe(c.name)+'</b><span class="muted">'+serial(c)+' · 战力 '+power(c)+' · <span style="white-space:nowrap">'+count(c)+' 爪</span></span>'+(!onPick&&pair.includes(c)?'<small>'+(c===pair[0]?'我方':'对手')+'</small>':'')+'</button>').join('')
  const group=(title,list)=>'<h3>'+title+' · '+list.length+'</h3><div class="grid">'+cards(list)+'</div>'
  modal(onPick?'选择出战猫咪':side===null?'猫咪图鉴':side?'选择对手':'选择我方',
    '<div class="split"><p>'+(side===null?'点猫咪查看详情':'点选一只猫上场')+'</p><button class="gold" id="add">'+icon('camera')+'拍照识猫</button></div>'+
    (owned.length?group('我的猫',owned):'<p>还没收集猫咪？可以先选内置猫。</p>')+group('内置猫',presets))
  $('#add').onclick=()=>collection(null,onPick||(cat=>choose(cat,side??0)))
  $$('.card').forEach((el,i)=>el.onclick=()=>{
    const c=cats[i]
    if(onPick){onPick(c);return}
    if(side!==null){choose(c,side);return}
    detail(c)
  })
}
function detail(c){
  modal(safe(c.name)+' <small class="muted">'+serial(c)+'</small>',
    '<img alt="猫咪贴图" style="border-radius:14px;display:block;width:min(66%,28vh);margin:16px auto" src="'+(c.face||c.thumb)+'">'+metrics(c)+
    '<p>'+comment(c)+'</p><button id="studio" class="wide">试动作 · 调整骨骼</button><div class="grid"><button id="pick" class="gold">设为我方</button><button class="black" id="rival">设为对手</button></div><div class="split"><button id="back">返回图鉴</button>'+(c.face?'<button class="remove">删除这只猫</button>':'')+'</div>')
  if(c.face){
    $('#studio').insertAdjacentHTML('beforebegin','<button class="wide" id="reshoot">'+icon('camera')+'补拍正脸 · 保留战力和词条</button>')
    $('#reshoot').onclick=()=>collection(c)
  }
  $('#studio').onclick=()=>studio(c)
  $('#pick').onclick=()=>choose(c,0)
  $('#rival').onclick=()=>choose(c,1)
  $('#back').onclick=()=>gallery()
  if(c.face)$('.remove').onclick=()=>{
    modal('删除这只猫？','<p>将从本机图鉴移除「'+safe(c.name)+'」和贴图，保留已完成的对战记录。</p><div class="grid"><button id="cancel">取消</button><button class="black" id="delete">确认删除</button></div>')
    $('#cancel').onclick=()=>detail(c)
    $('#delete').onclick=async()=>{
      try{
        await store('delete',c.id-4)
        owned=owned.filter(o=>o!==c)
        const i=pair.indexOf(c)
        if(i>=0){pair[i]=presets.find(p=>!pair.includes(p));await lineup()}
        gallery()
      }catch{$('#box p').textContent='删除失败，请稍后重试'}
    }
  }
}
function metrics(c){
  return '<div class="metrics"><span>四爪 '+count(c)+'/4</span><span>花纹 '+c.stripe+'</span><span>清晰 '+c.sharp+'</span><span>战力 '+power(c)+'</span></div><div class="perks">'+perkLabels(c)+'</div>'
}
function comment(c){
  return ['只见大脸，四条腿全靠想象。','一爪撑起整条街。','两爪着地，另外两爪在休假。','三爪鼎立，再找一只爪！','四爪齐全，看谁嗓门大！'][count(c)]
}
function collection(target=null,onAdopt=cat=>choose(cat,0)){
  if(busy)return
  const intro=target?'给「'+safe(target.name)+'」换一张正脸。只更新脸部外观，战力 '+power(target)+' 和原词条保持不变。':'请拍一只猫，尽量拍全眼鼻、躯干和四只爪子。侧脸也可以收，之后可从图鉴补拍正脸。'
  const method=endpoint?'<label class="row"><input type="checkbox" id="useCloud">云端识别 · 仅本次</label><p class="muted">勾选后将发送最长边 384 像素的缩略图给识别服务，可能包含背景和人物。原图留在本机。取消勾选可使用本机识别。</p>':'<p class="muted">照片仅在本机处理。首次自动定位需要约 39 MB 模型包，也可以手动框选。</p>'
  modal(target?'补拍正脸':'拍照识猫','<p>'+intro+'</p>'+method+'<label class="upload gold wide">'+icon('camera')+'选择照片<input id="file" type="file" accept="image/*" hidden></label><label class="upload wide" id="take">打开相机<input type="file" accept="image/*" capture="environment" hidden></label>')
  if(!matchMedia('(pointer:coarse)').matches)$('#take').hidden=true
  $$('input[type=file]').forEach(el=>el.onchange=()=>{if(el.files[0])editor(el.files[0],target,!!$('#useCloud')?.checked,onAdopt)})
}
function features(canvas){
  const c=document.createElement('canvas');c.width=c.height=96
  const g=c.getContext('2d');g.drawImage(canvas,0,0,96,96)
  const d=g.getImageData(0,0,96,96).data
  const gray=i=>.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2]
  let sharp=0,stripe=0,n=0
  for(let i=0;i<96*96;i++){
    const x=i%96,y=Math.floor(i/96)
    if(Math.hypot(x-48,y-48)>42)continue
    sharp+=Math.abs(4*gray(i)-gray(i+1)-gray(i-1)-gray(i+96)-gray(i-96))
    stripe+=Math.abs(gray(i-4)+gray(i+4)-2*gray(i))
    n++
  }
  return {sharp:Math.min(100,Math.round(5*sharp/n)),stripe:Math.min(100,Math.round(2.3*stripe/n))}
}
const controls=[['arch','弓背'],['jump','跳步'],['stride','步幅'],['jaw','张嘴'],['recoil','后撤'],['pace','节奏']]
Object.assign(rigSettings,read('rig',{}))
function setupPreview(view,change,initial){
  const picker='<div class="row builds">'+builds.map((name,i)=>'<button aria-pressed="'+(i===initial)+'">'+name+'</button>').join('')+'</div>'

  const panel=$('#rig')
  panel.innerHTML=picker+'<div class="row">'+moves.slice(0,4).map(m=>'<button>'+m[1]+'</button>').join('')+'<button>蹦跶</button><button>斜眼</button></div><details><summary>骨骼与节奏</summary>'+
    controls.map(([key,label])=>'<label class="row">'+label+'<input data-rig="'+key+'" type="range" min="55" max="145" value="'+Math.round(100*rigSettings[key])+'"><output>'+Math.round(100*rigSettings[key])+'%</output></label>').join('')+'<button id="resetRig">恢复默认</button></details><details id="sounds"><summary>实录试听</summary><div></div></details>'
  function audition(i,clip){
    enable();silence(muted)
    if(muted)toast('当前已静音，可在主界面打开音效')
    view.play(i,cue(i,clip))
  }
  $$('#rig .builds button').forEach((b,i)=>b.onclick=()=>{
    $$('#rig .builds button').forEach(el=>el.setAttribute('aria-pressed',el===b))
    change(i)
  })
  $$('#rig .row:not(.builds) button').forEach((b,i)=>b.onclick=()=>{if(i>=4){stop();view.play(i+1)}else audition(i)})
  const sounds=$('#sounds div')
  ready.then(ok=>{
    if(!sounds.isConnected)return
    if(!ok)sounds.textContent='部分录音未加载，请刷新重试。'
    ;['sample','warble','howl',...types].forEach((type,index)=>{
      const i=index<3?1:index-3
      if(!bank.some(c=>c.type===type))return
      const row=document.createElement('div')
      row.className='row'
      row.textContent=['内个原声','哦昂昂','长嚎','哈气','其他吼声','喵叫','咀嚼','扑抱'][index]
      bank.filter(c=>c.type===type).forEach((clip,n)=>{
        const b=document.createElement('button')
        b.textContent='▶ '+(n+1);b.title=clip.name
        b.onclick=()=>audition(i,clip)
        row.append(b)
      })
      sounds.append(row)
    })
  })
  $$('[data-rig]').forEach(r=>r.oninput=()=>{
    rigSettings[r.dataset.rig]=+r.value/100;r.nextElementSibling.textContent=r.value+'%'
    save('rig',rigSettings)
    stop()
    view.play(r.dataset.rig==='jump'?5:['stride','recoil'].includes(r.dataset.rig)?4:0)
  })
  $('#resetRig').onclick=()=>{$$('[data-rig]').forEach(r=>{r.value=100;r.oninput()})}
}
async function studio(cat){
  modal('动作调试','<canvas id="sample"></canvas><div id="rig"></div><p>拖动旋转，点击招式试动作。体型仅供对比，收猫时可保存。骨骼幅度与播放节奏应用于双方，不改变战力。</p>')
  const view=preview($('#sample'))
  const images=cat.images||await Promise.all([cat.face,cat.fur,...(cat.legs||[])].map(loadImage))
  if(!dialog.open||!$('#sample'))return
  setupPreview(view,build=>view.draw({...cat,build},images),bodyType(cat))
  view.draw(cat,images)
}
async function editor(file,target,cloud,onAdopt){
  const url=URL.createObjectURL(file)
  modal('正在读取照片','<p>正在准备贴图…</p>')
  let img,photoKey,priorBody
  const token=revision
  try{
    ;[img,photoKey,priorBody]=await Promise.all([loadImage(url),target?null:fingerprint(file),
      target?Promise.all([target.fur,...(target.legs||[])].map(loadImage)):null])
  }catch{
    if(revision===token&&dialog.open)modal('无法读取','<p>请换用浏览器支持的 JPG、PNG 或 WebP 照片。</p>')
    return
  }finally{URL.revokeObjectURL(url)}
  if(token!==revision||!dialog.open)return
  const labels=['脸部','身体','左前腿','右前腿','左后腿','右后腿']
  modal(target?'补拍正脸':'照片工坊','<p id="note">正在'+(cloud?'云端':'本机')+'定位，直接拖动可改为手动。</p><div class="workshop"><section><div id="photo"><div id="face"></div><i id="nose"></i></div><div class="parts">'+labels.map(s=>'<button>'+s+'</button>').join('')+'</div><button id="pinNose" aria-pressed="false">定位鼻尖</button><p>拖动取景框，尽量包含耳尖和下巴。点「定位鼻尖」后点原图。</p><details id="editHead"><summary>修头型 · 耳尖、两腮、下巴</summary><canvas id="outline" width="512" height="512" aria-label="拖动黄点贴合头部轮廓"></canvas><div class="split"><p>拖动黄点贴合轮廓，头型随猫保存。</p><button id="retrace">重新描边</button></div></details>'+
    [['size','宽度',2,100],['height','高度',2,100],['angle','旋转',-180,180]].map(([id,s,min,max])=>'<label class="row">'+s+'<input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step=".5"></label>').join('')+
    '<div class="row" id="toggles">'+['左前爪','右前爪','左后爪','右后爪'].map(s=>'<button class="pawtoggle">'+s+'</button>').join('')+'</div><p>手动调整只改变贴图。四爪计分以自动定位为准。</p></section>'+
    '<section><canvas id="sample"></canvas><div id="rating"></div><p id="advice"></p><div id="rig"></div><input type="text" id="name" maxlength="6" placeholder="给猫取名（最多 6 个字）"><button class="gold wide" id="adopt">收进图鉴并出战</button></section></div>')
  if(target){
    $$('.parts,#toggles,#toggles+p,#name,#rig').forEach(el=>el.hidden=true)
    $('#adopt').textContent='确认换脸 · 保留原战力和词条'
  }
  $('#adopt').insertAdjacentHTML('afterend','<button class="wide" id="retry">重新选照片</button>')
  $('#retry').onclick=()=>collection(target,onAdopt)
  const editRevision=revision,photo=$('#photo'),rect=$('#face')
  const W=img.naturalWidth,H=img.naturalHeight
  photo.style.width=Math.min(430,innerHeight*.325*W/H)+'px'
  photo.prepend(img)
  const view=preview($('#sample'))
  let build
  setupPreview(view,i=>{build=i;draw()})
  let boxes=locate(img),manual=false,part=0,nose,stats,frame,mirror,appearance
  let advice='自动定位完成后查看评分。手动收猫按基础档保存。'
  const original=target?null:owned.find(c=>c.photoKey===photoKey&&c.assessed)
  function assess(r){
    if(target)return target
    if(original){
      const {ratedPaws,recognition,sharp,stripe,perks}=original
      return {photoKey,ratedPaws,recognition,sharp,stripe,perks,assessed:true}
    }
    const parts=patches(img,boxes,true),f=features(parts[0]),body=features(parts[1])
    const data={photoKey,assessed:!!r,ratedPaws:r?count(r):0,recognition:r?refinedRecognition(r,recognition):{face:0,body:0},
      sharp:f.sharp,stripe:Math.round(f.stripe*.4+body.stripe*.6)}
    return {...data,perks:drawPerks(photoKey,data)}
  }
  let rating=assess(null),processing=true
  const adopt=$('#adopt')
  const updateAvailability=()=>{adopt.disabled=processing&&!manual&&!$('#note button')}
  const observer=new MutationObserver(updateAvailability)
  observer.observe($('#note'),{childList:true})
  updateAvailability()
  const paws=[false,false,false,false]
  const toggles=$$('.pawtoggle'),tabs=$$('.parts button')
  let custom=null,eyes=null,handle=-1,outlineKey=''
  const editor=$('#outline'),editBox=$('#editHead')
  const g=editor.getContext('2d')
  function paintOutline(src,profile){
    const w=editor.width
    g.setTransform(w,0,0,w,0,0)
    g.drawImage(src,0,0,1,1)
    g.beginPath();g.rect(0,0,1,1)
    rim(profile).forEach(([u,v],i)=>i?g.lineTo(u,v):g.moveTo(u,v))
    g.closePath()
    g.fillStyle='#11142594';g.fill('evenodd')
    g.strokeStyle='#ffd438';g.lineWidth=.006;g.stroke()
    profile.forEach(([u,v],i)=>{
      g.beginPath();g.arc(u,v,.019,0,2*Math.PI)
      g.fillStyle=i===handle?'#fa6830':'#ffdf58';g.fill()
      g.strokeStyle='#292839';g.lineWidth=.006;g.stroke()
    })
  }
  const uvFromEvent=e=>{
    const r=editor.getBoundingClientRect()
    return [clamp((e.clientX-r.left)/r.width,.01,.99),clamp((e.clientY-r.top)/r.height,.01,.99)]
  }
  editor.onpointerdown=e=>{
    if(!stats)return
    const [x,y]=uvFromEvent(e)
    let dist=.085
    stats.outline.forEach(([u,v],i)=>{
      const d=Math.hypot(x-u,y-v)
      if(d<dist){dist=d;handle=i}
    })
    if(handle<0)return
    manual=true;updateAvailability();custom=stats.outline.map(point=>[...point])
    editor.setPointerCapture(e.pointerId)
    draw()
  }
  editor.onpointermove=e=>{
    if(handle<0||!editor.hasPointerCapture(e.pointerId))return
    const next=custom.slice()
    next[handle]=uvFromEvent(e)
    if(!validOutline(next))return
    custom=next
    draw()
  }
  editor.onlostpointercapture=()=>{handle=-1;draw()}
  $('#retrace').onclick=()=>{custom=null;draw()}
  editBox.ontoggle=()=>{if(editBox.open)draw()}
  function update(){
    const parts=patches(img,boxes,true)
    const head=boxes[0]
    const key=JSON.stringify(head)
    if(key!==outlineKey){custom=null;outlineKey=key}
    if(mirror)parts[0]=mirror.portrait
    const profile=mirror?.features||featurePoints(head,[eyes?.[0],eyes?.[1],nose],W,H)
    const outline=custom||(mirror?base:traceHead(parts[0],profile))
    if(editBox.open)paintOutline(parts[0],outline)
    appearance={features:profile,outline,faceAspect:mirror?1:head.h/head.w}
    stats=target?{...target,...appearance}:{...rating,paws,build,...appearance}
    $$('#rig .builds button').forEach((el,i)=>el.setAttribute('aria-pressed',i===bodyType(stats)))
    $('#rating').innerHTML=processing&&!manual&&!target?'<p>定位完成后显示战力和词条</p>':metrics(stats)
    $('#advice').textContent=target?'只换脸，保留首次鉴定结果。':advice
    view.draw(stats,target?[parts[0],...priorBody]:parts.map((im,i)=>i>1&&!paws[i-2]?parts[1]:im))
  }
  function draw(){
    const b=boxes[part]
    $('#nose').hidden=!nose||part!==0
    if(nose)Object.assign($('#nose').style,{left:nose.x*100+'%',top:nose.y*100+'%'})
    Object.assign(rect.style,{top:(b.y-b.h/2)/H*100+'%',left:(b.x-b.w/2)/W*100+'%',
      width:b.w/W*100+'%',height:b.h/H*100+'%',transform:'rotate('+b.angle+'rad)',borderRadius:'8px'})
    $('#size').max=$('#height').max=part===0?150:100
    $('#size').value=b.w/W*100;$('#height').value=b.h/H*100;$('#angle').value=b.angle*180/Math.PI
    tabs.forEach((el,i)=>el.classList.toggle('active',i===part))
    toggles.forEach((b,i)=>{b.classList.toggle('on',paws[i]);b.setAttribute('aria-pressed',paws[i])})
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>{if(revision===editRevision&&dialog.open)update()})
  }
  function correct(){
    if(!part)mirror=null
    if(!rating.assessed)advice='手动取景只改外观。想提高战力，可重新选照片并等待自动识别。'
    if(!manual)$('#note').textContent='手动校准中 · 右侧或下方可旋转预览并试动作。'
    manual=true;updateAvailability()
    if(part>=2)paws[part-2]=true
    draw()
  }
  function drag(e){
    const r=photo.getBoundingClientRect(),b=boxes[part]
    const x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height
    boxes[part]=part===0?{...b,x,y}:region(img,x,y,b.w,b.h,b.angle)
    correct()
  }
  const pin=$('#pinNose')
  let pinPointer
  pin.onclick=()=>{part=0;pin.setAttribute('aria-pressed',pin.getAttribute('aria-pressed')!=='true');draw()}
  photo.onpointerdown=e=>{
    if(pin.getAttribute('aria-pressed')==='true'){
      pinPointer=e.pointerId
      const r=photo.getBoundingClientRect()
      nose={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height,score:1}
      pin.setAttribute('aria-pressed',false)
      correct();return
    }
    pinPointer=null;photo.setPointerCapture(e.pointerId);drag(e)
  }
  photo.onpointermove=e=>{if(e.pointerId!==pinPointer&&photo.hasPointerCapture(e.pointerId)&&e.buttons)drag(e)}
  for(const id of ['size','height','angle'])$('#'+id).oninput=()=>{
    const b=boxes[part]
    const w=+$('#size').value/100*W,h=+$('#height').value/100*H,angle=+$('#angle').value*Math.PI/180
    boxes[part]=part===0?{...b,w,h,angle}:region(img,b.x,b.y,w,h,angle)
    correct()
  }
  tabs.forEach((b,i)=>b.onclick=()=>{part=i;pin.setAttribute('aria-pressed',false);draw()})
  toggles.forEach((b,i)=>b.onclick=()=>{paws[i]=!paws[i];manual=true;$('#note').textContent='已手动核对四爪。';draw()})
  draw()
  const controller=new AbortController()
  const stale=()=>manual||revision!==editRevision||!dialog.open
  const cancel=()=>{observer.disconnect();controller.abort()}
  dialog.addEventListener('close',cancel,{once:true})
  $('#adopt').onclick=async()=>{
    observer.disconnect()
    const btn=$('#adopt');btn.disabled=true;manual=true;cancel();update()
    const [face,fur,...legs]=patches(img,boxes)
    try{
      const texture=jpg(mirror?.portrait||face)
      if(target){
        const updated={...target,...appearance,face:texture}
        await store('put',{...updated,id:target.id-4})
        Object.assign(target,updated)
        if(pair.includes(target))await lineup()
        if(revision===editRevision&&dialog.open)detail(target)
        toast('已换正脸 · 战力和词条保留')
        return
      }
      const cat={...stats,name:$('#name').value.trim()||'巷口哈基米',face:texture,
        fur:jpg(fur),legs:legs.map((leg,i)=>paws[i]?jpg(leg):null),paws:[...paws]}
      const key=await store('add',cat)
      cat.id=key+4;owned.unshift(cat)
      if(revision===editRevision&&dialog.open)onAdopt(cat)
      toast(serial(cat)+' '+cat.name+' 已收进图鉴')
    }catch{
      btn.disabled=false
      if(revision===editRevision)$('#advice').textContent='保存失败，请检查浏览器存储权限和可用空间。'
    }
  }
  const timeout=cloud?setTimeout(cancel,30000):null
  try{
    const natural=await createImageBitmap(img)
    let r,pass=0
    try{
      if(stale())return
      r=cloud?await cloudPose(natural,controller.signal):await detectRefined(natural,async input=>{
        if(stale())throw Error('editor closed')
        const result=await detect(input,controller.signal)
        if(!stale())$('#note').textContent='正在核对眼鼻、躯干和四爪 · 第 '+(++pass)+' 次定位'
        return result
      })
      if(stale())return
      if(r.profile&&!target)mirror=profilePortrait(natural,r.profile)
    }finally{natural.close()}
    boxes=locate(img,r);eyes=r.face?r.points:null;nose=r.face?r.points[2]:null
    r.paws.forEach((p,i)=>paws[i]=!!p)
    rating=assess(r)
    advice=tips(r)+(original?' 已沿用相同照片的首次鉴定。':'')
    $('#note').textContent=target?(r.face?'正脸已定位，请确认预览。':'正脸未看清，请重新选照片或手动框选。'):
      (r.face?'已定位猫脸':r.profile?'已定位侧脸':'眼鼻未看清')+' · 躯干 '+r.bodyVisible.filter(Boolean).length+'/2 · 估计可见 '+count(r)+' 爪'
    showLandmarks(photo,r,target)
    photo.insertAdjacentHTML('afterend','<div id="legend">'+(target?'黄色眼鼻':'黄色眼鼻 · 蓝色躯干 · 绿色四肢')+' <button>隐藏标记</button></div>')
    $('#legend button').onclick=e=>{
      const layer=$('#landmarks')
      layer.style.display=layer.style.display?'':'none'
      e.currentTarget.textContent=layer.style.display?'显示标记':'隐藏标记'
    }
    draw()
  }catch(e){
    if(stale())return
    advice='可重新选照片再试，或手动框选。'
    $('#note').textContent=cloud?'云端未能完成识别，请重选照片使用本机定位或手动框选。':'自动定位不可用，请手动框选。'
    draw()
  }finally{
    observer.disconnect()
    processing=false
    if(!stale())updateAvailability()
    clearTimeout(timeout)
    dialog.removeEventListener('close',cancel)
  }
}
import {cue,vocalize,silence,enable,stop,ready,bank,catalog,types} from './sound.mjs'
dialog.addEventListener('close',()=>{if(!busy)stop()})
function setAudio(next){
  muted=next;silence(next)
  $('#audio').innerHTML=icon(next?'mute':'sound')
  $('#audio').setAttribute('aria-label',next?'打开音效':'关闭音效')
}
setAudio(read('muted',false))
$('#audio').onclick=()=>{enable();setAudio(!muted);save('muted',muted)}
function scoreTable(){
  return '<table class="scoreGrid"><caption>看我方这一行，找对手那一列</caption>'+
    '<thead><tr><th>我方 ＼ 对方</th><th>哈气</th><th>老吴</th><th>嚼糖</th></tr></thead>'+
    '<tbody><tr><th>哈气</th><td>各 +'+rates.hiss+'</td><td class="win">打断 +'+rates.breakHowl+'</td><td class="lose">破防 −'+rates.reflect+'</td></tr>'+
    '<tr><th>老吴</th><td class="lose">停吼</td><td>各 +'+rates.duet+'/秒</td><td class="win">继续 +'+rates.solo+'/秒</td></tr>'+
    '<tr><th>嚼糖</th><td class="win">对方 −'+rates.reflect+'</td><td class="lose">被打断</td><td>双方 0</td></tr></tbody></table>'
}
$('#help').onclick=()=>{
  if(busy)return
  modal('怎么玩？','<h3>01　拍猫，尽量拍全四爪</h3><p>点「拍照识猫」，选单猫照。图鉴里可以补拍正脸，不会改变战力和词条。用黄框圈住头和耳朵，展开「修头型」可拖动黄点，核对四爪，保存就能上场。眼鼻、躯干和四爪识别越完整，起步越强。自动识别越完整，可抽取的词条越多。词条增加独吼、同招或克制得分。手动取景仅改外观。</p><h3>02　自选对战</h3><p>点「直接对战」，再点「选择我方」和「选择对手」。两边都能用自己收集的猫或四只内置猫，选好后点「开始对战」。也可以保留我方猫，点「随机对战」抽对手，或点「好友对战」创建房间。把链接发给好友，双方选猫、准备好后同步开战。房间实况为 1 倍速，赛后回放可调速。俯视镜头跟随两猫中心，拖动可以绕场看，双击复位。</p><h3>03　先吵架，再抱团</h3><p>开场互哈不计分。之后哈气收招得分，老吴发声时蓄力，嚼糖专防哈气。克制成功，输的一方停招罚站 '+cooldown+' 秒。</p>'+scoreTable()+'<p>表内是基础值。老吴按实际发声秒数计分，换气和喵叫不加分。词条加成另计。</p><p>最后抱团乱抓，总分低的夹尾逃跑。同分时先发声的猫赢。</p><p>图鉴和记录只在这台设备的当前浏览器保存，清除网站数据会丢失。内置猫使用示例全身照片。点图鉴中的猫可以试动作。</p>')
}
$('#records').onclick=()=>{
  if(busy)return
  modal('对战记录',history.length?history.map(r=>'<div class="record"><div class="split"><b>'+safe(r.names[0])+' vs '+safe(r.names[1])+'</b><b>'+(r.winner?'战败':'战胜')+'</b></div><p>'+new Date(r.date).toLocaleString('zh-CN')+' · '+r.scores.join(' 比 ')+'</p></div>').join(''):'<p>还没交过手。去斗兽场开一场对决吧！</p>')
}
$('#myCat').onclick=()=>gallery(0)
$('#collection').onclick=()=>gallery()
$('#opponent').onclick=()=>gallery(1)
players.forEach((b,i)=>b.onclick=()=>gallery(i))

let speed=1
const speeds=$$('#speed button')
speeds.forEach(b=>b.onclick=()=>{
  speed=Number(b.dataset.speed)
  speeds.forEach(el=>el.setAttribute('aria-pressed',el===b))
})
function animate(ms,callback){
  return new Promise(resolve=>{
    let previous=performance.now(),elapsed=0
    function tick(time){
      elapsed+=rigSettings.pace*Math.max(0,Math.min(time-previous,150))*speed
      previous=time
      callback(Math.min(1,elapsed/ms))
      if(elapsed<ms)requestAnimationFrame(tick)
      else resolve()
    }
    requestAnimationFrame(tick)
  })
}
function lock(value){
  busy=value
  $('#arena').classList.toggle('fighting',busy)
  $('#during').hidden=!busy
  $$('#home,.player,nav button:not(#audio),.action,.extras button').forEach(b=>b.disabled=busy)
}
async function fight(match=null){
  if(busy||!scene)return
  dialog.close()
  stop();enable();silence(muted)
  const fighters=match?.cats||pair
  lock(true)
  if(match){
    try{
      await ready
      if(!catalog.length)throw Error('Missing timing data')
      await scene.setPair(fighters)
    }catch{
      lock(false);await lineup();toast('对战资料加载失败，请重新打开链接');return
    }
  }
  const live=match&&!match.replay
  const runPhase=live?liveTimeline(match.start):animate
  const pace=()=>live?1:speed*rigSettings.pace
  $('#speed').hidden=!!live
  scene.reset();scene.pose(null);hud(fighters,match?.side??null)
  if(!await ready)toast('部分猫声未加载，动作仍会继续')
  const game=duel(fighters,match?.seed??Math.floor(Math.random()*4294967296),match?catalog:bank)
  const renderScores=scoreDisplay(game.base)
  signals.reset()
  const info=$('#during strong')
  if(live&&performance.now()<match.start){
    await new Promise(resolve=>{
      function countdown(){
        const seconds=Math.ceil((match.start-performance.now())/1000)
        if(seconds<=0){resolve();return}
        info.textContent='同步开战 · '+seconds
        requestAnimationFrame(countdown)
      }
      countdown()
    })
  }
  const styles=entrances(game)
  info.textContent=styles.map(id=>entries[id]).join('  ·  ')
  await runPhase(approachMs(game),p=>scene.pose({...game,styles,intro:true,progress:p}))
  info.hidden=true
  await runPhase(game.duration*1000,p=>{
    const actors=advance(game,game.duration*p)
    vocalize(actors,pace())
    scene.pose({actors,progress:p,flank:game.flank})
    renderScores(actors)
  })
  stop()
  $$('.scoreNote').forEach(el=>{if(!el.hidden)setTimeout(()=>el.hidden=true,Math.max(0,Number(el.dataset.until||0)-performance.now()))})
  info.hidden=false
  signals.reset()
  info.textContent='气势拉满，扑！'
  const clash=cue(4,match?bank.find(clip=>clip.type==='fight'):undefined)
  await runPhase(match?clashMs(catalog):clash.duration,p=>{
    const voice=clash.sync(p,pace())
    info.textContent=p<voice.onset?'气势拉满……':'扑！'
    scene.pose({flank:game.flank,progress:0,...voice},p)
  })
  const loser=1-game.winner
  info.textContent=fighters[loser].name+' 夹尾溜了！'
  await runPhase(finishMs,p=>scene.pose({finish:true,flank:game.flank,progress:p},0,loser))
  info.textContent=fighters[game.winner].name+' 赢了！'
  await runPhase(celebrateMs,()=>{})
  let outcome=match?.outcome||game
  if(live){
    try{outcome=await match.result()||game}catch{toast('房间暂时断开，显示本机结算')}
    match.finish()
  }
  $('#speed').hidden=false
  if(!match?.replay){
    const record={date:Date.now(),names:fighters.map(c=>c.name),seed:game.seed,winner:outcome.winner,scores:outcome.scores}
    if(match){
      record.roomId=match.roomId
      if(match.side===1){
        record.names.reverse();record.scores=[...record.scores].reverse();record.winner=1-record.winner
      }
      history=history.filter(r=>r.roomId!==record.roomId)
    }
    history.unshift(record);history.length=Math.min(history.length,30);save('history',history)
  }
  lock(false)
  if(match){
    const results=fighters.map((cat,i)=>'<div class="result"><h3>'+safe(cat.name)+'</h3><b>'+outcome.scores[i]+'</b>'+(outcome.scores[i]===game.scores[i]?scoreBreakdown(game,i):'')+'</div>').join('')
    modal(match.ring?'擂台对决':match.replay?'好友对战回放':'好友对战','<div class="outcome">'+safe(fighters[outcome.winner].name)+' 胜！</div><div class="grid">'+results+'</div><button class="wide" id="replay">再看一遍</button>')
    dialog.onclose=()=>{dialog.onclose=null;if(!busy){scene.pose(null);lineup()}}
    $('#replay').onclick=()=>fight({...match,replay:true,outcome})
    return
  }
  modal('对决结束','<div class="outcome">'+(game.winner?'战败…':'战胜！')+'</div><div class="grid">'+pair.map((cat,i)=>'<div class="result"><h3>'+safe(cat.name)+'</h3><b>'+game.scores[i]+'</b>'+scoreBreakdown(game,i)+'</div>').join('')+'</div><div class="grid"><button id="again" class="gold">再来一局</button><button id="next">更换对手</button></div>')
  dialog.onclose=()=>{dialog.onclose=null;if(!busy){scene.pose(null);hud()}}
  $('#again').onclick=()=>fight()
  $('#next').onclick=()=>{scene.pose(null);hud();gallery(1)}
}
$('#fight').onclick=()=>fight()

function enterArena(){
  $('#arena').classList.remove('at-home')
}
$('#home').onclick=()=>{if(!busy)$('#arena').classList.add('at-home')}
$('#photoStart').onclick=()=>collection()
$('#quick').onclick=()=>{if(!busy&&scene)enterArena()}
$('#photoStart').disabled=false
$('#quick').disabled=$('#fight').disabled

$('#randomBattle').onclick=()=>{
  if(busy)return
  modal('随机对战','<p>我方保留「'+safe(pair[0].name)+'」。从其余收藏猫和内置猫里随机抽一只对手，抽到就开打。</p><button id="roll" class="gold wide">随机开打</button>')
  $('#roll').onclick=async()=>{
    enable()
    const player=pair[0],rival=pickRival(all(),player)
    pair=[player,rival]
    dialog.close()
    await lineup()
    if(pair[0]===player&&pair[1]===rival&&!$('#fight').disabled)fight()
  }
}

function shareControls(url,label,help){
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  box.insertAdjacentHTML('beforeend','<p class="shareTip">'+help+'</p>'+
    (local?'<p class="localOnly">这是本机试玩地址。跨设备分享需要双方都能访问的网站。</p>':'')+
    '<input class="shareLink" aria-label="分享链接" readonly><button class="gold wide" id="copyLink">'+label+'</button>'+
    (navigator.share?'<button class="wide" id="sendLink">分享给好友</button>':''))
  const field=$('.shareLink')
  field.value=url
  field.onclick=()=>field.select()
  $('#copyLink').onclick=async e=>{
    const button=e.currentTarget
    try{await navigator.clipboard.writeText(url);button.textContent='链接已复制'}
    catch{field.select();button.textContent='已选中链接，请手动复制'}
  }
  if($('#sendLink'))$('#sendLink').onclick=async()=>{
    try{await navigator.share({title:'哈基斗',url})}
    catch(e){if(e.name!=='AbortError')toast('分享失败，请复制链接')}
  }
}
const installFriends=document.querySelector('meta[name=hf-ring]')?installRing:installRooms
installFriends({
  modal,toast,shareControls,safe,pick:callback=>gallery(0,callback),selected:()=>pair[0],
  available:()=>!busy&&!!scene,play:match=>{enterArena();return fight(match)}
})


// Keep the last discrete change readable in wall time, including at 3×.
// The scoring clock and battle outcome never depend on display timing.
function scoreDisplay(base){
  const totals=$$('.stat strong'),buffs=$$('.buffs'),notes=$$('.scoreNote')
  buffs.forEach((el,i)=>el.textContent='底 '+base[i])
  const seen=[null,null],until=[0,0]
  return actors=>{
    const now=performance.now()
    actors.forEach(({total,rate,notice,move,held,remaining},i)=>{
      totals[i].textContent=total
      const el=notes[i]
      if(notice&&seen[i]!==notice){
        seen[i]=notice
        until[i]=now+1800
        el.dataset.until=until[i]
        el.dataset.kind=notice.negative?'loss':'impact'
        el.textContent=notice.text
        el.hidden=false
        return
      }
      if(now<until[i])return
      const text=rate?'老吴 +'+rate+'/秒':remaining?'罚站中':held?(move===3?'嚼糖 · 防哈气':'哈气中'):''
      el.hidden=!text
      el.dataset.kind=rate?'charge':'hold'
      el.textContent=text
    })
  }
}
function scoreBreakdown(game,i){
  const rows=[['基础',game.base[i]],['老吴','+'+Math.round(game.charge[i])],['哈气','+'+game.hiss[i]],
    ['被反制',game.loss[i]?'−'+game.loss[i]:'0'],['克制词条','+'+game.bonus[i]]]
  return '<div class="scoreLines">'+rows.map(([key,value])=>'<div><span>'+key+'</span><strong>'+value+'</strong></div>').join('')+'</div>'
}
