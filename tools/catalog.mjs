// Read the same costs and ordered prerequisites the queue shows to a player.
import {Game,buildings,units,upgrades,skills,clans} from '../dist/engine.mjs'
import {writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const file='data/规则核对.md'
const lines=['# 试玩版规则核对表','',
 '用 `npm run build && node tools/catalog.mjs` 从当前对局引擎生成。这里列出游戏实际读取的数值，便于逐条核对。与 5.0.17 的差异和简化见[参考说明](参考说明.md)。','',
 '费用按一次队列操作列出。变形只列追加费用，原单位另计。人口为每个成品所占人口，变形时扣除原单位，跳虫一次生产两只。建筑升级、附属建筑和不同等级研究各占一行。','']
const table=cols=>lines.push('| '+cols.join(' | ')+' |')
const names=new Map()
const sides=[...'TZP'].map(race=>new Game({race,enemy:'P',map:0,n:1,style:1,seed:2,mmr:2500,bot:6000}).me)
let entries=0
for(const s of sides){
  const race=s.race
  lines.push('## '+clans[race],'')
  table(['类型','名称','矿','气','秒','人口','生产与科技条件'])
  table(Array(7).fill('---'))
  for(const [category,keys] of [['建筑',buildings(race)],['单位',units(race)],['研究',upgrades[race]]]){
    for(const k of keys){
      const count=s.spec(k).levels||1
      for(let level=1;level<=count;level++){
        if(level>1)s.levels[k]=level-1
        const d=s.spec(k)
        assert(d.name&&[d.m,d.g,d.t].every(Number.isFinite),k)
        if(!names.has(k))names.set(k,new Set())
        names.get(k).add(d.name)
        table([category,d.name+(count>1?' '+level+' 级':''),d.m,d.g,d.t,d.supply??'—',s.requirements(k).replace(/^需要/,'')||'—'])
        entries++
      }
    }
  }
  lines.push('')
}
lines.push('## 战斗与编组技能','',
 '列出技能表的基础冷却、能量与目标距离。升级、形态和目标类型会进一步限制可用性。王虫装卸需运输研究，潜地和坑道限异虫。运营技能另见[操作说明](../README.md)。','')
table(['技能','施放单位','研究','冷却秒数','能量','目标距离'])
table(Array(6).fill('---'))
for(const [k,[name,who,req,cd,energy=0,range]] of Object.entries(skills)){
  const casters=who.split(' ').map(id=>{
    if(id==='worker')return '工蜂'
    if(id==='cap')return '王虫'
    return [...(names.get(id)||[id])].join(' / ')
  })
  const needs=k==='jam'?'matrix':req
  table([name,casters.join('、'),needs?[...(names.get(needs)||[needs])].join(' / '):'—',cd,energy,range??'—'])
}
const text=lines.join('\n')+'\n'
if(process.argv.includes('--check'))assert.equal(readFileSync(file,'utf8'),text)
else writeFileSync(file,text)
console.log(entries,'build, unit and research entries,',Object.keys(skills).length,'skills')
