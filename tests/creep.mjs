import assert from 'node:assert/strict'
import {Game} from '../dist/engine.mjs'
const g=new Game({race:'Z',enemy:'T',map:0,style:0,n:1,mmr:6100,seed:11,workers:false})
const s=g.me,b=s.newBuilding('base',1,true)
const cast=(k,p)=>g.command('ability',{k,point:{x:p.x,y:p.y}})
const q=Object.assign(s.spawn('queen'),{x:22,y:93,energy:70})
assert(!cast('inject',b))
assert(cast('inject',s.home))
assert(!cast('inject',s.home))
g.step=40
s.spawn('queen',b)
assert(cast('inject',b))
assert.equal(s.home.injectAt,29);assert.equal(b.injectAt,33)
assert(cast('creep',{x:24,y:93}))
const node=s.buildings.at(-1)
assert.equal(node.kind,'tumor')
for(let i=0;i<160;i++)g.tick()
assert(s.count('tumor')>=2)
const test=(x,y)=>{
 const u=Object.assign(s.spawn('queen'),{x,y,order:'move',dest:{x:x+1,y}})
 g.act(s,[],[])
 return u.x-x
}
assert(test(22,93)>test(72,58)*2)
for(const t of s.buildings.filter(b=>b.kind==='tumor'))g.damage(t,200,g.ai.home)
for(let i=0;i<130;i++)g.tick()
assert.equal(s.count('tumor'),0)
console.log('Independent inject, creep propagation, removal and movement passed')
{
 const g=new Game({race:'Z',enemy:'P',mmr:6200,n:1,seed:40,style:0,map:1})
 const s=g.me
 s.m=s.g=1000;s.home.stage='lair'
 const first=s.total.find(u=>u.kind==='cap'),second=s.spawn('cap')
 assert(first.air&&first.hp>0)
 assert(g.command('buy',{k:'overseer',ids:[second.id]}))
 assert(g.command('buy',{k:'transportCap',ids:[]}))
 const cap=s.cap
 s.service()
 assert.equal(s.active('transportCap').length,1)
 assert.equal(s.cap,cap)
 for(let i=0;i<122;i++){g.step++;s.tick()}
 const ship=s.army.find(u=>u.kind==='transportCap')
 assert(s.army.some(u=>u.kind==='overseer'))
 const q=Object.assign(s.spawn('queen'),{x:ship.x,y:ship.y})
 assert(g.command('skill',{k:'load',members:[ship.id]}))
 assert.equal(q.cargo,ship.id)
 assert(g.command('skill',{k:'unload',members:[ship.id]}))
 assert.equal(q.cargo,0);assert.equal(s.cap,cap)
}
{
 const g=new Game({race:'Z',enemy:'Z',mmr:6200,n:1,seed:11,style:0,map:1})
 const u=Object.assign(g.me.spawn('mite'),{x:157,y:23,order:'move',dest:{x:152,y:23}})
 g.act(g.me,[],[])
 assert(157-u.x>.5,'shared creep accelerates either side in a mirror')
 const z=new Game({race:'T',enemy:'Z',mmr:6200,n:1,seed:11,style:0,map:1})
 const b=z.me.newBuilding('gate',0,true,{x:21.5,y:94.5})
 assert(z.command('liftOff',{ids:[b.id]}))
 const p={x:156,y:23}
 Object.assign(b,p)
 assert(!z.command('land',{ids:[b.id],point:p}))
 assert.equal(z.me.flightBlock(b),'')
 assert(z.command('land',{ids:[b.id],point:{x:21.5,y:94.5}}))
}
for(let map=0;map<3;map++)for(const reverse of [false,true]){
 const g=new Game({race:'Z',enemy:'T',mmr:6250,n:1,seed:11,style:0,map,reverse,peer:{style:1,n:1,workers:false},workers:false})
 const s=g.me,site=g.sites[s.spawnSide*7+3],d=s.direction
 s.newBuilding('base',s.spawnSide*7+1,true)
 const launch={x:site.x-10*d,y:site.y+4*d}
 const parent=s.newBuilding('tumor',site.id,true,launch)
 Object.assign(parent,{buried:true,r:.52,spreadAt:15})
 const queen=Object.assign(s.spawn('queen'),{x:site.x-6*d,y:site.y,energy:100})
 for(let i=0;i<160;i++)g.tick()
 assert(s.count('tumor')>=2)
 assert(!g.command('ability',{k:'creep',ids:[queen.id],point:{x:site.x,y:site.y}}))
 for(const b of s.buildings.filter(b=>b.kind==='tumor'))for(const v of g.sites){
   const x=Math.abs(b.x-v.x),y=Math.abs(b.y-v.y)
   assert(x>=3.1||y>=3.1)
   assert(x>=1.6||Math.abs(y-8)>=1.6)
 }
 s.m=500
 assert.equal(s.nextSite().id,site.id)
 assert(s.order('base'),s.reason('base'))
 assert(s.buildings.some(b=>b.kind==='base'&&b.site===site.id))
}
console.log('New hatchery starts after creep reaches the third on both sides of all maps')
{
 const g=new Game({race:'Z',enemy:'P',map:0,mmr:6000,n:1,style:1,seed:444,workers:false,peer:{n:1,style:1,workers:false}})
 const s=g.me,q=Object.assign(s.spawn('queen'),{x:22,y:93})
 const at={x:24,y:93}
 assert(g.command('ability',{k:'creep',point:at,ids:[q.id]}))
 const root=s.buildings.at(-1)
 const unit=Object.assign(g.ai.spawn('ray'),{x:26,y:93,order:'stop',hp:10000})
 g.look();assert(g.ai.visible.has(root.id))
 for(let i=0;i<90;i++)g.tick()
 assert(root.buried&&!g.ai.visible.has(root.id))
 for(let i=0;i<70;i++)g.tick()
 const child=s.buildings.at(-1)
 assert(root.spent&&child!==root&&!child.buried)
 Object.assign(unit,{x:child.x+3,y:child.y,order:'hold',target:child.id})
 g.look();assert(g.ai.visible.has(child.id))
 for(let i=0;i<200;i++)g.tick()
 assert(child.dead&&root.spent&&s.count('tumor')===1)
 const base=s.newBuilding('base',3,false);base.end=g.time+.1;g.tick()
 const pad={x:base.x-10,y:base.y}
 assert(!s.legal('gate',pad))
 for(let i=0;i<250;i++)g.tick()
 assert(s.legal('gate',pad))
}
console.log('Vulnerable sprouts, spent parent and gradual expansion coverage passed')
