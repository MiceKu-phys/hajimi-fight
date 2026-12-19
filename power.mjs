// Temporary scoring for the local demo. No audio, rendering or scheduling here.
// Times are cumulative scene seconds. A replay or speed change cannot add points.
export const rates={solo:30,duet:30,hiss:15,breakHowl:40,reflect:40,interrupt:0}
export function winnerOf(scores,first){
  return scores[0]===scores[1]?first:Number(scores[1]>scores[0])
}

export const count = cat => cat.ratedPaws??cat.paws.filter(Boolean).length
const confidence=n=>Math.min(1,Math.max(0,(n-.35)/.95))
export function recognition(result){
  const pts=result.points
  const visible=p=>p&&p.x>0&&p.x<1&&p.y>0&&p.y<1?confidence(p.score):0
  return {face:result.face?pts.slice(0,3).reduce((n,p)=>n+visible(p),0)/3:0,
    body:(visible(pts[3])+visible(pts[4]))/2}
}
export function power(cat){
  // Older local saves have no landmark confidences.
  const {face,body}=cat.recognition??(cat.index!=null?{face:1,body:1}:{face:.5,body:.5})
  return 500+20*count(cat)+Math.round(48*face+24*body+.04*(cat.stripe+cat.sharp))
}
