import {Game,dist} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
for(const enemy of 'TZP'){
 const opts={race:enemy==='Z'?'P':'Z',enemy,map:1,mmr:6222,bot:6333,n:1,style:1,seed:33}
 const g=new Game(opts)
 assert.equal(g.ai.route.name,new Game({...opts,seed:999}).ai.route.name)
 let mid=false
 for(let i=0;i<3800;i++){
  g.tick()
  if(i%10===0&&g.ai.army.some(u=>u.patrol&&Math.abs(u.x-90)<24))mid=true
 }
 assert(mid,enemy+' did not contest midfield')
 const scouts=g.events.filter(e=>e[1]==='assign'&&e[3]==='scout')
 assert(scouts.length>=2)
 for(const event of scouts.slice(1)){
  const unit=g.ai.units.find(u=>u.id===event[4][0])
  if(unit)assert.notEqual(unit.kind,'worker')
 }
 assert(g.ai.army.filter(u=>u.kind==='queen'&&!u.expedition).every(u=>g.ai.bases.some(b=>dist(b,u)<24)))
}
console.log('Matchup selection and three races contesting midfield passed')
