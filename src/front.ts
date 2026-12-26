import {dist,D,value} from './rules'
import {cast} from './tactics'
import {scan} from './recon'

// Never compare against global opponent supply. Require a recent sighting
// before interpreting a weak mineral line as an opportunity.
export function opportunity(g,s,army,seen){
 const targets=seen.filter(o=>g.time-o.at<25)
 const force=army.filter(u=>D[u.kind].atk&&!u.guard&&!u.patrol&&!u.withdraw)
 if(force.length<3)return null
 const worth=units=>units.reduce((v,u)=>v+value(u.kind),0)
 const bases=targets.filter(o=>o.kind==='base'||o.mining)
 const guards=p=>targets.filter(v=>!v.mining&&!v.building&&D[v.kind].atk&&dist(v,p)<22)
 const soft=bases.sort((a,b)=>worth(guards(a))-worth(guards(b)))[0]
 const local=soft&&guards(soft)
 const window=soft&&worth(force)>1.5*worth(local)+250
 const committed=s.style<=1&&!g.wave&&g.time>=Math.max(105,s.route.mark-30)
 if(!committed&&!window)return null
 return {point:soft||g.targetSite(1),reason:committed?'timing':'exposed'}
}

export const biological=u=>['rifle','armor','ghost','reaper','hellbat','worker'].includes(u.kind)
export function support(g,s,foes){
 const army=s.army.filter(u=>u.order!=='drop'&&!u.carry?.length&&!u.guard&&!(u.withdraw>g.time))
 const infantry=army.filter(biological)
 const ships=army.filter(u=>u.kind==='lift')
 const assigned=new Set()
 for(const u of ships){
   if(!infantry.length)break
   // Prefer a wounded squad on this front to a single distant casualty.
   const cost=v=>dist(u,v)+22*v.hp/v.max+(assigned.has(v)?12:0)
   const patient=infantry.reduce((a,b)=>cost(a)<=cost(b)?a:b)
   assigned.add(patient)
   if(dist(u,patient)>5)g.assign([u],'move',{x:patient.x-2*s.direction,y:patient.y})
   else if(u.dest)g.assign([u],'hold',null)
 }
 if(g.me.race!=='T')return
 const tanks=army.filter(u=>u.kind==='tank')
 // Local matrix opportunities also exist before friendly tanks catch up.
 const disabled=new Set()
 if(s.levels.matrix)for(const u of army.filter(v=>v.kind==='raven'&&v.energy>=75)){
   const target=foes.filter(v=>v.kind==='tank'&&!disabled.has(v.id)&&!(v.stunnedUntil>g.time)&&dist(v,u)<=9)
     .sort((a,b)=>dist(a,u)-dist(b,u))[0]
   if(target&&cast(g,s,[u],'jam',target))disabled.add(target.id)
 }
 const handled=new Set()
 for(const lead of tanks){
   if(handled.has(lead.id))continue
   const group=tanks.filter(u=>dist(u,lead)<14)
   group.forEach(u=>handled.add(u.id))
   const sky=army.filter(u=>u.air&&dist(u,lead)<26)
   const vikings=sky.filter(u=>u.kind==='jet'&&!u.mode)
   const hostile=foes.filter(v=>v.air&&D[v.kind].aa&&dist(v,lead)<24)
   const control=vikings.length>hostile.length
   const enemy=foes.filter(v=>v.kind==='tank'&&dist(v,lead)<27).sort((a,b)=>dist(a,lead)-dist(b,lead))[0]
   const mark=enemy||g.known(s).find(v=>v.kind==='tank'&&g.time-v.at<16&&dist(v,lead)<26)
   const aim=mark||lead.dest
   if(!aim)continue
   if(control){
     const step=Math.min(1,7/Math.max(1,dist(lead,aim)))
     const post={x:lead.x+(aim.x-lead.x)*step,y:lead.y+(aim.y-lead.y)*step}
     for(const u of vikings)if(dist(u,post)>3)g.assign([u],'attack',post)
   }else if(mark&&!enemy&&dist(lead,mark)<16&&!s.visible.has(mark.id))scan(s,mark,'vision')
   if(!mark)continue
   if(control&&enemy){
     for(const u of sky){
       if(u.kind==='raven'&&s.levels.matrix&&u.energy>=75&&dist(u,enemy)>9&&!disabled.has(enemy.id)){
         const f=7/dist(u,enemy)
         g.assign([u],'move',{x:enemy.x+(u.x-enemy.x)*f,y:enemy.y+(u.y-enemy.y)*f})
         u.fireMission=g.time+1.6
       }
       if(!['liberator','banshee'].includes(u.kind))continue
       if(u.kind==='liberator'&&!u.mode&&dist(u,enemy)<=10)cast(g,s,[u],'zone',u)
       if(!u.mode)g.assign([u],'attack',enemy)
       u.target=enemy.id;u.fireMission=g.time+1.6
     }
   }
   // At most one tank moves between protected positions per local line.
   const front=group.sort((a,b)=>dist(a,mark)-dist(b,mark))
   let walking=false
   for(const [i,u] of front.entries()){
     const range=dist(u,mark)
     if(enemy&&range<=14.9){
       if(!u.mode)cast(g,s,[u],'siege',u)
       u.target=enemy.id;u.fireMission=g.time+1.6
       if(range>10)g.record('spot',s.id,u.id,enemy.id,control)
     }else if(control&&!walking&&range>14.9&&(!u.mode||i>0||group.length===1)){
       if(u.mode&&!cast(g,s,[u],'siege',u))continue
       const f=Math.min(4,range-13)/range
       const dest={x:u.x+(mark.x-u.x)*f,y:u.y+(mark.y-u.y)*f}
       g.assign([u],'move',dist(u,dest)<2.5||g.blocked(dest.x,dest.y)?mark:dest)
       u.fireMission=g.time+1.6;walking=true
       g.record('advanceTank',s.id,u.id)
     }else if(!u.mode&&range<22&&group.length>1)cast(g,s,[u],'siege',u)
   }
 }
}
export function areaCast(g,s,u,targets){
 const key={templar:'storm',infestor:'fungal',ravager:'bile'}[u.kind]
 if(!key)return
 const limit=key==='bile'?9:key==='storm'?9:10
 const options=targets.filter(o=>!o.building&&dist(o,u)<=limit&&!g.zones.some(z=>z.type===key&&dist(o,z)<2.8))
 const score=p=>targets.reduce((a,v)=>a+(!v.building&&dist(v,p)<2?(v.mining?.5:1):0),0)
 const best=options.sort((a,b)=>score(b)-score(a))[0]
 if(best&&(score(best)>=2||u.hp<u.max*.6||best.kind==='tank'))cast(g,s,[u],key,best)
}
