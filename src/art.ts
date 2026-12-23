import {illustration} from './illustrations'
const extras=new Map<string,HTMLImageElement>()
function extra(r,k){
 const id=r+'/'+k
 if(!extras.has(id)){
   const svg=illustration(r,k)
   if(!svg){extras.set(id,null);return null}
   const image=new Image()
   image.src=svg;extras.set(id,image)
 }
 return extras.get(id)
}
import {icons,sprites} from '../data/art/index.json'
const lookup=keys=>new Map<string,number>(keys.map((k,i)=>[k,i]))
const frames=lookup(sprites.keys), tiles=lookup(icons.keys)
const sheet=new Image()
sheet.src='SPRITE_ATLAS'
export const loaded=()=>!!sheet.naturalWidth
export function picture(r,k,level=0){
 const key=r+'/'+k
 const frame=frames.get(key)
 if(frame!=null&&r!=='U'){
   const x=100*(frame%sprites.cols)/(sprites.cols-1),y=100*Math.floor(frame/sprites.cols)/(sprites.rows-1)
   return '<i class="art figure" data-art="'+key+'" style="background-position:'+x+'% '+y+'%"></i>'
 }
 const i=tiles.get(key+'-'+level)??tiles.get(key)??tiles.get('U/'+k)
 if(i==null){
   const image=extra(r,k)
   return image?'<i class="art figure" data-art="'+key+'" style="background-size:contain;background-image:url('+image.src+')"></i>':''
 }
 const x=100*(i%icons.cols)/(icons.cols-1),y=100*Math.floor(i/icons.cols)/(icons.rows-1)
 return '<i class="art" data-art="'+key+'" style="background-position:'+x+'% '+y+'%"></i>'
}
const outlines=new Map<string,HTMLCanvasElement>()
export function portrait(c,r,k,x,y,width,mode=false,tint=''){
 const key=r+'/'+k
 const i=(mode?frames.get(key+'-mode'):undefined)??frames.get(key)
 if(i==null){
   const image=extra(r,k)
   if(!image?.naturalWidth)return
   c.save()
   if(tint){c.shadowBlur=3;c.shadowColor=tint}
   for(let j=0;j<(tint?3:1);j++)c.drawImage(image,x-width/2,y-width/2,width,width)
   c.restore();return
 }
 if(!loaded())return
 const {size,cols}=sprites
 if(tint){
   const tag=i+tint
   if(!outlines.has(tag)){
     const canvas=document.createElement('canvas');canvas.width=canvas.height=144
     const pen=canvas.getContext('2d')
     const stamp=(dx,dy)=>pen.drawImage(sheet,i%cols*size,Math.floor(i/cols)*size,size,size,8+dx,8+dy,128,128)
     for(let j=0;j<12;j++)stamp(4*Math.cos(j*Math.PI/6),4*Math.sin(j*Math.PI/6))
     pen.globalCompositeOperation='source-in';pen.fillStyle=tint;pen.fillRect(0,0,144,144)
     pen.globalCompositeOperation='source-over';pen.shadowBlur=7;pen.shadowColor=tint;stamp(0,0)
     outlines.set(tag,canvas)
   }
   c.drawImage(outlines.get(tag),x-width*.5625,y-width*.5625,width*1.125,width*1.125)
   return
 }
 c.drawImage(sheet,i%cols*size,Math.floor(i/cols)*size,size,size,x-width/2,y-width/2,width,width)
}
