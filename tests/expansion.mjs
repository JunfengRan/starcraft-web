import {Game} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
const g=new Game({map:0,race:'T',enemy:'Z',style:1,seed:54,mmr:2500,n:1})
const s=g.me
s.m=s.g=5000
const add=(k,x,y)=>s.newBuilding(k,0,true,{x,y})
const gate=add('gate',9.5,88.5),fac=add('fac',20.5,88.5),lab=add('lab',12,89)
gate.addon=lab.id;lab.parent=gate.id
const ids=[gate.id,fac.id]
assert(s.order('stim'));assert(!g.command('swap',{ids}));assert.equal(gate.addon,lab.id)
s.minus('stim');assert(g.command('swap',{ids}));assert.equal(fac.addon,lab.id)
assert.equal(lab.kind,'flab');assert(!s.lock('blue'));assert(s.lock('stim'))
assert(s.order('blue'))
const tower=add('sensor',72,58)
const u=g.ai.spawn('mite');Object.assign(u,{x:89,y:58})
g.look();assert(!s.visible.has(u.id));assert(s.radar.some(p=>p.x===89&&p.y===58&&!p.kind))
tower.dead=true;g.look();assert(!s.radar.length)
console.log('Busy swap rejection, atomic transfer, research and anonymous radar passed')

const {Viewer,tape}=await import('../dist/replay.mjs')
const {allowed}=await import('../dist/link.mjs')
{
 const g=new Game({map:1,race:'T',enemy:'Z',style:1,seed:54,mmr:6500,n:1,workers:false})
 const s=g.me,b=s.home,ids=[b.id],point={x:b.x,y:b.y}
 assert(allowed(g,0,'liftOff',{ids}))
 assert(!allowed(g,1,'liftOff',{ids}))
 assert(g.command('liftOff',{ids}))
 assert.equal(s.cap,15)
 assert.equal(s.bases.length,0)
 assert(!s.source('worker').from)
 assert(g.command('fly',{ids,point:{x:25,y:99}}))
 for(let i=0;i<90;i++)g.tick()
 assert.equal(b.x,25);assert(b.air)
 assert(!g.command('land',{ids,point:{x:60,y:70}}))
 assert(g.command('land',{ids,point}))
 for(let i=0;i<90;i++)g.tick()
 assert(!b.air);assert.equal(s.bases.length,1)
 g.command('quit')
 const v=new Viewer(JSON.parse(JSON.stringify(tape(g))))
 assert(v.seek(45).me.home.air)
 assert(!v.seek(g.step).me.home.air)
}
{
 const g=new Game({map:0,race:'T',enemy:'Z',style:1,seed:54,mmr:2500,n:1})
 const s=g.me
 const add=(k,x,y)=>s.newBuilding(k,0,true,{x,y})
 const gate=add('gate',20.5,87.5),lab=add('lab',23,88),fac=add('fac',20.5,99.5)
 gate.addon=lab.id;lab.parent=gate.id
 const lift=b=>g.command('liftOff',{ids:[b.id]})
 s.m=s.g=5000
 assert(s.order('stim'));assert(!lift(gate));s.minus('stim')
 assert(lift(gate));assert(!s.source('stim').from);assert(!s.source('rifle').from)
 assert(lift(fac))
 const at={x:gate.x,y:gate.y}
 assert(!g.command('land',{ids:[fac.id],point:{x:s.home.x,y:s.home.y}}))
 const block=Object.assign(s.spawn('rifle'),at)
 assert(g.command('land',{ids:[fac.id],point:at}))
 for(let i=0;i<110;i++){g.step++;s.tick()}
 assert(fac.air);block.x=40;s.fly(fac)
 assert(!fac.air);assert.equal(lab.parent,fac.id);assert.equal(lab.kind,'flab')
 assert(s.source('blue').from)
 s.home.stage='planet';assert(!lift(s.home))
 assert(!lift(add('cap',19,103)))
 assert(lift(add('port',22.5,104.5)))
}
console.log('起降、占位检查、挂件脱离与重新连接、联机及回放通过')
// A completed building must retain every point of damage, even when a morph ends.
for(const race of 'TZP'){
 const g=new Game({race,enemy:'T',style:1,n:1,map:0,seed:46,mmr:6000})
 const s=g.me,b=s.newBuilding('gate',0,false,{x:20,y:91})
 while(!b.done){g.step++;s.tick()}
 g.damage(b,(b.shield||0)+65,g.ai.home)
 const hp=b.hp
 for(let i=0;i<200;i++){g.step++;s.tick();g.act(s,[],[])}
 assert.equal(b.hp,hp)
 if(race==='Z'){
   s.m=s.g=1000
   assert(s.order('lair'))
   g.damage(s.home,180,g.ai.home)
   const damaged=s.home.hp
   for(let i=0;i<600;i++){g.step++;s.tick()}
   assert.equal(s.home.stage,'lair')
   assert.equal(s.home.hp,damaged)
   assert.equal(s.home.max,2000)
 }
}
