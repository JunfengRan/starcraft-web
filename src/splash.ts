import {dist} from './rules'
import {hit} from './tactics'

// Use collision footprints at impact, including targets outside vision. A
// projectile retains its launch position and weapon if the shooter moves.
export function splash(g,u,p,primary,d){
 const s=g.sides[u.owner],enemy=g.sides[1-u.owner]
 const targets=enemy.units.concat(enemy.buildings).filter(v=>!v.dead&&!v.cargo&&v!==primary)
 if(u.kind==='bat'){
   let from=p
   for(const scale of [1/3,1/9]){
     let index=-1,closest=3.5
     for(let i=0;i<targets.length;i++){
       const gap=dist(from,targets[i])-targets[i].r
       if(gap<closest){closest=gap;index=i}
     }
     if(index===-1)break
     from=targets.splice(index,1)[0]
     g.damage(from,hit(s,u,from,d)*scale,u)
   }
   return
 }
 const length=dist(u,p)||1,dx=(p.x-u.x)/length,dy=(p.y-u.y)/length
 for(const v of targets){
   if(!!v.air!==!!p.air)continue
   const along=(v.x-u.x)*dx+(v.y-u.y)*dy,side=Math.abs((v.x-u.x)*dy-(v.y-u.y)*dx)
   const gap=Math.max(0,dist(p,v)-v.r)
   let scale=1
   switch(u.kind){
     case 'buggy': case 'lurker':
       if(along<0||along>d.range+u.r+v.r||side>v.r+.55)continue
       break
     case 'spire':
       if(Math.abs(along-length)>v.r+.48||side>v.r+d.aoe)continue
       break
     case 'ultra': case 'hellbat':
       if(along<0||side>along+v.r||gap>d.aoe)continue
       break
     default:
       if(gap>d.aoe)continue
       if(u.kind==='tank')scale=gap<.5?1:gap<1?.5:.25
       if(u.kind==='mine')scale=.32
   }
   let amount=hit(s,u,v,d)*scale
   if(u.air&&g.zones.some(z=>z.type==='shroud'&&z.owner===v.owner&&dist(z,v)<z.r))amount*=.5
   g.damage(v,amount,u)
 }
}
