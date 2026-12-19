import {arrival,flourish} from './routines.mjs'
import {cooldown,returnTime} from './rules.mjs'
// Distance is measured in model units, with local +Z pointing towards the nose.
const {sin,cos,PI:pi}=Math
const curve=x=>x<0?0:x>=1?1:x*x*(3-2*x)
const mix=(a,b,p)=>a+(b-a)*p
const ramp=(t,a,b)=>curve((t-a)/(b-a))
const pulse=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))

// Separate clocks for the spine, planted pause, startle, flight and landing.
// Fast accents are measured in seconds even during a sustained call.
export function accents(state){
  const {act,p=0,motion={},onset=.23,offset=.81,seconds=p*1.7}=state
  const hiss=act===0,howl=act===1
  const tension=pulse(p,0,onset*.62,offset-.025,1)
  const wind=pulse(p,0,onset*.54,onset*.99,onset+.07)
  const t=seconds*(p-onset)/Math.max(p,.001)
  const burst=(start,hz)=>t<start?0:sin((t-start)*hz*2*pi)*Math.exp(-10*(t-start))
  const twitch=(burst(0,10)+burst(.183,12)*.72+burst(.51,8)*.65)*tension
  const spring=hiss?(.76+.24*(motion.lean??1)):0
  const late=motion.twist<-.085?.21:0
  const phase=(t-late+.014)/.34
  const flight=phase<=0||phase>=1?0:4*phase*(1-phase)
  const land=pulse(phase,.77,1.11,1.17,1.7)
  const rigid=(hiss||howl)?tension:0
  return {
    rigid,wind:wind*(hiss?1:howl?.56:act>=0&&act<5?.18:0),
    arch:tension*(hiss?1:howl?.57:act>=0&&act<5?.09:0),
    jolt:twitch*(hiss?1:howl?.43:.08),
    lift:flight*spring*tension,land:land*spring*tension,
    thrust:pulse(t,-.06,.092,.195,.5)*tension,
    slip:ramp(phase,0,1)*(1-ramp(p,Math.max(.65,offset-.09),1))*spring*tension,
    voice:state.level??(act>=0&&act<5?pulse(p,onset-.04,onset+.06,offset-.04,offset+.06):0)
  }
}
// Ballistic centre of mass with a delayed spring for loose joints. Travel is
// concentrated in the airborne interval, leaving a short planted beat at each end.
export function bounds(progress,count=1,amplitude=1){
  const t=Math.min(1,Math.max(0,progress))*count
  const step=Math.min(Math.floor(t),count-1),phase=t-step
  const u=Math.max(0,Math.min(1,(phase-.16)/.59))
  const up=4*u*(1-u)
  const compression=pulse(phase,0,.11,.12,.235)+pulse(phase,.68,.805,.835,1)
  const lag=sin((phase-.18)*2*pi)*pulse(phase,.02,.21,.78,1)
  return {
    travel:(step+ramp(phase,.105,.825))/count,
    up:amplitude*up,load:amplitude*compression,lag:amplitude*lag,
    pitch:amplitude*up*(2*u-1),lean:amplitude*(step%2?-1:1)*up
  }
}
// Voice onset is the shared clock for movement, the score and camera.
// Keep the action quick even when a growl lasts several seconds.
export function exchange(a){
  const p=a?.progress||0,onset=a?.onset??.23
  const span=p>0?(a?.seconds??1.7*p)/p:1.7
  const t=(p-onset)*span
  const intensity=[1,.83,.32,0][a?.move]||0
  const growl=a?.move===1
  const retreat=ramp(t,.13,.39)*(1-ramp(p,growl?.32:.52,growl?.63:1))
  const counter=a?.motion?.counter?pulse(p,.44,.64,.74,1):0
  const flinch=intensity*(retreat-.84*counter)
  const surprise=bounds((t-.046)/.51,1,intensity*(growl?.32:a?.motion?.counter?.49:.81))
  const surge=intensity*pulse(t,-.092,.127,.24,.68)
  // A sustained growl starts high, then both sides lean into a second stare.
  const press=growl?pulse(p,.28,.58,.79,1):0
  const follow=a?.move===0?pulse(p,.34,.54,.69,1):0
  const impact=intensity*pulse(t,.025,.114,.147,.42)
  return {t,flinch,surprise,surge,press,follow,impact,counter:intensity*counter}
}

// A cautious shuffle, a stuck sideways stare, then a delayed airborne
// retreat. Keep the jump short in real scene seconds, even on a long call.
function feint(beat,i){
  if(!beat||beat.quiet)return {near:0,lane:0,back:0,flinch:0,tick:0,step:0,creep:0}
  const {t,span,lane,shy,both,trigger}=beat
  const timid=shy===i,lag=timid?.13:0
  const scare=span*trigger+(timid?0:both?.115:.23)
  const r=t-scare
  const spring=bounds(r/.54,1,timid?.61:both?.37:0)
  const creep=ramp(t,lag,span*.42+lag)
  const near=creep*(1-ramp(r,.045,timid||both?.36:.57))
  const back=spring.travel*(timid?.52:both?.31:.07)*(1-ramp(t,scare+.53,span))
  const flinch=pulse(r,-.035,.085,.25,.56)*(timid||both?.55:.12)
  const tick=pulse(t,span*.28,span*.31,span*.34,span*.39)-
    .76*pulse(r,-.19,-.14,-.12,-.06)
  return {near,lane,back,flinch,tick,step:creep*Math.PI*4,creep:Math.sin(creep*pi),
    jump:r>0&&r<.54?spring:null}
}

// A hiss cuts the call short. The ears and chin retract first, then the
// hind legs launch the cat. A pause and two much smaller steps sell the return.
export function interruption(hit){
  if(!hit)return {shock:0,back:0,peek:0,reach:0,recover:0,turn:0,land:0,duck:0,carry:0}
  const {event,age:t}=hit
  const hard=event.move===0&&!event.blocked
  const size=event.blocked?.55:hard?1:event.move===1?.79:.64
  const spring=bounds((t-.018)/.57,1,size*1.67)
  const exit=t-cooldown
  const sneak=bounds(exit/returnTime,1,.30*size)
  const shock=pulse(t,0,.06,.22,.54)*size
  const land=pulse(t,.385,.485,.52,.72)*size
  const peek=pulse(t,.52,.73,cooldown,cooldown+.35)*.64
  const reach=pulse(exit,0,.41,.5,returnTime)*size*.55
  const recover=pulse(exit,0,.13,.48,returnTime)
  const duck=pulse(t,0,.086,.104,.19)*size
  const residual=hit.previous&&t<.23?interruption(hit.previous).back*(1-ramp(t,0,.23)):0
  const back=1.1*size*spring.travel*(1-sneak.travel)-.31*reach+residual
  const turn=event.move===3?-.77:hard?.48:.29
  return {shock,land,peek,reach,recover,duck,back,turn:turn*(shock+.74*peek),
    carry:1-ramp(t,0,.115),bounce:t<.59?spring:exit>=0&&exit<returnTime?sneak:null}
}

// One short arc on a close approach, then plant both feet. Leave the
// intervening exchanges still instead of rotating through the entire duel.
export function pursuit(p,mark){
  const out=ramp(p,.04,.34),back=ramp(p,.69,.98)
  const drive=sin(pi*out)-sin(pi*back)
  return {angle:mark*.51*(out-back),step:2*pi*(out+back),drive:.67*mark*drive}
}

// After contact, roll both rigs onto their sides. Kicks run on the same
// phase as the orbit, so seeking, live catch-up and fast replay agree.
export function grappleBeat(phase){
  const u=phase-Math.floor(phase)
  return pulse(u,.11,.28,.36,.71)
}

// Keep the side silhouette during calls. Lift over the knot just long
// enough to see the feet, then settle before the runner takes off.
export function battleElevation(action,clash,tilt=0){
  const hit=action?.onset??.18
  // Start the descent before the clip ends. Match both sides of the cut.
  const settle=action?.finish?action.progress:(clash-1)*1.4
  const rise=(action?.finish?1:ramp(clash,hit*.44,hit+.25))*(1-ramp(settle,-.19,.29))
  return Math.max(.06,Math.min(pi/2-.06,pi/12+tilt+rise*53*pi/180))
}

export function blocking(a,clash,loser,aspect){
  const p=a?.progress||0,intro=a?.intro,ready=!!(a||clash)
  const mark=a?.flank||1,rush=a?.approach==='rush'
  const approach=intro?curve((p-.2)/.76):Number(ready)
  const active=a?.actors
  const final=clash||a?.finish||a&&!intro&&!active
  const play=intro?0:final?10:active?10*p:0
  const release=a?.finish?ramp(p,0,.19):0
  const hit=a?.onset??.18
  const contact=a?.finish?1-release:ramp(clash,hit*.68,hit+.022)
  const brace=final&&!a?.finish?pulse(clash,0,hit*.45,hit*.68,hit):0
  const idle=Math.min(2.48,Math.max(1.95,aspect*1.36))
  const roll=a?.finish?1:ramp(clash,hit+.053,1)
  const curl=a?.finish?1-release:ramp(clash,hit,hit+.126)
  const spin=mark*2*pi*roll
  const kicks=a?.finish?5:5*Math.max(0,clash-hit)/Math.max(.001,1-hit)
  const encounter=active?.[0]?.encounter
  const orbit=pursuit(encounter&&!encounter.quiet?encounter.t/encounter.span:0,encounter?.lane||mark)
  const fade=encounter?.fade>=0?1-ramp(encounter.fade,0,.36):1
  const drift=mark*(intro?.35*(1-approach):0)
  const axis=drift+orbit.angle*fade
  const cx=-mark*.89*(a?.finish?1:roll)
  const cz=.55*(a?.finish?1:roll)
  const spacing=1.72
  const hits=[0,1].map(i=>interruption(active?.[i].reaction))
  const beats=[0,1].map(i=>{
    const actor=active?.[i],now=exchange(actor)
    if(hits[i].carry){
      const was=exchange(actor.reaction.from)
      for(const k of ['surge','flinch','press','follow','counter'])now[k]=mix(now[k],was[k],hits[i].carry)
    }
    return now
  })
  const strongest=key=>Math.max(beats[0][key],beats[1][key])
  return [0,1].map(i=>{
    const dir=i===0?1:-1,own=active?.[i]||{},q=own.progress||0
    const fe=feint(own.encounter,i)
    if(own.encounter?.fade>=0){
      const damp=1-ramp(own.encounter.fade,0,.36)
      for(const k of ['near','back','flinch','tick','creep'])fe[k]*=damp
      if(fe.jump)for(const k of ['up','load','pitch','lean','lag'])fe.jump[k]*=damp
    }
    const hitPose=hits[i]
    const dazed=own.move===7,stare=own.move===8
    const planted=dazed||stare
    const still=planted&&own.seconds>=.74
    const respondScale=planted?1-ramp(own.seconds,0,.48):own.released?ramp(own.seconds,0,.38):1
    if(own.reaction){
      fe.jump=hitPose.bounce
      fe.back+=hitPose.back
      fe.flinch=Math.max(fe.flinch,hitPose.shock)
    }
    const self=beats[i],other=beats[1-i]
    const beat=accents({...own,act:own.move,p:q})
    if(hitPose.carry){
      const from=own.reaction.from
      const old=accents({...from,act:from.move,p:from.progress})
      beat.wind=old.wind*hitPose.carry
      beat.slip=old.slip*hitPose.carry
    }
    const hop=beat.slip*((own.motion||own.reaction?.from.motion)?.twist>0?1:-1)
    const leading=i===a?.first
    const window=intro?(p-(leading?.109:.21))/(leading?.8:.78):0
    const lost=a?.finish&&i===loser
    const flee=lost?ramp(p,.05,.28):0
    const style=intro&&a.styles?.[i]
    const routine=intro?(style&&style!=='skip'?arrival(style,window):null):flourish(own,fe.near)
    const bounce=intro?routine?.bounce??bounds(window,(rush?2:4)+(leading?0:1),rush?1.12:.88):
      lost?bounds((p-.22)/.78,5,.52):
      fe.jump?fe.jump:
      planted?bounds(0):
      own.move===5?bounds(q,2,.74):
      bounds(0)
    const local=bounce.travel
    const run=lost?local*(.3+.7*local):0
    const sideStep=orbit.drive*fade*(1-.7*fe.near)*(1-.86*hitPose.shock)
    const phase=lost?Math.max(0,(p-.22)/.78)*10*pi:intro?local*pi*(rush?4:6):play*2*pi+i*.71
    const respond=respondScale*(other.flinch*(1-.46*beat.rigid)+.36*self.counter)
    const start=3.72-(leading?.15:0)
    const brake=intro?.055*sin(local*pi*2):0
    const calling=hitPose.carry?own.reaction.from:own
    const voiceStep=calling.move===1&&!own.encounter?.quiet
      ? .035*sin(calling.seconds*3+dir)*sin(calling.progress*pi)*(hitPose.carry||1):0
    const range=intro?mix(start,1.72,local)+brake:
      ready?spacing+voiceStep+.36*brace-.30*self.surge+.126*beat.wind+.42*respond:idle
    const close=fe.near*(.39+.11*(own.motion?.lean??1))-fe.back+self.follow*.184+respondScale*other.follow*.046
    // Stagger the hind feet, then yield to the opposite cat's kick.
    const kick=kicks+i*.5
    const recoil=grappleBeat(kick+.5)*curl
    const distance=mix(range-close,.57+.102*recoil,contact)+run*Math.max(13,aspect*5)
    const yaw=axis+spin
    const lateral=dir*(routine?.lane||0)+hop*.24+dir*(intro?.12:.035)*bounce.lean-
      dir*(fe.lane*.27*fe.near+.36*contact*(1-curl))+
      dir*mark*(.25*hitPose.peek+.18*hitPose.shock)
    const walk=lost?.61*flee:intro?.26*bounce.up:own.move===5?.33*pulse(q,.19,.34,.87,1):0
    return {
      axis,drift,routine,sideStep,sidePhase:orbit.step+i*1.16,hitPose,
      x:cx-dir*distance*cos(yaw)+lateral*sin(yaw),z:cz+dir*distance*sin(yaw)+lateral*cos(yaw),
      yaw:yaw-dir*pi*flee,flee,run,challenge:intro?curve(p/.23):Number(ready),walk:(routine?.walk??walk)+.29*fe.creep,step:(routine?.step??phase)+fe.step,bounce,
      still,quiet:!!own.encounter?.quiet||stare,
      interrupted:own.reaction?.from,clock:still?own.clock-own.seconds+(stare?0:.74):own.clock,clipTime:own.elapsed,clipLength:own.clip?.duration,
      near:fe.near,lane:fe.lane,chatter:own.chatter,warble:own.warble,flinch:fe.flinch,tick:fe.tick,
      prep:intro?(routine?0:sin(curve(p/.42)*pi)):brace,react:Math.max(fe.flinch,respond),
      press:self.press+respondScale*.34*other.press,follow:self.follow,
      rush:self.surge+respondScale*other.counter,brace,
      impact:final?pulse(clash,hit-.014,hit+.02,hit+.06,hit+.16):strongest('impact'),
      startled:respondScale*other.impact,pressure:play/10,
      act:own.move??-1,p:still?0:q,motion:own.motion,clash:contact,roll,curl,kick,recoil,
      onset:own.onset,offset:own.offset,seconds:still?0:own.seconds,level:active?own.level:(a?.level||0),
      zoom:intro?approach:ready?1:0
    }
  })
}
