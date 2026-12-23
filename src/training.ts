import {sites} from './rules'

// Only the original landing party counts. An empty returning transport is not a target.
export class Training {
  stage=1
  landingParty=new Set<number>()
  evacuated=new Set<number>()

  setup(g){
    const s=g.me
    // Keep the landing zone and the worker return path clear on the live map.
    for(const [i,k] of ['cap','gate','core'].entries())
      s.newBuilding(k,0,true,{x:21.5,y:94.5-4*i})
    s.m=480
    s.g=155
    for(let i=0;i<5;i++) s.spawn('ray')
    const ship=g.ai.spawn('lift',sites[1])
    Object.assign(ship,{x:26,y:88})
    ship.carry=Array.from({length:4},()=>{
      const u=g.ai.spawn('rifle',ship)
      u.cargo=ship.id
      this.landingParty.add(u.id)
      return u
    })
    g.assign([ship],'drop',sites[0])
    g.look()
    g.frontsAt([sites[0]])
  }

  record(g,code){
    if(this.stage===2&&code==='pull'){
      for(const u of g.me.units)if(u.group===g.me.group&&u.kind==='worker')this.evacuated.add(u.id)
    }
    if(this.stage===3&&code==='split')this.stage=4
    else if(this.stage===4&&code==='merge')this.stage=5
  }

  update(g){
    if(this.stage===1&&!g.ai.units.some(u=>this.landingParty.has(u.id)&&!u.dead)){
      this.stage=2
      g.ai.units=g.ai.units.filter(u=>u.kind!=='lift')
      g.fronts=[]
      g.camera=null
      g.skillAt=0
      g.missiles=[]
      g.look()
      g.note(0,'空投已击退 · 进入农民撤离练习')
      return true
    }
    if(this.stage===2&&this.evacuated.size&&[...this.evacuated].every(id=>g.me.miners.some(u=>u.id===id))){
      this.stage=3
      if(g.me.army.length<2)for(let i=0;i<3;i++)g.me.spawn('ray')
      g.note(0,'农民已恢复采矿 · 进入编队练习')
      return true
    }
    return false
  }

  get hint(){
    switch(this.stage){
      case 1:return '第 1 关 · 拦截空投　点全选部队，守住主矿并消灭空投部队'
      case 2:return '第 2 关 · 农民撤离　'+(this.evacuated.size?'选择农民编队，点击返回采矿，再按 ▶ 推进时间':'点击拉农民，拉出至少一人')
      case 3:return '第 3 关 · 分兵　点全选部队，点击分兵，选出部分单位并新建编队'
      case 4:return '第 3 关 · 合兵　按住 Shift 点击另一支编队，再点击合兵'
      default:return '教学完成'
    }
  }
}
