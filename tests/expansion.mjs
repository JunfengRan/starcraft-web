import {Game} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
const g=new Game({map:0,race:'T',enemy:'Z',style:1,seed:54,mmr:2500,n:1})
const s=g.me
s.m=s.g=5000
const add=(k,x,y)=>s.newBuilding(k,0,true,{x,y})
const gate=add('gate',9.5,88.5),fac=add('fac',20.5,88.5),lab=add('lab',12,89)
gate.addon=lab.id;lab.parent=gate.id
const ids=[gate.id,fac.id]
assert(s.order('stim'));assert(!g.command('swap',{ids}));assert.equal(gate.addon,lab.id)
s.minus('stim');assert(g.command('swap',{ids}));assert.equal(fac.addon,lab.id)
assert.equal(lab.kind,'flab');assert(!s.lock('blue'));assert(s.lock('stim'))
assert(s.order('blue'))
const tower=add('sensor',72,58)
const u=g.ai.spawn('mite');Object.assign(u,{x:89,y:58})
g.look();assert(!s.visible.has(u.id));assert(s.radar.some(p=>p.x===89&&p.y===58&&!p.kind))
tower.dead=true;g.look();assert(!s.radar.length)
console.log('Busy swap rejection, atomic transfer, research and anonymous radar passed')
