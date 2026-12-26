import {D,clamp,dist,value} from './rules'
import {weapon} from './tactics'

// Local threats share a reinforcement budget. Only visible enemies enter the
// calculation. A remembered rush may prompt production, never a blind recall.
const power=u=>Math.max(25,value(u.kind))*clamp(u.hp/u.max,.35,1)
const covers=(d,air)=>d?.atk&&(air?d.aa:!d.onlyAir)
export function defend(g,s,contacts){
 const t=g.time
 const threats=[]
 for(const o of contacts){
   if(o.mining||['cap','observer','overseer'].includes(o.kind))continue
   if(!s.buildings.some(b=>b.kind!=='tumor'&&!b.air&&dist(b,o)<(b.kind==='base'?26:17)))continue
   let zone=threats.find(z=>dist(o,z.target)<13&&!!o.air===z.air)
   if(!zone){
     zone={target:o,air:!!o.air,need:0,covered:0,team:[]}
     threats.push(zone)
   }
   // An empty transport warrants interception, not a full battle group.
   zone.need+=['lift','prism','worker'].includes(o.kind)?40:power(o)
 }
 const army=s.army.filter(u=>u.order!=='drop'&&!u.carry?.length)
 const reserved=new Set()
 if(threats.length){
   const pool=army.map(u=>({u,d:g.formation&&!u.mode&&['mine','lurker'].includes(u.kind)?D[u.kind]:weapon(s,u)})).filter(({d})=>d?.atk)
   const total=pool.reduce((a,{u})=>a+power(u),0)
   const demand=threats.reduce((a,z)=>a+z.need,0)
   const crisis=demand>=total*.75||s.bases.some(b=>b.hp<b.max*.33&&b.damageAt>t-4)
   // For small raids preserve ongoing attacks and drops. For a real siege
   // allow the whole army to return, if it can hit the attackers.
   let budget=crisis?Infinity:Math.max(2,Math.ceil(pool.length*clamp(demand/total*1.35,.2,.7)))
   for(const z of threats){
     z.need=z.need*1.18+20
     for(const b of s.buildings){
       const d=weapon(s,b)
       if(covers(d,z.air)&&dist(b,z.target)<=d.range+b.r)z.covered+=90
     }
     z.candidates=pool.filter(({u,d})=>covers(d,z.air)&&(!g.ops||u.kind!=='queen'||!u.expedition&&dist(u,z.target)<17)&&(!u.mode||dist(u,z.target)<=d.range+1))
       .map(({u,d})=>{
         const range=dist(u,z.target)
         const active=u.dest&&['attack','kite','push','raid','flank'].includes(u.order)
         const committed=active&&!u.guard&&range>24
         const returning=u.guard&&dist(z.target,u.guard)<14
         const split=g.formation&&!crisis&&u.column&&['tank','spire','lurker'].includes(u.kind)&&range>16
         const score=(split?40:0)+range/Math.max(1,d.speed||0)+(committed?12:0)-(returning?3:0)
         return {u,score}
       }).sort((a,b)=>a.score-b.score)
   }
   // Allocate one at a time to the least covered line so a second drop
   // isn't starved by the first. Never count a dual-purpose unit twice.
   while(budget>0){
     const z=threats.filter(v=>v.covered<v.need&&v.candidates.length)
       .sort((a,b)=>a.covered/a.need-b.covered/b.need||b.need-a.need)[0]
     if(!z)break
     const {u}=z.candidates.shift()
     if(reserved.has(u))continue
     reserved.add(u);budget--
     z.covered+=power(u)
     if(!u.guard)u.guard={order:u.order,dest:u.dest,lane:u.lane}
     Object.assign(u.guard,{x:z.target.x,y:z.target.y,until:t+4})
     if(!u.mode&&(!u.dest||dist(u.dest,z.target)>4))z.team.push(u)
   }
   for(const z of threats)if(z.team.length){
     g.assign(z.team,'attack',z.target)
     g.record('reinforce',s.id,z.team.length,pool.length,z.target.x,z.target.y,crisis)
   }
 }
 for(const u of army){
   if(!u.guard||reserved.has(u))continue
   const {order,dest,lane,until}=u.guard
   if(until>t&&!threats.length)continue
   delete u.guard
   if(!u.mode)g.assign([u],dest?order:'hold',dest,lane>=0&&s.direction<0?2-lane:lane)
 }
}
