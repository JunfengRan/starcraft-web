import {advice,applyAdvice} from '../dist/advice.mjs'
import {Game,sites,roster} from '../dist/engine.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const ran=[]
const mode=process.argv[5]
const control=mode==='control'
for(const offset of (mode==='validation'?[50000,60000,70000]:mode==='elite'?[80000]:[10000])){
let i=0
for(const race of 'PTZ')for(const enemy of 'PTZ')for(let style=0;style<4;style++)for(const bot of (mode==='elite'?[6000,6500,7000]:[2500,4000,6000]))for(let seed=1;seed<=3;seed++){
 if((i++)%(+process.argv[3]||1)!==(+process.argv[2]||0))continue
 let g=new Game({race,enemy,mmr:2500,n:1,bot,style,seed:offset+i},false,control||mode==='opening')
 g.quiet=true
 let s=g.me,a=g.ai
 const bank=bot>=6000?{early:0,unmaxed:0}:null
 const snapshot=()=>({time:g.time,minerals:a.m,gas:a.g,supply:a.pop,cap:a.cap,workers:a.workers,
   jobs:a.jobs.map(j=>j.k),buildings:a.buildings.map(b=>b.kind+(b.done?'':'*')),response:a.response})

 while(g.end<0&&g.time<1200){
 if(g.decision)g.command('event')
 if(g.step%100===0){
 if(g.fighting)g.command('switch',{to:'macro'})
 const plan=control?null:advice(g)
 if(plan)applyAdvice(g,plan)
 else {
 function buy(k,n=1){if(s.all(k).length<n)g.command('buy',{k})}
 if(!s.count('gate'))buy('gate')
 if(!s.count('gas'))buy('gas')
 if(s.count('gate',true)){
 for(const k of ({P:['core','vr','forge'],T:['fac','flab','eng'],Z:['nest','evo']})[race])if(!s.count(k))buy(k)
 if(s.bases.length===1&&g.time>[240,160,105,75][style])buy('base')
 if(g.time>165)buy('up')
 if(race!=='Z'&&s.count('gate')<4&&s.m>=150)buy('gate')
 if(s.queue.length<9){buy(roster[race][0],3);buy(({T:'tank',Z:'shell',P:'ray'})[race],2)}
 }
 let troops=s.army.filter(u=>u.kind!=='cap')
 if(g.time%50===0&&troops.length>2)g.command('order',{groups:[...new Set(troops.map(u=>u.group))],point:sites[7+Math.floor(g.time/150)%3],k:'attack'})
 }
 for(let a of g.sides){assert(a.m>=-.001&&a.g>=-.001&&Number.isFinite(a.pop));assert(a.units.every(u=>Number.isFinite(u.x+u.y+u.hp)))}
 }
 g.tick()
 if(bank){
   const total=a.m+a.g
   if(g.time<300){
     bank.early=Math.max(bank.early,total)
     if(total>1000)bank.beforeFive??=snapshot()
   }
   if(total>bank.unmaxed&&a.pop<200){
     bank.unmaxed=total
     if(total>2000)bank.beforeMax??=snapshot()
   }
 }
 }
 if(bank)assert.equal(a.report.miss+a.report.late,0)
 ran.push([race+enemy,style,bot,g.opt.seed,g.time,g.end,g.battles.length,g.ai.report.paid,g.me.report.manual,bank])
 if(ran.length%5===0)console.log(ran.length,ran.at(-1).slice(0,9).join(' '))
}
}
writeFileSync(process.argv[4]||'dist/grid.json',JSON.stringify(ran))
