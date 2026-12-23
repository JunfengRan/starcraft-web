import {Game,sites} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
const g=new Game({race:'T',enemy:'T',mmr:6000,bot:6000,style:1,n:1,seed:214})
for(const s of g.sides){
 s.jobs=[]
 for(let i=0;i<24;i++)s.newBuilding('cap',s.id*7,true)
 for(let j=0;j<188;j++)s.spawn('rifle',{x:s.id?95:85,y:[21,58,95][j%3]})
 assert.equal(s.pop,200)
}
g.look()
const start=performance.now()
let switches=0,max=0
for(let i=0;i<300;i++){
 if(g.fighting&&i%3===0){
   const destination=g.front? 'macro':g.fronts[i%g.fronts.length].id
   assert(g.command('switch',{to:destination}));assert.equal(g.camera,destination);switches++
 }
 g.tick()
 max=Math.max(max,g.fronts.length)
 for(let s of g.sides)assert(s.units.every(u=>Number.isFinite(u.x+u.y+u.hp)))
}
assert(max>=3&&switches>=10)
console.log({switches,max,elapsed:performance.now()-start,seconds:g.time})
