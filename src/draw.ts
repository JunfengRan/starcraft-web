import {creepField} from './creep'
import {mineralPatch} from './terrain'
import {relief,at,inverse,tilt} from './relief'
import {loaded,portrait} from './art'
import {sitesFor,ground,elevation,bridges,bank,ramps,footprint,problem,snap,attachment} from './terrain'
import { Game, W, H, D, rng, ravine, gaps, dist, clamp, blocked, clock, waypoint } from './engine'
const friend = '#55f2df',
  enemy = '#ff8067',
  gold = '#ffd57b',
  steel = '#98abc9'
const color = (id) => (id ? enemy : friend)
const TAU = Math.PI * 2
type C = CanvasRenderingContext2D
function poly(c: C, p: number[], fill: string, stroke = '', w = 0.15) {
  c.beginPath()
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  c.closePath()
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.lineWidth = w
    c.strokeStyle = stroke
    c.stroke()
  }
}
function circle(c: C, x, y, r, f, stroke = '', w = 0.18) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  if (f) {
    c.fillStyle = f
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = w
    c.stroke()
  }
}
function line(c: C, x, y, a, b, col, w = 0.2) {
  c.strokeStyle = col
  c.lineWidth = w
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(a, b)
  c.stroke()
}
function aura(c: C, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(1, col.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function hex(c: C, x, y, r, f, s = '', w = 0.14) {
  let p = []
  for (let j = 0; j < 6; j++) p.push(x + r * Math.cos((j * TAU) / 6), y + r * Math.sin((j * TAU) / 6))
  poly(c, p, f, s, w)
}
function stone(c: C, x, y, r, rnd) {
  let f = rnd(),
    a = '#39445b',
    b = '#101829',
    d = '#1d2a3b'
  c.save()
  c.translate(x, y)
  c.scale(r, r * 0.83)
  c.rotate(f * 0.75 - 0.38)
  poly(
    c,
    [-1, 0.5, -1.2, -0.2, -0.6, -0.9, 0.3, -1, 0.94, -0.35, 1.28, 0.7, 0.4, 1.25, -0.5, 1.04],
    '#080f19',
  )
  poly(c, [-1, 0.3, -1.2, -0.2, -0.6, -0.9, 0.3, -1, 0.94, -0.35, 0.8, 0.47, 0.2, 0.72, -0.5, 0.74], d)
  poly(c, [-1, 0.3, -0.6, -0.9, 0.3, -1, 0.94, -0.35, 0.1, -0.5], f < 0.5 ? a : '#303f50')
  poly(c, [0.1, -0.5, 0.94, -0.35, 0.8, 0.47, 0.1, 0.66], b)
  poly(c, [-1, 0.3, 0.1, -0.5, 0.1, 0.66, -0.5, 0.74], '#243449')
  c.restore()
}
// Paint the terrain once, before the height mesh and the fog overlay.
const regions=[
  {soil:'#184058',haze:['#5ac8de55','#6499dc33','#0e223d66'],road:'#264b60',rim:'#9ce0ec',peak:'#31576c',high:'#7cbcc566',low:'#051829',pad:'#132f42'},
  {soil:'#955637',haze:['#f0a24a66','#f7c99344','#50212577'],road:'#79432c',rim:'#ffd197',peak:'#743321',high:'#ffcd7655',low:'#38191a',pad:'#4a2c27'},
  {soil:'#396050',haze:['#87c97a55','#78bc9a66','#0e231877'],road:'#626b4b',rim:'#b5f3bf',peak:'#395438',high:'#b8d88147',low:'#052624',pad:'#193a32'}
]
function terrainDetails(c:C,map:number,rnd){
  if(map===0){
    // Frost veins, with a faint hexagonal survey grid beneath.
    for(let i=0;i<580;i++){
      const x=rnd()*W,y=rnd()*H,v=1+rnd()*5
      poly(c,[x,y,x+v,y-v*.7,x+v*.35,y-v*.15,x+v*.44,y+.12],i%3?'#cafbff15':'#042c423b')
    }
  }else if(map===1){
    // Wind-blown ripples follow contours rather than the tile grid.
    for(let i=0;i<330;i++){
      const x=rnd()*W,y=rnd()*H,h=rnd()*2+1
      for(let j=0;j<5;j++){
        c.beginPath()
        c.moveTo(x+j*.25,y+j*.54)
        c.bezierCurveTo(x+3,y-h+j*.6,x+6,y+h+j*.6,x+10,y-1+j*.58)
        c.strokeStyle=j===0?'#44222444':'#ffdf991f';c.lineWidth=j===0?.36:.14;c.stroke()
      }
    }
  }else if(map===2){
    // Fractures and impact craters on the two sides of the rift.
    for(let i=0;i<68;i++){
      const x=rnd()*W,y=rnd()*H,r=.45+rnd()*3.7
      circle(c,x,y,r,'#0c251b66','#d5ff993d',.17)
      circle(c,x,y-.3,r*.88,'#0a221244','#112e1966',.2)
      let a=x,b=y
      for(let j=0;j<6;j++){
        const u=a+rnd()*3,v=b+rnd()*4-2
        line(c,a,b,u,v,'#143025',.45)
        line(c,a,b,u,v,'#b8d1816b',.15)
        a=u;b=v
      }
    }
  }
}
function terrain(map?:number,ops=true) {
  const region=regions[map>=6?map-6:map]||regions[0]
  const sites=sitesFor(map)
  let canvas = document.createElement('canvas')
  canvas.width = 2700
  canvas.height = 1740
  let c = canvas.getContext('2d')!,
    rnd = rng(1781)
  c.scale(15, 15)
  c.fillStyle = region.soil
  c.fillRect(0, 0, W, H)
  for (let i = 0; i < 480; i++) {
    let x = rnd() * W,
      y = rnd() * H
    aura(c, x, y, rnd() * 16 + 4, region.haze[i%3])
  }
  for (let i = 0; i < 21000; i++) {
    let x = rnd() * W,
      y = rnd() * H
    c.fillStyle = i % 2 ? '#0b132633' : '#96b7bd16'
    c.fillRect(x, y, rnd() * 0.43, 0.15)
  }
  terrainDetails(c,map,rnd)
  if(map!==1&&map!==2)for (let i = 0; i <= W; i += 6)
    for (let j = 0; j <= H + 6; j += 6.928) hex(c, i, j + (i % 12 ? 3.464 : 0), 4, '', '#a6eaff0b', 0.09)
  for (let side of [0, 1]) {
    c.save()
    if (side) {
      c.translate(W, H)
      c.rotate(Math.PI)
    }
    const paths=map==null?null:map===1?[
      [[16,93],[28,93],[39,78],[54,78],[60,86],[76,98],[90,98]],
      [[43,102],[63,101],[76,98]],
      [[39,78],[25,66],[22,47],[18,34],[17,16],[35,10],[56,12],[77,21],[90,18]],
      [[22,47],[36,47],[49,48],[58,58],[74,58]]
    ]:map===2?[
      [[16,93],[28,93],[39,78],[51,77],[56,77],[56,58],[90,58]],
      [[39,78],[25,66],[16,49],[30,44],[44,49],[58,40],[90,40]],
      [[16,49],[18,18],[46,18],[57,18],[57,36],[70,40]],
      [[51,102],[63,101],[65,88],[75,88],[78,72]],
      [[56,58],[77,58],[78,72],[90,76]]
    ]:[
      [[16,93],[28,93],[39,78],[51,77],[55,77],[55,58],[90,58]],
      [[39,78],[25,72],[25,66],[24,48]],
      [[39,78],[39,100],[51,102],[63,100],[74,100],[90,bridges[map].at(-1)[0]]],
      [[24,48],[24,32],[28,21],[47,18],[77,21],[90,bridges[map][0][0]]]
    ]
    for (let road of paths||[
      [
        [16, 93],
        [39, 78],
        [66, 58],
        [90, 58],
      ],
      [[16,93],[51,102],[70,95],[90,95]],
      [
        [39, 78],
        [24, 48],
        [47, 18],
        [90, 21],
      ],
    ]) {
      c.lineJoin = 'round'
      c.beginPath()
      for (let [x, y] of road) c.lineTo(x, y)
      for (let [col, width] of [
        ['#09172950', 6],
        [region.rim+'66', 5.6],
        [region.road, 4.9],
      ] as const) {
        c.lineWidth = width
        c.strokeStyle = col
        c.stroke()
      }
      c.setLineDash([1, 2])
      c.lineWidth = 0.14
      c.strokeStyle = '#9dbecc44'
      c.stroke()
      c.setLineDash([])
    }
    for (let i = 0; i < 80; i++) {
      stone(c, rnd() * W, rnd() * 2, rnd() * 2.8 + 0.4, rnd)
      stone(c, rnd() * 2, rnd() * H, rnd() * 2 + 0.4, rnd)
    }
    if(map==null)for (let [x, y] of [
      [65, 37],
      [12, 62],
      [39, 38],
      [65, 83],
      [11, 7],
      [26, 106],
      [56, 68],
      [75, 8],
      [25, 24],
    ]) {
      for (let i = 0; i < 13; i++)
        {
          const a=x+rnd()*8-4,b=y+rnd()*5-2,r=rnd()*2.35+.65
          stone(c,a,b,r,rnd)
        }
    }
    c.restore()
  }
  if(map==null){
  for (let y = 0; y < H; y += 0.16) {
    let x = ravine(y)
    line(c, x - 6.5, y, x + 6.5, y, '#030d20', 0.23)
    line(c, x - 3, y, x + 3, y, '#123853', 0.24)
    line(c, x + Math.cos(y * 0.5) * 2, y, x + Math.cos(y * 0.5) * 2 + rnd() * 0.6, y, '#3184a2', 0.26)
  }
  for (let i = 0; i < 270; i++) {
    let y = rnd() * H
    stone(c, ravine(y) + (i % 2 ? 1 : -1) * (5.6 + rnd() * 1.7), y, rnd() * 1.55 + 0.6, rnd)
    if (i % 5 === 0) aura(c, ravine(y), y, 5, '#1b94cf37')
  }
  for (let [y, h] of gaps) {
    c.fillStyle = '#0a1420'
    c.fillRect(79, y - h, 22, h * 2)
    for (let i = 0; i < 11; i++) {
      c.fillStyle = ['#435465', '#3a4c5b'][i % 2]
      c.fillRect(79 + i * 2, y - h, 1.87, h * 2)
      line(c, 79 + i * 2, y - h + 0.5, 80.7 + i * 2, y - h + 0.5, '#a5b5b4', 0.1)
    }
    for (let p of [y - h, y + h]) {
      line(c, 79, p, 101, p, '#101d2a', 0.85)
      for (let i = 80; i < 102; i += 4) {
        line(c, i - 1, p, i + 1, p, gold, 0.22)
        aura(c, i, p, 1.8, '#ffae4f44')
      }
    }
    for (let i of [82, 98])
      for (let s of [-1, 1]) line(c, i, y + s * 1.2, i + Math.sign(i - 90), y, '#adc9ce99', 0.22)
  }
  }else{
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const v=ground(map,x,y,ops),h=elevation(x+.5,y+.5,map)
      if(v===4){
        const edge=(i,j)=>ground(map,i,j,ops)!==4
        c.fillStyle=edge(x,y-1)?region.low:edge(x,y-2)?'#0a1420':'#030913'
        c.fillRect(x,y,1.02,1.02)
        if(edge(x,y+1))line(c,x,y+1,x+1,y+1,region.rim,.35)
        if(edge(x,y-1))line(c,x,y,x+1,y,region.rim,.24)
        for(const d of [0,1])if(edge(x+2*d-1,y))line(c,x+d,y,x+d,y+1,region.rim,.29)
        if(rnd()<.12)circle(c,x+.5,y+.5,.075,region.rim)
        continue
      }
      c.fillStyle=v===2?region.low:v?region.peak:h===2?region.rim+'66':h?region.high:'#21384918'
      c.fillRect(x,y,1,1)
      if(v&&y>0&&!ground(map,x,y-1,ops))line(c,x,y,x+1,y,region.rim,.25)
      if(v&&x>0&&!ground(map,x-1,y,ops))line(c,x,y,x,y+1,region.rim,.23)
      if(map!==1&&v&&x>=bank&&x<W-bank){c.fillStyle=region.low;c.fillRect(x,y,1,1)}
      else if(v&&rnd()<.16)stone(c,x+.5,y+.5,.46,rnd)
    }
    for(const [y,h] of bridges[map]){
      if(map===1||map===2){
        const w=map===1?9:4
        for(let j=0;j<180;j++){
          const x=90+(rnd()-.5)*w*2,b=y+(rnd()-.5)*h*2
          circle(c,x,b,.06+rnd()*.19,j%2?region.rim+'55':region.low+'77')
        }
        for(const d of [-1,1])line(c,86,y+d*h,94,y+d*h,region.rim,.28)
        continue
      }
      for(let x=bank;x<W-bank;x++){
        c.fillStyle=x%2?region.road:region.peak;c.fillRect(x,y-h,.94,h*2)
        line(c,x,y-h,x,y+h,region.rim+'88',.14)
      }
      for(let i=y-h+1;i<y+h;i+=2)line(c,86.4,i,93.6,i,region.rim+'5c',.13)
      for(const d of [-h,h])line(c,bank,y+d,W-bank,y+d,gold,.22)
    }
    for(let j=0;j<2;j++){
      c.save();if(j){c.translate(W,H);c.rotate(Math.PI)}
      for(const r of ramps[map]){
        const mid=(r.lo+r.hi)/2,n=(r.hi-r.lo)/2
        const edge=r.edge+(r.vertical&&r.edge===bank?1.5:0)
        c.save()
        if(r.vertical)c.translate(edge,mid)
        else{c.translate(mid,edge);c.rotate(Math.PI/2)}
        c.fillStyle=region.road;c.fillRect(-2.6,-n,5.2,n*2)
        for(let i=-3;i<=3;i++){
          line(c,i*.76,-n,i*.76,n,region.low,.52)
          line(c,i*.76+.2,-n,i*.76+.2,n,region.rim,.22)
        }
        for(const side of [-1,1]){
          line(c,-2.7,side*(n-.24),2.7,side*(n-.24),'#192934',.6)
          for(const d of [-2,0,2])line(c,d-.53,side*(n-.24),d+.53,side*(n-.24),'#ffc06f',.35)
          // Illuminate both landings, including the far lip obscured by the tilt.
          for(const d of [-1,1]){
            const y=side*(n-.38)
            line(c,2.6*d,y,4.1*d,y,'#0b1d28',1)
            line(c,2.7*d,y,4*d,y,'#ffbb52',.48)
            line(c,3.8*d,y,3.8*d,y-side*1.25,'#ffe8a0',.48)
            aura(c,3.7*d,y,1.8,'#fcb86377')
          }
        }
        c.restore()
      }
      c.restore()
    }
  }
  for (let p of sites) {
    let x = p.x,
      y = p.y
    if(map===1){
      circle(c,x,y,7.1,region.pad+'99',region.rim+'aa',.24)
      for(let i=0;i<12;i++){
        const a=i*TAU/12
        line(c,x+6.6*Math.cos(a),y+6.6*Math.sin(a),x+7.5*Math.cos(a),y+7.5*Math.sin(a),'#f7bc76',.24)
      }
    }else if(map===2){
      poly(c,[x-7,y,x,y-7.4,x+7,y,x,y+7.4],region.pad,region.rim,.22)
      aura(c,x,y,8,'#cbff7255')
    }else hex(c, x, y, 7.1, region.pad+'99', region.rim, 0.23)
    hex(c, x, y, 5.7, '#35445466', '#93aabb55')
    circle(c, x, y, 4.8, '', '#172536', 0.58)
    for (let i = 0; i < 8; i++) {
      const {x:X,y:Y}=mineralPatch(p,i)
      aura(c, X, Y, 3.6, '#149dff55')
      portrait(c,'U','mineral',X,Y,3.9)
    }
    for (let q of [-1, 1]) {
      portrait(c,'U','gas',x,y+q*8.4,4.6)
      aura(c, x, y + q * 8.4, 3.5, '#5de58166')
    }
  }
  return canvas
}
let bg,painted=false,lastOps,lastMap:number,surface:ReturnType<typeof relief>
// Composite the same reachable cells used for movement, including the
// height projection. Repaint the texture only when the field changes.
const stains=new WeakMap()
function paintCreep(c,s,project,mini){
 const field=creepField(s)
 let layers=stains.get(field)
 if(!layers)stains.set(field,layers={})
 const name=mini?'mini':'main'
 if(!layers[name]){
   const img=layers[name]=document.createElement('canvas'),scale=mini?2:7
   img.width=180*scale;img.height=116*scale
   const t=img.getContext('2d')
   t.scale(scale,scale)
   for(const i of field.tiles){
     const x=i%180,y=Math.floor(i/180),p=project({x:x+.5,y:y+.5})
     const rim=[-1,1,180,-180].some(k=>!field.cells[i+k])
     t.fillStyle=rim?'#e690ff':(i*137%17<6?'#75359a':'#551e77')
     t.beginPath();t.ellipse(p.x,p.y,.88,mini?.9:.74,0,0,TAU);t.fill()
     if(!mini&&i%3===0){
       t.strokeStyle='#c569df';t.lineWidth=.1;t.beginPath();t.moveTo(p.x-.8,p.y)
       t.quadraticCurveTo(p.x,p.y-.8,p.x+.85,p.y+.35);t.stroke()
     }
   }
 }
 c.save();c.globalAlpha=mini?.55:.46;c.drawImage(layers[name],0,0,180,116);c.restore()
}
export class MapView {
  // The minimap and panning both start from the rectangle actually painted.
  bounds={x:0,y:0,w:W,h:H}
  viewport:MapView|null=null
  get center(){
    const a=this.bounds
    return {x:a.x+a.w/2,y:a.y+a.h/2}
  }
  preview:any=null
  builder:number=null
  freeView=false; lens:any=null; zoom=1; view=0; chosen=[]; target:any=null
  c: C
  w = 0
  h = 0
  s = 1
  ox = 0
  oy = 0
  canvas: HTMLCanvasElement
  constructor(canvas) {
    this.canvas = canvas
    this.c = canvas.getContext('2d')
    if(!bg){bg=terrain();painted=loaded()}
  }
  terrainId:number
  project(p){return at(this.terrainId,p)}
  screen(p){const q=this.project(p);return {x:this.ox+q.x*this.s,y:this.oy+q.y*this.s}}
  planePoint(e) {
    let r = this.canvas.getBoundingClientRect()
    const x=((e.clientX-r.left)*this.w/r.width-this.ox)/this.s,y=((e.clientY-r.top)*this.h/r.height-this.oy)/this.s
    return {x,y}
  }
  point(e) {
    const {x,y}=this.planePoint(e)
    return inverse(x,y,this.terrainId==null?null:surface?.depth)
  }
  draw(g: Game, selected, mini = false) {
    let c = this.c,
      v = this.canvas,
      w = v.clientWidth,
      h = v.clientHeight,
      dpr = Math.min(devicePixelRatio, 2)
    if (!w || !h) return
    if (v.width !== Math.round(w * dpr) || v.height !== Math.round(h * dpr)) {
      v.width = Math.round(w * dpr)
      v.height = Math.round(h * dpr)
    }
    this.terrainId=mini?undefined:g.terrainId
    const angled=this.terrainId!=null
    const project=p=>this.project(p)
    const plane=angled?tilt:1
    const ring=(p,r,fill,stroke='',width=.18)=>{
      const v=project(p)
      c.save();c.translate(v.x,v.y);c.scale(1,plane);circle(c,0,0,r,fill,stroke,width);c.restore()
    }
    const pad=g.margin,span=W+2*pad,height=(angled?106:H)+2*pad
    let f = mini ? null : this.lens||g.front,
      S = (this.s = !mini&&g.front&&!this.freeView ? Math.max(w/span,h/(H+pad*2),Math.min(w/96,h/68)*this.zoom) : Math.min(w/span,h/height)*(mini?1:this.zoom))
    // Pan in the image plane. The camera must not climb a cliff when crossing it.
    const hw=Math.min(span/2,w/(2*S)),hh=Math.min(height/2,h/(2*S))
    const aim=f?(f.camera?f:project(f)):{x:90,y:angled?57:58}
    const x=clamp(aim.x,hw-pad,W+pad-hw),y=clamp(aim.y,(angled?4:0)+hh-pad,(angled?110:H)+pad-hh)
    this.bounds={x:x-hw,y:y-hh,w:hw*2,h:hh*2}
    const center={x,y}
    this.ox = w / 2 - x * S
    this.oy = h / 2 - y * S
    this.w = w
    this.h = h
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.fillStyle = '#070e19'
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(this.ox, this.oy)
    c.scale(S, S)
    if(lastOps!==g.ops||lastMap!==g.terrainId||!painted&&loaded()){lastMap=g.terrainId;lastOps=g.ops;bg=terrain(lastMap,lastOps);painted=loaded();surface=null}
    if(angled&&!surface)surface=relief(bg,lastMap)
    const world=angled?surface.canvas:bg
    if(pad){
      const outline=[[-pad,-pad],[W+pad,-pad],[W+pad,H+pad],[-pad,H+pad]]
      poly(c,outline.flatMap(([x,y])=>{const p=project({x,y});return [p.x,p.y]}),'#020815','#40718c',.24)
      const rand=rng(821)
      for(let i=0;i<(mini?90:380);i++){
        const side=i%4,a=rand(),b=rand()*pad
        const p=project(side<2?{x:side?W+b:-b,y:a*H}:{x:a*span-pad,y:side===2?-b:H+b})
        const r=i%7?.1:.22
        c.fillStyle=i%5?'#7db3e677':'#ffdeabcc'
        c.fillRect(p.x,p.y,r,r)
      }
    }
    c.drawImage(world, 0, 0, W, H)
    c.fillStyle = '#01071669'
    c.fillRect(0, 0, W, H)
    let s = g.sides[this.view===1?1:0],
      time = performance.now() / 1000
    const yours = s.buildings.concat(s.units.filter((u) => !u.cargo))
    if(mini&&g.ops)for(const a of g.sides)if(a.race==='Z'&&(s===a||this.view===2))paintCreep(c,a,project,true)
    if (!mini) {
      // A lower observer's circle cannot light up a higher plateau or its creep.
      const full=this.view===2
      const masks=angled&&!full?surface.masks:[null]
      const eyes=yours.filter(u=>!u.dead).map(u=>({p:project(u),r:g.sightRadius(u),level:g.sightTier(u)}))
      for(const z of g.zones)if(z.owner===s.id&&z.type==='scan'&&z.until>g.time)
        eyes.push({p:project(z),r:z.r,level:2})
      for(const [level,mask] of masks.entries()){
        c.save()
        if(!full){
          c.beginPath()
          for(const eye of eyes)if(eye.level>=level){
            const {p,r}=eye
            c.moveTo(p.x+r,p.y);c.ellipse(p.x,p.y,r,r*plane,0,0,TAU)
          }
          c.clip()
          if(mask)c.clip(mask)
        }
        c.drawImage(world,0,0,W,H)
        if(g.ops)for(const a of g.sides)if(a.race==='Z')paintCreep(c,a,project,false)
        c.restore()
      }
      if(!g.ops&&s.race==='Z')for(const b of s.bases)ring(b,16,'#a14ddd21','#cc87ec66',.14)
      for(const z of g.zones)if(z.owner===s.id||this.view===2){
        if(z.type==='creep')ring(z,z.r,'#a14ddd34','#cc87ec99',.17)
        if(z.type==='scan'){
          ring(z,z.r,'#58bdff24','#68ceff',.18)
          const p=project(z);line(c,p.x,p.y,p.x+Math.cos(time*3)*z.r,p.y+Math.sin(time*3)*z.r*plane,'#68ceff',.18)
        }
      }
      for (let b of g.known(s))
        if (b.building && !s.visible.has(b.id)) {
          c.globalAlpha = 0.48
          const p=project(b);portrait(c,g.sides[b.owner??(1-s.id)].race,b.stage||b.kind,p.x,p.y,b.kind==='base'?6.5:3.9)
          c.globalAlpha = 1
        }
    }
    if(!mini)for(const detector of g.detectors(s)){
      if(this.chosen.includes(detector.id))ring(detector,detector.mode?15:11,'#80dbff0c','#80dbff99',1/S)
    }
    for(const p of s.radar){
      if(mini)circle(c,p.x,p.y,1.4,enemy)
      else this.tag('!',project(p).x,project(p).y,enemy)
    }
    for(const rock of g.rocks){
      const b={...rock,...project(rock)}
      const rnd=rng(145)
      for(let i=0;i<15;i++)stone(c,b.x+(rnd()-.5)*b.r*1.7,b.y+(rnd()-.5)*b.r*1.7,b.r*.5,rnd)
      const r=Math.max(b.r,7/S)
      circle(c,b.x,b.y,r,'#ffad3a22',gold,1.4/S)
      if(!mini){
        line(c,b.x-r,b.y-r,b.x+r,b.y-r,'#0c1015',4/S)
        line(c,b.x-r,b.y-r,b.x-r+2*r*b.hp/500,b.y-r,gold,2/S)
      }
    }
    const seen = g.sides[1-s.id].buildings.concat(g.sides[1-s.id].units).filter((o) => (this.view===2||s.visible.has(o.id)) && !o.cargo)
    for (let o of [...yours, ...seen].sort((a,b)=>Number(!!a.air)-Number(!!b.air)||a.y-b.y)) {
      if(f&&!nearScreen(o,x,y,150))continue
      let col = o.owner===s.id?friend:enemy,
        r = o.r
      if (mini) {
        circle(c, o.x, o.y, Math.max(1.55, r), col)
        continue
      }
      c.save()
      const pos=project(o)
      c.translate(pos.x,pos.y)
      if(angled){
        c.save()
        c.translate(.44*r,(o.air?2.25:0)+.52*r)
        c.transform(1.1,.12,-.5,.41,0,0)
        circle(c,0,0,r*1.28,'#0108149e')
        c.restore()
        if(o.building)c.translate(0,-.35*r)
      }
      if(o.kind==='mite'&&g.sides[o.owner].levels.speed)for(const j of [-1,1])line(c,-.65,j*.75,.15,j*.1,gold,.19)
      if(this.chosen.includes(o.id))line(c,-r,r+.4,r,r+.4,gold,2/S)
      if(o.lowered)c.globalAlpha=.38
      if(o.mining)c.globalAlpha=.88
      if (o.building && !o.done) c.globalAlpha = 0.55
      c.save()
      c.scale(1, 0.69)
      if(!angled)circle(c, 0.3, 0.76, r * 1.24, '#000711bb')
      c.restore()
      if (o.kind === 'base' || o.air) aura(c, 0, 0, r * 2, col + '55')
      if (o.air) c.translate(0, (angled?0:-.5) + Math.cos(time * 3 + o.id) * 0.2)
      c.save()
      const width=o.building?Math.max(13/S,2.6*r):Math.max((o.mining?7:10)/S,r*3.2+.22)
      if(!o.building){
        // Source portraits face right. Keep feet below the body even when turning west.
        c.scale(Math.cos(o.angle)<0?-1:1,1)
        c.rotate(Math.sin(o.angle)*(o.air?.52:.26))
      }
      portrait(c,g.sides[o.owner].race,o.stage||o.kind,0,0,width,o.mode,o.owner===s.id?"#42ff8f":"#ff4747")
      c.restore()
      if(o.mining&&o.load){
        const color=o.load==='gas'?'#8bff68':'#63dfff'
        circle(c,-Math.cos(o.angle)*width*.45,-width*.32,width*.22,color,'#06233e',.09)
      }
      if(o.owner===s.id&&s.isWarpGate(o))line(c,-r,-r,r,-r,o.cool>g.time?'#ffc947':'#72ffab',1.7/S)
      if(o.building&&o.mules?.length)portrait(c,'T','mule',-5,-1,4)
      if(o.boostUntil>g.time||o.injectAt>g.time){
        circle(c,0,0,r+1.6,o.boostUntil>g.time?'#1fbaff40':'#69ee8a42',o.boostUntil>g.time?'#5fd7ff':'#68ff93',.28)
      }
      if(o.extraSupply)this.tag('+8',0,-r-2,gold)
      if(o.sproutUntil>g.time){
        const fraction=(g.time-o.start)/(o.sproutUntil-o.start)
        line(c,-1.2,1,1.2,1,'#22122c',.52)
        line(c,-1.2,1,-1.2+2.4*fraction,1,'#ffdc72',.34)
      }
      if (o.building && !o.done) {
        let pct = (g.time - o.start) / (o.end - o.start)
        line(c, -r, r + 0.68, -r + 2 * r * pct, r + 0.68, gold, 0.36)
      }
      if ((g.front&&!o.mining) || o.hp < o.max || o.kind === 'base') {
        let a = Math.max(r, 1.15)
        line(c, -a, -r - 0.76, a, -r - 0.76, '#061019', 0.48)
        line(c, -a, -r - 0.76, -a + (2 * a * o.hp) / o.max, -r - 0.76, col, 0.26)
        if (o.shield)
          line(c, -a, -r - 1, -a + (2 * a * o.shield) / o.maxShield, -r - 1, '#8fbaff', 0.15)
      }
      if (o.building && o.owner===s.id && o.done && !s.powered(o)) circle(c, 0, 0, 0.6, enemy)
      c.restore()
    }
    if(mini&&s.rallyPoint){
      const {x,y}=s.rallyPoint
      const unit=1/S
      line(c,x,y,x,y-16*unit,gold,1.5*unit)
      poly(c,[x,y-16*unit,x+11*unit,y-12*unit,x,y-8*unit],gold)
    }
    if(!mini&&this.builder){
      const u=yours.find(o=>o.id===this.builder)
      if(u){
        ring(u,Math.max(2,15/S),'#ffcd431c',gold,2/S)
        this.tag('建造 #'+u.id,project(u).x,project(u).y+Math.max(3,28/S),gold)
      }
    }
    for(const z of g.zones)if(!mini&&!['scan','creep','wither'].includes(z.type)&&(this.view===2||z.owner===s.id||g.groundVisible(s,z,yours))){
      ring(z,z.r,g.time<z.start?'#faba3422':'#927aff65',z.owner?'#ff9673':'#ab9aff',.16)
    }
    for (let shot of g.shots.concat(g.missiles)) {
      if(mini||this.view!==2&&shot.owner!==s.id&&!g.groundVisible(s,shot,yours))continue
      const origin=project({...shot,air:D[shot.kind]?.air})
      const end=shot.boom?origin:project({x:shot.X,y:shot.Y})
      const p={...shot,...origin,X:end.x,Y:end.y}
      const life = (g.step - p.t) / 7
      if (p.boom) aura(c, p.x, p.y, 1 + life * 4, '#ffb351ce')
      else if(p.kind==='rifle'||p.kind==='armor'){
        if(life<.45){aura(c,p.x,p.y,2.4,'#ffbd46ee');line(c,p.x,p.y,p.X,p.Y,'#ffdb8799',.08)}
      }else if(p.due){
        let frac=(g.step-p.t+1)/(p.due-p.t+1),a=p.x+(p.X-p.x)*frac,b=p.y+(p.Y-p.y)*frac
        let col=p.kind==='ray'?'#72d2ff':'#ffd07c'
        line(c,a,b,a+(p.x-a)*.5,b+(p.y-b)*.5,col,.19);aura(c,a,b,1.3,col+'ef')
      }else {
        line(c, p.x, p.y, p.X, p.Y, p.owner ? '#ffa887bb' : '#89ffedcc', 0.14)
        aura(c, p.X, p.Y, 1.75, '#ffe199cc')
      }
    }
    if (!f && !mini) {
      let p = g.sites[selected]
      ring(p,7.6 + 0.35 * Math.sin(time * 5), '', gold, 0.34)
      if(g.terrainId==null)for (let [n, tx, ty] of [
        ['窄桥', 90, 16],
        ['主桥', 90, 46],
        ['侧桥', 90, 87],
      ] as const)
        this.tag(n, tx, ty, '#a3bdce')
      for (let b of g.sites) {
        let old = g.known(s).find((x) => x.kind === 'base' && x.site === b.id && !s.visible.has(x.id))
        this.tag(
          b.name + (old ? ' · ' + Math.floor(g.time - old.at) + 's前' : ''),
          project(b).x,
          project(b).y + 5,
          (b.id<7?0:1)===s.id?friend:enemy,
        )
      }
    }
    for (let p of g.fronts)
      if (!g.front||mini) {
        ring(p,6 + Math.sin(time * 5) * 2, '#fc5c3026', enemy, mini ? 1.3 : 0.48)
        if (!mini) this.tag('⚠ ' + p.name + ' 交战', project(p).x, project(p).y - 6, p.site!=null&&(p.site<7?0:1)===s.id?friend:enemy)
      }
    if(this.preview&&!mini){
      const {k,p}=this.preview,at=this.preview.land?s.pad(k,p):snap(k,p),r=footprint(k)/2
      const why=problem(s,k,at,true),col=why?'#ff514e':'#5bffb2'
      const pos=project(at)
      const footprintPath=(x,y,size)=>{
        c.beginPath()
        for(const [dx,dy] of [[0,0],[1,0],[1,1],[0,1]]){
          const p=project({x:x+dx*size,y:y+dy*size})
          c.lineTo(p.x,p.y)
        }
        c.closePath()
      }
      c.save()
      footprintPath(at.x-r,at.y-r,r*2)
      c.fillStyle=col+'50';c.fill()
      c.strokeStyle=col;c.lineWidth=2/S;c.stroke()
      if(s.race==='T'&&['gate','fac','port'].includes(k)){
        const slot=attachment(s,at)
        footprintPath(slot.x-1,slot.y-1,2);c.stroke()
      }
      c.restore();c.globalAlpha=.72;portrait(c,s.race,k,pos.x,pos.y,r*2.5,false,col);c.globalAlpha=1
      if(why)this.tag(why,pos.x,pos.y-r-2,col)
    }
    if(g.front&&!mini){let left=center.x-w/(2*S)+4,bottom=center.y+h/(2*S)-8;line(c,left,bottom,left+13,bottom,gold,.2);this.tag('13',left+6.5,bottom-1.5,gold)}
    if (mini && this.viewport && (g.front||this.viewport.lens)) {
      c.strokeStyle = gold
      c.lineWidth = 1
      const a=this.viewport.bounds
      c.beginPath()
      for(const [x,y] of [[a.x,a.y],[a.x+a.w,a.y],[a.x+a.w,a.y+a.h],[a.x,a.y+a.h]]){
        const p=inverse(x,y,this.viewport.terrainId==null?null:surface?.depth)
        c.lineTo(clamp(p.x,-pad,W+pad),clamp(p.y,-pad,H+pad))
      }
      c.closePath();c.stroke()
    }
    c.restore()
  }
  routes(g:Game,overlay:HTMLCanvasElement){
    if(overlay.width!==this.canvas.width||overlay.height!==this.canvas.height){
      overlay.width=this.canvas.width;overlay.height=this.canvas.height
    }
    const c=overlay.getContext('2d'),s=g.sides[this.view===1?1:0],scale=this.s
    const dpr=Math.min(devicePixelRatio,2)
    c.setTransform(dpr,0,0,dpr,0,0)
    c.clearRect(0,0,this.w,this.h)
    c.translate(this.ox,this.oy);c.scale(scale,scale)
    const points=new Map()
    for(const u of s.units.concat(s.buildings.filter(b=>b.air))){
      if(u.dead||u.cargo||(!u.dest&&!u.actions?.length))continue
      const marked=this.chosen.includes(u.id)||u.scout
      const color=marked?gold:'#65f4da'
      c.strokeStyle=color;c.globalAlpha=marked?.95:.4
      c.lineWidth=(marked?1.8:1)/scale;c.setLineDash([6/scale,4/scale])
      c.beginPath();const origin=this.project(u);c.moveTo(origin.x,origin.y)
      let from=u
      for(const q of [{point:u.dest,lane:u.lane},...(u.actions||[])]){
        if(!q.point||['hold','kite'].includes(q.k))continue
        const via=g.terrainId==null?waypoint(from,q.point,q.lane):q.point
        if(from===u&&u.nav&&g.terrainId!=null)for(const i of u.nav.path.slice(u.nav.i)){const shift=u.r>.5&&u.r<=.9?0:.5;const wp=this.project({x:i%180+shift,y:Math.floor(i/180)+shift});c.lineTo(wp.x,wp.y)}
        if(via!==q.point)c.lineTo(via.x,via.y)
        const p=this.project(q.point);c.lineTo(p.x,p.y)
        points.set(q.point.x+','+q.point.y,{...p,color})
        from={...q.point,air:u.air}
      }
      c.stroke()
    }
    c.setLineDash([]);c.globalAlpha=1
    for(const p of points.values())circle(c,p.x,p.y,4/scale,'#071521',p.color,1.8/scale)
    if(this.target)circle(c,this.project(this.target).x,this.project(this.target).y,7/scale,'#ffb45022',gold,1.6/scale)
    if(s.rallyPoint){
      const {x,y}=this.project(s.rallyPoint)
      line(c,x,y,x,y-16/scale,gold,1.8/scale)
      poly(c,[x,y-16/scale,x+11/scale,y-12/scale,x,y-8/scale],gold)
    }
  }
  tag(str, x, y, col) {
    let c = this.c
    c.save()
    c.translate(x, y)
    c.scale(1 / this.s, 1 / this.s)
    c.font = '600 11px system-ui'
    c.textAlign = 'center'
    let w = c.measureText(str).width + 10
    c.fillStyle = '#06111fce'
    c.fillRect(-w / 2, -10, w, 17)
    c.fillStyle = col
    c.fillText(str, 0, 2)
    c.restore()
  }
}
function nearScreen(o, x, y, d) {
  return Math.abs(o.x - x) < d && Math.abs(o.y - y) < d
}
