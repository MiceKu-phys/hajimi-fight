import {cooldown,moves} from './rules.mjs'


const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const label=move=>move===3?'嚼糖':moves[move][1]
const position=(el,x,y)=>{el.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'}

// Project the voice above the speaking shoulder. Keep a clear space
// between the two phrases for the counter, including on portrait screens.
export function layout(points,w,h,reversed){
  const size=clamp(Math.min(w*.093,h*.075),32,68)
  const width=Math.min(w*.412,h*.415,w*.26+70,420)
  const edge=size*.78+5,top=(h<580 ? .16 : .21)*h
  const markers=points.map(({body,head},i)=>{
    const side=i===Number(reversed)?-1:1
    const desired=body.x*.64+head.x*.36+side*width*.33
    const limit=w*.5+side*width*.54
    const x=clamp(side<0?Math.min(limit,desired):Math.max(limit,desired),width*.53,w-width*.53)
    const y=Math.min(body.y-body.unit,head.y-head.unit*.85)-width*.21
    const above=clamp(y,top+width*.30,h-width*.3)
    // When viewing along the line of confrontation there is more empty
    // space to either side than above the far cat.
    const endOn=1-clamp(Math.abs(points[0].body.x-points[1].body.x)/(body.unit*2.7),0,1)
    const lateral=clamp(body.x+side*(body.unit+width*.58),width*.53,w-width*.53)
    return {x:x+(lateral-x)*endOn,y:above+(body.y-above)*endOn*.68,
      dotsX:clamp(head.x,edge,w-edge),
      dotsY:clamp(head.y-.9*head.unit-.54*size,top+size*.27,h-size)}
  })
  const [{head:a,body:left},{head:b,body:right}]=points
  // Use the body axis for direction even when the faces pass one another.
  const angle=Math.atan2(right.y-left.y,right.x-left.x)
  const gap=Math.hypot(a.x-b.x,a.y-b.y)
  const unit=(a.unit+b.unit)/2
  const clearance=clamp((unit*1.42+size*2.44-gap)/(unit+size),0,1)
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2
  const shift=clearance*(unit*.74+size)
  const vertical=Math.abs(Math.sin(angle))
  const burstX=x+shift*vertical
  const burstY=y-shift*(1-vertical)-size*.56
  return {size,width,markers,angle,x:clamp(burstX,size*1.3,w-size*1.3),
    y:clamp(burstY,top+size*.72,h-size)}
}

// Lettering is vector artwork, so even a short loud accent can expand
// beyond the normal line height without blurring the Chinese characters.
function lettering(move,i){
  const word=move===0?'哈':move===2?'喵！':'嚼嚼…'
  const ink=i?'#154478':'#642609'
  const colors=i?['#fbffff','#a6f6ff','#38baff']:['#fffde8','#ffe863','#ff9815']
  const text=(x,y,font,str,rotate=0)=>'<text x="'+x+'" y="'+y+'" font-size="'+font+
    '" transform="rotate('+rotate+' '+x+' '+y+')">'+str+'</text>'
  const art=move===0?
    text(34,117,116,word)+'<path d="M144 60 274 64 266 73 147 80Z M297 15 332 12 303 79 281 83Z M276 95 302 91 297 115 269 119Z"/>':
    move===1?text(27,91,68,'老',-8)+text(96,81,83,'吴',5)+text(192,90,57,'老',-7)+text(251,90,72,'吴',5):
    text(55,111,93,word)
  const id='voice'+i
  return '<svg viewBox="0 0 360 150" aria-hidden="true"><defs><linearGradient id="'+id+'" x2="0" y2="1">'+
    colors.map((c,n)=>'<stop offset="'+(.5*n)+'" stop-color="'+c+'"/>').join('')+
    '</linearGradient><g id="'+id+'art" transform="translate(11 0) skewX(-9)">'+art+'</g></defs>'+
    (move===0?'<path fill="var(--flare)" d="M46 36 4 11 32 48ZM27 63 0 59 24 78ZM172 47 258 24 203 48ZM164 95 255 87 232 102Z M319 91 357 73 319 108Z"/>':'')+
    '<g stroke-linejoin="round"><use href="#'+id+'art" y="5" stroke="white" stroke-width="16"/>'+
    '<use href="#'+id+'art" y="5" stroke="'+ink+'" stroke-width="10"/>'+
    '<use href="#'+id+'art" fill="url(#'+id+')" stroke="'+ink+'" stroke-width="8" paint-order="stroke fill"/>'+
    '<use href="#'+id+'art" fill="url(#'+id+')" stroke="url(#'+id+')" stroke-width="2.4"/></g>'+
    (move===1?'<path class="wave"/><path class="crest"/>':'')+'</svg>'
}

export function waveform(wave,level){
  let path=''
  for(let j=0;j<37;j++){
    const x=18+j*9
    let amplitude=level
    if(wave){
      const t=wave.frame+j-18,n=Math.floor(t),f=t-n
      amplitude=(wave.env[n]||0)*(1-f)+(wave.env[n+1]||0)*f
    }
    const height=1+amplitude*22*Math.sin(Math.PI*j/36)
    path+='M'+x+' '+(122-height).toFixed(1)+'V'+(122+height).toFixed(1)
  }
  return path
}

function speak(el,a,i,m,side){
  const {move,clip,elapsed,level}=a
  el.hidden=(!clip&&!a.held)||move<0||move>3
  if(el.hidden)return
  if(el.dataset.move!==String(move)){
    el.dataset.move=move
    el.innerHTML=lettering(move,i)
    el.setAttribute('aria-label',label(move))
  }
  const t=a.held?.elapsed??elapsed,duration=a.held?.duration??clip.duration
  const attack=clamp(t/.09,0,1)
  const punch=Math.sin(attack*Math.PI*.5)
  const pop=Math.max(0,1-Math.abs(t-.11)/.13)
  const howl=move===1
  const gain=howl ? .89+.14*level+.065*(a.chatter||0):.94+.09*level
  const scale=(.54+.46*punch)*gain+pop*(howl ? .05 : .16)
  const tilt=side*(howl?5:7)
  const rise=(1-punch)*.13-.04*clamp(t/duration,0,1)-(howl ? .135 : 0)
  el.style.transform='translate3d('+m.x+'px,'+m.y+'px,0) translate(-50%,'+(-50+rise*100)+'%) rotate('+tilt+'deg) scale('+scale+')'
  el.style.opacity=clamp((duration-t)/.135,0,1)
  if(howl){
    const path=waveform(a.wave,level)
    el.querySelector('.wave').setAttribute('d',path)
    el.querySelector('.crest').setAttribute('d',path)
  }
}

export function arenaSignals(layer,banner){
  const skills=[...layer.querySelectorAll('.skill')]
  const dots=layer.querySelector('#dazed'),burst=layer.querySelector('#verdict')
  const arrow=burst.querySelector('svg')
  let reversed=false,lastHit=null
  function reset(){
    layer.hidden=true
    reversed=false
    lastHit=null
    banner.classList.remove('reverse')
  }
  function draw(points,actors,w,h){
    if(!w||!h)return
    if(layer.hidden)layer.hidden=false
    const span=points[0].body.x-points[1].body.x
    if(Math.abs(span)>.045*w&&reversed!==(span>0)){
      reversed=span>0
      banner.classList.toggle('reverse',reversed)
    }
    const {size,width,markers,angle,x,y}=layout(points,w,h,reversed)
    layer.style.setProperty('--badge',size+'px')
    layer.style.setProperty('--phrase',width+'px')
    const loser=actors.findIndex(a=>a.remaining>0)
    const reaction=actors[loser]?.reaction
    skills.forEach((el,i)=>speak(el,actors[i],i,markers[i],i===Number(reversed)?-1:1))
    dots.hidden=loser<0
    if(loser>=0){
      const m=markers[loser]
      dots.style.setProperty('--left',actors[loser].remaining/cooldown)
      position(dots,m.dotsX,m.dotsY)
    }
    // One brief impact per counter. Never replay the arrow on a speed or
    // camera change, or when the winner starts a new move during the lock.
    burst.hidden=!reaction||reaction.age>=2.15
    if(burst.hidden)return
    const {event,age}=reaction
    if(lastHit!==event){
      lastHit=event
      burst.dataset.team=event.win
      burst.setAttribute('aria-label',label(event.move)+'克制'+label(event.lost))
      burst.dataset.move=event.move
      burst.querySelector('b').textContent=event.move===3?'破防':event.move===1?'压制嚼糖':event.blocked?'压制':'打断'
      burst.querySelector('strong').textContent=event.text
    }
    const pop=age<.13 ? .55+.62*Math.sin(age/.13*Math.PI/2):1+.17*Math.max(0,1-(age-.13)/.17)
    burst.classList.toggle('vertical',Math.abs(Math.sin(angle))>.72)
    burst.classList.toggle('flip',x+Math.max(86,size*2.3)+size>w)
    arrow.style.transform='rotate('+(angle+event.win*Math.PI)+'rad) scale('+pop+')'
    burst.style.opacity=clamp((2.15-age)/.32,0,1)
    position(burst,x,y)
  }
  return {draw,reset}
}
