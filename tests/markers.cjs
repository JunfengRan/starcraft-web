const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const path='dist/markers-test.html'
fs.writeFileSync(path,fs.readFileSync('dist/index.html','utf8').replace('function mount() {',
  'function mount() {window.scene=()=>({g,main,render,picture});'))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(3500)
 const click=k=>p.locator('[data-a="'+k+'"]').first().click()
 await p.addInitScript(()=>localStorage.setItem('starcraft-web.hotkeys',JSON.stringify({'recall 1':'Digit1'})))
 await p.goto(pathToFileURL(path).href)
 await click('skipTeach');await click('race P');await click('play')
 await p.evaluate(()=>{
   const {g,render}=window.scene()
   const s=g.me
   for(const kind of ['blade','blade','blade','ray']){
     const u=s.spawn(kind)
     u.x=39;u.y=78
   }
   render()
 })
 const stats=async()=> (await p.locator('#resources b').allTextContents()).slice(2)
 assert.deepEqual(await stats(),['20/15','12','8'])
 await p.evaluate(()=>{
   const {g,render}=window.scene()
   const s=g.me
   s.pull(0,3)
   s.newBuilding('cap',0,true)
   s.order('worker')
   render()
 })
 assert.deepEqual(await stats(),['21/23','13','8'])
 assert.equal(await p.locator('#feed,#orders,#tabs .auto').count(),0)
 assert.doesNotMatch(await p.locator('.dock').innerText(),/我方价值|空闲计时|排队|自动运营/)
 const marker=p.locator('#squads button').first()
 const label=await marker.evaluate(b=>{
   const {picture}=window.scene()
   return [b.innerText.replace(/\s/g,''),b.querySelector('.art').dataset.art==='P/blade']
 })
 assert.deepEqual(label,['14',true])
 const projected=async()=>marker.evaluate(b=>{
   const {g,main}=window.scene(),team=g.me.army.filter(u=>u.kind!=='worker')
   const r=b.getBoundingClientRect(),map=main.canvas.getBoundingClientRect()
   const scale=map.width/main.canvas.clientWidth
   const center=axis=>team.reduce((sum,u)=>sum+main.project(u)[axis],0)/team.length
   return {x:r.x+r.width/2-map.x,y:r.bottom-map.y,unitX:(main.ox+center('x')*main.s)*scale,unitY:(main.oy+center('y')*main.s)*scale}
 })
 const check=async()=>{
   const v=await projected()
   assert(Math.abs(v.x-v.unitX)<2&&v.y<v.unitY&&v.unitY-v.y<52,JSON.stringify(v))
   return v
 }
 await p.setViewportSize({width:1103,height:695})
 await p.waitForTimeout(120)
 const bounds=()=>p.locator('#map,#miniMap,.dock,.board').evaluateAll(nodes=>nodes.map(n=>{
   const {x,y,width,height}=n.getBoundingClientRect()
   return [x,y,width,height]
 }))
 const before=await bounds()
 for(const tab of [0,1,2,0]){
   await click('tab '+tab)
   assert.deepEqual(await bounds(),before)
   const visible=await p.locator('.cards .card').evaluateAll(nodes=>nodes.length>0&&nodes.every(n=>n.scrollHeight<=n.clientHeight+1))
   assert(visible,'card controls clipped on tab '+tab)
 }
 const start=await check()
 await marker.click()
 assert.deepEqual(await bounds(),before,'selecting units must not resize the map')
 await click('arm order:move')
 assert.deepEqual(await bounds(),before)
 const target=await p.evaluate(()=>{const {main}=window.scene();return main.screen({x:62,y:65})})
 await p.locator('#map').click({position:target})
 await click('skip 5')
 const moved=await check()
 assert(moved.x>start.x+20)
 await p.setViewportSize({width:1200,height:760})
 await p.waitForTimeout(150)
 await check()
 await p.evaluate(()=>{const {main}=window.scene(); main.lens={x:54,y:70};main.zoom=1.7})
 await p.waitForTimeout(100)
 await check()
 await p.evaluate(()=>{const {main}=window.scene();main.zoom=4;main.lens={x:160,y:18}})
 await marker.waitFor({state:'hidden'})
 await p.keyboard.press('1')
 assert((await p.locator('#commands').innerText()).includes('已选 4 个单位'))
 console.log('Marker icon, count, projection, movement, resize, zoom and offscreen recall passed')
 await click('fitMap')
 await p.waitForTimeout(100)
 const rock=await p.evaluate(()=>{
   const {g,main}=window.scene(),rect=main.canvas.getBoundingClientRect()
   const pos=main.screen(g.rocks[0])
   return {x:pos.x*rect.width/main.w,y:pos.y*rect.height/main.h}
 })
 for(const action of ['', 'attack','focus']){
   await p.keyboard.press('1')
   if(action)await click('arm order:'+action)
   await p.locator('#map').click({position:rock})
   assert(await p.evaluate(()=>{
     const {g}=window.scene()
     return g.me.army.filter(u=>u.kind!=='worker').every(u=>u.dest?.id===g.rocks[0].id)
   }),action)
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close();fs.unlinkSync(path)}
})()
