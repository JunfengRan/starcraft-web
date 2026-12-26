import {Game,sites} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
const options={race:'T',enemy:'P',mmr:2500,bot:6000,style:1,n:1,seed:123,peer:{n:2,style:2,assist:false,workers:false}}
for(let map=0;map<3;map++)for(const reverse of [false,true]){
 const g=new Game({...options,map,reverse})
 const s=g.me,p=g.ai
 const place=(s,k)=>{
   s.m=s.g=5000
   assert(s.order(k),k+' '+s.reason(k));let b=s.buildings.at(-1);b.done=true;s.release(b);return b
 }
 const cap=place(s,'cap');place(s,'gate');place(s,'cap')
 for(const k of ['cap','gate','core'])place(p,k)
 const f=(x,y)=>reverse?{x:180-x,y:116-y}:{x,y}
 const u=s.spawn('rifle',s.home),dest=p.home
 Object.assign(u,f(22,93))
 const walk=(u,q,n)=>{for(let i=0;i<n;i++){g.step++;if(g.path(u,q,.32))break}}
 walk(u,dest,100);assert(Math.abs(u.x-90)>61,'wall')
 assert(g.command('depot',{ids:[cap.id]}))
 walk(u,dest,950);assert(Math.abs(u.x-dest.x)<9,JSON.stringify([map,reverse,u.x,u.y]))
 const tank=s.spawn('tank');Object.assign(tank,f(22,90))
 walk(tank,f(35,90),110);assert(Math.abs(tank.x-f(35,90).x)<3,'medium unit through lowered depot')
 const rock=g.rocks[0]
 Object.assign(u,{x:rock.x-rock.r-2,y:rock.y,order:'attack',dest:{x:rock.x,y:rock.y}})
 for(let i=0;i<800&&rock.hp>0;i++){g.step++;g.act(s,[],[])}
 assert(!g.rocks.includes(rock),'destroyable route')
 const scout=s.spawn('reaper');Object.assign(scout,f(19,85))
 walk(scout,f(19,75),40);assert(Math.abs(scout.y-f(19,75).y)<3)
 const b=p.spawn('blade');Object.assign(b,f(52,75))
 Object.assign(u,f(47,75))
 g.look();assert(!p.visible.has(u.id));b.air=true;g.look();assert(p.visible.has(u.id))
 const q=f(15,102)
 assert(g.command('buy',{k:'cap',point:q}));s.service();assert(s.buildings.some(b=>b.x===q.x&&b.y===q.y))
}
console.log('Three maps, both spawns, wall, depot, cliff, vision and placement passed')
// Use normal player commands, starting from the main rather than inside weapon range.
for(let map=0;map<3;map++)for(const reverse of [false,true]){
 const g=new Game({...options,map,reverse})
 for(const rock of [...g.rocks]){
   const u=g.me.spawn('rifle',g.me.home)
   const point={x:rock.x,y:rock.y}
   assert(g.command('order',{k:reverse?'focus':'attack',members:[u.id],point}))
   for(let i=0;i<1600&&g.rocks.includes(rock);i++){g.step++;g.act(g.me,[],[])}
   assert(!g.rocks.includes(rock),JSON.stringify({map,reverse,x:u.x,y:u.y,rock}))
   const dest={x:rock.x+(reverse?-7:7),y:rock.y}
   g.command('order',{k:'move',members:[u.id],point:dest})
   for(let i=0;i<100;i++){g.step++;g.act(g.me,[],[])}
   assert(Math.abs(u.x-dest.x)<3)
 }
}
console.log('Rock targeting from both main bases and passage after destruction passed')
// The uphill boundary applies to both seats, including the source of enemy effects.
for(const map of [0,1,2])for(const reverse of [false,true]){
 const g=new Game({...options,map,reverse})
 const s=g.me,mirror=(x,y)=>reverse?{x:180-x,y:116-y}:{x,y}
 const below=Object.assign(s.spawn('rifle'),mirror(54,78))
 const above=Object.assign(g.ai.spawn('blade'),mirror(49,78))
 const visible=()=>{
   g.look()
   assert(g.ai.visible.has(below.id))
   assert.equal(g.groundVisible(s,above,[below]),s.visible.has(above.id))
   return s.visible.has(above.id)
 }
 assert(!visible())
 below.air=true;assert(visible())
 below.air=false;assert(!visible())
 g.zones.push({...mirror(49,78),owner:s.id,type:'scan',r:13,until:1})
 assert(visible());g.step=10;assert(!visible())
}
