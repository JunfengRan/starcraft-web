import {Game} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
for(const race of 'TZP')for(const reverse of [false,true]){
 const g=new Game({race:'Z',enemy:race,map:0,reverse,n:1,style:1,seed:88,mmr:6500,bot:6500})
 const a=g.ai,home=a.home,second=a.newBuilding('base',a.spawnSide*7+1,true)
 const add=(s,k,b)=>Object.assign(s.spawn(k),{x:b.x+4*a.direction,y:b.y})
 const ground=Array.from({length:5},()=>add(a,{T:'armor',P:'blade',Z:'shell'}[race],second))
 const line=Array.from({length:15},()=>add(a,{T:'rifle',P:'ray',Z:'needle'}[race],g.me.home))
 g.assign(line,'attack',g.me.home)
 const patrol=add(a,line[0].kind,home)
 const drop=add(a,'lift',home)
 g.assign([drop],'drop',g.me.home)
 const raid=Array.from({length:5},()=>add(g.me,'mite',home))
 const check=()=>{g.look();g.strategy()}
 g.step=1100
 check()
 assert(a.defendUntil>g.time)
 assert(patrol.guard)
 assert(line.every(u=>!u.guard&&u.dest?.id===g.me.home.id))
 assert.equal(drop.order,'drop')
 const air=add(g.me,'bat',second)
 g.step+=10;check()
 assert(a.army.some(u=>u.guard?.x===air.x))
 assert(ground.every(u=>u.guard?.x!==air.x))
 assert(a.army.some(u=>u.guard?.x===raid[0].x))
 assert(line.filter(u=>!!u.guard).length<5)
 for(const u of [...raid,air])u.dead=true
 g.step+=60;check()
 assert(a.army.every(u=>!u.guard))
 assert(line.every(u=>u.dest?.id===g.me.home.id))
 for(let i=0;i<50;i++)add(g.me,'shell',home)
 g.step+=10;check()
 assert(line.every(u=>u.guard))
 assert.equal(drop.order,'drop')
}
console.log('轻袭保留主力、两矿分防、对空、解除警报、重兵回援及保护空投通过')
