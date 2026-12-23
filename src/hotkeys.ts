import {buildings,units,upgrades,morph,cost,labels,orderAction,clans} from './rules'
import {skills} from './tactics'
import {macroSkills} from './macro'

export const hotkeyStore='starcraft-web.hotkeys'
export const sections=['常用','编队','单位指令','运营操作','建造建筑','生产单位','攻防科技','单位技能']
type Binding={id:string,action:string,name:string,section:number,race:string,page:number}
export const actions:Binding[]=[]
function add(section:number,action:string,name:string,race='',page=-1){
  const id=race?race+':'+action:action
  actions.push({section,id,action,name,race,page})
}
for(const [action,name] of Object.entries({
  all:'全选部队','arm order:attack':labels.attack,cancel:'取消选点或选择',
  'tab 0':'切换至建造建筑','tab 1':'切换至生产单位','tab 2':'切换至攻防科技','tab 3':'切换至战术建议',
  toggle:'开始 / 暂停','skip 5':'快进 5 秒','skip 10':'快进 10 秒','skip 20':'快进 20 秒',
  'arm open':'主动交战','switch macro':'切屏运营',local:'本线全军',fitMap:'重置视角'
}))add(0,action,name)
for(const digit of '1234567890')add(1,'recall '+digit,'编队 '+digit)
for(const k of Object.keys(labels))if(k!=='attack')add(2,orderAction(k),labels[k])
for(const [action,name] of Object.entries({
  'order mine':'返回采矿',workerSelect:'指定农民建造',lane:'切换路线',merge:'合兵',split:'分兵',bindKey:'编队编号'
}))add(2,action,name)
for(const [action,name] of Object.entries({
  workers:'开关自动补农民',pull:'拉农民','arm rally':'设置集结点',adopt:'执行战术建议',clear:'取消指定建造'
}))add(3,action,name)
add(3,'depot','升降补给站','T')
add(3,'swap','交换挂件','T')
for(const race of 'TZP'){
  for(const [k,name] of macroSkills[race])add(3,'arm ability:'+k,name,race)
  const army=units(race)
  ;[buildings(race),army,upgrades[race]].forEach((keys,page)=>{
    for(const k of keys)add(page+4,'buy '+k,cost(race,k).name,race,page)
  })
  for(const k of Object.keys(skills)){
    const [name,kinds,,,,range]=skills[k]
    if(['transit','hideGround'].includes(k)&&race!=='Z')continue
    if(kinds.split(' ').some(kind=>army.includes(kind)))
      add(7,(range?'arm skill:':'skill ')+k,name,race)
  }
  for(const k of Object.keys(morph))if(army.includes(k))add(7,'morph '+k,'变形 · '+cost(race,k).name,race)
}
const valid=/^(?:Key[A-Z]|Digit\d|Numpad\d|F(?:[1-9]|1[0-2])|Space|Escape|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash|Arrow(?:Left|Right|Up|Down))$/
const special={Space:'空格',Escape:'Esc',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓'}
export const keyText=(code:string)=>special[code]||code.replace(/^(Key|Digit)/,'').replace('Numpad','小键盘')
export const named=(item:Binding)=>(item.race?clans[item.race]+' · ':'')+item.name
const overlaps=(a:Binding,b:Binding)=>(!a.race||!b.race||a.race===b.race)&&(a.page<0||b.page<0||a.page===b.page)

export class Hotkeys {
  private byId=new Map<string,string>()
  constructor(){
    try{
      const saved=JSON.parse(localStorage.getItem(hotkeyStore)||'{}')
      for(const item of actions){
        const code=saved?.[item.id]
        if(typeof code==='string'&&valid.test(code)&&!this.conflict(item,code))this.byId.set(item.id,code)
      }
    }catch{}
  }
  private conflict(item:Binding,code:string){
    return actions.find(other=>item!==other&&this.byId.get(other.id)===code&&overlaps(item,other))
  }
  label(action:string,race=''){
    const code=this.byId.get(race+':'+action)||this.byId.get(action)
    return code?keyText(code):''
  }
  find(code:string,race:string,page:number){
    return actions.find(b=>this.byId.get(b.id)===code&&(!b.race||b.race===race)&&(b.page<0||b.page===page))
  }
  change(item:Binding,code:string){
    if(code&&!valid.test(code))return '请用字母、数字、功能键、空格、Esc、方向键或标点键'
    const other=code&&this.conflict(item,code)
    if(other)return keyText(code)+' 已用于「'+named(other)+'」，请先清除原绑定'
    const next=new Map(this.byId)
    if(code)next.set(item.id,code)
    else next.delete(item.id)
    try{localStorage.setItem(hotkeyStore,JSON.stringify(Object.fromEntries(next)))}
    catch{return '浏览器未允许保存快捷键'}
    this.byId=next
    return ''
  }
}
