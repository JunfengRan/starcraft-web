import type {MapView} from './draw'

// Use the actual cost of every member, including morph ingredients.
export function representative(members){
  const totals=new Map<string,number>()
  for(const u of members)totals.set(u.kind,(totals.get(u.kind)||0)+u.paid[0]+3*u.paid[1])
  return members.reduce((best,u)=>totals.get(u.kind)>totals.get(best.kind)?u:best)
}

// Fix the stem length in CSS pixels, independent of zoom, neighbours and panel state.
export function positionMarkers(view:MapView,nav:HTMLElement,teams:any[][]){
 const buttons=nav.children
 view.c.save()
 view.c.beginPath()
 view.c.strokeStyle='#80d5daa0'
 view.c.lineWidth=1
 for(let i=0;i<teams.length;i++){
   const team=teams[i],b=buttons[i] as HTMLElement
   let x=0,y=0
   for(const u of team){const p=view.project(u);x+=p.x;y+=p.y}
   x=Math.round(view.ox+view.s*x/team.length)
   y=Math.round(view.oy+view.s*y/team.length)
   b.hidden=x<0||x>view.w||y<0||y>view.h
   if(b.hidden)continue
   const left=Math.max(0,Math.min(view.w-60,x-30)),top=Math.max(12,y-58)
   b.style.transform='translate('+left+'px,'+top+'px)'
   view.c.moveTo(left+30,top+16)
   view.c.lineTo(x,y-6)
 }
 view.c.stroke()
 view.c.restore()
}

export function raiseMarker(nav:HTMLElement,e:PointerEvent){
 let nearest=[],d=Infinity,offset=0
 const buttons=nav.querySelectorAll<HTMLButtonElement>('button:not([hidden])')
 for(const b of buttons){
   const r=b.getBoundingClientRect()
   const x=(e.clientX-r.left)*60/r.width,y=(e.clientY-r.top)*33/r.height
   if(x<0||x>60||y< -12||y>33)continue
   const distance=(x-30)**2+(y-12)**2
   if(distance<d){d=distance;nearest=[b];offset=x}
   else if(distance===d)nearest.push(b)
 }
 const front=nearest[Math.min(nearest.length-1,Math.floor(offset/60*nearest.length))]
 for(const b of buttons)b.classList.toggle('hovered',b===front)
}
