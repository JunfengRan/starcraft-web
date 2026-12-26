import {dist,D} from './rules'
import {cast} from './tactics'
import {macroCast} from './macro'

export function scan(s,p,reason){
 const g=s.game
 if(s.race!=='T'||s.lastScan+18>s.now||g.zones.some(z=>z.type==='scan'&&z.owner===s.id&&dist(p,z)<z.r))return false
 // Keep the strategic warning for 90s, but never spend a sweep on an old impact.
 if(reason==='detect'&&(s.unexplained?.spent||p.until-s.now<84||g.detectors(s).some(o=>dist(o,p)<7)))return false
 if(reason!=='detect'&&s.counter?.needs)return false
 if(macroCast(s,'scan',p))return false
 s.lastScan=s.now
 if(reason==='detect'&&s.unexplained)s.unexplained.spent=true
 g.record('scanPurpose',s.id,reason,p.x,p.y)
 return true
}
export function recon(g,s){
 const t=s.now,side=(1-s.spawnSide)*7
 const early=s.race==='T'&&s.army.find(u=>u.kind==='reaper'&&!u.sortie&&!u.guard)
 if(!early&&g.nextScout>t)return
 const first=s.scoutIndex===0
 const idx=first||early?0:[1,3,2,0,1,4][(s.scoutIndex-1)%6]
 let sent=false
 if(first&&s.race!=='T'&&t<100)sent=g.scout(s,side)
 else{
   const eye=s.army.find(u=>u.kind==='overseer'&&u.energy>=50&&!u.guard)
   if(eye&&!s.counter?.needs&&cast(g,s,[eye],'decoy',eye))sent=g.scout(s,side+idx,'changeling')
   if(!sent&&(early||s.army.filter(u=>D[u.kind].atk&&u.kind!=='queen').length>1)&&s.units.filter(u=>u.scout).length<2){
     const types={T:['reaper','buggy','rifle'],P:['adept','ray','blade','observer'],Z:['mite','shell']}[s.race]
     for(const k of types)if(g.scout(s,side+idx,k)){sent=true;break}
   }
   if(!sent&&t>=210&&s.lastScan+70<t&&!g.known(s).some(o=>t-o.at<50&&o.building))
     sent=scan(s,g.sites[side],'scout')
 }
 if(sent)s.scoutIndex++
 g.nextScout=t+(sent?Math.round(41-Math.min(6500,s.mmr)/300):5)
}
// Scouts use the same weapon cooldown and targeting code as other units.
// A retreating scout stops chasing even when its attacker remains visible.
export function skirmish(g,s,u,foes){
 if(u.ret||!D[u.kind].atk||u.kind==='worker')return false
 const near=foes.filter(v=>!v.dead&&dist(u,v)<11)
 const defenders=near.filter(v=>v.building?['gun','turret','spore'].includes(v.kind)||v.stage==='planet':!v.mining&&D[v.kind].atk)
 const target=near.filter(v=>!v.building&&(!v.air||D[u.kind].aa))
   .sort((a,b)=>Number(!!b.mining)-Number(!!a.mining)||a.hp-b.hp||dist(a,u)-dist(b,u))[0]
 const danger=defenders.some(v=>v.building&&!['turret','spore'].includes(v.kind)||
   !v.building&&!D[v.kind].onlyAir&&(v.air||v.hp+v.shield>u.hp+u.shield||defenders.length>1))
 if(u.hp<u.max*.43||danger||g.time>u.sortie+48){
   if(u.kind==='reaper'&&defenders.length)cast(g,s,[u],'grenade',defenders[0])
   u.ret=true;u.dest=s.home;u.nav=null
   g.record('evade',s.id,u.kind)
   return false
 }
 if(!target)return false
 if(u.kind==='reaper')cast(g,s,[u],'grenade',target)
 u.target=target.id
 return true
}
