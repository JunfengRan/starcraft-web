import {D,dist,clamp} from './rules'
import {weapon,cast} from './tactics'

// Compare effective firepower against the targets each side can actually hit.
function strength(s,team,targets){
 const ground=targets.some(u=>!u.air),air=targets.some(u=>u.air)
 let total=0
 for(const u of team){
   if(u.mining||u.scout||u.kind==='worker')continue
   const d=weapon(s,u)
   if(!d?.atk||!(ground&&!d.onlyAir||air&&d.aa))continue
   const hp=u.hp+(u.shield||0)
   const dps=d.atk*(d.hits||1)/d.reload
   total+=Math.sqrt(hp*dps)*(1+Math.min(10,d.range)*.04)*(d.aoe?1.32:1)
 }
 return total
}
export function disengage(g,s,army,foes,front){
 if(s.bases.some(b=>dist(b,front)<19))return false
 const group=army.filter(u=>!u.guard&&!u.carry?.length&&u.kind!=='queen')
 if(!group.length)return false
 const own=strength(s,group,foes),enemy=strength(g.sides[1-s.id],foes,group)
 if(enemy<=own*1.23||enemy===0)return false
 const safe=s.bases.reduce((b,x)=>dist(x,front)<dist(b,front)?x:b,s.home)
 for(const u of group){
   if(u.mode&&['mine','lurker','tank','liberator'].includes(u.kind)){
     const k={tank:'siege',mine:'mine',lurker:'burrow',liberator:'zone'}[u.kind]
     if(!cast(g,s,[u],k,u))continue
   }
   const f=Math.min(.8,21/Math.max(1,dist(u,safe)))
   const p={x:u.x+f*(safe.x-u.x),y:u.y+f*(safe.y-u.y)}
   g.assign([u],'move',g.blocked(p.x,p.y)?safe:p)
   u.withdraw=g.time+9
   u.patrol=false
 }
 g.record('withdraw',s.id,group.length,Math.round(own),Math.round(enemy))
 return true
}

// Pace ground waves independently by lane and destination. Ignore isolated
// stragglers, sieged units and local firefights so one obstruction cannot halt a wave.
export function regroup(g,s){
 const formations=new Map()
 for(const u of s.army){
   u.pace=1
   if(u.withdraw<=g.time)delete u.withdraw
   if(!u.dest||u.air||u.guard||u.mode||u.withdraw||!['attack','raid','kite','push'].includes(u.order))continue
   const key=[u.lane,u.dest.x,u.dest.y].join('/')
   if(!formations.has(key))formations.set(key,[])
   formations.get(key).push({u,remaining:dist(u,u.dest)})
 }
 for(const line of formations.values()){
   if(line.length<2)continue
   line.sort((a,b)=>a.remaining-b.remaining)
   const back=line[Math.floor(line.length*.7)].remaining
   for(const {u,remaining} of line){
     const gap=back-remaining
     if(gap>4&&gap<27&&remaining>6)u.pace=clamp(1-(gap-4)/5,0,1)
   }
 }
}

// One batch per five ticks across ALL fronts. Choose the group most exposed
// to melee contact. A batch pays for a short step, not continuous backpedalling.
export function microStep(g,s,foes){
 if(g.step%5||!foes.length||s.lastKite>g.step-5)return
 const visible=new Map<number,any>(foes.map(o=>[o.id,o]))
 const choices=[]
 for(const u of s.units){
   if(u.dead||u.cargo||u.mode||u.cd<g.time+.1||u.withdraw>g.time||
     !(u.order==='kite'||u.attackIntent==='retreat'))continue
   const v=visible.get(u.aggro)
   if(!v||v.dead||v.building)continue
   const reach=D[u.kind].range,gap=dist(u,v)-u.r-v.r
   if(reach<3||gap>reach)continue
   const risk=reach-gap+(1-u.hp/u.max)*3+(D[v.kind].range<=2?2:0)
   choices.push({u,risk})
 }
 if(!choices.length)return
 const lead=choices.sort((a,b)=>b.risk-a.risk)[0].u
 const group=choices.filter(x=>dist(x.u,lead)<12)
 for(const {u} of group)u.kiteUntil=g.step+2
 s.lastKite=g.step
 g.record('kite',s.id,group.length,lead.x,lead.y)
}
