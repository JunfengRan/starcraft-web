import {dist} from './rules'

// Flood from live roots, not through cliffs. Cache by source position and
// growth stage rather than by tick; seeking backwards also rebuilds the field.
const cache=new WeakMap()
export function creepField(s){
 const g=s.game,roots=[],prev=cache.get(s)
 if(prev&&prev.step===g.step&&prev.epoch===g.epoch&&prev.buildings===s.buildings)return prev
 for(const b of s.buildings){
   if(b.dead||!b.done)continue
   if(b.kind==='base')roots.push([b.x,b.y,16])
   if(b.kind==='tumor')roots.push([b.x,b.y,Math.min(11,2+Math.floor((s.now-b.start)/1.5))])
 }
 for(const z of g.zones)if(z.owner===s.id&&z.type==='wither'&&z.until>s.now)
   roots.push([z.x,z.y,Math.ceil(z.r*(z.until-s.now)/12)])
 const key=roots.join(';')
 if(prev?.key===key){
   Object.assign(prev,{step:g.step,epoch:g.epoch,buildings:s.buildings})
   return prev
 }
 const cells=new Uint8Array(180*116),tiles=[]
 for(const [x,y,r] of roots){
   const start=Math.floor(y)*180+Math.floor(x)
   const queue=[start],seen=new Set(queue)
   for(let j=0;j<queue.length;j++){
     const i=queue[j],a=i%180,b=Math.floor(i/180)
     if(!cells[i]){cells[i]=1;tiles.push(i)}
     for(const n of [i-1,i+1,i-180,i+180]){
       if(seen.has(n)||n<0||n>=cells.length)continue
       seen.add(n)
       const X=n%180+.5,Y=Math.floor(n/180)+.5
       if(Math.abs(X-a)>2||(X-x)**2+(Y-y)**2>r*r||g.blocked(X,Y))continue
       queue.push(n)
     }
   }
 }
 const field={key,cells,tiles,step:g.step,epoch:g.epoch,buildings:s.buildings}
 cache.set(s,field)
 return field
}
export function rooted(s,p){
 return !!creepField(s).cells[Math.floor(p.x)+Math.floor(p.y)*180]
}
export function seedTumor(s,p){
 const site=[...s.game.sites].sort((a,b)=>dist(a,p)-dist(b,p))[0]
 const b=s.newBuilding('tumor',site.id,true,p)
 Object.assign(b,{buried:true,r:.52,spreadAt:s.now+15})
 s.game.record('creep',s.id,b.id,p.x,p.y)
}
export function grow(s){
 if(s.race!=='Z')return
 const nodes=s.buildings.filter(b=>b.kind==='tumor'&&!b.dead)
 if(nodes.length>=22)return
 for(const b of nodes){
   if(b.spreadAt>s.now||b.spent)continue
   // Bud once towards a free edge, preferring routes to mid-map.
   const d=s.direction
   const offsets=[[9,-4],[9,0],[8,-6],[8,6],[5,-8],[2,-9],[5,8],[-3,-9]]
   for(const [dx,dy] of offsets){
     const p={x:b.x+d*dx,y:b.y+d*dy}
     if(p.x<3||p.y<3||p.x>177||p.y>113||(p.x-90)*d>7||!rooted(s,p))continue
     if(s.buildings.some(v=>dist(v,p)<(v.kind==='tumor'?7:v.r+1)))continue
     if(s.bases.some(v=>dist(v,p)<12))continue
     b.spent=true;seedTumor(s,p);return
   }
   b.spreadAt=s.now+10
 }
}
