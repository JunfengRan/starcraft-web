import {Match,settings} from '../dist/link.mjs'
import {tape,Viewer} from '../dist/replay.mjs'
import assert from 'node:assert/strict'
const local={race:'P',style:1,n:1,mmr:2500,assist:false,workers:true}
const opt=settings(local,{...local,race:'T',n:50},1,991)
const a=new Match(opt,0),b=new Match(opt,1)
assert(a.add(1,1,'buy',{k:'gas'}));assert(!a.add(1,1,'buy',{k:'gas'}))
assert(!a.add(1,2,'buy',{k:'vs'}))
assert(a.add(0,1,'buy',{k:'gas'}))
a.advance(270);b.receive(0,a.log,270)
b.receive(0,a.log,270)
assert.deepEqual(tape(a.g).summary,tape(b.g).summary)
a.add(0,2,'workers',{enabled:false});a.advance(300)
b.advance(450);a.advance(450)
b.receive(2,a.log.slice(2),450)
assert.deepEqual(tape(a.g).summary,tape(b.g).summary)
a.add(1,4,'quit',{});a.advance(451);b.receive(3,a.log.slice(3),450)
assert.equal(b.g.end,0)
a.score();b.score();assert.equal(a.g.delta,200);assert.equal(b.g.delta,-20)
assert.deepEqual(a.g.commands,b.g.commands)
new Viewer(tape(b.g)).seek(450)
console.log('Deduplication, reconnect, both Elo scores and playback passed')

const guest=new Viewer({...tape(b.g),seat:1})
for(const t of [420,20,450]){
  assert.equal(guest.seek(t).me.id,1)
  assert.equal(guest.g.me.race,'T')
}
assert.throws(()=>new Viewer({...tape(b.g),seat:2}))
{
 const host=new Match(opt,0),guest=new Match(opt,1)
 const members=[guest.g.me.miners[0].id]
 for(const [i,k] of ['move','attack','stop'].entries())
   assert(host.add(1,i+1,'order',{members,k,point:{x:95,y:54},shift:i>0}))
 host.advance(10);guest.receive(0,host.log,10)
 const worker=g=>g.sides[1].units.find(u=>u.id===members[0])
 assert.equal(worker(host.g).order,'stop')
 assert.deepEqual(worker(host.g),worker(guest.g))
}
