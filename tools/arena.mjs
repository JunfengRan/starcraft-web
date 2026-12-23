import {Game} from '../dist/engine.mjs'
import {advice,applyAdvice} from '../dist/advice.mjs'
import {tape} from '../dist/replay.mjs'
import {readFileSync,writeFileSync,appendFileSync,mkdirSync,existsSync} from 'node:fs'
import {Worker,isMainThread,workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
const {holdout}=JSON.parse(readFileSync('data/openings.json','utf8'))
const [name='training',samples='1',threads='7']=process.argv.slice(2),validation=name==='validation'
const folder='dist/'+name
function test(opt){
 const g=new Game(opt),a=g.ai,s=g.me
 const bank=[0,0]
 while(g.end<0){
  if(g.step%100===0){
    if(g.fighting)g.command('switch',{to:'macro'})
    if(s.race==='T'){
      const ids=s.buildings.filter(b=>b.done&&b.kind==='cap'&&!b.lowered&&!g.view().some(v=>!v.air&&!v.building&&Math.hypot(v.x-b.x,v.y-b.y)<12)).map(b=>b.id)
      if(ids.length)g.command('depot',{ids})
    }
    // Deploy in sight of a push and pack up before the next advance.
    if(s.race==='T'&&opt.enemy!=='P'){
      const seen=g.view()
      const members=s.army.filter(u=>u.kind==='tank'&&!!u.mode!==seen.some(v=>!v.air&&Math.hypot(v.x-u.x,v.y-u.y)<13)).map(u=>u.id)
      if(members.length)g.command('skill',{members,k:'siege'})
      const marines=s.army.filter(u=>u.kind==='rifle'&&u.hp>30&&seen.some(v=>Math.hypot(v.x-u.x,v.y-u.y)<7))
      if(marines.length&&s.levels.stim)g.command('skill',{members:marines.map(u=>u.id),k:'stim'})
    }
    const plan=advice(g)
    if(plan)applyAdvice(g,plan)
  }
  g.tick()
  if(opt.bot>=6000){
    if(g.time<300)bank[0]=Math.max(bank[0],a.m+a.g)
    if(a.pop<200)bank[1]=Math.max(bank[1],a.m+a.g)
  }
 }
 if(opt.bot>=6000)assert.equal(a.report.miss+a.report.late,0)
 assert(g.sides.every(s=>Number.isFinite(s.m+s.g+s.pop)&&s.m>=-.001&&s.g>=-.001))
 const id=opt.map+opt.race+opt.enemy
 const filename=folder+'/'+id+'-'+g.end+'.json'
 if(!existsSync(filename))writeFileSync(filename,JSON.stringify(tape(g)))
 return [id,opt.style,opt.bot,+opt.reverse,opt.seed,g.end,g.step,...bank,g.pick,a.route.name]
}
if(isMainThread){
 mkdirSync(folder,{recursive:true})
 const jobs=[]
 let n=0
 // Control only: player advice versus the native opponent, fixed maximum
 // execution accuracy and both spawns for each opening. Never pool with spar.
 if(name==='control'){
   for(let style=0;style<4;style++)for(const race of 'TZP')for(const map of [0,1,2])for(const reverse of [false,true])
     jobs.push({race,enemy:race,map,seed:4100+style,style,mmr:6000,bot:6000,n:1,reverse})
 }else for(let seed=0;seed<+samples;seed++)for(let style=0;style<4;style++)for(let bot of [2500,4000,6000])for(let reverse of [false,true])for(let map=0;map<3;map++)for(let race of 'TZP')for(let enemy of 'TZP'){
  const pick=holdout[race+enemy]
  jobs.push({race,enemy,map,seed:(validation?310000:110000)+n++,style,mmr:2500,bot,n:1,reverse,validation,...validation?{route:pick[(seed+style+map+Number(reverse))%pick.length]}:{}})
 }
 const file=folder+'/results.ndjson'
 const key=(id,rev,seed)=>[id,+rev,seed].join('-')
 const done=new Set(existsSync(file)?readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(line=>{const r=JSON.parse(line);return key(r[0],r[3],r[4])}):[])
 const todo=jobs.filter(o=>!done.has(key(o.map+o.race+o.enemy,o.reverse,o.seed)))
 console.log('jobs',jobs.length,'remaining',todo.length)
 let count=done.size
 await Promise.all(Array.from({length:+threads},()=>new Promise((resolve,reject)=>{
   const worker=new Worker(new URL(import.meta.url),{workerData:{folder,validation},argv:[name]})
   worker.on('error',reject)
   worker.on('message',r=>{
     if(r){appendFileSync(file,JSON.stringify(r)+'\n');if(++count%54===0)console.log(count,new Date().toISOString())}
     if(todo.length)worker.postMessage(todo.shift())
     else worker.terminate().then(resolve)
   })
 })))
}else{
 const {parentPort}=await import('node:worker_threads')
 parentPort.on('message',o=>parentPort.postMessage(test(o)))
 parentPort.postMessage(null)
}
