import {Game,sites} from '../dist/engine.mjs'
import {Viewer,tape,validate} from '../dist/replay.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const state=g=>JSON.stringify([g.end,g.step,g.camera,g.fronts,g.shots,g.sides.map(s=>[s.jobs,s.queue,s.pop,s.units,s.buildings,s.m,s.g,s.levels,[...s.seen],s.rand.state()])])
let g=new Game({race:'P',enemy:'T',n:1,style:2,seed:8933,mmr:2500})
let samples=new Map()
while(g.end===-1&&g.step<11000){
 if(g.step===100)for(const k of ['gate','gas'])g.command('buy',{k})
 if(g.step===950)g.command('open',{point:sites[0]})
 if(g.step===953)g.command('switch',{to:'macro'})
 if(g.step===958)g.command('switch',{to:g.fronts[0].id})
 if(g.step%250===0&&g.me.count('gate',true))g.command('buy',{k:'blade'})
 if(g.step%237===0||[950,953,958,999].includes(g.step))samples.set(g.step,state(g))
 g.tick()
}
if(g.end<0)g.command('quit')
samples.set(g.step,state(g))
let a=JSON.parse(JSON.stringify(tape(g)))
let viewer=new Viewer(a)
for (let t of [...samples.keys(),...Array.from(samples.keys()).reverse()])assert(state(viewer.seek(t))===samples.get(t),'drift '+t)
assert.throws(()=>validate({...a,version:'broken'}))
assert.throws(()=>validate({...a,commands:[[0,'skill',{k:'__proto__'}]]}))
console.log(samples.size,'checkpoints forward and back',a.steps,a.battles.length)
if(process.argv.includes('--example'))writeFileSync('tests/example.json',JSON.stringify(a))
