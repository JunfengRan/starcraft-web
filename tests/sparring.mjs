import {Game} from '../dist/engine.mjs'
import {tape,Viewer} from '../dist/replay.mjs'
import assert from 'node:assert/strict'
const make=(race,seed=4123)=>new Game({race,enemy:race,map:1,style:0,seed:4123,sparring:{seed},n:1,mmr:6000,bot:6000})
for(const race of 'TZP'){
 const g=make(race)
 assert(g.sides.every(s=>s.bot))
 assert.equal(g.me.route.name,g.ai.route.name)
 while(g.step<600)g.tick()
 const state=s=>[s.workers,s.pop,s.m,s.g,s.jobs.map(j=>j.k),s.buildings.map(b=>b.kind),s.rand.state()]
 assert.deepEqual(state(g.me),state(g.ai))
 g.as(1,()=>{g.nextScout=99})
 assert.equal(g.nextScout,70)
 assert.equal(g.rivalClock.nextScout,99)
}
const g=make('P',321)
while(g.end<0)g.tick()
assert.equal(g.commands.length,0)
const replay=new Viewer(JSON.parse(JSON.stringify(tape(g))))
replay.seek(1230)
replay.seek(155)
assert.equal(replay.seek(g.step).end,g.end)
console.log('同策略双席位、独立时钟及录像复现通过')
for(const race of 'TZP')for(const reverse of [false,true]){
 const g=new Game({...make(race).opt,reverse})
 const mirror=(a,b)=>assert(Math.abs(a.x+b.x-180)+Math.abs(a.y+b.y-116)<1e-6,
   [race,a.kind,a.x,a.y,b.x,b.y].join(' '))
 g.me.units.forEach((u,i)=>mirror(u,g.ai.units[i]))
 while(g.step<1200)g.tick()
 assert.deepEqual(g.me.buildings.map(b=>b.kind),g.ai.buildings.map(b=>b.kind))
 g.me.buildings.forEach((b,i)=>mirror(b,g.ai.buildings[i]))
}
for(const map of [0,1,2])for(const kind of ['rifle','ray','tank']){
 const g=new Game({...make('T').opt,map})
 const movers=g.sides.map(s=>s.spawn(kind))
 for(let i=0;i<120;i++){
   movers.forEach((u,id)=>g.move(u,g.sides[1-id].home,.32))
   const [a,b]=movers
   assert(Math.hypot(a.x+b.x-180,a.y+b.y-116)<1e-5,[map,kind,i,a.x,a.y,b.x,b.y].join(' '))
 }
}
{
 const g=make('T')
 const leads=new Set()
 for(let i=0;i<60;i++){
   g.step=i*10
   leads.add(g.initiative())
 }
 assert.equal(leads.size,2)
 for(const s of g.sides)s.home.dead=true
 g.step=0
 g.tick()
 assert.equal(g.end,2)
}
