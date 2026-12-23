import {Game,roster,buildings,upgrades,morph,units,skills,sites} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
function fixture(race){
 let g=new Game({race,enemy:'P',style:0,n:1,mmr:6000,seed:13})
 let s=g.me;s.m=s.g=50000
 for(let i=0;i<15;i++)s.spawn('worker')
 for(let i=0;i<9;i++)(race==='Z'?s.spawn('cap'):s.newBuilding('cap',0,true))
 return [g,s]
}
let produced=0,researched=0
for(const race of 'PTZ'){
 const [g,s]=fixture(race)
 function build(k){
 if(!k||s.count(k,true))return
 const d=s.spec(k)
 for(const v of d.req.split(' '))build(v)
 if(k==='hive')build('lair')
 if(d.addon&&!s.placement(k).host){let b=s.newBuilding(d.addon,0,true);assert(b)}
 assert(s.enqueue(k),k+' unavailable')
 s.service()
 assert(s.active(k).length,k+' did not start '+s.reason(k))
 while(s.active(k).length){g.step++;s.tick()}
 assert(s.count(k,true))
 }
 for(let k of buildings(race)){
 if(['orbital','planet'].includes(k))continue
 build(k)
 }
 for(let k of upgrades[race]){
 for(let level=1;level<=s.spec(k).levels;level++){
 assert(s.enqueue(k),k+' locked '+s.lock(k));s.service()
 assert(s.active(k).length,k+' failed to start '+s.reason(k))
 while(s.active(k).length){g.step++;s.tick()}
 assert.equal(s.levels[k],level);researched++
 }}
 for(let k of roster[race]){
 if(morph[k])for(let i=0;i<(k==='archon'?2:1);i++)s.spawn(morph[k].split(' ')[0])
 for(let b of s.bases)b.larva=3
 g.step+=500
 let before=s.units.filter(u=>u.kind===k).length
 assert(s.enqueue(k),k+' unavailable');s.service()
 assert(s.active(k).length,k+' not in production '+s.reason(k))
 while(s.active(k).length){g.step++;s.tick()}
 assert.equal(s.units.filter(u=>u.kind===k).length,before+(k==='mite'?2:1));produced++
 }
}
assert.equal(produced,50)
console.log(produced,'unit types produced,',researched,'research steps')
{
 const side=new Game({race:'P',enemy:'T',n:1,mmr:2500,style:1,seed:42}).me
 assert.equal(side.lock('carrier'),'需要舰队航标 VF')
 assert.equal(side.requirements('carrier'),'需要舰队航标 VF、星门 VS')
 assert.match(side.requirements('spire'),/机械研究所.*机械台/)
 assert.match(side.requirements('ray'),/控制芯核.*传送门/)
 side.newBuilding('vs',0,true)
 assert(!side.enqueue('carrier'))
 side.newBuilding('beacon',0)
 assert(side.enqueue('carrier'))
 assert.equal(side.check('carrier').wait,'需要舰队航标 VF')
}
{
 const [,s]=fixture('P')
 assert.equal(s.lock('archon'),'需要两名高阶或黑暗圣堂武士')
 s.spawn('templar')
 assert(!s.enqueue('archon'))
 s.spawn('dark')
 assert(s.enqueue('archon'))
 s.service()
 assert.equal(s.active('archon').length,1)
 const [,z]=fixture('Z')
 assert.equal(z.requirements('bomb'),'需要跳虫、'+z.spec('burst').name)
}
for(const scenario of ['powered','walk','destroyed','normal']){
 const [g,s]=fixture('P')
 s.newBuilding('gate',0,true)
 const pylon=s.newBuilding('cap',1,true)
 Object.assign(pylon,{x:40,y:70})
 if(scenario!=='normal')s.levels.warp=1
 const point={x:scenario==='walk'?60:44,y:70}
 assert(g.command('rally',{site:1,point}))
 assert(s.order('blade'))
 if(scenario==='destroyed')pylon.dead=true
 while(s.active('blade').length&&g.step<600){g.step++;s.tick()}
 const u=s.units.find(x=>x.kind==='blade')
 const distance=p=>Math.hypot(u.x-p.x,u.y-p.y)
 if(scenario==='powered'){assert(distance(point)<3);assert(!u.dest)}
 else{
   assert.deepEqual(u.dest,point)
   assert.equal(u.order,'attack')
   if(scenario==='walk')assert(distance(pylon)<6)
   else assert(distance(s.home)<19)
 }
}
{
 const [g,s]=fixture('P')
 const first=s.newBuilding('gate',0,true)
 assert(!s.isWarpGate(first))
 s.levels.warp=1
 assert(s.isWarpGate(first))
 const later=s.newBuilding('gate',0,false)
 later.end=.1
 g.step++;s.tick()
 assert(s.isWarpGate(later))
 assert(s.order('blade')&&s.order('blade'))
 assert.equal(s.warpPhases('blade').length,2)
 s.minus('blade')
 assert.equal(s.warpPhases('blade')[0].phase,'warping')
 for(let i=0;i<42;i++){g.step++;s.tick()}
 assert.equal(s.warpPhases('blade')[0].phase,'recovering')
 g.step=220
 assert.equal(s.warpPhases('blade').length,0)
}
