import {Game,sites} from '../dist/engine.mjs'
import {Viewer,tape} from '../dist/replay.mjs'
import assert from 'node:assert/strict'
const make=race=>new Game({race,enemy:'P',n:1,style:2,mmr:6000,seed:8933})
const cast=(g,k,p,ids=[])=>g.command('ability',{k,point:{x:p.x,y:p.y},ids})
{
 const g=make('P'),s=g.me
 for(let i=0;i<20;i++)g.tick()
 assert(s.active('worker').length&&!s.home.boostUntil)
 assert(!cast(g,'chrono',sites[2]))
 assert(cast(g,'chrono',s.home))
 assert(!cast(g,'chrono',s.home))
 assert(s.home.energy<5)
 for(let i=0;i<85;i++)g.tick()
 assert.equal(s.workers,13)
 assert(g.command('quit'))
 const v=new Viewer(JSON.parse(JSON.stringify(tape(g))))
 assert.equal(v.seek(g.step).me.workers,13)
}
{
 const g=make('P'),s=g.me
 s.m=800;s.newBuilding('cap',0,true)
 const a=s.newBuilding('gate',0,true),b=s.newBuilding('gate',0,true)
 s.newBuilding('cap',0,true)
 assert(s.order('blade'));assert(s.order('blade'))
 assert(cast(g,'chrono',b))
 for(let i=0;i<50;i++){g.step++;s.tick()}
 assert(s.jobs.find(j=>j.src===b.id).end<s.jobs.find(j=>j.src===a.id).end)
}
{
 const g=make('T'),s=g.me
 assert(!cast(g,'mule',s.home))
 s.home.stage='orbital';s.home.energy=150
 const depot=s.newBuilding('cap',0,true)
 const cap=s.cap
 assert(cast(g,'supply',depot));assert.equal(s.cap,cap+8)
 assert(!cast(g,'supply',depot))
 assert(cast(g,'mule',s.home));assert(s.rate[0]>13)
 const hidden=g.ai.spawn('dark')
 assert(!s.visible.has(hidden.id))
 assert(cast(g,'scan',hidden));assert(s.visible.has(hidden.id))
 assert.equal(s.home.energy,0)
 for(let i=0;i<130;i++)g.tick()
 assert(!s.visible.has(hidden.id))
}
{
 const g=make('Z'),s=g.me
 const q=s.spawn('queen'),b=s.newBuilding('base',1,true)
 assert(!cast(g,'inject',b))
 assert(cast(g,'inject',s.home));assert.equal(q.energy,0)
 assert(!cast(g,'creep',q))
 q.energy=50;Object.assign(q,{x:26,y:93})
 assert(!s.legal('gate',{x:36,y:96}))
 assert(cast(g,'creep',{x:30,y:93}))
 assert(s.legal('gate',{x:36,y:96}))
 for(let i=0;i<290;i++){g.step++;s.tick()}
 assert.equal(s.home.larva,6);assert.equal(b.larva,3)
}
console.log('Targeted Chrono Boost, orbital skills, scan expiry, queen range, injection, creep and replay passed')

for(const bot of [6000,6500,7000]){
 const g=new Game({race:'P',enemy:'T',style:1,mmr:2500,n:1,bot,seed:10071}),a=g.ai
 a.newBuilding('gas',7,true);a.newBuilding('gas',7,true)
 const normal=a.rate
 assert(normal[1]>0)
 a.g=900;a.m=0
 a.auto()
 assert.equal(a.rate[1],0)
 assert(a.rate[0]>normal[0])
 assert.equal(a.g,900)
 assert.equal(a.workers,12)
 a.g=500;a.auto()
 assert.equal(a.rate[1],0)
 a.g=350;a.auto()
 assert.deepEqual(a.rate,normal)
 assert.equal(a.report.late+a.report.miss,0)
}
console.log('High-rated gas miners return to minerals and resume gas without discarding resources')
{
 const g=new Game({race:'Z',enemy:'T',style:1,mmr:2500,n:1,bot:6500,seed:60288})
 const a=g.ai
 a.m=1200;a.g=150
 a.newBuilding('cap',7,true);a.newBuilding('gate',7,true)
 a.auto()
 assert(a.active('base').length&&a.active('gas').length)
 assert(a.m<700)
}
