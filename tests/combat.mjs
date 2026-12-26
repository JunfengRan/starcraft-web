import {Game,sites,skills,dist} from '../dist/engine.mjs'
import {Viewer,tape} from '../dist/replay.mjs'
import assert from 'node:assert/strict'
function setup(race='P',enemy='T'){
 const g=new Game({race,enemy,style:2,n:1,seed:200,mmr:6000,bot:6000})
 g.ai.jobs=[];g.ai.m=0
 return g
}
for(const [k,type] of [['stim','rifle'],['blink','ray'],['charge','blade'],['storm','templar'],['cloak','banshee']]){
 let g=setup(['rifle','banshee'].includes(type)?'T':'P'),s=g.me
 let u=s.spawn(type);u.energy=200
 const b={k,groups:[u.group],point:{x:u.x+1,y:u.y}}
 assert.equal(g.command('skill',b),false)
 s.levels[k]=1;assert(g.command('skill',b))
 assert(!g.ai.intel.has(k))
}
{
 let g=setup('T'),s=g.me,v=s.spawn('rifle',g.ai.home);s.levels.stim=1;g.look()
 assert(!g.ai.intel.has('stim'))
 assert(g.command('skill',{k:'stim',groups:[v.group]}));assert(g.ai.intel.has('stim'))
}
{
 let g=setup('Z'),s=g.me,v=s.spawn('mite',g.ai.home);s.levels.speed=1
 g.look();assert(g.ai.intel.has('speed'))
}
{
 let g=setup('T'),s=g.me,ship=s.spawn('lift'),v=s.spawn('rifle',ship);v.x=ship.x;v.y=ship.y
 let before=s.pop
 assert(g.command('skill',{k:'load',groups:[ship.group]}));assert.equal(v.cargo,ship.id);assert.equal(s.pop,before)
 assert(g.command('skill',{k:'unload',groups:[ship.group]}));assert(!v.cargo)
}
{
 let g=setup('T'),s=g.me,v=s.spawn('rifle'),t=g.ai.home
 v.x=t.x-5;v.y=t.y;t.hp=50000
 for(let i=0;i<600;i++){g.step++;g.act(s,[t],[])}
 assert.equal(g.shots.length,99)
 assert.equal(t.hp,50000-99*5)
}
{
 let g=setup(),s=g.me
 g.command('open',{point:sites[0]})
 g.command('switch',{to:'macro'})
 g.command('open',{point:sites[3]})
 assert.equal(g.fronts.length,2)
 for(let i=0;i<30;i++)g.tick()
 g.activity(s.home)
 for(let i=0;i<20;i++)g.tick()
 assert.equal(g.fronts.length,1);assert(g.front)
 for(let i=0;i<30;i++)g.tick()
 assert(!g.fighting)
}
{
 let g=setup('T'),s=g.me
 const site=s.home.site
 assert(g.command('pull',{site,n:1}))
 let worker=s.army[0];worker.x=46;worker.y=50
 assert(g.command('buy',{k:'cap',worker:worker.id}))
 s.m=100;s.service()
 assert(dist(s.active('cap')[0],worker)<4)
}
console.log('fog, technology, transport, 60 s fire rate, multi-front expiry and field construction passed')
{
 const g=setup('T'),s=g.me;s.m=120
 s.enqueue('cap');s.service()
 const depot=s.active('cap')[0],id=depot.builder
 while(!depot.done){g.step++;s.tick()}
 const worker=s.units.find(u=>u.id===id)
 g.scout(s,7)
 assert(worker.scout&&worker.dest)
 g.damage(depot,2000,g.ai.home)
 assert(worker.scout&&worker.dest&&!worker.mining)
}
{
 const g=setup(),s=g.me
 const first=s.spawn('ray'),second=s.spawn('blade')
 assert.equal(first.group,second.group)
 assert(g.command('order',{members:[first.id],k:'attack',point:sites[7]}))
 assert.equal(first.order,'attack')
 assert.equal(second.order,'hold')
}
{
 const g=setup(),u=g.me.spawn('ray',g.ai.home)
 g.damage(g.ai.home,0,u);assert(!g.fighting)
 g.damage(g.ai.home,1,u);assert(g.front)
 const t=g.step;g.advance(20);assert.equal(g.step,t)
}
for(const race of 'PTZ'){
 const g=setup('P',race),a=g.ai
 a.m=1600;a.g=600
 if(race!=='Z')a.newBuilding('cap',7,true)
 a.newBuilding('gate',7,true)
 if(race!=='Z')a.newBuilding('gate',7,true)
 g.me.newBuilding('cap',0,true)
 for(let i=0;i<4;i++)g.me.newBuilding('gate',0,true)
 g.step=1500;g.look();g.strategy()
 assert.equal(a.defendUntil,0,'unseen production must not trigger defense')
 const scout=a.spawn('worker',g.me.home,true);scout.x=g.me.home.x;scout.y=g.me.home.y
 g.step+=20;g.look();g.strategy()
 assert.equal(a.response,'暴兵防守')
 a.auto()
 const troops=a.jobs.filter(j=>j.k!=='worker')
 assert(troops.length>=2,race+' must use multiple production slots')
 assert(!a.active('base').length&&!a.active('worker').length)
 scout.x=a.home.x;scout.y=a.home.y
 g.step+=700;g.look();g.strategy()
 assert.notEqual(a.response,'暴兵防守')
}
{
 const g=setup('Z','T')
 for(let i=0;i<10;i++)g.me.spawn('mite',g.ai.home)
 g.look();g.strategy()
 assert(g.ai.defendUntil>0)
}
console.log('Scouted all-in, production surge, fog and recovery passed')

for(const [race,enemy,sign] of [['P','T','ray'],['T','P','tank'],['P','P','heavy']]){
 const g=setup(race,enemy),a=g.ai
 g.step=1500
 g.me.spawn(sign,g.me.home)
 g.look();g.readPressure()
 assert.equal(a.antiArmorUntil,0)
 g.me.spawn(sign,a.home)
 g.look();g.readPressure()
 assert(a.antiArmorUntil>g.time)
 a.m=1200;a.g=800
 for(const k of ['cap','gate','gate','gas',...(enemy==='P'?['core','vr']:[])])a.newBuilding(k,7,true)
 a.auto()
 assert(enemy==='P'?a.active('heavy').length:a.count('lab'))
 g.step+=1000
 g.readPressure()
 assert(a.antiArmorUntil<g.time,'stale sightings must expire')
 g.me.spawn(race==='P'?'void':'banshee',a.home)
 g.look();g.readPressure()
 assert.equal(a.antiArmorUntil,0,'air threats supersede anti-armor production')
 const old=new Viewer({...tape(g),version:'rift-2.3.0',summary:[1]}).g
 old.me.spawn(sign,old.ai.home)
 old.look();old.readPressure()
 assert.equal(old.ai.antiArmorUntil,0)
}
console.log('Scouted anti-armor production, expiry, air pivot and old replay rules passed')
for(const [race,enemy,sign,k] of [['P','Z','spire','shell'],['Z','T','shell','lab']]){
 const g=setup(race,enemy),a=g.ai
 g.me.spawn(sign,a.home)
 a.m=1000;a.g=500;a.bases[0].larva=3;if(enemy==='Z')a.spawn('cap')
 for(const b of ['gate','gas',...(enemy==='Z'?['nest']:['cap','gate'])])a.newBuilding(b,7,true)
 g.look();g.readPressure()
 assert(a.antiArmorUntil>0)
 a.auto()
 assert(a.active(k).length)
}
{
 const g=setup('Z','T'),a=g.ai
 for(const k of ['cap','gate','fac'])a.newBuilding(k,7,true)
 a.m=500
 for(let i=0;i<8;i++)g.me.spawn('mite',a.home)
 g.look();g.readPressure();a.auto()
 assert(a.active('buggy').length,'scouted swarms call for Hellions')
}
{
 const g=setup('T','P'),s=g.me
 const soldier=s.spawn('rifle'),a=g.ai.spawn('blade'),b=g.ai.spawn('blade')
 const gate=g.ai.newBuilding('gate',7,true)
 for(const [v,x] of [[soldier,35],[a,39],[b,40],[gate,36]])Object.assign(v,{x,y:55,cd:0})
 const attack=()=>{soldier.cd=0;g.act(s,[gate,a,b]);return soldier.aggro}
 assert.equal(attack(),a.id)
 g.damage(soldier,1,b)
 assert.equal(attack(),b.id)
 soldier.target=gate.id
 assert.equal(attack(),gate.id)
 soldier.target=0;g.act(s,[gate]);assert.equal(soldier.aggro,gate.id)
}

// Splash uses the secondary target's footprint and armor, not the primary's.
// Collision still occurs when the initial victim dies before the shell lands.
{
 const g=new Game({race:'T',enemy:'Z',style:1,map:0,n:1,seed:23,mmr:6300})
 const gun=Object.assign(g.me.spawn('tank'),{mode:true,x:32,y:58})
 const at=(k,x)=>Object.assign(g.ai.spawn(k),{x,y:58})
 const primary=at('mite',41),armored=at('shell',41.6),outer=at('mite',42.65)
 const air=at('bat',41.5),cargo=at('mite',41.5),far=at('mite',45)
 cargo.cargo=air.id
 const building=g.ai.newBuilding('gate',7,true,{x:41,y:60})
 g.act(g.me,[primary],[])
 assert.equal(g.missiles.length,1)
 primary.dead=true;gun.mode=false
 g.step=20;g.resolveMissiles()
 assert(armored.max-armored.hp>outer.max-outer.hp&&outer.hp<outer.max)
 assert(building.hp<building.max)
 for(const v of [air,cargo,far])assert.equal(v.hp,v.max)
}
for(const kind of ['buggy','lurker']){
 const g=new Game({race:kind==='buggy'?'T':'Z',enemy:'T',style:1,map:0,n:1,seed:23,mmr:6300})
 Object.assign(g.me.spawn(kind),{mode:kind==='lurker',x:32,y:58})
 const at=(x,y)=>Object.assign(g.ai.spawn('rifle'),{x,y})
 const first=at(34,58),last=at(37,58),side=at(34,60)
 g.act(g.me,[first],[])
 assert(first.hp<first.max&&last.hp<last.max)
 assert.equal(side.hp,side.max)
}
console.log('Projectile impact, radial falloff, buildings, cargo and line attacks passed')
