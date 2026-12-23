// CSS pixels, independent of the map's world zoom and display density.
export const panKey='starcraft-web.panSpeed'
export const panSpeed=(v:unknown)=>typeof v==='number'&&v>=.5&&v<=4?v:2

export class EdgePan {
  private last:{x:number,y:number,t:number}|null=null
  private pending:{dx:number,dy:number,ready:number}|null=null
  clear(){
    this.pending=null
    this.last=null
  }
  sample(x:number,y:number,t:number,rect:DOMRect){
    const prev=this.last
    this.last={x,y,t}
    const {left,right,top,bottom,width,height}=rect
    const margin=16
    if(x<left-margin||x>right+margin||y<top-margin||y>bottom+margin){
      this.pending=null
      return
    }
    const side=(n:number,max:number)=>{
      const band=Math.min(48,max*.18)
      return n<band?-1:n>max-band?1:0
    }
    const dx=side(x-left,width),dy=side(y-top,height)
    if(!dx&&!dy){this.pending=null;return}
    // Fast transits keep deferring activation. If the mouse stops after a fast
    // approach it becomes stationary without emitting another pointer event.
    const fast=prev&&Math.hypot(x-prev.x,y-prev.y)>.42*Math.max(1,Math.min(60,t-prev.t))
    if(fast||dx!==this.pending?.dx||dy!==this.pending?.dy)
      this.pending={dx,dy,ready:t+(fast?125:80)}
  }
  direction(now:number){
    return this.pending&&now>=this.pending.ready?this.pending:null
  }
}
