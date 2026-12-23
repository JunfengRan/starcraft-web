// Equal-rating AI matches. Both legs are simulated to the normal game end.
// Usage: node tools/spar.mjs validation 10 9 TT,ZZ,PP,TP,TZ,ZP 1
import {Game} from '../dist/engine.mjs'
import {tape} from '../dist/replay.mjs'
import {readFileSync,writeFileSync,appendFileSync,mkdirSync,existsSync} from 'node:fs'
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const {holdout}=JSON.parse(readFileSync('data/openings.json','utf8'))
const [phase='training',blocks='1',threads='8',pairs='TT,ZZ,PP,TP,TZ,ZP',batch='1',maps='012']=process.argv.slice(2)
const validation=phase==='validation'
assert(validation||phase==='training')
const folder='dist/spar/'+phase+'-'+batch
function schedule(){
 const jobs=[]
 for(let i=0;i<Number(blocks);i++)for(const mmr of [2500,4000,6000])
 for(const rev of [0,1])for(const combo of [0,1,2,3])
 for(const map of maps.split('').map(Number))for(const pair of pairs.split(',')){
   assert(['TT','ZZ','PP','TP','TZ','ZP'].includes(pair))
   const id=[phase,batch,map,pair,i,mmr,rev,combo].join('-')
   const bytes=createHash('sha256').update(id).digest()
   const players=[0,1].map(j=>({
     race:pair[j],seed:bytes.readUInt32LE(4*j),
     route:validation?holdout[pair[1-j]+pair[j]][(combo>>j)&1]:undefined
   }))
   for(const leg of [0,1]){
     const [a,b]=[players[leg],players[1-leg]]
     jobs.push({id,leg,opt:{race:a.race,enemy:b.race,map,reverse:!!rev,style:0,n:1,mmr,bot:mmr,
       validation,seed:b.seed,route:b.route,sparring:{seed:a.seed,route:a.route}}})
   }
 }
 return jobs
}
function play({id,leg,opt}){
 const g=new Game(opt)
 g.quiet=true
 const checkpoints=[]
 while(g.end<0){
   g.tick()
   if(g.step===1800||g.step===3600||g.step===6000)
     checkpoints.push(g.sides.map(s=>[s.workers,s.bases.length,s.pop,s.strength,Math.floor(s.m),Math.floor(s.g)]))
 }
 assert.equal(g.commands.length,0)
 for(const s of g.sides){
   assert.equal(s.mmr,opt.mmr)
   assert(s.bot&&Number.isFinite(s.m+s.g+s.pop)&&s.m>=-.001&&s.g>=-.001)
   if(opt.mmr===6000)assert.equal(s.report.late+s.report.miss,0)
 }
 const replay=folder+'/'+opt.map+opt.race+opt.enemy+'-'+g.end+'.json'
 if(!existsSync(replay))writeFileSync(replay,JSON.stringify(tape(g)))
 return {id,leg,opt,result:g.end,steps:g.step,score:g.sides.map(s=>s.score.total),
   plans:g.sides.map(s=>s.route.name),checkpoints}
}
if(isMainThread){
 mkdirSync(folder,{recursive:true})
 const file=folder+'/results.ndjson'
 const key=r=>r.id+'-'+r.leg
 const done=new Set(existsSync(file)?readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(line=>key(JSON.parse(line))):[])
 const jobs=schedule().filter(j=>!done.has(key(j)))
 console.log(folder,jobs.length,'pending')
 let n=0
 await Promise.all(Array.from({length:Number(threads)},()=>new Promise((resolve,reject)=>{
   const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2)})
   w.on('error',reject)
   w.on('message',r=>{
     if(r){
       appendFileSync(file,JSON.stringify(r)+'\n')
       if(++n%72===0)console.log(n,new Date().toISOString())
     }
     if(jobs.length)w.postMessage(jobs.shift())
     else w.terminate().then(resolve)
   })
 })))
}else{
 parentPort.on('message',j=>parentPort.postMessage(play(j)))
 parentPort.postMessage(null)
}
