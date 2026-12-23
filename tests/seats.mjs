import {Game,sites} from '../dist/engine.mjs'
import {Viewer,tape} from '../dist/replay.mjs'
import assert from 'node:assert/strict'
const opt={race:'T',enemy:'Z',style:1,n:1,mmr:900,seed:91,bot:6200,peer:{n:20,style:2,assist:false,workers:true}}
const a=new Game(opt),b=new Game({...opt,mmr:6000})
b.seat(1)
const state=g=>JSON.stringify(g.sides.map(s=>[s.units,s.queue,s.jobs,s.buildings,s.m,s.g,[...s.seen]]))
for(const g of [a,b]){
 g.advance(20);assert.equal(g.step,0)
 g.as(0,()=>g.command('workers',{enabled:false}))
 g.as(1,()=>g.command('open',{point:sites[7]}))
 assert(!g.as(0,()=>g.fighting))
 for(let i=0;i<800;i++){
   if(i===110)g.as(1,()=>g.command('buy',{k:'gate'}))
   if(i===260)g.as(0,()=>g.command('workers',{enabled:true}))
   g.tick()
 }
 assert.equal(g.sides[1].report.miss+g.sides[0].report.late,0)
 g.as(1,()=>g.command('quit'))
 assert.equal(g.end,0)
}
assert.equal(state(a),state(b))
const v=new Viewer(tape(a));v.seek(800);v.seek(60);assert.equal(state(v.seek(800)),state(a))
const c=new Game({...opt,peer:undefined})
for(const [s,n] of [[c.me,1000],[c.ai,399]])Object.defineProperty(s,'strength',{value:n,writable:true})
c.me.income=[600];c.ai.income=[299]
function advance(n){while(n--){c.step++;c.surrenderCheck()}}
advance(301);assert(!c.offered);advance(1);assert(c.offered)
c.command('deny');advance(4);assert(!c.offered)
c.ai.strength=400;advance(1);assert(!c.weak);c.ai.strength=399
advance(300);c.ai.income=[300];advance(1);assert(!c.weak)
c.ai.income=[299];advance(302);assert(c.command('accept'));assert.equal(c.end,0)
console.log('Independent human seats, MMR, replay, surrender boundaries passed')
