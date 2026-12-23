import {Viewer} from '../dist/replay.mjs'
import {readdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const dir=process.argv[2]||'dist/validation'
const rows=readFileSync(dir+'/results.ndjson','utf8').trim().split('\n').map(JSON.parse)
const expected=new Set(rows.map(row=>row[0]+'-'+row[5]+'.json'))
const files=readdirSync(dir).filter(f=>/^[012][TZP]{2}-[012]\.json$/.test(f))
assert.deepEqual(new Set(files),expected)
for(const f of files){
  const a=JSON.parse(readFileSync(dir+'/'+f,'utf8'))
  const {map,race,enemy,seed}=a.opt
  assert.equal(f,map+race+enemy+'-'+a.summary[0]+'.json')
  assert(rows.some(r=>r[4]===seed&&r[5]===a.summary[0]&&r[6]===a.steps))
  const v=new Viewer(a)
  v.seek(a.steps)
}
console.log('Replayed',files.length,'sample recordings to matching terminal states.')
