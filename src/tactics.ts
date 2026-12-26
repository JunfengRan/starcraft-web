import {D,dist,clamp,blocked,morph,sites,sum} from './rules'
export const skills:any={
 transform:['恶火 / 恶蝠','buggy hellbat','',2],lockon:['锁定','racer','',4,0,7],payload:['切换弹头','thor','',2],
 snipe:['稳固瞄准','ghost','',2,50,10],hide:['个人隐形','ghost','personal',14,25],nuke:['战术打击','ghost','warhead',14,0,12],
 autoTurret:['自动炮台','raven','',1,50,3],missile:['反装甲导弹','raven','',2,75,10],grenade:['手雷','reaper','',14,0,5],
 shadowStep:['暗影步','dark','shadow',14,0,8],guardian:['守护者之盾','sentry','',11,75],illusion:['幻象侦察','sentry','',2,75],
 anchor:['监视模式','observer overseer','',2],timewarp:['时间扭曲','mothership','',60,0,9],recall:['群体召回','mothership','',89,0,220],veil:['隐形力场','mothership','',50],
 hideGround:['潜地 / 起身','mite shell bomb needle queen infestor ultra worker','buried',1],
 frenzy:['狂乱冲刺','needle','dash',10],parasite:['神经寄生','infestor','neural',11,100,8],cloud:['蔽目毒云','viper','',2,100,10],bombAir:['寄生炸弹','viper','',2,125,8],
 decoy:['拟态雏虫','overseer','',1,50],acid:['腐蚀喷吐','corrupt','',32,0,6],transit:['进入坑道','mite shell bomb needle queen infestor ultra worker lurker ravager host','',1,0,220],
 blink:['闪现','ray','blink',7,0,8],charge:['冲锋','blade','charge',7,0,8],shade:['灵能转移','adept','',11,0,7],
 field:['力场','sentry','',2,50,9],storm:['灵能风暴','templar','storm',2,75,9],feedback:['反馈','templar','',2,50,10],
 disrupt:['净化新星','nova','',21,0,13],trap:['静滞陷阱','oracle','',3,50,5],reveal:['启示','oracle','',10,25,9],beam:['棱镜校准','void','',43],grav:['引力光束','wing','',7,50,6],
 siege:['架起 / 收起','tank','',2],mine:['埋雷 / 起身','mine','',2],land:['切换形态','jet','',2],zone:['展开 / 收起','liberator','',2],power:['相位模式','prism','',2],
 stim:['兴奋剂','rifle armor','stim',11],cloak:['隐形','banshee','cloak',14,25],emp:['电磁脉冲','ghost','',3,75,10],jam:['干扰矩阵','raven','',3,75,9],
 boost:['加速','lift','',14],yamato:['大和炮','cruiser','yamato',71,0,10],jump:['战术跳跃','cruiser','',71,0,220],
 bile:['腐蚀胆汁','ravager','',7,0,9],burrow:['潜地 / 起身','lurker','',2],heal:['输血','queen','',2,50,7],blast:['引爆','bomb','',1],
 grab:['绑架','viper','',2,75,9],fungal:['真菌增生','infestor','',2,75,10],shroud:['微生物护罩','infestor','shroud',2,75,9],swarm:['释放蝗虫','host','',43,0,17],
 load:['装载','lift prism cap transportCap','',0],unload:['卸载','lift prism cap transportCap','',0]
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function cast(g,s,group,k,p,chained=false){
 const def=skills[k];if(!def)return false
 let [label,kinds,req,cd,energy=0,range=0]=def
 if(req&&!s.levels[req]||k==='jam'&&g.opt.map!=null&&!s.levels.matrix||['hideGround','transit'].includes(k)&&s.race!=='Z')return false
 if(s.levels.servos&&['transform','payload','land','zone'].includes(k))cd=1
 if(s.levels.drill&&k==='mine'||s.levels.talons&&k==='burrow')cd=.71
 if(s.levels.fuel&&k==='boost')cd=9
 let acted=false,t=g.time,foe=g.sides[1-s.id]
 const manual=!s.bot&&!g.oldCombat
 const candidates=manual&&energy?[...group].sort((a,b)=>(a.lastCast||0)-(b.lastCast||0)):group
 for(let u of candidates){
 if(u.dead||u.cargo||!kinds.split(' ').includes(u.kind)||u.skill>t||u.energy<energy||u.stun>t||u.kind==='cap'&&!s.levels.transport)continue
 let point=k==='blast'?u:p||u
 if(range&&dist(u,point)>range+.1)continue
 const target=foe.units.filter(v=>!v.cargo&&!v.dead&&s.visible.has(v.id)&&dist(point,v)<3).sort((a,b)=>dist(a,point)-dist(b,point))[0]
 const place=(type,delay,duration,r=2.5)=>g.zones.push({type,x:point.x,y:point.y,owner:s.id,start:t+delay,until:t+delay+duration,r,id:u.id})
 if(k==='hideGround'){if(u.mining)continue;u.buried=!u.buried;u.dest=null;u.order='hold'}
 else if(k==='transit'){
   const nodes=s.buildings.filter(b=>b.done&&!b.dead&&['worm','nydus'].includes(b.kind))
   const to=nodes.find(b=>dist(point,b)<4)
   if(!to||!nodes.some(b=>b!==to&&dist(u,b)<6))continue
   u.x=to.x+2;u.y=to.y;u.dest=null;u.order='hold'
 }else if(k==='transform'){
   if(!s.count('armory',true))continue
   u.kind=u.kind==='buggy'?'hellbat':'buggy';u.hp=u.hp/u.max*D[u.kind].hp;u.max=D[u.kind].hp
 }else if(k==='snipe'){
   if(!target||['tank','thor','racer','buggy','mine','jet','ray','heavy','spire','carrier','cruiser'].includes(target.kind))continue
   u.sniping={at:t+1.43,start:t,id:target.id}
 }else if(k==='lockon'){
   if(!target)continue
   u.locked={id:target.id,until:t+14,at:t}
 }else if(k==='nuke'){place('nuke',14,.2,8);s.levels.warhead=0}
 else if(k==='anchor'){u.mode=!u.mode;u.dest=null}
 else if(k==='payload')u.heavyMode=!u.heavyMode
 else if(k==='hide')u.cloak=t+14
 else if(k==='frenzy')u.boost=t+1
 else if(k==='guardian'){for(const v of s.units)if(dist(u,v)<5)v.shieldAura=t+11}
 else if(k==='veil'){for(const v of s.units)if(v!==u&&dist(u,v)<5)v.cloak=t+10}
 else if(k==='recall'){for(const v of s.army)if(dist(v,point)<5){v.x=u.x;v.y=u.y;v.dest=null}}
 else if(k==='acid'){
   const b=foe.buildings.find(b=>s.visible.has(b.id)&&dist(b,point)<3)
   if(!b)continue
   g.damage(b,175,u)
 }else if(k==='autoTurret'||k==='illusion'||k==='decoy'){
   if(g.strategic&&(k==='autoTurret'?g.blocked(point.x,point.y):k==='decoy'&&g.blocked(u.x,u.y)))continue
   const v=s.spawn(k==='autoTurret'?'turretBot':k==='illusion'?'wing':'changeling',u)
   v.expires=t+(k==='autoTurret'?10:k==='illusion'?43:150);v.phantom=k==='illusion'
   if(k==='autoTurret'){v.x=point.x;v.y=point.y}
 }else if(k==='parasite'){
   if(!target)continue
   target.stun=t+11;u.stun=t+11
   for(const v of foe.units)if(v!==target&&dist(v,target)<6)g.damage(v,D[target.kind].atk*2,u)
 }else if(k==='load'){
 let capacity=8-sum(u.carry||[],v=>Math.max(1,Math.ceil(D[v.kind].supply)))
 const passengers=s.army.filter(v=>!v.air&&!v.mode&&dist(u,v)<=6&&v!==u).sort((a,b)=>dist(u,a)-dist(u,b))
 let full=capacity
 for(let v of passengers){let size=Math.max(1,Math.ceil(D[v.kind].supply));if(size>capacity)continue
 v.cargo=u.id;(u.carry??=[]).push(v);capacity-=size}
 if(full===capacity)continue
 }else if(k==='unload'){
 if(!u.carry?.length||g.blocked(u.x,u.y))continue
 for(let v of u.carry)Object.assign(v,{cargo:0,x:u.x,y:u.y,order:'hold',dest:null,group:u.group})
 u.carry=null
 }else if(['siege','mine','burrow','zone','power','land'].includes(k)){
 if(k==='land'&&g.strategic&&u.air&&g.blocked(u.x,u.y))continue
 u.mode=!u.mode;u.dest=null;u.order='hold';if(k==='land')u.air=!u.mode
 }else if(k==='stim'){let hp=u.kind==='rifle'?10:20;if(u.hp<=hp)continue;u.hp-=hp;u.stim=t+11}
 else if(['blink','jump','shade','shadowStep'].includes(k)){
 if(!u.air&&g.blocked(point.x,point.y))continue
 u.x=point.x;u.y=point.y;u.dest=null;u.order='hold'
 }else if(k==='charge'||k==='boost'){u.boost=t+(k==='charge'?2:4);if(k==='charge')g.assign([u],'attack',point)}
 else if(k==='cloak')u.cloak=t+14
 else if(k==='beam')u.beam=t+14
 else if(k==='blast'){place('blast',0,.3);u.dead=true}
 else if(k==='heal'){
 let v=s.units.find(v=>v.hp<v.max&&dist(v,point)<3);if(!v)continue;v.hp=Math.min(v.hp+75,v.max)
 }else if(['grab','feedback','grav','jam','yamato'].includes(k)){
 if(!target||k==='grab'&&target.kind==='tank')continue
 if(k==='grab'){target.x=u.x;target.y=u.y}
 if(k==='feedback'){g.damage(target,target.energy*.5,u);target.energy=0}
 if(k==='yamato')g.damage(target,240,u)
 if(k==='jam'||k==='grav')target.stun=t+7
 }else if(k==='reveal'&&!g.opt.classic){
   for(const v of foe.units)if(!v.cargo&&!v.dead&&dist(v,point)<5)v.revealedUntil=t+15
   place('reveal',0,15,5)
   g.look(s)
 }else if(k==='swarm'){
 for(let i=0;i<2;i++){let l=s.spawn('locust',u);l.expires=t+18;g.assign([l],'attack',point)}
 }else{
 const [delay,duration,r]=({grenade:[1,.3,2],missile:[.4,.3,3],bombAir:[0,7,3],cloud:[0,6,3.5],timewarp:[1,7,4],storm:[0,2.8,2],disrupt:[2.1,.4,1.5],trap:[1,170,2],field:[0,11,1.6],bile:[2.5,.4,1],fungal:[0,3,2.5],emp:[0,.4,1.5],shroud:[0,11,4],reveal:[0,15,5]})[k]
 place(k,delay,duration,r)
 }
 if(manual){
   if(!chained)u.actions=[]
   if(energy)u.lastCast=g.step+1
 }
 u.energy-=energy;u.skill=t+cd;acted=true
 if(foe.visible.has(u.id)&&req)foe.intel.add(req)
 if(energy||!manual&&['trap','jump','yamato'].includes(k))break
 }
 if(acted){s.detach(group);g.activity(group[0]);g.note(s.id,label);g.record('cast',s.id,k,p)}
 return acted
}
export function effects(g){
 let t=g.time
 for(let z of g.zones){
 if(t<z.start||t>=z.until||z.type==='wither')continue
 if(z.type==='bile')for(const a of g.zones)if(a.type==='field'&&dist(a,z)<2)a.until=t
 const s=g.sides[z.owner]
 const foe=g.sides[1-z.owner]
 const targets=g.ops&&['bile','nuke','blast'].includes(z.type)?foe.units.concat(foe.buildings):foe.units
 for(let v of targets){
 if(v.dead||v.cargo||dist(v,z)>z.r+(g.ops?v.r:0))continue
 if(g.ops&&v.air&&z.type==='grenade')continue
 if(z.type==='trap'){v.stun=t+10;z.until=t}
 if(z.type==='cloud'&&!v.air)v.blind=t+.2
 if(z.type==='missile')v.shredded=t+21
 if(z.type==='timewarp')v.slow=t+.2
 if(z.type==='fungal')v.slow=t+.2
 if(z.type==='emp'){v.energy=Math.max(0,v.energy-100);v.shield=Math.max(0,v.shield-100)}
 let hit={grenade:5,nuke:300,bombAir:v.air?120/70:0,blast:35,bile:60,storm:110/28,disrupt:100,fungal:25/30}[z.type]
 if(hit&&!(v.air&&['disrupt','blast'].includes(z.type)))g.damage(v,hit,z)
 }
 if(['bile','emp','disrupt','blast','grenade','nuke','missile'].includes(z.type))z.until=t
 }
 g.zones=g.zones.filter(z=>z.until>t)
}
export function weapon(s,u){
 let d=s.spec(u.kind),k=u.kind
 if(u.phantom)return {...d,atk:0}
 if(u.blind>s.now&&!u.air)d={...d,range:1}
 if(k==='needle'&&s.levels.spines)d={...d,range:d.range+1}
 if(k==='lurker'&&s.levels.seismic)d={...d,range:d.range+2}
 if(k==='wing'&&s.levels.pulse)d={...d,range:d.range+2}
 if(k==='mite'&&s.levels.adrenal||k==='adept'&&s.levels.glaives)d={...d,reload:d.reload/(k==='mite'?1.4:1.45)}
 if(k==='buggy'&&s.levels.blue||k==='hellbat'&&s.levels.blue)d={...d,light:(d.light||0)+(k==='buggy'?5:12)}
 if(u.building){
 if(!u.done||!s.powered(u))return null
 if(u.stage==='planet')return {atk:40,range:6,reload:1.43,aoe:1.5}
 if(k==='gun')return {atk:s.race==='T'?12:s.race==='Z'?25:20,aa:s.race!=='Z',range:7,reload:1.25}
 if(k==='spore'||k==='turret')return {atk:20,onlyAir:true,aa:true,range:s.levels.tracking?8:7,reload:.86}
 return null
 }
 if(k==='tank'&&u.mode)return {...d,atk:40,bonus:30,range:13,aoe:1.7,reload:2.14}
 if(k==='jet'&&u.mode)return {...d,onlyAir:false,aa:false,atk:12,range:6,hits:1}
 if(k==='liberator'&&u.mode)return {...d,onlyAir:false,aa:false,atk:75,range:s.levels.ballistics?13:10,hits:1,aoe:0}
 if(['lurker','mine'].includes(k)&&!u.mode)return {...d,atk:0}
 if(k==='spire'&&s.levels.range)return {...d,range:9}
 return d
}
export function hit(s,u,v,d){
 const def=s.game.sides[v.owner],armor=def.spec(v.kind)
 const mech=(a,x)=>x.air||a.race==='T'&&D[x.kind]?.factory==='fac'
 const atk=s.levels[s.race==='T'&&u.air&&s.game.opt.map!=null?'ship':s.race==='Z'&&['shell','ravager','needle','lurker','queen'].includes(u.kind)&&s.game.opt.map!=null?'missile':mech(s,u)?'airUp':'up']||0
 let n=d.atk+atk+(v.building||armor.heavy?(d.bonus||0)+(u.beam>s.now?6:0):d.light||0)
 if(u.kind==='queen'&&v.air)n=4.5+atk
 const protection=v.shield?(def.levels.shields||0):(armor.armor||0)+(def.levels[mech(def,v)?'airDef':'armorUp']||0)
 if(v.shieldAura>s.now&&d.range>2)n-=2
 if(v.shredded>s.now)n+=2
 if(v.kind==='ultra'&&def.levels.plating||v.building&&def.levels.steel)n-=2
 if(u.kind==='tempest'&&v.building&&s.levels.destabilize)n+=40
 if(u.kind==='thor'&&v.air)n=u.heavyMode?25:12
 return Math.max(.5,n-protection)*(d.hits||1)
}
