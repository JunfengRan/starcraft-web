import {creepPatrol} from './zerg'
import {scan} from './recon'
import {matchups} from './control'
import {book,holdout} from '../data/openings.json'
import {dist,D,roster,clamp} from './rules'
import {macroCast} from './macro'
export function strategyFor(g,plans,r){
 const opt=g.opt,pair=opt.race+opt.enemy
 const training=plans.map((_,i)=>i).filter(i=>!holdout[pair].includes(i))
 const sampled=training[Math.floor(r()*training.length)]
 const profile=!opt.priorOps&&!opt.priorField&&!opt.priorBalance&&!opt.validation&&matchups[opt.enemy+opt.race]
 const pick=opt.route??(profile?profile.routes[opt.map]:sampled)
 const plan=plans[pick]
 const pool=book.filter(o=>o.pair===opt.enemy+opt.race&&o.mix.length&&o.stage!=='后期'&&o.validation===!!opt.validation)
 const row=opt.opening!=null?pool[opt.opening]:profile?pool.find(o=>profile.row.test(o.name))||pool.find(o=>o.mix.includes(profile.unit))||pool[0]:pool[Math.floor(r()*pool.length)]
 if(profile&&opt.opening==null){
   const mix=[...new Set([profile.unit,...(row?.mix||[]).filter(k=>roster[opt.enemy].includes(k))])]
   const first=profile.expand
   return {pick,plan:{...plan,mix,row,name:row?.name||plan.name,
     mark:Math.min(plan.mark,opt.enemy==='Z'?175:220),
     expand:[first,Math.min(plan.expand[1]||first+145,first+145),...plan.expand.slice(2)]}}
 }
 if(!row)return {pick,plan}
 const mix=row.mix.filter(k=>roster[opt.enemy].includes(k))
 const rush=/一波|野|前置|rush/i.test(row.name)
 const offset=row.stage==='中期'?35:rush?-22:0
 const style=rush?0:plan.style
 return {pick,plan:{...plan,style,mark:Math.max(94,plan.mark+offset),row,mix,name:row.name,
   prod:rush?[Math.min(26,plan.prod[0]??26),79,...plan.prod.slice(2)]:plan.prod,
   expand:rush?[Math.max(plan.expand[0]||160,150),...plan.expand.slice(1)]:plan.expand}}
}
// Observations include last-seen technology and the location of unexplained damage.
// They never contain the unseen attacker's identity, position or production queues.
export function assess(g,s){
 const t=g.time,known=g.known(s).filter(o=>t-o.at<(o.building?130:70))
 const seen=k=>known.find(o=>o.kind===k)
 const stealth=known.find(o=>['dark','mine','lurker','banshee'].includes(o.kind))
 const warning=known.find(o=>['lurkerDen','shrine','slab'].includes(o.kind))
 const sky=known.filter(o=>o.air&&!['cap','observer','overseer','prism','lift','raven'].includes(o.kind))
 const heavy=sky.find(o=>['carrier','cruiser','mothership','brood','tempest'].includes(o.kind))
 const skill=clamp(s.mmr/6000,.25,1)
 const answers=s.route.row?.answers||[]
 const evidence=answers.find(([,tags])=>tags.some(k=>seen(k==='VS'?'vs':k)))
 const prior=answers.reduce((n,[pct,tags])=>n+(tags.some(k=>['bat','VS','carrier','cruiser'].includes(k))?pct/100:0),0)
 const risk=heavy?1:Math.min(1,sky.length*.28+(seen('beacon')||seen('fusion')?.done? .65:seen('vs')||seen('sky')?.done? .26:0)+prior*.35)
 const uncertain=t<s.unexplained?.until
 const needs=!!(stealth||uncertain||warning&&skill*(warning.kind==='slab'?.45:.9)>.4)
 const air=risk*(.75+skill*.25)>.52
 const before=s.counter
 const target=uncertain?s.unexplained:stealth||heavy||sky[0]||warning||s.home
 const cost=s.race==='T'?250:s.race==='P'?150:100
 const anticipate=prior*skill*(s.workers*25+100)>cost&&!known.some(o=>['shell','armor','tank'].includes(o.kind))
 s.counter={needs,air,heavy:!!heavy,anticipate,prior,at:t,x:target.x,y:target.y,response:evidence?.[2]||[]}
 if(g.formation&&s.race==='Z'&&g.me.race==='T'){
   // Scale the screen to recently scouted infantry, never the hidden roster.
   const marines=known.filter(o=>o.kind==='rifle').length
   const bio=marines+known.filter(o=>o.kind==='armor').length
   const confirmed=marines>=3||bio>=2&&(seen('lift')||s.intel.has('stim'))
   s.counter.banes=confirmed?clamp(Math.ceil(marines*.7+bio*.2),4,14):0
   if(s.counter.banes!==before?.banes)g.record('bioResponse',s.id,s.counter.banes,marines)
 }
 if(needs!==before?.needs||air!==before?.air)g.record('counter',s.id,needs,air,prior)
 if(needs){
   if(s.race==='T'&&uncertain&&!g.zones.some(z=>z.type==='scan'&&z.owner===s.id&&dist(z,target)<10))g.strategic?scan(s,target,'detect'):macroCast(s,'scan',target)
   const detector=s.army.find(o=>['observer','overseer','raven'].includes(o.kind))
   if(detector&&dist(detector,target)>7)g.assign([detector],'move',target)
 }
 if(!g.fieldRules&&air&&sky.length&&s.bases.some(b=>dist(b,target)<38)){
   g.assign(s.army.filter(u=>D[u.kind]?.aa&&dist(u,target)>8),'attack',target)
 }
 if(s.race==='T'){
   for(const b of s.buildings.filter(b=>b.kind==='cap'&&b.done)){
     const lower=!g.view(s).some(v=>!v.air&&!v.building&&dist(v,b)<12)
     if(!!b.lowered!==lower){b.lowered=lower;g.epoch++}
   }
 }
}
// Reserve minerals across both recovery and normal production cycles.
// Scouting and the owner's economy decide whether to commit to the next base.
export function expanding(s){
 const g=s.game
 if(!g.modern||s.now<s.rebuildAt||!s.nextSite())return false
 const vs=g.sides[1-s.id].race
 // Timed pressure needs a transition if production ate the opening's
 // expansion budget. Avoid reserving a base under an observed attack.
 // A saturated Zerg economy cannot fund another hatchery if every
 // larva spends its mineral income first. Save through a quiet interval
 // only when the expansion site itself is usable.
 if(g.ops&&s.race==='Z'&&s.bases.length>=2&&s.bases.length<=3&&
    s.count('base')===s.bases.length&&s.workers>=s.bases.length*17&&
    s.now>=(s.bases.length===2?245:395)&&s.army.some(u=>!u.air&&u.kind!=='queen')&&
    ['', '矿物不足'].includes(s.reason('base'))){
   const minerals=[...s.bases,s.nextSite()]
   return !g.view(s).some(o=>!o.scout&&!o.mining&&D[o.kind]?.atk&&minerals.some(b=>dist(b,o)<19))
 }
 const fourth=s.bases.length===3&&s.count('base')===3&&(
   s.race==='Z'&&vs==='P'&&g.opt.map!==0&&s.workers>=38&&s.now>315||
   s.race==='P'&&vs==='Z'&&g.opt.map===2&&s.workers>=50&&s.now>400)
 const transition=s.consolidate&&(
   s.count('base')===1&&s.workers>=12&&s.now>=68||
   s.count('base')===2&&s.bases.length===2&&s.workers>=23&&s.now>=186)||
   vs==='T'&&s.race!=='T'&&s.count('gate',true)&&(
   s.count('base')===1&&s.workers>=15&&s.now>=(s.race==='P'?137:125)||
   s.count('base')===2&&s.bases.length===2&&s.workers>=32&&s.now>315)
 const natural=s.count('base')===1&&s.workers>=17&&(
   g.ops&&s.race==='T'&&vs!=='T'&&s.count('gate')&&s.now>=s.route.expand[0]||
   s.race==='T'&&vs==='P'&&s.now>=(s.style===0?186:125)||
   s.race==='T'&&vs==='Z'&&g.opt.map!==0&&s.now>=(g.opt.map===1?158:133)||
   s.race==='P'&&vs==='Z'&&s.now>=95)
 const third=s.bases.length===2&&s.count('base')===2&&(
   s.race==='P'&&s.workers>=32&&(vs==='Z'&&s.now>265||vs==='T'&&s.now>295&&s.antiArmorUntil>s.now)||
   s.race==='T'&&vs==='Z'&&g.opt.map===2&&s.workers>=31&&s.now>245)
 return (transition||natural||third||fourth)&&!g.view(s).some(o=>!o.building&&!o.scout&&s.bases.some(b=>dist(o,b)<17))
}
// Rebuild the mineral line after pressure, especially after Zerg structures consume drones.
export function recover(g,s){
 const z=s.race==='Z',p=s.race==='P',t=g.time
 if(!s.bases.length)return
 const vs=g.sides[1-s.id].race
 // Zerg can support the first wave from extra hatcheries, or spend
 // the opening entirely on pressure. More exposed thirds favor pressure.
 if(g.ops&&z&&vs!=='Z'&&s.style===0&&s.consolidate===undefined)s.consolidate=vs==='P'||g.opt.map===0
 else if(g.modern&&z&&vs!=='Z'&&s.style===0&&s.consolidate===undefined)
   s.consolidate=vs==='P'||s.rand()<[.50,.40,.20][g.opt.map]
 // Commit once to a forward reinforcement plan or a main-base reserve.
 // On the split canyon, keep more openers ready to reinforce the outer lane.
 if(g.modern&&p&&vs==='T'&&s.bases.length>1&&s.forwardReserve===undefined)
   s.forwardReserve=g.ops?g.opt.map!==0:s.rand()<[.22,.30,.44][g.opt.map]
 if(g.modern&&p&&(vs==='Z'||vs==='T'&&s.forwardReserve&&
     (s.defendUntil>t||s.antiArmorUntil>t||g.opt.map===2&&t>=310))){
   const b=s.bases.find(b=>b.site===s.spawnSide*7+1)
   s.rallyPoint=b?{x:b.x+7*s.direction,y:b.y}:null
 }
 const count=s.workers+s.active('worker').length
 const target=Math.min(70,s.bases.length*21)
 const attacking=g.view(s).some(o=>!o.building&&!o.scout&&s.bases.some(b=>dist(b,o)<17))
 const room=s.cap-s.pop
 if(g.ops&&z&&s.bases.length>=2&&expanding(s))return
 const buy=k=>s.order(k,1,false)
 if(g.ops&&t>=95&&t<315&&!attacking&&room>=2){
   const k=s.race==='T'&&vs==='Z'?'buggy':p?'ray':z?'mite':''
   if(k&&(!z||!s.count('den',true))&&s.army.filter(u=>u.kind===k).length+s.active(k).length<(z?4:2))buy(k)
 }
 // Replace lost creep-clearing pairs while leaving production capacity
 // for siege units and emergency air defense.
 if(g.ops&&s.race==='T'&&vs==='Z'&&t>=315&&t%20===0&&!attacking&&room>4&&s.m>=150&&
   !s.counter?.air&&s.total.filter(u=>u.kind==='buggy').length+s.active('buggy').length<2)buy('buggy')
 if(room<=3&&s.cap<200&&!s.active('cap').length&&s.m>=100)buy('cap')
 if(s.g>450&&s.m<220)s.gasPaused=true
 if(s.g<180)s.gasPaused=false
 if(room>0&&s.m>=50&&count<target&&(!attacking||count<16||s.m>220)&&
    (!z||t>55||count<15)&&(!z||count<26||s.m>130||g.modern&&count<48&&(vs==='T'&&s.style===0||vs==='P'&&(g.opt.map!==2||s.consolidate)))&&
    (z||p||vs==='Z'||g.modern&&vs==='P'||s.workers<16)&&s.active('worker').length<s.bases.length)
    buy('worker')
 if(g.modern&&z&&(g.ops||vs==='P')&&t>=85&&t%5===0){
   // One queen per mineral line. Keep the nearest available queen within
   // injection range and avoid draining the army budget while under attack.
   const queens=s.army.filter(u=>u.kind==='queen')
   for(const b of s.bases){
     queens.sort((a,c)=>dist(a,b)-dist(c,b))
     const q=queens.shift()
     if(!q||q.guard||q.expedition)continue
     if(g.strategic)q.creepDuty=false
     if(dist(q,b)>8){g.assign([q],g.ops?'move':'attack',b);continue}
     if(g.ops&&q.energy>=25){
       // Seed a lane once per mineral line. First injection has priority.
       if(!b.injectAt&&!b.seedReady){
         if(!macroCast(s,'inject',b,[q.id]))b.seedReady=true
         continue
       }
       const nodes=s.buildings.filter(v=>v.kind==='tumor'&&dist(v,b)<13)
       if(nodes.length<2&&!attacking){
         for(const [x,y] of [[8,0],[6,-6],[6,6],[-3,-6]]){
           const p={x:b.x+s.direction*x,y:b.y+s.direction*y}
           if(dist(p,q)>10||nodes.some(v=>dist(v,p)<6))continue
           if(!macroCast(s,'creep',p,[q.id]))break
         }
       }
     }
   }
   if(g.strategic)creepPatrol(g,s,queens)
   if(!attacking&&s.workers>=18&&s.total.filter(u=>u.kind==='queen').length+s.active('queen').length<s.bases.length+(g.strategic&&s.workers>=28?Math.min(4,Math.floor(s.workers/13)):g.ops&&s.workers>28?1:0))
     buy('queen')
   if(!attacking&&s.bases.length>=3&&s.workers>=36&&s.count('gas')<6)buy('gas')
 }
 if(g.modern&&s.race==='T'&&vs==='Z'&&g.opt.map===2&&s.bases.length>1&&t>=175&&t%5===0){
   const natural=s.bases[1]
   if(t>=235)s.rallyPoint={x:natural.x+s.direction*5,y:natural.y}
   if(s.count('flab',true))buy('tank')
   if(s.count('lab',true)){
     if(!s.levels.stim)buy('stim')
     if(!s.levels.shield)buy('shield')
   }
   if(s.count('gate',true)&&s.count('gun')<3)
     s.order('gun',1,false,false,{site:natural.site,explicit:true})
   while(s.m>=50&&s.active('rifle').length<5)if(!buy('rifle'))break
 }
 if(g.modern&&z&&vs==='P'&&t>=200&&t%5===0&&s.workers>=26){
   if(s.count('den',true)){
     if(!s.levels.spines)buy('spines')
     if(s.count('evo',true)&&(s.levels.missile||0)<2)buy('missile')
     while(s.m>=100&&s.g>=50&&s.active('needle').length<6)if(!buy('needle'))break
   }
   if(s.count('gate',true)&&s.bases.length>=2&&s.count('gun')<5){
     const b=s.bases[1]
     const point={x:b.x+s.direction*8,y:b.y+s.direction*(s.count('gun')-2)*3}
     s.order('gun',1,false,false,{site:b.site,explicit:true,point:g.fieldRules?undefined:point})
   }
 }
 // On Twin Wings the third can lose its workers to the side entrance.
 // Refill the mineral line between attacks without delaying emergency defense.
 if(g.modern&&g.opt.map===1&&z&&vs==='P'&&!attacking&&t>=135&&t<500&&
    count<Math.min(66,target)&&s.active('worker').length<4&&s.m>=50)buy('worker')
 if(s.consolidate&&t>=105&&t<420&&!attacking){
   if(count<Math.min(57,target)&&s.active('worker').length<Math.min(4,s.bases.length+1)&&s.m>=50)buy('worker')
   if(t%5===0&&s.workers>22&&s.bases.length>1&&s.count('gun')<2)
     s.order('gun',1,false,false,{site:s.bases[1].site,explicit:true})
 }
 if(s.mmr>=6000&&s.m+s.g>860&&t%3===0){
   // Pre-invest during a supply cap so that a lost army can be replaced.
   const tech=p?['forge','vr','bay','vc','archive','vs','beacon','shrine']:z?['evo','lair','pit','hive','cave','sky','den','lurkerDen','greater']:['eng','fac','flab','port','slab','armory','fusion','academy']
   for(const k of tech)if(!s.count(k)&&s.m+s.g>640)buy(k)
   const research=p?['up','armorUp','shields','blink','charge','range','storm','airUp','airDef','flux']:z?['up','missile','armorUp','airUp','airDef','speed','muscle','spines','seismic','plating']:['up','armorUp','airUp','airDef','ship','blue','mag','servos','steel','tracking','stim','shield']
   for(const k of research)if(s.m+s.g>650&&!s.lock(k,true))buy(k)
   if(s.g>700)s.gasPaused=true
   if(s.m>560){
     const type=p?'vr':z?'base':'fac'
     if(s.count(type)<(z?6:5))buy(type)
     if(s.m>750&&s.bases.length>1){
       const site=s.bases[Math.floor(t/3)%s.bases.length].site
       const path=p?['cap','battery','gate','vs']:z?['spore','gun']:['turret','gate','port','sensor']
       const k=path.find(k=>s.buildings.filter(b=>b.site===site&&b.kind===k).length<(k==='sensor'?1:3))
       if(k)s.order(k,1,false,false,{site,explicit:true})
     }
     if(s.count('gun')<s.bases.length*3)s.order('gun',1,false,false,{site:s.bases[Math.floor(t/3)%s.bases.length].site,explicit:true})
   }
 }
 if(t<90||room<1||t%5)return
 if(expanding(s))return
 if(p&&s.count('base')===1&&t>=(s.style===0?186:125)&&!attacking&&s.workers>=17){
   if(s.m>=400)buy('base')
   return
 }
 if(g.modern&&z&&vs==='T'&&g.opt.map===2&&s.count('den',true)){
   if(!s.levels.spines)buy('spines')
   if(s.count('evo',true)&&!s.levels.missile)buy('missile')
 }
 if(z&&g.sides[1-s.id].race==='Z'){
   const press=g.known(s).filter(v=>v.kind==='mite'&&t-v.at<75).length
   if(press>=4){
     if(s.count('gun')<2)buy('gun')
     if(!s.count('nest'))buy('nest')
     if(s.count('nest',true))buy('shell')
     if(!s.count('evo'))buy('evo')
     if(s.count('evo',true)&&!s.levels.armorUp)buy('armorUp')
   }
   if(!s.count('burst')&&t>112)buy('burst')
   if(s.count('burst',true)&&s.total.filter(u=>u.kind==='bomb').length<4)buy('bomb')
   if(t<250)buy('mite')
 }
 // Do not keep trading armored roaches into stalker / immortal fire.
 // Set up hydralisks behind the initial screen, then siege defended ground.
 if(g.modern&&z&&vs==='P'&&t>150){
   if(!s.count('lair'))buy('lair')
   if(s.count('lair',true)&&!s.count('den'))buy('den')
   if(s.count('den',true)){
     const line=g.known(s).filter(o=>t-o.at<90&&['ray','heavy','gun'].includes(o.kind))
     if(!s.count('lurkerDen'))buy('lurkerDen')
     if(s.count('lurkerDen',true)&&s.total.filter(u=>u.kind==='lurker').length<6)buy('lurker')
     if(!s.levels.spines)buy('spines')
     if(s.count('evo',true)&&!s.levels.missile)buy('missile')
     buy('needle')
     if(line.length>=4&&!s.counter?.air&&s.count('gas')<Math.min(6,s.bases.length*2))buy('gas')
     if(s.g<50)buy('mite')
   }
 }
 if(g.modern&&z&&vs==='P'&&g.opt.map===1&&s.count('gate',true)&&t>=200&&s.workers>=26){
   const b=s.bases[1]
   if(b&&s.count('gun')<3)s.order('gun',1,false,false,{site:b.site,explicit:true})
 }
 if(z&&vs==='P'&&g.known(s).some(o=>['bay','spire','vr','heavy'].includes(o.kind))){
   if(!s.count('lair'))buy('lair')
   if(s.count('lair',true)&&!s.count('sky'))buy('sky')
   if(s.count('sky',true)&&s.total.filter(u=>u.kind==='corrupt').length<3&&g.known(s).some(o=>o.kind==='spire'))buy('corrupt')
   if(s.count('den',true))buy('needle')
   if(s.count('evo',true)&&!s.levels.missile)buy('missile')
 }
 if(z){
   if(!s.count('nest'))buy('nest')
   if(!s.levels.speed&&s.count('gate',true))buy('speed')
   if(!s.count('evo')&&t>140)buy('evo')
   if(s.count('evo',true)&&!s.levels.up)buy('up')
   if(s.count('gate',true)&&!s.count('lair')&&t>170)buy('lair')
   if(s.count('lair',true)&&!s.count('den'))buy('den')
   if(s.count('den',true))buy('needle')
   if(s.count('nest',true)&&s.workers>17)buy('shell')
 }else if(p){
   if(!s.count('core'))buy('core')
   if(s.count('core',true)&&vs==='Z'){
     if(g.modern&&s.count('vr',true)&&!s.counter?.air)buy('heavy')
     if(!s.count('forge'))buy('forge')
     if(s.count('forge',true)&&s.count('gun')<2)buy('gun')
     if(!s.count('battery'))buy('battery')
     if(!s.count('vr')&&s.count('gate',true)>0)buy('vr')
     if(s.count('vr',true)&&!s.count('bay'))buy('bay')
     if(s.count('bay',true))buy('spire')
   }
   if(t>180&&!s.count('forge'))buy('forge')
   if(s.count('forge',true)&&!s.up)buy('up')
   if(s.count('core',true)&&!s.count('vr'))buy('vr')
   if(s.count('vr',true)&&!s.counter?.air){
     if(g.sides[1-s.id].race==='Z'&&!s.count('bay'))buy('bay')
     if(g.sides[1-s.id].race!=='Z'&&s.count('vr')<2&&t>240)buy('vr')
     if(!s.count('bay',true)||!buy('spire'))buy('heavy')
   }
   if(s.count('core',true))buy('ray')
 }else if(vs==='Z'){
   // Multiple canyon entrances demand a second source of siege units.
   if(g.modern&&g.opt.map===2&&s.bases.length>=2&&s.workers>=28&&t>=275&&s.m>=300){
     if(s.count('fac')<2)buy('fac')
     else if(s.count('flab')<2&&s.count('fac',true)>s.count('flab')+s.count('ftwin'))buy('flab')
     if(s.count('eng',true)&&!s.levels.armorUp)buy('armorUp')
     if(!s.count('port'))buy('port')
     if(s.count('port',true)&&s.total.filter(u=>u.kind==='lift').length<3)buy('lift')
   }
   if(!s.count('fac'))buy('fac')
   if(s.count('fac',true)&&!s.count('flab'))buy('flab')
   if(s.count('flab',true))buy('tank')
   else buy('buggy')
 }
}
export function pivot(s,buy){
 const c=s.counter,t=s.now,r=s.race,p=r==='P',z=r==='Z'
 if(!c||t<35)return
 const tryBuild=k=>{if(!s.count(k))buy(k)}
 const unit=(k,n=1)=>{
   if(s.units.filter(u=>u.kind===k&&!u.dead).length+s.active(k).length<n)return buy(k)
 }
 if((c.air||c.needs)&&!s.count('gate')){
   if(!z)tryBuild('cap')
   tryBuild('gate')
 }
 if((c.air||c.needs||c.anticipate)&&s.count('gate',true)){
   tryBuild('gas')
   if(s.bases.length&&s.count('gas')<2&&t>115)buy('gas')
   if(s.pop>=s.cap-3&&!s.active('cap').length&&s.cap<200)buy('cap')
   if(c.needs){
     if(z){
       tryBuild('lair');tryBuild('spore')
       if(s.count('lair',true)&&!s.count('cap',true))buy('cap')
       unit('overseer')
     }else if(p){
       tryBuild('core');tryBuild('vr');unit('observer')
       if(t>180){tryBuild('forge');tryBuild('gun')}
     }else{
       tryBuild('orbital');tryBuild('eng');tryBuild('turret')
       tryBuild('fac');tryBuild('port')
       if(!s.count('slab')&&s.count('stwin')>=s.count('port')&&s.count('port'))buy('port')
       tryBuild('slab');unit('raven')
     }
   }
   if(c.air||c.anticipate){
     if(z){tryBuild('lair');tryBuild('den');unit('queen',3);tryBuild('spore');if(c.heavy){tryBuild('sky');unit('corrupt',14)}unit('needle',16)}
     else if(p){tryBuild('core');unit('ray',16);if(c.heavy){tryBuild('vs');unit('void',8);tryBuild('beacon');unit('tempest',4)}}
     else{tryBuild('eng');tryBuild('turret');tryBuild('fac');tryBuild('port');unit('jet',14);unit('rifle',24)}
   }
 }
 const plan=s.route
 const mix=c.response.length?c.response:plan.mix||[]
 if(!c.air&&!c.needs&&t>=65&&s.count('gate',true)){
   const k=mix[Math.floor(t/35)%mix.length]
   if(!k||!roster[r].includes(k))return
   const prepare=(key,depth)=>{
     if(!key||depth>5||s.count(key)||!D[key])return
     for(const v of s.prerequisites(key))prepare(v,depth+1)
     tryBuild(key)
   }
   for(const v of s.prerequisites(k))prepare(v,0)
   if(s.m>=150||t>125)unit(k,plan.style===0?8:4)
 }
}
