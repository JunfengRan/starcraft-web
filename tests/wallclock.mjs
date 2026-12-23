import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const dir=mkdtempSync(join(tmpdir(),'real-clock-'))
// Expose the clock in an isolated fixture only. No changes to frame scheduling or simulation rate.
let html=readFileSync('dist/index.html','utf8').replace('function mount() {','function mount() { window.readTime=()=>[g.time,g.fighting];window.scene=()=>{g.me.home.hp=1e6;let u=g.ai.spawn("rifle",g.me.home);u.hp=u.max=1e6;g.look();g.command("open",{point:g.me.home})};')
writeFileSync(join(dir,'clock.html'),html)
try{
const result=await Promise.all([false,true].map(async combat=>{
 let b=await chromium.launch({channel:'chrome'})
 try{
 let p=await b.newPage()
 await p.goto(pathToFileURL(join(dir,'clock.html')).href)
 const act=k=>p.locator('[data-a="'+k+'"]').first().click()
 await act('skipTeach');await act('style 0');await act('play')
 if(combat)await p.evaluate(()=>window.scene())
 else{await act('skip 10');await act('toggle')}
 let a=await p.evaluate(()=>[performance.now(),...window.readTime()])
 await p.waitForTimeout(60000)
 let z=await p.evaluate(()=>[performance.now(),...window.readTime()])
 let result={combat,elapsed:(z[0]-a[0])/1000,sim:z[1]-a[1],battleEnd:z[2]}
 console.log(result)
 assert.equal(z[2],combat)
 assert(Math.abs(result.elapsed-result.sim)<.5)
 return result
 }finally{await b.close()}
}))
writeFileSync('tests/timing.json',JSON.stringify(result))
}finally{rmSync(dir,{recursive:true})}
