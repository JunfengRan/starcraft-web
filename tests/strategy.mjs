import assert from 'node:assert/strict'
import {Game} from '../dist/engine.mjs'
const make=(race,enemy,map=0)=>new Game({race,enemy,map,style:1,seed:76,mmr:6300,bot:6500,n:1,sparring:{seed:321}})
for(const [enemy,kinds] of [['T',['tank','mine','raven','lift','reaper']],['P',['spire','templar','storm']],['Z',['den','lurkerDen','lurker']]]){
 const g=make('T',enemy,{T:0,P:2,Z:1}[enemy])
 while(g.step<7500&&g.end<0)g.tick()
 const paid=g.events.filter(e=>e[1]==='paid'&&e[2]===1).map(e=>e[3])
 for(const k of kinds)assert(paid.includes(k),enemy+' did not pay for '+k)
}
console.log('All three tech transitions paid from normal build queues')
{
 const g=make('T','T'),a=g.ai
 const put=(s,k,x)=>Object.assign(s.spawn(k),{x,y:58})
 const target=put(g.me,'tank',68)
 const tank=put(a,'tank',81),second=put(a,'tank',86)
 g.look()
 assert(!a.visible.has(target.id))
 put(a,'jet',77)
 const lib=put(a,'liberator',76)
 const raven=put(a,'raven',75);raven.energy=100;a.levels.matrix=1
 g.look();g.tacticalAI()
 assert(a.visible.has(target.id)&&tank.mode&&tank.target===target.id)
 assert(second.order==='move'&&!second.mode)
 assert(lib.mode&&lib.target===target.id)
 assert(target.stun>0)
 g.act(a,[target],[])
 assert(g.missiles.some(m=>m.sourceId===tank.id&&m.target===target.id))
 assert(target.hp<target.max)
}
{
 const g=make('T','P')
 const u=Object.assign(g.ai.spawn('templar'),{x:75,y:58,energy:100})
 g.ai.levels.storm=1
 for(let i=0;i<4;i++)Object.assign(g.me.spawn('rifle'),{x:70+i*.3,y:58})
 g.look()
 // The caster is protected by a nearby front line.
 for(let i=0;i<5;i++)Object.assign(g.ai.spawn('ray'),{x:75,y:58})
 g.tacticalAI()
 assert(g.zones.some(z=>z.type==='storm'))
}
{
 const g=make('T','T'),s=g.ai
 const place=(a,k,x)=>Object.assign(a.spawn(k),{x,y:58,energy:90})
 const target=place(g.me,'tank',76)
 const ravens=[place(s,'raven',80),place(s,'raven',81)]
 s.levels.matrix=1
 g.look();g.tacticalAI()
 assert(target.stun>0)
 assert.equal(ravens.filter(u=>u.energy<75).length,1)
 const tank=place(s,'tank',82),marine=place(s,'rifle',82),ship=place(s,'lift',83)
 tank.hp=10;marine.hp=20
 g.act(s,[],[])
 assert(marine.hp>20&&ship.energy<90)
 assert.equal(tank.hp,10)
}
// Scouting, not the hidden army, determines the response. Expire stale sightings.
{
 const g=make('T','Z'),s=g.ai
 g.step=1900
 s.m=s.g=3000
 s.newBuilding('gate',s.home.site,true)
 const bio=Array.from({length:10},()=>g.me.spawn('rifle'))
 g.look();g.manageBot()
 assert.equal(s.counter.banes,0)
 Object.assign(s.spawn('overseer'),{x:90,y:58})
 for(const u of bio)Object.assign(u,{x:88,y:58})
 g.step+=10;g.look();g.manageBot()
 assert(s.counter.banes>=7&&s.count('burst')>0)
 s.buildings.find(b=>b.kind==='burst').done=true
 for(let i=0;i<8;i++)s.spawn('mite')
 g.step+=10;g.manageBot()
 assert(s.active('bomb').length)
 for(const u of bio)Object.assign(u,{x:g.me.home.x,y:g.me.home.y})
 g.step+=710;g.look();g.strategy()
 assert.equal(s.counter.banes,0)
}
