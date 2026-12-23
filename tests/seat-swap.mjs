// Diagnostic only. Keep the physical spawn, the decision streams and the
// order of fire unchanged. Swap array indices, never use these games as wins.
import assert from 'node:assert/strict'
import {Game} from '../dist/engine.mjs'
for(const [race,route,left,right] of [
 ['T',3,2995253516,3999354715], // opponent scan on frame 6050
 ['Z',0,4133694628,2155751091],
 ['P',0,2150013373,4042433402]
]){
 const make=(reverse,seed,other)=>new Game({race,enemy:race,map:0,reverse,style:0,n:1,mmr:6000,bot:6000,
   validation:true,seed,route,sparring:{seed:other,route}})
 const a=make(false,right,left),b=make(true,left,right)
 b.initiative=()=>1-a.initiative()
 while(a.end<0){
   a.tick();b.tick()
   assert.equal(a.step,b.step)
   for(let i=0;i<2;i++){
     const x=a.sides[i],y=b.sides[1-i]
     assert.equal(x.m,y.m)
     assert.equal(x.g,y.g)
     assert.equal(x.rand.state(),y.rand.state())
     assert.equal(x.units.length,y.units.length)
     for(let k=0;k<x.units.length;k++){
       const u=x.units[k],v=y.units[k]
       if(u.kind!==v.kind||u.x!==v.x||u.y!==v.y||u.hp!==v.hp||u.shield!==v.shield)
         assert.fail([race,a.step,i,k].join(' '))
     }
   }
 }
 assert.equal(a.end===2?2:1-a.end,b.end)
 console.log(race,a.step,'frames matched after seat swap')
}
