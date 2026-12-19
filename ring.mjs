import {packCat,readCat,unpackCat} from './challenge.mjs'
import {protocol} from './room-clock.mjs'
import {presets,power} from './rules.mjs'
import {enable} from './sound.mjs'

const $=s=>document.querySelector(s)
const uid=()=>crypto.randomUUID().replaceAll('-','')
const valid=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s)
const errors={missing:'擂台已撤下或链接失效',auth:'当前浏览器没有管理权限',version:'请更新游戏，擂主需重新发布守擂猫',
  rate:'挑战太密集，请等一分钟',changed:'守擂猫刚换了，请重新打开邀请',busy:'有其他人同时挑战，请重试',cat:'猫咪数据无效，请重新选猫'}
const storage='hf-ring-v1'
const endpoint=location.origin==='https://miceku-phys.github.io'
  ?'https://hajimi-ring.pages.dev/api/ring':'/api/ring'
const invite=()=>/^#ring=([a-f0-9]{32})$/.exec(location.hash)?.[1]
const load=()=>{
  try{
    const data=JSON.parse(localStorage.getItem(storage))
    if(valid(data?.id)&&valid(data?.key))return {id:data.id,key:data.key}
  }catch{}
}
async function api(op,data={}){
  const begin=performance.now()
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),6500)
  try{
    const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
      credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal,
      body:JSON.stringify({protocol,op,...data})})
    const result=await r.json()
    if(!r.ok)throw Object.assign(Error(errors[result.error]||'暂时无法连接，请重试'),{code:result.error})
    return {...result,ms:Math.round(performance.now()-begin)}
  }finally{clearTimeout(timeout)}
}
const nameOf=t=>readCat(t,presets).name
const hint='<p class="ringNote">只发送出战猫的名字、属性和微缩贴图，可能包含背景。持链接者可见守擂猫，擂主可看最近 10 场。清除本站数据会丢失管理权。</p>'
const net='<div class="ringNet"><button id="ringPing">测连接</button><span role="status" id="ringTime">手机 ↔ Cloudflare 数据库</span></div>'
function network(ms){
  const btn=$('#ringPing'),out=$('#ringTime')
  if(ms!=null)out.textContent='本次请求 '+ms+' 毫秒'
  btn.onclick=async()=>{
    btn.disabled=true
    const results=[]
    for(let i=1;i<=5&&btn.isConnected&&$('#modal').open;i++){
      out.textContent='正在测第 '+i+' 次…'
      try{const r=await api('ping');if(r.ok)results.push(r.ms)}catch{}
    }
    results.sort((a,b)=>a-b)
    const n=results.length,mid=Math.floor(n/2)
    const median=n%2?results[mid]:Math.round((results[mid-1]+results[mid])/2)
    out.textContent=n?('成功 '+n+'/5 · 中位 '+median+' ms · 最慢 '+results[n-1]+' ms'):'0/5 · 无法连接，请换网络再试'
    btn.disabled=false
  }
}
export function installRing({modal,pick,selected,play,shareControls,available,safe}){
  if(!document.querySelector('meta[name=hf-ring]'))return
  const home=document.createElement('button')
  home.id='ringHome'
  home.innerHTML='<svg><use href="#swords"/></svg><span>好友擂台<small>分享一次 · 离线也能守擂</small></span>'
  $('.entries').append(home)
  $('#friendBattle').lastChild.textContent='好友擂台'
  const visible=el=>el?.isConnected&&$('#modal').open
  function error(e,again){
    modal('好友擂台','<p id="ringProblem"></p><button class="gold wide" id="ringAgain">重新连接</button>'+net)
    $('#ringProblem').textContent=e.code&&errors[e.code]||'暂时没有收到响应。请检查网络，稍后重试。'
    $('#ringAgain').onclick=again
    network()
  }
  function action(el,fn){
    el.onclick=async()=>{
      if(el.disabled)return
      el.disabled=true
      try{await fn(el)}catch(e){if(visible(el))error(e,()=>open())}
      finally{el.disabled=false}
    }
  }
  async function watch(report,side,el){
    enable()
    if(report.protocol!==protocol)throw Object.assign(Error(),{code:'version'})
    const cats=await Promise.all(report.cats.map(t=>unpackCat(t,presets)))
    if(visible(el)&&available())await play({cats,seed:report.seed,side,replay:true,outcome:report,ring:true})
  }
  function showMine(me,data){
    const history=data?.matches||[]
    const rows=history.map((m,i)=>'<button class="ringRecord wide" data-match="'+i+'"><span>'+
      (m.winner?'守住了':'被攻破')+' · '+safe(nameOf(m.cats[0]))+
      '<small>'+new Date(m.time).toLocaleString('zh-CN')+' · '+m.scores[1]+' 比 '+m.scores[0]+'</small></span>'+
      (m.protocol===protocol?'回放 ›':'旧版')+'</button>').join('')
    modal('我的擂台',(data?'<h3>守擂中 · '+safe(nameOf(data.cat))+'</h3>':'<p>挑一只猫守擂，好友打开链接就能挑战。下次回来，在这里看战报。</p>')+
      '<div class="grid"><button class="gold" id="ringSet">'+(data?'换守擂猫':'选猫守擂')+'</button>'+
      (data?'<button id="ringRefresh">刷新战报</button>':'<button id="ringVisit">打开邀请</button>')+'</div>'+
      (data?'<h3>守擂战报</h3><div id="ringHistory">'+(rows||'<p>等第一位挑战者来踢馆。</p>')+'</div>':'')+net)
    network(data?.ms)
    $('#ringSet').onclick=()=>pick(c=>confirmCat(c,null))
    if(!data){
      $('#ringVisit').onclick=visit
      return
    }
    $('#ringRefresh').onclick=()=>mine()
    for(const el of document.querySelectorAll('[data-match]')){
      const report=history[+el.dataset.match]
      if(report.protocol!==protocol)el.disabled=true
      else action(el,b=>watch(report,1,b))
    }
    shareControls(location.origin+location.pathname+'#ring='+me.id,'复制擂台链接','只发给想邀请的朋友。换猫后原链接仍可用。')
    $('#box').insertAdjacentHTML('beforeend','<div class="grid"><button id="ringVisit">打开邀请</button><button id="ringRemove">撤下擂台</button></div>')
    $('#ringVisit').onclick=visit
    $('#ringRemove').onclick=()=>{
      modal('撤下擂台？','<p>将删除守擂猫和全部云端战报，旧邀请也会失效。手机图鉴保留。</p><button class="gold wide" id="removeYes">确认撤下</button>')
      action($('#removeYes'),async el=>{
        await api('remove',me)
        localStorage.removeItem(storage)
        if(visible(el))showMine()
      })
    }
  }
  function visit(){
    modal('好友邀请','<p>可直接打开好友分享的网址，或把完整链接粘贴到这里。</p><input class="shareLink" id="visitLink" placeholder="粘贴擂台链接"><button class="wide gold" id="goRing">前往挑战</button>')
    $('#goRing').onclick=()=>{
      const id=/#ring=([a-f0-9]{32})$/.exec($('#visitLink').value.trim())?.[1]
      if(!id){$('#goRing').textContent='链接不完整，请重新粘贴';return}
      location.hash='ring='+id
    }
  }
  function confirmCat(c,target){
    modal(target?'确认挑战':'确认守擂','<h3>'+safe(c.name)+' · 战力 '+power(c)+'</h3>'+hint+
      '<div class="grid"><button id="pickOther">重新选择</button><button class="gold" id="ringConfirm">'+(target?'开战':'发布擂台')+'</button></div>')
    $('#pickOther').onclick=()=>pick(other=>confirmCat(other,target))
    const nonce=uid()
    action($('#ringConfirm'),async el=>{
      if(target)enable()
      const cat=await packCat(c)
      if(!visible(el))return
      $('#pickOther').disabled=true
      el.textContent='正在连接…'
      if(target){
        const args={id:target.id,rev:target.rev,nonce,cat}
        let report
        try{report=await api('fight',args)}catch(e){
          if(e.code||!visible(el))throw e
          report=await api('fight',args)
        }
        if(visible(el))await watch(report,0,el)
      }else{
        const me=load()||{id:uid(),key:uid()}
        try{localStorage.setItem(storage,JSON.stringify(me))}catch{
          el.textContent='请允许本地存储';return
        }
        const data=await api('set',{...me,cat})
        if(visible(el))showMine(me,data)
      }
    })
  }
  async function mine(){
    if(invite())history.replaceState(null,'',location.pathname+location.search)
    const me=load()
    if(!me)return showMine()
    modal('我的擂台','<p id="ringWait">正在获取战报…</p>'+net)
    network()
    const el=$('#ringWait')
    try{
      const data=await api('mine',me)
      if(visible(el))showMine(me,data)
    }catch(e){
      if(!visible(el))return
      if(['missing','version'].includes(e.code))showMine()
      else error(e,mine)
    }
  }
  async function open(){
    if(!available())return
    const id=invite()
    if(!id)return mine()
    modal('好友擂台','<p id="ringWait">寻找守擂猫…</p>'+net)
    network()
    const el=$('#ringWait')
    try{
      const data=await api('view',{id})
      if(!visible(el))return
      const rival=readCat(data.cat,presets)
      modal('好友擂台','<h3>'+safe(rival.name)+' · 战力 '+power(rival)+'</h3><p>擂主不用在线。开战后，双方都能看这场对决。</p>'+
        '<div class="grid"><button class="gold" id="ringAttack">选猫挑战</button><button id="ringMine">我的擂台</button></div>'+net)
      network(data.ms)
      $('#ringMine').onclick=mine
      $('#ringAttack').onclick=()=>pick(c=>confirmCat(c,{id,rev:data.rev}))
    }catch(e){if(visible(el))error(e,open)}
  }
  home.onclick=$('#friendBattle').onclick=()=>mine()
  window.addEventListener('hashchange',()=>{if(invite())open()})
  if(invite())open()
}
