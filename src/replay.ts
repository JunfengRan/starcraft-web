import {skyMargin,resetGrid} from './terrain'
import {macroSkills} from './macro'
import {Game,routes,cost,skills,labels,rng,buildings,units,upgrades,sites} from './engine'
export const VERSION='rift-3.7'
const STRATEGY='rift-3.6'
const OPS='rift-3.5'
const FIELD='rift-3.4'
const ORDERS='rift-3.3'
const PREVIEW='rift-3.2'
const OLD_MAPS='rift-3.1'
const EARLY='rift-3',V1='rift-2.5.0',PREVIOUS='rift-2.4.0',PRIOR='rift-2.3.0',LEGACY='rift-2.2.0'
export function tape(g:Game){
 return {version:VERSION,stamp:Date.now(),opt:{...g.opt,route:g.pick},rating:g.ai.mmr,steps:g.step,commands:g.commands,battles:g.battles,events:g.events,summary:[g.end,g.why,g.sides.map(s=>[s.workers,s.pop,Math.round(s.m*100),Math.round(s.g*100),s.strength,s.score.total])]}
}
export function validate(a){
 const o=a?.opt
 const integer=(x,max=10000000000)=>Number.isSafeInteger(x)&&x>=0&&x<=max
 const check=(ok)=>{if(!ok)throw Error('录像不兼容或已损坏')}
 check([VERSION,STRATEGY,OPS,FIELD,ORDERS,PREVIEW,OLD_MAPS,EARLY,V1,PREVIOUS,PRIOR,LEGACY].includes(a?.version)&&o&&['P','T','Z'].includes(o.race)&&['P','T','Z'].includes(o.enemy)&&integer(o.style,3)&&integer(o.seed)&&Number.isFinite(o.mmr)&&integer(o.n)&&o.n>0&&integer(o.route,9)&&routes[o.race+o.enemy]?.[o.route]&&integer(a.steps,12000)&&(o.bot===undefined||Number.isFinite(o.bot))&&integer(a.stamp,9e15))
 check(o.assist===undefined||[VERSION,STRATEGY,OPS,FIELD,ORDERS,PREVIEW,OLD_MAPS,EARLY,V1].includes(a.version)&&typeof o.assist==='boolean')
 check(Array.isArray(a.commands)&&a.commands.length<=50000&&Array.isArray(a.battles)&&a.battles.every(n=>integer(n,a.steps)))
 check(Array.isArray(a.summary)&&[0,1,2].includes(a.summary[0]))
 check(o.map===undefined||integer(o.map,2))
 check(a.seat===undefined||integer(a.seat,o.peer?1:0))
 check(o.workers===undefined||typeof o.workers==='boolean')
 if(o.peer)check([VERSION,STRATEGY,OPS,FIELD,ORDERS,PREVIEW,OLD_MAPS,EARLY].includes(a.version)&&integer(o.peer.style,3)&&integer(o.peer.n)&&Number.isFinite(o.bot)&&typeof o.peer.workers==='boolean'&&typeof o.peer.assist==='boolean')
 if(o.sparring){
   const left=o.sparring
   check(!o.peer&&o.map!=null&&[VERSION,STRATEGY,OPS,FIELD,ORDERS,PREVIEW,OLD_MAPS].includes(a.version)&&integer(left.seed,4294967295)&&
     (left.route==null||integer(left.route,9))&&(left.opening==null||integer(left.opening,500))&&
     !o.assist&&a.commands.length===0)
 }
 const keys=new Set([...buildings(o.race),...units(o.race),...upgrades[o.race]])
 const pad=[VERSION,STRATEGY].includes(a.version)?skyMargin:0
 let last=0
 for(let [t,c,b,seat=0] of a.commands){
 check(integer(seat,o.peer?1:0))
 const race=seat?o.enemy:o.race
 const allowed=seat?new Set([...buildings(race),...units(race),...upgrades[race]]):keys
 check(integer(t,a.steps)&&t>=last&&['liftOff','fly','land','swap','depot','workers','event','open','switch','buy','minus','ability','rally','scout','pull','merge','split','order','skill','quit','accept','deny','lens'].includes(c)&&b&&typeof b==='object')
 last=t
 for(const k of ['ids','groups','members'])if(b[k]!=null)check(Array.isArray(b[k])&&b[k].length<=500&&b[k].every(v=>integer(v)))
 if(b.keys!=null)check(Array.isArray(b.keys)&&b.keys.length<=500&&b.keys.every(x=>keys.has(x)))
 if(b.site!=null)check(integer(b.site,13))
 if(b.from!=null)check(integer(b.from,13))
 if(b.point)check(Number.isFinite(b.point.x)&&Number.isFinite(b.point.y)&&b.point.x>=-pad&&b.point.x<=180+pad&&b.point.y>=-pad&&b.point.y<=116+pad)
 if(['liftOff','fly','land'].includes(c))check([VERSION,STRATEGY,OPS,FIELD].includes(a.version)&&race==='T'&&b.ids?.length===1&&(c==='liftOff'||b.point))
 if(c==='lens')check(b.point&&Number.isFinite(b.zoom)&&b.zoom>=.7&&b.zoom<=7)
 if(c==='ability'&&a.version!==LEGACY)check(b.point&&macroSkills[race].some(x=>x[0]===b.k))
 if(c==='skill')check(Object.hasOwn(skills,b.k))
 if(b.shift!=null)check(typeof b.shift==='boolean'&&[VERSION,STRATEGY,OPS,FIELD,ORDERS,PREVIEW,OLD_MAPS,EARLY,V1].includes(a.version)&&['order','skill'].includes(c))
 if(c==='order')check(([VERSION,STRATEGY,OPS,FIELD,ORDERS].includes(a.version)&&b.k==='stop')||['scout','attack','move','hold','back','push','flank','kite','focus','mine','raid'].includes(b.k))
 if(['buy','minus','scout'].includes(c))check(allowed.has(b.k))
 if(['scout','rally','pull'].includes(c))check(integer(b.site,13))
 if(c==='pull')check(integer(b.n,500))
 if(c==='split')check(b.ids)
 if(c==='open')check(b.point)
 if(b.lane!=null)check([-1,0,1,2].includes(b.lane))
 if(c==='switch')check(b.to==='macro'||integer(b.to))
 }
 return a
}
// Snapshots are built only from validated commands. Imported data never supplies executable state.
function checkpoint(g,index,lens){
 const {sides,me,ai,events,commands,history,...world}=g
 return structuredClone({world,sides:sides.map(({rand,game,...side})=>({...side,state:(rand as any).state()})),index,lens})
}
export class Viewer {
 g:Game; index=0; lens:any=null; cache=new Map<number,any>()
 constructor(public data:any){
 validate(data)
 this.g=new Game({...data.opt,priorFormation:data.version!==VERSION,priorStrategy:![VERSION,STRATEGY].includes(data.version),priorOps:![VERSION,STRATEGY,OPS].includes(data.version),priorField:![VERSION,STRATEGY,OPS,FIELD].includes(data.version),priorOrders:![VERSION,STRATEGY,OPS,FIELD,ORDERS].includes(data.version),previousTerrain:![VERSION,STRATEGY,OPS,FIELD,ORDERS,PREVIEW].includes(data.version),priorBalance:![VERSION,STRATEGY,OPS,FIELD,ORDERS,PREVIEW,OLD_MAPS].includes(data.version),classic:![VERSION,STRATEGY,OPS,FIELD,ORDERS,PREVIEW,OLD_MAPS,EARLY].includes(data.version)},data.version===LEGACY,[LEGACY,PRIOR].includes(data.version),![VERSION,STRATEGY,OPS,FIELD,ORDERS,PREVIEW,OLD_MAPS,EARLY,V1].includes(data.version));this.g.playback=true;this.g.quiet=true
 this.g.seat(data.seat??0)
 this.read();this.save()
 }
 read(){
 const a=this.data.commands
 while(this.index<a.length&&a[this.index][0]===this.g.step){
 let [,c,b,seat=0]=a[this.index++]
 if(c==='lens')this.lens=b
 else if(!this.g.as(seat,()=>this.g.command(c,b)))throw Error('录像指令不一致 · '+this.g.step)
 }
 }
 save(){
 if(this.cache.size>=120)this.cache.delete([...this.cache.keys()][1])
 this.cache.set(this.g.step,checkpoint(this.g,this.index,this.lens))
 }
 seek(t){
 let goal=Math.max(0,Math.min(this.data.steps,Math.round(t)))
 let at=Math.max(...[...this.cache.keys()].filter(k=>k<=goal))
 let g=this.g
 if(goal<g.step||at>g.step){
 const a=structuredClone(this.cache.get(at))
 this.lens=a.lens;this.index=a.index
 Object.assign(g,a.world);resetGrid(g)
 g.history=[];g.events=[]
 a.sides.forEach((s,i)=>Object.assign(g.sides[i],s,{rand:rng(s.state)}))
 }
 while(g.step<goal){
 if(g.end!==-1)throw Error('录像时长不一致')
 g.tick();this.read()
 if(g.step%150===0)this.save()
 }
 if(goal===this.data.steps&&JSON.stringify(tape(g).summary)!==JSON.stringify(this.data.summary))throw Error('录像结果不一致')
 return g
 }
}
