import {support,opportunity,areaCast,biological} from './front'
import {recon,skirmish} from './recon'
import {production} from './production'
import {splash} from './splash'
import {regroup,disengage,microStep,waveReady,march} from './maneuver'
import {patrol,clearEdge} from './control'
import {watchRoutes} from './zerg'
import {rooted,grow,covered,spreadRadius} from './creep'
import {defend} from './defense'
import {skyMargin,sitesFor,elevation,ground,newRocks,steer,pass,bridges} from './terrain'
import {strategyFor,assess,recover} from './adaptation'
import {assist} from './assist'
import {macroCast} from './macro'
import {cast,effects,weapon,hit,skills} from './tactics'
export {skills}
import routes from '../data/routes.json'
import { Side } from './economy'
import {
  D,
  sites,
  tech,
  roster,
  cost,
  blocked,
  waypoint,
  sum,
  dist,
  value,
  clamp,
  clock,
  slots,
  labels,
  rng,
  match,
  elo,
} from './rules'
export * from './rules'
export { routes }
export type Options = {
  race: string
  enemy: string
  style: number
  seed: number
  mmr: number
  n: number
  assist?: boolean
  bot?: number
  route?: number
  classic?: boolean
  previousTerrain?:boolean
  priorBalance?:boolean
  priorFormation?:boolean
  priorStrategy?:boolean
  priorOps?:boolean
  priorField?:boolean
  priorOrders?:boolean
  sparring?:{seed:number,route?:number,opening?:number}
  opening?:number
  validation?:boolean
  reverse?: boolean
  map?: number
  workers?: boolean
  peer?: {style:number,n:number,workers:boolean,assist:boolean}
}
const near = (a, b, d) =>
  Math.abs(a.x - b.x) < d && Math.abs(a.y - b.y) < d && (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < d * d
const centroid = (a) => ({ x: sum(a, (u) => u.x) / a.length, y: sum(a, (u) => u.y) / a.length })
export class Game {
  training:import('./training').Training|null=null
  checkpoint=false
  zones:any[]=[]
  events:any[]=[]
  commands:any[]=[]
  battles:number[]=[]
  playback=false
  quiet=false
  record(...args){if(!this.quiet)this.events.push([this.step,...args])}
  uid = 1
  get margin(){return this.strategic?skyMargin:0}
  get terrainId(){
    const {map,previousTerrain,priorStrategy}=this.opt
    return map==null?map:map+(previousTerrain?3:priorStrategy?6:0)
  }
  get sites(){return sitesFor(this.terrainId)}
  rocks:any[]=[]
  epoch=0
  blocked(x,y){return this.opt.map==null?blocked(x,y):!!ground(this.terrainId,x,y,this.ops)}
  targetSite(n){return this.sites[(this.me.spawnSide*7)+n]}
  step = 0
  sides: Side[]
  me: Side
  ai: Side
  pick: number
  roll: number
  delta = 0
  log: any[] = []
  missiles:any[]=[]
  shots: any[] = []
  traces: any[] = []
  history: any[] = []
  fronts: any[] = []
  camera: any = null
  decision: any = null
  end = -1
  why = ''
  weak = 0
  offered = false
  declined = false
  focusAt = 0
  skillAt = 0
  notice = ''
  nextAI = 0
  firstContact = 0
  firstWave = 0
  lastWave = -500
  wave = 0
  nextScout = 70
  nextReview = 100
  reaction = 0
  constructor(public opt: Options,public legacy=false,public oldStrategy=legacy,public oldCombat=oldStrategy) {
    const r = rng(opt.seed),
      [bot, roll] = match(opt.mmr, r),
      plans = routes[opt.race + opt.enemy]
    const choice=opt.map!=null&&!opt.peer?strategyFor(this,plans,r):null
    this.pick = choice?.pick??opt.route ?? Math.floor(r() * plans.length)
    this.roll = roll
    const plan = choice?.plan??plans[this.pick]
    if(opt.map!=null)this.rocks=newRocks(this.terrainId)
    this.me = new Side(this, 0, opt.race, opt.style, opt.mmr, rng(opt.seed ^ 431))
    this.ai = new Side(this, 1, opt.enemy, plan.style, opt.bot ?? bot, rng(opt.seed ^ 782))
    this.ai.route = plan
    if(opt.sparring){
      if(opt.peer||!this.modern)throw Error('自动对练需要独立的新版地图')
      const left={...opt,race:opt.enemy,enemy:opt.race,seed:opt.sparring.seed,route:opt.sparring.route,opening:opt.sparring.opening}
      const random=rng(left.seed)
      match(opt.mmr,random)
      const choice=strategyFor({opt:left},routes[left.race+left.enemy],random)
      this.me.route=choice.plan
      this.me.style=choice.plan.style
      this.me.rand=rng(left.seed^782)
    }
    this.sides = [this.me, this.ai]
    this.note(0, '基地就绪 · 侦察可更新敌情')
    this.look()

    this.me.autoWorkers=opt.workers!==false
    if(opt.peer){
      this.ai.style=opt.peer.style
      this.ai.autoWorkers=opt.peer.workers
    }else {
      this.ai.auto()
      if(opt.sparring)this.as(1,()=>this.ai.auto())
    }
  }
  // Simulation order stays canonical, even when the guest is viewing seat 1.
  alternate={fronts:[] as any[],camera:null as any,notice:''}
  // Each controller keeps its own scouting, tactical and attack clocks.
  rivalClock={nextAI:0,firstWave:0,lastWave:-500,wave:0,nextScout:70,nextReview:100,reaction:0}
  seat(id:number){
    if(this.me.id===id)return
    if(!(this.opt.peer||this.opt.sparring)||![0,1].includes(id))throw Error('无效席位')
    this.me=this.sides[id];this.ai=this.sides[1-id]
    if(this.opt.sparring){
      const {nextAI,firstWave,lastWave,wave,nextScout,nextReview,reaction}=this
      Object.assign(this,this.rivalClock)
      this.rivalClock={nextAI,firstWave,lastWave,wave,nextScout,nextReview,reaction}
      return
    }
    const {fronts,camera,notice}=this
    Object.assign(this,this.alternate)
    this.alternate={fronts,camera,notice}
  }
  as<T>(id:number,fn:()=>T):T{
    const old=this.me.id
    this.seat(id)
    try{return fn()}finally{this.seat(old)}
  }
  get formation(){return this.strategic&&!this.opt.priorFormation}
  get strategic(){return this.ops&&!this.opt.priorStrategy}
  get ops(){return this.fieldRules&&!this.opt.priorOps}
  get fieldRules(){return this.modern&&!this.opt.priorField}
  get modern(){return this.opt.map!=null&&!this.opt.priorBalance}
  get assisted(){return this.me.id?this.opt.peer?.assist:this.opt.assist}
  get time() {
    return this.step / 10
  }
  get fighting() {
    return !!this.fronts.length
  }
  get macro() {
    return this.fighting && this.camera === 'macro'
  }
  note(id, msg, hot = false) {
    if (id === 0) {
      this.log.unshift({ at: clock(this.time), msg, hot })
      this.log.length = Math.min(40, this.log.length)
    }
  }
  known(s = this.me) {
    return Array.from(s.seen.values())
  }
  view(s = this.me) {
    return this.known(s).filter((x) => s.visible.has(x.id))
  }
  detectors(s:Side){
    return s.units.concat(s.buildings).filter(b=>!b.dead&&!b.cargo&&
      (b.building?b.done&&s.powered(b)&&(['turret','spore'].includes(b.kind)||b.kind==='gun'&&s.race==='P'):
      ['observer','overseer','raven'].includes(b.kind)))
  }
  sightRadius(b){
    if(this.strategic&&b.kind==='tank')return 10
    if(b.mode&&['observer','overseer'].includes(b.kind))return 15
    return b.scout?17:b.kind==='base'?18:b.building?11:13
  }
  sightTier(b){
    return this.opt.map==null||b.air?2:elevation(b.x,b.y,this.terrainId)
  }
  groundVisible(s,p,ours){
    if(this.zones.some(z=>z.type==='scan'&&z.owner===s.id&&z.until>this.time&&near(z,p,z.r)))return true
    const level=this.sightTier(p)
    return ours.some(b=>!b.dead&&!b.cargo&&near(b,p,this.sightRadius(b))&&this.sightTier(b)>=level)
  }
  look(viewer?:Side) {
    for (const s of this.sides) {
      if(this.modern&&viewer&&s!==viewer)continue
      let e = this.sides[1 - s.id],
        ours = s.buildings.concat(s.units.filter((x) => !x.cargo)),
        others = e.buildings.concat(e.units)
      s.visible.clear()
      s.radar=[]
      const towers=s.buildings.filter(b=>b.kind==='sensor'&&b.done&&!b.dead)
      const scans=this.zones.filter(z=>z.type==='scan'&&z.owner===s.id&&z.until>this.time)
      const detectors=this.detectors(s)
      const scanned=o=>scans.some(z=>near(z,o,z.r))||!this.opt.classic&&o.revealedUntil>this.time
      // Index observers by the cells intersecting their sight square. The
      // exact circle and elevation tests still decide every positive hit.
      const vision:any[][]=[]
      for(const b of ours){
        if(this.formation&&b.dead)continue
        const d=this.sightRadius(b)
        const observer={x:b.x,y:b.y,d,level:this.sightTier(b)}
        for(let y=Math.floor((b.y-d)/24);y<=Math.floor((b.y+d)/24);y++)
          for(let x=Math.floor((b.x-d)/24);x<=Math.floor((b.x+d)/24);x++)
            (vision[16*(y+1)+x+1]??=[]).push(observer)
      }
      const visible = o => {
        if(scanned(o))return true
        const list=vision[16*(Math.floor(o.y/24)+1)+Math.floor(o.x/24)+1]
        const level=o.air?0:this.sightTier(o)
        if(list)for(const b of list)if(b.level>=level&&near(b,o,b.d))return true
        return false
      }
      for (const o of others) {
        if (o.dead||o.cargo)continue
        if(!visible(o)){
          if(!o.building&&towers.some(b=>near(b,o,22)))s.radar.push({x:o.x,y:o.y})
          continue
        }
        const hidden=o.buried||o.kind==='dark'||o.kind==='observer'&&(!o.mode||this.opt.classic)||o.cloak>this.time||o.mode&&['mine','lurker'].includes(o.kind)
        if(hidden&&!scanned(o)){
          if(this.opt.classic){
            if(!ours.some(b=>['turret','observer','overseer','spore','raven'].includes(b.kind)&&near(b,o,11))&&!this.zones.some(z=>z.type==='reveal'&&z.owner===s.id&&near(z,o,z.r)))continue
          }else if(!detectors.some(b=>near(b,o,b.mode?15:11)))continue
        }
        if(this.strategic&&!o.building&&o.kind!=='worker'&&D[o.kind]?.atk){
          const vehicle=e.race==='T'&&D[o.kind].factory==='fac'
          const missile=e.race==='Z'&&['shell','ravager','needle','lurker','queen'].includes(o.kind)
          const keys=[o.air&&e.race==='T'?'ship':missile?'missile':o.air||vehicle?'airUp':'up',o.air||vehicle?'airDef':'armorUp']
          if(e.race==='P')keys.push('shields')
          for(const k of keys)if(e.levels[k]){
            s.intel.add(k);s.observedLevels[k]=e.levels[k]
          }
        }
        if(o.kind==='mite'&&e.levels.speed)s.intel.add('speed')
        s.visible.add(o.id)
        if (!s.seen.has(o.id) && o.building)
          this.note(s.id, '发现 ' + cost(e.race, o.kind).name + ' · ' + this.sites[o.site].name)
        s.seen.set(o.id, {
          id: o.id,
          kind: o.kind,stage:o.stage,group:o.group,mode:o.mode,
          building: o.building,
          done: o.done,
          x: o.x,
          y: o.y,
          air: o.air,
          site: o.site,
          scout: o.scout,mining:o.mining,
          at: this.time,
          ...(this.strategic?{shield:o.shield,stunnedUntil:o.stun}:{}),
          hp: o.hp,
          max: o.max,
        })
      }
      for (const [id, o] of s.seen) if (!s.visible.has(id) && o.building && visible(o)) s.seen.delete(id)
    }
  }
  scout(s:Side,site:number,kind='worker',from=s.home.site){
    let u=kind==='worker'?s.pull(from,1)[0]:s.army.find(u=>u.kind===kind&&(!this.ops||!u.guard&&!u.mode&&!u.withdraw&&!u.patrol&&(!this.formation||!u.column&&!u.raidUntil)&&(!this.strategic||kind==='changeling'||s.bases.some(b=>dist(u,b)<25))))
    if(!u)return false
    if(this.strategic){u.sortie=this.time;this.record('recon',s.id,kind,site)}
    s.detach([u]);u.group=++s.group;u.scout=true;u.ret=false
    this.assign([u],'scout',this.sites[site]);this.note(s.id,s.spec(kind).name+'侦察 · '+this.sites[site].name);return true
  }
  assign(units, order, dest, lane = -1) {
    if(units[0]?.owner===1)this.record('assign',1,order,units.map(u=>u.id),dest?.x,dest?.y,lane)
    for (let u of units) {
      if(order!=='scout')u.scout=false
      u.anchored = order === 'hold'
      if(u.attackIntent)delete u.attackIntent
      if(this.ops){u.pace=1;u.kiteUntil=0}
      u.order = order
      u.dest = dest ? { x: dest.x, y: dest.y, id: dest.id } : null
      u.lane = lane>=0&&this.sides[u.owner].bot&&this.sides[u.owner].direction<0?2-lane:lane
      u.target = 0
      if (!this.opt.previousTerrain&&order === 'mine'&&dest&&this.opt.map!=null) Object.assign(u.dest,{site:dest.site,r:dest.r})
      if (order === 'back') u.dest = { ...this.sides[u.owner].home }
      if (order === 'hold' || order === 'stop') u.dest = null
      if (order === 'stop') {
        u.actions=[];u.nav=null;u.aggro=0;u.ret=false
        u.sniping=null;u.locked=null
      }
    }
  }
  // A unit owns its waypoints even after selection changes, merges and screen switches.
  // Only the player's original command is recorded. Playback drains the same queues.
  queueActions(team,code,a,p){
    const def=code==='skill'?skills[a.k]:null
    if(code==='skill'&&(!def||def[2]&&!this.me.levels[def[2]]))return false
    let actors=team.filter(u=>def?def[1].split(' ').includes(u.kind):a.k!=='mine'||u.kind==='worker')
    if(def?.[4]){
      const reserved=u=>(u.actions||[]).reduce((n,q)=>n+(q.code==='skill'?skills[q.k][4]||0:0),0)
      actors=actors.filter(u=>u.energy-reserved(u)>=def[4])
        .sort((u,v)=>reserved(u)-reserved(v)||(u.lastCast||0)-(v.lastCast||0)).slice(0,1)
    }
    for(const u of actors){
      const q={code,k:a.k,site:a.site,point:{x:p.x,y:p.y},lane:a.lane}
      ;(u.actions??=[]).push(q)
      this.activity(u)
    }
    return actors.length>0
  }
  runActions(){
    for(const u of this.me.units){
      if(!u.actions?.length||u.dest||u.dead||u.cargo||u.stun>this.time)continue
      const q=u.actions[0]
      if(q.code==='skill'&&u.skill>this.time)continue
      u.actions.shift()
      this.command(q.code,{...q,members:[u.id]},true)
    }
  }
  command(code:string,a:any={},chained=false){
    if(this.end!==-1)return false
    const s=this.me,p=a.point||this.sites[a.site]||this.front||s.home
    const list=s.units.filter(u=>!u.dead&&!u.cargo&&(a.members||!u.mining&&!u.builder)&&(a.members?a.members.includes(u.id):a.groups?.includes(u.group)))
    const local=this.front?this.local:[]
    const team=a.members?list:this.front?(a.groups?.length?local.filter(u=>list.includes(u)):local):list
    const writable=!this.fighting||this.macro
    let ok=false
    if(code==='workers'&&typeof a.enabled==='boolean'){
      s.autoWorkers=a.enabled;ok=true
    }
    if(code==='open'&&writable){
      this.frontsAt([{x:p.x,y:p.y}])
      this.camera=this.fronts.find(f=>near(f,p,17)).id
      ok=true
    }
    if(code==='switch')ok=this.switchTo(a.to)
    if(code==='quit'){this.finish(1-s.id,'主动认输');ok=true}
    if(code==='accept'&&this.offered){this.finish(0,'接受投降');ok=true}
    if(code==='deny'&&this.offered){this.offered=false;this.declined=true;ok=true}
    if(code==='event'&&this.decision&&writable){
      for(let k of a.keys||[])s.enqueue(k,{site:a.site,explicit:a.site!=null,worker:a.worker})
      s.asked.add(this.decision.key);this.decision=null;ok=true
    }
    if(writable){
      if(['liftOff','fly','land'].includes(code))ok=s.flight(code,a.ids,a.point)
      if(code==='swap')ok=!!s.swap(a.ids,true)
      if(code==='depot'&&s.race==='T'){for(const b of s.buildings)if(b.kind==='cap'&&b.done&&a.ids?.includes(b.id)){b.lowered=!b.lowered;this.epoch++;ok=true}}
      if(code==='buy')ok=s.enqueue(a.k,{point:a.point,site:a.site,explicit:a.site!=null,worker:a.worker,ids:a.ids})
      if(code==='minus')ok=s.minus(a.k)
      if(code==='ability'){
        if(this.legacy)ok=s.ability()
        else {this.notice=macroCast(s,a.k,a.point,a.ids);ok=!this.notice}
      }
      if(code==='rally'&&(!a.point||!this.blocked(p.x,p.y))){s.rally=a.site;s.rallyPoint=a.point?{x:p.x,y:p.y}:null;s.fresh=++s.group;ok=true}
      if(code==='pull')ok=s.pull(a.site,a.n).length>0
      if(code==='scout')ok=this.scout(s,a.site,a.k,a.from)
    }
    const mobilize=units=>{
      const workers=units.filter(u=>u.mining||u.builder)
      if(!workers.length)return
      const id=++s.group
      for(const u of workers){
        if(u.builder){const b=s.buildings.find(b=>b.id===u.builder);if(b)b.builder=0}
        Object.assign(u,{mining:false,builder:0,group:id})
      }
    }
    if(!this.fighting||this.front||a.members){
      if(code==='merge'&&team.length){mobilize(team);s.detach(team);let id=++s.group;team.forEach(u=>u.group=id);ok=true}
      if(code==='split'){
        const batch=team.filter(u=>a.ids.includes(u.id))
        if(batch.length&&batch.length<team.length){mobilize(team);s.detach(team);const n=++s.group;batch.forEach(v=>v.group=n);ok=true}
      }
      if(!this.oldCombat&&a.shift&&!(code==='order'&&a.k==='stop')&&['order','skill'].includes(code)){
        ok=this.queueActions(team,code,a,p)
      }else if(code==='order'&&team.length&&(!this.oldCombat||!this.fighting||this.skillAt<=this.step)){
        const movable=a.k==='mine'?team.filter(u=>u.kind==='worker'):team
        if(movable.length){
          // Discard the old path synchronously so paused previews match the new order.
          for(const u of movable){
            if(!chained&&!this.oldCombat)u.actions=[]
            if(!this.opt.previousTerrain)u.nav=null
          }
          if(a.k==='scout')for(const u of movable){u.scout=true;u.ret=false}
          const rock=!this.opt.previousTerrain&&(a.k==='attack'||a.k==='focus')&&this.rocks.find(b=>near(p,b,b.r+.5))
          mobilize(movable);s.detach(movable)
          this.assign(movable,rock?'attack':a.k,rock||(a.k==='mine'?s.bases.find(b=>b.site===a.site)||s.home:p),a.lane)
          if(!this.opt.priorOrders&&!rock&&a.k==='attack')
            for(const u of movable)u.attackIntent='pending'
          if(this.opt.priorOrders&&!rock&&a.k==='focus'){let v=this.view().sort((x,y)=>dist(x,p)-dist(y,p))[0];if(v)movable.forEach(u=>u.target=v.id)}
          ok=true
        }
      }
      else if(code==='skill'&&(!this.oldCombat||!this.fighting||this.skillAt<=this.step))ok=cast(this,s,team,a.k,p,chained)
      if(ok&&['order','skill'].includes(code)&&this.fighting){
        if(this.oldCombat)this.skillAt=this.step+15
        if(a.members)team.forEach(u=>this.activity(u))
        else if(this.front)this.front.last=this.step
      }
    }
    if(ok&&this.assisted&&(code==='order'||code==='skill')){
      for(const u of team)u.manualUntil=this.step+20
    }
    if(ok)this.training?.record(this,code)
    if(ok&&!chained&&!this.playback&&!this.quiet)this.commands.push([this.step,code,JSON.parse(JSON.stringify(a)),...(this.opt.peer?[s.id]:[])])
    return ok
  }
  activity(p){for(const f of this.fronts)if(near(f,p,19))f.last=this.step}
  // Only friendly records and observed contacts may inform strategic orders.
  readPressure(){
    const a=this.ai,t=this.time
    const fresh=this.known(a).filter(o=>t-o.at<24)
    if(!this.oldStrategy){
      const matchup=this.me.race+a.race
      const signs={
        PP:['vr','heavy'],PT:['core','vr','ray','heavy'],TP:['fac','lab','armor','tank'],
        PZ:['vr','bay','spire'],ZT:['shell','ravager']
      }[matchup]||[]
      if(matchup==='ZT'&&fresh.filter(o=>o.kind==='mite').length>=6)a.hellionUntil=t+55
      if(fresh.some(o=>signs.includes(o.kind)))a.antiArmorUntil=t+90
      if(fresh.some(o=>o.air&&!['observer','cap','overseer'].includes(o.kind)))a.antiArmorUntil=0
    }
    const buildings=fresh.filter(o=>o.building)
    const bases=buildings.filter(o=>o.kind==='base').length
    const prod=buildings.filter(o=>['gate','fac','vr','vs','port'].includes(o.kind))
    const proxy=prod.some(o=>a.bases.some(b=>near(b,o,35)))
    const units=fresh.filter(o=>!o.building&&!o.scout&&!o.mining&&!['cap','observer','overseer'].includes(o.kind))
    const workers=units.filter(o=>o.kind==='worker')
    const fighters=units.filter(o=>o.kind!=='worker')
    const supply=sum(fighters,o=>D[o.kind].supply)
    const incoming=units.filter(o=>a.bases.some(b=>near(o,b,48)))
    const massed=incoming.some(v=>incoming.filter(u=>near(u,v,22)).length>=5)
    const committed=t<350&&bases<=2&&(prod.length>=Math.max(3,bases*2)||supply>=Math.max(8,Math.floor(t/17))||fighters.length>=10)
    if(proxy||massed||committed||workers.length>=6){
      if(a.defendUntil<=t)this.record('defend',a.id,prod.length,supply,workers.length)
      a.defendUntil=t+35
      a.defendAir=fighters.some(o=>o.air)
    }
  }
  strategy() {
    let a = this.ai,
      t = this.time,
      r = a.rand,
      plan = a.route,
      army = a.army.filter((x) => x.order !== 'drop'&&x.kind!=='cap'&&
        !(this.ops?['queen','transportCap'].includes(x.kind):this.modern&&this.me.race==='P'&&x.kind==='queen'))
    let seen = this.known(a),
      contacts = this.view(a).filter((o) => !o.building && (!o.scout||this.strategic&&o.kind!=='worker'))
    let danger = contacts.find((o) => a.buildings.some((b) => near(o, b, 21)))
    if(!this.legacy&&t>=a.scoutReview){
      a.scoutReview=t+Math.max(1,Math.round(1+(6000-a.mmr)/550))
      this.readPressure()
      if(this.opt.map!=null)assess(this,a)
    }
    if (t >= this.nextReview) {
      this.nextReview = t + Math.round(5 + Math.max(0, 6000 - a.mmr) / 290)
      if (r() < clamp(a.mmr / 5000, 0.35, 1)) {
        a.response = danger
          ? '守矿'
          : seen.some(o=>['shrine','dark','banshee','lurker','lurkerDen'].includes(o.kind))?'反隐'
          : seen.some((x) => (x.air && t - x.at < 90) || ['sky', 'vs'].includes(x.kind))
            ? '防空'
            : seen.filter((x) => x.kind === 'base').length >= 3
              ? '抢攻'
              : ''
        if (danger) a.lastThreat = t
        if (!this.fieldRules && danger && army.length) {
          const patrol = army
            .filter((u) => !u.dest || near(u, a.home, 55))
            .sort((x, y) => dist(x, danger) - dist(y, danger))
          this.assign(patrol.slice(0, contacts.length + 4), 'attack', danger)
        }
      }
    }
    if(this.strategic){
      if(!danger)recon(this,a)
      army=army.filter(u=>!u.scout)
    }else if (t >= this.nextScout) {
      if(this.ops&&a.scoutIndex>0){
        const site=this.me.spawnSide*7+[1,3,2,1][(a.scoutIndex++-1)%4]
        for(const k of {Z:['mite'],T:['reaper','rifle','buggy'],P:['adept','ray','blade']}[a.race])
          if(this.scout(a,site,k))break
      }else this.scout(a, (this.me.spawnSide*7)+(this.legacy?(this.wave + Math.floor(t / 60)) % 3:[0,1,0,2][a.scoutIndex++%4]))
      this.nextScout = t + Math.round(95 - clamp(a.mmr / 130, 0, 50))
    }
    if(a.counter?.air)a.response='防空'
    else if(a.counter?.needs)a.response='反隐'
    if(this.fieldRules){
      defend(this,a,contacts)
      if(this.ops)patrol(this,a,army)
      army=army.filter(u=>!u.guard&&!u.patrol&&!(u.withdraw>t))
    }
    if(!this.fieldRules&&a.defendUntil>t&&(this.opt.map==null||danger||army.length<18)){
      a.response='暴兵防守'
      const threat=contacts.find(o=>a.bases.some(b=>near(b,o,32)))
      const target=threat||a.home
      const recall=army.filter(u=>!u.mode&&!near(u,target,threat?8:17)&&(!u.dest||!near(u.dest,target,5)))
      if(recall.length)this.assign(recall,'attack',target)
      return
    }
    if(this.fieldRules&&a.defendUntil>t&&army.length<18)a.response='暴兵防守'
    else if(a.response==='暴兵防守')a.response=''
    // Cover the natural until the ranged force can cross contested lanes
    // together. Committed rushes still get their planned opening attack.
    const regroup=this.me.race==='P'
    const guard=a.consolidate&&this.wave>0&&a.pop<(regroup?140:110)&&t<(regroup?565:490)
    if((!this.ops||army.length<4)&&(guard||this.modern&&a.race==='Z'&&this.me.race==='P'&&this.opt.map!==2&&
       t<520&&a.pop<110&&this.wave<=1&&(a.style!==0||this.opt.map===1&&this.wave===1))){
      const site=a.bases[1]||a.home
      const defenders=army.filter(u=>!u.mode&&!u.dest&&dist(u,site)>16)
      if(defenders.length)this.assign(defenders,'attack',site)
      return
    }
    let time = Math.max(94, plan.mark + [0, -8, 24, 40][plan.style] - (a.response === '抢攻' ? 25 : 0))
    if(this.ops&&!this.formation&&army.length>=4&&this.lastWave>0&&t-this.lastWave<25){
      const d=a.direction
      const point={x:d>0?58:122,y:d>0?72:44}
      if(!this.blocked(point.x,point.y)){
        const reinforcements=army.filter(u=>!u.dest&&!u.mode&&near(a.home,u,24)&&D[u.kind].atk)
        if(reinforcements.length>2)this.assign(reinforcements,'attack',point)
      }
    }
    let ready = army.filter(
      (x) => !['attack', 'raid', 'flank'].includes(x.order) || !x.dest || t - this.lastWave > 110,
    )
    let interval = army.length > 38 && t > 550 ? 26 : [39, 48, 62, 75][plan.style]
    if(this.ops)interval=Math.min(interval,army.length>=15?28:42)
    const opening=this.strategic&&opportunity(this,a,army,seen)
    if(opening){
      time=Math.min(time,t);interval=Math.min(interval,17)
      ready=army.filter(u=>!u.mode&&(!u.dest||near(u,a.home,30)||u.order==='hold'))
    }
    if (
      t < time ||
      t - this.lastWave < interval ||
      (!this.fieldRules && danger && t - this.lastWave < 100) ||
      (!opening&&ready.length < (t > 450 ? 2 : [5, 4, 7, 8][plan.style]) && t - this.lastWave < 120)
    )
      return
    if(this.formation)ready=waveReady(this,army,ready,opening)
    if (!ready.length) return
    this.record('wave',a.id,this.wave+1,a.response);this.wave++
    this.lastWave = t
    this.firstWave ||= t
    let bases = seen.filter((b) => b.kind === 'base'),
      targets = bases.length ? bases : seen.filter((b) => b.building&&b.kind!=='tumor')
    let goal = targets.length
      ? targets[Math.floor(r() * targets.length)]
      : this.targetSite(this.wave <= 2 ? 0 : (this.wave - 1) % 7)
    if(opening){
      goal=opening.point
      this.record('initiative',a.id,opening.reason,goal.x,goal.y)
    }
    const count = slots(a.mmr)
    // A late-game search party walks the enemy mining sites in order under fog.
    if (!this.formation&&!targets.length && ready.length > 26 && t > 510) {
      for (let j = 0; j < 7; j++)
        this.assign(
          ready.filter((_, i) => i % 7 === j),
          'attack',
          this.targetSite(j),
        )
      return
    }
    let lift = ready.find((u) => u.kind === 'lift'&&(!this.strategic||army.filter(v=>v.kind==='lift').length>=2))
    if (count >= 2 && lift && ready.length >= (this.formation?14:8)) {
      const cargo = ready.filter((u) => !u.air && (!this.strategic||['rifle','armor','mine'].includes(u.kind)&&!u.mode)&&near(u, lift, this.formation?7:40)).slice(0, 4)
      if (cargo.length>=(this.formation?3:1)) {
        cargo.forEach((u) => (u.cargo = lift.id))
        lift.carry = cargo
        this.assign([lift], 'drop', this.targetSite(0))
        ready = ready.filter((u) => !u.cargo && u !== lift)
      }
    }
    if(this.formation)return march(this,a,army,ready,goal,bases,count)
    if (count > 1 && ready.length >= 7 && (!lift || count > 2 || !lift.carry)) {
      const group = ready.splice(0, Math.floor(ready.length * 0.34))
      this.assign(group, 'raid', bases.find((x) => x.site !== goal.site) || this.targetSite(1), 2)
      if (count === 3 && !lift && ready.length > 10) this.assign(ready.splice(0, 3), 'raid', this.targetSite(0), 0)
    }
    this.assign(ready, 'attack', goal, 1)
  }
  switchTo(to:any){
    if(!this.fighting||this.end!==-1||this.camera===to||to!=='macro'&&!this.fronts.some(f=>f.id===to))return false
    this.camera=to;return true
  }
  get front(){return this.fronts.find(f=>f.id===this.camera)}
  get local(){return this.front?this.me.army.filter(u=>near(u,this.front,24)):[]}
  advance(seconds=5){
    if(this.opt.peer||![5,10,20].includes(seconds))return
    const until=this.step+10*seconds
    while(this.step<until&&this.end===-1&&!this.fighting&&!this.decision){
      this.tick();if(this.checkpoint)break
    }
  }
  move(u, q, len) {
    if(!len)return
    const pad=u.air?this.margin:0
    if(this.opt.map!=null&&!u.air){
      if(this.strategic&&(q.x<0||q.x>=180||q.y<0||q.y>=116))q={x:clamp(q.x,2,178),y:clamp(q.y,2,114)}
      q=steer(this,u,q)
    }
    let d = dist(u, q)
    if (d < 0.01) return
    let l = Math.min(1, len / d),
      x = clamp(u.x + (q.x - u.x) * l, 1-pad, 179+pad),
      y = clamp(u.y + (q.y - u.y) * l, 1-pad, 115+pad)
    if(!u.air&&this.zones.some(z=>z.type==='field'&&near(z,{x,y},z.r)))return
    if(this.opt.map!=null&&!u.air){
      if(!pass(this,u,x,y)){
        if(pass(this,u,u.x,y))x=u.x
        else if(pass(this,u,x,u.y))y=u.y
        else {if(u.nav)u.nav.expires=Math.min(this.step+5,u.nav.expires);return}
      }
    }else if (!u.air && blocked(x, y)) {
      if (!blocked(u.x, y)) x = u.x
      else return
    }
    u.angle = Math.atan2(y - u.y, x - u.x)
    u.x = x
    u.y = y
  }
  path(u, q, sp) {
    let wp = this.opt.map==null?waypoint(u,q,u.lane):q
    if(this.opt.map!=null&&!u.air&&u.lane>=0&&(u.x-90)*(q.x-90)<0&&Math.abs(u.x-90)>7){
      const list=bridges[this.terrainId]
      const lane=list.length===2&&u.lane===1?(u.y<58?0:1):Math.round(u.lane*(list.length-1)/2)
      const y=list[lane][0]
      if(!this.rocks.some(b=>b.y===y))wp={x:90,y}
    }
    if(this.rocks.some(b=>u.order==='attack'&&near(q,b,b.r+3))){
      const rock=this.rocks.find(b=>near(q,b,b.r+3))
      if(near(u,rock,rock.r+u.r+.95))return false
      wp={x:rock.x+(u.x<90?-1:1)*(rock.r+u.r+.35),y:rock.y}
    }
    if (wp === q && dist(u, q) < (q.r || 0) + 2.35) return true
    this.move(u, wp, sp)
    return false
  }
  damage(v, n, u) {
    if (v.dead) return
    let s = this.sides[v.owner]
    if(this.opt.map!=null&&n>0&&u.owner!==v.owner&&!u.seenAtLaunch&&!s.visible.has(u.sourceId??u.id)&&!this.zones.includes(u)&&s.units.concat(s.buildings).some(b=>!b.dead&&!b.cargo&&near(b,u,11)&&(b.air||elevation(b.x,b.y,this.terrainId)>=elevation(u.x,u.y,this.terrainId))))s.unexplained={x:v.x,y:v.y,until:this.time+90}
    if(n>0&&u.owner!==v.owner&&(!this.legacy||v.owner===0)){
      this.frontsAt([{x:v.x,y:v.y}])
      if(this.opt.peer)this.as(1-this.me.id,()=>this.frontsAt([{x:v.x,y:v.y}]))
    }
    else this.activity(v)
    if(!this.oldCombat&&n>0&&u.owner!==v.owner){
      v.attacker=u.sourceId??u.id
      v.retaliateUntil=this.time+3
    }
    if(v.shield){let z=Math.min(n,v.shield);v.shield-=z;n-=z}
    v.hp-=n;v.damageAt=this.time
    if(v.hp<=0){
      v.dead=true
      if(this.ops&&s.race==='Z'&&v.done&&['base','tumor'].includes(v.kind)){
        this.zones.push({type:'wither',owner:s.id,x:v.x,y:v.y,r:this.strategic?spreadRadius(s,v):v.kind==='base'?16:Math.min(11,2+(this.time-v.start)/1.5),start:this.time,until:this.time+12})
      }
      if(v.building){
        s.release(v)
        if(v.addon){const child=s.buildings.find(b=>b.id===v.addon);if(child)child.dead=true}
      }
      if(v.kind==='base'&&!v.air){s.rebuildAt=this.time+70;s.exhaust.set(v.site,v.stock)}
      if(v.scout)this.note(s.id,'侦察失联',true)
      if (v.building) this.note(s.id, cost(s.race, v.kind).name + ' 被摧毁', true)
      if (v.carry) for (let x of v.carry) x.dead = true
      this.sides[u.owner].seen.delete(v.id)
      this.shots.push({ x: v.x, y: v.y, t: this.step, boom: true, owner: v.owner })
    }
  }
  resolveMissiles(){
    this.missiles=this.missiles.filter(m=>{
      const side=this.sides[1-m.owner],foes=side.units.concat(side.buildings)
      const v=foes.find(x=>x.id===m.target&&!x.dead&&!x.cargo)
      if(!v&&!m.weapon)return false
      if(v){m.X=v.x;m.Y=v.y}
      if(this.step<m.due)return true
      if(v)this.damage(v,m.damage,m)
      if(m.weapon)splash(this,m,{x:m.X,y:m.Y,air:m.targetAir},v,m.weapon)
      else if(m.aoe)for(const x of foes)if(!x.cargo&&x!==v&&x.air===v.air&&near(x,v,m.aoe))this.damage(x,m.damage*.58,m)
      return false
    })
  }
  act(s: Side, foes, active) {
    const t = this.time
    if(this.ops)microStep(this,s,foes)
    const manual=!s.bot&&!this.opt.priorOrders
    for (let u of s.buildings.concat(s.units)) {
      if (u.dead || u.cargo || (u.building && (!u.done || (!['gun','base','turret','spore','battery'].includes(u.kind)))))
        continue
      if(u.expires<=t){u.dead=true;continue}
      if(u.stun>t||u.builder||u.mining)continue
      if(u.kind==='battery'&&u.done&&s.powered(u)&&u.energy>.3){
        let v=s.units.find(v=>v.shield<v.maxShield&&near(v,u,6))
        if(v){v.shield=Math.min(v.maxShield,v.shield+4);u.energy-=2}
        continue
      }
      let d=weapon(s,u)
      if(!d)continue
      u.energy=Math.min(200,(u.energy||0)+.07875)
      let spd=(d.speed||0)*.1*(u.boost>t?1.65:u.stim>t?1.5:1)*(u.slow>t?.3:1)
      if(u.order==='stop')continue
      if(u.kind==='mite'&&s.levels.speed)spd=.658
      if(u.kind==='bomb'&&s.levels.hooks||u.kind==='needle'&&s.levels.muscle||u.kind==='shell'&&s.levels.roachSpeed)spd*=1.3
      if(u.mode&&u.kind!=='jet'||u.buried&&!(s.levels.tunnel&&u.kind==='shell'))spd=0
      if(u.buried){u.hp=Math.min(u.max,u.hp+(s.levels.tunnel?.7:.1));if(u.dest&&spd)this.path(u,u.dest,spd);continue}
      if(s.levels[{banshee:'rotors',prism:'gravity',observer:'boosters',void:'flux',ultra:'synthesis'}[u.kind]])spd*=1.35
      if(['cap','transportCap','overseer'].includes(u.kind)&&s.levels.sacs)spd*=u.kind==='overseer'?1.5:3
      if(this.ops&&s.race==='Z'&&!u.air&&!u.building&&u.kind!=='worker'&&covered(this,u))
        spd*=u.kind==='queen'?2.7:1.3
      if(u.locked&&u.locked.until>t&&u.locked.at<=t){
        const v=foes.find(v=>v.id===u.locked.id&&near(v,u,15))
        if(v){this.damage(v,s.levels.mag&&v.r>.6?40:20,u);u.locked.at=t+.71}
        else u.locked=null
      }
      if(u.sniping&&u.sniping.at<=t){
        const v=foes.find(v=>v.id===u.sniping.id)
        if(v&&u.damageAt<u.sniping.start)this.damage(v,130+(['templar','sentry','ghost','infestor'].includes(v.kind)?40:0),u)
        u.sniping=null
      }
      const hunting=this.strategic&&u.scout&&s.bot&&skirmish(this,s,u,foes)
      if(u.scout&&!hunting||u.order==='mine'){
        if(!u.dest){u.scout=false;u.order='hold';continue}
        if(this.path(u,u.dest,spd)){
          if(u.scout&&!u.ret){u.ret=true;u.dest=s.home}
          else {u.scout=false;u.order='hold';if(u.kind==='worker'&&s.bases.length){u.mining=true;u.site=u.dest.site??s.home.site;u.group=0}u.dest=null}
        }
        continue
      }
      if(u.kind==='lift'&&u.energy>.3){
        let v=this.strategic?s.army.filter(v=>biological(v)&&v.hp<v.max&&near(u,v,5))
          .sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]:s.army.find(v=>!v.air&&v.hp<v.max&&near(u,v,5))
        if(v){v.hp=Math.min(v.max,v.hp+1.26);u.energy-=.3}
      }
      if(this.ops&&s.bot&&u.kind==='queen'&&!u.expedition&&!u.guard&&s.bases.length){
        const home=s.bases.reduce((a,b)=>dist(u,a)<dist(u,b)?a:b)
        if(dist(u,home)>(u.creepDuty?22:12)&&u.order!=='move')this.assign([u],'move',home)
      }
      if (u.order === 'drop') {
        if (this.path(u, u.dest, spd) || near(u, u.dest, 6)) {
          for (let v of u.carry) {
            v.x = u.x + s.direction*s.rand()
            v.y = u.y + s.direction*s.rand()
            v.cargo = 0
            v.order = 'raid'
            v.dest = u.dest
            v.lane = -1
          }
          this.note(s.id, '空投落地 · 矿区侦察已更新')
          u.carry = null
          u.order = 'back'
          u.dest = s.home
        }
        continue
      }
      if (s.race === 'P' && !u.building && u.damageAt + 8 < t)
        u.shield = Math.min(u.maxShield, u.shield + 0.34)
      let target = null,
        best = 1e4,
        reach = d.range
      const obstacle=u.order==='attack'&&u.dest?.id<0
      if(obstacle&&!this.rocks.some(b=>b.id===u.dest.id)){
        u.dest=null;u.order='hold';u.nav=null
      }
      if (d.atk&&!obstacle)
        for (let v of foes) {
          if (
            v.dead ||hunting&&v.building||
            (v.air && !d.aa)||(!v.air&&d.onlyAir&&v.kind!=='spire') ||
            Math.abs(u.x - v.x) > 14 ||
            Math.abs(u.y - v.y) > 14
          )
            continue
          let gap = dist(u, v) - v.r - u.r
          if (gap > reach + (u.building ? 0 : 5.5)) continue
          if(this.ops&&s.bot&&u.kind==='queen'&&!u.expedition&&gap>reach&&!rooted(s,v))continue
          if (!u.air && !v.air && reach <= 2 && this.blocked((u.x + v.x) * 0.5, (u.y + v.y) * 0.5)) continue
          let priority =
            gap +
            (v.building ? 3 : 0) +
            (gap > reach ? 8 : 0) -
            (u.target === v.id ? 20 : 0) -
            (u.order === 'raid' && v.kind === 'worker' ? 8 : 0)
          if(!this.oldCombat){
            // Explicit focus and mineral-line raids override automatic target selection.
            // Prefer reachable combatants, retain a target between shots and retaliate
            // only against attackers in the normal visible, attackable candidate set.
            // Engage in-range enemies before pursuing another target past them.
            priority=gap+(v.building?18:0)+(gap>reach?32:0)
            if(this.strategic&&v.building){
              const armed=v.done&&(v.kind==='gun'||v.stage==='planet'||u.air&&['spore','turret'].includes(v.kind))
              priority+=armed?-18:12
            }
            if(u.aggro===v.id)priority-=.35
            if(u.attacker===v.id&&u.retaliateUntil>t)priority-=2
            if(u.order==='raid'&&v.kind==='worker')priority-=manual?100:12
            // Only rank visible, attackable units in the local acquisition radius.
            if(manual&&u.order==='focus'&&!v.building&&v.paid)
              priority-=100*(1+v.paid[0]+3*v.paid[1])
            if(u.target===v.id)priority-=80
          }
          if (priority < best) {
            target = v
            best = priority
          }
        }
      if(obstacle&&(!d.atk||d.onlyAir)){u.dest=null;u.order='hold';continue}
      if(!target&&d.atk&&!d.onlyAir&&!u.building&&u.order==='attack'&&u.dest){
        const rock=this.rocks.find(b=>near(b,u,reach+b.r+u.r+1)&&near(b,u.dest,b.r+3))
        if(rock){
          if(u.cd>t)continue
          u.angle=Math.atan2(rock.y-u.y,rock.x-u.x)
          u.cd=t+d.reload;rock.hp-=d.atk*(d.hits||1)
          this.shots.push({x:u.x,y:u.y,X:rock.x,Y:rock.y,kind:u.kind,t:this.step,owner:s.id})
          if(rock.hp<=0){this.rocks.splice(this.rocks.indexOf(rock),1);this.epoch++}
          continue
        }
      }
      if(!this.oldCombat)u.aggro=target?.id||0
      let gap = target ? dist(u, target) - target.r - u.r : 100
      const firing=target&&gap<=reach&&u.cd<=t+.00001&&!['back','move'].includes(u.order)
      if(firing){
        const period=d.reload/(u.stim>t?1.5:1)
        u.cd=(u.cd>t-.10001?u.cd:t)+period
        this.activity(u)
        u.angle=Math.atan2(target.y-u.y,target.x-u.x)
        if(u.kind==='armor'&&s.levels.shells&&!target.building&&target.r<1)target.slow=t+1
        if(u.kind==='brood'&&!target.air){
          const child=s.spawn('broodling',target);child.expires=t+4;child.x=target.x;child.y=target.y
        }
        let damage=hit(s,u,target,d)
        if(u.air&&this.zones.some(z=>z.type==='shroud'&&z.owner===target.owner&&near(z,target,z.r)))damage*=.5
        if(['ray','shell','heavy','tank','mine','ravager','tempest'].includes(u.kind)){
          const ticks=u.kind==='mine'?11:Math.max(1,Math.ceil(dist(target,u)/2.2))
          this.missiles.push({sourceId:u.id,seenAtLaunch:this.strategic&&this.sides[1-u.owner].visible.has(u.id),kind:u.kind,x:u.x,y:u.y,X:target.x,Y:target.y,target:target.id,owner:u.owner,damage,aoe:d.aoe,...(this.ops&&d.aoe?{weapon:d,targetAir:!!target.air}:{}),t:this.step,due:this.step+ticks})
        }else{
        this.damage(target,damage,u)
        if(this.ops&&d.aoe)splash(this,u,target,target,d)
        else if (d.aoe)
          for (let v of foes)
            if (v !== target && v.air === target.air && near(v, target, d.aoe))
              this.damage(v, damage * 0.58, u)
        if (u.kind === 'bomb') u.dead = true
        this.shots.push({ x: u.x, y: u.y, kind:u.kind,X: target.x, Y: target.y, t: this.step, owner: s.id })
        }
      }
      if (u.building) continue
      if(manual&&u.order==='hold'&&u.anchored)continue
      // A destination behind the firing line means retreat. Fire in range,
      // spend weapon cooldown moving to the clicked point, never chase back.
      // Decide once per command. Crossing a short forward waypoint while
      // pursuing a target must not reverse the original attack direction.
      if(u.order==='attack'&&u.attackIntent==='pending'&&u.dest&&target){
        const dot=(u.dest.x-u.x)*(target.x-u.x)+(u.dest.y-u.y)*(target.y-u.y)
        u.attackIntent=dot<0?'retreat':'advance'
      }
      const retreat=u.order==='attack'&&u.attackIntent==='retreat'
      if (retreat&&firing)continue
      if(this.ops&&retreat&&target&&reach>=3&&gap<=reach&&!(u.kiteUntil>this.step))continue
      if ((u.order === 'back' || u.order === 'move'||retreat)&&u.dest) {
        if(manual&&dist(u,u.dest)<2.35){
          const x=u.x,y=u.y
          this.move(u,u.dest,spd)
          if((x!==u.x||y!==u.y)&&dist(u,u.dest)>.05)continue
        }
        if (this.path(u, u.dest, spd)) {
          if(manual)u.anchored=true
          u.order = 'hold'
          u.dest = null
        }
        continue
      }
      if (target) {
        if (u.order === 'kite' && (!this.ops||u.kiteUntil>this.step) && u.cd > t + 0.15 && gap < reach - 0.3 && reach > 3)
          this.move(u, { x: 2 * u.x - target.x, y: 2 * u.y - target.y }, spd)
        else if (gap > reach - 0.1) {
          if (u.order === 'hold' && gap > reach + 1.3 && u.anchored) continue
          if (u.order === 'flank' && gap > 3) {
            let a = u.id % 2 ? 1 : -1
            this.move(
              u,
              { x: target.x + a * (u.y - target.y) * 0.72, y: target.y - a * (u.x - target.x) * 0.72 },
              spd,
            )
          } else this.move(u, target, spd)
        }
      } else if (u.dest && u.order !== 'hold') {
        if (this.path(u, u.dest, spd*(u.pace??1))) {
          u.dest = null
          u.order = 'hold'
        }
      }
    }
  }
  // Alternate within each pair of frames, varying the leading seat so that
  // fixed cooldowns and commands on whole seconds cannot always go first.
  initiative(){
    if(!this.modern)return this.step%2
    const block=Math.floor(this.step/2)
    const phase=Math.imul(this.opt.seed^block,0x9e3779b1)>>>31
    return (this.step&1)^phase
  }
  separate(first=0) {
    const grid = new Map<number, any[]>()
    for (let s of first?[this.sides[1],this.sides[0]]:this.sides)
      for (let u of s.units) {
        if (u.dead || u.cargo || u.mining || u.builder) continue
        let key = Math.floor(u.x / 3) + Math.floor(u.y / 3) * 100 + (u.air ? 10000 : 0)
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            let cell = grid.get(key + j * 100 + i)
            if (!cell) continue
            for (let v of cell) {
              let dx = u.x - v.x,
                dy = u.y - v.y,
                d = dx * dx + dy * dy,
                w = v.r + u.r
              if (d >= w * w) continue
              let a = (w / Math.sqrt(d || 0.01) - 1) * 0.49
              const pad=u.air?this.margin:0
              if (!d) dx = 0.05*s.direction
              if (u.air || (this.opt.map==null?!blocked(u.x+dx*a,u.y+dy*a):pass(this,u,u.x+dx*a,u.y+dy*a))) {
                u.x = clamp(u.x + dx * a, 1-pad, 179+pad)
                u.y = clamp(u.y + dy * a, 1-pad, 115+pad)
              }
              if (v.air || (this.opt.map==null?!blocked(v.x-dx*a,v.y-dy*a):pass(this,v,v.x-dx*a,v.y-dy*a))) {
                v.x = clamp(v.x - dx * a, 1-pad, 179+pad)
                v.y = clamp(v.y - dy * a, 1-pad, 115+pad)
              }
            }
          }
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key).push(u)
      }
  }
  frontsAt(active){
    const was=this.fighting
    for(const p of active){
      let f=this.fronts.find(f=>near(f,p,17))
      if(!f){
        let site=[...this.sites].sort((a,b)=>dist(a,p)-dist(b,p))[0]
        f={x:p.x,y:p.y,id:this.uid++,site:dist(site,p)<15?site.id:null,name:dist(site,p)<15?site.name:'中场',last:this.step}
        this.fronts.push(f);this.battles.push(this.step)
        this.note(0,f.name+' · 交战',true);this.firstContact ||=this.time
      }
      f.last=this.step
    }
    this.fronts=this.fronts.filter(f=>this.step-f.last<50)
    if(!was&&this.fighting){this.camera=this.fronts[0].id;this.decision=null;this.skillAt=this.step}
    if(this.fighting&&this.camera!=='macro'&&!this.front)this.camera=this.fronts[0].id
    if(was&&!this.fighting){
      this.camera=null;this.note(0,'交战结束 · 全局暂停')
      this.me.free={worker:this.step,cap:this.step}
    }
  }
  tacticalAI() {
    let a = this.ai,
      r = a.rand
    if (this.step < this.nextAI) return
    this.nextAI = this.step + 15 + Math.floor(clamp(6000 - a.mmr, 0, 6000) / 220)
    const foes = this.view(a).filter((o) => !o.scout||this.strategic&&o.kind!=='worker')
    for(const u of a.army){
      if(this.strategic&&u.mode&&u.kind==='liberator'&&!foes.some(v=>!v.air&&near(v,u,11)))cast(this,a,[u],'zone',u)
      if(!u.mode||!['tank','mine','lurker'].includes(u.kind))continue
      if(!foes.some(v=>near(v,u,15))&&u.dest){
        const {dest,order}=u
        if(cast(this,a,[u],u.kind==='tank'?'siege':u.kind==='mine'?'mine':'burrow',u))this.assign([u],order,dest)
      }
    }
    if(this.strategic&&a.race==='T')support(this,a,foes)
    const conflicts=[]
    for(let v of foes)if(a.army.some(u=>near(u,v,14))&&!conflicts.some(f=>near(f,v,17)))conflicts.push(v)
    for (const f of conflicts
      .sort((x, y) => dist(x, a.home) - dist(y, a.home))
      .slice(0, slots(a.mmr))) {
      const target = foes
        .filter((o) => near(o, f, 22))
        .sort((x, y) => Number(x.building) - Number(y.building) || x.hp - y.hp)
      const army = a.army.filter((u) => !(u.withdraw>this.time)&&near(u, f, 21) && u.order !== 'drop' && u.kind !== 'lift'&&(!this.ops||!['cap','transportCap'].includes(u.kind)))
      if (!army.length || !target.length || r() > clamp(a.mmr / 5600, 0.18, 1)) continue
      const local = target.filter((o) => !o.building && o.kind!=='worker')
      if(this.ops&&disengage(this,a,army,target,f))continue
      if (!this.ops&&sum(local, (u) => u.hp) > sum(army, (u) => u.hp) * 1.9 && !near(f, a.home, 30))
        this.assign(army.filter(u=>!u.guard&&(!this.ops||u.kind!=='queen')), 'back', a.home)
      else {
        for (const u of army) {
          if(this.strategic&&u.fireMission>this.time)continue
          if(this.strategic)areaCast(this,a,u,target)
          if(this.strategic&&u.clearUntil>this.time)continue
          if(this.formation&&u.kind==='bomb'){
            const infantry=target.filter(v=>['rifle','ghost','armor','worker'].includes(v.kind)&&near(v,u,7))
            const score=v=>infantry.reduce((n,w)=>n+(near(v,w,2.5)?w.kind==='armor'?1:2:0),0)-dist(u,v)*.6
            const cluster=infantry.sort((a,b)=>score(b)-score(a))[0]
            if(cluster){u.target=cluster.id;u.order='push';continue}
          }
          const enemy = target.find((x) => !x.air || D[u.kind].aa)
          if (!enemy||this.ops&&u.kind==='queen'&&u.order==='move'&&!u.expedition) continue
          if (u.kind==='ray'&&u.hp<u.max*.5)cast(this,a,[u],'blink',{x:u.x-4*(this.modern?a.direction:-1),y:u.y+3*(this.modern?a.direction:-1)})
          if (['mine','lurker'].includes(u.kind)&&!u.mode&&dist(u,enemy)<8)cast(this,a,[u],u.kind==='mine'?'mine':'burrow',u)
          if (u.kind==='tank'&&!u.mode&&dist(u,enemy)<12)cast(this,a,[u],'siege',u)
          if (['rifle','armor'].includes(u.kind)&&u.hp>u.max*.6)cast(this,a,[u],'stim',u)
          if (u.kind==='blade'&&dist(u,enemy)<7)cast(this,a,[u],'charge',enemy)
          if(this.modern&&this.opt.map===1&&this.me.race==='P'&&u.kind==='queen'&&u.energy>=50){
            const wounded=army.find(v=>v.max-v.hp>=50&&near(v,u,7))
            if(wounded)cast(this,a,[u],'heal',wounded)
          }
          if(!this.strategic&&u.kind==='infestor')cast(this,a,[u],'fungal',enemy)
          if(!this.strategic&&u.kind==='templar')cast(this,a,[u],'storm',enemy)
          if(u.kind==='banshee')cast(this,a,[u],'cloak',u)
          if (u.kind==='oracle')cast(this,a,[u],'trap',u)
          u.order = D[u.kind].range > 4 && local.length ? 'kite' : u.order === 'raid' ? 'raid' : 'push'
          if(!this.strategic||!enemy.building||['gun','spore','turret','tumor'].includes(enemy.kind))u.target = enemy.id
        }
      }
    }
  }
  classicSeconds=0
  surrenderCheck() {
    const a = this.ai,
      p = this.me
    const low = a.strength < 0.4 * p.strength && sum(a.income, (x) => x) < 0.5 * sum(p.income, (x) => x)
    this.weak = low ? (this.weak||this.step) : 0
    if(this.opt.classic)this.weak=low?(this.classicSeconds+=1):(this.classicSeconds=0)
    if (!low) {
      this.declined = false
      this.offered = false
    }
    if ((this.opt.classic?this.weak>=30:low&&this.step-this.weak>300) && !this.declined) this.offered = true
  }
  finish(w, why) {
    if (this.end !== -1) return
    this.end = w
    this.why = why
    this.delta = w===2?0:elo(this.opt.n, this.opt.mmr, this.ai.mmr, w === 0)
  }
  tick() {
    if(this.me.id)return this.as(0,()=>this.simulate())
    this.simulate()
  }
  manageBot(){
    if(this.ops)watchRoutes(this,this.ai)
    this.strategy()
    if(this.strategic)clearEdge(this,this.ai)
    if(this.ops)regroup(this,this.ai)
    if(this.strategic)production(this,this.ai)
    if(this.opt.map!=null)recover(this,this.ai)
    if(this.step%50===0)this.ai.auto()
    if(this.opt.map!=null&&this.ai.mmr>=6000&&this.ai.pop<200&&this.ai.m+this.ai.g>750){
      if(this.ai.g>520)this.ai.gasPaused=true
      if(this.ai.m>300)this.ai.investSurplus()
    }
  }
  simulate() {
    if (this.end !== -1) return
    this.step++
    if(this.opt.peer)this.as(1,()=>this.runActions())
    if(!this.oldCombat)this.runActions()
    this.sides.forEach((s) => s.tick())
    if(this.ops&&this.step%10===0)for(const s of this.sides)grow(s)
    if (this.step % 3 === 0) this.look()
    if(!this.opt.peer&&!this.training&&this.step%10===0){
      this.manageBot()
      if(this.opt.sparring)this.as(1,()=>this.manageBot())
    }
    this.resolveMissiles();effects(this);if(!this.opt.peer&&!this.training){
      this.tacticalAI()
      if(this.opt.sparring&&this.step>=this.rivalClock.nextAI)this.as(1,()=>this.tacticalAI())
    }
    if(this.opt.assist)assist(this)
    if(this.opt.peer?.assist)this.as(1,()=>assist(this))
    const contacts = []
    let foes = this.sides.map((s) =>
      this.sides[1 - s.id].buildings
        .concat(this.sides[1 - s.id].units)
        .filter((o) => s.visible.has(o.id) && !o.cargo),
    )
    const first = this.initiative()
    this.act(this.sides[first], foes[first], contacts)
    this.act(this.sides[1 - first], foes[1 - first], contacts)
    if (contacts.length || this.step % 2 === 0) this.separate(this.modern?first:0)
    for (let s of this.sides) {
      s.units = s.units.filter((u) => !u.dead)
      s.buildings = s.buildings.filter((b) => !b.dead)
      if (!this.modern&&!s.buildings.length) this.finish(1 - s.id, '建筑全灭')
    }
    if(this.modern){
      const [a,b]=this.sides
      const alive=s=>s.buildings.some(b=>b.kind!=='tumor')
      if(!alive(a)||!alive(b))
        this.finish(alive(a)?0:alive(b)?1:2,'建筑全灭')
    }
    this.shots = this.shots.filter((x) => this.step - x.t < 7)
    this.frontsAt(contacts)
    if(this.opt.peer)this.as(1,()=>this.frontsAt(contacts))
    this.checkpoint=this.training?.update(this)??false
    if (this.legacy&&!this.training&&!this.fighting && this.step % 50 === 0 && !this.decision) this.decision = this.me.event()
    if(!this.opt.sparring)this.me.service()
    if(this.opt.peer)this.as(1,()=>this.me.service())
    if (this.step % 100 === 0)
      this.history.push(this.sides.map((s) => [s.workers, s.strength, s.bases.length, s.report.paid]))
    if(!this.opt.sparring&&!this.opt.peer&&!this.training&&(!this.opt.classic||this.step%10===0))this.surrenderCheck()
    if(this.step>=12000&&this.end===-1){
      let a=this.me.score.total,b=this.ai.score.total
      this.finish(a===b?2:a>b?0:1,'20 分钟兵力结算 · '+a+' 比 '+b)
    }
  }
}
