import {illustration} from '../dist/illustrations.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildings,units,upgrades,skills} from '../dist/engine.mjs'
const art=JSON.parse(readFileSync('data/art/index.json','utf8'))
const html=readFileSync('dist/index.html','utf8')
for(const [name,atlas] of Object.entries(art)){
 assert.equal(atlas.keys.length,new Set(atlas.keys).size)
 assert(html.includes(readFileSync('data/art/'+name+'.webp').toString('base64')))
}
for(const r of 'TZP'){
 for(const k of [...buildings(r),...units(r)]){
   assert(art.sprites.keys.includes(r+'/'+k)||illustration(r,k),r+'/'+k)
   assert(art.icons.keys.includes(r+'/'+k)||illustration(r,k),r+'/'+k)
 }
 for(const k of upgrades[r])assert(art.icons.keys.includes(r+'/'+k)||illustration(r,k))
}
for(const k of Object.keys(skills))assert(art.icons.keys.some(id=>id.endsWith('/'+k))||illustration('T',k),k)
for(const k of ['U/gas','U/mineral','T/mule','Z/locust'])assert(art.sprites.keys.includes(k))
console.log('Embedded atlases checked',art.icons.keys.length,art.sprites.keys.length)
{
 const {Game}=await import('../dist/engine.mjs')
 const g=new Game({map:0,race:'Z',enemy:'T',mmr:6000,n:1,style:1,seed:77})
 const u=g.ai.spawn('rifle')
 for(const level of [1,2,3]){
  Object.assign(u,{x:165,y:23});g.ai.levels.up=level;g.look()
  assert.equal(g.me.observedLevels.up||0,level-1)
  Object.assign(u,{x:20,y:93});g.look()
  assert.equal(g.me.observedLevels.up,level)
  assert.equal([...g.me.intel].filter(k=>k==='up').length,1)
 }
}
