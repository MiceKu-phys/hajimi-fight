import {rates} from './power.mjs'
import {createScene,preview,display,rigSettings,builds,bodyType} from './scene.mjs'
import {loadImage,preparePresets,patches,locate,region,jpg,clamp} from './photos.mjs'
import {moves,duel,advance,recognition,serial,count,power,presets} from './rules.mjs'
import {featurePoints,traceHead,rim,validOutline} from './outline.mjs'
import {detect} from './pose.mjs'

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const icon=id=>'<svg><use href="#'+id+'"/></svg>'
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const players=$$('.player'),dialog=$('#modal'),box=$('#box')
let scene, pair=presets.slice(0,2), owned=[],history=[],busy=false,muted=false,db
function hud(){
  pair.forEach((cat,i)=>{
    players[i].innerHTML='<div class="line"><div class="info"><small>'+(i?(cat.index==null?'对手':'擂主'):'我方')+'</small><b>'+safe(cat.name)+'</b></div><span class="serial">'+serial(cat)+'</span></div><div class="stat">'+icon('bolt')+'战力 <strong>'+power(cat)+'</strong></div><div class="buffs"></div>'
  })
}
hud()
try{
  ;[scene]=await Promise.all([createScene($('#view'),placeCalls),preparePresets(presets)])
  await scene.setPair(pair)
  function switchMode(value){
    if(value!==display.plain)scene.setPlain(value)
    $$('#modes button').forEach(b=>b.setAttribute('aria-pressed',Boolean(+b.dataset.plain)===value))
  }
  switchMode(read('whiteStage',true))
  $$('#modes button').forEach(b=>b.onclick=()=>{
    switchMode(!!+b.dataset.plain)
    save('whiteStage',display.plain)
  })
  $('#fight').disabled=false
}catch(e){console.error(e);$('#status').textContent='3D 加载失败，请检查 WebGL 并刷新'}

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
async function lineup(){
  hud();save('pair',pair.map(c=>c.id))
  try{await scene.setPair(pair)}catch{toast('贴图加载失败，请重新选择猫咪')}
}
try{
  db=await openDB()
  owned=(await store('getAll')).reverse().map(c=>({...c,id:c.id+4}))
  const last=read('pair',[]).map(byId)
  if(last.length===2&&last.every(Boolean)&&last[0]!==last[1]){pair=last;await lineup()}
}catch{toast('存储不可用，仍可用内置猫咪试玩')}
history=read('history',[])
function choose(cat,side){
  if(pair[1-side]===cat)pair[1-side]=pair[side]
  pair[side]=cat
  if(cat.face&&display.plain)$('#modes button[data-plain="0"]').click()
  dialog.close();lineup()
}
function gallery(side=0){
  if(busy)return
  const cats=all()
  const cards=cats.map(c=>'<button class="card '+(c===pair[side]?'selected':'')+'"><img alt="" src="'+(c.face||c.thumb)+'"><b>'+safe(c.name)+'</b><span class="muted">'+serial(c)+' · 战力 '+power(c)+' · '+count(c)+' 爪</span>'+(pair.includes(c)?'<small>'+(c===pair[0]?'我方':'对手')+'</small>':'')+'</button>').join('')
  modal(side?'更换对手':'猫咪图鉴','<div class="split"><p>'+(side?'选择一只猫来挑战':'已收集 '+owned.length+' 只 · 内置 4 只')+'</p><button class="gold" id="add">'+icon('camera')+'拍照收猫</button></div><div class="grid">'+cards+'</div>')
  $('#add').onclick=collection
  $$('.card').forEach((el,i)=>el.onclick=()=>{
    const c=cats[i]
    if(side){choose(c,side);return}
    detail(c)
  })
}
function detail(c){
  modal(safe(c.name)+' <small class="muted">'+serial(c)+'</small>',
    '<img alt="猫咪贴图" style="border-radius:14px;display:block;width:min(66%,28vh);margin:16px auto" src="'+(c.face||c.thumb)+'">'+metrics(c)+
    '<p>'+comment(c)+'</p><button id="studio" class="wide">试动作 · 调整骨骼</button><div class="grid"><button id="pick" class="gold">设为我方</button><button class="black" id="rival">设为对手</button></div><div class="split"><button id="back">返回图鉴</button>'+(c.face?'<button class="remove">删除这只猫</button>':'')+'</div>')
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
  return '<div class="metrics"><span>四爪 '+count(c)+'/4</span><span>花纹 '+c.stripe+'</span><span>清晰 '+c.sharp+'</span><span>战力 '+power(c)+'</span></div>'
}
function comment(c){
  return ['只见大脸，四条腿全靠想象。','一爪撑起整条街。','两爪着地，另外两爪在休假。','三爪鼎立，再找一只爪！','四爪齐全，看谁嗓门大！'][count(c)]
}
function collection(){
  if(busy)return
  modal('拍照收猫','<p>让一只猫占满画面，尽量拍清脸和四只爪子。照片只在本机分析。</p><label class="upload gold wide">'+icon('camera')+'选择照片<input id="file" type="file" accept="image/*" hidden></label><label class="upload wide" id="take">打开相机<input type="file" accept="image/*" capture="environment" hidden></label><p class="muted">首次自动定位会加载约 65 MB 的模型和运行库。也可以手动框选。</p>')
  if(!matchMedia('(pointer:coarse)').matches)$('#take').hidden=true
  $$('input[type=file]').forEach(el=>el.onchange=()=>{if(el.files[0])editor(el.files[0])})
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
function setupPreview(view,change,initial,white=display.plain){
  view.setPlain(white)
  const picker='<div class="row builds">'+builds.map((name,i)=>'<button aria-pressed="'+(i===initial)+'">'+name+'</button>').join('')+'</div>'

  const panel=$('#rig')
  panel.innerHTML=picker+'<div class="row">'+moves.slice(0,4).map(m=>'<button>'+m[1]+'</button>').join('')+'<button>蹦跶</button><button>斜眼</button></div><button id="modePreview"></button><details><summary>骨骼与节奏</summary>'+
    controls.map(([key,label])=>'<label class="row">'+label+'<input data-rig="'+key+'" type="range" min="55" max="145" value="'+Math.round(100*rigSettings[key])+'"><output>'+Math.round(100*rigSettings[key])+'%</output></label>').join('')+'<button id="resetRig">恢复默认</button></details><details id="sounds"><summary>实录试听</summary><div></div></details>'
  const mode=$('#modePreview')
  const label=()=>mode.textContent=white?'查看照片猫':'查看白模'
  label()
  mode.onclick=()=>{white=!white;view.setPlain(white);label()}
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
async function editor(file){
  const url=URL.createObjectURL(file)
  modal('正在读取照片','<p>正在准备贴图…</p>')
  let img
  const token=revision
  try{img=await loadImage(url)}catch{
    if(revision===token&&dialog.open)modal('无法读取','<p>请换用浏览器支持的 JPG、PNG 或 WebP 照片。</p>')
    return
  }finally{URL.revokeObjectURL(url)}
  if(token!==revision||!dialog.open)return
  const labels=['脸部','身体','左前腿','右前腿','左后腿','右后腿']
  modal('照片工坊','<p id="note">正在本机定位，直接拖动可改为手动。</p><div class="workshop"><section><div id="photo"><div id="face"></div><i id="nose"></i></div><div class="parts">'+labels.map(s=>'<button>'+s+'</button>').join('')+'</div><button id="pinNose" aria-pressed="false">定位鼻尖</button><p>拖动取景框，尽量包含耳尖和下巴。点「定位鼻尖」后点原图。</p><details id="editHead"><summary>修头型 · 耳尖、两腮、下巴</summary><canvas id="outline" width="512" height="512" aria-label="拖动黄点贴合头部轮廓"></canvas><div class="split"><p>拖动黄点贴合轮廓，头型随猫保存。</p><button id="retrace">重新描边</button></div></details>'+
    [['size','宽度',2,100],['height','高度',2,100],['angle','旋转',-180,180]].map(([id,s,min,max])=>'<label class="row">'+s+'<input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step=".5"></label>').join('')+
    '<div class="row" id="toggles">'+['左前爪','右前爪','左后爪','右后爪'].map(s=>'<button class="pawtoggle">'+s+'</button>').join('')+'</div><p>仅点亮照片中可见的爪子。未拍到的腿沿用身体取样。</p></section>'+
    '<section><canvas id="sample"></canvas><div id="rig"></div><div id="rating"></div><p id="advice"></p><input type="text" id="name" maxlength="6" placeholder="给猫取名（最多 6 个字）"><button class="gold wide" id="adopt">收进图鉴并出战</button></section></div>')
  const editRevision=revision,photo=$('#photo'),rect=$('#face')
  const W=img.naturalWidth,H=img.naturalHeight
  photo.style.width=Math.min(430,innerHeight*.325*W/H)+'px'
  photo.prepend(img)
  const view=preview($('#sample'))
  let build
  setupPreview(view,i=>{build=i;draw()},undefined,false)
  let detected={face:0,body:0},boxes=locate(img),marks=[],manual=false,part=0,nose,stats,frame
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
    manual=true;custom=stats.outline.map(point=>[...point])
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
    const profile=featurePoints(head,[eyes?.[0],eyes?.[1],nose],W,H)
    const outline=custom||traceHead(parts[0],profile)
    if(editBox.open)paintOutline(parts[0],outline)
    const f=features(parts[0]),body=features(parts[1])
    stats={recognition:detected,sharp:f.sharp,stripe:Math.round(f.stripe*.4+body.stripe*.6),paws,build,features:profile,outline,faceAspect:head.h/head.w}
    $$('#rig .builds button').forEach((el,i)=>el.setAttribute('aria-pressed',i===bodyType(stats)))
    $('#rating').innerHTML=metrics(stats)
    $('#advice').textContent=comment(stats)
    view.draw(stats,parts.map((im,i)=>i>1&&!paws[i-2]?parts[1]:im))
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
    $$('.dot').forEach(el=>el.remove())
    marks.forEach((p,i)=>{
      if(!p||!paws[i])return
      const el=document.createElement('div');el.className='dot'
      el.style.left=p.x*100+'%';el.style.top=p.y*100+'%';photo.append(el)
    })
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>{if(revision===editRevision&&dialog.open)update()})
  }
  function correct(){
    if(!manual)$('#note').textContent='手动校准中 · 右侧或下方可旋转预览并试动作。'
    manual=true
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
  $('#adopt').onclick=async()=>{
    const btn=$('#adopt');btn.disabled=true;manual=true;update()
    const [face,fur,...legs]=patches(img,boxes)
    const cat={...stats,name:$('#name').value.trim()||'巷口哈基米',face:jpg(face),
      fur:jpg(fur),legs:legs.map((leg,i)=>paws[i]?jpg(leg):null),paws:[...paws]}
    try{
      const key=await store('add',cat)
      cat.id=key+4;owned.unshift(cat)
      choose(cat,0);toast(serial(cat)+' '+cat.name+' 已出战')
    }catch{
      btn.disabled=false;$('#advice').textContent='保存失败，请检查浏览器存储权限和可用空间。'
    }
  }
  try{
    const natural=await createImageBitmap(img)
    let r
    try{r=await detect(natural)}finally{natural.close()}
    if(manual||revision!==editRevision||!dialog.open)return
    detected=recognition(r)
    boxes=locate(img,r);eyes=r.face?r.points:null;nose=r.face?r.points[2]:null;marks=r.paws
    marks.forEach((p,i)=>paws[i]=!!p)
    $('#note').textContent=(r.face?'已定位猫脸':'双眼或鼻尖不清，请换正脸照或手动校准')+' · 估计可见 '+count({paws})+' 爪，请核对。'
    draw()
  }catch(e){
    console.warn(e)
    if(!manual&&revision===editRevision)$('#note').textContent='自动定位不可用，请手动拖动脸框并选爪。'
  }
}
import {cue,vocalize,silence,enable,stop,ready,bank,types} from './sound.mjs'
dialog.addEventListener('close',()=>{if(!busy)stop()})
function setAudio(next){
  muted=next;silence(next)
  $('#audio').innerHTML=icon(next?'mute':'sound')
  $('#audio').setAttribute('aria-label',next?'打开音效':'关闭音效')
}
setAudio(read('muted',false))
$('#audio').onclick=()=>{enable();setAudio(!muted);save('muted',muted)}
$('#help').onclick=()=>{
  if(busy)return
  modal('怎么玩？','<h3>01　拍猫，尽量拍全四爪</h3><p>点「拍照收猫」，选单猫照。用黄框圈住头和耳朵，展开「修头型」可拖动黄点，核对四爪，保存就能上场。眼鼻、躯干和四爪识别越完整，起步越强。当前分数仅供试玩。</p><h3>02　挑选对手</h3><p>从图鉴选我方，再点「更换对手」挑战擂主或另一只收藏。俯视镜头跟随两猫中心，拖动可以绕场看，双击复位。</p><h3>03　先吵架，再抱团</h3><p>开场各哈一声示威。之后，哈气打断老吴，老吴打断嚼糖，嚼糖化解哈气。克制成功加 '+rates.interrupt+'，被克的招当场停下，已经攒的分保留。</p><p>老吴独自发声每秒 +'+rates.solo+'。两只猫同招发声，各自每秒 +'+rates.duet+'。喵叫和换气不加分。可随时切换 1～3 倍速。</p><p>最后抱团乱抓，总分低的夹尾逃跑。同分时先发声的猫赢。</p><p>图鉴和记录只在这台设备的当前浏览器保存，清除网站数据会丢失。内置猫使用示例全身照片。点图鉴中的猫可以试动作。</p>')
}
$('#records').onclick=()=>{
  if(busy)return
  modal('对战记录',history.length?history.map(r=>'<div class="record"><div class="split"><b>'+safe(r.names[0])+' vs '+safe(r.names[1])+'</b><b>'+(r.winner?'战败':'战胜')+'</b></div><p>'+new Date(r.date).toLocaleString('zh-CN')+' · '+r.scores.join(' 比 ')+'</p></div>').join(''):'<p>还没交过手。去斗兽场开一场对决吧！</p>')
}
$('#collect').onclick=collection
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
const say=$$('#speech span')
// Speech follows the speaker even when the cats trade sides. Push captions
// outward when the projected shoulders line up on a vertical axis.
function placeCalls(points){
  if(points.length!==2)return
  const span=points[0].x-points[1].x
  const crossing=clamp(1-Math.abs(span)/.56)
  points.forEach(({y},i)=>{
    const label=say[i]
    label.style.left=(50+Math.sign(span)*(i?-32:32))+'%'
    label.style.top=clamp(29+crossing*14-13*y,28,55)+'%'
    label.style.filter='opacity('+clamp(Math.abs(span)/.12)+')'
  })
}
function lock(value){
  busy=value
  $('#arena').classList.toggle('fighting',busy)
  $('#during').hidden=!busy
  $$('.player,nav button:not(#audio),.action').forEach(b=>b.disabled=busy)
}
async function fight(){
  if(busy||!scene)return
  dialog.close()
  stop();enable();silence(muted)
  lock(true);scene.reset();scene.pose(null);hud()
  if(!await ready)toast('部分猫声未加载，动作仍会继续')
  const game=duel(pair,Math.floor(Math.random()*4294967296),bank)
  const numbers=$$('.stat strong'),buffs=$$('.buffs')
  const previous=[null,null]
  const info=$('#during strong')
  info.textContent=game.approach==='rush'?'发现对手 · 大跳突进':'发现对手 · 碎跳试探'
  await animate(game.approach==='rush'?2160:3070,p=>scene.pose({...game,intro:true,progress:p}))
  await animate(game.duration*1000,p=>{
    const actors=advance(game,game.duration*p)
    vocalize(actors,speed*rigSettings.pace)
    scene.pose({actors,progress:p,flank:game.flank})
    const growling=actors.filter(a=>a.move===1&&a.clip).length
    const opening=actors.some(a=>a.opening)
    const e=game.events.at(-1)
    const notice=e&&game.time-e.time<1.25
    const label=id=>id===3?'嚼糖':moves[id][1]
    info.classList.toggle('counter',!!notice)
    info.textContent=notice?label(e.move)+(e.blocked?' 克住 ':' 打断 ')+label(e.lost)+'  +'+rates.interrupt:
      opening?'哈气开战':growling===2?'双猫对吼':growling?'老吴蓄力':
      actors[0].same?'同招蓄力':'互相试探'
    actors.forEach(({move,clip,level,gain,total,rate,warble},i)=>{
      const calling=rate>0
      const status=notice?(e.win===i?'克制 +'+rates.interrupt:e.blocked?'招式无效':'被打断'):
        move<0?'观察':move===1&&!clip?'换气':label(move)+(rate?' +'+rate+'/s':'')
      if(status!==previous[i]){
        previous[i]=status
        buffs[i].innerHTML='<em>'+status+'</em><em></em>'
        buffs[i].firstElementChild.classList.toggle('interrupt',!!notice&&e.win===i)
      }
      buffs[i].lastElementChild.textContent='蓄力 +'+gain
      numbers[i].textContent=total
      numbers[i].style.scale=1+(calling?.17*level:0)
      say[i].textContent=clip?.type==='sample'?'哦～内个内个！':warble?'哦昂昂昂～':clip?moves[move][0]:''
      say[i].style.scale=.88+.23*level
      say[i].style.opacity=clip?clamp(.36+level):0
      say[i].style.translate='-50% -50%'
    })
  })
  stop()
  info.classList.remove('counter')
  buffs.forEach((el,i)=>{el.innerHTML='<em>蓄力 +'+(game.scores[i]-game.base[i])+'</em>'})
  info.textContent='气势拉满，扑！'
  const clash=cue(4)
  await animate(clash.duration,p=>{
    const voice=clash.sync(p,speed*rigSettings.pace)
    info.textContent=p<voice.onset?'气势拉满……':'扑！'
    scene.pose({flank:game.flank,progress:0,...voice},p)
  })
  const loser=1-game.winner
  info.textContent=pair[loser].name+' 夹尾溜了！'
  await animate(1840,p=>scene.pose({finish:true,flank:game.flank,progress:p},0,loser))
  info.textContent=pair[game.winner].name+' 赢了！'
  const record={date:Date.now(),names:pair.map(c=>c.name),seed:game.seed,winner:game.winner,scores:game.scores}
  history.unshift(record);history.length=Math.min(history.length,30);save('history',history)
  await animate(750,()=>{})
  lock(false)
  modal('对决结束','<div class="outcome">'+(game.winner?'战败…':'战胜！')+'</div><div class="grid">'+pair.map((cat,i)=>'<div class="result"><h3>'+safe(cat.name)+'</h3><b>'+game.scores[i]+'</b><p>基础 '+game.base[i]+'<br>发声 +'+Math.round(game.charge[i])+'<br>克制 '+game.interrupts[i]+' 次　+'+game.bonus[i]+'</p></div>').join('')+'</div><div class="grid"><button id="again" class="gold">再来一局</button><button id="next">更换对手</button></div>')
  dialog.onclose=()=>{dialog.onclose=null;if(!busy){scene.pose(null);hud()}}
  $('#again').onclick=fight
  $('#next').onclick=()=>{scene.pose(null);hud();gallery(1)}
}
$('#fight').onclick=fight
