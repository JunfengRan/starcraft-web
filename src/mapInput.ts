import type {MapView} from './draw'
import {clamp,dist} from './rules'

export function mapInput(v:MapView,{click,box,zoom,pan,canSelect}){
 const canvas=v.canvas,viewport=canvas.parentElement
 const rect=document.createElement('div')
 rect.className='marquee'
 rect.hidden=true
 canvas.parentElement.append(rect)
 const fingers=new Map<number,PointerEvent>()
 let gesture=null
 function measure(){
   const [a,b]=[...fingers.values()]
   return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
 }
 let start=null
 viewport.oncontextmenu=e=>e.preventDefault()
 // Begin drags on top of a squad badge as well as on bare terrain. Capturing
 // the badge itself leaves a normal click intact until the drag threshold.
 let dragged=false
 viewport.addEventListener('click',e=>{
   if(dragged){e.stopPropagation();dragged=false}
 },true)
 viewport.addEventListener('pointerdown',e=>{
   dragged=false
   const badge=(e.target as Element).closest('button')
   if(e.pointerType==='touch'){
     fingers.set(e.pointerId,e)
     if(fingers.size>=2){
       start=null;rect.hidden=true;dragged=true
       canvas.setPointerCapture(e.pointerId)
       gesture={...measure(),center:v.center,zoom:v.zoom}
       return
     }
   }
   if(start||!e.isPrimary)return
   start={badge,id:e.pointerId,x:e.clientX,y:e.clientY,p:v.planePoint(e),pan:e.button!==0,center:v.center}
   ;(badge||canvas).setPointerCapture(e.pointerId)
 })
 viewport.addEventListener('pointermove',e=>{
   if(fingers.has(e.pointerId))fingers.set(e.pointerId,e)
   if(gesture&&fingers.size>=2){
     const a=gesture,b=measure(),r=canvas.getBoundingClientRect()
     const z=clamp(a.zoom*b.d/a.d,1,7),scale=v.s/v.zoom
     const change=(x,y,c)=>((x-c)/a.zoom-(y-c)/z)/scale
     zoom({x:a.center.x+change(a.x,b.x,r.left+r.width/2),y:a.center.y+change(a.y,b.y,r.top+r.height/2)},z)
     return
   }
   if(!start||e.pointerId!==start.id)return
   const dx=e.clientX-start.x,dy=e.clientY-start.y
   const r=canvas.getBoundingClientRect(),sx=v.w/r.width,sy=v.h/r.height
   if(start.pan){pan({x:start.center.x-dx*sx/v.s,y:start.center.y-dy*sy/v.s});return}
   if(!canSelect()||Math.hypot(dx,dy)<5)return
   rect.hidden=false
   Object.assign(rect.style,{left:(Math.min(start.x,e.clientX)-r.left)*sx+'px',top:(Math.min(start.y,e.clientY)-r.top)*sy+'px',
     width:Math.abs(dx)*sx+'px',height:Math.abs(dy)*sy+'px'})
 })
 const clear=()=>{rect.hidden=true;start=null}
 const release=e=>{
   fingers.delete(e.pointerId)
   if(fingers.size<2)gesture=null
 }
 viewport.onlostpointercapture=viewport.onpointercancel=e=>{release(e);clear()}
 viewport.onpointerup=e=>{
   release(e)
   if(!start||start.id!==e.pointerId)return
   const a=start,drag=canSelect()&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>=5
   clear()
   if(a.pan)return
   dragged=drag
   if(drag)box(a.p,v.planePoint(e),e.shiftKey)
   else if(!a.badge)click(v,e)
 }
 viewport.onwheel=e=>{
   if(e.ctrlKey||e.metaKey)return
   e.preventDefault()
   const z=clamp(v.zoom*Math.exp(-e.deltaY*.0015),1,7),p=v.planePoint(e)
   const scale=v.zoom/z
   zoom({x:p.x+(v.center.x-p.x)*scale,y:p.y+(v.center.y-p.y)*scale},z)
 }
}
export function hitAt(team,p,scale,v?:MapView){
 const distance=o=>v?dist(v.project(o),p):dist(o,p)
 return team.filter(o=>!o.dead&&!o.cargo&&distance(o)<=Math.max(6/scale,o.r*1.35))
   .sort((a,b)=>distance(a)-distance(b))[0]
}
export function boxed(side,a,b,v?:MapView){
 // Rectangle endpoints stay in the camera plane even over an occluded cliff.
 const inside=o=>{
   const u=v?v.project(o):o
   return !o.dead&&!o.cargo&&(u.x-a.x)*(u.x-b.x)<=0&&(u.y-a.y)*(u.y-b.y)<=0
 }
 const units=side.units.filter(inside)
 return units.length?units:side.buildings.filter(inside)
}
