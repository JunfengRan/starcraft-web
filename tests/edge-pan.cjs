const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const path='dist/pan-test.html'
fs.writeFileSync(path,fs.readFileSync('dist/index.html','utf8').replace('function mount() {',
 'function mount() {window.camera=()=>({main,render,panRate});'))
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1440,height:900}})
 const click=a=>p.locator('[data-a="'+a+'"]').first().click({timeout:4000})
 await p.goto(pathToFileURL(path).href);await click('skipTeach');await click('settings')
 const slider=p.locator('#panSpeed')
 assert.equal(await slider.inputValue(),'2')
 await slider.evaluate(el=>{el.value='1.5';el.dispatchEvent(new Event('input',{bubbles:true}))})
 await p.reload();await click('play')
 assert.equal(await p.evaluate(()=>window.camera().panRate),1.5)
 await p.evaluate(()=>{const {main,render}=window.camera();main.zoom=3;main.lens={x:90,y:58,camera:true};render()})
 const center=()=>p.evaluate(()=>window.camera().main.center)
 const r=await p.locator('#map').boundingBox(),x=r.x+r.width,y=r.y+r.height
 const move=(x,y)=>p.mouse.move(x,y)
 const wait=()=>p.waitForTimeout(250)
 const a=await center()
 await move(x-125,y-100)
 for(const [dx,dy] of [[-32,-30],[4,5],[75,155],[10,12],[-30,-28],[-125,-100]]){
   await move(x+dx,y+dy)
 }
 await wait()
 assert.deepEqual(await center(),a,'crossing to the command panel and back')
 await move(x-42,y-40);await wait()
 const c=await center()
 assert(c.x>a.x&&c.y>a.y)
 await move(x+7,r.y+r.height/2);await wait()
 const d=await center()
 assert(d.x>c.x&&Math.abs(d.y-c.y)<1)
 await move(x+25,r.y+r.height/2);await p.waitForTimeout(50)
 const stopped=await center();await wait();assert.deepEqual(await center(),stopped)
 console.log('Edge bands, crossing suppression, diagonal, exterior hover and speed persistence passed')
 }finally{await b.close();fs.unlinkSync(path)}
})()
