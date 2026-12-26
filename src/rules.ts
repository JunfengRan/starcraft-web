export const clans = { P: '星灵', Z: '异虫', T: '人类' }
export const styles = ['一波', '压制', '运营', '偷经济']
export const desc = [
  '集中资源扩充兵力，抓住时机发动一次决定性进攻',
  '前置产能，用小股部队持续牵制',
  '稳步扩张，保持兵力和科技平衡',
  '抢先开矿，优先增加农民，发展经济',
]
export const W = 180,
  H = 116
export const points = [
  [16, 93],
  [39, 78],
  [24, 48],
  [51, 102],
  [47, 18],
  [78, 72],
  [77, 21],
]
export const sites = points
  .concat(points.map(([x, y]) => [W - x, H - y]))
  .map(([x, y], id) => ({
    x,
    y,
    id,
    name: id % 7 < 5 ? ['主矿', '二矿', '三矿', '四矿', '远矿'][id % 7] : id % 7 === 5 ? '河谷' : '外环',
  }))
export type XY = { x: number; y: number }
export const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y)
export const clamp = (x, l, h) => Math.min(h, Math.max(l, x))
export const clock = (s: number) =>
  [Math.floor(s / 60), Math.floor(s % 60)].map((x) => ('0' + x).slice(-2)).join(':')
export function rng(seed: number) {
  let n = seed >>> 0
  const next = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
  return Object.assign(next,{state:()=>n})
}
export function match(m, r) {
  const p = r()
  if (p < 0.05) return [m + 1000, 2]
  if (p < 0.15) return [m + 500, 1]
  let d
  do d = Math.round(Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()) * 200)
  while (d === 500 || d === 1000)
  return [m + d, 0]
}
// The logarithmic schedule sets the equal-rating change, not a cap on upsets.
export const equalChange = (n: number) => Math.max(20, 200 - (180 * Math.log(n)) / Math.log(50))
export const expectedScore = (p: number, a: number) => 1 / (1 + 10 ** ((a - p) / 400))
export function elo(n: number, p: number, a: number, won: boolean) {
  return 2 * equalChange(n) * (Number(won) - expectedScore(p, a))
}
export function risk(m) {
  let x = clamp((6000 - m) / 1000, 0, 7),
    k = Math.floor(x),
    q = [0, 2, 5, 10, 17, 26, 37, 40, 40]
  return (q[k] + (q[k + 1] - q[k]) * (x - k)) / 100
}
export function error(m, r) {
  let p = risk(m),
    v = r()
  return v < p / 4 ? -1 : v < p ? 5 * (1 + Math.floor(r() * 3)) : 0
}
export const slots = (m) => (m >= 5500 ? 3 : m >= 4000 ? 2 : 1)
// The flooded chasm has three crossings. The northern bridge is narrow.
export const gaps = [
  [21, 1.95],
  [58, 10],
  [95, 6],
]
export function ravine(x: number) {
  return 90 + Math.sin(x * 0.113) * 3
}
export const blocked = (x, y) =>
  Math.abs(x - ravine(y)) < 6 && !gaps.some(([a, b]) => Math.abs(y - a) < b)
export function waypoint(a, b, lane = -1) {
  if (a.air) return b
  let side = Math.sign(b.x - 90)
  if (Math.abs(b.x - 90) < 10 || (a.x - 90) * side >= 10) return b
  const [mid, width] =
    lane >= 0
      ? gaps[lane]
      : [...gaps].sort(
          ([y], [z]) =>
            dist(a, { x: 90, y }) +
            dist(b, { x: 90, y }) -
            dist(a, { x: 90, y: z }) -
            dist(b, { x: 90, y: z }),
        )[0]
  const y = mid + (((a.id || 0) % 7) - 3) * Math.min(1.02, (width - 0.71) / 3)
  if ((a.x - 90) * side < -10 && Math.abs(a.y - y) > 0.6) return { x: 90 - side * 10, y }
  return { x: 90 + side * 11, y }
}
export const D: Record<string,any>={}
export const roster = {
 P:'blade ray adept heavy spire oracle wing prism sentry templar dark archon observer nova void tempest carrier mothership'.split(' '),
 Z:'mite queen shell needle bat bomb cap overseer ravager lurker ultra corrupt brood viper infestor host transportCap'.split(' '),
 T:'rifle armor buggy tank lift jet racer reaper ghost mine thor liberator raven banshee cruiser hellbat'.split(' ')
}
export const tech={P:['core','vc','vr','vs','forge','bay','beacon','archive','shrine','battery'],Z:['nest','burst','den','sky','evo','lair','pit','hive','cave','lurkerDen','greater','spore','nydus','worm'],T:['fac','port','twin','lab','flab','ftwin','slab','stwin','eng','armory','academy','fusion','orbital','planet','turret','sensor']}
export const buildings=r=>['base','gas',...r==='Z'?[]:['cap'],'gate','gun',...tech[r]]
export const units=r=>['worker',...roster[r]]
export const upgrades={P:[],Z:[],T:[]}
const variants:any={P:{},T:{},Z:{}}
export const cost=(r,k)=>variants[r]?.[k]||D[k]
function build(k,name,m,g,t,req='',hp=500,shield=0){D[k]={k,name,m,g,t,req,hp,shield,armor:1}}
build('tumor','菌毯肿瘤',0,0,0,'',50)
build('base','指挥中心',400,0,71,'',1500)
build('cap','补给站',100,0,21,'',400)
build('gas','精炼厂',75,0,21,'',500)
build('gate','兵营',150,0,46,'cap',1000)
build('gun','地堡',100,0,29,'gate',400)
build('core','控制芯核 BY',150,0,36,'gate',550,550)
build('vc','光影议会 VC',150,100,36,'core',500,500)
build('vr','机械台 VR',150,100,46,'core',450,450)
build('vs','星门 VS',150,150,43,'core',600,600)
build('forge','锻炉',150,0,32,'cap',400,400)
build('bay','机械研究所',150,150,46,'vr',500,500)
build('beacon','舰队航标 VF',300,200,43,'vs',500,500)
build('archive','圣堂文库',150,200,36,'vc',500,500)
build('shrine','黑暗圣坛',100,250,71,'vc',500,500)
build('battery','护盾充能器',100,0,29,'core',150,150)
build('nest','蟑螂温室',150,0,39,'gate',850)
build('burst','爆虫巢穴',100,50,43,'gate',850)
build('den','刺蛇巢',100,100,29,'lair',850)
build('sky','尖塔',200,200,71,'lair',850)
build('evo','进化腔',75,0,25,'base',750)
build('lair','虫穴',150,100,57,'gate',2000)
build('pit','感染深渊',100,100,36,'lair',850)
build('hive','主巢',200,150,71,'pit',2500)
build('cave','雷兽窟',150,200,46,'hive',850)
build('lurkerDen','潜伏者巢',100,150,57,'den',850)
build('greater','巨型尖塔',100,150,71,'sky hive',1000)
build('spore','孢子爬虫',75,0,21,'gate',300)
build('fac','重工厂',150,100,43,'gate',1250)
build('port','星港',150,100,36,'fac',1300)
for(const [prefix,parent] of [['','gate'],['f','fac'],['s','port']]){
 for(const lab of [true,false]){
 let k=prefix+(lab?'lab':'twin')
 build(k,D[parent].name+(lab?'实验室':'反应堆'),50,lab?25:50,lab?18:36,parent,400)
 D[k].addon=parent
 }}
build('eng','工程站',125,0,25,'base',850)
build('armory','军械库',150,100,46,'fac',750)
build('academy','幽灵军校',150,50,29,'gate',1250)
build('fusion','聚变芯体',150,150,46,'port',750)
build('orbital','轨道指挥部',150,0,25,'gate',1500)
build('planet','行星要塞',150,150,36,'eng',1500)
build('sensor','感应塔',100,50,18,'eng',250)
build('nydus','坑道网络',150,150,36,'lair',850)
build('worm','坑道虫',75,75,14,'nydus',300)
build('turret','导弹塔',100,0,18,'eng',250)
export const evolve={orbital:'base',planet:'base',lair:'base',hive:'lair',greater:'sky'}
function variant(r,k,name,m,t,hp,shield=0,req=''){ variants[r][k]={...D[k],name,m,t,hp,shield,req} }
variant('P','base','星灵枢纽',400,71,1000,1000)
variant('P','cap','水晶塔',100,18,200,200)
variant('P','gate','传送门 BG',150,46,500,500,'cap')
variant('P','gas','吸纳舱',75,21,300,300)
variant('P','gun','光子炮台',150,29,150,150,'forge')
variant('Z','base','孵化场',275,71,1500)
variant('Z','gate','分裂池',200,46,1000)
variant('Z','gas','萃取房',25,21,500)
variant('Z','gun','脊针爬虫',100,36,300,0,'gate')
// k name source prerequisites, minerals gas seconds supply life shields armor,
// damage range speed cooldown, flags (F flying, A anti-air, X air only, H armored), splash, hits, armored/light bonus
function unit(k,name,factory,req,m,g,t,supply,hp,shield,armor,atk,range,speed,reload,flags='',aoe=0,hits=1,heavy=0,light=0){
 D[k]={k,name,factory,req,m,g,t,supply,hp,shield,armor,atk,range,speed,reload,air:flags.includes('F'),aa:flags.includes('A'),onlyAir:flags.includes('X'),heavy:flags.includes('H'),aoe,hits,bonus:heavy,light}
}
unit('worker','SCV','base','',50,0,12,1,45,0,0,5,0.2,3.94,1.07)
variant('P','worker','探机',50,12,20,20)
variant('Z','worker','工蜂',50,12,40)
unit('blade','狂热者','gate','',100,0,27,2,100,50,1,8,0.1,3.15,.86,'',0,2)
unit('ray','追猎者','gate','core',125,50,30,2,80,80,1,13,6,4.13,1.34,'AH',0,1,5)
unit('adept','使徒','gate','core',100,25,30,2,70,70,1,10,4,3.5,1.61,'',0,1,0,12)
unit('sentry','机械哨兵','gate','core',50,100,23,2,40,40,1,6,5,3.15,.71,'A')
unit('templar','高阶圣堂武士','gate','archive',50,150,39,2,40,40,0,4,6,2.82,1.25)
unit('dark','黑暗圣堂武士','gate','shrine',125,125,39,2,40,80,1,45,.2,3.94,1.21)
unit('archon','执政官','gate','',0,0,9,4,10,350,0,25,3,3.94,1.25,'A',1.5)
unit('heavy','不朽者','vr','',250,100,39,4,200,100,1,20,6,3.15,1.14,'H',0,1,30)
unit('spire','巨像','vr','bay',300,200,54,6,200,150,1,10,7,3.15,1.07,'H',1.7,2,0,5)
unit('observer','观察者','vr','',25,75,21,1,40,20,0,0,0,2.82,1,'F')
unit('prism','折跃棱镜','vr','',250,0,36,2,100,100,0,0,0,4.13,1,'FH')
unit('nova','干扰者','vr','bay',150,150,36,4,100,100,1,0,0,3.15,1,'H')
unit('oracle','先知','vs','',150,150,37,3,100,60,0,15,4,5.6,.61,'F',0,1,0,7)
unit('wing','凤凰','vs','',150,100,25,2,120,60,0,5,5,5.95,.79,'FAX',0,2,0,5)
unit('void','虚空辉光舰','vs','',250,150,43,4,150,100,0,6,6,3.85,.36,'FAH',0,1,4)
unit('tempest','风暴战舰','vs','beacon',250,175,43,4,200,100,2,40,10,3.5,2.36,'FAH')
unit('carrier','航母','vs','beacon',350,250,64,6,300,150,2,5,8,2.62,2.14,'FAH',0,16)
unit('overlord','王虫','base','',100,0,18,0,200,0,0,0,0,.9,1,'FH')
variants.Z.cap={...D.overlord,k:'cap'}
unit('mite','跳虫 ×2','base','gate',50,0,17,.5,35,0,0,5,.1,4.13,.497)
unit('queen','虫后','base','gate',175,0,36,2,175,0,1,4,5,1.31,.71,'A',0,2)
unit('shell','蟑螂','base','nest',75,25,19,2,145,0,1,16,4,3.15,1.43,'H')
unit('needle','刺蛇','base','den',100,50,24,2,90,0,0,12,5,3.15,.59,'A')
unit('bat','异龙','base','sky',100,100,24,2,120,0,0,9,3,5.6,1.09,'FA',1.8)
unit('bomb','爆虫','base','burst',25,25,14,.5,30,0,0,16,.25,3.5,1,'',2.2,1,0,19)
unit('ravager','破坏者','base','nest',25,75,9,3,120,0,1,16,6,3.85,1.14)
unit('transportCap','运输王虫','base','lair',25,25,12,0,200,0,0,0,0,1.1,1,'FH')
unit('overseer','眼虫','base','lair',50,50,12,0,200,0,1,0,0,2.62,1,'FH')
unit('lurker','潜伏者','base','lurkerDen',50,100,18,3,200,0,1,20,8,4.13,1.43,'H',1.75,1,10)
unit('ultra','雷兽','base','cave',275,200,39,6,500,0,2,35,1,4.13,.61,'H',1.5)
unit('corrupt','腐化者','base','sky',150,100,29,2,200,0,2,14,6,4.725,1.36,'FAXH')
unit('brood','巢虫领主','base','greater',150,150,24,4,225,0,1,20,10,2.24,1.79,'FH',1.4)
unit('viper','飞蛇','base','hive',100,200,29,3,150,0,1,0,0,4.13,1,'FH')
unit('infestor','感染者','base','pit',100,150,36,2,90,0,0,0,0,3.15,1)
unit('host','虫群宿主','base','pit',100,75,29,3,160,0,1,0,0,3.15,1,'H')
unit('locust','蝗虫','base','',0,0,0,0,50,0,0,10,3,3.66,.43)
unit('rifle','陆战队员','gate','',50,0,18,1,45,0,0,6,5,3.15,.61,'A')
unit('armor','劫掠者','gate','lab',100,25,21,2,125,0,1,10,6,3.15,1.07,'H',0,1,10)
unit('buggy','恶火','fac','',100,0,21,2,90,0,0,8,5,5.95,1.79,'',1.7,1,0,6)
unit('tank','攻城坦克','fac','flab',150,125,32,3,175,0,1,15,7,3.15,.74,'H',0,1,10)
unit('lift','医疗运输机','port','',100,100,30,2,150,0,1,0,0,3.5,1,'FH')
unit('jet','维京战机','port','',150,75,30,2,135,0,0,10,9,3.85,1.43,'FAXH',0,2,4)
unit('racer','飓风','fac','flab',150,100,32,3,120,0,1,18,5,4.73,.71,'AH')
unit('reaper','死神','gate','',50,50,32,1,60,0,0,4,5,5.25,.79,'',0,2)
unit('ghost','幽灵','gate','lab academy',150,125,29,2,125,0,0,10,6,3.94,1.07,'A',0,1,0,10)
unit('mine','寡妇雷','fac','',75,25,21,2,90,0,0,125,5,3.94,29,'A',1.75)
unit('thor','雷神','fac','flab armory',300,200,43,6,400,0,1,30,7,2.62,.91,'AH',0,2)
unit('liberator','解放者','port','',150,125,43,3,180,0,0,5,5,4.72,1.29,'FAXH',1.5,2)
unit('raven','渡鸦','port','slab',100,150,34,2,140,0,1,0,0,4.13,1,'F')
unit('banshee','女妖','port','slab',150,100,43,3,140,0,0,12,6,3.85,.89,'F',0,2)
unit('cruiser','战列巡航舰','port','slab fusion',400,300,64,6,550,0,3,8,6,2.62,.16,'FAH')
unit('mothership','母舰','base','beacon',400,400,114,8,350,350,2,6,7,2.25,1.58,'FAH',0,8)
unit('hellbat','恶蝠','fac','armory',100,0,21,2,135,0,0,18,2,3.15,1.43,'',1.8)
unit('turretBot','自动炮台','port','',0,0,0,0,150,0,1,18,6,0,.57,'A')
unit('changeling','拟态雏虫','base','',0,0,0,0,5,0,0,0,0,3.15,1)
unit('broodling','巢虫','base','',0,0,0,0,30,0,0,4,.2,5.37,.46)
export const morph={bomb:'mite',ravager:'shell',lurker:'needle',overseer:'cap',transportCap:'cap',brood:'corrupt',archon:'templar dark'}
export const warp={blade:20,adept:20,ray:23,sentry:23,templar:32,dark:32}
export const abilities={P:'时空提速',Z:'孵化幼虫',T:'呼叫矿骡'}
export const arms={P:'forge',Z:'evo',T:'eng'}
function research(r,k,name,lab,m,g,t,req='',levels=1){
 upgrades[r].push(k);variants[r][k]={k,name,lab,m,g,t,req,levels};D[k]??=variants[r][k]
}
for(const r of ['P','Z','T']){
 const other={P:'core',T:'armory',Z:'sky'}[r]
 for(const [k,n] of [['up','攻击'],['armorUp','护甲'],['airUp','空中攻击'],['airDef','空中护甲']]){
 research(r,k,(r==='T'?(k.startsWith('air')?'机械':'步兵'):k.startsWith('air')?'空中':'地面')+n.replace('空中',''),k.startsWith('air')?other:arms[r],r==='Z'&&k==='armorUp'?150:100,r==='Z'&&k==='armorUp'?150:100,114,'',3)
 }}
research('P','shields','护盾','forge',150,150,114,'',3)
research('P','blink','闪现','vc',150,150,121)
research('P','charge','冲锋','vc',100,100,100)
research('P','storm','灵能风暴','archive',200,200,79)
research('P','range','加长热能射线','bay',150,150,100)
research('P','warp','折跃门','core',50,50,100)
research('Z','speed','代谢加速','gate',100,100,79)
research('Z','hooks','离心虫钩','burst',150,150,79,'lair')
research('Z','muscle','肌肉增强','den',100,100,71)
research('Z','roachSpeed','神经重构','nest',100,100,79,'lair')
research('Z','shroud','微生物护罩','pit',100,100,57)
research('Z','transport','王虫运输','lair',100,100,60)
research('T','stim','兴奋剂','lab',100,100,100)
research('T','shield','战斗盾牌','lab',100,100,79)
research('T','cloak','女妖隐形','slab',100,100,79)
research('T','yamato','大和炮','fusion',100,100,100)
research('T','blue','地狱火预燃器','flab',100,100,79)
research('T','drill','钻地爪','flab',75,75,79,'armory')
research('T','servos','智能伺服系统','flab',100,100,79)
research('T','mag','磁场加速器','flab',100,100,79)
research('T','shells','震撼弹','lab',50,50,43)
research('T','personal','个人隐形','academy',150,150,86)
research('T','warhead','战术核弹','academy',100,100,43,'fac')
research('T','rotors','超旋翼','slab',125,125,79)
research('T','matrix','干扰矩阵','slab',50,50,57)
research('T','ballistics','高级弹道系统','fusion',150,150,79)
research('T','fuel','快速再点火系统','fusion',100,100,57)
research('T','steel','建筑装甲','eng',150,150,100)
research('T','tracking','高精度自动追踪','eng',100,100,57)
research('T','ship','舰船武器','armory',100,100,114,'',3)
research('P','glaives','共鸣之刃','vc',100,100,100)
research('P','shadow','暗影步','shrine',100,100,100)
research('P','gravity','引力驱动器','bay',100,100,57)
research('P','boosters','引力推进器','bay',100,100,57)
research('P','flux','流速调节器','beacon',100,100,57)
research('P','pulse','阴离子脉冲水晶','beacon',150,150,64)
research('P','destabilize','构造剧变','beacon',100,100,100)
research('Z','missile','远程攻击','evo',100,100,114,'',3)
research('Z','buried','潜地','base',100,100,71)
research('Z','sacs','气囊甲壳','base',100,100,43)
research('Z','adrenal','肾上腺素','gate',200,200,93,'hive')
research('Z','tunnel','掘地之爪','nest',100,100,79,'lair')
research('Z','spines','脊针增生','den',100,100,71)
research('Z','dash','狂乱冲刺','den',100,100,64,'hive')
research('Z','talons','适应性利爪','lurkerDen',150,150,57,'hive')
research('Z','seismic','地震棘刺','lurkerDen',150,150,57,'hive')
research('Z','plating','几丁质外壳','cave',150,150,79)
research('Z','synthesis','合成代谢','cave',150,150,43)
research('Z','neural','神经寄生','pit',150,150,79)
export const isUnit=k=>!!D[k]?.factory
export const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0)
export const value=k=>({archon:350,mite:25,bomb:75,ravager:200,lurker:300,brood:550,overseer:200,cap:100}[k]??D[k].m+D[k].g)
export const labels={move:'移动',attack:'攻击',stop:'停止',hold:'坚守',focus:'集火',raid:'扰矿'}
export const orderAction=(k:string)=>(k==='hold'||k==='stop'?'order ':'arm order:')+k
export const orderTips={
 move:'前往指定位置，途中不开火',attack:'向前自动攻击，向后边退边打',
 stop:'立即停火，清空所选单位的指令',hold:'留在原地，攻击射程内的敌人',
 focus:'优先集火高价值单位',raid:'优先攻击农民'
}
