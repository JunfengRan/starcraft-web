import {dist,clamp,D} from './rules'
import {macroCast} from './macro'
import {creepField,rooted,reservedForMining} from './creep'

// Watch the two drop approaches, then the edge of friendly creep. Overlords
// are vision posts, not the scouting party that crosses the map.
export function watchRoutes(g,s){
 if(s.race!=='Z'||!s.bases.length)return
 const d=s.direction,home=s.home,army=s.army
 const caps=army.filter(u=>u.kind==='cap'&&!u.carry?.length)
 if(g.time%5===0){
   const posts=[{x:home.x-9*d,y:home.y-16*d},{x:home.x+17*d,y:home.y+11*d}]
   for(const i of creepField(s).tiles){
     const x=i%180+.5,y=Math.floor(i/180)+.5
     if((x-90)*d>-12||!s.bases.some(b=>dist(b,{x,y})<32))continue
     if(!creepField(s).cells[i+d]&&posts.every(p=>dist(p,{x,y})>15))posts.push({x,y})
   }
   const threats=g.view(s).filter(o=>D[o.kind]?.aa||['turret','spore','gun'].includes(o.kind))
   caps.forEach((u,i)=>{
     const p=posts[i]||s.bases[i%s.bases.length]
     const unsafe=threats.some(o=>dist(o,p)<15||dist(o,u)<11)
     const aim=unsafe?home:{x:clamp(p.x,3,177),y:clamp(p.y,3,113)}
     if(dist(u,aim)>2&&(!u.dest||dist(u.dest,aim)>2))g.assign([u],'move',aim)
   })
 }
 // Keep a local queen at every mineral line before committing a transport.
 if(!/女王狗|女王一波|虫后一波/.test(s.route.name)||g.time<125)return
 const queens=army.filter(u=>u.kind==='queen'&&!u.guard&&!u.expedition)
 if(queens.length<=s.bases.length){
   if(!s.active('queen').length&&s.workers>=22)s.order('queen',1,false)
   return
 }
 if(!s.count('lair',true)){s.order('lair',1,false);return}
 const ship=army.find(u=>u.kind==='transportCap'&&u.order!=='drop')
 if(!ship){
   if(!s.active('transportCap').length&&!s.total.some(u=>u.kind==='transportCap'))s.order('transportCap',1,false)
   return
 }
 const q=queens.find(u=>queens.some(v=>v!==u&&dist(v,u)<12))
 if(!q)return
 if(dist(ship,q)>5){g.assign([ship],'move',q);return}
 const escort=army.filter(u=>u.kind==='mite'&&!u.guard&&dist(ship,u)<6).slice(0,6)
 ship.carry=[q,...escort]
 q.expedition=true
 for(const v of ship.carry)v.cargo=ship.id
 g.assign([ship],'drop',g.targetSite(1))
}

// Reserve the closest queens for larvae. Extra queens build a second strand
// along the natural and outer bases, stopping short of the enemy half.
export function creepPatrol(g,s,queens){
 const d=s.direction,nodes=s.buildings.filter(b=>b.kind==='tumor')
 const bases=s.bases.filter(b=>(b.x-90)*d<-15).slice(1)
 if(!bases.length)return
 for(const [i,u] of queens.entries()){
   if(u.guard||u.expedition)continue
   u.creepDuty=true
   const b=bases[i%bases.length]
   const threats=g.view(s).filter(o=>!o.mining&&!o.building&&D[o.kind].atk&&dist(o,b)<22&&rooted(s,o))
   if(threats.length){g.assign([u],'attack',threats[0]);continue}
   const edge=[14,11,8,5].flatMap(x=>[0,-6,6,-10,10].map(y=>({x:b.x+d*x,y:b.y+d*y})))
   const point=edge.find(p=>rooted(s,p)&&!reservedForMining(g,p)&&s.buildings.every(v=>dist(v,p)>(v.kind==='tumor'?7:v.r+1)))
   if(point&&nodes.length<32&&u.energy>=25&&dist(u,point)<=10){
     if(!macroCast(s,'creep',point,[u.id]))g.record('queenSpread',s.id,u.id)
   }else{
     const post=point||{x:b.x+7*d,y:b.y}
     if(dist(u,post)>5)g.assign([u],'move',post)
   }
 }
}
