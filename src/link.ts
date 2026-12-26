import {Game,elo} from './engine'
import {validate,tape,VERSION} from './replay'
const protocol='outpost-3d.6'
type Entry=[number,string,any,number]
const encode=o=>btoa(JSON.stringify(o))
function check(p){
 if(!p||!['P','T','Z'].includes(p.race)||![0,1,2,3].includes(p.style)||!Number.isSafeInteger(p.n)||p.n<1||
  !Number.isFinite(p.mmr)||typeof p.assist!=='boolean'||typeof p.workers!=='boolean')throw Error('玩家参数不兼容')
 return {race:p.race,style:p.style,mmr:p.mmr,n:p.n,assist:p.assist,workers:p.workers}
}
export function settings(host,guest,map,seed){
 const a=check(host),b=check(guest)
 if(![0,1,2].includes(map)||!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('地图或种子不兼容')
 return {...a,map,seed,enemy:b.race,bot:b.mmr,peer:{n:b.n,style:b.style,workers:b.workers,assist:b.assist}}
}
export function allowed(game:Game,seat,code,p){
 if(!['liftOff','fly','land','depot','swap','workers','open','switch','buy','minus','ability','rally','scout','pull','merge','split','order','skill','quit'].includes(code))return false
 try{
   validate({opt:{...game.opt,route:game.pick},stamp:1,steps:0,version:VERSION,commands:[[0,code,p,seat]],battles:[],summary:[0]})
   if(p.point&&(typeof p.point!=='object'||p.point.x<0||p.point.y<0))return false
   return true
 }catch{return false}
}
export class Match{
 g:Game
 sequence=0
 accepted=0
 incoming:any[]=[]
 log:Entry[]=[]
 cursor=0
 constructor(public opt:any,public seat:number){
   this.g=new Game(opt);this.g.seat(seat)
 }
 add(id,seq,c,p){
   if(!Number.isSafeInteger(seq)||seq<1||!allowed(this.g,id,c,p))return false
   if(id===1&&seq<=this.accepted)return false
   if(id===1)this.accepted=seq
   this.incoming.push({id,seq,c,p})
   return true
 }
 advance(until:number){
   while(this.g.step<until&&this.g.end<0){
     if(!this.seat){
       for(const {id,c,p} of this.incoming.sort((a,b)=>a.id-b.id||a.seq-b.seq)){
         if(this.g.as(id,()=>this.g.command(c,p)))this.log.push([this.g.step,c,p,id])
       }
       this.incoming=[]
     }else{
       while(this.cursor<this.log.length&&this.log[this.cursor][0]===this.g.step){
         const [,c,p,id]=this.log[this.cursor++]
         if(!this.g.as(id,()=>this.g.command(c,p)))throw Error('双方指令不一致')
       }
     }
     this.g.tick()
   }
 }
 receive(from,entries,step){
   if(!Number.isInteger(step)||step<0||step>12000||!Number.isInteger(from)||from<0||from>this.log.length||!Array.isArray(entries))throw Error('同步序号错误')
   const append=entries.slice(this.log.length-from)
   for(const row of append){
     const [tick,c,p,id]=row
     if(![0,1].includes(id)||!Number.isInteger(tick)||tick<0||tick>step||tick<(this.log.at(-1)?.[0]||0)||!allowed(this.g,id,c,p))throw Error('指令错误')
     this.log.push(row)
   }
   if(append.length&&append[0][0]<this.g.step){
     this.g=new Game(this.opt);this.g.seat(1);this.cursor=0
   }
   this.advance(step)
   // A surrender is recorded on the terminal tick, before tick() can increment.
   if(this.g.step===step&&this.log[this.cursor]?.[0]===step)this.advance(step+1)
 }
 score(){
   const g=this.g
   g.delta=g.end===2?0:elo(this.seat?g.opt.peer.n:g.opt.n,g.me.mmr,g.ai.mmr,g.end===this.seat)
 }
}
export class Link{
 pc:RTCPeerConnection
 channel:RTCDataChannel
 match:Match
 seat=0
 seed=crypto.getRandomValues(new Uint32Array(1))[0]
 opt:any
 remote:any
 timer:any
 started=0
 heard=0
 last=0
 sent=0
 synced=false
 closed=false
 constructor(public local:any,public map:number,public hooks:any){}
 get offline(){return !!this.match&&(this.channel?.readyState!=='open'||performance.now()-this.heard>1900)}
 stop(){
   this.closed=true;clearInterval(this.timer);this.pc?.close()
 }
 fail(reason){
   if(this.closed)return
   this.stop();this.hooks.fail(reason)
 }
 send(x){
   if(this.channel?.readyState==='open')this.channel.send(JSON.stringify(x))
 }
 command(c,p){
   const m=this.match
   if(!m||this.offline||m.g.end>=0||!allowed(m.g,this.seat,c,p))return false
   const seq=++m.sequence
   if(!this.seat)return m.add(0,seq,c,p)
   this.send({input:[seq,c,p]});return true
 }
 async signal(text='',stun=true){
   const msg=text?JSON.parse(atob(text.trim())):null
   if(msg&&msg.protocol!==protocol)throw Error('请双方打开相同版本的游戏')
   if(msg?.sdp?.type==='answer'){
     if(!this.pc||this.seat||msg.seed!==this.seed)throw Error('应答不属于此邀请')
     this.opt=settings(this.local,msg.local,this.map,this.seed)
     if(this.match&&JSON.stringify(this.opt)!==JSON.stringify(this.match.opt))throw Error('重连参数不同')
     await this.pc.setRemoteDescription(msg.sdp)
     return ''
   }
   if(msg&&msg.sdp?.type!=='offer')throw Error('邀请格式错误')
   if(this.match&&(this.seat!==Number(!!msg)||msg&&this.seed!==msg.seed))throw Error('请按原身份重连')
   this.seat=Number(!!msg)
   if(msg){
     const opt=settings(msg.local,this.local,msg.map,msg.seed)
     if(this.match&&JSON.stringify(opt)!==JSON.stringify(this.match.opt))throw Error('重连参数不同')
     this.map=msg.map;this.seed=msg.seed;this.opt=opt
   }
   this.pc?.close()
   const pc=this.pc=new RTCPeerConnection({iceServers:stun?[{urls:'stun:stun.l.google.com:19302'}]:[]})
   if(msg){
     pc.ondatachannel=e=>this.wire(e.channel)
     await pc.setRemoteDescription(msg.sdp)
     await pc.setLocalDescription(await pc.createAnswer())
   }else{
     this.wire(pc.createDataChannel(protocol,{ordered:true}))
     await pc.setLocalDescription(await pc.createOffer())
   }
   if(pc.iceGatheringState!=='complete')await new Promise<void>(resolve=>{
     const timeout=setTimeout(resolve,4500)
     pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timeout);resolve()}}
   })
   if(!pc.localDescription?.sdp.includes('a=candidate:'))throw Error('无直连地址，请检查网络')
   return encode({protocol,map:this.map,seed:this.seed,local:this.local,sdp:pc.localDescription.toJSON()})
 }
 wire(dc){
   this.channel=dc
   dc.onopen=()=>{
     if(this.closed||this.channel!==dc)return
     this.send({ready:this.opt,offset:this.match?.log.length||0})
   }
   dc.onmessage=e=>{
     if(this.closed||this.channel!==dc)return
     try{
       if(e.data.length>128000)throw Error()
       const packet=JSON.parse(e.data)
       if(packet.ready){
         if(JSON.stringify(packet.ready)!==JSON.stringify(this.opt))throw Error()
         if(!this.match){
           this.match=new Match(this.opt,this.seat)
           this.started=performance.now()
           this.timer=setInterval(()=>this.pump(),50)
         }
         if(!this.seat){
           if(!Number.isSafeInteger(packet.offset)||packet.offset<0||packet.offset>this.match.log.length)throw Error()
           this.sent=packet.offset
         }
         this.heard=performance.now()
         this.hooks.play(this.match.g)
         return
       }
       if(!this.match)return
       this.heard=performance.now()
       const m=this.match
       if(!this.seat&&packet.alive){
         if(!Number.isSafeInteger(packet.offset)||packet.offset<0||packet.offset>m.log.length)throw Error()
         this.sent=Math.max(this.sent,packet.offset)
       }
       if(!this.seat&&packet.input){
         const [seq,c,p]=packet.input
         if(m.incoming.length<100)m.add(1,seq,c,p)
       }
       if(this.seat&&packet.frame){
         const [from,rows,t]=packet.frame
         m.receive(from,rows,t)
         this.started=this.heard-100*t
         this.hooks.refresh(m.g)
       }
       if(packet.result){
         if(m.g.end<0||JSON.stringify(packet.result)!==JSON.stringify(tape(m.g).summary))return this.fail('终局校验不一致')
         if(!this.seat)this.send({confirm:true})
         else {this.send({result:packet.result});return}
         this.complete()
       }
       if(this.seat&&packet.confirm&&m.g.end>=0)this.complete()
     }catch{this.fail('同步校验失败')}
   }
 }
 complete(){
   if(this.synced)return
   this.synced=true;clearInterval(this.timer)
   this.match.score();this.hooks.finish(this.match.g)
   setTimeout(()=>this.stop(),2500)
 }
 pump(){
   const now=performance.now(),m=this.match
   if(this.closed||this.synced)return
   if(now-this.heard>30000)return this.fail('失联超过 30 秒')
   if(now-this.last<90)return
   this.last=now
   if(!this.seat||this.offline){
     m.advance(Math.min(12000,Math.floor((now-this.started)/100)))
     this.hooks.refresh(m.g)
   }
   if(!this.seat){
     this.send({frame:[this.sent,m.log.slice(this.sent),m.g.step]})
     // Keep resending the unacknowledged tail across a network interruption.
     if(m.g.end>=0)this.send({result:tape(m.g).summary})
   }else this.send({alive:true,offset:m.log.length})
 }
}
