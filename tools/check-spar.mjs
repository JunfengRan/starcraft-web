// Regenerate representative games and check both players' controllers, not
// only the match winner. No archived game state is used as a starting point.
import {Viewer} from '../dist/replay.mjs'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const folder=process.argv[2]
const files=readdirSync(folder).filter(name=>/^\d[TZP]{2}-\d\.json$/.test(name))
const rows=readFileSync(folder+'/results.ndjson','utf8').trim().split('\n').map(JSON.parse)
assert(rows.length)
const name=(o,end)=>o.map+o.race+o.enemy+'-'+end+'.json'
assert.deepEqual(new Set(files),new Set(rows.map(r=>name(r.opt,r.result))))
for(const file of files){
 const a=JSON.parse(readFileSync(folder+'/'+file,'utf8'))
 const r=rows.find(r=>name(r.opt,r.result)===file&&r.opt.seed===a.opt.seed&&r.opt.sparring.seed===a.opt.sparring.seed)
 assert(r&&a.steps===r.steps)
 const viewer=new Viewer(a)
 const g=viewer.seek(r.steps)
 assert.deepEqual(g.sides.map(s=>s.route.name),r.plans)
 assert.deepEqual(g.sides.map(s=>s.score.total),r.score)
 assert.equal(g.end,r.result)
}
console.log('Verified',files.length,'AI match recordings')
