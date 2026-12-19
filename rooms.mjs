import {packCat,unpackCat} from './challenge.mjs'
import {protocol} from './room-clock.mjs'
import {presets,power} from './rules.mjs'
import {enable,ready,catalog} from './sound.mjs'

export const roomsURL=''
const local=location.origin==='http://127.0.0.1:4173'
const endpoint=roomsURL||(local?'http://127.0.0.1:4174/v1/rooms':'/v1/rooms')
const $=selector=>document.querySelector(selector)
const errors={expired:'房间已关闭或过期',full:'房间已满，请让好友重新开房',ticket:'座位已失效',
  version:'版本不一致，请双方更新游戏',capacity:'房间已满，请稍后重试',rate:'开房太频繁，请稍后重试',
  cat:'猫咪资料无效，请换一只猫',locked:'请先取消准备'}
const key=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replaceAll('+','-').replaceAll('/','_')
const roomUrl=id=>location.origin+location.pathname+'#room='+id
const seatKey=id=>'hf-seat-'+id
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))

async function request(room,action,fields={}){
  const start=performance.now()
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000),
    body:JSON.stringify({protocol,action,id:room.id,ticket:room.ticket,visible:!document.hidden,...fields})})
  const state=await response.json()
  if(!response.ok)throw Object.assign(Error(errors[state.error]||'房间服务暂不可用'),{code:state.error})
  const end=performance.now()
  // Prefer the lowest-latency sample. Never compare the two device wall clocks.
  if(end-start<room.rtt&&state.now){
    room.rtt=end-start
    room.offset=(start+end)/2-state.now
  }
  return state
}

export function installRooms({modal,toast,shareControls,pick,selected,play,available}){
  let active=null
  let loaded=false
  ready.then(()=>{loaded=true})
  const dialog=$('#modal')
  function forget(room){
    clearTimeout(room.timer)
    if(active===room)active=null
    try{sessionStorage.removeItem(seatKey(room.id))}catch{}
    if(location.hash==='#room='+room.id)history.replaceState(null,'',location.pathname+location.search)
  }
  function leave(room){
    forget(room)
    request(room,'leave').catch(()=>{})
    dialog.close()
  }
  function display(room){
    modal('好友房间','<div id="room"><div class="roomTeams"></div><p id="roomState" role="status"></p>'+
      '<div class="grid"><button id="roomPick">换一只猫</button><button class="gold" id="roomReady">准备</button></div>'+
      '<p class="roomNote">准备后仅发送参战猫的名字、属性和缩小贴图，可能含照片背景。双方准备好后同步开打。</p></div>')
    const host=room.state.side===0
    if(host){
      shareControls(roomUrl(room.id),'复制房间链接','把链接发给一位好友。双方在本页等候，房间保留 15 分钟。')
    }
    const exit=document.createElement('button')
    exit.className='wide';exit.id='roomExit';exit.textContent=host?'解散房间':'离开房间'
    exit.onclick=()=>leave(room)
    $('#box').append(exit)
    $('.close').onclick=()=>leave(room)
    $('#roomPick').onclick=()=>{
      room.choosing=true
      pick(cat=>{
        if(active!==room)return
        room.cat=cat;room.choosing=false;display(room)
      })
    }
    $('#roomReady').onclick=async()=>{
      enable()
      const cancel=room.state.players[room.state.side].cat
      room.sending=true;paint(room)
      try{
        const cat=cancel?null:await packCat(room.cat)
        if(active!==room)return
        if(!cancel)await unpackCat(cat,presets)
        room.command=cancel?{action:'cancel'}:{action:'ready',cat}
        if(!room.polling)poll(room)
      }catch{
        room.sending=false;paint(room);toast('贴图读取失败，请换一只猫')
      }
    }
    paint(room)
  }
  function paint(room){
    if(active!==room||room.choosing||!$('#room'))return
    const {players,side}=room.state
    const mine=players[side].cat
    const other=players[1-side]
    const teams=$('.roomTeams')
    const signature=[room.state.rev,room.decoded,room.cat.id,...players.map(p=>p?.online)].join(':')
    if(teams.dataset.state!==signature){
      teams.dataset.state=signature
      paintTeams(room,teams)
    }
    $('#roomState').textContent=room.problem||(loaded&&!catalog.length?'音频时间表缺失，请刷新后重新进房':
      !other?'等待好友进房':!other.online?'好友暂离，等待重连':
      mine&&other.cat?'正在同步两只猫…':mine?'已准备，等好友准备':'选好你的猫，点击准备')
    $('#roomPick').disabled=!!mine||room.sending
    $('#roomReady').disabled=!!room.sending||(loaded&&!catalog.length)
    $('#roomReady').textContent=room.sending?'同步中…':mine?'取消准备':'准备'
    if($('#copyLink'))for(const el of $('#box').querySelectorAll('.shareLink,#copyLink,#sendLink,.shareTip,.localOnly'))el.hidden=!!other
  }
  function paintTeams(room,teams){
    const {players,side}=room.state
    teams.replaceChildren()
    players.forEach((player,i)=>{
      const card=document.createElement('div'),who=document.createElement('small')
      const title=document.createElement('b'),state=document.createElement('span')
      const cat=room.cats[i]||(side===i?room.cat:null)
      who.textContent=(i?'好友':'房主')+(side===i?' · 我':'')
      title.textContent=cat?cat.name:player?'正在选猫':'等待加入'
      state.textContent=!player?'空位':!player.online?'暂离':player.cat?'已准备':'未准备'
      if(player?.cat&&player.online)card.className='prepared'
      if(cat){
        const image=new Image()
        image.alt=''
        image.src=cat.thumb||cat.face||cat.images[0].toDataURL()
        card.append(image)
        title.title='战力 '+power(cat)
      }
      card.append(who,title,state);teams.append(card)
    })
  }
  async function poll(room){
    if(active!==room||room.polling)return
    clearTimeout(room.timer)
    room.polling=true
    const command=room.command
    try{
      const seen=!room.choosing&&room.cats.every(Boolean)&&loaded&&catalog.length?room.state.rev:0
      const state=await request(room,command?.action||'sync',command?{cat:command.cat}:{seen})
      if(active!==room)return
      if(command){room.command=null;room.sending=false}
      if(room.state?.rev!==state.rev||!room.decoded){
        room.cats=await Promise.all(state.players.map(p=>p?.cat?unpackCat(p.cat,presets):null))
        room.decoded=true
      }
      if(active!==room)return
      room.state=state;room.problem=''
      if(state.game){
        active=null
        const {seed,startAt,endAt}=state.game
        const result=async()=>{
          if(state.result)return state.result
          await sleep(Math.max(0,endAt+room.offset-performance.now()+80))
          return (await request(room,'sync')).result
        }
        await play({cats:room.cats,seed,side:state.side,start:startAt+room.offset,
          result,roomId:state.id,finish:()=>forget(room)})
        return
      }
      paint(room)
    }catch(e){
      if(active!==room)return
      if(['expired','ticket','version','full'].includes(e.code)){
        forget(room);modal('房间已关闭','<p>'+e.message+'</p>');return
      }
      if(e.code){room.command=null;room.sending=false}
      room.problem=e.code?e.message:'连接中断，正在重连…'
      paint(room)
    }finally{
      room.polling=false
      if(active===room)room.timer=setTimeout(()=>poll(room),room.command&&!room.problem?0:room.problem?1600:800)
    }
  }
  async function connect(id,ticket,action){
    if(active||!available())return
    const room={id,ticket,rtt:Infinity,cat:selected(),cats:[null,null],sending:false}
    active=room
    modal('好友房间','<p>正在连接房间…</p>')
    try{
      room.state=await request(room,action)
      room.id=room.state.id
      if(active!==room||!dialog.open){
        if(action!=='sync')request(room,'leave').catch(()=>{})
        return
      }
      try{sessionStorage.setItem(seatKey(room.id),room.ticket)}catch{}
      history.replaceState(null,'',location.pathname+location.search+'#room='+room.id)
      display(room);poll(room)
    }catch(e){
      if(active!==room)return
      active=null
      if(e.code)forget(room)
      modal('连接失败','<p>'+(e.code?e.message:'无法连接房间服务，请稍后再试。')+'</p><button id="retryRoom" class="wide">重试</button>')
      $('#retryRoom').onclick=()=>connect(id,ticket,action)
    }
  }
  dialog.addEventListener('close',()=>{
    if(!active||dialog.open)return
    if(active.choosing){active.choosing=false;display(active)}
    else if(active.state)leave(active)
    else active=null
  })
  function enter(){
    if(!available()||active)return
    const id=/^#room=([\w-]{24})$/.exec(location.hash)?.[1]
    if(id){
      let ticket
      try{ticket=sessionStorage.getItem(seatKey(id))}catch{}
      if(ticket){connect(id,ticket,'sync');return}
      modal('好友邀请你对战','<p>进房后可以选自己的猫或内置猫，双方准备好一起开打。</p><button id="roomJoin" class="gold wide">加入房间</button>')
      const join=$('#roomJoin')
      dialog.addEventListener('close',()=>{
        if(!active&&!dialog.open&&location.hash==='#room='+id&&!join.disabled)
          history.replaceState(null,'',location.pathname+location.search)
      },{once:true})
      $('#roomJoin').onclick=e=>{e.currentTarget.disabled=true;connect(id,key(),'join')}
      return
    }
    modal('好友对战','<p>开一个双人房间，把房间链接发给好友。双方都准备好后，倒数开战，一起看完整场。</p><button class="wide gold" id="roomCreate">创建房间</button>')
    $('#roomCreate').onclick=()=>connect(null,key(),'create')
  }
  $('#friendBattle').onclick=enter
  function follow(){
    if(location.hash.startsWith('#room='))enter()
    else if(location.hash.startsWith('#hf'))toast('旧版邀请已停用，请让好友重新开房')
  }
  document.addEventListener('visibilitychange',()=>{
    if(active?.state&&!active.polling)poll(active)
  })
  window.addEventListener('hashchange',follow)
  follow()
}
