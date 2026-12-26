import {expanding} from './adaptation'
// A small protected budget lets a tech order survive a burst of cheap units.
// Re-evaluate each second, using only owned production and observed contacts.
export function production(g,s){
 s.saving=null
 const t=s.now,vs=g.me.race,terran=s.race==='T',z=s.race==='Z'
 const n=k=>s.units.filter(u=>!u.dead&&u.kind===k).length+s.active(k).length
 const count=k=>s.count(k)
 const built=k=>s.count(k,true)
 const order=k=>s.order(k,1,false)
 const danger=g.view(s).some(o=>!o.building&&!o.scout&&!o.mining&&s.bases.some(b=>Math.hypot(b.x-o.x,b.y-o.y)<16))
 if(!s.bases.length||t<24)return
 if(terran&&count('gate')&&!count('gas'))order('gas')
 if(terran&&built('gate')&&!s.reaperOpened&&t<190){
   if(order('reaper'))s.reaperOpened=true
   else if(!danger&&built('gas')&&s.cap>s.pop&&!s.lock('reaper',true))s.saving={k:'reaper',m:50,g:50}
   return
 }
 if(!built('gate')||t<100||expanding(s)&&!danger)return
 const rush=s.style<=1&&!g.wave&&t<Math.min(245,s.route.mark+22)
 const seats=s.bases.length
 if(t%4===0&&!danger&&s.workers+s.active('worker').length<Math.min(72,seats*20)&&s.cap>s.pop+2&&s.active('worker').length<seats)order('worker')
 // Refill fresh hatcheries before committing the next larva to tech.
 if(z&&seats>=3&&!danger&&s.workers+s.active('worker').length<50&&s.cap-s.pop>=3&&
    s.active('worker').length<seats&&s.workers>=30)order('worker')
 const targets:Array<[string,number]>=[]
 const add=(k,goal=1)=>targets.push([k,goal])
 if(t>105&&count('gas')<Math.min(seats*2,t<185?2:t<255?3:6))add('gas',Math.min(6,seats*2))
 const banes=s.counter?.banes
 if(banes){
   add('burst')
   if(count('burst')){
     // Each larva yields two lings. Keep a screen and replenish morph sources.
     const missing=Math.max(0,banes-n('bomb'))
     const screen=Math.min(16,banes+2)
     if(n('mite')+s.active('mite').length<screen+missing)add('mite',screen+missing)
     if(built('burst')&&(n('mite')>2||danger))add('bomb',banes)
     add('speed')
     if(n('bomb')>=2&&built('lair'))add('hooks')
   }
 }
 if(terran){
   const mirror=vs==='T'
   add('fac',seats>=2&&s.workers>=30&&t>=250?2:1);add('flab');if(s.workers>=15)add('orbital')
   if(vs==='Z'&&t<235)add('buggy',2)
   add('tank',1);add('port')
   if(t>186){
     add('slab')
     if(mirror)add('raven')
     add('lift')
     add('mine')
     if(mirror)add('jet',2)
   }
   if(!rush&&t>220){
     add('fac',2);add('flab',2)
     if(mirror)add('matrix')
     if(mirror&&n('jet')>=2&&t>=300)add('liberator')
     add('tank',mirror?3:2)
     add('port',2)
     add('lift',Math.min(5,2+Math.floor(n('rifle')/12)))
     add('raven',mirror?2:1)
     if(mirror)add('jet',4)
     add('mine',3)
     if(t>330){
       add('liberator',mirror?2:1)
       if(mirror)add('banshee')
       add('tank',mirror?7:4);add('fac',3)
     }
   }
 }else if(!z){
   add('core')
   if(!rush&&t>145){
     add('vr')
     if(vs==='Z')add('observer')
     if(vs!=='P'||t>275)add('bay')
     add('spire')
     add('vc')
     add('archive')
     if(t>260){
       add('storm');add('templar',2);add('range')
       add('vr',2);add('spire',3);add('heavy',3);add('templar',4)
     }
   }
 }else if(!rush&&t>175){
   add('lair');add('nest')
   if(vs==='T'&&!banes){add('burst');add('bomb',4)}
   add('den');add('needle',4)
   if(t>255){
     add('lurkerDen');add('lurker',3);add('pit')
     add('infestor',2);add('ravager',3)
     if(t>410){add('hive');add('seismic');add('cave');add('ultra',2)}
   }
 }
 for(const [k,goal] of targets){
   const d=s.spec(k)
   if(d.levels?s.levels[k]||s.active(k).length:d.factory?n(k)>=goal:count(k)>=goal)continue
   if(s.lock(k,true))continue
   const why=s.reason(k)
   if(!why&&order(k))continue
   const detector=terran?'raven':z?'overseer':'observer'
   if((!danger||s.army.length>9)&&(!s.counter?.needs||n(detector))&&s.workers>=17&&s.cap>s.pop&&
     (why==='矿物不足'||why==='瓦斯不足')&&(!d.g||built('gas'))){
     s.saving={k,m:d.m,g:d.g}
     break
   }
 }
}
