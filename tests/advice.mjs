import {Game} from '../dist/engine.mjs'
import {advice,applyAdvice,strategies} from '../dist/advice.mjs'
import {Viewer,tape} from '../dist/replay.mjs'
import assert from 'node:assert/strict'

for(const race of 'PTZ')for(const enemy of 'PTZ'){
 const g=new Game({race,enemy,mmr:2500,bot:4000,n:1,style:1,seed:101})
 const opening=advice(g)
 assert.equal(!!opening,!!strategies[race+enemy])
 if(!opening)continue
 // No peeking through fog or modifying the match when previewing.
 const enemyUnits=g.ai.units
 g.ai.units=[]
 assert.deepEqual(advice(g),opening)
 g.ai.units=enemyUnits
 assert.equal(g.commands.length,0)
 assert.equal(g.me.queue.length,0)
 while(g.step<3200&&g.end===-1){
   if(g.step%100===0){
     if(g.fighting)g.command('switch',{to:'macro'})
     const a=advice(g)
     assert(a.items.every(k=>!g.me.lock(k)))
     applyAdvice(g,a)
   }
   g.tick()
 }
 if(g.end<0)g.command('quit')
 const recording=tape(g)
 assert(g.commands.some(([,c])=>c==='buy'))
 const replay=new Viewer(JSON.parse(JSON.stringify(recording))).seek(g.step)
 assert.deepEqual(tape(replay).summary,recording.summary)
}
console.log('Advice respects vision, tech locks and command replay')

for(const style of [0,1,2,3]){
 const g=new Game({race:'P',enemy:'T',mmr:2500,bot:6500,n:1,style,seed:113})
 g.step=800
 assert.equal(advice(g).items.includes('base'),style!==0)
}
