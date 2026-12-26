import {scan} from './recon'
import {rooted} from './creep'
import {bridges,elevation} from './terrain'
import {D,dist} from './rules'
import {macroCast} from './macro'

// Ordered from the bot's perspective. Prefer the matching opening from the
// notebook, then fit its expansion and production to a replay for this map.
export const matchups={
 TT:{routes:[5,1,9],row:/坦克.*维京|坦克女妖/,expand:108,unit:'tank'},
 TZ:{routes:[2,5,7],row:/火车一船兵|速三火车/,expand:82,unit:'buggy'},
 TP:{routes:[2,6,7],row:/3BB针盾|枪兵坦克压制/,expand:87,unit:'rifle'},
 ZT:{routes:[6,2,5],row:/17D狗毒爆|17D提速狗/,expand:47,unit:'mite'},
 ZP:{routes:[1,5,3],row:/17D蟑螂狗|17D提速狗/,expand:49,unit:'shell'},
 ZZ:{routes:[6,9,7],row:/14D裸双|17D提速狗/,expand:46,unit:'mite'},
 PT:{routes:[1,6,5],row:/VR3BG|VCVR/,expand:86,unit:'ray'},
 PZ:{routes:[5,2,9],row:/四使徒先知|棱镜4BG/,expand:81,unit:'adept'},
 PP:{routes:[5,6,9],row:/哨兵追猎开矿|8追猎/,expand:95,unit:'ray'}
}
export function patrol(g,s,army){
 const d=s.direction,t=g.time,home=s.spawnSide*7
 const attackers=army.filter(u=>!u.guard&&!u.mode&&!(u.withdraw>t)&&!u.cargo&&D[u.kind].atk)
 if(t%4||t<90||attackers.length<2)return
 const types={Z:['mite'],T:['buggy','reaper','rifle'],P:['ray','adept']}[s.race]
 // Let arriving fast units relieve infantry instead of leaving a full
 // patrol roster locked to its first members until all of them die.
 const pool=attackers.filter(u=>(!g.formation||!u.column&&!u.raidUntil)&&types.includes(u.kind)&&(u.patrol||!u.dest||dist(u,s.home)<30))
 pool.sort((a,b)=>types.indexOf(a.kind)-types.indexOf(b.kind)||Number(!!b.patrol)-Number(!!a.patrol))
 const want=Math.min(s.race==='Z'?5:4,Math.max(pool.length>=3?2:1,Math.floor(attackers.length*.28)))
 const team=pool.slice(0,want)
 for(const u of pool.slice(want))if(u.patrol)u.patrol=false
 if(!team.length)return
 team.forEach(u=>u.patrol=true)
 const anchor=team[0],foes=g.view(s),cycle=Math.floor(t/32)%3
 const lane=[[78,58],[74,30],[73,88]][cycle]
 const sweep=s.race==='T'&&g.me.race==='Z'&&anchor.kind==='buggy'
 const enemy=g.sides[1-s.id]
 // Walk through several waypoints within each lane. A short probe across
 // the bridge gives the patrol a chance to spot creep and vulnerable workers.
 const phase=Math.floor(t/8)%4
 const crossings=bridges[g.terrainId].filter(([y])=>!g.rocks.some(b=>b.y===y)).map(([y])=>d>0?y:116-y).sort((a,b)=>a-b)
 const bridge=crossings.reduce((a,b)=>Math.abs(lane[1]-a)<=Math.abs(lane[1]-b)?a:b)
 const [x,y]=[lane,[84,bridge],[sweep?102:94,bridge],[81,bridge]][phase]
 let point:{x:number,y:number,id?:number}={x:d>0?x:180-x,y:d>0?y:116-y}
 const vulnerable=foes.find(v=>v.mining&&dist(v,anchor)<28&&!foes.some(x=>!x.mining&&D[x.kind]?.atk&&dist(v,x)<12))
 let clearing=false
 if(vulnerable)point=vulnerable
 else if(sweep){
   let tumor=foes.find(o=>o.kind==='tumor'&&dist(o,anchor)<18)
   if(!tumor&&!s.counter?.needs&&!g.zones.some(z=>z.owner===s.id&&z.type==='scan'&&dist(z,anchor)<19)){
     // Only sample ground in a hellion's vision. A buried tumor itself
     // becomes a target only after detection by a scan or a raven.
     for(const [dx,dy] of [[10,0],[8,-7],[8,7],[3,0],[0,0]]){
       const p={x:anchor.x+d*dx,y:anchor.y+d*dy}
       if(p.x<1||p.x>179||p.y<1||p.y>115||elevation(p.x,p.y,g.terrainId)>elevation(anchor.x,anchor.y,g.terrainId)||!rooted(enemy,p))continue
       if(g.strategic?scan(s,p,'creep'):!macroCast(s,'scan',p))tumor=g.view(s).find(o=>o.kind==='tumor'&&dist(o,anchor)<20)
       break
     }
   }
   if(tumor){point=tumor;clearing=true}
 }
 if(!vulnerable&&!clearing&&t>220&&Math.floor(t/32)%4===1&&team.length>=2){
   const targets=g.known(s).filter(v=>v.kind==='base'&&v.site!==(1-s.spawnSide)*7)
   point=targets[0]||g.sites[(1-s.spawnSide)*7+3]
 }
 if(g.blocked(point.x,point.y)){
   const p=g.sites[home+5];point={x:p.x,y:p.y}
 }
 const members=team.filter(u=>!u.dest||dist(u.dest,point)>4)
 if(members.length){
   g.assign(members,vulnerable?'raid':'attack',point)
   g.record('patrol',s.id,members.map(u=>u.kind),point.x,point.y)
 }
 if(clearing)for(const u of team)u.target=point.id
}

// A sweep follows visible creep. Detection is required only after maturation.
export function clearEdge(g,s){
 if(s.race==='Z'||g.me.race!=='Z'||g.time%2)return
 const candidates=s.army.filter(u=>!u.guard&&!u.withdraw&&!u.mode&&!u.cargo&&u.order!=='drop')
 const team=candidates.filter(u=>['buggy','ray','adept','rifle'].includes(u.kind))
 if(!team.length)return
 const eye=candidates.find(u=>['observer','raven'].includes(u.kind))
 const seen=g.view(s),z=g.me
 for(const u of team.sort((a,b)=>Number(!!b.patrol)-Number(!!a.patrol))){
   if(seen.filter(o=>!o.building&&D[o.kind].atk&&!o.mining&&dist(o,u)<10).length>=3)continue
   const node=seen.find(v=>v.kind==='tumor'&&dist(v,u)<12)
   if(node){
     for(const v of team.filter(v=>dist(v,u)<9).slice(0,3)){
       v.target=node.id;v.clearUntil=g.time+2
     }
     g.record('clear',s.id,node.id)
     return
   }
   if(!eye||s.counter?.needs)continue
   const p={x:u.x+6*s.direction,y:u.y}
   if(elevation(p.x,p.y,g.terrainId)>elevation(u.x,u.y,g.terrainId)||!rooted(z,p))continue
   if(dist(eye,p)>8)g.assign([eye],'move',u)
   return
 }
}
