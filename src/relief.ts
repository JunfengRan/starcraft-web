import {clamp,W,H} from './rules'
import {elevation,ground,bridges,terraceHeight,bank} from './terrain'

// A tilted camera looking north. Depth narrows the far end of the table.
// Z is in map units. The same function projects terrain, effects and hitboxes.
export const tilt=.79
const rise=Math.sqrt(1-tilt*tilt)
const widthAt=y=>.84+.16*y/H
const smooth=t=>{const f=clamp(t,0,1);return f*f*(3-2*f)}
export function altitude(map,x,y){
 if(map==null||x<0||x>W||y<0||y>H)return 0
 if(x>90){x=W-x;y=H-y}
 if(x>=bank){
   const gap=bridges[map].some(([m,h])=>Math.abs(y-m)<=h)
   if(!gap&&map===1)return smooth((x-bank)*.65)*(6+.8*Math.sin(y*2)+Math.sin(y*.73+x))
   if(!gap)return -5*smooth((x-bank)*.82)
 }
 let z=terraceHeight(map,x,y)
 // Basalt spines separate the passes. Height is independent of the decal layer.
 if(x<bank&&ground(map,Math.floor(x),Math.floor(y))===1){
   z+=3.3+.55*Math.sin(x*1.45+y*.8)+.44*Math.cos(y*2-x)
 }
 return z
}
export const project=(x,y,z)=>({x:90+(x-90)*widthAt(y),y:58+(y-58)*tilt-rise*z})
export const at=(map,p)=>map==null?{x:p.x,y:p.y}:project(p.x,p.y,altitude(map,p.x,p.y)+(p.air?2.6:0))
const px=12,cols=W*px,rows=H*px
export function inverse(x,y,depth){
 if(!depth)return {x,y}
 const z=x<0||x>=W||y<0||y>=H?0:(depth[clamp(Math.floor(y*px),0,rows-1)*cols+clamp(Math.floor(x*px),0,cols-1)]-100)/10
 const wy=58+(y-58+rise*z)/tilt
 return {x:90+(x-90)/widthAt(wy),y:wy}
}
// Rasterize a textured height mesh once per map. A depth buffer retains the
// nearest surface where a raised platform hides its rear edge.
export function relief(texture:HTMLCanvasElement,map:number){
 const canvas=document.createElement('canvas')
 canvas.width=cols;canvas.height=rows
 const ctx=canvas.getContext('2d'),out=ctx.createImageData(cols,rows),rgba=out.data
 const depth=new Uint8Array(cols*rows).fill(100)
 const tiers=new Uint8Array(cols*rows)
 const hit=new Float32Array(cols*rows).fill(-100)
 const tw=texture.width,th=texture.height
 const tex=texture.getContext('2d').getImageData(0,0,tw,th).data
 const vertex=(x,y,z=altitude(map,x,y))=>{
   const p=project(x,y,z)
   return {x:p.x*px,y:p.y*px,z,u:x,v:y}
 }
 function triangle(a,b,c,edge=false){
   const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y
   const det=bx*cy-cx*by
   if(Math.abs(det)<1e-5)return
   const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(cols-1,Math.ceil(Math.max(a.x,b.x,c.x)))
   const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(rows-1,Math.ceil(Math.max(a.y,b.y,c.y)))
   const du=b.u-a.u,dv=b.v-a.v,dz=b.z-a.z,eu=c.u-a.u,ev=c.v-a.v,ez=c.z-a.z
   const nx=dv*ez-dz*ev,ny=dz*eu-du*ez,nz=du*ev-dv*eu
   const light=(.74*nz-.42*nx-.52*ny)/(Math.hypot(nx,ny,nz)||1)
   const face=edge||Math.abs(nx)+Math.abs(ny)>Math.abs(nz)*1.75
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const i=((x+.5-a.x)*cy-(y+.5-a.y)*cx)/det
     const j=((y+.5-a.y)*bx-(x+.5-a.x)*by)/det
     if(i<-.0001||j<-.0001||i+j>1.0001)continue
     const u=a.u+du*i+eu*j,v=a.v+dv*i+ev*j,z=a.z+dz*i+ez*j
     const id=x+y*cols,d=v*rise+z*tilt
     if(d<hit[id])continue
     tiers[id]=elevation(u,v,map)
     hit[id]=d;depth[id]=Math.round(100+10*z)
     const n=(Math.min(tw-1,Math.floor(u*tw/W))+tw*Math.min(th-1,Math.floor(v*th/H)))*4
     const l=clamp(.66+.59*light+z*.035,.32,1.52)
     let r=tex[n]*l,g=tex[n+1]*l,b=tex[n+2]*l
     if(face){
       const cracks=4*Math.sin(u*12+v*8+z)+3*Math.cos(u*21-v*15)
       const strata=(z+.26*Math.sin(u*.91+v))%1.3
       const shade=(edge?.83:1.35)*(strata>.99?1.48:1)*(.95+.16*Math.sin(u*1.85+v))
       const warm=map===1,rift=map===2
       r=((warm?78:rift?46:19)+z+cracks)*shade
       g=((warm?39:rift?78:47)+z*2+cracks)*shade
       b=((warm?25:rift?53:64)+z*2+cracks)*shade
     }else if(z<0){
       const wave=Math.cos((u-90)*1.3+Math.sin(v*.63)+.32*Math.cos(v*3))
       const glow=(.58+.23*wave+.19*Math.sin(v*.49+u))*(1-Math.abs(u-90)/8)
       if(map===1){r+=35+68*glow;g+=15+36*glow;b+=7}
       else if(map===2){r+=18*glow;g+=66+143*glow;b+=42+95*glow}
       else {g+=42+115*glow;b+=62+116*glow}
     }
     const pos=id*4
     rgba[pos]=r;rgba[pos+1]=g;rgba[pos+2]=b;rgba[pos+3]=255
   }
 }
 let row=[]
 for(let y=0;y<=H;y+=.5){
   const next=[]
   for(let x=0;x<=W;x+=.5){
     const a=vertex(x,y),i=next.length
     if(i&&y){triangle(row[i-1],row[i],a);triangle(row[i-1],a,next[i-1])}
     next.push(a)
   }
   row=next
 }
 for(let i=1;i<row.length;i++){
   const a=row[i-1],b=row[i],c=vertex(b.u,H,-7),d=vertex(a.u,H,-7)
   triangle(a,b,c,true);triangle(a,c,d,true)
 }
 ctx.putImageData(out,0,0)
 // Use the frontmost mesh triangle, including at the lip of a cliff.
 // Merge adjacent scanlines so clipping does not require per-frame pixel reads.
 const masks=[new Path2D(),new Path2D(),new Path2D()]
 let previous=new Map()
 for(let y=0;y<=rows;y++){
   const active=new Map()
   if(y<rows)for(let x=0;x<cols;){
     const left=x,tier=tiers[y*cols+x]
     while(x<cols&&tiers[y*cols+x]===tier)x++
     const key=(tier*cols+left)*(cols+1)+x
     active.set(key,previous.get(key)??{left,right:x,tier,top:y})
   }
   for(const [key,r] of previous)if(!active.has(key))
     masks[r.tier].rect(r.left/px,r.top/px,(r.right-r.left)/px,(y-r.top)/px)
   previous=active
 }
 return {canvas,depth,masks}
}
