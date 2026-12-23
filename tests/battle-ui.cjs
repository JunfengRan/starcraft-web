const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const path='dist/battle-ui.html'
fs.writeFileSync(path,fs.readFileSync('dist/index.html','utf8').replace('function mount() {',
 'function mount() {window.scene=()=>({g,main,render});'))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(3000)
 const click=k=>p.locator('[data-a="'+k+'"]').first().click()
 const at=(x,y)=>p.evaluate(([x,y])=>{
   const {main:v}=window.scene(),r=v.canvas.getBoundingClientRect()
   const pt=v.screen({x,y});return [r.left+pt.x*r.width/v.w,r.top+pt.y*r.height/v.h]
 },[x,y])
 const tap=async(x,y)=>p.mouse.click(...await at(x,y))
 await p.addInitScript(()=>localStorage.setItem('starcraft-web.hotkeys',JSON.stringify({cancel:'Escape'})))
 await p.goto(pathToFileURL(path).href)
 await click('skipTeach');await click('settings')
 const option=p.locator('[data-a="assist"]')
 assert.equal(await option.innerText(),'已关闭')
 await click('assist');await click('close');await p.reload()
 await click('settings');assert.equal(await option.innerText(),'已开启');await click('close')
 await click('race P');await click('play')
 assert.equal(await p.evaluate(()=>window.scene().g.opt.assist),true)
 assert.equal(await p.locator('.viewport button,.queue').count(),0)
 assert.doesNotMatch(await p.locator('.macroBar').innerText(),/能量|\d/)
 await p.evaluate(()=>{
  const {g,render}=window.scene(),s=g.me
  s.m=1000
  s.order('cap')
  for(const [i,k] of ['ray','ray','templar','templar','templar','templar'].entries()){
    Object.assign(s.spawn(k),{x:45+i*2,y:55,energy:200})
  }
  s.levels.blink=s.levels.storm=1
  render()
 })
 await click('minus cap')
 assert(!await p.locator('dialog').isVisible())
 assert.equal(await p.evaluate(()=>window.scene().g.me.active('cap').length),0)
 await click('arm open');await tap(49,55)
 const width=async()=> (await p.locator('#commands').boundingBox()).width
 assert(await width()>1250)
 assert(await p.locator('[data-a="arm skill:blink"]').isVisible())
 // Keep the artificial front alive during browser interactions.
 await p.evaluate(()=>{const g=window.scene().g;g.front.last=g.step+240})
 for(let i=0;i<4;i++){await click('arm skill:storm');await tap(52,57)}
 assert(await p.evaluate(()=>window.scene().g.me.army.filter(u=>u.kind==='templar').every(u=>u.energy<160)))
 await p.mouse.move(...await at(43,53));await p.mouse.down()
 await p.mouse.move(...await at(48,57),{steps:6});await p.mouse.up()
 assert.equal(await p.evaluate(()=>window.scene().main.chosen.length),2)
 assert.equal(await p.locator('[data-a="arm skill:storm"]').count(),0)
 await click('arm skill:blink');await tap(50,55)
 assert(await p.evaluate(()=>window.scene().g.me.army.filter(u=>u.kind==='ray').every(u=>u.x>49)))
 await click('arm order:move');await tap(70,55)
 await p.keyboard.down('Shift');await click('arm order:move');await tap(73,58);await p.keyboard.up('Shift')
 assert(await p.evaluate(()=>window.scene().g.me.army.filter(u=>u.kind==='ray').every(u=>u.actions.length===1)))
 assert.deepEqual(await p.locator('#commands button[data-a^="arm order:"],#commands button[data-a^="order "]').allTextContents(),['移动','攻击','停止','坚守','集火','扰矿'])
 await click('order stop')
 assert(await p.evaluate(()=>window.scene().g.me.army.filter(u=>u.kind==='ray').every(u=>u.order==='stop'&&!u.dest&&!u.actions.length)))
 await p.keyboard.press('Escape')
 await click('switch macro')
 assert(await width()<600)
 await tap(49,55)
 assert(await width()>1250)
 const badge=await p.locator('#squads button').first().boundingBox()
 await p.mouse.move(badge.x+badge.width/2,badge.y+9)
 await p.mouse.down()
 await p.mouse.move(...await at(42,57),{steps:6})
 await p.mouse.up()
 assert.equal(await p.evaluate(()=>window.scene().main.chosen.length),3)
 await p.evaluate(()=>{
   const {g,render}=window.scene(),s=g.me
   g.fronts=[];g.camera=null
   s.m=s.g=1000
   for(let n=0;n<5;n++)s.newBuilding('cap',0,true)
   s.levels.warp=1;s.newBuilding('gate',0,true);s.order('blade')
   for(let n=0;n<14;n++){g.step++;s.tick()}
   render()
 })
 await click('tab 1')
 const bar=async phase=>p.locator('.card:has([data-a="buy blade"]) .'+phase).evaluate(e=>parseFloat(e.style.height))
 assert(await bar('warping')>0)
 await click('skip 5')
 const first=await bar('recovering')
 await click('skip 5')
 assert((await bar('recovering'))>first)
 await click('skip 20')
 assert.equal(await p.locator('[data-gate]').count(),0)
 assert.deepEqual(errors,[])
 console.log('Battle dock, box selection, four storms, group blink, Shift path, instant map return passed')
 }finally{await browser.close();fs.unlinkSync(path)}
})()
