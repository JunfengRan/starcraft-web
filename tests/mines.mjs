import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import {Game} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
const {buildSync}=createRequire(import.meta.url)('esbuild')
writeFileSync('dist/surface.mjs',buildSync({stdin:{contents:"export * from './src/terrain';export * from './src/relief'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false}).outputFiles[0].contents)
const {ground,altitude,elevation,problem}=await import('../dist/surface.mjs')
let samples=0,trips=0
for(let map=0;map<3;map++){
 const opts={map,race:'T',enemy:'T',style:1,n:1,mmr:2500,bot:2500,seed:23,peer:{n:1,style:2,workers:true}}
 const g=new Game(opts)
 for(const site of g.sites){
   const {x,y,id}=site,sign=id<7?1:-1
   const h=elevation(x,y,map),z=altitude(map,x,y)
   for(let i=-9.875;i<=7;i+=.25)for(let j=-9.875;j<=10;j+=.25){
     const X=x+sign*i,Y=y+sign*j
     const msg=[map,id,X,Y].join('/')
     assert.equal(ground(map,X,Y),0,msg+' obstacle')
     assert.equal(elevation(X,Y,map),h,msg+' vision')
     assert.equal(altitude(map,X,Y),z,msg+' height')
     samples++
   }
   const s=g.sides[Number(id>=7)]
   if(id%7)assert.equal(problem(s,'base',site),'')
   for(const d of [-8,8])assert.equal(problem(s,'gas',{x,y:y+d}),'')
 }
 for(const s of g.sides)for(const kind of ['worker','tank'])for(const site of g.sites){
   if(site.id%7===0)continue
   const u=s.spawn(kind)
   Object.assign(u,{x:s.home.x+(s.id?-5:5),y:s.home.y,lane:-1})
   for(let i=0;i<1200;i++){g.step++;if(g.path(u,site,.32))break}
   assert(Math.hypot(u.x-site.x,u.y-site.y)<3,JSON.stringify({map,seat:s.id,kind,site,x:u.x,y:u.y}))
   trips++
 }
}
console.log(samples,'flat, unobstructed samples at 42 bases and',trips,'worker/tank routes passed')

// Require direct access in both directions. A detour through the original
// choke would still pass a simple reachability check.
const {ramps}=await import('../dist/surface.mjs')
let passages=0
for(let map=0;map<3;map++)for(const reverse of [false,true]){
 const g=new Game({map,race:'T',enemy:'Z',style:1,n:1,mmr:2500,seed:17,reverse})
 const mirror=(x,y)=>reverse?{x:180-x,y:116-y}:{x,y}
 const own=g.sites.slice(reverse?7:0,reverse?14:7)
 assert.equal(elevation(own[0].x,own[0].y,map),2)
 const tiers=own.slice(1).map(p=>elevation(p.x,p.y,map))
 assert(tiers.slice(4-1).includes(1)&&tiers.includes(0)&&Math.max(...tiers)===1)
 assert.equal(tiers[0],1);assert.equal(tiers[2],1)
 const entries=ramps[map]
 assert(entries.some(r=>!r.vertical&&r.edge===66&&r.lo<=24&&r.hi>24))
 assert(entries.some(r=>r.vertical&&r.edge===51&&r.lo<=78&&r.hi>78))
 assert(entries.some(r=>r.vertical&&r.edge===63&&r.lo<=102&&r.hi>102))
 for(const r of entries){
   const mid=(r.lo+r.hi)/2
   const pt=d=>r.vertical?mirror(r.edge+d,mid):mirror(mid,r.edge+d)
   for(let i=-2;i<=2;i+=.25){
     const p=pt(i)
     assert(!ground(map,p.x,p.y),JSON.stringify({map,p,r}))
   }
   for(const direction of [-1,1]){
     const u=g.me.spawn('tank'),start=pt(-direction*3),goal=pt(direction*3)
     // Stone-blocked bridges are tested separately after breaking the rocks.
     if(r.edge===86&&g.rocks.some(b=>Math.abs(b.y-start.y)<=b.r))continue
     Object.assign(u,start,{lane:-1})
     for(let i=0;i<24;i++){g.step++;g.move(u,goal,.32)}
     assert(Math.hypot(u.x-goal.x,u.y-goal.y)<.5,JSON.stringify({map,r,reverse,direction,x:u.x,y:u.y}))
     passages++
   }
 }
}
console.log(passages,'direct ramp crossings passed')
const worlds=[0,1,2].map(map=>new Game({race:'P',enemy:'Z',map,style:0,n:1,mmr:3000,seed:29}))
assert.equal(new Set(worlds.map(g=>JSON.stringify(g.sites))).size,3)
for(const g of worlds)for(let i=0;i<7;i++){
 const a=g.sites[i],b=g.sites[i+7]
 assert.equal(a.x+b.x,180);assert.equal(a.y+b.y,116)
 assert.equal(g.targetSite(i),a)
}
const {pass}=await import('../dist/surface.mjs')
for(const g of worlds)for(const s of g.sides){
 const sites=g.sites.slice(s.spawnSide*7,s.spawnSide*7+7)
 assert.equal(sites[3].name,'三矿')
 assert.equal(sites[2].name,'四矿')
 for(const site of [sites[0],sites[2]]){
   const x=site.x-s.direction*12,y=site.y
   assert.equal(ground(g.terrainId,x,y),0)
   assert(pass(g,{kind:'tank',r:.65},x,y))
 }
 for(const [x,y] of [[-5,93],[185,23],[40,-6],[140,122]]){
   assert.equal(ground(g.terrainId,x,y),4)
   assert(g.blocked(x,y))
   for(const kind of ['tank','reaper','spire'])assert(!pass(g,{kind,r:.55},x,y))
   assert(problem(s,'gate',{x,y}))
   const ship=s.spawn('lift')
   assert(pass(g,ship,x,y))
   for(let i=0;i<100;i++)g.move(ship,{x,y},3)
   assert(Math.hypot(ship.x-x,ship.y-y)<.1)
 }
}
assert.deepEqual(worlds.map(g=>[18,40,58,76,98].filter(y=>!g.blocked(90,y))),[[58],[18,98],[40,58,76]])
console.log('Wider mineral aprons, four-sided flight space and distinct passes checked')
