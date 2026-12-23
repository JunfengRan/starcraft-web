const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict')
fs.writeFileSync('dist/projection.html',fs.readFileSync('dist/index.html','utf8').replace('function mount() {','function mount() {window.projectTest=()=>({main,g,mini,render});'))
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const click=a=>p.locator('[data-a="'+a+'"]').first().click()
 await p.goto('file://'+process.cwd()+'/dist/projection.html')
 await click('skipTeach')
 for(let i=0;i<3;i++){
   await click('map '+i);await click('play')
   await p.waitForSelector('#map')
   const delta=await p.evaluate(()=>{
     const {g,main,mini,render}=window.projectTest()
     const points=[[16,93],[39,78],[90,58],[164,23],[141,38],[45,49],[28,92],[51,76],[129,40]]
     const r=main.canvas.getBoundingClientRect()
     const results=[]
     for(const [x,y] of points)for(const zoom of [1,2.5,7]){
       main.lens={x,y};main.zoom=zoom;render()
       const a=main.screen({x,y})
       const b=main.point({clientX:r.left+a.x*r.width/main.w,clientY:r.top+a.y*r.height/main.h})
       results.push(Math.hypot(b.x-x,b.y-y))
     }
     main.lens=null;main.zoom=1;render()
     return Math.max(...results)
   })
   console.log('map',i,'maximum round trip error',delta)
   assert(delta<.23)
   await p.locator('#map').screenshot({path:'dist/map'+i+'.png'})
   await click('quit');await click('resign');await click('home')
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
