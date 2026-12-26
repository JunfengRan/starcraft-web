import {covered} from './creep'
import {sites as originals,dist,clamp,D} from './rules'
export const maps=['暮光高地','双翼荒原','碎星峡谷']
// Indices 3–8 retain the previous geometry for saved games. Map choice
// remains 0–2 for AI strategy selection, even when watching old recordings.
const positions=[
  originals,
  [[16,93],[39,78],[22,47],[43,102],[17,16],[49,48],[77,21]],
  [[16,93],[39,78],[16,49],[51,102],[46,18],[78,72],[44,49]]
]
const layouts=positions.slice(1).map(points=>originals.map(p=>{
  const [x,y]=points[p.id%7] as number[]
  return {...p,...(p.id<7?{x,y}:{x:180-x,y:116-y})}
}))
export const sitesFor=(m:number)=>layouts[m>=6?m-7:m-1]||originals
export const bridges=[
 [[21,2],[58,5],[95,2]],
 [[18,10],[98,10]],
 [[40,5],[58,3],[76,5]],
 [[21,2],[58,5],[95,2]],[[16,7],[39,5],[58,1],[77,5],[100,7]],[[21,4],[40,3],[58,2],[76,3],[95,4]],
 [[21,2],[58,5],[95,2]],[[18,10],[58,2],[98,10]],[[10,4],[40,3],[58,5],[76,3],[106,4]]]
export function mineralPatch(site,i){
 const a=(i-3.5)*.24+(site.id<7?Math.PI:0)
 return {x:site.x+8.3*Math.cos(a),y:site.y+8.3*Math.sin(a)}
}
export const footprint=k=>k==='base'?5:['cap','turret','battery','spore','sensor','gas'].includes(k)||D[k]?.addon?2:3
export const reflect=(p,id)=>id?{x:180-p.x,y:116-p.y}:p
// Coordinates are mirrored around the map centre. A ramp is an opening
// in a single cliff edge shared by movement, visibility and rendering.
export const fourth={turn:89,edge:63}
export const bank=86
const vertical=(edge,lo,hi)=>({vertical:true,edge,lo,hi})
const horizontal=(edge,lo,hi)=>({vertical:false,edge,lo,hi})
const homeRamp=vertical(28,89,96)
const frontRamp=vertical(51,72,82)
const thirdExit=horizontal(66,20,29)
const fourthExit=vertical(fourth.edge,96,105)
const far={left:32,right:58,top:4,bottom:32,
  ramps:[horizontal(32,38,47),vertical(58,12,21),vertical(32,17,24)]}
const third={left:9,right:36,top:34,bottom:61,
  ramps:[horizontal(61,20,29),vertical(36,43,52),horizontal(34,19,27)]}
const outer={left:64,right:86,top:5,bottom:35,
  ramps:[vertical(64,17,25),horizontal(35,71,79),vertical(86,10,22)]}
const valley={left:67,right:86,top:58,bottom:87,
  ramps:[horizontal(58,72,81),horizontal(87,71,79),vertical(86,73,79)]}
const mesa={...third,ramps:[horizontal(61,20,29),vertical(36,43,52),horizontal(34,14,23)]}
const rim={...outer,ramps:[vertical(64,17,25),horizontal(35,71,79),vertical(86,12,23)]}
export const terraces=[[far],[{...mesa,left:5},rim],[far,valley],[far],[third,outer],[far,valley],[far],[mesa,rim],[far,valley]]
export const ramps=terraces.map(list=>[homeRamp,frontRamp,thirdExit,fourthExit,...list.flatMap(v=>v.ramps)])
const spans=(r,p)=>p>=r.lo&&p<r.hi
export function elevation(x,y,map=0){
 if(x>90){x=180-x;y=116-y}
 if(x<28&&y>=82)return 2
 if(x<51&&y>=66||x<fourth.edge&&y>=fourth.turn)return 1
 for(const t of terraces[map])if(x>=t.left&&x<t.right&&y>=t.top&&y<t.bottom)return 1
 return 0
}
const step=(d,ramp=false)=>clamp(.5+d/(ramp?5:1.5),0,1)
export function terraceHeight(map,x,y){
 const natural=Math.min(step(51-x,spans(frontRamp,y)),step(y-66,spans(thirdExit,x)))
 const south=Math.min(step(fourth.edge-x,spans(fourthExit,y)),step(y-fourth.turn))
 const home=Math.min(step(28-x,spans(homeRamp,y)),step(y-82))
 let z=Math.max(natural,south)
 for(const t of terraces[map]){
   if(x<t.left-3||x>t.right+4||y<t.top-3||y>t.bottom+3)continue
   const edge=(d,k,v)=>{
     const ramp=t.ramps.some(r=>r.edge===k&&spans(r,v))
     return step(d+(ramp&&k===bank?1.5:0),ramp)
   }
   z=Math.max(z,Math.min(edge(x-t.left,t.left,y),edge(t.right-x,t.right,y),
     edge(y-t.top,t.top,x),edge(t.bottom-y,t.bottom,x)))
 }
 return 4.6*z+4.8*home
}
function cell(map,x,y){
 if(x>90){x=180-x;y=116-y}
 if(x>=bank&&!bridges[map].some(([m,w])=>Math.abs(y-m)<w))return 1
 if((x<28&&Math.abs(y-82)<1)||(Math.abs(x-28)<1&&y>=81&&!spans(homeRamp,y)))return 2
 if((x<51&&Math.abs(y-66)<1&&!spans(thirdExit,x))||(Math.abs(x-51)<1&&y>=65&&y<fourth.turn+1&&!spans(frontRamp,y)))return 2
 if((x>=50&&x<fourth.edge&&Math.abs(y-fourth.turn)<1)||(Math.abs(x-fourth.edge)<1&&y>=fourth.turn-1&&!spans(fourthExit,y)))return 2
 for(const t of terraces[map]){
   if(x<t.left||x>=t.right||y<t.top||y>=t.bottom)continue
   if(Math.min(x-t.left,t.right-x,y-t.top,t.bottom-y)<1&&
      !t.ramps.some(r=>Math.abs((r.vertical?x:y)-r.edge)<1&&spans(r,r.vertical?y:x)))return 2
 }
 if(map>=6)map-=6
 // Split the badlands into a pair of wide flanks around a central mesa.
 if(map===1){
   const d=Math.hypot(x-74,y-58)
   if(d<9&&Math.abs(y-58)>2||d>12&&d<17&&Math.abs(y-58)>6&&x<82)return 1
   if(x>37&&x<61&&Math.abs(y-(18+(x-37)*.49))<2.8)return 1
   if(x>55&&x<76&&Math.abs(y-(83-(x-55)*.56))<3)return 1
   return 0
 }
 // A forked canyon, with two diagonal ridges leading to the high valley.
 if(map===2){
   if(x>=60&&x<86&&Math.abs(y-(31-(x-60)*.51))<4)return 1
   if(x>=56&&x<85&&Math.abs(y-(48+(x-56)*.12))<2.7)return 1
   if(x>=63&&x<67&&y>9&&y<44&&Math.abs(y-40)>3)return 1
   if(x>29&&x<32&&y>24&&y<57&&Math.abs(y-44)>4)return 1
   if(x>66&&x<86&&Math.abs(y-96)<3)return 1
   return 0
 }
 if((map===0||map===3)&&x>=59&&x<66&&y>=34&&y<86&&Math.abs(y-58)>4)return 1
 if(map===4&&Math.hypot(x-61,y-58)<6)return 1
 if(map===5&&Math.abs(x-62)<2&&Math.abs(y-40)<19&&Math.abs(y-40)>3)return 1
 return 0
}
const layers=bridges.map((_,m)=>Uint8Array.from({length:180*116},(_,i)=>cell(m,i%180+.5,Math.floor(i/180)+.5)))
// Air corridors sit outside the flat ten-tile mining apron. Even cliff
// jumpers cannot enter them. Keep the old grid for imported recordings.
const airLayers=layers.map((base,m)=>{
 const data=base.slice()
 if(m<6)return data
 for(const id of [0,2]){
   const {x,y}=sitesFor(m)[id]
   for(let i=0;i<x-10;i++)for(let j=y-11;j<y+11;j++){
     const depth=x-10-i
     if(Math.abs(j+.5-y)>6+Math.min(4,depth)||depth>(id===0?7:6))continue
     const n=j*180+i
     data[n]=data[data.length-1-n]=4
   }
 }
 return data
})
export const skyMargin=10
export const offshore=(x,y)=>x<0||x>=180||y<0||y>=116
export const ground=(m,x,y,ops=true)=>m<3&&offshore(x,y)?4:(ops?airLayers:layers)[m][Math.floor(x)+Math.floor(y)*180]
export function newRocks(map){
 if(map===1)return [14,102].map((y,i)=>({x:90,y,hp:500,r:2.5,id:-1-i}))
 if(map===2)return [{x:90,y:58,hp:500,r:3,id:-1}]
 return (map%3===2?[40,76]:map%3===0?[21,95]:[58]).map((y,i)=>({x:90,y,hp:500,r:bridges[map].find(v=>v[0]===y)[1],id:-1-i}))
}
export function wall(s,k){
 if(s.race==='Z')return
 const options=s.race==='T'?{cap:[[28,90],[28,95]],gate:[[27.5,92.5]]}:{cap:[[51,73]],gate:[[50.5,75.5],[50.5,80.5]],core:[[50.5,80.5],[50.5,75.5]]}
 for(const [x,y] of options[k]||[]){
  const p=reflect({x,y},s.spawnSide)
  if(!problem(s,k,p))return p
 }
}
export function snap(k,p){
 const a=footprint(k)%2/2
 return {x:Math.round(p.x-a)+a,y:Math.round(p.y-a)+a}
}
export function problem(s,k,p,preview=false){
 const sites=s.game.sites,r=footprint(k)/2
 if(p.x-r<1||p.y-r<1||p.x+r>179||p.y+r>115)return '超出地图'
 if(k==='base'&&!sites.some(v=>dist(p,v)<4))return '请靠近矿区'
 if(k==='gas'&&!sites.some(v=>Math.abs(v.x-p.x)<2&&Math.abs(Math.abs(v.y-p.y)-8)<2))return '请对准瓦斯'
 for(let x=p.x-r+.5;x<p.x+r;x++)for(let y=p.y-r+.5;y<p.y+r;y++)if(ground(s.game.terrainId,x,y,s.game.ops))return '地形阻挡'
 if(s.game.ops&&s.race!=='Z'&&k!=='gas'&&(!preview||
   s.units.concat(s.buildings).some(u=>!u.dead&&!u.cargo&&dist(u,p)<11))&&covered(s.game,p))
   return '菌毯覆盖'
 const overlaps=b=>Math.max(Math.abs(b.x-p.x),Math.abs(b.y-p.y))<r+b.r
 if(s.game.rocks.some(overlaps)||s.game.sides.some(a=>a.buildings.some(b=>!b.dead&&!b.air&&(!preview||s===a||s.visible.has(b.id))&&overlaps(b))))return '位置已占用'
 if(!s.legal(k,p))return s.race==='P'?'缺少供能':'缺少菌毯'
 return ''
}
export function attachment(s,host){
 return {x:host.x+2.5*s.direction,y:host.y+.5*s.direction}
}
// Automatic placement only. Keep the mineral fan, both gas runs and a
// continuous exit to the ramp clear even when no refinery has been ordered.
const roomForAddon=(s,k)=>s.race==='T'&&['gate','fac','port'].includes(k)
function planned(s,k,p){
 const r=footprint(k)/2
 for(const v of s.game.sites){
   const x=(p.x-v.x)*(v.id<7?1:-1),y=Math.abs(p.y-v.y)
   if(y<7+r&&x+r>-10&&x-r<2)return false
   if(y<10+r&&Math.abs(x)<2+r)return false
   if(y<3+r&&x+r>0&&x-r<15)return false
   // Leave room to pass both ends of a Terran wall with depots down.
   if(v.id%7===0&&y<5+r&&x+r>8&&x-r<17)return false
 }
 for(const side of s.game.sides)for(const b of side.buildings){
   if(b.dead||b.air)continue
   const gap=k==='cap'&&b.kind==='cap'?0:1
   if(Math.max(Math.abs(p.x-b.x),Math.abs(p.y-b.y))<r+b.r+gap)return false
   if(!b.addon&&roomForAddon(side,b.kind)){
     const a=attachment(side,b)
     if(Math.max(Math.abs(p.x-a.x),Math.abs(p.y-a.y))<r+2)return false
   }
 }
 return true
}
export function automatic(s,k,site,worker,explicit,host){
 if(host){
   const p=attachment(s,host)
   return problem(s,k,p)?null:p
 }
 const v=s.game.sites[site]
 if(k==='gas')return [-8,8].map(d=>({x:v.x,y:v.y+d*s.direction})).find(p=>!problem(s,k,p))
 if(k==='base')return problem(s,k,v)?null:{x:v.x,y:v.y}
 const slot=!explicit&&!worker&&wall(s,k)
 if(slot)return slot
 const reverse=s.direction<0
 const o=reflect(worker||v,reverse)
 for(let i=0;i<(worker?65:s.game.fieldRules?400:260);i++){
  const a=i*2.4+(reverse?0:s.spawnSide)*Math.PI,r=(worker?2.5:5)+Math.floor(i/16)
  const p=reflect(snap(k,{x:o.x+r*Math.cos(a),y:o.y+r*Math.sin(a)}),reverse)
  if(s.game.fieldRules){
    const origin=worker||v
    if(elevation(p.x,p.y,s.game.terrainId)!==elevation(origin.x,origin.y,s.game.terrainId)||!planned(s,k,p))continue
  }
  if(problem(s,k,p))continue
  if(roomForAddon(s,k)){
    const a=attachment(s,p)
    if(problem(s,'lab',a)||s.game.fieldRules&&!planned(s,'lab',a))continue
  }
  return p
 }
}
// Per-world dynamic occupancy. Rebuilt after construction, destruction and depot changes.
const caches=new WeakMap()
function grid(g){
 let data=caches.get(g)
 if(data?.epoch===g.epoch)return data.cells
 const cells=(g.ops?airLayers:layers)[g.terrainId].slice()
 for(const b of [...g.rocks,...g.sides.flatMap(s=>s.buildings)]){
  if(b.dead||b.lowered||b.air||b.kind==='tumor')continue
  // A five-tile base can sit on an integer coordinate. Resolve half-cell ties
  // towards the same local edge at each spawn, including captured expansions.
  const flip=g.modern&&b.x>90
  const start=v=>flip?Math.floor(v-b.r+.5):Math.ceil(v-b.r-.5)
  const left=start(b.x),top=start(b.y)
  for(let x=left;x<left+2*b.r;x++)
    for(let y=top;y<top+2*b.r;y++)cells[x+y*180]=3
 }
 caches.set(g,{epoch:g.epoch,cells})
 return cells
}
export function resetGrid(g){caches.delete(g)}
function free(cells,x,y,r,jump){
 if(x<r||x>=180-r||y<r||y>=116-r)return false
 for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(y-r);j<=y+r;j++){
   const v=cells[i+j*180]
   if(v&&!(jump&&v===2))return false
 }
 return true
}
const cliff=u=>u.kind==='reaper'||u.kind==='spire'
const radius=u=>u.r>.9?1.01:u.r>.5?.65:.4
export const pass=(g,u,x,y)=>u.air?x>=-g.margin&&x<=180+g.margin&&y>=-g.margin&&y<=116+g.margin:free(grid(g),x,y,radius(u),cliff(u))
const xx=i=>i%180+.5, yy=i=>Math.floor(i/180)+.5
// Reverse breadth-first routing shares work across a whole attack group.
const fields=new WeakMap<Uint8Array,Map<number,Int32Array>>()
const bfs=new Int32Array(20880)
const clearance=new WeakMap<Uint8Array,Map<number,Uint8Array>>()
const forward=[-1,1,-180,180],backward=[1,-1,180,-180]
function index(v,large,flip){
 if(large)return flip?Math.ceil(v-.5):Math.round(v)
 return flip?Math.ceil(v)-1:Math.floor(v)
}
function route(g,u,q){
 const cells=grid(g),r=radius(u),jump=cliff(u)
 let cache=fields.get(cells)
 if(!cache)fields.set(cells,cache=new Map())
 const flip=g.modern&&g.sides[u.owner]?.spawnSide===1,dir=flip?-1:1
 const gx=index(q.x,g.modern&&r===.65,flip),gy=index(q.y,g.modern&&r===.65,flip)
 const shape=Math.round(r*10)+(jump?20:0)
 const key=gx+gy*180+21000*(shape+(flip?40:0))
 let next=cache.get(key)
 if(!next){
   next=new Int32Array(20880)
   const offset=r===.65?.5:0
   let masks=clearance.get(cells)
   if(!masks)clearance.set(cells,masks=new Map())
   let mask=masks.get(shape)
   if(!mask){
     mask=new Uint8Array(20880)
     for(let i=0;i<mask.length;i++)mask[i]=+free(cells,xx(i)-offset,yy(i)-offset,r,jump)
     masks.set(shape,mask)
   }
   const dirs=flip?backward:forward
   let head=0,n=0
   for(let w=0;!n&&w<10;w++)for(let dx=-w;dx<=w;dx++)for(let dy=-w;dy<=w;dy++){
     const x=gx+dx*dir,y=gy+dy*dir
     const i=x+y*180
     if(x>0&&y>0&&x<179&&y<115&&mask[i]){next[i]=-1;bfs[n++]=i}
   }
   while(head<n){
     const i=bfs[head++]
     for(const d of dirs){
       const j=i+d
       if(next[j]||j<0||j>=20880||Math.abs(j%180-i%180)>1)continue
       if(!mask[j]){next[j]=-2;continue}
       next[j]=i;bfs[n++]=j
     }
   }
   if(cache.size>40)cache.clear()
   cache.set(key,next)
 }
 const path=[]
 let i=index(u.x,r===.65,flip)+180*index(u.y,r===.65,flip)
 while(next[i]>0){i=next[i];path.push(i)}
 return path
}
export function steer(g,u,q){
 if(u.air)return q
 const cells=grid(g),r=radius(u),jump=cliff(u)
 if(!free(cells,u.x,u.y,r,jump)){
  for(let j=1;j<12;j++)for(let a=0;a<16;a++){
    const d=g.modern&&g.sides[u.owner]?.spawnSide?-j:j
    const x=u.x+d*Math.cos(a*.393),y=u.y+d*Math.sin(a*.393)
    if(free(cells,x,y,r,jump)){u.x=x;u.y=y;return q}
  }
 }
 let m=u.nav
 if(!m||m.epoch!==g.epoch||dist(m,q)>2||m.expires<=g.step){
   const d=dist(u,q),n=Math.ceil(d)
   if(d<4&&!(g.fieldRules&&u.mining)){u.nav=null;return q}
   let path=[]
   for(let i=1;i<=n;i++)if(!free(cells,u.x+(q.x-u.x)*i/n,u.y+(q.y-u.y)*i/n,r,jump)){
     path=route(g,u,q);break
   }
   m=u.nav={x:q.x,y:q.y,epoch:g.epoch,expires:g.step+Math.max(20,n*4),path,i:0}
 }
 const shift=r===.65?.5:0
 while(m.i<m.path.length){
   const i=m.path[m.i],x=xx(i)-shift,y=yy(i)-shift
   if(Math.abs(x-u.x)<.09&&Math.abs(y-u.y)<.09){m.i++;continue}
   // Bound shortcuts by distance from the mover. Re-evaluating an
   // unbounded lookahead each frame used to skip whole bends in a cliff.
   for(let j=m.i+1;j<Math.min(m.path.length,m.i+5);j++){
     const a=xx(m.path[j])-shift,b=yy(m.path[j])-shift
     const dx=a-u.x,dy=b-u.y
     if(dx*dx+dy*dy>16)break
     if(!free(cells,u.x+dx*.5,u.y+dy*.5,r,jump)||!free(cells,u.x+dx*.25,u.y+dy*.25,r,jump)||!free(cells,u.x+dx*.75,u.y+dy*.75,r,jump))break
     m.i=j
   }
   if(m.path[m.i]!==i)continue
   return {x,y}
 }
 return q
}
