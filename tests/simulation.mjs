import assert from 'node:assert/strict'
import {Game,routes,sites,elo,match,rng,roster,upgrades,buildings,units,skills} from '../dist/engine.mjs'
const make=(race='P',enemy='T')=>new Game({race,enemy,style:2,seed:8933,mmr:6000,bot:6000,n:1})
function run(g,n){while(n-->0&&g.end===-1){if(g.decision)g.command('event');g.tick()}}
assert.equal(elo(1,2500,2500,true),200)
assert.equal(elo(50,2500,2500,false),-20)
assert(Math.abs(elo(1,2500,3500,false))<2)
const r=rng(8),bins=[0,0,0]
for(let i=0;i<1e5;i++)bins[match(2500,r)[1]]++
assert(Math.abs(bins[1]-10000)<500&&Math.abs(bins[2]-5000)<500)
for(const race of 'PTZ'){
 const g=make(race),s=g.me
 assert.equal(s.workers,12);assert.equal(s.cap,race==='Z'?14:15)
 run(g,9);assert(!s.jobs.length)
 run(g,1);assert.equal(s.jobs[0]?.k,'worker')
 run(g,1400);assert.equal(s.up,0);assert(!s.total.some(u=>u.kind!=='cap'))
}
{
 let g=make(),s=g.me
 g.advance(20);assert.equal(g.time,20);assert(!g.decision)
 g.advance(5);assert.equal(g.time,25)
 assert(!s.enqueue('vs'))
 s.m=s.g=5000;s.newBuilding('cap',0,true);s.newBuilding('gate',0,true)
 assert(s.enqueue('core'));assert(!s.enqueue('vs'));s.service();assert(s.enqueue('vs'))
 assert(!s.enqueue('wing'));s.enqueue('gas');s.service();assert.equal(s.count('gas'),1)
 run(g,370);assert(s.count('vs'));assert(s.enqueue('wing'))
}
{
 let g=make(),s=g.me;s.m=s.g=500
 s.newBuilding('cap',0,true);s.newBuilding('gate',0,true);s.newBuilding('core',0,true);s.newBuilding('vc',0,true)
 let u=s.spawn('ray')
 g.command('open',{point:s.home})
 let skill={groups:[u.group],k:'blink',point:{x:u.x+2,y:u.y}}
 assert(!g.command('skill',skill));assert(g.command('switch',{to:'macro'}));assert(g.macro)
 assert(g.command('buy',{k:'blink'}));g.tick();assert(s.active('blink').length)
 assert(g.command('switch',{to:g.fronts[0].id}));assert(g.front)
 run(g,49);assert(!g.fighting);assert.equal(s.workers,12)
 run(g,1220);assert(s.levels.blink);g.command('open',{point:s.home});skill.point={x:u.x+2,y:u.y};assert(g.command('skill',skill))
}
{
 let g=make(),s=g.me;s.pull(0,8);assert.equal(s.miners.length,4)
 let batch=s.army;assert.equal(batch.length,8)
 g.command('split',{groups:[batch[0].group],ids:batch.slice(0,5).map(u=>u.id)})
 assert.equal(new Set(s.army.map(u=>u.group)).size,2)
 g.command('order',{k:'mine',groups:s.army.map(u=>u.group),site:0});run(g,40)
 assert.equal(s.miners.length,12)
}
{
 let g=make(),s=g.me;s.m=100;s.enqueue('base');s.enqueue('gas');s.service();assert.equal(s.count('gas'),0)
 s.minus('base');s.service();assert.equal(s.count('gas'),1)
 let gas=s.active('gas')[0];s.minus('gas');assert(!s.cancel(gas.id))
 s.m=s.g=500;s.newBuilding('cap',0,true);s.newBuilding('gate',0,true);s.newBuilding('core',0,true)
 for(let i=0;i<5;i++)s.spawn('ray')
 s.enqueue('ray');s.enqueue('cap');s.enqueue('warp')
 g.command('open',{point:s.home});run(g,1)
 assert.equal(s.active('ray').length,0);assert(s.active('cap').length);assert(s.active('warp').length)
 run(g,180);assert(s.active('ray').length)
}
{
 let g=make('T'),s=g.me;s.m=s.g=1000;s.newBuilding('cap',0,true)
 s.newBuilding('gate',0,true);s.newBuilding('fac',0,true);s.enqueue('flab');s.service()
 run(g,181);s.enqueue('tank');s.enqueue('tank');s.enqueue('rifle');s.service()
 assert(s.active('tank').length===1&&s.active('rifle').length===1)
}
{
 let g=make(),s=g.me
 g.ai.spawn('rifle',s.home);g.look();assert(g.view().length);assert(!g.fighting)
 run(g,10);assert(g.fighting);g.damage(s.spawn('blade',sites[3]),1,g.ai.units[0])
 assert.equal(g.fronts.length,2);g.command('switch',{to:g.fronts[1].id})
 assert.equal(g.camera,g.fronts[1].id);g.command('switch',{to:'macro'});run(g,10)
 assert(!s.jobs.length);assert(g.macro)
}
console.log('Simulation checks passed',bins)
for(let k of ['templar','dark']){
 let g=make(),s=g.me;s.m=1000;s.g=1000
 s.newBuilding('cap',0,true);s.newBuilding('gate',0,true)
 s.spawn(k);s.spawn(k)
 assert(s.enqueue('archon'));run(g,92)
 let a=s.units.find(u=>u.kind==='archon');assert.deepEqual(a.paid,k==='dark'?[250,250]:[100,300])
 assert.equal(s.score.total,1600)
 g.step=11999;g.tick();assert.equal(g.end,0)
}
{
 let g=make('T');g.ai.jobs=[];g.step=11999;g.tick();assert.equal(g.end,2);assert.equal(g.delta,0)
}
{
 const g=make('T','P'),s=g.me
 const u=g.ai.spawn('ray',s.home);g.look()
 g.act(g.ai,s.units.concat(s.buildings),[])
 assert(g.missiles.length>0);assert(!g.fighting)
 run(g,4);assert(g.fighting)
 g.command('switch',{to:'macro'})
 assert(g.command('open',{point:sites[6]}))
 assert.equal(g.fronts.length,2);assert.equal(g.front.x,sites[6].x)
}
