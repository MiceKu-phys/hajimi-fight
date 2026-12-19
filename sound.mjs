// Independent media elements preserve pitch at 2× and allow overlapping calls.
const players=[0,1].map(side=>{
  const audio=document.createElement('audio')
  audio.preload='auto'
  audio.dataset.side=side
  document.body.append(audio)
  return audio
})
const root='./assets/voice/'
export const types=['hiss','growl','mew','chew','fight']
export const bank=[],catalog=[]
const last=new Map()
function envelope(bytes){
  // All bundled WAVs are mono 24 kHz PCM16 with a standard 44-byte header.
  const pcm=new Int16Array(bytes,44),bins=[]
  for(let i=0;i<pcm.length;i+=600){
    let sq=0
    for(let j=i;j<i+600&&j<pcm.length;j++)sq+=pcm[j]**2
    bins.push(Math.sqrt(sq/600))
  }
  const peak=Math.max(...bins,1)
  return bins.map((v,i)=>Math.min(1,Math.pow((v*.53+(bins[i-1]||0)*.21+(bins[i+1]||0)*.26)/peak, .68)*1.22))
}
export const ready=fetch(root+'bank.json').then(r=>r.json()).then(async rows=>{
  // Replays use bundled timings even when a device cannot play a particular clip.
  catalog.push(...rows)
  // Optional local audition. Neither the private bank nor its samples ship.
  if(['127.0.0.1','localhost'].includes(location.hostname)&&new URLSearchParams(location.search).get('voice')==='neige'){
    try{
      const local=await fetch('./local-samples/bank.json')
      if(local.ok)rows.push(...await local.json())
    }catch{/* Keep the bundled voices available. */}
  }
  const clips=await Promise.allSettled(rows.map(async row=>{
    const r=await fetch((row.type==='sample'?'./local-samples/':root)+row.file)
    if(!r.ok)throw Error(row.file)
    const bytes=await r.arrayBuffer()
    return {...row,env:envelope(bytes),url:URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}))}
  }))
  bank.push(...clips.filter(c=>c.status==='fulfilled').map(c=>c.value))
  return rows.length===bank.length
}).catch(()=>false)
const channels=players.map(()=>({unlocked:false,current:null,failed:false}))
export function enable(){
  players.forEach((player,i)=>{
    const channel=channels[i]
    if(channel.unlocked||channel.current)return
    player.src='data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQQAAAAAAAAA'
    player.play().then(()=>channel.unlocked=true).catch(()=>{})
  })
}
export function silence(muted){players.forEach(p=>p.muted=muted)}
function pause(side){
  players[side].pause()
  channels[side].current=null
}
export function stop(){pause(0);pause(1)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})

function levelAt(clip,time){
  const n=(time+.025)*40,k=Math.floor(n),f=n-k
  return (clip.env[k]||0)*(1-f)+(clip.env[k+1]||0)*f
}
// The rapid paired vowels have similar loudness. Use the observed vowel
// accents to drive the jaw instead of treating the whole call as one note.
function syllable(clip,time){
  if(!clip?.marks||time<clip.marks[0]-.1)return null
  const gap=Math.min(...clip.marks.map(t=>Math.abs(time-t)))
  return Math.exp(-((gap/.086)**2))
}
function play(side,event,clip,time,rate,volume){
  const player=players[side],channel=channels[side]
  if(!event||!clip){
    if(channel.current)pause(side)
    return event?.72:0
  }
  if(channel.current!==event){
    channel.current=event
    channel.failed=false
    player.src=clip.url
    player.preservesPitch=true
    if(time>.06)player.currentTime=time
  }
  player.volume=volume
  if(player.playbackRate!==rate)player.playbackRate=rate
  if(player.paused&&!player.ended&&!channel.failed&&!document.hidden){
    player.play().catch(e=>{
      if(e.name!=='AbortError'&&channel.current===event)channel.failed=true
    })
  }
  return levelAt(clip,channel.failed||player.paused?time:player.currentTime)
}
export function vocalize(actors,rate){
  const both=actors.every(a=>a.clip)
  actors.forEach((a,i)=>{
    const clip=a.clip&&bank.find(c=>c.file===a.clip.file)
    const time=a.clip?a.elapsed*a.clip.rate:0
    const featured=actors.some(actor=>actor.clip?.type==='sample')
    const volume=featured?(clip?.type==='sample'?.84:.23):both?.50:.78
    a.level=play(i,a.clip,clip,time,rate*(a.clip?.rate||1),volume)
    const channel=players[i]
    const playhead=channel.paused?time:channel.currentTime
    a.chatter=syllable(clip,playhead)
    // The projected growl uses the same 25 ms envelope as the jaw.
    if(a.move===1&&clip)a.wave={env:clip.env,frame:playhead*40}
  })
}

// Workshop auditions and the one shared scuffle use the first channel alone.
export function cue(type,specific){
  stop()
  const pool=bank.filter(c=>c!==last.get(type)&&(type===1?
    c.type==='warble'||c.type==='howl'||c.file==='growl-146967.wav':c.type===types[type]))
  const clip=specific||pool[Math.floor(Math.random()*pool.length)]||last.get(type)
  if(clip)last.set(type,clip)
  const lead=[.39,.32,.19,.15,.61][type]
  const length=clip?.duration||1,span=lead+length+(type===4?.09:.36)
  const event={}
  function sync(progress,rate){
    const time=progress*span-lead
    const level=play(0,time>=0&&time<length?event:null,clip,time,rate,.84)
    return {level,chatter:syllable(clip,time),onset:lead/span,offset:(lead+length)/span,seconds:span*progress}
  }
  return {duration:span*1000,sync}
}
