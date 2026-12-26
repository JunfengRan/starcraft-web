import {advice,applyAdvice,strategies} from './advice'
import {macroSkills,casters} from './macro'
import {mapInput,hitAt,boxed} from './mapInput'
import {positionMarkers,representative,raiseMarker} from './squadMarkers'
import {actions,sections,Hotkeys,keyText,named} from './hotkeys'
import {EdgePan,panKey,panSpeed} from './edgePan'
import {Training} from './training'
import {ControlGroups} from './controlGroups'
import {
  Game,
  clans,
  equalChange,
  expectedScore,
  elo,
  styles,
  desc,
  D,
  tech,
  roster,
  dist,
  clock,
  cost,
  labels,orderAction,orderTips,
  slots,
  risk,
  sum,
  clamp,
} from './engine'
import {Viewer,tape,validate} from './replay'
import {units,buildings,upgrades,morph,evolve,arms,skills,value,blocked} from './engine'
import {picture} from './art'
import {MapView} from './draw'
const el = (id: string) => document.getElementById(id)!
const modal = el('dialog') as HTMLDialogElement
let g: Game,
  main: MapView,
  mini: MapView,
  timer = 0,
  last = 0,
  carry = 0,
  lane = -1
const factions=['T','Z','P','R']
const factionName=k=>k==='R'?'随机':clans[k]
const resolveRace=k=>k==='R'?factions[Math.floor(Math.random()*3)]:k
let ownChoice='P',foeChoice='T'
let race = 'P',
  enemy = 'T',
  style = 2,
  sound = true,
  ac: AudioContext,
  noticeTimer,
  settled = false
// 正式游戏单独保存，覆盖试玩文件时也从空档案开始。
const key = 'starcraft-web.profile'
const tapeKey = 'starcraft-web.tapes'
const teachKey = 'starcraft-web.tutorial'
const freshProfile = () => ({
  nickname: '', assist:false, mmr: 2500, games: 0, wins: 0, last: '', recent: [] as any[],
})
const embedded=(document.getElementById('tape')?.textContent||'').trim()
let profile = freshProfile()
try {
  if(!embedded)Object.assign(profile, JSON.parse(localStorage.getItem(key) || '{}'))
} catch {}
function persist(p = profile) {
  try {
    localStorage.setItem(key, JSON.stringify(p))
    return true
  } catch {
    toast('浏览器未允许保存本地档案')
    return false
  }
}
const commander = () => profile.nickname || '指挥官'
function ratingNote(n: number) {
  const round = n === 1 ? '首局' : '第 ' + n + ' 局'
  return round + '同分 ±' + Math.round(equalChange(n)) + ' · 按 Elo 分差结算'
}
const btn = (action, name, cls = '', disable = false, tip = '') =>
  '<button data-a="' +
  action +
  '" class="' +
  cls +
  '" ' +
  (disable ? 'disabled' : '') +
  ' title="' +
  tip +
  '">' +
  name + shortcutHint(action) +
  '</button>'
function shortcutHint(action:string){
 if(!g||viewer||action.startsWith('group ')||action.startsWith('recall '))return ''
 const label=keys.label(action,race)
 if(!label||mobile())return ''
 return '<kbd class="keyHint">'+label+'</kbd>'
}
let pressing:Element=null
document.addEventListener('pointerdown',e=>pressing=(e.target as Element)?.closest('#tools,#commands'),true)
for(const name of ['pointerup','pointercancel'])document.addEventListener(name,()=>{pressing=null},true)
const set = (id, text) => {
  let e = el(id)
  if (e && e.dataset.last !== text) {
    if (pressing===e)return
    e.innerHTML = text
    e.dataset.last = text
  }
}
const icon = (r) =>
  '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round">' +
  {
    R: '<path d="M12 13a8 8 0 1 1 12 7q-4 2-4 7M20 30l3 3-3 3-3-3Z"/>',
    P: '<path d="M20 3 29 19 20 37 11 19Z M13 8 4 19 14 31 M27 8 36 19 26 31"/><path fill="currentColor" d="M20 13 23 20 20 27 17 20Z"/>',
    Z: '<path d="m3 7 9 4 8 12 8-12 9-4-4 12-13 16L7 19Z M13 3l7 11 7-11 M3 24l8 9m26-9-8 9"/>',
    T: '<path d="m20 4 15 7v15L20 36 5 26V11Z M9 14l11 5 11-5 M20 20v11 M11 9l9 5 9-5"/>',
  }[r] +
  '</svg>'
const logo = '<div class="logo flex mint">' + icon('P') + '<span>AAA星际争霸网页版</span></div>'
const soundBtn = () => btn('audio', sound ? '◖ 音效开' : '◌ 音效关', 'plain')
function tone(hz = 540, d = 0.075) {
  if (!sound || !ac) return
  let o = ac.createOscillator(),
    v = ac.createGain()
  o.type = 'sine'
  o.frequency.value = hz
  v.gain.value = 0.048
  v.gain.exponentialRampToValueAtTime(0.00001, ac.currentTime + d)
  o.connect(v)
  v.connect(ac.destination)
  o.start()
  o.stop(ac.currentTime + d)
}
function toast(msg) {
  el('toast').textContent = msg
  el('toast').className = 'show'
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (el('toast').className = ''), 1700)
}
function dialog(title, body) {
  pan.clear()
  modal.innerHTML =
    '<div class="flex between"><h2>' +
    title +
    '</h2>' +
    btn('close', '关闭 ×', 'plain') +
    '</div>' +
    body
  modal.showModal()
}
import {Link} from './link'
let link:Link=null
function room(){
 const again=!!link?.match
 if(!again){
   link?.stop()
   link=new Link({race:resolveRace(ownChoice),style,n:profile.games+1,mmr:profile.mmr,workers:stored(workerKey(true),true),assist:!!profile.assist},mapIndex,{
     play(world){
       if(g){modal.close();toast('已重新连接');return}
       g=world;race=g.me.race;enemy=g.ai.race;style=g.me.style;mapIndex=g.opt.map
       practice=false;viewer=null;settled=false;playing=true;mount()
     },
     refresh(world){if(g!==world){g=world;inspected=[];bindings.selection.clear();stepUI=-1}},
     finish(world){g=world;finish()},
     fail(reason){lobby();dialog('好友局无结果','<p>'+escape(reason)+'，未计分。</p>'+btn('close','返回大厅'))}
   })
 }
 dialog(again?'恢复好友局':'好友直连 · '+factionName(ownChoice)+' · '+maps[mapIndex],
   '<p>房主创建邀请，好友粘贴后生成应答。房主粘贴应答后开局。地图由房主选择，各自使用大厅选定的种族。</p>'+
   '<small>全程 1 倍速，共用 MMR。失联超过 30 秒无结果。连接信息包含网络地址，仅发给可信好友。</small>'+
   '<p><label><input type="checkbox" id="stun" checked> 通过公共 STUN 查询地址，局域网可关闭</label></p>'+
   '<div class="tools">'+btn('offer','创建邀请','primary')+btn('connect','处理邀请或应答')+'</div>'+
   '<textarea id="signalIn" aria-label="粘贴邀请或应答" placeholder="粘贴对方的邀请或应答"></textarea>'+
   '<textarea readonly id="signalOut" aria-label="发给好友" placeholder="把这里生成的内容发给好友"></textarea>'+
   '<div class="tools">'+btn('copySignal','复制发给好友')+'<span id="signalState">仅直连，无中继</span></div>')
}
async function signal(create){
 const current=link,field=el('signalOut') as HTMLTextAreaElement
 const input=(el('signalIn') as HTMLTextAreaElement).value.trim()
 if(!create&&!input){toast('请粘贴邀请或应答');return}
 const status=el('signalState')
 status.textContent='正在收集地址…'
 try{
   field.value=await current.signal(create?'':input,(el('stun') as HTMLInputElement).checked)
   status.textContent=field.value?(create?'等待好友应答':'请将应答发回房主'):'等待直连'
   if(!create)setTimeout(()=>{if(link===current&&!current.match&&!current.closed)current.fail('无法直连，请尝试局域网')},30000)
 }catch(e){status.textContent='连接失败 · 请核对邀请、网络和游戏文件'}
}
import {maps,problem,snap} from './terrain'
let mapIndex=0,hover=null
function mysteryPings(){
  // Draw from back to front, with projected size proportional to distance below the horizon.
  const marks=[[43,10,-8],[55,12,7],[34,16,-12],[65,19,10],
    [49,24,6],[25,31,-14],[75,34,14],[55,41,-9],
    [17,55,-12],[81,59,11],[46,72,-8]]
  return '<div aria-hidden="true" class="pings">'+marks.map(([x,y,a])=>
    '<svg viewBox="0 0 100 130" style="left:'+x+'%;top:'+y+'%;width:'+(4+y*.43)+'%;opacity:'+Math.min(1,.52+y*.009)+';transform:translate(-50%,-50%) rotate('+a+'deg)">'+
    '<ellipse cx="50" cy="111" rx="44" ry="12" fill="#fc9d1125" stroke="#ffcb52" stroke-width="2"/>'+
    '<path d="M14 39Q17 6 52 6C92 6 98 44 70 61L57 71L55 82H40L38 65L56 45Q70 27 51 27Q38 27 36 44ZM48 86L60 98L48 111L36 98Z" stroke="#40220a" stroke-width="7" stroke-linejoin="round" fill="#ffcf42" paint-order="stroke"/>'+
    '<path d="M17 35Q20 8 53 8Q73 9 80 22M40 67L57 48M40 98L48 90L55 98" fill="none" stroke="#fff6ac" stroke-width="4"/></svg>'
  ).join('')+'</div>'
}
function lobby() {
  if(!link?.synced)link?.stop();link=null
  document.body.dataset.faction=ownChoice
  if(modal.open)modal.close();viewer=null;practice=false; g = null
  cancelAnimationFrame(timer)
  const opts = (list, key, val, cls = '') =>
    '<div class="opts ' +
    cls +
    '">' +
    list.map((k) => btn(key + ' ' + k, icon(k) + factionName(k), val === k ? 'on' : '')).join('') +
    '</div>'
  el('app').innerHTML =
    '<div class="lobby">'+(ownChoice==='R'?mysteryPings():'')+'<header>' +
    logo +
    '<div class="stats"><span><strong>' +
    Math.round(profile.mmr) +
    '</strong> MMR</span><span class="hide">' +
    profile.games +
    ' 场　' +
    profile.wins +
    ' 胜</span>' +
    btn('records', '战绩 / 档案', 'plain') + btn('library','录像','plain') +
    btn('settings','设置'+(profile.assist?' · 辅助开':''),'plain') +
    btn('peer','好友对战','primary')+btn('manual','规则','plain') + btn('teach','新手教程','plain') +
    '</div></header>' +
    '<section class="setup"><div class="kicker">非官方战术模拟　 /　 1 V 1</div><h1>AAA星际争霸网页版</h1><div class="sub"><span>战场</span> '+maps.map((x,i)=>btn('map '+i,x,i===mapIndex?'on':'plain')).join('')+'</div>' +
    '<div class="account"><label for="nickname">昵称</label>' +
    '<input id="nickname" maxlength="12" autocomplete="off" placeholder="指挥官" spellcheck="false">' +
    btn('reset', '删号重开', 'plain', false, '重置本机的昵称、战绩与 MMR') +
    '</div>' +
    '<div class="field"><label><em>01</em> 我方种族</label>' +
    opts(factions, 'race', ownChoice) +
    '</div>' +
    '<div class="field"><label><em>02</em> 对手种族</label>' +
    opts(factions, 'foe', foeChoice, 'foe') +
    '</div>' +
    '<div class="field"><label><em>03</em> 开局风格</label><div class="opts style">' +
    styles.map((x, i) => btn('style ' + i, x, i === style ? 'on' : '')).join('') +
    '</div></div>' +
    '<div class="explain">' +
    desc[style] +
    '</div>' +
    btn(
      'play',
      '<span>开始对局</span><span class="code">' + (ownChoice==='R'?'?':ownChoice) + ' v ' + (foeChoice==='R'?'?':foeChoice) + '　⟶</span>',
      'primary play',
    ) +
    '</section>' +
    '<footer class="flex between"><span><i class="dot"></i>本地模拟　 ·　战争迷雾开启</span><span class="code">1V1　/　01　　✧　 RIFT OUTPOST</span></footer></div>'
  const input = el('nickname') as HTMLInputElement
  input.value = profile.nickname
  const saveName = () => {
    const name = input.value.trim()
    if (name === profile.nickname) return
    profile.nickname = name
    persist()
  }
  input.addEventListener('input', (event: InputEvent) => {
    if (!event.isComposing) saveName()
  })
  input.addEventListener('compositionend', saveName)
  input.addEventListener('change', saveName)
  input.addEventListener('keydown', (event) => {
    if (!event.isComposing && event.key === 'Enter') input.blur()
  })
}
function finish() {
  if (settled) return
  settled = true
  if(practice){modal.close();dialog('演练结束',btn('home','返回大厅')+btn('practice','重练'));return}
  current={...tape(g),seat:g.me.id}
  if(g.opt.peer&&profile.last==='peer-'+g.opt.seed){lobby();return}
  let saved=archive(current)
  let p = profile,
    won = g.end === g.me.id,
    was = p.mmr
  p.mmr += g.delta
  p.games++
  if (won) p.wins++
  p.last = (g.opt.peer?'peer-':'')+g.opt.seed
  p.recent.unshift([race + 'v' + enemy, clock(g.time), g.end===2?'平':won ? '胜' : '负', g.delta, Math.round(g.ai.mmr)])
  p.recent.length = Math.min(24, p.recent.length)
  persist()
  if (modal.open) modal.close()
  let route = g.opt.peer?{name:'好友对战',player:'双方直连',map:maps[g.opt.map],version:'1 倍速'}:{...g.ai.route,map:maps[g.opt.map]||g.ai.route.map}
  tone(won ? 830 : 170, 0.5)
  el('app').innerHTML =
    '<div id="result"><section class="record"><em class="code">AFTER ACTION　 /　' +
    clock(g.time) +
    '</em>　<span class="commander mint"></span><h1 class="' +
    (won ? 'mint' : 'hot') +
    '">' +
    (g.end===2?'战局平局':won ? '战局胜利' : '战局失利') +
    '</h1><p>' +
    (g.opt.peer&&g.why==='主动认输'&&won?'对手认输':g.why) + (g.step>=12000?'<br>'+[g.me,g.ai].map(s=>s.score.m+' 矿 + '+s.score.gas+' 气 ×3 = '+s.score.total).join('　/　'):'')+
    '　·　' +
    clans[race] +
    ' vs ' +
    clans[enemy] +
    '　' +
    Math.round(g.ai.mmr) +
    '</p><div class="divider"></div><h2>' +
    Math.round(was) +
    '　→　' +
    Math.round(p.mmr) +
    ' MMR　<em>' +
    (g.delta > 0 ? '+' : '') +
    Math.round(g.delta) +
    '</em></h2><p class="rating-detail">' +
    ratingNote(p.games) +
    ' · 赛前预期胜率 ' + (100 * expectedScore(was, g.ai.mmr)).toFixed(2) + '%' +
    '</p><p>对手开局　' +
    route.name +
    '</p><small>参考 ' +
    route.player +
    ' · ' +
    route.map +
    ' · ' +
    route.version +
    '</small><div class="divider"></div>' +
    ['存活部队', '农民', '基地', '自动指令失误', '指令延后']
      .map(
        (k, i) =>
          '<div class="line"><span>' +
          k +
          '</span><span>' +
          [g.me,g.ai]
            .map((s) => [s.total.length, s.workers, s.bases.length, s.report.miss, s.report.late][i])
            .join('　 /　 ') +
          '</span></div>',
      )
      .join('') +
    '<p class="muted">左为我方，右为对手　·　种子 ' +
    g.opt.seed +
    '</p><div class="flex">' +
    btn('watch','回看本局')+btn('export','导出录像')+btn('share','分享 HTML')+btn('home', '返回大厅') +
    (g.opt.peer?'':btn('play', '再来一局', 'primary')) +
    '</div></section></div>'
  if(!saved)toast('录像未保存，请直接导出')
  el('result').querySelector('.commander').textContent = commander()
}
const escape=(x)=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
let tab=0,groups:number[]=[],base:number=null,point:any=null,armed='',splitList=[],practice=false,tutorial=0,playing=false,viewer:Viewer=null,current:any=null,view=0,follow=true,speed=1,lastCamera:any=null,stepUI=-1,guide='',panelKey='',selectedWorker:number=null
function stored(k,fallback){try{return JSON.parse(localStorage.getItem(k)||'null')??fallback}catch{return fallback}}
const tapes=()=>stored(tapeKey,[])
function archive(a){
 let list=[a,...tapes()].slice(0,10)
 while(list.length){
 try{let data=JSON.stringify(list);if(data.length<3000000){localStorage.setItem(tapeKey,data);return true}}catch{}
 list.pop()
 }return false
}
function download(name,data,html=false){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:html?'text/html':'application/json'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function matchTitle(a){
 const sides=[a.opt.race,a.opt.enemy].map((race,i)=>Math.round(i?a.rating??a.opt.bot:a.opt.mmr)+' 分'+clans[race])
 return sides.join(' 对阵 ')
}
function share(a){
 const payload=JSON.stringify(a).replaceAll('<','\\u003c')
 let source=document.scripts[document.scripts.length-1].textContent
 let page='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+matchTitle(a)+' · 录像</title><style>'+document.querySelector('style').textContent+'</style><body><main id="app"></main><aside id="toast"></aside><dialog id="dialog"></dialog><script type="application/json" id="tape">'+payload+'<\/script><script>'+source+'<\/script></body></html>'
 download(matchTitle(a)+'-'+a.opt.seed+'.html',page,true)
}
async function loadFile(save){
 const picker=document.createElement('input');picker.type='file';picker.accept='.json'
 picker.onchange=async()=>{
 try{
 let f=picker.files[0];if(!f||f.size>16000000)throw Error()
 let a=JSON.parse(await f.text())
 if(save){
 if(typeof a.nickname!=='string'||a.nickname.length>12||!Number.isFinite(a.mmr)||!Number.isSafeInteger(a.games)||a.games<0||!Number.isInteger(a.wins)||a.wins<0||a.wins>a.games||!Array.isArray(a.recent))throw Error()
 let p={nickname:a.nickname,assist:a.assist===true,games:a.games,wins:a.wins,mmr:a.mmr,last:String(a.last),recent:a.recent.slice(0,24).filter(x=>Array.isArray(x)&&x.length===5&&Number.isFinite(x[3]))}
 if(confirm('用 '+p.nickname+' · '+Math.round(p.mmr)+' MMR 覆盖当前战绩？')&&persist(p)){profile=p;lobby()}
 }else watch(validate(a))
 }catch{alert('文件无效或版本不兼容，原档案未改动。')}
 };picker.click()
}
const outcome=(winner,seat=0)=>winner===2?'平':winner===seat?'胜':'负'
function library(){
 dialog('对局录像',tapes().map((a,i)=>'<div class="line"><span>'+new Date(a.stamp).toLocaleDateString()+'　'+matchTitle(a)+' · '+clock(a.steps/10)+' · '+outcome(a.summary[0],a.seat)+'</span><div>'+btn('watch '+i,'回看')+btn('export '+i,'导出')+btn('share '+i,'分享 HTML')+'</div></div>').join('')+'<p>本地最多保存 10 局，空间不足时先移除最早一局。分享文件仅含这局录像与播放器。</p>'+btn('import','导入录像 JSON','primary'))
}
function watch(a){
 if(!link?.synced)link?.stop();link=null
 const v=new Viewer(a);viewer=v;current=a;follow=!a.opt.sparring;view=2;speed=1;practice=false
 if(embedded)document.title=matchTitle(a)+' · 录像'
 g=v.g;race=g.me.race;enemy=g.ai.race;playing=false;mount()
}
const workerKey=(peer=false)=>'starcraft-web.workers.'+(peer?'peer':'solo')
function start(training=false){
 practice=training;viewer=null;settled=false;playing=false
 race=training?'P':resolveRace(ownChoice)
 enemy=training?'T':resolveRace(foeChoice)
 g=new Game({race,enemy,style,map:training?0:mapIndex,workers:training||stored(workerKey(),true),assist:!training&&profile.assist===true,seed:training?8933:crypto.getRandomValues(new Uint32Array(1))[0],mmr:profile.mmr,n:profile.games+1})
 if(training){
   g.training=new Training()
   g.training.setup(g)
 }
 mount()
}
let bindings=new ControlGroups()
let commanding=false,resumeWhenDone=false
const mobile=()=>compact.matches
let multi=false,append=false
const compact=matchMedia('(orientation:landscape) and (max-height:560px), (pointer:coarse), (max-width:780px)')
const pan=new EdgePan()
let panRate=panSpeed(stored(panKey,2))
const stopPan=()=>pan.clear()
for(const event of ['blur','resize','pointerdown','pointercancel','wheel'])window.addEventListener(event,stopPan,true)
document.documentElement.addEventListener('pointerleave',stopPan)
document.addEventListener('visibilitychange',stopPan)
document.addEventListener('pointermove',e=>{
 if(!g||!main||e.pointerType!=='mouse'||e.buttons||modal.open||mobile()||
    (e.target as Element).closest('button,input,select,textarea,#miniMap,#commands,#tools,#squads kbd')){
   stopPan();return
 }
 pan.sample(e.clientX,e.clientY,performance.now(),main.canvas.getBoundingClientRect())
},true)
function fitBoard(){
 const board=document.querySelector<HTMLElement>('.deck')
 if(!board)return
 // Preserve the split mobile layout. Fit compact desktop windows without clipping the dock.
 const commands=el('commands')
 board.classList.toggle("wideDock",!mobile())
 const host=board.querySelector(mobile()&&!viewer?'.board':'.dockBody')
 if(commands&&commands.parentElement!==host)host.appendChild(commands)
 const ratio=mobile()?1:clamp(Math.min(innerWidth/1120,innerHeight/700),.68,1)
 board.style.setProperty('zoom',String(ratio))
 board.style.height=ratio<1?Math.floor(innerHeight/ratio)+'px':''
}
window.addEventListener('resize',fitBoard)
compact.addEventListener('change',()=>{if(g&&!settled){fitBoard();render()}})
function mount(){
 multi=append=false;bindings=new ControlGroups();inspected=[]
 commanding=resumeWhenDone=false
 modal.close();cancelAnimationFrame(timer);carry=0;last=performance.now();groups=[];point=null;selectedWorker=null;base=null;tab=0;armed='';pan.clear();lastCamera=null;stepUI=-1;panelKey='';lane=-1
 el('app').innerHTML='<main class="deck '+(viewer?'replay':'')+'"><header>'+logo+'<div id="resources"></div><div id="timeControls"></div>'+(!viewer?(practice?btn('practice','重新练习','plain'):'')+(mobile()?'':btn('editKeys game','按键','plain',false,'快捷键设置'))+btn(practice?'home':'quit',practice?'退出教学':'认输','plain'):embedded?btn('rewind','重播'):btn('home','大厅'))+'</header><div class="board"><div class="viewport"><canvas id="map"></canvas><canvas id="routes"></canvas><nav id="squads"></nav><div id="guide" class="badge"></div></div><div class="readout"><canvas id="miniMap"></canvas><div id="intel"></div></div></div><section class="dock"><div class="dockTop"><div id="frontline"></div><div id="tabs"></div></div><div class="dockBody"><div id="tools"></div><aside id="commands"></aside></div></section></main>'
 fitBoard()
 // Let touchpads scroll horizontally natively and translate a mouse wheel on the strip.
 el('app').querySelector<HTMLElement>('.dock').addEventListener('wheel',e=>{
   const row=(e.target as Element).closest<HTMLElement>('.wideDock .cards,.wideDock .dockTop')
   if(!row||e.ctrlKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||row.scrollWidth<=row.clientWidth)return
   e.preventDefault()
   row.scrollLeft+=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?row.clientWidth:1)
 },{passive:false})
 const nav=el('squads')
 const viewport=nav.parentElement
 viewport.onpointermove=e=>{
   hover=main.point(e)
   if(!viewer&&!e.buttons)raiseMarker(nav,e)
 }
 viewport.onpointerleave=()=>{hover=null}
 main=new MapView(el('map'));mini=new MapView(el('miniMap'));mini.viewport=main
 mini.canvas.onclick=e=>mapClick(mini,e)
 if(!viewer&&!practice){main.zoom=clamp(Number(stored('starcraft-web.zoom',1))||1,1,7);if(main.zoom>1)main.lens=g.me.home}
 mapInput(main,{
   click:mapClick,canSelect:()=>true,
   box:(a,b,shift)=>{
     if(!viewer)return selectMap(boxed(g.me,a,b,main),shift||multi)
     const list=g.sides.flatMap(side=>boxed(side,a,b,main).filter(observable))
     inspectReplay(list.some(o=>!o.building)?list.filter(o=>!o.building):list,shift)
   },
   zoom:(p,z)=>{setLens(p,z);render()},pan:p=>{if(main.zoom>1||g.front)setLens(p)}
 })
 viewport.addEventListener('contextmenu',()=>{if(armed){armed='';render()}})
 render();timer=requestAnimationFrame(frame)
}
const zone=i=>g.sites[i].name
const available=()=>g.me.units.filter(u=>!u.dead&&!u.cargo&&!u.mining&&!u.builder)
const selectable=()=>g.me.units.filter(u=>!u.dead&&!u.cargo)
const chosen=()=>selectable().filter(u=>bindings.selection.has(u.id))
const selectedTeam=chosen
const commandTeam=()=>g.front&&!chosen().length?available().filter(u=>!['cap','queen','transportCap'].includes(u.kind)):chosen()
let appendTarget=false
let inspected=[]
function selectMap(list,shift=false){
 if(list[0]?.building||list[0]?.owner===g.ai.id){
   choose([])
   inspected=list
   if(list[0].owner===g.me.id)base=list[0].site
   tab=list[0].building&&['gate','base','vs','vr','fac','port'].includes(list[0].kind)?1:0
 }else choose(list,shift)
 render()
}
function flightButtons(s){
 const b=inspected[0]
 if(inspected.length!==1||s.race!=='T'||!b.building)return ''
 const reason=s.flightBlock(b)
 if(reason==='无法起飞')return ''
 if(!b.air)return btn('liftOff','起飞','',!!reason,reason||'脱离挂件，暂停生产')
 return btn('arm fly','飞行移动',armed==='fly'?'on':'')+btn('arm land','降落',armed==='land'?'on':'')+
   (b.landing&&b.dest&&dist(b,b.dest)<.02?'<small>等待降落区域清空</small>':'')
}
function constructionState(list){
 const b=list[0]
 if(list.length!==1||!b.building)return ''
 if(b.evolving)return ' · 升级中'
 return b.done?' · 已完工':' · 建造中 '+Math.max(0,Math.ceil(b.end-g.time))+' 秒'
}
function inspection(){
 const s=g.sides[inspected[0].owner]
 const hp=sum(inspected,u=>u.hp+u.shield)
 const max=sum(inspected,u=>u.max+u.maxShield)
 return '<div class="line"><b>'+(s!==g.me?'对手':'已选')+' · '+inspected.length+'</b>'+btn('dismiss','关闭 ×','plain')+'</div><div class="members">'+summary(inspected,s)+'</div>生命与护盾　'+Math.ceil(hp)+' / '+max+constructionState(inspected)+
   (s!==g.me||g.front?'':'<div class="tools">'+flightButtons(s)+(race==='T'&&inspected.length===2?btn('swap','交换挂件','',!s.swap(sourceIds()),s.swap(sourceIds())||'选择两座空闲的生产建筑，至少一侧有已完成挂件'):'')+(race==='T'&&inspected.some(b=>b.kind==='cap')?btn('depot','升降补给站'):'')+categories.map((c,i)=>btn('tab '+i,c)).join('')+'</div>')
}
function choose(team,toggle=false){
 if(el("commands"))el("commands").scrollTop=0
 inspected=[]
 bindings.select(team,toggle)
 const members=chosen()
 groups=[...new Set<number>(members.map(u=>u.group))]
 selectedWorker=null
 armed=''
 if(!members.length){closeCommands();return}
 if(!commanding&&!g.fighting){resumeWhenDone=playing;playing=false}
 commanding=true
}
function closeCommands(){
 commanding=false
 if(resumeWhenDone&&!g.fighting&&g.end<0){
   playing=true;last=performance.now();carry=0
 }
 resumeWhenDone=false
}
function commandKey(key,ctrl=false,shift=false){
 const all=bindings.custom.has(key)?selectable():available()
 if(ctrl||shift){
   const ok=bindings.bind(key,chosen(),all,!ctrl&&shift)
   toast(ok?('编队 ')+key+(ctrl?' 已设置':' 已添加单位'):'请先选择单位')
 }else{
   const team=bindings.recall(key,all)
   if(team.length)choose(team)
   else toast('此编队已无可选单位')
 }
 render()
}
let markerTeams=[]
function paintSquads(){
 markerTeams=[]
 const all=available().filter(u=>!['cap','transportCap'].includes(u.kind))
 bindings.sync(g.me.units,all)
 const team=chosen()
 if(commanding&&!team.length)closeCommands()
 groups=[...new Set<number>(team.map(u=>u.group))]
 const bubble=(a,members,key)=>{
   markerTeams.push(members)
   const on=members.every(u=>bindings.selection.has(u.id))
   const icon=picture(race,representative(members).kind)
   const bound=key&&!mobile()?keys.label('recall '+key):''
   const content=(key?'<kbd>'+key+(bound&&bound!==key?' · '+bound:'')+'</kbd>':'')+icon+'<b>'+members.length+'</b>'
   return btn(a,content,on?'on':'',false,mobile()?'轻触选择编队':'按住 Shift 点击可多选')
 }
 let chips=''
 for(const key of bindings.digits){
    if(!bindings.custom.has(key))continue
    const list=bindings.recall(key,selectable())
    if(list.length)chips+=bubble('recall '+key,list,key)
 }
 for(const id of [...new Set<number>(all.map(u=>u.group))].sort((a,b)=>a-b)){
    const list=all.filter(u=>u.group===id)
    const key=bindings.digits.find(k=>bindings.auto.get(k)===id)
    if(!key&&[...bindings.custom.values()].some(ids=>ids.size===list.length&&list.every(u=>ids.has(u.id))))continue
    chips+=bubble('group '+id,list,key)
 }
 set('squads',chips)
 el('squads').classList.toggle('targeting',!!armed)
 inspected=inspected.filter(o=>!o.dead&&(o.owner===g.me.id||g.me.visible.has(o.id)))

 const panel=g.front?groupPanel():inspected.length?inspection():team.length?groupPanel():
   mobile()?'<small>轻触单选 · 拖动框选</small>':'<small>点击或框选单位 · 点气泡选择编队<br>按住 Shift 追加指令</small>'
 const shortcuts=g.front?'':'<div class="tools shortcuts">'+btn('all','全选部队','armyAll')+
   btn('workers','自动补农民 '+(g.me.autoWorkers?'开':'关'),g.me.autoWorkers?'on':'',false,'交战期间临时停止，已开始的生产和手动队列继续')+
   btn('pull','拉农民','',!g.me.miners.some(u=>u.site===(base??g.me.home.site)))+
   btn('arm rally','集结点',armed==='rally'?'on':'',false,'点击地图设置集结点，折跃门优先在附近的供能范围内折跃。')+
   btn('arm open',g.macro?'另开战线':'主动交战',armed==='open'?'on':'')+'</div>'
 const battle=g.front&&mobile()?'<div class="tools">'+btn('all','全选部队','armyAll')+btn('local','本线全军')+'</div>':''
 const actions=mobile()&&(armed||team.length||g.front)?'<div class="tools touchActions">'+
    (armed?btn('cancelTarget','取消','warn'):btn('multi','多选',multi?'on':''))+
    btn('append',armed.startsWith('build:')?'连建':'追加指令',append?'on':'')+'</div>':''
 const commands=el('commands')
 const mode=g.front?'battle':team.length?'units':inspected.length?'inspect':'idle'
 if(commands.dataset.mode!==mode){
   commands.scrollTop=0
   commands.dataset.mode=mode
 }
 set('commands',actions+battle+(team.length||inspected.length?panel+shortcuts:shortcuts+panel))
 main.chosen=team.concat(inspected).map(u=>u.id)
}
function setLens(p,z=main.zoom){
 main.lens=!g.front&&z<=1?null:{x:clamp(p.x,-g.margin,180+g.margin),y:clamp(p.y,-g.margin,116+g.margin),camera:true};main.zoom=z
 if(!viewer&&!practice&&!g.front)try{localStorage.setItem('starcraft-web.zoom',String(z))}catch{}
 if(viewer)follow=false
 else if(!link){
 let a=[g.step,'lens',{point:main.lens||{x:90,y:58},zoom:z,id:g.camera}]
 if(g.commands.at(-1)?.[1]==='lens'&&g.commands.at(-1)[0]===g.step)g.commands.pop()
 g.commands.push(a)
 }}
function sourceIds(){
 return inspected.filter(o=>o.owner===g.me.id).concat(chosen()).map(o=>o.id)
}
function macroBar(){
 const s=g.me,list=casters(s,sourceIds())
 const blocked=race==='T'?'需要轨道指挥部':race==='Z'?'需要可用的虫后':'需要星灵枢纽'
 const buttons=macroSkills[race].map(([k,name,icon,price,tip])=>{
   const image=icon==='creep'?'<i class="creepIcon">✺</i>':icon==='U/scout'?picture('U','scout'):picture(race,icon)
   const ready=k==='inject'?s.bases.some(b=>!(b.injectAt>g.time)&&list.some(q=>q.energy>=price&&dist(q,b)<=10)):list.some(o=>o.energy>=price&&!(k==='recharge'&&o.chargeUntil>g.time||k==='massRecall'&&o.recallUntil>g.time))
   const label=k==='recharge'?'充能':name
   if(k==='inject')return s.bases.map(b=>{
     const seconds=Math.ceil(b.injectAt-g.time)
     const nearby=list.filter(q=>dist(q,b)<=10)
     const state=seconds>0?seconds+' 秒':!nearby.length?'缺虫后':nearby.some(q=>q.energy>=price)?'就绪':'恢复中'
     return btn('injectBase '+b.id,image+zone(b.site)+'注卵 · '+state,'',state!=='就绪')
   }).join('')
   return btn('arm ability:'+k,image+label+(ready?' · 就绪':' · 未就绪'),armed==='ability:'+k?'on':'',!ready,!list.length?blocked:!ready?'能量不足或冷却中':tip)
 }).join('')
 return '<div class="macroBar">'+buttons+'</div>'
}
function targetHint(){
 const [type,k]=armed.split(':')
 if(type==='land')return '点选降落位置 · 区域被占用时悬停等待'
 if(type==='fly')return '点选飞行目的地'
 if(type==='order')return labels[k]+' · '+orderTips[k]+(mobile()?' · 轻触目标':' · 点击目标')
 if(mobile())return type==='build'?g.me.spec(k).name+' · 轻触地图放置':type==='skill'?'轻触目标 · 射程 '+skills[k][5]:type==='ability'?macroSkills[race].find(x=>x[0]===k)[4]:'轻触地图选择目标'
 if(type==='build')return g.me.spec(k).name+' · 点击放置 · Shift 连建 · 右键取消'
 if(type==='skill')return '点选目标 · 射程 '+skills[k][5]+' · 右键取消'
 if(type==='ability')return macroSkills[race].find(x=>x[0]===k)[4]+' · 右键取消'
 return '点击地图选择目标 · 右键取消'
}
// Re-resolve IDs on every seek. Check visibility before reading any statistics.
function observable(o){
 const side=g.sides[view===1?g.ai.id:g.me.id]
 return !o.dead&&!o.cargo&&(view===2||o.owner===side.id||side.visible.has(o.id))
}
function inspectReplay(list,shift=false){
 const ids=new Set(shift?inspected.map(o=>o.id):[])
 for(const o of list)if(shift&&ids.has(o.id))ids.delete(o.id);else ids.add(o.id)
 main.chosen=[...ids];render()
}
function replayDetails(){
 const ids=new Set(main.chosen)
 inspected=g.sides.flatMap(s=>s.units.concat(s.buildings).filter(o=>ids.has(o.id)&&observable(o)))
 main.chosen=inspected.map(o=>o.id)
 if(!inspected.length)return ''
 return btn('clearView','×','plain')+g.sides.map(s=>{
   const list=inspected.filter(o=>o.owner===s.id)
   if(!list.length)return ''
   const hp=sum(list,o=>o.hp+o.shield),max=sum(list,o=>o.max+o.maxShield)
   const b=list[0]
   const status=list.length>1?list.length+' 个':s.spec(b.stage||b.kind).name
   const timer=b.injectAt>g.time?' · 注卵 '+Math.ceil(b.injectAt-g.time)+' 秒':''
   const jobs=list.length===1&&b.building?s.jobs.filter(j=>j.src===b.id).map(j=>s.spec(j.k).name+' '+Math.ceil(j.end-g.time)+' 秒').join(' '):''
   return '<div class="reviewSide"><strong class="'+(s.id===0?'mint':'hot')+'">'+status+'</strong>　生命与护盾 '+Math.ceil(hp)+'/'+max+constructionState(list)+timer+
     '<div class="members">'+summary(list,s)+' '+jobs+'</div></div>'
 }).join('')
}
function replayStats(){
 return g.sides.map(s=>{
   const n=s.workers+sum(s.jobs,j=>j.k==='worker'?j.pop:0)
   return '<div class="observerRow"><strong class="'+(s.id===0?'mint':'hot')+'">'+Math.round(s.mmr)+' 分 '+clans[s.race]+'</strong>'+
     '<span>'+picture('U','mineral')+Math.floor(s.m)+'</span><span>'+picture('U','gas')+Math.floor(s.g)+'</span>'+
     '<span>人口 <b>'+s.pop+'/'+s.cap+'</b></span><span>农民 <b>'+n+'</b></span><span>部队 <b>'+(s.pop-n)+'</b></span></div>'
 }).join('')
}
function mapClick(v,e){
 let p=v.point(e);if(p.x< -g.margin||p.y< -g.margin||p.x>180+g.margin||p.y>116+g.margin)return
 if(viewer){
   if(v===mini){setLens(main.project(p));render();return}
   const o=hitAt(g.sides.flatMap(s=>s.units.concat(s.buildings)).filter(observable),v.planePoint(e),v.s,v)
   inspectReplay(o?[o]:[],e.shiftKey);return
 }
 if(!armed||armed==='order:attack'||armed==='order:focus'){
   const rock=hitAt(g.rocks,v.planePoint(e),v.s,v)
   if(rock){
     if(!armed&&!chosen().length){toast('可破坏岩石 · '+Math.ceil(rock.hp)+' / 500 · 选中部队后点击攻击');return}
     if(!armed)armed='order:attack'
     p={x:rock.x,y:rock.y}
   }
 }
 const nearest=[...g.sites].sort((a,b)=>dist(a,p)-dist(b,p))[0]
 point=p
 const fight=g.macro&&g.fronts.filter(f=>dist(f,p)<=9).sort((a,b)=>dist(a,p)-dist(b,p))[0]
 if(!armed&&fight){send('switch',{to:fight.id});render();return}
 if(armed){
 const shift=appendTarget||e.shiftKey||append
 let [kind,k]=armed.split(':');armed='';appendTarget=false
 if(kind==='land'||kind==='fly'){
   if(!send(kind,{ids:sourceIds(),point:p}))armed=kind
 }else if(kind==='build'){
   const at=snap(k,p),why=problem(g.me,k,at,true)
   if(why){toast(why);armed='build:'+k}
   else if(send('buy',{k,point:at,worker:selectedWorker})){toast('已加入队列 · '+at.x+' / '+at.y);if(e.shiftKey||append)armed='build:'+k}
 }else if(kind==='ability'){
   if(send('ability',{k,point:p,ids:sourceIds()})){
     toast(macroSkills[race].find(x=>x[0]===k)[1]+' · 已施放')
     closeCommands()
   }else armed=kind+':'+k
 }else if(kind==='open')send('open',{point:p})
 else if(kind==='rally')send('rally',{site:nearest.id,point:p})
 else if(send(kind,{k,groups,point:p,lane,shift})){
   if(e.shiftKey||append)armed=kind+':'+k
   else closeCommands()
 }
 else if(kind==='skill')armed=kind+':'+k
 }else if(v===mini&&(g.front||main.zoom>1))setLens(main.project(p))
 else{
   const target=hitAt([...selectable(),...g.me.buildings,...g.ai.units.filter(u=>g.me.visible.has(u.id)),...g.ai.buildings.filter(u=>g.me.visible.has(u.id))],v.planePoint(e),v.s,v)
   if(target){selectMap([target],e.shiftKey||multi);return}
   choose([]);base=!g.front&&dist(p,nearest)<9?nearest.id:null
 }
 render()
}
function send(c,b:any={}){
 if(viewer)return
 if(['order','skill','merge','split'].includes(c))b.members=commandTeam().map(u=>u.id)
 if(!(link?link.command(c,b):g.command(c,b))){toast(c==='ability'?g.notice:'条件未满足 · 检查兵力、科技、距离或冷却');return false}
 if(!link&&['merge','split','pull'].includes(c))choose(available().filter(u=>u.group===g.me.group))
 if(c==='open'||c==='switch'){closeCommands();bindings.selection.clear();groups=[];armed='';selectedWorker=null}
 if(c==='open')playing=false
 return true
}
const categories=['建造建筑','生产单位','攻防 / 科技']
let preview:ReturnType<typeof advice>
function advicePanel(){
 const a=preview=advice(g)
 if(!a)return ''
 const commands=a.items.map(k=>'<span>'+picture(race,k)+' '+g.me.spec(k).name+'</span>')
 if(a.inject)commands.push('<span>虫后注卵</span>')
 if(a.target)commands.push('<span>'+a.members.length+' 个单位'+(a.defending?'回防':'进攻')+' ('+Math.round(a.target.x)+', '+Math.round(a.target.y)+')</span>')
 return '<div class="layout advice"><div class="line"><b>'+strategies[race+enemy]+'</b>'+
   btn('adopt','执行本轮','primary',!commands.length)+'</div><div class="chips">'+
   (commands.join('')||'暂无新指令，等待生产或集结')+'</div>'+
   '<small>仅执行上方指令一次 · 建造使用默认位置 · 可在原操作页取消排队</small></div>'
}
function card(k){
 let s=g.me,d=s.spec(k),a=s.active(k),q=s.queue.filter(j=>j.k===k),n=a.length+q.length
 let reason=s.lock(k),waiting=q.length?s.check(k,q[0]).wait:''
 let state=reason||'可加入队列'
 if(a.length)state=(d.levels?'研究中 ':d.factory?'生产中 ':'建造中 ')+Math.ceil(Math.max(0,a[0].end-g.time))+' 秒'
 else if(q.length)state=waiting?'等待中 · '+waiting:'队列中'
 if(d.levels&&s.levels[k]>=d.levels)state='已完成'

 let off=!!reason||d.levels&&(s.all(k).length>0)
 const plus='buy '+k,minus='minus '+k
 let label=(k==='gate'&&s.levels.warp?'折跃门':d.name)
 const phases=s.warpPhases(k)
 let fill='<div class="fill" data-fill="'+k+'"></div>'
 if(phases.length){
   const active=phases.filter(v=>v.phase==='warping')
   const remaining=Math.max(0,Math.ceil(Math.min(...(active.length?active:phases).map(v=>v.end))-g.time))
   state=(active.length?'折跃中':'冷却中')+' · '+remaining+' 秒'+(q.length?' · 排队 '+q.length:'')
   fill=phases.map((v,i)=>'<div class="fill '+v.phase+'" data-gate="'+v.id+'" style="left:'+100*i/phases.length+'%;width:'+100/phases.length+'%;height:'+100*clamp((g.time-v.start)/Math.max(.1,v.end-v.start),0,1)+'%"></div>').join('')
 }
 return '<div class="card '+(off&&!n?'locked':'')+'">'+fill+btn(g.opt.map!=null&&buildings(race).includes(k)&&!d.addon&&!evolve[k]?'arm build:'+k:plus,rankIcon(s,k,(s.levels[k]||0)+1)+'<b>'+label+'</b><strong>'+d.m+' 矿　'+d.g+' 气</strong><span>'+state+'</span>','add',off,[label,s.requirements(k),d.t+' 秒',d.hp?'生命 '+d.hp:'',d.shield?'护盾 '+d.shield:'',(['observer','overseer','raven','turret','spore'].includes(k)||k==='gun'&&race==='P')?'侦测隐形 · 选中查看范围':'',d.atk?'伤害 '+d.atk+' ×'+d.hits+' 射程 '+d.range:'',reason].filter(Boolean).join(' · '))+'<div class="adjust">'+(d.levels?btn(minus,'取消','',!n):btn(minus,'−','',!n)+'<b>'+n+'</b>'+btn(plus,'+','',off))+'</div></div>'
}
function placementLabel(id,site){
 if(id){
   const u=g.me.units.find(u=>u.id===id&&!u.dead)
   return '农民 #'+id+(u?' 附近 ('+Math.round(u.x)+', '+Math.round(u.y)+')':' 已失效')
 }
 return zone(site??g.me.home.site)
}
function groupPanel(){
 let s=g.me,team=commandTeam()
 const names=team.map(u=>u.kind)
 let acts=Object.keys(skills).filter(k=>(!['transit','hideGround'].includes(k)||race==='Z')&&skills[k][1].split(' ').some(x=>names.includes(x))).map(k=>{
 let [name,kinds,req,cd,energy=0,range]=skills[k]
 let candidates=team.filter(u=>kinds.split(' ').includes(u.kind))
 let need=k==='jam'&&!s.levels.matrix||k==='transform'&&!s.count('armory',true)||req&&!s.levels[req]||candidates.every(u=>u.kind==='cap')&&!s.levels.transport
 const funded=candidates.filter(u=>u.energy>=energy)
 let cooling=funded.length?Math.max(0,Math.ceil(Math.min(...funded.map(u=>u.skill))-g.time)):0
 return btn((range?'arm skill:':'skill ')+k,picture(race,k)+name+(need?' · 未研究':cooling?' '+cooling+' 秒':''),armed==='skill:'+k?'on':'',need||!!cooling||!funded.length,(range?'点选目标 · '+range+' 范围 ':'')+(energy?energy+' 能量':''))
 }).join('')
 if(!g.front)for(const k of Object.keys(morph)){
   const sources=team.filter(u=>morph[k].split(' ').includes(u.kind))
   if(sources.length)acts+=btn('morph '+k,'变形 '+picture(race,k)+s.spec(k).name,'',!!s.lock(k)||sources.length<(k==='archon'?2:1),'选择对应的变形单位')
 }
 const orders=Object.keys(labels).map(k=>{
   const icon=k==='stop'?'<i class="art haltIcon" aria-hidden="true"></i>':picture('U',k)
   return btn(orderAction(k),icon+labels[k],armed==='order:'+k?'on':'',!team.length,orderTips[k])
 }).join('')
 let controls=btn('merge','合兵','',groups.length<2)+btn('split','分兵','',team.length<2)+btn('bindKey','编队编号')
 if(!g.front&&names.includes('worker'))controls+=btn('workerSelect','建造','primary',!team.some(u=>u.kind==='worker'&&!u.builder))
 const units=summary(team,s)
 const queued=Math.max(0,...team.map(u=>u.actions?.length||0))
 const title=(g.front&&!chosen().length?'全军 ':'已选 ')+team.length+' 个单位'
 const head='<div class="line"><b>'+title+'</b><small>'+(g.fighting?'实时交战':link?'好友局':playing?'运营中':'已暂停')+(queued?' · 排队 '+queued:'')+'</small>'+
   (chosen().length?btn('dismiss',g.front?'恢复全军':'取消选择','plain'):'')+'</div>'
 const desc='<div class="members">'+units+'</div>'
 const tools=t=>t?'<div class="tools">'+t+'</div>':''
 const workers=names.includes('worker')?btn('order mine','返回采矿'):''
 const paths=[['上方窄桥','主桥','下方窄桥'],['上方山口','就近山口','下方山口'],['上方谷道','中央岩道','下方谷道']]
 const route=btn('lane',lane<0?'自动选路':(paths[g.opt.map]||paths[0])[lane])
 if(g.front)return '<div class="combatSummary">'+head+desc+'</div><div class="combatOrders">'+tools(orders+workers+route)+tools(acts)+'</div>'
 return head+desc+'<div class="tools unitOrders">'+orders+'</div>'+tools(acts)+tools(controls+workers+route)
}
function summary(list,s){
 const counts=new Map<string,number>()
 for(const u of list){
   const k=u.kind+(u.mode?'-mode':'')
   counts.set(k,(counts.get(k)||0)+1)
 }
 const worth=k=>counts.get(k)*value(k.replace('-mode',''))
 return [...counts.keys()].sort((a,b)=>worth(b)-worth(a)).map(k=>'<span>'+(picture(s.race,k)||picture(s.race,k.replace('-mode','')))+counts.get(k)+'</span>').join('')
}
function rankIcon(s,k,n){
 const max=s.spec(k)?.levels
 if(!(max>1))return picture(s.race,k)
 const level=Math.min(max,n)
 return picture(s.race,k,level).replace('<i ','<i data-rank="'+level+'" ')
}
function intel(s,known){
 let obs=g.sides[1-s.id],list=known?g.known(obs):s.units.concat(s.buildings)
 let b=list.filter(u=>u.building&&u.kind!=='tumor').map(u=>({...u,kind:u.stage||u.kind})),army=list.filter(u=>!u.building&&!['worker','cap','transportCap'].includes(u.kind)&&!u.cargo)
 const prod=b.filter(u=>['gate','base','vr','vs','fac','port','lair','hive','orbital','planet'].includes(u.kind))
 let techs=b.filter(u=>tech[s.race].includes(u.kind)&&![arms[s.race],'armory','battery','turret','spore'].includes(u.kind)&&!prod.includes(u))
 const line=(title,v)=>'<div class="fact"><small>'+title+'</small><div>'+(v||'—')+'</div></div>'
 const research=(known?[...obs.intel]:Object.keys(s.levels)).map(k=>{
   const n=known?obs.observedLevels[k]||1:s.levels[k]
   return '<span>'+rankIcon(s,k,n)+'</span>'
 }).join('')
 return '<div class="sideIntel"><h3 class="'+(s.id===g.me.id?'mint':'hot')+'">'+(known?'侦察记录':s.id===g.me.id?'我方':'对手')+' · '+clans[s.race]+'<small>建筑 '+b.length+'　兵力 '+army.length+'</small></h3>'+line('产能',summary(prod,s))+line('科技',summary(techs,s))+line('研究',research)+'<div class="troops">'+(summary(army,s)||'<small>暂无部队</small>')+'</div></div>'
}
function render(){
 if(!g)return
 if(!viewer&&g.end!==-1){if(!link)finish();return}
 if(g.training?.stage===5){
   if(!settled){
     settled=true
     modal.close()
     dialog('教学完成','<p>已完成拦截空投、农民撤离和分兵合兵。教学不会改变你的战绩。</p><div class="tools">'+btn('home','返回大厅','primary')+btn('practice','重新练习')+'</div>')
   }
   return
 }
 if(!viewer&&modal.open&&lastCamera!==g.camera&&!modal.querySelector('[data-a="resign"]'))modal.close()
 if(lastCamera!==g.camera){inspected=[];commanding=resumeWhenDone=false;bindings.selection.clear();lastCamera=g.camera;if(!viewer||follow){main.lens=null;main.zoom=1;}groups=[];pan.clear();armed='';selectedWorker=null}
 if(viewer&&follow){let l=viewer.lens;main.lens=l?.id===g.camera&&(g.front||l.zoom>1)?l.point:null;main.zoom=main.lens?l.zoom:1}
 if(viewer&&!follow&&!main.lens)main.lens=g.front||{x:90,y:58}
 const s=viewer&&view===1?g.ai:g.me
 main.view=mini.view=viewer&&view===2?2:s.id
 if(!viewer)paintSquads();main.target=point
 const total=s.pop
 const workers=s.workers*s.spec('worker').supply+sum(s.jobs,j=>j.k==='worker'?j.pop:0)
 const stats='<span>'+picture('U','mineral')+' <b>'+Math.floor(s.m)+'</b></span><span>'+picture('U','gas')+' <b>'+Math.floor(s.g)+'</b></span>'+
   '<span>总人口 <b>'+total+'/'+s.cap+'</b></span><span>农民人口 <b>'+workers+'</b></span><span>部队人口 <b>'+(total-workers)+'</b></span>'
 set('resources',viewer?replayStats():stats)
 set('timeControls','<b>'+clock(g.time)+'</b>'+(viewer?'<small>录像 · '+(g.end<0?clock(current.steps/10):outcome(g.end,g.me.id))+'</small>':link?(link.offline?btn('peer','重连','warn'):'<span class="mint">好友局 1×</span>'):g.fighting?'<span class="hot">实时交战</span>':btn('toggle',playing?'⏸':'▶','primary',false,playing?'暂停':'播放')+[5,10,20].map(n=>btn('skip '+n,'⏩ '+n)).join('')))
 set('frontline',viewer?'<span class="badge">'+(follow?'原始镜头':'自由镜头')+'</span>':g.fighting?
   g.fronts.map(f=>btn('switch '+f.id,'● '+f.name,(f.site==null?'':(f.site<7?0:1)===g.me.spawnSide?'friendly ':'hostile ')+(f===g.front?'on':''))).join('')+btn('switch macro','切屏运营',g.macro?'on':''):'')
 set('guide',armed?targetHint():practice?trainingHint():(viewer?'':g.front?(mobile()?'单指框选 · 双指缩放移屏':'滚轮缩放 · 边缘移屏 · Shift 追加指令'):(g.macro?'全局视角':matchMedia('(pointer:coarse)').matches?'单指框选 · 双指缩放移屏':styles[style]+' · '+(link?'好友对战':playing?'正常推进':'暂停'))))
 set('intel',(mobile()?'':intel(s,false))+intel(g.sides[1-s.id],!(viewer&&view===2)))
 if(viewer){
 set('commands',replayDetails())
 main.freeView=!follow
 set('tabs',btn('toggle',playing?'⏸ 暂停':'▶ 播放','primary')+btn('prev','上一战')+btn('next','下一战')+[.5,1,2,4].map(n=>btn('speed '+n,n+'×',speed===n?'on':'')).join('')+['我方','对手','全图'].map((x,i)=>btn('view '+i,x,view===i?'on':'')).join('')+btn('follow',follow?'跟随原镜头':'自由观察',follow?'on':'')+btn('fitReplay','全景'))
 if(!el('scrub')){el('tools').innerHTML='<input id="scrub" type="range" min="0" max="'+current.steps+'" step="1"><b>'+clock(current.steps/10)+'</b>';el('scrub').oninput=(e:any)=>{playing=false;seek(+e.target.value)}}
 ;(el('scrub') as HTMLInputElement).value=String(g.step)
 }else{
 if(selectedWorker&&!s.units.some(u=>u.id===selectedWorker&&!u.dead&&!u.builder&&!u.cargo))selectedWorker=null
 main.builder=selectedWorker
 const macroTools=categories.map((x,i)=>btn('tab '+i,x,tab===i?'on':'')).join('')+
    (!practice&&strategies[race+enemy]?btn('tab 3','战术建议',tab===3?'on':''):'')+
    macroBar()+(selectedWorker?'<span class="buildAt">建造 · '+placementLabel(selectedWorker,null)+'</span>':'')+
    (base!=null||selectedWorker?btn('clear',selectedWorker?'结束指定建造':'取消选中','plain'):'')
 const combatTools=mobile()?'':btn('all','全选部队','armyAll')+btn('local','本线全军')
 set('tabs',(g.front?combatTools:macroTools)+(main.zoom>1?btn('fitMap',g.front?'重置视角':'显示全图'):'')+
   (g.offered?btn('accept','接受投降','primary')+btn('deny','继续'):''))
 el('app').querySelector('.deck').classList.toggle('combat',!!g.front)
 let keys=[buildings(race),units(race),upgrades[race]][tab]
 let html=g.front?(mobile()?'<div class="battleNote"><b>实时交战</b><p>自动补充暂停<br>已有队列继续</p><p>切屏运营后可手动生产</p></div>':''):(tab===3?advicePanel():'<div class="cards layout" data-tab="'+tab+'">'+keys.map(k=>card(k)).join('')+'</div>')
 const previous=el('tools').querySelector<HTMLElement>('.cards')
 const offset=previous?.dataset.tab===String(tab)?previous.scrollLeft:0
 set('tools',html)
 const cards=el('tools').querySelector('.cards')
 if(cards&&cards!==previous)cards.scrollLeft=offset
 for(let x of el('tools').querySelectorAll<HTMLElement>('[data-fill]')){
   let k=x.dataset.fill,active=s.active(k)
   let total=s.all(k).length
   let pct=total?sum(active,b=>clamp((g.time-b.start)/(b.end-b.start),0,1))/total:0
   x.style.height=pct*100+'%';x.hidden=!pct
 }
 }
 drawMaps()
 stepUI=g.step
}
function seek(t){
 try{g=viewer.seek(t);render()}catch(e){playing=false;toast('录像数据不一致，已停止播放')}
}
function drawMaps(){
 main.preview=hover&&armed==='land'&&inspected[0]?{k:inspected[0].kind,p:hover,land:true}:hover&&armed.startsWith('build:')?{k:armed.slice(6),p:hover}:null
 main.draw(g,base??g.me.spawnSide*7)
 mini.draw(g,base??0,true)
 if(!viewer)positionMarkers(main,el('squads'),markerTeams)
 main.routes(g,el('routes') as HTMLCanvasElement)
}
function frame(now){
 if(!g||settled&&!viewer)return
 let dt=Math.max(0,now-last);last=now
 if(document.hidden)dt=0
 if(link&&link.offline&&!modal.open)set('timeControls','<b>'+clock(g.time)+'</b>'+btn('peer','重连','warn'))
 if(!link&&(viewer?playing:g.fighting||playing)){
 carry+=dt*(viewer?speed:1)
 while(carry>=100){
 carry-=100
 if(viewer){
 try{viewer.seek(g.step+1)}catch{toast('录像异常');playing=false;break}
 if(g.step>=current.steps){playing=false;break}
 }else{
 let fighting=g.fighting
 g.tick()
 if(g.checkpoint||fighting!==g.fighting||g.end!==-1){playing=false;carry=0;break}
 }
 }
 }else carry=0
 const edge=pan.direction(now)
 if(edge&&!modal.open&&(g.front||main.zoom>1||viewer&&!follow)){
 const {dx,dy}=edge,p=main.center
 const travel=.068*panRate*Math.min(dt,100)/(Math.hypot(dx,dy)*main.zoom)
 const x=clamp(p.x+dx*travel,main.bounds.w/2-g.margin,180+g.margin-main.bounds.w/2)
 const y=clamp(p.y+dy*travel,(main.terrainId==null?0:4)-g.margin+main.bounds.h/2,(main.terrainId==null?116:110)+g.margin-main.bounds.h/2)
 if(Math.abs(x-p.x)+Math.abs(y-p.y)>.00001)setLens({x,y})
 }
 if(stepUI!==g.step)render()
 else{drawMaps()}
 if(!settled||viewer)timer=requestAnimationFrame(frame)
}
function splitBox(){
 let team=selectedTeam()
 dialog('分兵 · 选择新编组成员',[...new Set(team.map(u=>u.kind))].map(k=>{
 let a=team.filter(u=>u.kind===k),n=a.filter(u=>splitList.includes(u.id)).length
 return '<div class="line"><b class="grow">'+picture(race,k)+'</b>'+btn('divide '+k+' -5','−5')+btn('divide '+k+' -1','−1')+'<em>'+n+' / '+a.length+'</em>'+btn('divide '+k+' 1','+1')+btn('divide '+k+' 5','+5')+'</div>'
 }).join('')+btn('detach','新建编组','primary',!splitList.length||splitList.length===team.length))
}
const lessons=[
 ['推进与快进','▶ 正常推进，⏩ 前进 5、10 或 20 秒。快进结束后恢复原播放状态。运营和侦察不会弹窗。对手会根据侦察到的产能和集结兵力调整计划，发现一波迹象会优先暴兵回防。'],
 ['三页共用指令顺序','点建筑图像后在地图放置，点 + 自动选址。点单位或研究卡片加入队列，− 从末尾移除，队列空时直接取消正在建造或生产的项目。前置建筑开工后即可加入下一步。有战术建议时，先看本轮的生产和移动指令，点“执行本轮”只执行一次。矿物或瓦斯不足时等待，生产建筑被占用、前置未完成或人口不足时先执行后续指令。研究完成后传送门自动转为折跃门，新传送门完工即转换。绿条为折跃，黄条为冷却。'],
 ['自动运营的两项任务','农民、人口分别空闲 1 秒后自动补，优先用资源。开矿、产兵、升级由你决定。点矿区指定位置，或选中农民点建造，在金色标记附近施工。注意供能和菌毯。在运营面板点技能再点目标。时空提速只由你手动施放。轨道指挥部可以呼叫矿骡、扫描或投放补给。新矿会从其他矿区调入农民。虫后可注卵或铺菌毯。菌毯逐渐扩大，新芽前 7 秒可直接攻击。每颗肿瘤只能传播一次。'],
 ['六个常规指令','用“移动”派农民探路，途中不开火。选“攻击”再点前方，部队遇敌自动开火。点敌人反方向，部队在射击间隔后撤。“停止”会立即清空已选单位的指令并停火。“坚守”留在原地还击。“集火”优先打高价值单位，“扰矿”优先打农民。'],
 ['先手决定战局','点右下角“主动交战”再点地图，或等任一方造成伤害。战斗实时推进，不能暂停。未选择时默认控制全军，框选只控制所选单位。闪现和兴奋剂集体施放，耗能技能每次只放一次。按住 Shift 追加指令。大厅设置可开启智能施法。'],
 ['切屏与多线','切屏立即生效，点全局地图的交战圈返回战场。滚轮缩放，鼠标移到边缘平移，四角斜移。离屏延续上条指令。开窗即停自动补给，手动队列继续，切回运营也要自己补。每线静默 5 秒关窗，全部关闭后暂停。'],
 ['侦察和编队','单击单位或建筑，左键框选优先选单位，右键拖动平移，滚轮缩放。气泡重叠时移到目标气泡上方。点气泡选编队，也可以给编号绑定按键。按编队键选择，Ctrl 加编队键替换，Shift 加编队键追加。按住 Shift 点击编队可多选合兵。选择编队时，非交战状态会暂停，交战继续。拉农民避险后点返回采矿。装卸、布陷阱和架坦克可在开战前完成。'],
 ['地图与堵口','金色标记指示坡口。二矿可正面出击或转向四矿，三矿有独立出口。矿后可站兵，地图外围仅空军能通行。部分外矿在单层高台上，低地需要空中或高地视野。选中能对地攻击的单位，点击金框岩石或用攻击、集火击碎它，即可打开通道。自动选址时，人族用补给站和兵营封主矿，选中补给站可升降。星灵堵二矿正面留缝，侧路仍需防守，异虫不堵口。选中两座空闲的人族生产建筑可以交换挂件。'],
 ['识破隐形','星灵靠观察者、已供能的光子炮台或先知启示，人类用渡鸦、导弹塔或轨道扫描，异虫用眼虫或孢子爬虫。侦测建筑需要完工。感应塔只预警位置。选中侦测单位可查看范围。'],
 ['开关与好友对战','自动补农民可关闭，自动补人口独立运行。交战只暂停自动补充。好友对战由房主发邀请，好友回传应答。双方始终实时推进，退出交战也不停。失联超过 30 秒无结果。有效对局与单机共用 MMR，自动补农民偏好分开保存。'],
 ['取胜与复盘','消灭全部建筑或接受对手投降。20:00 按存活部队和农民价值结算，1 气折 3 矿，同值平局。结算可回看，拖动时间轴或导出分享。'],
 ['试试主矿拦截','练习局不计分。第一关守住主矿，消灭空投部队后自动进入第二关。接着练习拉农民、返回采矿和分兵合兵。']
]
function trainingHint(){
 const h=g.training.hint
 if(mobile())return h.replace('按住 Shift 点击','开启多选，轻触')
 const select=keys.label('all')
 return select?h.replace('点全选部队','按 '+select+' 全选部队'):h
}
function instructions(){
 if(!mobile())return [['设置快捷键','默认没有快捷键。点下方“设置快捷键”，在“常用”里点“全选部队”旁的“未设置”，按 F2。再点“攻击”旁的“未设置”，按 A。返回后，练习时按 F2、A，再点地图目标即可进攻。也可以跳过设置，全程用鼠标操作。<br><br>在大厅设置或对局顶部“按键”中可以修改。建筑、单位、研究只响应当前页面，每按一次加入一个，建筑自动选址。生产列表可用滚轮左右浏览，右下操作区可上下滚动。边缘移屏速度可在大厅设置中调整。'],...lessons]
 return lessons.map(([title,body])=>[title,title==='侦察和编队'?
   '轻触选择，单指拖动框选，双指缩放和移动地图。点编队气泡选中部队，开启多选后点另一队，再点合兵。用编队编号保存或追加成员。横屏时左侧运营，右上看敌情，右下操作。左右两栏均可上下滑动。':
   body.replace('按住 Shift 追加指令','点“追加指令”后连续选目标').replace('滚轮缩放，鼠标移到边缘平移，四角斜移','双指捏合缩放，双指拖动平移').replace('点右下角','点操作栏的')])
}
function lesson(){
 const pages=instructions()
 tutorial=Math.min(tutorial,pages.length-1)
 const [title,body]=pages[tutorial]
 dialog((tutorial+1)+' / '+pages.length+'　'+title,'<p>'+body+'</p><div class="tools">'+(!mobile()&&!tutorial?btn('editKeys lesson','设置快捷键','primary'):'')+btn('skipTeach','跳过教学')+(tutorial?btn('previous','上一步'):'')+(tutorial===pages.length-1?btn('practice','进入练习','primary'):btn('nextLesson','下一步','primary'))+'</div>')
}
function invite(){
 dialog('要进入新手教程吗？','<p>了解生产队列、编队和实时交战，再练习拦截空投。教学不影响战绩。</p><div class="tools">'+btn('skipTeach','暂时跳过')+btn('teach','进入新手教程','primary')+'</div>')
}
function learned(){try{localStorage.setItem(teachKey,'true')}catch{}}
const keys=new Hotkeys()
let keySection=0,keyRace='P',listening=-1,keyReturn=''
function showKeys(message=''){
 const old=el('keyList')?.scrollTop||0
 const picker=keySection>=3?'<div class="tools keyRaces">'+[...'TZP'].map(r=>btn('keyRace '+r,clans[r],keyRace===r?'on':'')).join('')+'</div>':''
 const rows=actions.map((item,i)=>{
   if(item.section!==keySection||item.race&&item.race!==keyRace)return ''
   const name=keys.label(item.action,item.race)
   return '<div class="keyRow" data-binding="'+item.id+'"><span>'+item.name+'</span>'+
    btn('listen '+i,listening===i?'请按键…':name||'未设置',listening===i?'on':'')+
    btn('unbind '+i,'清除','plain',!name)+'</div>'
 }).join('')
 const hint=keySection===1?'按编队键选择，Ctrl 加该键替换，Shift 加该键追加。':
   keySection>=4&&keySection<=6?'只在对应页面生效。每按一次加入一个，建筑自动选址。':
   '点击“未设置”或已有按键后按下新键。浏览器可能会占用部分功能键。'
 dialog('快捷键设置','<div class="keyTabs">'+sections.map((s,i)=>btn('keyPage '+i,s,keySection===i?'on':'')).join('')+
   '</div>'+picker+'<p class="keyHelp" role="status">'+(message||hint)+'</p><div id="keyList">'+rows+'</div>'+
   '<div class="tools keyFooter">'+btn('keyDone',keyReturn==='lesson'?'返回教程':keyReturn==='settings'?'返回设置':'返回游戏','primary')+
   (listening>=0?btn('keyStop','取消录入'):'')+'<small>修改后自动保存在本机</small></div>')
 el('keyList').scrollTop=old
}
function editKeys(from:string){
 keySection=0;keyRace=g?race:ownChoice==='R'?'P':ownChoice
 keyReturn=from;listening=-1
 showKeys()
}
function updateBinding(i:number,code:string){
 const item=actions[i],error=keys.change(item,code)
 listening=-1
 showKeys(error||(code?named(item)+' 已设置为 '+keyText(code):'已清除「'+named(item)+'」的按键'))
 if(g)render()
}
function handleKey(e:KeyboardEvent){
 if(e.isComposing||mobile())return
 if(modal.open){
   if(listening<0||!el('keyList'))return
   e.preventDefault()
   if(e.repeat||['Shift','Control','Meta','Alt'].includes(e.key))return
   if(e.shiftKey||e.ctrlKey||e.metaKey||e.altKey){showKeys('请单独按一个键，Ctrl 和 Shift 用于编队和追加指令');return}
   updateBinding(listening,e.code)
   return
 }
 if(!g||settled||viewer||e.altKey||e.metaKey||
   (e.target as Element)?.closest('input,textarea,select,[contenteditable]'))return
 const item=keys.find(e.code,race,g.front?-1:tab)
 // Space on a focused HTML button otherwise repeats the last mouse action.
 if(e.code==='Space'&&!e.ctrlKey)e.preventDefault()
 if(!item)return
 const a=item.action
 const group=a.startsWith('recall ')
 if(e.ctrlKey&&!group)return
 e.preventDefault()
 if(e.repeat)return
 if(group){commandKey(a.slice(-1),e.ctrlKey,e.shiftKey);return}
 if(a==='cancel'){if(!armed)choose([]);armed='';render();return}
 // Exactly the same visible and enabled actions as the pointer, including
 // prerequisite locks, combat camera, active production tab and P2P clock.
 const button=document.querySelector<HTMLButtonElement>('.deck button[data-a="'+a+'"]:not(:disabled)')
 if(button?.getClientRects().length)act(a,e.shiftKey)
}
function panSettings(){
 if(mobile())return ''
 return '<label class="line" for="panSpeed"><b>边缘移屏速度</b><input id="panSpeed" type="range" min="0.5" max="4" step="0.25" value="'+panRate+'"><output id="panValue">'+panRate+' 倍</output></label>'+
   '<p>默认 2 倍。放慢鼠标或停在地图边缘即可移屏，快速移向操作栏会略过边缘。</p>'
}
document.addEventListener('input',e=>{
 const input=e.target as HTMLInputElement
 if(input.id!=='panSpeed')return
 panRate=panSpeed(input.valueAsNumber)
 el('panValue').textContent=panRate+' 倍'
 try{localStorage.setItem(panKey,String(panRate))}catch{toast('浏览器未允许保存移屏速度')}
})
function settings(){
 dialog('游戏设置',(mobile()?'':'<div class="line"><b>键盘操作</b>'+btn('editKeys settings','快捷键设置','primary')+'</div>')+panSettings()+'<div class="line"><b>AI 智能施法辅助</b>'+
   btn('assist',profile.assist?'已开启':'已关闭',profile.assist?'on':'')+'</div>'+
   '<p>交战时自动判断受伤闪现、冲锋、兴奋剂、隐形、棱镜校准、输血和范围技能。需要相应科技、视野、能量和冷却就绪。</p>'+
   '<p>手动指令优先，排队期间不会接管。运营技能仍由你施放。新对局生效，教学关闭辅助。</p>'+
   '<div class="line">游戏音效'+soundBtn()+'</div>')
}
function act(code,shift=false){
 const [a,k,z]=code.split(' '),n=+k
 if(a==='editKeys'){if(!mobile())editKeys(k);return}
 if(a==='listen'||a==='keyStop'){listening=a==='listen'?n:-1;showKeys();return}
 if(a==='keyRace'||a==='keyPage'){
   if(a==='keyPage')keySection=n
   else keyRace=k
   listening=-1;el('keyList').scrollTop=0;showKeys();return
 }
 if(a==='unbind'){updateBinding(n,'');return}
 if(a==='keyDone'||a==='close'&&modal.open&&el('keyList')){
   listening=-1
   if(keyReturn==='settings')settings()
   else if(keyReturn==='lesson')lesson()
   else {modal.close();render()}
   return
 }
 if(a==='multi'){multi=!multi;render();return}
 if(a==='append'){append=!append;render();return}
 if(a==='cancelTarget'){armed='';append=false;render();return}
 if(a==='peer'){room();return}
 if(a==='offer'||a==='connect'){signal(a==='offer');return}
 if(a==='copySignal'){
   const field=el('signalOut') as HTMLTextAreaElement
   field.select()
   if(navigator.clipboard)navigator.clipboard.writeText(field.value).then(()=>toast('已复制')).catch(()=>toast('请手动复制已选文字'))
   return
 }
 if(link&&['toggle','skip','speed'].includes(a))return
 if(a==='close'){if(link&&!link.match){link.stop();link=null}if(practice&&settled){lobby();return}modal.close();if(!g&&modal.querySelector('[data-a=skipTeach]'))learned();return}
 if(a==='map'){mapIndex=n;lobby();return}
 if(a==='settings'){settings();return}
 if(a==='assist'){profile.assist=!profile.assist;persist();lobby();settings();return}
 if(a==='audio'){sound=!sound;if(sound)ac??=new AudioContext();tone();lobby();settings();return}
 if(['race','foe','style'].includes(a)){if(a==='race')ownChoice=k;if(a==='foe')foeChoice=k;if(a==='style')style=n;lobby();return}
 if(a==='reset'){dialog('删号重开','<p>清除本游戏昵称、战绩和本地录像，MMR 重置为 2500。</p>'+btn('erase','确认重置','warn'));return}
 if(a==='erase'){if(persist(freshProfile())){profile=freshProfile();try{localStorage.removeItem(tapeKey);localStorage.removeItem(teachKey)}catch{}lobby();invite()}return}
 if(a==='records'){dialog('战绩与本地档案','<p>'+escape(commander())+' · '+profile.games+' 局　'+profile.wins+' 胜　'+Math.round(profile.mmr)+' MMR</p>'+profile.recent.map(x=>'<div class="line">'+escape(x.slice(0,3).join('　'))+'　对手 '+escape(x[4])+'　'+Math.round(Number(x[3]))+'</div>').join('')+'<div class="tools">'+btn('backup','导出档案')+btn('restore','恢复档案')+'</div>');return}
 if(a==='backup'){download('玩家档案.json',JSON.stringify(profile));return}
 if(a==='restore'||a==='import'){loadFile(a==='restore');return}
 if(a==='library'){library();return}
 if(a==='play'||a==='teach'){
 if(a==='teach'){learned();tutorial=0;lesson()}else start()
 return}
 if(a==='skipTeach'||a==='practice'){learned();modal.close();if(a==='practice')start(true);return}
 if(a==='nextLesson'||a==='previous'){tutorial+=a==='previous'?-1:1;lesson();return}
 if(a==='manual'){dialog('操作指南',instructions().slice(0,-1).map(([t,x])=>'<h3>'+t+'</h3><p>'+x+'</p>').join(''));return}
 if(a==='home'){lobby();return}
 if(a==='export'||a==='watch'||a==='share'){let data=k?tapes()[n]:current;if(a==='export')download('对局-'+data.opt.seed+'.json',JSON.stringify(data));else if(a==='watch')watch(data);else share(data);return}
 if(a==='fitMap'){setLens(g.front?main.project(g.front):{x:90,y:58},1);render();return}
 if(a==='toggle'){
 if(commanding){armed='';resumeWhenDone=false;closeCommands()}
 if(!viewer&&(g.fighting))return
 if(viewer&&g.step===current.steps)seek(0)
 playing=!playing;if(!viewer)g.record(playing?'play':'pause');last=performance.now();carry=0
 }
 if(viewer){
 if(a==='speed')speed=n
 if(a==='clearView')main.chosen=[]
 if(a==='view')view=n
 if(a==='fitReplay'){follow=false;main.zoom=1;main.lens=null}
 if(a==='follow'){follow=!follow;if(!follow)main.lens=main.lens||g.front||{x:90,y:58}}
 if(a==='prev'||a==='next'||a==='rewind')seek(a==='prev'?[...current.battles].reverse().find(x=>x<g.step)??0:a==='next'?current.battles.find(x=>x>g.step)??current.steps:0)
 render();return}
 if(a==='quit'){dialog('确认认输？','<p>本局将按失败结算 MMR。</p>'+btn('resign','确认认输','warn'));return}
 if(a==='resign')send('quit')
 if(a==='skip'&&!g.fighting){
   const resume=playing
   closeCommands();armed='';g.record('advance',n);g.advance(n)
   playing=resume&&!g.fighting&&!g.checkpoint&&g.end<0
   carry=0;last=performance.now()
 }
 if(a==='tab'){
   inspected=[];tab=n;armed='';closeCommands()
   if(tab===3){selectedWorker=null;base=null}
 }
 if(a==='adopt'&&tab===3&&!practice&&!g.front&&preview){
   const before=g.commands.length
   if(link){
     for(const k of preview.items)link.command('buy',{k})
     if(preview.inject)link.command('ability',{k:'inject',point:preview.inject})
     if(preview.target)link.command('order',{members:preview.members,point:preview.target,k:'attack'})
     toast('已发送建议指令');return
   }
   applyAdvice(g,preview)
   const count=g.commands.length-before
   toast(count?'已执行 '+count+' 条指令':'当前条件已变化，请查看最新建议')
 }
 if(a==='switch')send('switch',{to:k==='macro'?k:n})
 if(a==='arm'){appendTarget=shift;if(!/^(order|skill|ability):/.test(k))closeCommands();armed=armed===k?'':k;modal.close()}
 if(a==='clear'){base=null;choose([])}
 if(a==='workers'){
   const enabled=!g.me.autoWorkers
   if(send('workers',{enabled})&&!practice)try{localStorage.setItem(workerKey(!!g.opt.peer),JSON.stringify(enabled))}catch{}
 }
 if(a==='lane')lane=lane===2?-1:lane+1
 if(a==='buy'||a==='morph'){
   const building=buildings(race).includes(k)&&!g.me.spec(k).addon&&!evolve[k]
   const worker=building?selectedWorker:null
   if(send('buy',{k,site:base,worker,ids:a==='morph'?selectedTeam().map(u=>u.id):undefined})&&building){
     const {site}=g.me.placement(k,link?{site:base,worker}:g.me.queue.at(-1))
     toast('已加入建造队列 · '+(worker?placementLabel(worker,null):site==null?'等待矿区':zone(site)))
   }
 }
 if(a==='injectBase'){
   const b=g.me.bases.find(b=>b.id===n)
   if(b)send('ability',{k:'inject',point:{x:b.x,y:b.y},ids:sourceIds()})
 }
 if(a==='liftOff')send('liftOff',{ids:sourceIds()})
 if(a==='swap')send('swap',{ids:sourceIds()})
 if(a==='depot')send('depot',{ids:sourceIds()})
 if(a==='minus')send('minus',{k})
 if(['accept','deny'].includes(a))send(a)
 if(a==='workerSelect'){
  const workers=chosen().filter(u=>u.kind==='worker'&&!u.builder)
  if(workers.length===1){act('chooseWorker '+workers[0].id);return}
  dialog('选择建造农民','<div class="tools">'+workers.map(u=>btn('chooseWorker '+u.id,'#'+u.id+'　('+Math.round(u.x)+','+Math.round(u.y)+')')).join('')+'</div>');return
 }
 if(a==='chooseWorker'){
   selectedWorker=n;base=null;tab=0;modal.close();closeCommands()
   toast('选择建筑 · '+placementLabel(n,null))
 }
 if(a==='pull'){
 let count=g.me.miners.filter(u=>u.site===(base??g.me.home.site)).length
 dialog('拉出农民','<p>可用 '+count+' 人 · 脱离采矿后单独成组</p><input type="range" min="1" max="'+count+'" value="1" id="amount"> <b id="count">1</b><div class="tools">'+btn('take','拉出指定人数','primary')+btn('take '+count,'全部避险')+'</div>')
 el('amount').oninput=(e:any)=>el('count').textContent=e.target.value;return
 }
 if(a==='take'){send('pull',{site:base??g.me.home.site,n:n||+(el('amount') as HTMLInputElement).value});modal.close()}
 if(a==='dismiss')choose([])
 if(a==='all'||a==='local'){
    const team=(a==='all'?available():g.local).filter(u=>!['worker','cap','queen','transportCap'].includes(u.kind))
    if(team.length)choose(team)
    else toast('当前没有可选的战斗部队')
 }
 if(a==='bindKey'){
   const buttons=(type)=>bindings.digits.map(key=>btn(type+' '+key,key)).join('')
   dialog('编队编号','<p>选择编号替换编队</p><div class="tools">'+buttons('replaceGroup')+'</div><p>选择编号追加单位</p><div class="tools">'+buttons('appendGroup')+'</div>');return
 }
 if(a==='replaceGroup'||a==='appendGroup'){modal.close();commandKey(k,a==='replaceGroup',a==='appendGroup');return}
 if(a==='merge')send('merge',{groups})
 if(a==='split'){splitList=[];splitBox();return}
 if(a==='divide'){
 let units=selectedTeam().filter(u=>u.kind===k)
 if(+z>0)splitList.push(...units.filter(u=>!splitList.includes(u.id)).slice(0,+z).map(u=>u.id))
 else for(let u of units.filter(u=>splitList.includes(u.id)).slice(0,-z))splitList.splice(splitList.indexOf(u.id),1)
 splitBox();return}
 if(a==='detach'){send('split',{groups,ids:splitList});modal.close()}
 if(a==='order'){
   armed='';appendTarget=false
   if(k==='stop'){shift=false;append=false}
 }
 if((a==='order'||a==='skill')&&send(a,{groups,k,shift:shift||append,site:base??g.me.home.site,point:k==='blast'?undefined:point||g.front||undefined,lane}))closeCommands()
 render()
}
document.addEventListener('click',(e:any)=>{let b=e.target.closest('button[data-a]');if(!b||b.disabled)return
 const [type,id]=b.dataset.a.split(' ')
 if(type==='group'){choose(available().filter(u=>u.group===Number(id)),e.shiftKey||multi);render()}
 else if(type==='recall'&&multi){choose(bindings.recall(id,selectable()),true);render()}
 else if(type==='recall')commandKey(id,e.ctrlKey,e.shiftKey)
 else act(b.dataset.a,e.shiftKey)})
modal.oncancel=e=>{e.preventDefault();act('close')}
document.addEventListener('visibilitychange',()=>last=performance.now())
document.addEventListener('keydown',handleKey)
if(embedded)watch(validate(JSON.parse(embedded)));else {lobby();if(!stored(teachKey,false))invite()}
