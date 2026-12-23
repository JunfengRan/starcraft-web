import assert from 'node:assert/strict'
const old=process.argv.includes('--baseline')
const {Game}=await import(old?'../dist/v1/dist/engine.mjs':'../dist/engine.mjs')
const cases=[['P','gun'],['P','observer'],['T','turret'],['T','raven'],['Z','spore'],['Z','overseer'],['T','scan'],['P','reveal']]
let fails=[]
for(let [race,key] of cases)for(const kind of ['dark','mine','lurker','banshee']){
 const g=new Game({race,enemy:kind==='dark'?'P':kind==='lurker'?'Z':'T',style:0,mmr:5000,n:1,seed:71,map:0})
 const s=g.me,a=g.ai,at={x:36,y:77}
 const u=a.spawn(kind);Object.assign(u,{x:37,y:77,mode:kind==='mine'||kind==='lurker',cloak:kind==='banshee'?100:0})
 const unit=s.spawn(({P:'ray',T:'rifle',Z:'needle'})[race])
 Object.assign(unit,at)
 g.look();assert(!s.visible.has(u.id))
 let d
 if(['gun','spore','turret'].includes(key)){
   if(key==='gun')Object.assign(s.newBuilding('cap',1,true),{x:32,y:78})
   d=s.newBuilding(key,1,true);Object.assign(d,{x:34,y:77})
 }else if(key==='scan'){
   s.home.stage='orbital';s.home.energy=100
   assert(g.command('ability',{k:'scan',point:at}))
 }else if(key==='reveal'){
   const oracle=s.spawn('oracle');Object.assign(oracle,at)
   assert(g.command('skill',{k:'reveal',members:[oracle.id],point:at}))
 }else{
   d=s.spawn(key);Object.assign(d,{x:34,y:77})
 }
 g.look()
 const health=u.hp+u.shield
 if(!s.visible.has(u.id))fails.push(key+'→'+kind)
 else{
   g.act(s,[u],[]);g.step+=5;g.resolveMissiles()
   assert(u.hp+u.shield<health,key+' cannot fire on '+kind)
 }
 if(d){d.x=5;d.y=95}
 g.step=170;g.look()
 if(s.visible.has(u.id))fails.push(key+' expired→'+kind)
}
console.log(old?'v1.0':'preview',32,'cases',fails)
if(!old)assert.deepEqual(fails,[])
if(!old){
 const g=new Game({race:'P',enemy:'P',style:1,seed:6,n:1,mmr:2500,map:1})
 const s=g.me,v=g.ai.spawn('dark')
 Object.assign(v,{x:18,y:94})
 const tower=s.newBuilding('gun',0,false,{x:18,y:95}),power=s.newBuilding('cap',0,true,{x:22,y:95})
 const visible=()=>{g.look();return s.visible.has(v.id)}
 assert(!visible());tower.done=true;assert(visible());power.dead=true;assert(!visible())
 const obs=s.spawn('observer');obs.cargo=1;assert(!visible());obs.cargo=0;assert(visible())
 obs.dead=true;assert(!visible())
 const oracle=s.spawn('oracle')
 assert(g.command('skill',{k:'reveal',members:[oracle.id],point:{x:18,y:94}}))
 v.x=52;assert(visible());g.step=150;assert(!visible())
}
