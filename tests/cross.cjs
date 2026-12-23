const pw=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
for(let channel of ['chrome','msedge','webkit','firefox']){
let b=await (pw[channel]||pw.chromium).launch(pw[channel]?{}:{channel})
try{
 const p=await b.newPage({offline:true})
 p.setDefaultTimeout(4000)
 await p.goto('file://'+process.cwd()+'/AAA星际争霸网页版.html')
 await p.locator('[data-a=skipTeach]').click()
 await p.locator('[data-a=library]').click()
 let [pick]=await Promise.all([p.waitForEvent('filechooser'),p.locator('[data-a=import]').click()])
 await pick.setFiles('tests/example.json')
 let el=p.locator('#scrub')
 for(let x of [.76,.11,.3,1])await el.evaluate((u,n)=>{u.value=Math.floor(+u.max*n);u.dispatchEvent(new Event('input'))},x)
 assert.equal(await p.locator("#toast").innerText(),"")
 assert((await p.locator("#timeControls").innerText()).includes("负"))
 console.log(channel,await p.locator('#timeControls').innerText(),await p.locator('#toast').innerText())
}finally{await b.close()}
}
})()
