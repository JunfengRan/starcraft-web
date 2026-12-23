import {Game} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
const make=enemy=>new Game({map:0,race:'P',enemy,style:1,seed:26,n:1,mmr:2500,bot:6000})
for(const race of 'TZP'){
 const g=make(race),s=g.ai,b=s.home
 g.step=600
 const caster=race==='Z'?s.spawn('queen'):b
 if(race==='T')b.stage='orbital'
 if(race==='P')s.jobs.push({src:b.id,k:'worker',end:80})
 caster.energy=0
 assert.equal(s.ability(false),false,race+' spent no energy')
 const energy=race==='Z'?25:50
 caster.energy=energy
 if(race==='Z'){
   const other=s.newBuilding('base',8,true)
   const before=b.larva
   Object.assign(caster,{x:90,y:58})
   assert.equal(s.ability(false),false)
   Object.assign(caster,{x:b.x+4,y:b.y})
   assert(s.ability(false))
   assert.equal(b.larva,before)
   assert.equal(b.injectAt,89)
   assert(!other.injectAt)
 }else if(race==='P'){
   assert(s.ability(false));assert.equal(b.boostUntil,80);assert.equal(s.boosted,0)
 }else{
   assert(s.ability(false));assert.deepEqual(b.mules,[124]);assert.equal(s.mule,0)
 }
 assert.equal(caster.energy,0)
 assert(!s.ability(false))
 assert.equal(g.me.home.energy,50)
}
console.log('AI macro uses the same energy, delayed larvae and single-target rules as the player')
// A sweep refreshes only the caster's vision. The other controller should not
// receive a newer scouting frame just because it ran after the sweep.
{
 const g=new Game({race:'T',enemy:'P',style:0,map:0,n:1,mmr:2500,bot:6000,seed:26})
 const s=g.me
 s.home.stage='orbital'
 const visitor=s.spawn('rifle')
 Object.assign(visitor,{x:g.ai.home.x+4,y:g.ai.home.y})
 g.look()
 const before=visitor.x
 visitor.x+=1
 g.step=1
 assert(g.command('ability',{k:'scan',point:{x:g.ai.home.x,y:g.ai.home.y}}))
 assert.equal(g.ai.seen.get(visitor.id).x,before)
 g.look()
 assert.equal(g.ai.seen.get(visitor.id).x,visitor.x)
}
