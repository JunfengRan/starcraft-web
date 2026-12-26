import assert from 'node:assert/strict'
import {Game} from '../dist/engine.mjs'
import {Viewer,tape} from '../dist/replay.mjs'
for(const race of 'TZP')for(const map of [0,1,2]){
 const g=new Game({race,enemy:race,map,style:0,mmr:6500,n:1,seed:12,peer:{style:0,n:1,workers:false,assist:false},workers:false})
 for(const s of g.sides){
  const {site,x,y}=s.home
  s.newBuilding('gas',site,true,{x,y:y-8*s.direction})
  const loads=new Map(),returned=new Set()
  for(let t=1;t<=180;t++){
   g.step=t;s.tick()
   for(const u of s.miners){
    if(u.load)loads.set(u.id,u.load)
    else if(loads.has(u.id)&&Math.hypot(u.x-x,u.y-y)<5.5)returned.add(u.id)
   }
  }
  assert.equal([...loads.values()].filter(x=>x==='gas').length,3)
  assert.equal(returned.size,12)
  assert(Math.abs(s.g-18*2.61)<1e-6)
  const [u]=s.pull(site,1),at=[u.x,u.y]
  s.harvest()
  assert.deepEqual([u.x,u.y],at)
 }
}
const g=new Game({race:'T',enemy:'Z',style:1,map:0,mmr:6500,n:1,seed:45,workers:false,priorField:true})
const x=g.me.units[11].x
for(let i=0;i<120;i++)g.tick()
g.command("quit");const a=tape(g);a.version='rift-3.3';delete a.opt.priorField
assert.equal(new Viewer(a).seek(g.step).me.units[11].x,x)
console.log('采矿、采气、拉农民与旧版回放通过')
for(const race of 'TZP'){
 const g=new Game({race,enemy:'P',map:0,mmr:6000,bot:6000,n:2,seed:222,style:1})
 const s=g.me
 const second=s.newBuilding('base',1,true),third=s.newBuilding('base',3,true)
 s.redistribute()
 assert.equal(s.yields(third)[0],0)
 assert.equal(s.miners.filter(u=>u.commute).length,8)
 for(let i=0;i<250;i++){g.step++;s.tick()}
 for(const b of s.bases)assert(s.yields(b)[0]>0)
 second.dead=true
 for(let i=0;i<260;i++){g.step++;s.tick()}
 assert(s.miners.every(u=>!u.commute&&u.site!==1))
 const [pull]=s.pull(0,1)
 s.redistribute()
 assert(!pull.mining)
}
