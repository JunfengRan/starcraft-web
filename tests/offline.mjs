import {createRequire} from 'node:module'
import {readFileSync,copyFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const pw=createRequire(import.meta.url)('playwright-core')
const dir=mkdtempSync(join(tmpdir(),'rift-'))
const results=[]
async function test(channel){
 let browser=await (pw[channel]||pw.chromium).launch(pw[channel]?{}:{channel})
 let ctx=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1440,height:900}})
 let p=await ctx.newPage()
 let errors=[],network=[]
 ctx.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())})
 ctx.on('page',q=>q.on('pageerror',e=>errors.push(e.message)))
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(4500)
 const act=async code=>p.locator('[data-a="'+code+'"]').first().click()
 const dest=join(dir,'单独复制 改名.html')
 const download=async(code,name)=>{
 let [d]=await Promise.all([p.waitForEvent('download'),act(code)])
 await d.saveAs(join(dir,name))
 }
 try{
 copyFileSync('AAA星际争霸网页版.html',dest)
 await p.goto(pathToFileURL(dest).href)
 // Replacing a playtest build at the same URL must still give a clean first run.
 assert.equal(await p.locator('#tape').count(),0)
 assert(await p.locator('[data-a="skipTeach"]').isVisible())
 await p.evaluate(()=>{
   localStorage.setItem('parallax.v1',JSON.stringify({nickname:'试玩',mmr:4000,games:9,wins:6,assist:true}))
   localStorage.setItem('parallax.tapes.v2',JSON.stringify([{stamp:0,opt:{race:'P',enemy:'Z'},steps:200,summary:[0]}]))
   localStorage.setItem('parallax.tutorial','true')
 })
 await p.reload()
 await act('skipTeach')
 assert.equal(await p.locator('#nickname').inputValue(),'')
 assert.match(await p.locator('.stats').textContent(),/2500 MMR0 场\s*0 胜/)
 assert.equal(await p.locator('[data-a="settings"]').innerText(),'设置')
 await act('library')
 assert.equal(await p.locator('[data-a^="watch "]').count(),0)
 await act('close')
 for(const key of ['race','foe'])assert.deepEqual(await p.locator('[data-a^="'+key+' "]').allTextContents(),['人类','异虫','星灵','随机'])
 assert.equal(await p.locator('.rank-note').count(),0)
 await p.fill('#nickname','回放测试')
 for(const x of 'PTZ')for(const y of 'PTZ'){
 await act('race '+x);await act('foe '+y)
 await act('play')
 assert(!await p.locator('dialog').isVisible())
 assert.equal(await p.locator('#map').count(),1)
 assert.equal(await p.locator('#feed,#orders,#tabs .auto').count(),0)
 assert.deepEqual((await p.locator('#resources b').allTextContents()).slice(2),['12/'+(x==='Z'?14:15),'12','0'])
 await act('skip 20')
 assert((await p.locator('#timeControls').innerText()).includes('00:20'))
 assert(!await p.locator('dialog').isVisible())
 await act('buy gas');await act('buy gas');await act('minus gas')
 await act('skip 5');await act('tab 1');await act('tab 2')
 const guided=['PP','PT','PZ','TP','TT','TZ','ZP','ZT','ZZ'].includes(x+y)
 assert.equal(await p.locator('[data-a="tab 3"]').count(),Number(guided))
 if(guided){
   assert.equal(await p.locator('.queue').count(),0)
   await act('tab 0')
   const before=await p.locator('.card:has([data-a="buy gate"]) .adjust b').innerText()
   await act('tab 3')
   assert.equal(before,'0')
   assert(await p.locator('.advice .chips .art').count()>0)
   await act('adopt')
   await act('tab 0')
   assert.equal(await p.locator('.card:has([data-a="buy gate"]) .adjust b').innerText(),'1')
 }
 await act('pull');await act('take');await act('order mine')
 await act('arm open');await p.locator('#map').click({position:{x:220,y:360}})
 assert.equal(await p.locator('[data-a=toggle]').count(),0)
 await act('switch macro')
 assert(await p.locator('#guide').innerText().then(x=>x.includes('全局视角')))
 await p.locator('#frontline button').first().click()
 assert.equal(await p.locator('[data-dir],#arrows').count(),0)
 await act('quit');await act('resign');await act('watch')
 await act('next');await act('view 2');await act('speed 2');await act('toggle')
 await p.waitForTimeout(100)
 await act('home')
 }
 await p.reload()
 assert.equal(await p.locator('#nickname').inputValue(),'回放测试')
 assert.match(await p.locator('.stats').textContent(),/9 场/)
 await act('library')
 assert(await p.locator('[data-a="watch 0"]').isVisible())
 assert.doesNotMatch(await p.locator('body').innerText(), /rift-\d+\./)
 await download('share 0','watch.html')
 await download('export 0','game.json')
 const q=await ctx.newPage()
 await q.goto(pathToFileURL(join(dir,'watch.html')).href)
 await q.locator('#scrub').waitFor({timeout:4000})
 await q.locator('[data-a="next"]').click()
 assert(!await q.locator('[data-a="quit"]').count())
 await q.close()
 let [picker]=await Promise.all([p.waitForEvent('filechooser'),act('import')])
 await picker.setFiles(join(dir,'game.json'));await p.locator('#scrub').waitFor()
 await act('next');await act('home')
 await act('teach');while(await p.locator('[data-a=nextLesson]').count())await act('nextLesson')
 await act('practice');await act('home')
 await act('records')
 let body=await p.locator('dialog').innerText()
 assert(body.includes('9 局'),body)
 await act('close')
 await act('reset');await act('erase');await act('skipTeach')
 assert.equal(await p.locator('#nickname').inputValue(),'')
 assert.deepEqual(errors,[]);assert.deepEqual(network,[])
 let record={channel,version:browser.version(),flows:9,errors,network}
 results.push(record);console.log(record)
 }catch(e){
 console.log('browser',channel,errors.slice(0,2),network.slice(0,2))
 await p.screenshot({path:'/tmp/duel-'+channel+'-error.png'})
 throw e
 }finally{await browser.close()}
}
try{
 for(const channel of (process.argv.slice(2).length?process.argv.slice(2):['chrome','msedge']))await test(channel)
 writeFileSync('tests/offline-'+results[0].channel+'.json',JSON.stringify(results))
}finally{rmSync(dir,{recursive:true})}
