import {count,power,rates,winnerOf} from './power.mjs'
export {count,power,recognition} from './power.mjs'

export const presets = [
  ['大橘为重', 4, 65, 70], ['虎斑队长', 4, 83, 65],
  ['奶牛刺客', 3, 72, 67], ['白糖糍粑', 2, 35, 82]
].map(([name, legs, stripe, sharp],index) => ({
  name, id:index+1, index, stripe, sharp, paws:[0,1,2,3].map(n=>n<legs)
}))
export const serial = cat => '#'+String(cat.id).padStart(4,'0')
export const moves=[
  ['哈——！','哈气'],['老吴～老吴～','老吴'],['喵呜！','连喵'],['嚼嚼嚼…','嚼口香糖'],
  ['','扑抱'],['','跳步'],['','侧目'],['','吓退']
]
const sounds=['hiss','growl','mew','chew']

// Each phrase has a different opening. Avoid doubling the same recording
// when a rival joins in. The independent breath length sets the playback rate.
function phrase(bank,draw,avoid){
  const recording=name=>bank.find(c=>c.file===name+'.wav')
  const core=recording('growl-146967'),reply=recording('growl-679954')
  const trill=recording('warble-471059'),short=recording('warble-532226')
  const wail=recording('howl-675401'),long=recording('howl-471059')
  const options=[[trill,core,short],[core,short,wail],[long,core],[wail,trill],[short,wail,core]]
    .filter(take=>take.every(Boolean)&&take[0].file!==avoid)
  if(options.length)return options[Math.floor(draw*options.length)]
  const fallback=core||reply||long||trill||wail||short||{duration:3.2}
  return [fallback,reply||fallback,fallback]
}

// Move ids run clockwise: hiss beats growl, growl beats chewing, chewing beats hiss.
// Resolve on voice onset, never on windup. The opening salute is exempt.
const cycle=new Map([[0,1],[1,3],[3,0]])
export function counter(left,right){
  if(!cycle.has(left)||!cycle.has(right)||left===right)return -1
  return cycle.get(left)===right?0:1
}
const random=game=>((game.state=(1664525*game.state+1013904223)>>>0)/4294967296)
const active=(a,t)=>!a.opening&&cycle.has(a.move)&&t>=a.on&&t<a.off
const clipAt=(a,t)=>a.clips.find(c=>t>=c.start&&t<c.start+c.duration)
function action(game,i,move,opening=false){
  const rand=()=>random(game),start=game.time
  const {voice,arch,stride}=game.traits[i]
  const motion={arch:arch*(.78+.32*rand()),lean:stride*(.72+.37*rand()),
    twist:(rand()-.5)*.65,voice:voice*(.8+.28*rand()),counter:rand()<.34*stride}
  const lead=[.39,.32,.19,.15][move]||0,on=start+lead,clips=[]
  let off=on
  if(move<4){
    const pool=game.bank.filter(c=>c.type===sounds[move])
    const long=move===1,span=long?8.4+rand()*2.3:0
    const rival=game.current[1-i]
    let take=long?phrase(game.bank,rand(),clipAt(rival,start)?.file||rival.clips[0]?.file):
      [pool[Math.floor(rand()*pool.length)]||{duration:1}]
    if(long&&i===0&&game.current[i].opening){
      const samples=game.bank.filter(c=>c.type==='sample')
      if(samples.length===2)take=samples
    }
    const rate=long?take.reduce((n,c)=>n+c.duration,0)/span:.91+.18*rand()
    for(const c of take){
      if(clips.length)off+=.145
      const duration=c.duration/rate
      clips.push({file:c.file,type:c.type,start:off,duration,rate})
      off+=duration
    }
  }else off+=.52+rand()*.58
  return {move,start,on,off,end:off+(opening?.35:.19),clips,motion,opening}
}

function next(game,i){
  const a=game.current[i],other=game.current[1-i]
  if(a.move===-1)return action(game,i,0,true)
  if(a.opening)return action(game,i,1)
  const draw=random(game)
  const growling=active(other,game.time)&&other.move===1
  const {focus,stride}=game.traits[i]
  // The cat can try to interrupt, join the call or waste a move.
  let move
  if(a.move===1)move=draw<(growling?.62:.37)?0:draw<.71?3:draw<.9?5:6
  else if(a.move===5||a.move===6)move=draw<.6?1:draw<.82?0:3
  else if(draw<.38+.19*focus)move=1
  else if(draw<.74)move=a.move===0?3:0
  else if(draw<.92)move=random(game)<.55*stride?5:6
  else move=2
  // Don't start a new long monologue just before the pounce.
  if(move===1&&game.duration-game.time<4)move=draw<.3?0:3
  return action(game,i,move)
}

export function duel(pair,seed,bank=[]){
  const traits=pair.map(personality)
  const game={seed,state:seed>>>0,bank,traits,time:0,base:pair.map(power),
    charge:[0,0],bonus:[0,0],interrupts:[0,0],events:[],hit:[null,null],beats:0}
  game.first=random(game)<traits[0].initiative/(traits[0].initiative+traits[1].initiative)?0:1
  game.approach=random(game)<.52?'rush':'stalk'
  game.flank=random(game)<.5?1:-1
  game.duration=34+6*random(game)
  game.current=pair.map((_,i)=>({move:-1,start:0,end:i===game.first?0:.42+.38*random(game),clips:[]}))
  resolve(game)
  return game
}

// Both cats see the same pre-transition state when deadlines coincide.
function resolve(game){
  const t=game.time
  const pair=game.current=game.current.map((a,i)=>t>=a.end?next(game,i):a)
  const live=pair.map(a=>active(a,t)?a.move:-1)
  const win=counter(...live)
  if(win!==-1){
    const lose=1-win
    const blocked=pair[lose].on===t
    const event={time:t,win,move:live[win],lost:live[lose],blocked}
    game.events.push(event)
    // Only the animation carries through the cut. The old voice and scoring
    // window disappear immediately, without consuming another random draw.
    const interrupted=pair[lose]
    game.hit[lose]={event,from:poseAt(interrupted,t)}
    game.interrupts[win]++
    game.bonus[win]+=rates.interrupt
    pair[lose]={move:7,start:t,end:t+.74+.32*random(game),clips:[]}
    live[lose]=-1
  }
  if(game.beat&&!live.includes(1))game.beat.cut??=t
  if(game.beat&&t>=beatEnd(game.beat))game.beat=null
  if(!game.beat&&live.includes(1)&&game.duration-t>3.3){
    const n=game.beats++
    game.beat={start:t,span:Math.min(3.55+.94*random(game),game.duration-t),
      shy:n%2?game.first:1-game.first,both:n%3===1,
      lane:n%2?-game.flank:game.flank,trigger:.49+.14*random(game)}
  }
}

const beatEnd=b=>Math.min(b.start+b.span,(b.cut??Infinity)+.36)
function poseAt(a,time){
  const span=a.end-a.start,seconds=time-a.start
  return {move:a.move,seconds,progress:seconds/span,motion:a.motion,
    onset:a.on==null||a.on===a.start?.23:(a.on-a.start)/span,
    offset:a.off==null?.8:(a.off-a.start)/span}
}

function snapshot(game){
  const time=game.time,done=time>=game.duration
  const clips=game.current.map(a=>!done&&clipAt(a,time))
  const same=clips.every(Boolean)&&game.current.every(a=>active(a,time))&&
    game.current[0].move===game.current[1].move
  return game.current.map((a,i)=>{
    const gain=Math.round(game.charge[i])+game.bonus[i],clip=clips[i]
    const hit=game.hit[i],age=hit?time-hit.event.time:Infinity
    const reaction=age<1.78&&!done?{...hit,age}:null
    const rate=!clip||a.opening?0:same?rates.duet:a.move===1?rates.solo:0
    const pose=poseAt(a,time)
    if(done){pose.move=-1;pose.progress=0}
    return {...pose,reaction,opening:a.opening,clock:time,
      clip,elapsed:clip?time-clip.start:0,rate,same,gain,total:game.base[i]+gain,level:0,
      warble:clip?.type==='warble',
      encounter:game.beat&&{...game.beat,t:time-game.beat.start,fade:time-(game.beat.cut??Infinity)}}
  })
}

// Advance only up to the requested scene time. Split at every sound boundary
// so a short counter cannot disappear at 3x or when a frame is dropped.
export function advance(game,time){
  const target=Math.min(time,game.duration)
  while(game.time<target){
    let until=target
    const consider=t=>{if(t>game.time&&t<until)until=t}
    for(const a of game.current){
      consider(a.end)
      for(const c of a.clips){consider(c.start);consider(c.start+c.duration)}
    }
    if(game.beat)consider(beatEnd(game.beat))
    snapshot(game).forEach((actor,i)=>game.charge[i]+=actor.rate*(until-game.time))
    game.time=until
    if(until<game.duration)resolve(game)
  }
  const actors=snapshot(game)
  if(game.time===game.duration&&!game.scores){
    game.scores=actors.map(a=>a.total)
    game.winner=winnerOf(game.scores,game.first)
  }
  return actors
}

export function personality(cat){
  const legs=count(cat)/4,stripes=cat.stripe/100,focus=cat.sharp/100
  return {initiative:.35+.65*legs,stride:.55+.5*legs,arch:.55+.7*stripes,voice:.65+.5*focus,focus}
}
