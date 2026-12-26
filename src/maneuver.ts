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
 if(g.formation)rejoin(g,s)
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
   let back=line[Math.floor(line.length*.7)].remaining
   if(g.formation){
     const siege=line.filter(v=>heavy(v.u))
     if(siege.length){
       const tail=siege[Math.floor(siege.length*.75)].remaining
       // Let the screen lead by a few tiles, not an entire weapon range.
       if(tail-back<25)back=Math.max(back,tail)
       for(const v of siege)if(v.remaining+2<back)v.u.pace=.6
     }
   }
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

// Main columns keep one crossing and one objective. Only a nearby, mobile pair
// or larger group may peel off. Never select raiders by production order.
const mobile=['mite','buggy','reaper','adept','ray','bat','banshee','racer']
const heavy=u=>['tank','spire','lurker','thor','ultra'].includes(u.kind)
const groundFighter=u=>!u.air&&D[u.kind].atk&&!['mine','worker','queen'].includes(u.kind)
export function waveReady(g,army,ready,opening){
 const fresh=ready.filter(u=>!(u.raidUntil>g.time)&&!u.carry?.length&&!(u.fireMission>g.time))
 const fighters=fresh.filter(u=>D[u.kind].atk)
 if(fighters.length<(opening?3:5)&&g.time-g.lastWave<80)return []
 // When production has stalled for two minutes, the last light unit can
 // still search for an expansion. Never send a lone siege weapon.
 if(fighters.length<2&&!(g.time>=420&&fighters.length===1&&!heavy(fighters[0])&&
    !['mine','bomb'].includes(fighters[0].kind)&&
    army.filter(u=>D[u.kind].atk).length===1&&g.time-g.lastWave>=120))return []
 const s=g.ai
 const screen=fighters.filter(u=>groundFighter(u)&&!heavy(u)&&u.kind!=='bomb')
 if(fighters.some(u=>u.kind==='bomb')&&screen.length<3&&g.time-g.lastWave<90)return []
 if(s.counter?.banes&&s.bases.length>=2&&s.army.filter(groundFighter).length<14&&
   (s.bases.length<3||s.workers<45)&&opening?.reason!=='timing')return []
 if(g.view(s).filter(o=>!o.building&&!o.mining&&D[o.kind].atk&&s.bases.some(b=>dist(o,b)<36)).length>=4&&
   fighters.length<12)return []
 if(fighters.some(heavy)&&fighters.filter(groundFighter).length<3&&g.time-g.lastWave<80)return []
 return fresh
}
export function march(g,s,army,ready,goal,bases,slots){
 const t=g.time
 const previous=s.advance
 const active=previous&&previous.until>t&&army.some(u=>u.column&&u.dest&&dist(u,goal)>8)
 if(active)goal=previous.goal
 const lane=active?previous.lane:g.opt.map===1?2:1
 if(!active)s.advance={goal:{x:goal.x,y:goal.y},lane,until:t+70}
 const raiders=army.filter(u=>u.raidUntil>t)
 if(slots>1&&!raiders.length&&ready.length>=10){
   const pool=ready.filter(u=>mobile.includes(u.kind)&&!u.mode&&!u.column)
   const lead=pool[0]
   const party=pool.filter(u=>dist(u,lead)<13).slice(0,Math.min(4,Math.floor(ready.length*.2)))
   if(party.length>=2){
     const flank=bases.find(b=>dist(b,goal)>22)||g.targetSite(g.wave%2?3:1)
     g.assign(party,'raid',flank,lane===2?0:2)
     for(const u of party)u.raidUntil=t+40
     g.record('flankRaid',s.id,party.map(u=>u.kind))
   }
 }
 const line=army.filter(u=>!(u.raidUntil>t)&&!u.cargo&&!u.carry?.length&&u.order!=='drop'&&
   !(u.fireMission>t)&&(ready.includes(u)||u.column&&!active))
 for(const u of line)u.column=true
 g.assign(line,'attack',goal,lane)
 g.record('column',s.id,line.length,goal.x,goal.y)
}

// Once contact breaks, fold surviving raiders, reinforcements and immobile
// siege weapons back into the column. Let deployed units finish local fights.
function rejoin(g,s){
 const plan=s.advance
 if(!plan)return
 const {goal,lane}=plan
 const army=s.army.filter(u=>!u.guard&&!u.patrol&&!u.withdraw&&u.order!=='drop'&&!u.carry?.length&&
   !(u.fireMission>g.time)&&!['queen','worker','cap','transportCap'].includes(u.kind))
 const threats=g.view(s)
 const safe=u=>!threats.some(v=>!v.building&&D[v.kind].atk&&dist(u,v)<16)
 const reserves=[]
 const marching=army.filter(u=>u.column&&groundFighter(u)&&!u.raidUntil)
 const escorts=marching.filter(u=>!heavy(u)&&u.kind!=='bomb')
 for(const u of army){
   if(u.raidUntil>g.time)continue
   if(u.raidUntil){
     delete u.raidUntil
     u.column=true
     g.assign([u],'attack',goal,lane)
   }
   if(!u.column){
     if(!u.dest&&!u.mode&&groundFighter(u)&&dist(u,s.home)<34)reserves.push(u)
     continue
   }
   // A lone heavy weapon outside contact should join its nearest escort
   // before advancing, rather than trying to complete its route alone.
   if(heavy(u)&&escorts.length&&safe(u)){
     const escort=escorts.reduce((a,b)=>dist(a,u)<dist(b,u)?a:b)
     if(dist(escort,u)>11){
       if(u.mode&&!cast(g,s,[u],u.kind==='tank'?'siege':'burrow',u))continue
       if(!u.dest||dist(u.dest,escort)>4)g.assign([u],'attack',escort)
       u.joining=true
       continue
     }
     if(u.joining){delete u.joining;g.assign([u],'attack',goal,lane)}
   }
   if(u.dest||dist(u,goal)<6||!safe(u))continue
   if(u.mode){
     const key={tank:'siege',lurker:'burrow',mine:'mine',liberator:'zone'}[u.kind]
     if(!key||!cast(g,s,[u],key,u))continue
   }
   g.assign([u],'attack',goal,lane)
 }
 if(reserves.length>=5&&plan.until>g.time&&marching.some(u=>u.dest)&&!s.counter?.banes){
   for(const u of reserves)u.column=true
   g.assign(reserves,'attack',goal,lane)
 }
}
