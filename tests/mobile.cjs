const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(const [width,height] of [[844,390],[667,375],[932,430],[1024,768],[390,844],[768,1024]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1})
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.goto('file://'+process.cwd()+'/dist/index.html')
  const tap=async a=>p.locator('[data-a="'+a+'"]').first().tap({timeout:9500})
  await tap('skipTeach');await tap('manual')
  const pc=/F2|Esc|Shift|Ctrl|滚轮|鼠标|左键|右键|数字键|快捷键/
  assert(!pc.test(await p.innerText('dialog')))
  await tap('close');await tap('map 2');await tap('play')
  const pos=async s=>p.locator(s).boundingBox()
  let map=await pos('#map'),dock=await pos('.dock')
  console.log(width,map,dock)
  await p.screenshot({path:'dist/mobile'+width+'.png'})
  if(width<height)assert(map.width>width*.92&&map.y+map.height<=dock.y&&dock.y+dock.height<=height)
  else assert(map.x>=dock.width&&map.width>width*.48&&map.y+map.height<=height+1)
  const intel=await pos('.readout'),ops=await pos('#commands')
  assert((width<height?dock.x+dock.width:map.x+map.width)<=ops.x&&intel.x===ops.x&&intel.y+intel.height<=ops.y&&ops.y+ops.height<=height)
  assert(await p.locator('.dock').evaluate(d=>{
    const cards=[...d.querySelectorAll('.card')]
    return cards.length>3&&cards.every(c=>c.offsetLeft===cards[0].offsetLeft)&&d.scrollHeight>d.clientHeight
  }))
  assert.equal(await p.locator('#intel .sideIntel').count(),1)
  assert.match(await p.innerText('#intel'),/侦察记录/)
  assert(!pc.test(await p.innerText('.deck')))
  await tap('arm build:gas');await tap('cancelTarget')
  await tap('tab 1');await tap('buy worker');await tap('tab 0')
  const cdp=await p.context().newCDPSession(p)
  const touch=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[-d,d].map((a,i)=>({x:map.x+map.width/2+a,y:map.y+map.height/2,id:i})):[]})
  await touch('touchStart',30);await touch('touchMove',75);await touch('touchEnd',0)
  await tap('fitMap');await tap('arm open')
  await p.touchscreen.tap(map.x+map.width/2,map.y+map.height/2)
  assert.equal((await pos('#commands')).x,ops.x)
  await p.screenshot({path:'dist/combat'+width+'.png'})
  assert(await p.locator('#commands').evaluate(c=>{
    c.scrollTop=1000
    return c.scrollTop>0||c.scrollHeight===c.clientHeight
  }))
  await tap('switch macro')
  assert.deepEqual(errors,[]);await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
