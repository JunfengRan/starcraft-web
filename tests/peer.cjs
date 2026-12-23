const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const pages=await Promise.all([browser.newPage(),browser.newPage()])
 const errors=[],drop=Number(process.argv[2]||0)
 const click=(i,c)=>pages[i].locator('[data-a="'+c+'"]').first().click({timeout:4800})
 for(const [i,p] of pages.entries()){
   if(drop)await p.addInitScript(()=>{
     const send=RTCDataChannel.prototype.send
     RTCDataChannel.prototype.send=function(...args){
       if(!window.drop)return send.apply(this,args)
     }
   })
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto('file://'+process.cwd()+'/dist/index.html')
   await click(i,'skipTeach');await click(i,'race '+(i?'Z':'T'))
   await click(i,'peer');await p.locator('#stun').uncheck()
 }
 const transfer=async i=>{
   const p=pages[i]
   await p.waitForFunction(()=>document.querySelector('#signalOut')?.value.length>5,null,{timeout:9000})
   await pages[1-i].fill('#signalIn',await p.inputValue('#signalOut'))
   await click(1-i,'connect')
 }
 await click(0,'offer');await transfer(0);await transfer(1)
 for(const p of pages){
   await p.waitForSelector('#map',{timeout:9000})
   assert.equal(await p.locator('[data-a=toggle],[data-a^="skip "]').count(),0)
   await p.keyboard.press('Space')
 }
 await click(1,'workers');await click(0,'buy gas')
 await pages[1].waitForTimeout(2200)
 for(const p of pages)console.log(await p.innerText('#resources'),await p.innerText('#timeControls'))
 assert.match(await pages[1].innerText('[data-a=workers]'),/关/)
 assert.match(await pages[0].innerText('[data-a=workers]'),/开/)
 if(drop){
   await Promise.all(pages.map(p=>p.evaluate(()=>window.drop=true)))
   await click(0,'workers')
   await pages[0].waitForTimeout(drop*1000)
   if(drop>30){
     for(const p of pages){
       await p.getByText('好友局无结果').waitFor({timeout:6000})
       const profile=await p.evaluate(()=>JSON.parse(localStorage.getItem('starcraft-web.profile')))
       assert.equal(profile?.games??0,0)
       assert.equal(profile?.mmr??2500,2500)
     }
     assert.deepEqual(errors,[])
     console.log('Both timed out, no rating change')
     return
   }
   for(const p of pages)assert.match(await p.innerText('#timeControls'),/重连/)
   await Promise.all(pages.map(p=>p.evaluate(()=>window.drop=false)))
   for(const p of pages)await p.getByText('好友局 1×').waitFor({timeout:6000})
   console.log('Both recovered after',drop,'seconds')
 }
 await click(1,'quit');await click(1,'resign')
 for(const [i,p] of pages.entries()){
   await p.waitForSelector('#result',{timeout:6000})
   const profile=await p.evaluate(()=>JSON.parse(localStorage.getItem('starcraft-web.profile')))
   console.log(i,profile.games,profile.mmr)
   assert.equal(profile.games,1);assert.equal(profile.mmr,i?2300:2700)
   await click(i,'watch')
   assert.match(await p.innerText('#intel .sideIntel:first-child'),i?/我方 · 异虫/:/我方 · 人类/)
   await click(i,'toggle')
 }
 await pages[0].waitForTimeout(3800)
 for(const [i,p] of pages.entries()){
   await p.locator('#scrub').evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input'))})
   assert(!(await p.innerText('#toast')).includes('录像异常'))
   assert.match(await p.innerText('#timeControls'),i?/录像 · 负/:/录像 · 胜/)
   await click(i,'home');await click(i,'library')
   assert.match(await p.innerText('dialog'),i?/Z v T .*负/:/T v Z .*胜/)
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
