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
 const team=attackers.filter(u=>u.patrol)
 const want=Math.min(s.race==='Z'?5:4,Math.max(1,Math.floor(attackers.length*.28)))
 for(const k of types){
   for(const u of attackers){
     if(team.length>=want)break
     if(u.kind!==k||u.patrol||u.dest&&u.order!=='hold'&&dist(u,s.home)>30)continue
     u.patrol=true;team.push(u)
   }
 }
 if(!team.length)return
 const anchor=team[0],foes=g.view(s),cycle=Math.floor(t/32)%3
 const lane=[[76,58],[70,33],[71,85]][cycle]
 let point={x:d>0?lane[0]:180-lane[0],y:d>0?lane[1]:116-lane[1]}
 // Use the safe side of the river, and only raid an exposed mineral line.
 const vulnerable=foes.find(v=>v.mining&&dist(v,anchor)<28&&!foes.some(x=>!x.mining&&D[x.kind]?.atk&&dist(v,x)<12))
 if(vulnerable)point=vulnerable
 else if(s.race==='T'&&g.me.race==='Z'&&team.some(u=>u.kind==='buggy')){
   const tumor=foes.find(o=>o.kind==='tumor'&&dist(o,anchor)<18)
   if(tumor)point=tumor
   else if(dist(anchor,point)<13&&t%24===0&&!s.counter?.needs)macroCast(s,'scan',anchor)
 }
 if(!vulnerable&&t>220&&Math.floor(t/32)%4===1&&team.length>=2){
   const targets=g.known(s).filter(v=>v.kind==='base'&&v.site!==(1-s.spawnSide)*7)
   point=targets[0]||g.sites[(1-s.spawnSide)*7+2]
 }
 if(g.blocked(point.x,point.y)){
   const p=g.sites[home+5];point={x:p.x,y:p.y}
 }
 const members=team.filter(u=>!u.dest||dist(u.dest,point)>4)
 if(members.length){
   g.assign(members,vulnerable?'raid':'attack',point)
   g.record('patrol',s.id,members.map(u=>u.kind),point.x,point.y)
 }
}
