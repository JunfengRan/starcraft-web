import {covered,seedTumor,reservedForMining} from './creep'
import {blocked,dist} from './rules'

export const macroSkills={
 P:[['recharge','能量充能','ability',50,'点选己方施法单位'],['massRecall','群体召回','base',50,'点选召回区域'],['chrono','时空提速','ability',50,'点选己方生产或研究建筑']],
 T:[['mule','呼叫矿骡','mule',50,'点选己方基地或附近的晶体矿'],
    ['scan','雷达扫描','U/scout',50,'点选需要侦测的区域'],
    ['supply','补给投放','cap',50,'点选尚未投放过补给的补给站']],
 Z:[['inject','注卵','ability',25,'点选附近的己方孵化基地'],
    ['creep','铺菌毯','creep',25,'点选附近已有菌毯的地面']]
}
export function casters(s,ids=[]){
 const list=s.race==='Z'?s.army.filter(u=>u.kind==='queen'&&!u.dead&&!(u.stun>s.now))
   :s.bases.filter(b=>s.race==='P'||b.stage==='orbital')
 const selected=list.filter(o=>ids.includes(o.id))
 return selected.length?selected:list
}
export function onCreep(s,p){
 if(s.game.ops)return covered(s.game,p)
 return s.bases.some(b=>dist(p,b)<16)||s.game.zones.some(z=>z.type==='creep'&&z.owner===s.id&&dist(p,z)<=z.r)
}
export function boostable(s,b){
 return b.done&&!b.dead&&s.powered(b)&&['base','gate','vr','vs','core','forge','vc','bay','archive','beacon','shrine'].includes(b.kind)
}
export function macroCast(s,k,p,ids=[]){
 const def=macroSkills[s.race].find(x=>x[0]===k)
 if(!def||!p)return '请选择技能目标'
 const price=def[3],t=s.now,g=s.game
 const nearest=list=>list.sort((a,b)=>dist(a,p)-dist(b,p))[0]
 const from=casters(s,ids)
 if(!from.length)return s.race==='T'?'需要轨道指挥部':s.race==='Z'?'需要可用的虫后':'需要星灵枢纽'
 const base=k==='inject'&&g.ops?nearest(s.bases.filter(b=>dist(b,p)<=b.r+1)):null
 const caster=nearest(from.filter(u=>u.energy>=price&&(!base||dist(u,base)<=10)))
 if(!caster&&base&&!from.some(u=>dist(u,base)<=10))return '虫后距离过远'
 if(!caster)return '能量不足 · 需要 '+price
 const b=base||nearest(s.buildings.filter(b=>b.done&&!b.dead&&dist(b,p)<=Math.max(b.r+1,2.6)))
 const zone=(type,r,duration)=>g.zones.push({type,x:p.x,y:p.y,r,start:t,until:t+duration,owner:s.id,id:caster.id})
 if(k==='recharge'){
   const v=nearest(s.units.filter(v=>dist(p,v)<3&&dist(caster,v)<12&&v.energy<200))
   if(!v||caster.chargeUntil>t)return '检查距离、能量和冷却'
   v.energy=Math.min(200,v.energy+50);caster.chargeUntil=t+45
 }else if(k==='massRecall'){
   if(caster.recallUntil>t)return '召回冷却中'
   for(const v of s.army)if(dist(v,p)<4){v.x=caster.x+3;v.y=caster.y;v.dest=null}
   caster.recallUntil=t+130
 }else if(k==='chrono'){
   if(!b||!boostable(s,b))return '请点选已供能的生产或研究建筑'
   if(b.boostUntil>t)return '目标已经在提速'
   b.boostUntil=t+20
 }else if(k==='mule'){
   const mine=nearest(s.bases.filter(v=>dist(v,p)<13&&v.stock>0))
   if(!mine)return '请选择有晶体矿的己方矿区'
   ;(mine.mules??=[]).push(t+64)
 }else if(k==='scan'){
   zone('scan',13,12)
   g.look(s)
 }else if(k==='supply'){
   if(!b||b.kind!=='cap'||b.extraSupply)return '请点选未投放过补给的补给站'
   if(s.cap>=200)return '人口上限已满'
   b.extraSupply=8
 }else if(k==='inject'){
   if(b?.kind!=='base')return '请点选己方孵化基地'
   if(dist(b,caster)>10)return '虫后距离过远'
   if(b.injectAt>t)return '正在孵化幼虫'
   b.injectAt=t+29
   if(g.ops)b.seedReady=true
 }else if(k==='creep'){
   if(dist(caster,p)>10)return '虫后距离过远'
   if(g.blocked(p.x,p.y)||!onCreep(s,p)||b)return '请点选已有菌毯的空地'
   if(g.ops&&reservedForMining(g,p))return '请避开基地和瓦斯位置'
   if(g.ops)seedTumor(s,p)
   else zone('creep',11,1200)
 }else return '技能不可用'
 caster.energy-=price
 g.record('macro',s.id,k,caster.id,p)
 return ''
}
