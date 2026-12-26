import {Game} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
for(const race of 'TZP')for(const map of [0,1,2])for(const reverse of [true,false]){
 const g=new Game({race,enemy:'T',map,reverse,mmr:6500,style:1,n:1,seed:42})
 const s=g.me
 s.m=s.g=9000
 const point=(x,y)=>reverse?{x:180-x,y:116-y}:{x,y}
 for(const k of ['cap','gate','cap','gas','gas',...Array(6).fill('gate'),...Array(5).fill('cap')]){
  if(race==='Z'&&k==='cap')continue
  assert(s.order(k),race+' '+k+': '+s.reason(k))
  const b=s.buildings.at(-1)
  b.done=true;s.release(b)
  if(k==='cap'&&race==='T')g.command('depot',{ids:[b.id]})
 }
 const structures=s.buildings.filter(b=>b.kind!=='cap')
 for(const a of structures)for(const b of structures){
   if(a===b)continue
   assert(Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))>=a.r+b.r+1)
 }
 const u=s.spawn('worker')
 Object.assign(u,point(20,93),{mining:false})
 const goal=point(34,93)
 for(let i=0;i<125;i++){g.step++;g.move(u,goal,.35)}
 assert(Math.hypot(u.x-goal.x,u.y-goal.y)<1,race+' '+map+' '+reverse)
 const visited=new Set()
 for(let i=0;i<240;i++){g.step++;s.harvest();for(const m of s.miners)if(m.load)visited.add(m.id)}
 assert.equal(visited.size,s.miners.length)
}
console.log('建筑间距、密集建造后矿区通路与采集通过')
// An SCV returning from the back of a refinery must navigate both corners,
// even when the harvest target is less than four tiles away.
{
 const g=new Game({race:'T',enemy:'Z',map:0,mmr:6500,style:1,n:1,seed:42,reverse:true})
 const s=g.me
 const b=s.newBuilding('base',9,true)
 const well=s.newBuilding('gas',9,true,{x:b.x,y:b.y+8})
 for(const u of s.miners)u.site=9
 const scv=s.miners[1]
 Object.assign(scv,{x:well.x-1.62,y:well.y-.5})
 for(let i=0;i<60&&!scv.load;i++){g.step++;s.harvest()}
 assert.equal(scv.load,'gas')
}
