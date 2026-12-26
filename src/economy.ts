import {attachment,snap,mineralPatch,automatic,footprint,problem,ground} from './terrain'
import {pivot,expanding} from './adaptation'
import {onCreep,macroCast,boostable} from './macro'
import {D,tech,cost,roster,dist,clamp,blocked,error,sum,value,arms,morph,warp,evolve,units,buildings,upgrades,abilities} from './rules'
export class Side {
 m=50;g=0;seq=0;injected=0;boosted=0;mule=0
 buildings:any[]=[];units:any[]=[];jobs:any[]=[];queue:any[]=[];pending:any[]=[]
 seen=new Map<number,any>(); visible=new Set<number>();intel=new Set<string>();observedLevels:Record<string,number>={}
 income:number[]=[];report={normal:0,miss:0,late:0,manual:0,paid:0,delayPaid:0}
 mix='auto';branch='';route:any;response='';rally=0;lastThreat=-500;rebuildAt=0
 counter:any=null;unexplained:any=null
 radar:any[]=[]
 flightBlock(b){
   if(this.race!=='T'||!this.game.fieldRules||!b?.building||b.dead||b.stage==='planet'||!['base','gate','fac','port'].includes(b.kind))return '无法起飞'
   if(!b.done||b.evolving||this.jobs.some(j=>j.src===b.id||j.src===b.addon&&b.addon)||
     this.buildings.some(x=>x.id===b.addon&&!x.done))return '请先完成或取消生产、研究和建造'
   return ''
 }
 pad(k,p){
   const site=k==='base'&&this.game.sites.find(v=>dist(v,p)<4)
   return site?{x:site.x,y:site.y}:snap(k,p)
 }
 flight(code,ids,p){
   const b=ids?.length===1&&this.buildings.find(x=>x.id===ids[0])
   if(this.flightBlock(b))return false
   if(code==='liftOff'){
     if(b.air)return false
     const child=this.buildings.find(x=>x.id===b.addon)
     if(child){child.parent=0;child.detached=true;b.addon=0}
     if(b.kind==='base'){
       this.exhaust.set(b.site,b.stock)
       for(const u of this.miners.filter(u=>u.site===b.site)){
         if(Math.max(Math.abs(u.x-b.x),Math.abs(u.y-b.y))<3.1){
           u.x=b.x-3.6*(b.site<7?1:-1)
         }
       }
     }
     b.air=true;this.game.epoch++
   }else{
     if(!b.air||!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false
     const land=code==='land',at=land?this.pad(b.kind,p):{x:p.x,y:p.y}
     const pad=land?0:this.game.margin
     if(at.x<1-pad||at.x>179+pad||at.y<1-pad||at.y>115+pad||land&&problem(this,b.kind,at,true))return false
     b.dest=at;b.landing=land
   }
   return true
 }
 fly(b){
   this.game.move(b,b.dest,.14)
   if(dist(b,b.dest)>.02)return
   if(!b.landing){b.dest=null;return}
   // Recheck after transit. Stay airborne over a busy pad; never crush a unit.
   if(problem(this,b.kind,b.dest)||this.game.sides.some(s=>s.units.some(u=>
     !u.dead&&!u.air&&!u.cargo&&Math.max(Math.abs(u.x-b.x),Math.abs(u.y-b.y))<b.r+u.r)))return
   const site=[...this.game.sites].sort((a,c)=>dist(a,b)-dist(c,b))[0].id
   if(b.kind==='base')b.stock=this.exhaust.get(site)??10800
   Object.assign(b,{...b.dest,site,air:false,landing:false,dest:null})
   if(b.kind!=='base'){
     const at=attachment(this,b)
     const child=this.buildings.find(x=>x.detached&&!x.dead&&dist(x,at)<.01)
     if(child){
       b.addon=child.id;child.parent=b.id;child.detached=false;child.site=site
       child.kind=({gate:'',fac:'f',port:'s'})[b.kind]+(child.kind.endsWith('lab')?'lab':'twin')
     }
   }
   this.game.epoch++
 }
 swap(ids,commit=false){
   if(this.race!=='T'||ids?.length!==2)return ''
   const pair=this.buildings.filter(b=>ids.includes(b.id)&&!b.air&&b.done&&!b.dead&&['gate','fac','port'].includes(b.kind))
   if(pair.length!==2)return ''
   const parts=pair.map(b=>this.buildings.find(x=>x.id===b.addon))
   if(!parts.some(Boolean)||parts.some(x=>x&&(!x.done||x.dead))||this.jobs.some(j=>[...pair,...parts].some(x=>x?.id===j.src)))return ''
   const [a,b]=pair
   if(this.units.some(u=>!u.air&&!u.cargo&&!u.mining&&pair.some(x=>dist(x,u)<x.r)))return ''
   const labels=pair.map((x,i)=>this.spec(x.kind).name+' → '+(!parts[1-i]?'空位':parts[1-i].kind.endsWith('lab')?'实验室':'反应堆'))
   if(commit){
     for(const k of ['x','y','site','addon'])[a[k],b[k]]=[b[k],a[k]]
     pair.forEach((x,i)=>{
       const child=parts[1-i]
       if(child){child.parent=x.id;child.kind=({gate:'',fac:'f',port:'s'})[x.kind]+(child.kind.endsWith('lab')?'lab':'twin')}
     })
     this.game.epoch++
   }
   return labels.join(' · ')
 }
 lastScan=-100; saving:any=null;reaperOpened=false
 autoWorkers=true
 gasPaused=false
 hellionUntil=0;antiArmorUntil=0;defendUntil=0;defendAir=false;scoutReview=0;scoutIndex=0;lastKite=-100
 consolidate?:boolean
 forwardReserve?:boolean
 rallyPoint:any=null
 exhaust=new Map<number,number>();asked=new Set<string>();slow=0;desired=''
 levels:any={};free={worker:0,cap:0};group=1;fresh=1;serial=0
 constructor(public game:any,public id:number,public race:string,public style:number,public mmr:number,public rand:()=>number){
  this.rally=this.spawnSide*7
  this.newBuilding('base',this.rally,true)
  for(let i=0;i<12;i++)this.spawn('worker')
  if(race==='Z')this.spawn('cap')
 }
 get bot(){return !this.game.opt.peer&&(this.id===1||!!this.game.opt.sparring)}
 get direction(){return this.game.modern&&this.spawnSide?-1:1}
 get spawnSide(){return this.game.opt.reverse?1-this.id:this.id}
 get now(){return this.game.time}
 get home(){return this.bases[0]||this.buildings[0]||this.game.sites[this.spawnSide*7]}
 get bases(){return this.buildings.filter(b=>b.kind==='base'&&b.done&&!b.dead&&!b.air)}
 get miners(){return this.units.filter(u=>u.mining&&!u.dead)}
 get workers(){return this.units.filter(u=>u.kind==='worker'&&!u.dead).length}
 get away(){return this.workers-this.miners.length}
 get army(){return this.units.filter(u=>!u.mining&&!u.builder&&!u.scout&&!u.dead&&!u.cargo)}
 get total(){return this.units.filter(u=>!u.dead&&u.kind!=='worker')}
 get up(){return this.levels.up||0}
 get pop(){return sum(this.units,u=>u.dead?0:cost(this.race,u.kind).supply)+sum(this.jobs,j=>j.pop)}
 get cap(){return Math.min(200,(this.bases.length+this.buildings.filter(b=>b.air&&!b.dead&&b.kind==='base').length)*(this.race==='Z'?6:15)+(this.race==='Z'?this.units.filter(u=>!u.dead&&['cap','overseer','transportCap'].includes(u.kind)).length+this.jobs.filter(j=>['overseer','transportCap'].includes(j.k)).length:this.count('cap',true))*8+sum(this.buildings,b=>b.dead?0:b.extraSupply||0))}
 get score(){
 const live=this.units.filter(u=>!u.dead&&!u.expires)
 const m=sum(live,u=>u.paid[0]),gas=sum(live,u=>u.paid[1])
 return {m,gas,total:m+3*gas}
 }
 get strength(){return sum(this.total,u=>['cap','transportCap'].includes(u.kind)?0:value(u.kind))+sum(this.jobs,j=>j.pop&&j.end<=this.now+10?value(j.k):0)}
 gasSlots(b,n){
  const wells=this.gasPaused?[]:this.buildings.filter(x=>x.kind==='gas'&&x.done&&!x.dead&&x.site===b.site&&x.stock>0)
  return {wells,gas:Math.min(wells.length*3,Math.floor(n*.32))}
 }
 // The same gas allocation drives income and the individual trips. Motion
 // runs on simulation ticks so selection, combat and replay see the same SCVs.
 // Treat incoming workers as reserved slots, never as earned income.
 redistribute(){
   const miners=this.miners
   const rows=this.bases.map(b=>({b,team:miners.filter(u=>u.site===b.site),
     active:b.stock>0||this.gasSlots(b,20).wells.length>0}))
   const live=rows.filter(r=>r.active)
   if(!live.length)return
   const transfer=(u,r)=>{
     Object.assign(u,{site:r.b.site,commute:true,nav:null,trip:null,load:null})
     r.team.push(u)
   }
   const least=()=>live.reduce((a,b)=>a.team.length<=b.team.length?a:b)
   for(const u of miners)if(!live.some(r=>r.b.site===u.site))transfer(u,least())
   if(live.length<2)return
   for(let i=0;i<miners.length;i++){
     const to=least(),from=live.reduce((a,b)=>a.team.length>b.team.length?a:b)
     if(from.team.length-to.team.length<2)break
     const u=from.team.filter(v=>!v.commute).sort((a,b)=>Number(!!a.load)-Number(!!b.load)||dist(a,to.b)-dist(b,to.b))[0]
     if(!u)break
     from.team.splice(from.team.indexOf(u),1);transfer(u,to)
   }
 }
 harvest(){
  const miners=this.miners
  for(const b of this.bases){
   if(this.game.strategic)for(const u of miners){
     if(!u.commute||u.site!==b.site||u.stun>this.now)continue
     if(dist(u,b)>6)this.game.move(u,b,D.worker.speed*.1)
     else u.commute=false
   }
   const team=miners.filter(u=>u.site===b.site&&!u.commute)
   const {wells,gas}=this.gasSlots(b,team.length)
   team.forEach((u,i)=>{
    if(u.stun>this.now)return
    const well=i<gas?wells[Math.floor(i/3)]:null
    const slot=well?i%3:(i-gas)%8
    const key=b.id+':'+(well?.id||0)+':'+slot
    if(u.trip!==key){
      u.trip=key;u.nav=null;u.load=null;u.collect=0
    }
    if(!well&&b.stock<=0&&!u.load)return
    const patch=well||mineralPatch(this.game.sites[b.site],slot)
    const dx=patch.x-b.x,dy=patch.y-b.y
    const extent=Math.max(Math.abs(dx),Math.abs(dy))
    const offset=well?(slot-1)*.65:0
    const fraction=u.load?3.55/extent:1-(well?1.65:.85)/extent
    const goal={x:b.x+dx*fraction+offset,y:b.y+dy*fraction}
    if(dist(u,goal)>.15){
      this.game.move(u,goal,D.worker.speed*.1)
    }else if(u.load){
      u.load=null;u.nav=null
    }else if(++u.collect>=9+(i%5)){
      u.load=well?'gas':'mineral';u.collect=0;u.nav=null
    }
   })
  }
 }
 yields(b){
  const n=this.miners.filter(u=>u.site===b.site&&!u.commute).length
  const {gas}=this.gasSlots(b,n),w=n-gas
  return [Math.min(Math.max(0,b.stock),Math.min(w,16)*.94+clamp(w-16,0,8)*.37+(this.mule>this.now&&this.home===b?3.6:0)+(b.mules?.length||0)*3.6),gas*.87]
 }
 get rate(){return this.bases.reduce((a,b)=>{let [m,g]=this.yields(b);return [a[0]+m,a[1]+g]},[0,0])}
 count(k,ready=false){
  if(k==='cap'&&this.race==='Z')return this.total.filter(u=>['cap','overseer','transportCap'].includes(u.kind)).length+this.jobs.filter(j=>['overseer','transportCap'].includes(j.k)||(!ready&&j.k==='cap')).length
  return this.buildings.filter(x=>!x.air&&!x.detached&&!x.dead&&(!ready||x.done)&&(x.kind===k||x.stage===k||(k==='lair'&&x.stage==='hive')||(!ready&&x.evolving===k))).length
 }
 nextSite(){
 const sites=this.game.sites.slice(this.spawnSide*7,this.spawnSide*7+7)
 if(this.game.ops)[sites[2],sites[3]]=[sites[3],sites[2]]
 return sites.find(s=>(this.exhaust.get(s.id)??10800)>0&&![...this.buildings,...this.seen.values()].some(b=>!b.air&&b.kind==='base'&&b.site===s.id))}
 newBuilding(k,site,done=false,at?:any){
 const p=at||this.game.sites[site],d=cost(this.race,k)
 let x=p.x,y=p.y
 if(this.game.opt.map==null&&k!=='base')for(let i=0;i<130;i++){
  let a=i*2.4+this.id*Math.PI,rad=(at?2.8:5.5)+Math.floor(i/10)*3.5
  x=p.x+Math.cos(a)*rad;y=p.y+Math.sin(a)*rad
  if(x>2&&x<178&&y>2&&y<114&&!blocked(x,y)&&!this.buildings.some(b=>dist(b,{x,y})<3.3)&&this.legal(k,{x,y}))break
 }
 let b:any={x,y,id:this.game.uid++,owner:this.id,building:true,kind:k,site,done,hp:done?d.hp:d.hp*.28,max:d.hp,shield:d.shield,maxShield:d.shield,r:k==='base'?3.6:1.6,start:this.now,end:this.now+d.t,stock:k==='gas'?2250:this.exhaust.get(site)??10800,larva:3,cd:0,angle:0,energy:50,skill:0}
 if(this.game.opt.map!=null){b.r=footprint(k)/2;this.game.epoch++}
 this.buildings.push(b);return b
 }
 spawn(k,p=this.home,scout=false){
 let d=cost(this.race,k),a=this.seq++*2.399,rr=(2+this.seq%6)*this.direction
 let hp=d.hp+(k==='rifle'&&this.levels.shield?10:0)
 let u:any={paid:[k==="mite"?25:d.m,d.g],id:this.game.uid++,kind:k,owner:this.id,scout,x:p.x+rr*Math.cos(a),y:p.y+rr*Math.sin(a),hp,max:hp,shield:d.shield,maxShield:d.shield,air:d.air,r:d.supply>=4?1.05:d.supply>=2?.72:.44,order:'hold',dest:null,lane:-1,cd:0,damageAt:-99,skill:0,boost:0,energy:50,angle:this.id?2.6:-.6,group:this.fresh,site:p.site??this.home.site,mining:k==='worker'&&!scout}
 if(this.game.blocked(u.x,u.y)){u.x=p.x;u.y=p.y}
 if(u.mining)u.group=0
 if(this.game.ops&&k==='cap'){
   u.x=clamp(p.x+5*this.direction,1,179);u.y=clamp(p.y-4*this.direction,1,115)
   u.r=.85
 }
 if(this.game.ops&&['cap','queen','transportCap'].includes(k))u.group=++this.group
 if(k==='bomb'&&this.levels.hooks){u.max+=5;u.hp+=5}
 if(k==='queen'&&!this.game.legacy)u.energy=25
 this.units.push(u);return u
 }
 detach(list){
  if(list.some(u=>u.group===this.fresh))this.fresh=++this.group
 }
 pull(site,n){
 let list=this.miners.filter(u=>u.site===site).slice(0,n)
 if(!list.length)return []
 let group=++this.group
 list.forEach(u=>{u.group=group;u.mining=false;delete u.commute;u.anchored=true})
 return list
 }
 legal(k,p){
  if(['base','gas','cap','worm'].includes(k))return true
  if(this.race==='P')return this.buildings.some(b=>!b.dead&&b.done&&b.kind==='cap'&&dist(p,b)<=11)||this.units.some(u=>!u.dead&&!u.cargo&&u.kind==='prism'&&u.mode&&dist(p,u)<7)
  return this.race!=='Z'||onCreep(this,p)
 }
 get destination(){return this.rallyPoint||this.game.sites[this.rally]}
 isWarpGate(b){
   return this.race==='P'&&!!this.levels.warp&&b.kind==='gate'&&b.done&&!b.dead
 }
 warpPhases(k){
   if(!this.levels.warp||!warp[k])return []
   return this.buildings.filter(b=>this.isWarpGate(b)&&b.warpKind===k).flatMap(b=>{
     const job=this.jobs.find(j=>j.warp&&j.src===b.id)
     if(job)return [{id:b.id,phase:'warping',start:job.start,end:job.end}]
     if(b.cool>this.now)return [{id:b.id,phase:'recovering',start:b.warpFinished,end:b.cool}]
     return []
   })
 }
 warpLocation(){
   const goal=this.destination
   const pylons=this.buildings.filter(b=>b.kind==='cap'&&b.done&&!b.dead)
   const prisms=this.units.filter(u=>u.kind==='prism'&&u.mode&&!u.dead&&!u.cargo)
   const power=[...pylons,...prisms].sort((a,b)=>dist(a,goal)-dist(b,goal))
   const direct=power.find(p=>dist(p,goal)<=(p.building?11:7))
   const source=direct||power.find(p=>p.building)||power[0]
   if(!source)return null
   const center=direct?goal:source
   for(let i=0;i<100;i++){
     const a=2.4*(this.seq+i),radius=(1+Math.floor(i/10)*.63)*this.direction
     const x=center.x+Math.cos(a)*radius,y=center.y+Math.sin(a)*radius
     const p={x,y}
     if(x<1||x>179||y<1||y>115||this.game.blocked(x,y)||!this.legal('gate',p))continue
     if(this.buildings.some(b=>!b.dead&&dist(b,p)<b.r+.55))continue
     return {x,y,walk:!direct||dist(p,goal)>3}
   }
   return null
 }
 powered(b){return this.race!=='P'||this.legal(b.kind,b)}
 spec(k){
 let d=cost(this.race,k),l=this.levels[k]||0
 if(!d?.levels||!l)return d
 return {...d,m:d.m+l*50,g:d.g+l*50,t:d.t+l*22,req:d.levels===1?'':this.race==='P'?(k.startsWith('air')?'beacon':'vc'):this.race==='Z'?(l===1?'lair':'hive'):'armory'}
 }
 active(k){return [...this.buildings.filter(b=>!b.done&&b.kind===k),...this.jobs.filter(j=>j.k===k)]}
 all(k){return [...this.active(k),...this.queue.filter(q=>q.k===k)]}
 prerequisites(k){
   const d=this.spec(k)
   return [...new Set([...d.req.split(' '),d.lab,morph[k]?null:d.factory].filter(Boolean))]
 }
 requirements(k){
   const names=this.prerequisites(k).map(v=>this.spec(v).name)
   if(morph[k])names.unshift(k==='archon'?'两名高阶或黑暗圣堂武士':this.spec(morph[k]).name.replace(' ×2',''))
   return names.length?'需要'+names.join('、'):''
 }
 lock(k,ready=false){
 const d=this.spec(k)
 if(k==='mothership'&&(this.units.some(u=>u.kind===k&&!u.dead)||this.active(k).length))return '只能拥有一艘母舰'
 if(!d||(!buildings(this.race).includes(k)&&!units(this.race).includes(k)&&!upgrades[this.race].includes(k)))return '不可用'
 if(d.levels&&((this.levels[k]||0)>=d.levels||this.active(k).length))return '已研究或正在研究'
 if(evolve[k]&&this.count(k))return '已升级'
 for(const v of this.prerequisites(k))if(!this.count(v,ready))return '需要'+this.spec(v).name
 if(morph[k]){
   const kinds=morph[k].split(' ')
   const have=this.units.filter(u=>!u.dead&&kinds.includes(u.kind)).length
   const pending=ready?0:this.jobs.filter(j=>kinds.includes(j.k)).length
   if(have+pending<(k==='archon'?2:1))return this.requirements(k)
 }
 return ''
 }
 placement(k,q:any={}){
 let worker=q.worker?this.units.find(u=>u.id===q.worker&&u.kind==='worker'&&!u.dead&&!u.cargo&&!u.builder):null
 let site=q.site??this.home.site
 if(q.point)site=[...this.game.sites].sort((a,b)=>dist(a,q.point)-dist(b,q.point))[0].id
 if(worker&&!q.point&&(k==='base'||!this.game.legacy))site=[...this.game.sites].sort((a,b)=>dist(a,worker)-dist(b,worker))[0].id
 if(k==='base'&&!q.point&&!worker&&(!q.explicit||this.buildings.some(b=>!b.air&&b.site===site&&b.kind==='base')))site=this.nextSite()?.id
 if(k==='gas'&&!q.point&&!q.explicit&&(!worker||this.game.legacy))site=this.bases.find(b=>this.buildings.filter(x=>x.kind==='gas'&&x.site===b.site).length<2)?.site
 let host=this.buildings.find(b=>b.done&&!b.dead&&!b.air&&!b.detached&&(q.host?b.id===q.host:true)&&(D[k]?.addon?b.kind===D[k].addon&&!b.addon:(!b.evolving&&(evolve[k]===b.kind&&!b.stage||evolve[k]&&evolve[k]===b.stage)))&&!this.jobs.some(j=>j.src===b.id&&!j.larva))
 return {worker,site,host}
 }
 source(k,q:any={}){
 let d=this.spec(k),fac=d.lab||d.factory
 const larvae=this.race==='Z'&&fac==='base'&&k!=='queen'
 const from=this.buildings.find(b=>b.done&&!b.dead&&!b.air&&!b.detached&&(!b.evolving||larvae)&&(b.kind===fac||b.stage===fac||fac==='lair'&&b.stage==='hive')&&this.powered(b)&&
  (larvae?b.larva>0:(!(b.cool>this.now)&&(!d.req.split(' ').some(r=>D[r]?.addon)||this.buildings.some(x=>x.id===b.addon&&x.done&&d.req.split(' ').includes(x.kind)))&&this.jobs.filter(j=>j.src===b.id&&!j.larva).length<(this.buildings.some(x=>x.id===b.addon&&x.done&&x.kind.endsWith('twin'))?2:1))))
 return {from,larvae}
 }
 sourcesFor(k,q){
 if(this.game.strategic&&this.bot&&['lurker','ravager','bomb'].includes(k)){
   return this.army.filter(u=>u.kind===morph[k]&&!u.mode&&!u.guard&&!u.patrol&&!u.withdraw&&
       (!this.game.formation||!u.raidUntil&&this.bases.some(b=>dist(b,u)<22)))
     .sort((a,b)=>dist(a,this.home)-dist(b,this.home)).slice(0,1)
 }
 if(this.game.ops&&morph[k]==='cap'){
   return this.army.filter(u=>u.kind==='cap'&&!u.carry?.length&&(!q.ids?.length||q.ids.includes(u.id)))
     .sort((a,b)=>dist(a,this.home)-dist(b,this.home)).slice(0,1)
 }
 return this.army.filter(u=>morph[k].split(' ').includes(u.kind)&&(q.ids?q.ids.includes(u.id):u.order==='hold'&&this.bases.some(b=>dist(b,u)<19))).slice(0,k==='archon'?2:1)
 }
 check(k,q:any={}):any{
 const wait=this.lock(k,true)
 if(wait)return {wait}
 let d=this.spec(k),pop=(d.supply||0)*(k==='mite'?2:1),data:any={d,pop}
 if(morph[k]){
 let src=this.sourcesFor(k,q)
 if(src.length<(k==='archon'?2:1))return {wait:'没有空闲的变形单位'}
 data.src=src;pop-=sum(src,u=>cost(this.race,u.kind).supply)
 }else if(d.factory||d.lab){
 let {from,larvae}=this.source(k,q)
 if(!from)return {wait:larvae?'幼虫不足':'生产建筑占用中'}
 data.from=from;data.larvae=larvae
 }else{
 let {worker,site,host}=this.placement(k,q)
 if(evolve[k]||d.addon){
 if(!host)return {wait:'没有空闲的前置建筑'}
 data.host=host
 if(this.game.opt.map!=null&&d.addon){
  data.at=automatic(this,k,site,null,false,host)
  if(!data.at)return {wait:'挂件位置被占用'}
 }
 }else{
 if(site==null)return {wait:'没有空闲矿区'}
 if(!this.game.legacy&&worker&&k==='gas'&&dist(worker,this.game.sites[site])>12)return {wait:'请靠近气矿'}
 if(k==='gas'&&(!this.bases.some(b=>b.site===site)||this.buildings.filter(b=>b.kind==='gas'&&b.site===site).length>=2))return {wait:'气矿已满'}
 if(q.worker&&!worker)return {wait:'农民不可用'}
 let builder=worker||this.miners.find(u=>u.site===site)||this.miners[0]
 if(!builder&&k!=='worm')return {wait:'缺少农民'}
 if(k==='cap'&&this.cap>=200)return {wait:'人口已满'}
 let at=worker&&k!=='gas'?worker:null
 if(at&&k==='base'){
 if(dist(at,this.game.sites[site])>9||this.buildings.some(b=>!b.air&&b.kind==='base'&&b.site===site))return {wait:'请靠近空矿'}
 at=null
 }
 if(this.game.opt.map!=null){
   if(k==='worm'&&q.point&&!this.units.concat(this.buildings).some(u=>!u.dead&&!u.cargo&&dist(u,q.point)<11))return {wait:'需要视野'}
   if(k==='base'&&this.buildings.some(b=>!b.air&&b.site===site&&b.kind==='base'))return {wait:'矿区已有基地'}
   if(q.point&&worker&&dist(worker,q.point)>10)return {wait:'农民距离过远'}
   at=q.point||automatic(this,k,site,worker,q.explicit,null)
   // An automatic order may overflow onto a developed expansion, but
   // never move a player's explicit site or a worker's field construction.
   if(!at&&this.game.fieldRules&&!worker&&!q.explicit&&!['base','gas'].includes(k)){
     for(const other of this.bases){
       if(other.site===site)continue
       const local=this.miners.find(u=>u.site===other.site)
       if(!local)continue
       at=automatic(this,k,other.site,null,true,null)
       if(at){site=other.site;builder=local;break}
     }
   }
   if(!at)return {wait:'没有合适位置'}
   const why=problem(this,k,at)
   if(why)return {wait:why}
 }else if(!this.legal(k,at||this.game.sites[site]))return {wait:this.race==='P'?'缺少供能':'缺少菌毯'}
 Object.assign(data,{builder,site,at})
 }}
 if(pop>0&&this.pop+pop>this.cap)return {wait:'人口不足'}
 if(this.m+.00001<d.m||this.g+.00001<d.g)return {wait:this.m+.00001<d.m?'矿物不足':'瓦斯不足',stop:true}
 return data
 }
 reason(k){return this.check(k).wait||''}
 order(k,n=1,manual=true,late=false,q:any={}){
 // All AI spending paths share the same population budget, including
 // surplus spending on a sixth or seventh base. Count pending production.
 if(this.game.ops&&this.bot&&!manual&&k==='worker'&&this.workers+this.active(k).length>=80)return false
 if(!manual&&this.counter?.needs){
   const detector={P:'observer',T:'raven',Z:'overseer'}[this.race]
   if(k!==detector&&!this.units.some(u=>u.kind===detector)&&!this.active(detector).length){
     if(this.race!=='Z'&&D[k].factory===D[detector].factory)return false
     if(this.race==='T'&&k==='stwin')return false
     if(this.count('gate',true)&&D[k].factory&&k!=='worker'&&this.cap-this.pop<=3)return false
   }
 }
 if(!manual&&this.bot&&this.game.strategic){
   if(k==='jet'&&this.game.sides[1-this.id].race==='T'){
     const count=k=>this.total.filter(u=>u.kind===k).length+this.active(k).length
     if(count('jet')>=Math.max(2,Math.min(8,count('tank')+1))&&!this.counter?.heavy)return false
   }
   if(this.saving&&this.saving.k!==k&&!['worker','base','gas','cap','gate','queen','observer','overseer','raven'].includes(k)){
     const d=this.spec(k)
     if(d.m&&this.m<d.m+this.saving.m||d.g&&this.g<d.g+this.saving.g)return false
   }
 }
 const data=this.check(k,q)
 if(data.wait)return false
 if(!manual&&!late&&(this.game.opt.classic||this.bot)){
 if(this.pending.some(j=>j.k===k))return false
 const e=error(this.mmr,this.rand)
 if(e<0){this.report.miss++;return false}
 if(e){this.report.late++;this.pending.push({k,at:this.now+e});return false}
 this.report.normal++
 }
 if(manual)this.report.manual++
 if(late)this.report.delayPaid++
 let {d,pop,src,from,larvae,builder,host,site,at}=data
 let a:any
 if(d.factory||d.lab||evolve[k]){
 if(larvae)from.larva--
 if(src)this.units=this.units.filter(u=>!src.includes(u))
 if(host)host.evolving=k
 let t=d.t
 if(from&&warp[k]&&this.isWarpGate(from)){
 from.warpKind=k
 from.cool=this.now+warp[k]
 t=(this.game.legacy?this.bases.some(b=>b.site===this.rally):this.bases.some(b=>dist(b,this.destination)<12))?3.6:11
 }
 a={k,id:this.game.uid++,start:this.now,end:this.now+t,src:(from||host)?.id,larva:larvae,pop,origin:src}
 if(!this.game.legacy&&from&&this.levels.warp&&warp[k])a.warp=true
 this.jobs.push(a)
 }else{
 a=this.newBuilding(k,host?.site??site,false,at||host)
 if(this.game.opt.map==null&&(a.x<=2||a.y<=2||a.x>=178||a.y>=114||(at&&dist(a,at)>9)||!this.legal(k,a)||blocked(a.x,a.y)||this.buildings.some(b=>b!==a&&dist(b,a)<3.2))){this.buildings.pop();return false}
 if(!host&&q.worker)a.placedBy=q.worker
 if(host){host.addon=a.id;a.parent=host.id}
 else if(this.race==='Z'&&k!=='worm'){this.units.splice(this.units.indexOf(builder),1);a.drone=builder}
 else if(this.race==='T'){builder.builder=a.id;delete builder.commute;builder.mining=false;builder.scout=false;builder.order='hold';builder.dest=null;builder.x=a.x+this.direction;builder.y=a.y;a.builder=builder.id}
 }
 a.ticket=q.ticket;a.manual=manual;a.price=[d.m,d.g]
 this.m-=d.m;this.g-=d.g;this.report.paid++
 this.game.record?.('paid',this.id,k,a.id)
 return true
 }
 interrupt(k){
 if(k==='cap'||k==='worker'){this.free[k]=this.game.step;this.pending=this.pending.filter(p=>p.k!==k)}
 }
 enqueue(k,q:any={}){
 if(this.lock(k)||this.queue.length>=500||((this.spec(k).levels||evolve[k])&&this.all(k).length))return false
 this.interrupt(k);this.queue.push({...q,ticket:++this.serial,k});return true
 }
 release(b){
 this.game.epoch++
 const u=this.units.find(u=>u.id===b.builder&&u.builder===b.id)
 b.builder=0
 if(u){
 u.builder=0
 const site=this.bases.find(v=>v.site===b.site)||this.bases[0]
 if(site&&dist(u,site)<18){u.mining=true;u.group=0;u.site=site.site}
 else {u.group=++this.group;u.order='hold';u.dest=null}
 }
 if(b.parent){const p=this.buildings.find(p=>p.id===b.parent);if(p)p.addon=0}
 }
 cancel(id){
 const j=this.jobs.find(j=>j.id===id),b=this.buildings.find(b=>b.id===id&&!b.done)
 if(!j&&!b)return false
 const k=j?.k||b.kind
 if(j){
 this.jobs.splice(this.jobs.indexOf(j),1)
 let from=this.buildings.find(b=>b.id===j.src)
 if(from){if(j.larva)from.larva++;if(evolve[k])from.evolving='';if(warp[k])from.cool=0}
 if(j.origin)this.units.push(...j.origin)
 }else{
 this.release(b);this.buildings.splice(this.buildings.indexOf(b),1);if(b.drone)this.units.push(b.drone)
 }
 this.interrupt(k)
 const [m,g]=(j||b).price
 this.m+=Math.floor(m*(j?1:.75));this.g+=Math.floor(g*(j?1:.75));return true
 }
 minus(k){
 this.interrupt(k)
 for(let i=this.queue.length-1;i>=0;i--)if(this.queue[i].k===k){this.queue.splice(i,1);return true}
 let a=this.active(k).at(-1);return !!a&&this.cancel(a.id)
 }
 plan(k){
 if(k==='worker'&&!this.autoWorkers)return '已关闭'
 if(this.game.fighting)return '交战期间停用'
 if(this.all(k).length)return '队列中'
 if(this.game.step-this.free[k]<10)return '空闲计时'
 if(this.pending.some(j=>j.k===k))return '延后'
 if(!this.bases.length)return '无基地'
 if(k==='worker')return this.workers<Math.min(80,this.bases.length*22)&&this.pop<this.cap?'准备补充':'待命'
 const demand=sum(this.queue.slice(0,6),j=>(this.spec(j.k).supply||0)*(j.k==='mite'?2:1))
 return this.cap<200&&(this.cap-this.pop<=Math.max(3,Math.min(12,demand),this.bases.length*2)||this.race!=='Z'&&!this.count('cap'))?'准备补充':'待命'
 }
 service(){
 for(let k of ['cap','worker']){
 if(this.game.fighting||this.all(k).length){this.free[k]=this.game.step;continue}
 let delayed=this.pending.find(j=>j.k===k)
 if(delayed&&delayed.at<=this.now){this.pending.splice(this.pending.indexOf(delayed),1);if(this.plan(k)==='准备补充')this.order(k,1,false,true)}
 else if(this.plan(k)==='准备补充'&&(this.game.step-this.free[k])%10===0)this.order(k,1,false)
 }
 for(let q of this.queue.slice()){
 let {wait,stop}=this.check(q.k,q)
 if(stop)break
 if(!wait&&this.order(q.k,1,true,false,q))this.queue.splice(this.queue.indexOf(q),1)
 }
 }
 tick(){
 if(this.game.fieldRules){
   for(const b of this.buildings)if(b.air&&b.dest)this.fly(b)
   if(this.game.strategic&&this.game.step%30===0)this.redistribute()
   this.harvest()
 }
 if(!this.game.legacy)for(const b of this.bases){
   if(this.race==='P'||b.stage==='orbital')b.energy=Math.min(200,b.energy+.07875)
   if(b.mules)b.mules=b.mules.filter(end=>end>this.now)
   if(b.injectAt&&b.injectAt<=this.now){b.larva+=3;b.injectAt=0}
 }
 if(this.game.step%10===0){
 let amount=0
 for(let b of this.bases){
 let [m,g]=this.yields(b);this.m+=m;this.g+=g;amount+=m+g;b.stock-=m
 for(const x of this.buildings.filter(x=>x.site===b.site&&x.kind==='gas'&&x.done&&x.stock>0)){let n=Math.min(g,2.61);x.stock-=n;g-=n}
 }
 this.income.push(amount);if(this.income.length>30)this.income.shift()
 }
 for(let b of this.buildings){
 if(!b.done){
 if(b.builder&&!this.units.some(u=>u.id===b.builder&&!u.dead)){
 const next=this.miners[0]
 if(!next){b.end+=.1;continue}
 next.builder=b.id;delete next.commute;next.mining=false;next.x=b.x+this.direction;next.y=b.y;b.builder=next.id
 }
 b.hp=Math.min(b.max,b.hp+.072*b.max/cost(this.race,b.kind).t)
 if(this.now>=b.end){
 b.done=true
 if(b.builder)this.release(b);if(!this.bot)this.interrupt(b.kind)
 if(b.kind==='base'&&this.game.strategic){b.rootAt=this.now;this.redistribute()}
 else if(b.kind==='base'){const transfer=this.miners.filter(u=>u.site!==b.site).slice(0,Math.floor(this.miners.length/this.bases.length));transfer.forEach(u=>{u.site=b.site;u.x=b.x+this.direction;u.y=b.y})}
 if(!['cap','gas'].includes(b.kind))this.game.note(this.id,cost(this.race,b.kind).name+' · 完工')
 }}
 if(b.kind==='base'&&b.done&&this.race==='Z'&&b.larva<3){b.spawnTicks=(b.spawnTicks||0)+1;if(b.spawnTicks>=107){b.spawnTicks=0;b.larva++}}
 }
 this.jobs=this.jobs.filter(j=>{
 const b=this.buildings.find(x=>x.id===j.src)
 if(j.src&&!b)return false
 if(b&&!this.powered(b)){j.end+=.1;return true}
 if(b&&(this.boosted>this.now||b.boostUntil>this.now))j.end-=.05
 if(j.end>this.now+.00001)return true
 const k=j.k,d=this.spec(k)
 if(evolve[k]){
   b.stage=k;b.evolving=''
   // Raising the hit-point ceiling must not repair a damaged structure.
   if(!this.game.formation||b.hp>=b.max-1e-7)b.hp+=d.hp-b.max
   b.max=d.hp
 }
 else if(d.levels){
 this.levels[k]=(this.levels[k]||0)+1
 if(k==='hooks')this.units.filter(u=>u.kind==='bomb').forEach(u=>{u.max+=5;u.hp+=5})
 if(k==='shield')this.units.filter(u=>u.kind==='rifle').forEach(u=>{u.max+=10;u.hp+=10})
 this.game.note(this.id,d.name+' · 研究完成')
 }else for(let i=0;i<(k==='mite'?2:1);i++){
 const location=j.warp?this.warpLocation():null
 if(j.warp&&!location)return true
 if(j.warp)b.warpFinished=this.now
 let origin=j.origin?.[0],u=this.spawn(k,origin||b)
 if(location){
   u.x=location.x;u.y=location.y
   if(location.walk){u.dest=this.destination;u.order=this.game.oldCombat?'move':'attack'}
   continue
 }
 if(origin&&this.game.formation&&this.bot){u.column=origin.column;u.lane=origin.lane}
 if(origin){u.paid=j.origin.reduce((a,v)=>[a[0]+v.paid[0],a[1]+v.paid[1]],[d.m,d.g]);Object.assign(u,{x:origin.x,y:origin.y,group:origin.group,order:origin.order,dest:origin.dest})}
 else if(k!=='worker'&&!(this.game.ops&&['cap','queen'].includes(k))&&(this.rallyPoint||this.rally!==b.site)){u.dest=this.destination;u.order=this.game.oldCombat?'move':'attack'}
 }
 if(!this.bot)this.interrupt(k)
 return false})
 }
 event(){
 const r=this.race
 const ask=(key,title,items)=>this.asked.has(key)?null:{key,title,keys:[...new Set<string>(items)].filter(k=>!this.lock(k))}
 if(this.now>=10&&!this.asked.has('opening'))return ask('opening',['集中产能','抢先压制','稳健开局','优先扩张'][this.style],this.style===3?['base','gate','gas','cap']:['gate','gas','base','cap','worker'])
 if(r==='P'&&this.count('core',true)&&!this.asked.has('core'))return ask('core','控制芯核就绪',['base','vs','vr','vc','gate','warp','ray'])
 for(const k of ['gate',...tech[r]])if(this.count(k,true)&&!this.asked.has(k)){
 let e=ask(k,this.spec(k).name+' · 就绪',[...tech[r].filter(v=>this.spec(v).req.includes(k)),...units(r).filter(v=>this.spec(v).factory===k||this.spec(v).req.includes(k)),...upgrades[r].filter(v=>this.spec(v).lab===k),'gate','base','gas'])
 if(e.keys.length)return e
 }
 if(this.now>=[135,95,65,45][this.style]){
 let i=Math.floor((this.now-[135,95,65,45][this.style])/95)
 return ask('plan'+i,'调整部署',['base','gate','gas',arms[r],...tech[r].slice(0,4),...roster[r].slice(0,4),'up'])
 }return null
 }
 ability(manual=true){
 if(!this.game.legacy&&!this.bot)return false
 if(this.game.modern){
   // AI may choose targets itself, but must pay the same energy and respect range.
   if(this.race==='Z'){
     let acted=false
     for(const b of this.bases)if(!macroCast(this,'inject',b)){
       if(!this.game.ops)return true
       acted=true
     }
     if(this.game.ops)return acted
   }else if(this.race==='T'){
     if(this.game.strategic){
       const reserve=this.counter?.needs&&!this.game.detectors(this).length||this.game.view(this).some(o=>o.kind==='tank')
       const orbitals=this.bases.filter(b=>b.stage==='orbital').sort((a,b)=>b.energy-a.energy)
       let used=false
       const mines=this.bases.filter(b=>b.stock>0).sort((a,b)=>b.stock-a.stock)
       for(const b of orbitals)if(mines.length&&b.energy>=(reserve&&b===orbitals[0]?100:50)){
         if(!macroCast(this,'mule',mines[0],[b.id]))used=true
       }
       return used
     }
     const orbital=this.bases.find(b=>b.stage==='orbital'&&b.energy>=(this.counter?.needs?100:50))
     const mine=this.bases.find(b=>b.stock>0)
     if(orbital&&mine)return !macroCast(this,'mule',mine,[orbital.id])
   }else{
     for(const j of this.jobs){
       const b=this.buildings.find(x=>x.id===j.src)
       if(b&&boostable(this,b)&&!macroCast(this,'chrono',b))return true
     }
   }
   return false
 }
 if(this.race==='Z'){
 if(this.injected>this.now||!this.army.some(u=>u.kind==='queen'))return false
 this.bases.forEach(b=>b.larva+=3);this.injected=this.now+30
 }else if(this.race==='T'){
 if(!this.count('orbital',true)||this.mule+30>this.now)return false
 this.mule=this.now+64
 }else{
 if(this.boosted+32>this.now)return false
 this.boosted=this.now+16
 }
 if(manual)this.game.note(this.id,abilities[this.race])
 return true
 }
  // Match routine spending, emergency defense and surplus production to the
  // same observed threat. Stop prioritizing morphs once the quota is covered.
  bioMix(){
    const goal=this.counter?.banes
    if(!goal)return []
    const count=k=>this.total.filter(u=>u.kind===k).length+this.active(k).length
    const miss=goal-count('bomb'),lings=count('mite')+this.active('mite').length
    return [...(miss>0&&lings>2?['bomb']:[]),...(lings<goal+2+Math.max(0,miss)?['mite']:[])]
  }
  emergencyProduction(){
    const p=this.race==='P',z=this.race==='Z'
    const train=k=>this.order(k,1,false)
    const c=k=>this.count(k)
    if(this.cap-this.pop<=4&&this.cap<200&&!this.active('cap').length)train('cap')
    if(!c('gate')){train('gate');return}
    if(p&&!c('core')&&this.defendAir)train('core')
    if(!this.count('gate',true))return
    const choices=z?(this.defendAir?['queen','needle','shell','mite']:['shell','mite','queen'])
      :p?(this.defendAir?['ray','wing','blade']:['heavy','ray','blade']):['rifle','tank','armor','jet']
    for(let n=0;n<24;n++){
      const k=[...this.bioMix(),...choices].find(k=>!this.reason(k))
      if(!k||!train(k))break
    }
    if(!z&&c('gate')<Math.min(6,2+2*this.bases.length)&&this.m>=150)train('gate')
    if(!c('gun')&&this.m>=100&&(!z||this.workers>10))train('gun')
    if(this.workers<12&&this.m>=100)train('worker')
  }
  // A Robotics Bay signals splash damage. Use roaches as the front line instead
  // of feeding groups of light units into the same attack.
  roachProduction(){
    const buy=k=>this.order(k,1,false)
    if(this.cap-this.pop<=5&&this.cap<200&&!this.active('cap').length)buy('cap')
    if(!this.count('gate'))buy('gate')
    if(!this.count('gas'))buy('gas')
    if(!this.count('nest'))buy('nest')
    if(this.workers<22&&this.defendUntil<=this.now)buy('worker')
    if(!this.total.some(u=>u.kind==='queen')&&!this.active('queen').length)buy('queen')
    while(!this.reason('shell')){if(!buy('shell'))break}
    if(this.count('gas')<2)buy('gas')
    if(this.m>=400&&this.count('base')<2&&this.defendUntil<=this.now)buy('base')
    if(this.m>=150||!this.count('nest',true))buy('mite')
  }
  antiArmorProduction(){
    if(this.race==='Z'){this.roachProduction();return}
    const p=this.race==='P',c=k=>this.count(k)
    const buy=k=>this.order(k,1,false)
    if(this.cap-this.pop<=5&&this.cap<200&&!this.active('cap').length)buy('cap')
    if(!c('gate'))buy('gate')
    if(!c('gas'))buy('gas')
    if(this.workers<22&&this.defendUntil<=this.now)buy('worker')
    if(!this.count('gate',true))return
    if(p){
      if(!c('core'))buy('core')
      if(!c('vr'))buy('vr')
      buy('heavy')
    }else{
      if(!c('lab'))buy('lab')
      if(!c('fac'))buy('fac')
      if(!c('flab'))buy('flab')
      buy('tank')
    }
    if(c('gate')<2)buy('gate')
    const choices=p?['ray','blade']:['armor','rifle']
    for(let i=0;i<c('gate')*2;i++){
      const k=choices.find(k=>!this.reason(k))
      if(!k||!buy(k))break
    }
    if(c('gas')<2)buy('gas')
    if(c('gate')<4)buy('gate')
    if(!p&&c('lab')<2)buy('lab')
    if(!this.up)buy('up')
    if(this.m>500&&this.defendUntil<=this.now&&c('base')<2)buy('base')
  }
  investSurplus(){
    const buy=k=>this.order(k,1,false)
    const missing=k=>!this.count(k)
    if(this.cap-this.pop<10&&this.cap<200&&!this.active('cap').length)buy('cap')
    if(this.count('gas')<this.bases.length*2)buy('gas')
    if(this.now>=this.rebuildAt&&!this.active('base').length&&this.bases.length<6)buy('base')
    if(this.m<300)return
    if(this.workers<this.bases.length*20)buy('worker')
    if(missing(arms[this.race]))buy(arms[this.race])
    if(this.race!=='Z'&&this.count('gate')<Math.min(12,this.bases.length*4))buy('gate')
    const choices=this.race==='P'?['heavy','ray','blade']:this.race==='T'?['tank','armor','rifle']:['needle','shell','mite']
    while(this.m>=250){
      const k=[...this.bioMix(),...choices].find(k=>!this.reason(k))
      if(!k||!buy(k))break
    }
  }
  auto() {
    if(!this.bot)return this.service()
    // Reassign the existing gas miners, keeping saturation and per-worker yields intact.
    // Two thresholds avoid moving the same workers back and forth every review.
    if(!this.game.oldStrategy&&this.mmr>=6000){
      if(this.g>750&&this.g>this.m)this.gasPaused=true
      if(this.g<400)this.gasPaused=false
    }

    let t = this.now,
      s = this.style,
      r = this.race,
      z = r === 'Z',
      p = r === 'P',
      plan = this.route,
      b = this.bases.length
    const c = (k) => this.count(k),
      done = (k) => this.count(k, true)
    if(expanding(this)){
      if(this.game.ops&&z)this.ability(false)
      if(this.m>=cost(r,'base').m)this.order('base',1,false)
      return
    }
    if(this.game.opt.map!=null&&p&&this.count('base')===1&&t>=(s===0?186:125)&&this.workers>=17&&!this.game.view(this).some(o=>!o.building&&dist(o,this.home)<17)&&this.nextSite()){
      if(this.m>=400)this.order('base',1,false)
      if(this.count('base')===1)return
    }
    const emergency=this.defendUntil>t&&b>0&&(this.game.opt.map==null||this.workers>16&&this.army.length<20)
    for (let task of this.pending.slice())
      if (task.at <= t&&(!emergency||!['worker','base'].includes(task.k))) {
        this.pending.splice(this.pending.indexOf(task), 1)
        this.order(task.k, 1, false, true)
      }
    if (!b) {
      if (!c('base') && this.workers > 0 && this.m >= cost(r, 'base').m && this.now >= this.rebuildAt)
        this.order('base', 1, false)
      return
    }
    const scheduled = new Set()
    const buy = (k: string) => {
      if (scheduled.has(k)) return false
      scheduled.add(k)
      return this.order(k, 1, false)
    }
    if(this.game.opt.map!=null)pivot(this,buy)
    this.ability(false)
    const counter=(this.game.opt.map==null||this.workers>=20)&&!this.counter?.air&&!this.counter?.needs&&this.antiArmorUntil>t&&this.response!=='反隐'&&!(emergency&&this.defendAir)
    if(!counter&&this.hellionUntil>t&&!this.defendAir){
      if(!c('fac'))buy('fac')
      if(this.total.filter(u=>u.kind==='buggy').length<3)buy('buggy')
    }
    if(counter&&!this.counter?.banes)this.antiArmorProduction()
    if(!emergency&&!this.game.oldStrategy&&this.mmr>=6000&&this.pop<200&&this.m>700&&this.m>this.g)this.investSurplus()
    if(counter&&!this.counter?.banes)return
    if(emergency){this.emergencyProduction();return}
    let reserve = 0
    const need = (k: string) => {
      let d = cost(r, k)
      if (this.reason(k)==='矿物不足') reserve = Math.max(reserve, d.m)
      return buy(k)
    }
    if (
      (this.cap - this.pop < 3 + Math.floor(t / 100) || (!z && !c('cap'))) &&
      this.cap < 200 &&
      c('cap') - done('cap') < (t > 270 ? 2 : 1)
    )
      need('cap')
    if (!c('gate') && t >= (plan?.prod[0] ?? (z ? [15, 34, 47, 62][s] : 26)) && (!p || done('cap')))
      need('gate')
    const defense = this.response === '守矿',
      air = this.response === '防空'
    const expansion =
      plan?.expand[c('base') - 1] ??
      [260, 125, 85, 47][s] + Math.max(0, c('base') - 1) * [175, 140, 126, 100][s]
    if (
      this.desired !== 'base' &&
      t >= this.rebuildAt &&
      t >= expansion &&
      c('base') < 6 &&
      (!defense || this.m > 700) &&
      !this.buildings.some((x) => !x.done && x.kind === 'base')
    )
      need('base')
    if (
      t >= (plan?.gas[c('gas')] ?? (c('gas') ? 135 * c('gas') : 52)) &&
      c('gas') < b * 2 &&
      this.g < 450
    )
      need('gas')
    if (p && done('gate') && !c('core')) need('core')
    let path = tech[r],
      branch =
        this.branch ||
        (plan?.techid >= 0
          ? path[plan.techid + (p ? 1 : 0)]
          : p
            ? ['vc', 'vr', 'vr', 'vs'][s]
            : z
              ? ['burst', 'nest', 'nest', 'sky'][s]
              : 'fac')
    if (this.desired) {
      const [k, n] = this.desired.split(':')
      if (this.order(k, +n || 1, true)) this.desired = ''
      else if (this.reason(k)==='矿物不足')
        reserve = Math.max(reserve, cost(r, k).m * (+n || 1))
    }
    if (defense && done('gate') && c('gun') < b) need('gun')
    let tgt = plan?.tech[0]?.[0] ?? (z ? 107 : 125)
    if (t >= tgt || air) {
      if (((z && ['sky', 'den'].includes(branch)) || (z && air)) && !c('nest')) need('nest')
      if (r === 'T' && !c('fac')) need('fac')
      if (!c(branch) && this.desired !== branch) need(branch)
      if (air && z && done('nest') && !c('den')) need('den')
      if (plan) {
        const aliases = {
          TwilightCouncil: 'vc',
          RoboticsFacility: 'vr',
          Stargate: 'vs',
          RoachWarren: 'nest',
          BanelingNest: 'burst',
          HydraliskDen: 'den',
          Spire: 'sky',
          Factory: 'fac',
          Starport: 'port',
          BarracksReactor: 'twin',
          BarracksTechLab: 'lab',
        }
        const k = plan.tech.find(([at, key]) => at <= t && !c(aliases[key]))?.[1]
        if (k && aliases[k]) need(aliases[k])
      }
      if (t > 225 && z && !c('nest')) need('nest')
      if (p&&t>300&&done('vc')&&!c('archive'))need('archive')
      if (p&&t>340&&done('archive')&&!this.levels.storm)buy('storm')
      if (p&&t>390&&done('vs')&&!c('beacon'))need('beacon')
      if (t>270&&r==='T'&&done('port')&&!c('slab'))need('slab')
      if (t>310&&r==='T'&&!c('armory'))need('armory')
      if (t>350&&r==='T'&&done('slab')&&!this.levels.cloak)buy('cloak')
      if(t>330&&z&&done('lair')&&!c('pit'))need('pit')
      if(t>400&&z&&done('pit')&&!c('hive'))need('hive')
      if(t>420&&z&&done('hive')&&!c('cave'))need('cave')
      if (t > 245 && z && !c('den')) need('den')
      if (t > 290 && p && !c('vr')) need('vr')
      if (t > 170 && r === 'T' && !c('lab')) need('lab')
      if (t > 180 && r === 'T' && !c('port')) need('port')
      if (t > 240 && r === 'T' && !c('twin')) need('twin')
    }
    let desiredGates = Math.min(
      12,
      Math.max(
        plan?.prod.filter((x) => x <= t).length || 1,
        1 + Math.floor(Math.max(0, t - [75, 99, 130, 164][s]) / (s === 0 ? 33 : 57)),
      ),
    )
    // Spend on units before adding idle production, especially in tank mirrors.
    const mirror=r==='T'&&this.game.sides[1-this.id].race==='T'
    desiredGates=Math.min(desiredGates,Math.max(2,Math.floor(this.workers/(mirror?7:4))))
    if(mirror&&done('flab')&&this.cap-this.pop>=3&&this.m>=150&&this.g>=125)buy('tank')
    if(mirror&&done('slab')&&Array.from(this.seen.values()).some(u=>u.kind==='tank'&&this.now-u.at<120))buy('banshee')
    if (!z && c('gate') < desiredGates && done('gate')) need('gate')
    if(t>120&&!c(arms[r]))need(arms[r])
    if(z&&t>115&&!c('lair'))need('lair')
    if(p&&t>200&&done('vr')&&!c('bay'))need('bay')
    if(r==='T'&&done('fac')&&!c('flab'))need('flab')
    if(r==='T'&&t>105&&!c('orbital'))need('orbital')
    if(t>140)for(const k of (p?['warp','blink','charge']:z?['speed','roachSpeed']:['stim','shield']))if(!this.levels[k])buy(k)
    if(t>260 && (this.levels.armorUp||0)<this.up)buy('armorUp')
    if (t > 200 + this.up * 145 && !this.jobs.some((j) => j.k === 'up')) buy('up')
    if (z && t >= this.rebuildAt && t > 275 && this.m > 550 && c('base') < 7 && b === c('base'))
      buy('base')
    if (p && this.m > 440 && c('vr') && c('vr') < 3) buy('vr')
    const workers = () => {
      if (
        t >= this.slow &&
        this.m >= 50 + reserve &&
        this.workers < Math.min([b>=2?46:23, 51, 68, 82][s], b * 23 + 2) &&
        (!defense || this.m > 300 || this.workers < 14)
      )
        buy('worker')
    }
    if (s >= 2 || t < 66) workers()
    const pool = roster[r],
      choices = plan ? [pool[plan.focus], pool[plan.side]] : [pool[0], pool[1]]
    if (plan && t > 180) {
      for (const k of choices) {
        let q = D[k].factory === 'base' ? D[k].req : D[k].factory
        if (q && D[q] && !c(q)) need(q)
      }
    }
    let preference = this.mix !== 'auto' ? this.mix : this.rand() < 0.61 ? choices[0] : choices[1]
    if(this.response==='反隐'){
      const detect=z?'overseer':p?'observer':'raven'
      if(!this.units.some(u=>u.kind===detect)&&!this.active(detect).length)buy(detect)
    }
    if(this.route?.mix?.length&&t>95&&this.rand()<.6)preference=this.route.mix[Math.floor(t/40)%this.route.mix.length]
    if (air) preference = z ? 'needle' : p ? 'ray' : 'rifle'
    if (
      z &&
      this.total.filter((u) => u.kind === 'queen').length +
        this.jobs.filter((j) => j.k === 'queen').length <
        Math.max(1, b) &&
      t > 65
    )
      preference = 'queen'
    if(t>320&&!air&&this.rand()<.3)preference=(p?['spire','oracle','void','templar']:z?['ultra','ravager','infestor','bomb']:['mine','thor','banshee','liberator'])[Math.floor(this.rand()*4)]
    if (!z && t > 200 && this.rand() < 0.42) preference = p ? 'heavy' : 'tank'
    if (
      r === 'T' &&
      done('port') &&
      this.total.filter((u) => u.kind === 'lift').length < 2 &&
      this.now > 210
    )
      buy('lift')
    const order = Array.from(
      new Set<string>([
        preference,
        ...choices,
        ...(z
          ? ['needle', 'shell', 'bomb', 'bat', 'mite', 'queen']
          : p
            ? ['spire', 'heavy', 'wing', 'ray', 'adept', 'blade']
            : ['tank', 'racer', 'jet', 'armor', 'rifle']),
      ]),
    )
    for (let i = 0; i < (z ? 12 : 16); i++) {
      let k = [...this.bioMix(),...order].find((k) => k && k !== 'lift' && this.m >= D[k].m + reserve && !this.reason(k))
      if (!k || !this.order(k, 1, false)) break
      if (z && this.rand() < 0.5) order.push(order.shift())
    }
    if (s < 2 && t >= 66) workers()
  }
}
