import {dist} from './rules'

// Flood from live roots, not through cliffs. Cache by source position and
// growth stage rather than by tick; seeking backwards also rebuilds the field.
const cache=new WeakMap()
export function spreadRadius(s,b){
 if(b.kind==='base')return b.rootAt==null?16:Math.min(16,4+Math.floor((s.now-b.rootAt)/2))
 return Math.min(11,2+Math.floor((s.now-b.start)/1.5))
}
export function creepField(s){
 const g=s.game,roots=[],prev=cache.get(s)
 if(prev&&prev.step===g.step&&prev.epoch===g.epoch&&prev.buildings===s.buildings)return prev
 for(const b of s.buildings){
   if(b.dead||!b.done)continue
   if(b.kind==='base'||b.kind==='tumor')roots.push([b.x,b.y,spreadRadius(s,b)])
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
 if(s.game.strategic&&(p.x<0||p.x>=180||p.y<0||p.y>=116))return false
 return !!creepField(s).cells[Math.floor(p.x)+Math.floor(p.y)*180]
}
// Both sides in a mirror can use the same living ground. Ownership still
// controls vision, propagation and which player can see each buried tumor.
export function covered(g,p){
 return g.sides.some(s=>s.race==='Z'&&rooted(s,p))
}
// Leave a hatchery footprint plus tumor radius at *every* future
// expansion, as well as the two gas footprints. The carpet may still cover it.
export function reservedForMining(g,p){
 return g.sites.some(v=>{
   const dx=Math.abs(v.x-p.x),dy=Math.abs(v.y-p.y)
   return dx<3.1&&dy<3.1||dx<1.6&&Math.abs(dy-8)<1.6
 })
}
export function seedTumor(s,p){
 const site=[...s.game.sites].sort((a,b)=>dist(a,p)-dist(b,p))[0]
 const b=s.newBuilding('tumor',site.id,true,p)
 Object.assign(b,{buried:!s.game.strategic,r:.52,spreadAt:s.now+15})
 if(s.game.strategic)b.sproutUntil=s.now+7
 s.game.record('creep',s.id,b.id,p.x,p.y)
}
export function grow(s){
 if(s.race!=='Z')return
 const nodes=s.buildings.filter(b=>b.kind==='tumor'&&!b.dead)
 if(s.game.strategic)for(const b of nodes)if(b.sproutUntil<=s.now)b.buried=true
 if(nodes.length>=(s.game.strategic?34:22))return
 for(const b of nodes){
   if(b.spreadAt>s.now||b.spent)continue
   // Bud once towards a free edge, preferring routes to mid-map.
   const d=s.direction
   const offsets=[[9,-4],[9,0],[8,-6],[8,6],[5,-8],[2,-9],[5,8],[-3,-9]]
   let best=null,score=-Infinity
   for(const [dx,dy] of offsets){
     const p={x:b.x+d*dx,y:b.y+d*dy}
     if(p.x<3||p.y<3||p.x>177||p.y>113||(p.x-90)*d>7||!rooted(s,p))continue
     if(reservedForMining(s.game,p))continue
     if(s.buildings.some(v=>dist(v,p)<(v.kind==='tumor'?7:v.r+1)))continue
     if(s.bases.some(v=>dist(v,p)<12))continue
     // Fill the uncovered approaches to the centre and nearby expansions.
     // A second strand should fan out rather than duplicate the first.
     let fresh=0
     for(const [i,j] of offsets)if(p.y+j*d>0&&p.y+j*d<116&&!s.game.blocked(p.x+i*d,p.y+j*d)&&
       !rooted(s,{x:p.x+i*d,y:p.y+j*d}))fresh++
     const utility=dx+fresh*2-Math.abs(p.y-58)*.12
     if(utility>score){score=utility;best=p}
   }
   if(best){b.spent=true;seedTumor(s,best);if(!s.game.strategic)return;continue}
   b.spreadAt=s.now+10
 }
}
