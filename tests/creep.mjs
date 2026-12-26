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
