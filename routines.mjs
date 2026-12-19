// Pure cosmetic tracks. The seed is read once and never advances the battle RNG.
export const entries={thunder:'雷霆大跳',crawl:'匍匐前进',twitch:'抽筋入场',crab:'螃蟹横跳',brake:'急刹漂移',skip:'碎跳试探'}
export function entrances(game){
  const choices=Object.keys(entries)
  return game.traits.map(({arch,stride,focus},i)=>{
    const salt=Math.round(arch*113+stride*71+focus*97)
    let n=game.seed^Math.imul(salt+31*i,0x9e3779b1)
    n=Math.imul(n^(n>>>16),0x7feb352d)
    return choices.splice(((n^(n>>>15))>>>0)%choices.length,1)[0]
  })
}
const {sin,cos,PI}=Math
const unit=x=>Math.max(0,Math.min(1,x))
const smooth=x=>x*x*(3-2*x)
const ramp=(x,a,b)=>smooth(unit((x-a)/(b-a)))
const pulse=(x,a,b,c,d)=>ramp(x,a,b)*(1-ramp(x,c,d))
const arc=t=>4*unit(t)*(1-unit(t))

// Directional offsets are relative to the nose. The scene mirrors these
// tracks for the other cat before applying its gaze and head clearance.
export function arrival(style,time){
  const p=unit(time),hold=pulse(p,0,.16,.79,1)
  const b={travel:ramp(p,.12,.9),up:0,load:0,lag:0,pitch:0,lean:0}
  const r={style,bounce:b}
  if(style==='thunder'){
    const u=unit((p-.24)/.47),air=arc(u),land=pulse(p,.67,.742,.76,.91)
    b.travel=.93*smooth(u)+.07*ramp(p,.71,.85)
    b.up=2.93*air+.25*arc((p-.81)/.13)
    b.load=1.7*pulse(p,.01,.14,.21,.26)+1.6*land
    b.pitch=1.75*air*(2*u-1)
    r.stretch=air;r.nod=.32*land-.24*air;r.arch=.48*land
    r.dust=unit((p-.71)/.26)
  }else if(style==='crawl'){
    const gait=6*PI*b.travel
    r.low=hold*(.46+.045*cos(2*gait))
    r.turn=.10*hold*sin(gait);r.nod=.12*hold
    r.reach=.16*hold;r.step=gait;r.walk=.56*hold
    r.sway=.09*sin(gait)*hold
  }else if(style==='twitch'){
    // Three short spasms with a motionless beat between each one.
    const times=[[.06,.245],[.35,.51],[.63,.88]]
    for(const [i,[a,z]] of times.entries()){
      const u=unit((p-a)/(z-a)),kick=arc(u),shake=kick*sin(u*PI*4)
      b.travel=(i?b.travel:0)+smooth(u)*[.28,.21,.51][i]
      b.up+=kick*(i===2?1.28:.61)
      b.lean+=shake
      r.twitch=(r.twitch||0)+shake
      r.bank=(r.bank||0)+kick*(i%2?-.31:.31)
    }
    r.tilt=.72*r.twitch;r.nod=.33*r.twitch
    r.paw=.58*b.up;r.arch=.67*b.up;r.tail=r.twitch
  }else if(style==='crab'){
    const t=unit((p-.07)/.84)*3,j=Math.min(2,Math.floor(t)),u=unit((t-j-.16)/.65)
    b.up=1.07*arc(u);b.travel=(j+smooth(u))/3
    r.turn=.94*hold;r.arch=1.08*hold;r.low=.11*hold
    r.lane=.49*hold*sin(b.travel*3*PI);r.tilt=.38*hold
    r.spread=.21*hold;r.tail=.86*hold
  }else if(style==='brake'){
    const skid=pulse(p,.44,.62,.7,.94)
    b.travel=1.26*ramp(p,0,.63)-.26*ramp(p,.68,.97)
    r.walk=1.08*pulse(p,.01,.1,.37,.53);r.step=p*PI*14
    r.low=.33*skid;r.turn=-.91*skid;r.lane=.44*skid
    r.nod=-.41*skid;r.bank=.24*skid;r.reach=.31*skid
    r.dust=unit((p-.48)/.38)
  }
  return r
}

// Derive the flourish from the recorded motion rather than rolling dice
// during render. A stopped call loses its flourish immediately.
export function flourish(actor,near){
  const {progress:p=0,move,motion,seconds:t=0}=actor
  if(!motion||actor.reaction||actor.encounter?.quiet||![0,1,3].includes(move))return null
  const style=motion.twist<-.108?0:motion.twist>.108?2:1
  const on=actor.onset??.2,off=actor.offset??.82
  const hold=pulse(p,0,on,off,1),space=1-.82*near
  const r={}
  if(move===0){
    const strike=pulse(p,on-.035,on+.06,on+.108,on+.245)+.79*pulse(p,.55,.63,.67,.82)
    if(style===0){r.paw=.78*strike;r.swat=.48*strike;r.bank=-.19*strike}
    if(style===1){r.turn=.55*hold*space;r.spread=.17*hold;r.arch=.18*hold;r.tail=.8*hold}
    if(style===2){r.low=.27*hold;r.reach=.27*strike*space;r.nod=.29*hold-.56*strike;r.tilt=-.32*strike}
  }else if(move===1){
    const phrase=pulse(p,.03,.14,.21,.31)+pulse(p,.55,.64,.73,.87)
    if(style===0){r.rise=.36*phrase;r.nod=-.54*phrase;r.paw=.32*phrase;r.tilt=.22*phrase}
    if(style===1){r.low=.35*phrase;r.reach=.26*space*phrase;r.turn=.28*phrase;r.arch=.21*phrase}
    if(style===2){r.tilt=-.73*phrase;r.sway=.18*phrase;r.turn=-.42*phrase*space;r.bank=.19*phrase}
  }else{
    const beat=hold*Math.max(0,sin(t*12))
    if(style===0){r.paw=.69*hold;r.swat=.45*hold;r.tilt=.38*hold;r.nod=.21*beat}
    if(style===1){r.low=.26*hold;r.nod=.34*beat;r.arch=.23*beat;r.spread=.14*hold}
    if(style===2){r.turn=.3*hold;r.tilt=.59*hold*sin(t*5);r.sway=.12*hold*sin(t*5);r.tail=-.45*hold}
  }
  return r
}
