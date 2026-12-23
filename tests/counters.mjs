import {Game} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
import {Viewer,tape} from '../dist/replay.mjs'
for(const enemy of 'TZP')for(const kind of ['dark','mine','lurker','carrier','cruiser']){
 const race={dark:'P',mine:'T',lurker:'Z',carrier:'P',cruiser:'T'}[kind]
 const g=new Game({race,enemy,n:1,style:0,map:1,seed:742,bot:6000,mmr:2500})
 const a=g.ai
 g.step=1100;g.strategy()
 assert(!a.counter.air&&!a.counter.needs)
 const ghost=['dark','mine','lurker'].includes(kind)
 const at={x:a.home.x-8,y:a.home.y}
 if(ghost)g.damage(a.home,1,{owner:0,id:99999,...at})
 else a.seen.set(91,{kind,air:true,...at,at:g.time})
 for(let i=0;i<260;i++){
   a.m+=45;a.g+=30;g.step+=10;a.tick();g.strategy()
   if(i%5===0)a.auto()
   if(i===4)assert(ghost?a.counter.needs:a.counter.air)
   if(ghost&&i%50===0)g.damage(a.home,1,{owner:0,id:99999,...at})
   if(!ghost)a.seen.get(91).at=g.time
 }
 const kinds=ghost?['observer','overseer','raven']:['jet','void','corrupt','needle','ray','rifle']
 assert(a.total.some(u=>kinds.includes(u.kind)),enemy+' '+kind+' '+a.total.map(u=>u.kind))
}
for(let map=0;map<3;map++){
 const g=new Game({race:'T',enemy:'P',n:1,style:1,map,seed:21,mmr:2500})
 for(let i=0;i<2500;i++)g.tick()
 g.command('quit')
 const v=new Viewer(tape(g));v.seek(1800);v.seek(350);v.seek(g.step)
}
console.log('15 counter-production scenarios and map replays passed')

// An air guard survives the arrival time. A lone nearby ground guard can
// die before detection, even when the detector is responding correctly.
for(const map of [0,1,2])for(const enemy of ['P','Z','T'])for(const air of [false,true]){
 const g=new Game({race:'P',enemy,map,n:1,style:1,seed:923,mmr:2500,bot:6000})
 const a=g.ai
 const threat=g.me.spawn('dark')
 Object.assign(threat,{x:a.home.x-4,y:a.home.y,order:'hold'})
 const detector=a.spawn(({P:'observer',Z:'overseer',T:'raven'})[enemy])
 Object.assign(detector,{x:a.home.x-29,y:a.home.y+6,order:'hold'})
 const guard=a.spawn((air?{P:'void',Z:'bat',T:'banshee'}:{P:'ray',Z:'needle',T:'rifle'})[enemy])
 Object.assign(guard,{x:a.home.x-4,y:a.home.y+2,order:'hold'})
 g.look()
 assert(!a.visible.has(threat.id))
 g.strategy()
 assert(!a.counter.needs)
 g.damage(a.home,1,threat)
 assert.deepEqual(a.unexplained,{x:a.home.x,y:a.home.y,until:90})
 const hp=threat.hp+threat.shield
 let first=null
 for(let i=0;i<180;i++){
   g.tick()
   if(a.visible.has(threat.id))first??=g.time
   if(threat.hp+threat.shield<hp)break
 }
 assert(first>0&&first<10)
 if(air)assert(threat.hp+threat.shield<hp)
 else assert(guard.dead&&threat.hp+threat.shield===hp)
}
console.log('18 detector dispatch, first sighting and guard survival scenarios passed')
// Safe expansion and the pressure response use the same rules at either spawn.
for(const reverse of [true,false])for(const [race,enemy] of ['PT','ZP']){
 const g=new Game({map:0,race,enemy,reverse,n:1,style:0,mmr:6000,bot:6000,seed:9324})
 const s=g.ai
 g.step=2000
 while(s.workers<18)s.spawn('worker')
 s.m=420
 s.auto()
 assert.equal(s.count('base'),2)
 if(enemy==='P'){
   s.buildings.find(b=>b.kind==='base'&&!b.done).done=true
   g.step=2009;g.tick()
   assert(Math.abs(s.destination.x-(reverse?46:134))<.01)
 }
}
{
 const g=new Game({map:1,race:'P',enemy:'Z',n:1,style:0,mmr:6000,bot:6000,seed:33})
 const s=g.ai
 for(const k of ['gate','den','evo'])s.newBuilding(k,7,true)
 s.home.stage='lair'
 for(let i=0;i<4;i++)s.spawn('cap')
 s.m=1500;s.g=1500
 g.step=1999;g.tick()
 assert(s.count('lurkerDen'))
 assert(s.active('needle').length)
}
{
 const g=new Game({map:1,race:'Z',enemy:'T',n:1,style:0,mmr:6000,bot:6000,seed:21})
 const s=g.ai
 g.step=1600
 while(s.workers<18)s.spawn('worker')
 s.m=420;s.auto()
 assert.equal(s.count('base'),2)
}
{
 const g=new Game({map:1,race:'P',enemy:'Z',n:1,style:0,mmr:6000,bot:6000,seed:39})
 const s=g.ai
 s.style=2
 const base=s.newBuilding('base',8,true)
 const u=s.spawn('shell')
 g.step=4000;g.strategy()
 assert.deepEqual([u.dest.x,u.dest.y],[base.x,base.y])
 g.step=5500;g.strategy()
 assert(g.wave>0)
}
for(const enemy of ['Z','P']){
 const g=new Game({map:0,race:'T',enemy,n:1,style:0,mmr:6000,bot:6000,seed:45})
 const s=g.ai
 g.step=1550
 s.newBuilding('gate',7,true)
 while(s.workers<15)s.spawn('worker')
 s.style=0
 s.m=enemy==='Z'?300:400
 s.auto()
 assert.equal(s.count('base'),2)
}
for(const forward of [false,true]){
 const g=new Game({map:2,race:'T',enemy:'P',n:1,style:0,mmr:6000,bot:6000,seed:8})
 const s=g.ai
 s.newBuilding('base',8,true)
 s.forwardReserve=forward
 g.step=3109;g.tick()
 assert.equal(!!s.rallyPoint,forward)
}
{
 const g=new Game({map:2,race:'P',enemy:'Z',n:1,style:0,mmr:6000,bot:6000,seed:35})
 const s=g.ai
 s.style=0
 s.m=450
 g.step=699;g.tick()
 assert(s.consolidate)
 assert.equal(s.count('base'),2)
}
{
 const g=new Game({map:2,race:'Z',enemy:'T',n:1,style:0,mmr:6000,bot:6000,seed:40})
 const s=g.ai
 s.newBuilding('base',8,true)
 for(const k of ['gate','fac','gas','cap','cap'])s.newBuilding(k,7,true)
 while(s.workers<30)s.spawn('worker')
 s.m=600;s.g=250
 g.step=2999;g.tick()
 assert.equal(s.count('fac'),2)
}
{
 const g=new Game({map:0,race:'P',enemy:'Z',n:1,style:0,mmr:6000,bot:6000,seed:19})
 const s=g.ai
 const queen=s.spawn('queen')
 queen.x=90;queen.y=58
 g.step=5999;g.tick()
 assert.equal(queen.dest?.x,s.home.x)
 assert.equal(queen.dest?.y,s.home.y)
}
{
 const g=new Game({map:2,race:'Z',enemy:'T',n:1,style:0,mmr:6000,bot:6000,seed:6})
 const s=g.ai
 s.newBuilding('base',8,true)
 s.newBuilding('gate',7,true)
 s.m=360
 g.step=2499;g.tick()
 assert.equal(s.destination.x,136)
 assert(s.active('rifle').length)
}
{
 const g=new Game({map:2,race:'P',enemy:'Z',n:1,style:0,mmr:6000,bot:6000,seed:22})
 const s=g.ai
 s.newBuilding('base',8,true);s.newBuilding('base',9,true)
 while(s.workers<40)s.spawn('worker')
 for(let i=0;i<6;i++)s.spawn('cap')
 s.m=700
 g.step=3199;g.tick()
 assert.equal(s.count('base'),4)
}
{
 const g=new Game({map:2,race:'Z',enemy:'T',n:1,style:0,mmr:6000,bot:6000,seed:11})
 const s=g.ai
 s.newBuilding('base',8,true)
 while(s.workers<32)s.spawn('worker')
 s.m=600;g.step=2500
 s.auto()
 assert.equal(s.count('base'),3)
}
{
 const g=new Game({map:2,race:'Z',enemy:'P',n:1,style:0,mmr:6000,bot:6000,seed:3})
 const s=g.ai
 for(const i of [8,9])s.newBuilding('base',i,true)
 while(s.workers<50)s.spawn('worker')
 s.m=600;g.step=4050;s.auto()
 assert.equal(s.count('base'),4)
}
{
 const g=new Game({map:1,race:'P',enemy:'Z',n:1,style:0,mmr:6000,bot:6000,seed:3})
 const s=g.ai,q=s.spawn('queen'),r=s.spawn('shell',q)
 q.energy=50;r.hp=50
 Object.assign(r,{x:q.x+1,y:q.y})
 const foe=g.me.spawn('blade',q)
 g.look();g.step=2000;g.tacticalAI()
 assert.equal(r.hp,125)
 assert.equal(q.energy,0)
}
