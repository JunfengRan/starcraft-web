import {Game} from '../dist/engine.mjs'
import assert from 'node:assert/strict'
import {Viewer,tape} from '../dist/replay.mjs'
const make=(race='P')=>new Game({race,enemy:'Z',mmr:2500,bot:4000,seed:255,style:2,n:1})
{
 const g=make(),s=g.me,point={x:34,y:52}
 const add=k=>Object.assign(s.spawn(k),point,{energy:200})
 const casters=Array.from({length:4},()=>add('templar')),rays=[add('ray'),add('ray')]
 s.levels.storm=s.levels.blink=1
 g.frontsAt([point])
 for(let i=0;i<4;i++)assert(g.command('skill',{k:'storm',point}))
 assert(casters.every(u=>u.energy===125))
 assert.equal(g.zones.length,4)
 assert(g.command('skill',{k:'blink',point:{x:40,y:52}}))
 assert(rays.every(u=>u.x===40))
}
{
 const g=make('T'),s=g.me,units=['armor','rifle','rifle'].map(k=>s.spawn(k))
 s.levels.stim=1;g.frontsAt([s.home])
 assert(g.command('skill',{k:'stim'}))
 assert(units.every(u=>u.stim>0))
}
{
 const g=make(),s=g.me,u=Object.assign(s.spawn('ray'),{x:40,y:50})
 s.levels.blink=1
 const issue=(code,k,x,shift=true)=>g.command(code,{k,members:[u.id],point:{x,y:50},shift})
 assert(issue('order','move',52,false))
 assert(issue('skill','blink',56))
 assert(issue('order','move',65))
 assert.equal(u.actions.length,2)
 for(let n=0;n<100;n++)g.tick()
 assert(u.x>61&&u.skill>0)
 issue('order','move',70);issue('order','hold',50,false)
 assert.equal(u.actions.length,0)
}
{
 const g=make(),members=[g.me.miners[0].id]
 for(const x of [30,42,50])assert(g.command('order',{members,k:'move',point:{x,y:70},shift:true}))
 for(let i=0;i<180;i++)g.tick()
 g.command('quit')
 const v=new Viewer(JSON.parse(JSON.stringify(tape(g))))
 assert.deepEqual(v.seek(g.step).me.units,g.me.units)
}
console.log('Group casts, individual spells, queued skills and replay passed')
{
 const g=make(),s=g.me
 const u=Object.assign(s.spawn('ray'),{x:42,y:53,shield:0,hp:40})
 const v=Object.assign(g.ai.spawn('blade'),{x:46,y:53,cd:100})
 g.frontsAt([u]);g.look()
 const advance=()=>{for(let i=0;i<5;i++)g.tick()}
 advance();assert(!u.skill)
 g.opt.assist=true;advance();assert(!u.skill)
 s.levels.blink=1
 assert(g.command('order',{k:'hold',members:[u.id]}))
 advance();assert(!u.skill)
 for(let i=0;i<3;i++)advance()
 assert(u.skill>g.time&&u.x<38,'assisted blink retreats after manual priority')
 assert.equal(g.commands.length,1)
}
{
 const g=make('T'),s=g.me
 g.opt.assist=true
 const soldier=Object.assign(s.spawn('rifle'),{x:35,y:49})
 Object.assign(g.ai.spawn('blade'),{x:39,y:49})
 s.levels.stim=1
 g.frontsAt([soldier])
 for(let i=0;i<5;i++)g.tick()
 assert(soldier.stim>g.time)
 assert.equal(soldier.hp,soldier.max-10)
}
console.log('Opt-in defensive blink, research, manual priority and Stim cost passed')
{
 const g=new Game({...make().opt,map:0}),u=g.me.miners[0]
 const issue=(k,x,y,shift=false)=>g.command('order',{k,members:[u.id],point:{x,y},shift})
 assert(issue('scout',160,24))
 g.tick()
 const route=u.nav
 assert(route?.path.length)
 const now=g.step
 assert(issue('move',110,15,true))
 assert.equal(u.nav,route)
 assert.equal(u.actions.length,1)
 assert(issue('move',35,84))
 assert.equal(g.step,now)
 assert(!u.scout&&!u.nav&&!u.actions.length)
 assert.deepEqual([u.dest.x,u.dest.y],[35,84])
}
{
 // Isolate exactly one actor, with a visible enemy in front and a free retreat lane.
 const game=make('T'),s=game.me
 const unit=Object.assign(s.spawn('rifle'),{x:40,y:50})
 const foe=(kind,x)=>Object.assign(game.ai.spawn(kind),{x,y:50})
 const close=foe('mite',43),expensive=foe('shell',44),worker=foe('worker',45)
 const targets=[close,expensive,worker]
 const order=(k,x=65,shift=false)=>assert(game.command('order',{k,members:[unit.id],point:{x,y:50},shift}))
 const frame=()=>{game.step++;game.act(s,targets,[])}
 order('move');frame()
 assert(unit.x>40&&unit.cd===0)
 order('attack');frame()
 assert(unit.cd>game.time&&unit.aggro===close.id)
 const origin=unit.x
 order('attack',25)
 frame()
 assert(unit.x<origin,'backward A moves during cooldown')
 unit.cd=0
 const last=unit.x
 frame()
 assert(unit.cd>game.time&&unit.x===last,'fires while backing away')
 order('focus');frame()
 assert.equal(unit.aggro,expensive.id)
 order('raid');frame()
 assert.equal(unit.aggro,worker.id)
 order('move',65,true)
 Object.assign(unit,{nav:{},locked:{id:close.id},sniping:{id:close.id},cd:0})
 order('stop',0,true);frame()
 assert(!unit.actions.length&&!unit.nav&&!unit.dest&&!unit.locked&&!unit.sniping)
 assert.equal(unit.x,last)
 assert.equal(unit.cd,0)
 order('hold')
 frame()
 assert(unit.cd>game.time)
 const held=unit.x
 for(const u of targets)u.x=held+6.7
 frame()
 assert.equal(unit.x,held,'holding must not chase even just outside range')
 order('attack',held+.2)
 for(let i=0;i<10;i++)frame()
 assert(unit.x>held+.4,'short forward A keeps pursuing past the clicked point')
}
{
 const g=make('P'),u=g.me.miners[0]
 const issue=(k,shift=false)=>assert(g.command('order',{k,members:[u.id],point:{x:50,y:56},shift}))
 issue('move');issue('attack',true);issue('stop',true)
 for(let i=0;i<15;i++)g.tick()
 assert(!u.mining&&!u.dest&&!u.actions.length)
 g.command('quit')
 const v=new Viewer(JSON.parse(JSON.stringify(tape(g))))
 assert.deepEqual(v.seek(g.step).me.units,g.me.units)
}
console.log('Move, hold, stop, focus, raid, forward and backward attacks and stop playback passed')
