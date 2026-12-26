import {Game} from '../dist/engine.mjs'
import {tape} from '../dist/replay.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const g=new Game({race:'T',enemy:'Z',map:0,mmr:6154.8,bot:6222.2,style:0,n:1,seed:211})
for(let i=0;i<100;i++)g.tick()
g.command('quit')
const src=readFileSync('dist/index.html','utf8')
writeFileSync('dist/review.html',src.replace('<script>',()=>'<script type="application/json" id="tape">'+JSON.stringify(tape(g))+'</script><script>').replace('function mount() {','function mount() {window.inspector=()=>({main,g});'))
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const width of [1380,844]){
  const p=await browser.newPage({offline:true,viewport:{width,height:width>900?800:390}})
  p.setDefaultTimeout(3500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL('dist/review.html').href)
  assert.match(await p.title(),/6155 分人类 对阵 6222 分异虫/)
  assert.equal(await p.locator('.observerRow').count(),2)
  const [base,worker]=await p.evaluate(()=>{
   const {main,g}=inspector(),r=main.canvas.getBoundingClientRect()
   return [g.me.home,g.ai.miners[0]].map(o=>{const a=main.screen(o);return [r.left+a.x*r.width/main.w,r.top+a.y*r.height/main.h]})
  })
  await p.mouse.click(...base)
  await p.waitForSelector('.reviewSide')
  await p.mouse.move(worker[0]-26,worker[1]-24);await p.mouse.down()
  await p.mouse.move(worker[0]+26,worker[1]+24,{steps:4});await p.mouse.up()
  assert((await p.locator('#commands .members').innerHTML()).includes('Z/worker'))
  await p.locator('[data-a="view 0"]').click()
  assert.equal(await p.locator('.reviewSide').count(),0)
  // A low scout must not brighten the plateau, even though its projected
  // sight circle reaches the sample. Compare live pixels with and without sight.
  const brightness=await p.evaluate(()=>{
   const {main,g}=inspector(),point={x:47,y:76}
   const sample=()=>{
    main.draw(g,0)
    const {x,y}=main.screen(point)
    const rgb=main.c.getImageData(Math.round(x),Math.round(y),1,1).data
    return rgb[0]+rgb[1]+rgb[2]
   }
   const fog=sample()
   const u=Object.assign(g.me.spawn('rifle'),{x:54,y:76})
   const low=sample()
   u.air=true
   const air=sample()
   u.air=false
   g.zones.push({...point,type:'scan',owner:g.me.id,r:13,until:g.time+12})
   return {fog,low,air,scan:sample()}
  })
  assert.equal(brightness.fog,brightness.low)
  assert(brightness.air>brightness.low&&brightness.scan>brightness.low,JSON.stringify(brightness))
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await browser.close()}
