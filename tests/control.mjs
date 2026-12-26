import {Game,dist} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
for(const enemy of 'TZP'){
 const opts={race:enemy==='Z'?'P':'Z',enemy,map:1,mmr:6222,bot:6333,n:1,style:1,seed:33}
 const g=new Game(opts)
 assert.equal(g.ai.route.name,new Game({...opts,seed:999}).ai.route.name)
 let mid=false
 for(let i=0;i<3800;i++){
  g.tick()
  if(i%10===0&&g.ai.army.some(u=>u.patrol&&Math.abs(u.x-90)<24))mid=true
 }
 assert(mid,enemy+' did not contest midfield')
 const scouts=g.events.filter(e=>e[1]==='assign'&&e[3]==='scout')
 assert(scouts.length>=2)
 for(const event of scouts.slice(1)){
  const unit=g.ai.units.find(u=>u.id===event[4][0])
  if(unit)assert.notEqual(unit.kind,'worker')
 }
 assert(g.ai.army.filter(u=>u.kind==='queen'&&!u.expedition).every(u=>g.ai.bases.some(b=>dist(b,u)<24)))
}
console.log('Matchup selection and three races contesting midfield passed')
{
 const g=new Game({race:'Z',enemy:'T',map:0,seed:44,n:1,mmr:6300,bot:6420,style:0})
 const s=g.ai
 const put=(s,k,x,y)=>Object.assign(s.spawn(k),{x,y})
 const scout=put(s,'rifle',75,58)
 for(let i=0;i<7;i++)put(g.me,'shell',70+i*.4,58)
 g.look();g.tacticalAI()
 assert(scout.withdraw>0&&scout.order==='move')
 const a=put(s,'buggy',55,58),b=put(s,'tank',65,58)
 g.assign([a,b],'attack',{x:28,y:58})
 g.step=1100;g.manageBot()
 assert(a.pace<b.pace)
}
{
 const g=new Game({race:'P',enemy:'Z',map:1,seed:911,n:1,mmr:6123,style:1})
 const teams=[28,85].map(y=>{
   const u=Object.assign(g.me.spawn('ray'),{x:39,y,order:'kite'})
   const v=Object.assign(g.ai.spawn('mite'),{x:42,y,hp:500})
   return {u,v}
 })
 for(let i=0;i<60;i++){
   g.step++
   for(const {u,v} of teams)Object.assign(u,{x:39,aggro:v.id,cd:g.time+.6})
   g.act(g.me,teams.map(a=>a.v),[])
 }
 const batches=g.events.filter(e=>e[1]==='kite')
 assert(batches.length>=6)
 for(let i=2;i<batches.length;i++)assert(batches[i][0]-batches[i-2][0]>=10)
}
{
 const g=new Game({race:'Z',enemy:'T',map:0,seed:33,mmr:6300,bot:6410,n:1,style:1})
 g.step=2000
 const s=g.ai
 const infantry=Array.from({length:4},()=>Object.assign(s.spawn('rifle'),{patrol:true}))
 const patrol=Array.from({length:2},()=>Object.assign(s.spawn('buggy'),{x:96,y:58}))
 const node=g.me.newBuilding('tumor',0,true,{x:87,y:58})
 node.buried=true
 s.home.stage='orbital';s.home.energy=75
 g.look();assert(!s.visible.has(node.id))
 g.strategy()
 assert(patrol.every(u=>u.patrol&&u.target===node.id))
 assert(s.visible.has(node.id))
 assert(infantry.every(u=>!u.patrol))
 assert.equal(s.home.energy,25)
}
for(const race of ['T','P']){
 const g=new Game({race,enemy:'Z',mmr:6300,bot:6500,style:1,n:1,seed:322,sparring:{seed:482},map:race==='P'?0:1})
 while(g.step<4800&&g.end<0)g.tick()
 assert(g.ai.bases.length>=3,'Zerg at saturation must expand vs '+race)
 assert(g.ai.workers>42)
 assert(g.ai.count('tumor')>5)
}
console.log('Saturation, creep and third-base transition against Terran and Protoss passed')
for(const enemy of 'TZP'){
 const g=new Game({race:'P',enemy,map:2,n:1,style:2,mmr:6200,bot:6200,seed:182})
 const s=g.ai
 for(let i=1;i<=5;i++)s.newBuilding('base',7+i,true)
 while(s.workers<79)s.spawn('worker')
 while(s.cap<95)enemy==='Z'?s.spawn('cap'):s.newBuilding('cap',7,true)
 s.m=5000
 assert(s.order('worker',1,false))
 assert(!s.order('worker',1,false))
 assert.equal(s.workers+s.active('worker').length,80)
 s.investSurplus()
 // Drones may be spent on buildings by the surplus pass.
 assert(s.workers+s.active('worker').length<=80)
}
{
 const g=new Game({race:'P',enemy:'T',map:0,mmr:6400,n:1,seed:212,style:1,bot:6411})
 const s=g.ai,scout=s.spawn('reaper')
 g.step=1050;g.strategy()
 assert(scout.scout)
 const farm=g.me.miners[0],base=g.me.home
 Object.assign(scout,{x:20,y:93})
 Object.assign(farm,{x:17,y:92})
 g.look();g.act(s,[base,farm],[])
 assert(farm.hp+farm.shield<farm.max+farm.maxShield)
 assert.equal(base.hp,base.max)
 assert(g.zones.some(z=>z.type==='grenade'))
 const tank=Object.assign(g.me.spawn('heavy'),{x:18,y:93})
 g.step++;g.act(s,[tank,farm],[])
 assert(scout.ret&&scout.dest===s.home)
}
// The heavy weapons are deliberately first in production order. Even with
// no known enemy buildings, they must never enter a flanking or search squad.
for(const [race,heavy,fast] of [['T','tank','buggy'],['P','spire','ray'],['Z','lurker','mite']]){
 const g=new Game({race:'T',enemy:race,map:0,n:1,mmr:6500,bot:6500,style:2,seed:10})
 const s=g.ai
 g.step=6010
 const put=k=>Object.assign(s.spawn(k),{x:135,y:41})
 const core=[put(heavy),put(heavy),put(heavy)]
 const mobile=Array.from({length:16},()=>put(fast))
 g.strategy()
 const flank=mobile.filter(u=>u.raidUntil>g.time)
 assert(flank.length>=2&&flank.length<=4)
 assert(core.every(u=>u.column&&u.order==='attack'&&u.lane===core[0].lane))
 assert(mobile.some(u=>u.column&&u.dest.x===core[0].dest.x))
 g.step+=410
 g.manageBot()
 assert(flank.every(u=>!u.raidUntil&&u.column))
 Object.assign(core[0],{x:85,y:58})
 g.step+=10;g.manageBot()
 assert(core[0].joining)
 assert(mobile.some(u=>u.column&&dist(u,core[0].dest)<1))
}
console.log('Heavy units retain escorts, mobile raids expire and stragglers rejoin')
for(const [race,kind] of [['T','tank'],['P','spire'],['Z','lurker']]){
 const g=new Game({map:1,race:'P',enemy:race,n:1,style:0,mmr:6000,bot:6000,seed:39})
 g.ai.spawn(kind)
 g.step=5500;g.strategy()
 assert.equal(g.wave,0,'No lone '+kind+' under the late search exception')
}
