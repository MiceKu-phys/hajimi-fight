// Stable IDs are stored in the local collection. Presets and old saves have none.
export const perks={
  loud:['大嗓门','solo',1], echo:['回音壁','duet',1], glare:['瞪谁谁怂','interrupt',2],
  lung:['铁肺','solo',2], chorus:['对唱王','duet',2], quick:['先下爪','interrupt',4],
  roar:['狮子吼','solo',3], tenor:['高音怪','duet',3], boss:['街头霸王','interrupt',6]
}
export function drawPerks(key,{ratedPaws,recognition:{face,body}}){
  const slots=1+Number(face>.25)+Number(body>.35)+Number(ratedPaws>=2)+Number(ratedPaws===4)
  const pool=Object.keys(perks),out=[]
  let seed=parseInt(key.slice(0,8),16)
  while(out.length<slots){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const weights=pool.map(id=>[6,3,1][Math.ceil(perks[id][2]/(perks[id][1]==='interrupt'?2:1))-1])
    let roll=seed/4294967296*weights.reduce((a,b)=>a+b)
    const i=weights.findIndex(w=>(roll-=w)<0)
    out.push(...pool.splice(i,1))
  }
  return out
}
export function withPerks(cat,rates){
  const adjusted={...rates}
  for(const id of new Set(cat.perks||[])){
    if(!Object.hasOwn(perks,id))continue
    const [,stat,value]=perks[id]
    adjusted[stat]+=value
  }
  return adjusted
}
export function perkLabels(cat){
  return (cat.perks||[]).filter(id=>Object.hasOwn(perks,id)).map(id=>{
    const [name,stat,value]=perks[id],label={solo:'独吼每秒',duet:'老吴对吼每秒',interrupt:'克制每次'}[stat]
    return '<span class="tier'+(stat==='interrupt'?value/2:value)+'">'+name+' · '+label+' +'+value+'</span>'
  }).join('')
}
export async function fingerprint(file){
  const bytes=new Uint8Array(await file.arrayBuffer())
  let a=2166136261,b=0
  for(const n of bytes){a=Math.imul(a^n,16777619);b=Math.imul(b+n,65599)}
  return [a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('')
}
