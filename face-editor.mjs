import {clamp} from './photos.mjs'
import {defaults,solveFace,renderFace,portraitCrop} from './alignment.mjs'

export const finePanel=`
<div id="finePanel" hidden>
  <div class="fineTop"><b>五官校准</b><span>脸框已锁定</span><button id="undoPoint">撤销</button></div>
  <div id="faceBoard">
    <canvas id="facePaper"></canvas>
    <canvas id="loupe" width="180" height="180"></canvas>
    <canvas id="levelFace" width="192" height="192" aria-label="摆正后的脸"></canvas>
    <i data-pin="0"></i><i data-pin="1"></i><i data-pin="2"></i>
  </div>
  <div class="fineRow" id="pinTabs"><button>左眼</button><button>右眼</button><button>鼻尖</button></div>
  <div class="fineRow" id="nudge"><button aria-label="左移">←</button><button aria-label="上移">↑</button><button aria-label="下移">↓</button><button aria-label="右移">→</button></div>
  <div class="fineRow"><button id="reflect">一键对称</button><button id="swapHalf" hidden>换另一侧</button><button id="deepSide" hidden>纯侧脸</button></div>
  <p id="fineHint" aria-live="polite"></p>
  <div class="fineRow"><button id="discardPins">取消</button><button class="gold" id="applyPins">应用校准</button></div>
</div>`

// Work in a private draft. Nothing touches the crop, the model or the score
// until Apply. Reopen the unmodified source, never rewarp an earlier output.
export function faceEditor(root,commit){
  const $=id=>root.querySelector('#'+id)
  const board=$('faceBoard'),paper=$('facePaper'),zoom=$('loupe'),result=$('levelFace')
  const pins=[...board.querySelectorAll('[data-pin]')],tabs=[...$('pinTabs').children]
  let state,box,img,active,drag,history,plan,frame
  function record(){
    if(history.length>=32)history.shift()
    history.push({state,active})
  }
  function paint(){
    const {points,side}=state
    points.forEach(([x,y],i)=>{
      const el=pins[i]
      el.hidden=tabs[i].hidden=side!==0&&i===(side<0?1:0)
      tabs[i].setAttribute('aria-pressed',active===i)
      el.classList.toggle('current',active===i)
      Object.assign(el.style,{left:x*100+'%',top:y*100+'%'})
    })
    const [u,v]=points[active]
    const g=zoom.getContext('2d')
    g.fillStyle='#252130';g.fillRect(0,0,180,180)
    g.drawImage(paper,(u-.1)*paper.width,(v-.1)*paper.height,.2*paper.width,.2*paper.height,0,0,180,180)
    g.beginPath()
    for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){
      g.moveTo(90+7*x,90+7*y);g.lineTo(90+27*x,90+27*y)
    }
    g.strokeStyle='#151527';g.lineWidth=5;g.stroke()
    g.strokeStyle='#ffdc38';g.lineWidth=2.5;g.stroke()
    board.classList.toggle('low',v<.34)
    plan=solveFace(box,state)
    $('applyPins').disabled=!plan
    $('undoPoint').disabled=!history.length
    $('reflect').textContent=side?'取消对称':'一键对称'
    $('reflect').setAttribute('aria-pressed',!!side)
    $('swapHalf').hidden=$('deepSide').hidden=!side
    $('deepSide').setAttribute('aria-pressed',!!state.profile)
    $('fineHint').textContent=!plan?'请检查眼睛与鼻尖的位置。只看清一只眼时可选对称。':
      side?'取画面'+(side<0?'左':'右')+'侧。只需对准看得清的眼睛和鼻尖。':'按画面左右拖动圆点，方向键微调。只看清一只眼时选它再点对称。'
    cancelAnimationFrame(frame)
    result.hidden=!plan
    if(plan)frame=requestAnimationFrame(()=>{
      result.getContext('2d').drawImage(renderFace(img,plan).portrait,0,0,192,192)
    })
  }
  function move(x,y){
    const points=state.points.slice()
    points[active]=[clamp(x,.01,.99),clamp(y,.01,.99)]
    state={...state,points}
    paint()
  }
  board.onpointerdown=e=>{
    if(drag||e.button!==0||!e.target.matches('[data-pin]'))return
    active=+e.target.dataset.pin
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,point:state.points[active]}
    board.setPointerCapture(e.pointerId)
    paint()
  }
  board.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moving){
      if(Math.hypot(dx,dy)<3)return
      record();drag.moving=true
    }
    const r=board.getBoundingClientRect()
    move(drag.point[0]+dx/r.width,drag.point[1]+dy/r.height)
  }
  board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{
    if(e.pointerId===drag?.id)drag=null
  }
  tabs.forEach((button,i)=>button.onclick=()=>{active=i;paint()})
  const steps=[[-1,0],[0,-1],[0,1],[1,0]]
  ;[...$('nudge').children].forEach((button,i)=>button.onclick=()=>{
    record()
    const [x,y]=state.points[active],[dx,dy]=steps[i]
    move(x+dx/400,y+dy/400)
  })
  $('undoPoint').onclick=()=>{if(history.length){({state,active}=history.pop());paint()}}
  function choose(side){
    record()
    state={...state,side,sourceSide:side||state.side}
    if(side)active=side<0?0:1
    paint()
  }
  $('reflect').onclick=()=>choose(state.side?0:active===1?1:active===0?-1:state.points[2][0]>.5?-1:1)
  $('deepSide').onclick=()=>{record();state={...state,profile:!state.profile};paint()}
  $('swapHalf').onclick=()=>choose(-state.side)
  function close(value){
    cancelAnimationFrame(frame);root.hidden=true;drag=null;commit(value)
  }
  $('discardPins').onclick=()=>close(null)
  $('applyPins').onclick=()=>{if(plan)close(state)}
  return (photo,head,initial)=>{
    img=photo;box=head;history=[];drag=null
    state=initial||{points:defaults,side:0}
    active=state.side>0?1:0
    const crop=portraitCrop(img,box)
    paper.width=paper.height=crop.width
    paper.getContext('2d').drawImage(crop,0,0)
    root.hidden=false
    paint()
  }
}
