import type {Game} from './engine'

export const strategies: Record<string,string> = {
 TT:'坦克推进，维京提供高地视野',
 TZ:'恶火侦察，坦克与陆战队员推进',
 ZZ:'提速跳虫转蟑螂，刺蛇防空',
 PP:'双传送门追猎者接不朽者',
 PT:'追猎者压制，不朽者突破装甲',
 PZ:'巨像清理虫群，遇蟑螂补虚空辉光舰',
 TP:'劫掠者抗线，坦克推进',
 ZP:'提速跳虫压制，转刺蛇',
 ZT:'提速跳虫转刺蛇，蟑螂抗线'
}

// Recommendations are a snapshot. Only explicit player commands spend resources or move units.
export function advice(g:Game){
 const {me:s,time:t}=g
 const r=s.race,e=g.ai.race,match=r+e,style=s.style,z=r==='Z',p=r==='P'
 if(!strategies[match])return null
 const items:string[]=[]
 const owned=k=>s.count(k)+s.queue.filter(q=>q.k===k).length
 const queued=k=>s.all(k).length
 const put=(k,n=1)=>{if(queued(k)<n&&!s.lock(k)&&s.queue.length+items.length<7)items.push(k)}
 const build=(k,n=1)=>{if(owned(k)<n)put(k,n)}
 const research=k=>{if(!s.levels[k])put(k)}
 const have=k=>s.total.filter(u=>u.kind===k).length+queued(k)
 const ready=k=>s.count(k,true)
 const army=s.army.filter(u=>!['cap','worker','queen'].includes(u.kind))
 const wave=army.reduce((n,u)=>n+s.spec(u.kind).supply,0)
 const bases=s.bases.length
 // Get the natural running before the Terran tank line forms.
 const expand=t>=(match==='PT'?[210,80,80,75]:[210,145,105,75])[style]
 const gates=owned('gate')
 const warning=g.view().filter(u=>!u.building&&!u.scout&&s.bases.some(b=>Math.hypot(u.x-b.x,u.y-b.y)<24))
 const air=g.known().some(u=>u.air&&!['cap','observer','overseer'].includes(u.kind)&&t-u.at<60)
 if(g.fighting&&s.cap-s.pop<=4&&s.cap<200)put('cap')
 build('gate')
 if(z||gates)build('gas')
 if(expand&&owned('base')<2)build('base',2)
 if(ready('gate')){
   if(match==='ZP'){
     build('evo')
     if(!have('queen'))put('queen')
     research('speed')
     research('up')
     if(t>145)build('lair')
     if(ready('lair')){build('den');build('gas',2)}
     if(ready('den'))put('needle',3)
     put('mite',4)
   }else if(z&&!air){
     // Don't lead with armored units into marauders. Establish a ranged
     // contingent before adding roaches to the front line.
     if(!have('queen'))put('queen')
     research('speed')
     build('evo')
     research('up')
     if(t>135)build('lair')
     if(ready('lair')){build('den');build('gas',2)}
     if(ready('den'))put('needle',4)
     if(t<235||s.m>180)put('mite',4)
     if(ready('den')&&have('needle')>=5){
       build('nest')
       build('gas',3)
       put('shell',3)
     }
   }else if(z){
     build('nest')
     if(!have('queen'))put('queen')
     if(t>=155)build('evo')
     if(t>=200)research('up')
     if(t>130)build('gas',bases>=2?3:2)
     if(t>=245)build('lair')
     if(ready('lair'))build('den')
     if(ready('den')&&(air||have('shell')>=4))put('needle',4)
     put('shell',4)
     if(s.m>200||!ready('nest'))put('mite',2)
   }else if(p){
     build('core')
     build('gate',2)
     if(e!=='Z')build('vr')
     if(e==='P'&&t>165){build('gas',bases*2);build('vr',2);put('heavy',2)}
     if(e==='P'&&t>240)research('armorUp')
     if(t>=130)build('gas',2)
     if(t>=155)build('forge')
     if(t>=195)research('up')
     if(t>145&&s.m>=130)build('gate',bases>=2?4:3)
     if(e==='Z'){
       build('vr')
       if(g.known().some(u=>['shell','nest'].includes(u.kind)&&t-u.at<90)){
         build('vs');put('void',2);build('gas',bases*2);put('heavy')
       }
       build('bay');put('spire')
     }
     else put('heavy')
     put('ray',3)
     if(!ready('core')||s.m>200)put('blade',2)
   }else{
     if(e==='P'&&style<=1&&t>140){build('gas',2);build('lab',2);put('armor',3)}
     if(e==='T'||e==='Z'){
       if(t>100&&style!==0)build('base',2)
       if(t>160&&air)put('rifle',3)
       if(t>170&&ready('flab')&&s.g>=100)put('tank',2)
       build('fac');build('flab')
       if(t>95)build('gas',2)
       build('lab')
       if(t>140)research('stim')
       if(t>170)research('shield')
       if(owned('base')>=2)build('gas',3)
       if(t>200&&s.m>200)build('gate',5)
       if(t>195)build('twin',2)
       if(t>210&&ready('lab'))research('shells')
       if(t>260&&s.m>=300){build('base',3);build('gas',4);build('fac',2);build('flab',2)}
       if(t>215)build('eng')
       if(t>220)research('up')
       if(s.m>200||!ready('flab'))put('rifle',5)
       if(ready('flab'))put('tank',2)
       if(t>125)build('base',2)
     }
     build('gate',2)
     if(style===1&&t>=115)build('gas',2)
     build('lab');build('fac');build('flab')
     if(t>=155)build('eng')
     if(t>=200)research('up')
     if(t>=140&&s.m>=150)build('gate',4)
     if(t>=160)build('gas',2)
     if(e!=='P'&&t>195){build('port');if(e==='Z'&&t<210)put('buggy');if(e==='T'||air)put('jet')}
     put('tank',2);if(e==='P')put('armor',2);put('rifle',3)
     if(e!=='P'&&t>155&&s.m>250)put('rifle',7)
   }
 }
 let target=null
 const attackSupply=match==='ZT'&&!air?8:match==='TP'&&style===1?16:[10,8,16,20][style]
 if(warning.length>=2)target=warning[0]
 else if(t%50<10&&wave>=attackSupply){
    target=g.known().find(o=>o.kind==='base')||g.known().find(o=>o.building)||(s.spawnSide?{x:16,y:93}:{x:164,y:23})
 }
 if(!army.length||g.fighting&&g.step<g.skillAt)target=null
 const queen=s.army.find(u=>u.kind==='queen'&&u.energy>=25)
 const inject=queen&&s.bases.find(b=>!(b.injectAt>t)&&Math.hypot(b.x-queen.x,b.y-queen.y)<10)
 const point=({x,y})=>({x,y})
 return {items,target:target&&point(target),members:army.map(u=>u.id),inject:inject&&point(inject),defending:warning.length>=2}
}

export function applyAdvice(g:Game,a:ReturnType<typeof advice>){
 if(!a)return
 for(const k of a.items)g.command('buy',{k})
 if(a.inject)g.command('ability',{k:'inject',point:a.inject})
 if(a.target)g.command('order',{members:a.members,point:a.target,k:'attack'})
}
