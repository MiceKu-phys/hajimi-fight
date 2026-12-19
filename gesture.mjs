import {accents,bounds} from './motion.mjs'
import {clamp} from './photos.mjs'
const {sin}=Math
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
const pulse=(p,a,b,c,d)=>smooth((p-a)/(b-a))*(1-smooth((p-c)/(d-c)))
// The eyes lead the neck. A threat holds, breaks sideways, then rebounds.
export function gesture(t,state,dir){
  const {hitPose={},sideStep=0,sidePhase=0}=state
  const {shock=0,peek=0,reach=0,land=0,carry=0}=hitPose
  const {act=-1,p=0,react=0,challenge=0,motion={}}=state
  const a=accents(state),b=state.bounce||bounds(0)
  const {voice,wind,jolt,rigid}=a
  const hiss=act===0?rigid:0,howl=act===1?rigid:0
  // Each phrase takes a breath, pushes forward in two uneven pulses and
  // pulls back for the next one. The recording envelope adds finer accents.
  const phase=state.seconds??p*1.7
  const local=state.clipLength?state.clipTime/state.clipLength:p
  const syllable=state.chatter??voice
  const inhale=howl*(state.clipLength?1-pulse(local,0,.1,.9,1):state.level===0?1:0)
  const sing=howl*(1-inhale)*(state.quiet?.06:.51)
  const note=sing*(.56*sin(phase*5.3+dir)+.44*sin(phase*2.7)+.75*(syllable-.46))
  const sway=sing*sin(phase*3.15+(motion.twist||0)*5)
  const off=phase-(p>0?phase/p*(state.onset??.23):.39)
  const spit=hiss*(pulse(off,.23,.33,.39,.56)+.82*pulse(off,.65,.74,.79,.97))
  const shiver=.48*hiss*(sin(off*36)+.54*sin(off*61))*pulse(off,-.19,-.05,.59,.94)
  const prance=Math.abs(sideStep)*sin(sidePhase)
  const cock=peek*.75
  a.arch=clamp(a.arch+.26*note+.35*inhale+.54*shock+.48*land+.22*spit,0,1.2)
  a.jolt+=.41*shiver
  a.thrust+=.67*spit
  const flick=spit-.38*shiver+.35*sway+.57*cock
  const bob=.095*note-.096*inhale-.077*spit+.034*shiver+.06*Math.abs(prance)
  const turn=dir*(.24*sway+.19*spit+.1*shiver-.37*peek+.24*reach)
  const onset=state.onset??.23
  const hold=pulse(p,0,onset*.72,.82,1)
  const mew=act===2?hold:0,chew=act===3?hold:0
  const idle=act<0?(1-challenge)*pulse((t*.29+dir*.23+1)%1,.1,.17,.51,.62):0
  const glance=act===6?hold:Math.max(idle,wind,react,peek)
  const tilt=sin(phase*8)*mew,grind=chew*sin(phase*28)
  const recoil=react*(1-.4*b.up)
  const {near=0,lane=0,tick=0,flinch=0}=state
  let twist=dir*(.58*glance-.5*hiss+.46*howl*(1-near)+.61*tilt+.115*grind+.31*jolt+
    (motion.twist??0)*rigid+.12*sin(t*2)*(1-rigid)+.28*tick+.46*flinch)+lane*near*(.55+.25*dir)
  twist+=dir*(.29*note-.4*inhale+.21*spit+.11*shiver-.42*shock+.17*reach)
  if(carry&&state.interrupted)twist+=dir*carry*(state.interrupted.move===1?.41:-.27)
  const look=-lane*near+(1-near)*dir*clamp(.47+.46*glance+.34*peek-.23*sway+.5*hiss+.22*tilt+.22*sin(t*2.2),-.98,1)
  const blink=state.still?0:Math.max(pulse((t*.28+dir*.14+1)%1,.91,.937,.948,.99),.42*glance,.23*chew,.36*near,.9*shock,.64*land,.23*spit)
  const pin=clamp((state.flee||0)+hiss+.52*howl+.56*react+.18*glance+.74*shock-.42*peek+.21*note-.17*spit)
  const flash=hiss*clamp(.11+voice*.56+Math.abs(jolt)*.76+.44*spit)*pulse(p,onset-.024,onset+.045,state.offset??.8,1)
  return {a,b,note,sway,spit,shiver,bob,turn,flick,inhale,prance,hiss,howl,mew,chew,glance,twist,look,blink,pin,flash,tilt,grind,recoil,
    paw:clamp(.94*glance+(.24+.22*sway)*howl+.46*spit+.37*reach+.81*mew+.95*chew+.42*hiss+.41*near+.52*flinch),
    swish:.45*sin(3*t+dir)*(1-rigid)+hiss*1.28*sin(15*phase)+.31*howl*sin(phase*4)+.68*jolt+.77*shiver+.95*shock+.51*prance,
    voice:act===6?0:voice}
}
