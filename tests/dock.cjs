const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({offline:true})
  const click=k=>p.locator('[data-a="'+k+'"]').first().click()
  const box=selector=>p.locator(selector).boundingBox()
  await p.goto(pathToFileURL('dist/index.html').href)
  await click('skipTeach');await click('play')
  for(const [width,height] of [[1103,695],[1440,900],[1920,1080],[960,590]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(150)
   const map=await box('#map'),readout=await box('.readout'),ops=await box('#commands')
   assert.equal(readout.x,ops.x)
   assert.equal(readout.width,ops.width)
   assert(map.height>height*.61&&ops.y+ops.height<=height)
   for(const tab of [0,1,2]){
    await click('tab '+tab)
    assert.deepEqual(await box('#map'),map)
    assert(await p.locator('.cards').evaluate(e=>{
     const cards=[...e.children]
     return cards.every(c=>c.offsetTop===cards[0].offsetTop)&&e.scrollHeight===e.clientHeight
    }))
   }
   const row=p.locator('.cards')
   await row.hover()
   await p.mouse.wheel(0,350)
   await p.waitForFunction(()=>document.querySelector('.cards').scrollLeft>0,null,{timeout:2000})
   const left=()=>row.evaluate(e=>e.scrollLeft)
   const before=await left()
   await click('skip 5')
   assert.equal(await left(),before)
   await click('tab 0')
   assert.equal(await left(),0)
   console.log(width,'map height',map.height,'command width',ops.width)
  }
 }finally{await browser.close()}
})()
