const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1103,height:695}})
  const click=a=>p.locator('[data-a="'+a+'"]').first().click()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(4000)
  await p.goto(pathToFileURL('AAA星际争霸网页版.html').href)
  await click('skipTeach')
  const art=new Set()
  for(const race of 'TZPR'){
    await click('race '+race)
    await click('foe R')
    assert.equal(await p.locator('body').getAttribute('data-faction'),race)
    const size=await p.evaluate(async race=>{
      const img=new Image()
      const fleet=race==='T'||race==='P'
      const header=document.querySelector('.lobby header')
      const style=fleet?getComputedStyle(header,'::after'):getComputedStyle(document.body)
      img.src=style.backgroundImage.slice(5,-2)
      await img.decode()
      if(fleet){
        const w=parseFloat(style.width),h=parseFloat(style.height)
        if(w<innerWidth*.9||Math.abs(w/h-img.naturalWidth/img.naturalHeight)>.01)
          throw Error('Fleet cropped or distorted: '+race)
        if(parseFloat(style.top)<header.clientHeight-1)throw Error('Header overlaps fleet')
      }
      return img.src.length
    },race)
    art.add(size)
    const marks=await p.locator('.pings svg').evaluateAll(list=>list.map(node=>({
      y:parseFloat(node.style.top),width:parseFloat(getComputedStyle(node).width)
    })))
    assert.equal(marks.length,race==='R'?11:0)
    for(let i=1;i<marks.length;i++){
      assert(marks[i].y>marks[i-1].y&&marks[i].width>marks[i-1].width)
    }
    await p.screenshot({path:'dist/lobby-'+race+'.png'})
  }
  assert.equal(art.size,4)
  for(const [width,height] of [[390,844],[844,390]]){
    await p.setViewportSize({width,height})
    await p.screenshot({path:'dist/lobby-'+width+'.png'})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  }
  await p.setViewportSize({width:1280,height:800})
  for(const [index,name] of ['人类','异虫','星灵'].entries()){
    await p.evaluate(i=>{
      const rolls=[(i+.5)/3,((i+1)%3+.5)/3]
      Math.random=()=>rolls.shift()??.5
    },index)
    await click('play')
    const sides=await p.locator('#intel h3').allTextContents()
    assert(sides[0].includes(name))
    assert(sides[1].includes(['异虫','星灵','人类'][index]))
    await click('quit');await click('resign');await click('home')
    assert.equal(await p.locator('.opts:not(.style) .on').allTextContents().then(a=>a.join('')),'随机随机')
  }
  assert.deepEqual(errors,[])
  console.log('Four offline covers, independent random draws, lobby restoration passed')
 }finally{await browser.close()}
})()
