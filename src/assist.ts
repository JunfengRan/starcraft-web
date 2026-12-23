import type {Game} from './engine'
import {blocked,dist} from './rules'
import {cast,skills} from './tactics'

// A defensive blink should increase separation without crossing the map boundary.
function disengage(u,enemies){
 const angle=Math.atan2(u.y-enemies[0].y,u.x-enemies[0].x)
 let best=null,clearance=dist(u,enemies[0])
 for(const offset of [0,.55,-.55,1.1,-1.1]){
   const p={x:u.x+7*Math.cos(angle+offset),y:u.y+7*Math.sin(angle+offset)}
   if(p.x<1||p.x>179||p.y<1||p.y>115||blocked(p.x,p.y))continue
   const gap=Math.min(...enemies.map(v=>dist(v,p)))
   if(gap>clearance){best=p;clearance=gap}
 }
 return best
}

// No privileged view or free casts. Use the same spell rules as a manual command.
export function assist(g:Game){
 if(!g.assisted||g.oldCombat||g.training||!g.fighting||g.step%5!==0)return
 const seen=g.view().filter(o=>!o.building)
 if(!seen.length)return
 for(const u of g.me.army){
   if(u.skill>g.time||u.stun>g.time||u.actions?.length||u.manualUntil>g.step||
      ['back','move','mine','stop'].includes(u.order)||!g.fronts.some(f=>dist(u,f)<24))continue
   const enemies=seen.filter(v=>dist(u,v)<11).sort((a,b)=>dist(u,a)-dist(u,b))
   if(!enemies.length)continue
   const enemy=enemies[0],gap=dist(u,enemy)
   const use=(k,p=u)=>cast(g,g.me,[u],k,{x:p.x,y:p.y})
   if(u.kind==='ray'&&u.hp<u.max*.65&&u.shield<10&&gap<7){
     const p=disengage(u,enemies)
     if(p)use('blink',p)
   }else if(['rifle','armor'].includes(u.kind)&&u.hp>u.max*.6&&gap<7)use('stim')
   else if(u.kind==='blade'&&!enemy.air&&gap>2&&gap<8)use('charge',enemy)
   else if(u.kind==='void'&&gap<7)use('beam')
   else if(u.kind==='banshee'&&gap<8)use('cloak')
   else if(u.kind==='queen'){
     const hurt=g.me.army.filter(v=>v.max-v.hp>=55&&dist(u,v)<7).sort((a,b)=>a.hp/a.max-b.hp/b.max)
     if(hurt.length)use('heal',hurt[0])
   }else{
     const k=({templar:'storm',infestor:'fungal',ravager:'bile',ghost:'emp'})[u.kind]
     if(!k)continue
     const targets=enemies.filter(v=>dist(u,v)<=skills[k][5]&&(k!=='bile'||!v.air))
     const count=p=>targets.filter(v=>dist(v,p)<=1.6).length
     const point=targets.sort((a,b)=>count(b)-count(a))[0]
     if(point&&count(point)>=2&&!g.zones.some(z=>z.owner===0&&z.type===k&&dist(z,point)<z.r))use(k,point)
   }
 }
}
