import {spawn} from 'node:child_process'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const mode=process.argv[2]||'standard'
assert(['standard','validation','control','opening','elite'].includes(mode))
const folder=mkdtempSync(join(tmpdir(),'rift-'))
const rows=(await Promise.all([0,1,2,3].map(i=>new Promise((resolve,reject)=>{
 const file=join(folder,i+'.json')
 const worker=spawn(process.execPath,['tests/grid.mjs',i,4,file,mode],{stdio:'inherit'})
 worker.on('error',reject)
 worker.on('exit',code=>code?reject(new Error('worker '+code)):resolve(JSON.parse(readFileSync(file))))
})))).flat().sort((a,b)=>a[3]-b[3])
rmSync(folder,{recursive:true})
const perPair=mode==='validation'?108:36
assert.equal(rows.length,perPair*9)
assert.equal(new Set(rows.map(r=>r[3])).size,rows.length)
assert(rows.every(r=>r[4]<=1200&&[0,1,2].includes(r[5])))
const result={games:rows.length,wins:rows.filter(x=>x[5]===0).length,draws:rows.filter(x=>x[5]===2).length,timeout:rows.filter(x=>x[4]===1200).length}
const matchups={}
for(const race of 'PTZ')for(const enemy of 'PTZ'){
 const pair=race+enemy,group=rows.filter(r=>r[0]===pair)
 assert.equal(group.length,perPair)
 const wins=group.filter(r=>r[5]===0).length
 matchups[pair]={wins,games:group.length,percent:+(100*wins/group.length).toFixed(1)}
}
console.log(result,matchups)
const banks=rows.filter(r=>r[9])
const inventory={}
for(const bot of new Set(banks.map(r=>r[2]))){
 const samples=banks.filter(r=>r[2]===bot).map(r=>r[9])
 inventory[bot]={games:samples.length,beforeFive:samples.filter(b=>b.beforeFive).length,
   beforeMax:samples.filter(b=>b.beforeMax).length,peakEarly:Math.max(...samples.map(b=>b.early)),
   peakUnmaxed:Math.max(...samples.map(b=>b.unmaxed))}
}
console.log('Inventory',inventory)
const out=mode==='elite'?'tests/grid-elite.json':mode==='standard'?'tests/grid.json':mode==='validation'?'tests/grid-validation.json':'dist/grid-'+mode+'.json'
writeFileSync(out,JSON.stringify({result,matchups,inventory,columns:['match','style','bot','seed','time','winner','fights','aiOrders','manualOrders','aiBank'],rows}))

if(!['control','opening'].includes(mode)){
 for(const [pair,{wins,games}] of Object.entries(matchups)){
   assert(wins*10>=games*3&&wins*10<=games*7,pair+' outside 30–70%: '+wins+'/'+games)
 }
 const over=banks.filter(r=>r[9].beforeFive||r[9].beforeMax)
 assert.equal(over.length,0,'AI inventory thresholds exceeded in seeds '+over.map(r=>r[3]).join(', '))
}
