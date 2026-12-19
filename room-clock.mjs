// Shared time base for the authority and both players. All offsets in ms.
export const protocol='685f30a4749fb1b7fa27'
export const approachMs=game=>game.approach==='rush'?2160:3070
export const clashMs=catalog=>(.7+catalog.find(c=>c.type==='fight').duration)*1000
export const finishMs=1840,celebrateMs=750
export const totalMs=(game,catalog)=>Math.ceil(approachMs(game)+1000*game.duration+clashMs(catalog)+finishMs+celebrateMs)

// A late frame (including a tab returning from the background) must catch up.
// Each phase consumes its slice of one continuous, monotonic server timeline.
export function liveTimeline(start,now=()=>performance.now()){
  let cursor=start
  return (ms,draw)=>{
    const from=cursor
    cursor+=ms
    return new Promise((resolve,reject)=>{
      function tick(){
        try{
          const p=Math.min(1,Math.max(0,(now()-from)/ms))
          draw(p)
          if(p===1)resolve()
          else requestAnimationFrame(tick)
        }catch(error){reject(error)}
      }
      tick()
    })
  }
}
