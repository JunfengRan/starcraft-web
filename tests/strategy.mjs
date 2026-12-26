import assert from 'node:assert/strict'
import {Game} from '../dist/engine.mjs'
const make=(race,enemy,map=0)=>new Game({race,enemy,map,style:1,seed:76,mmr:6300,bot:6500,n:1,sparring:{seed:321}})
for(const [enemy,kinds] of [['T',['tank','mine','raven','lift','reaper']],['P',['spire','templar','storm']],['Z',['den','lurkerDen','lurker']]]){
 const g=make('T',enemy,{T:0,P:2,Z:1}[enemy])
 while(g.step<7500&&g.end<0)g.tick()
 const paid=g.events.filter(e=>e[1]==='paid'&&e[2]===1).map(e=>e[3])
 for(const k of kinds)assert(paid.includes(k),enemy+' did not pay for '+k)
}
console.log('All three tech transitions paid from normal build queues')
