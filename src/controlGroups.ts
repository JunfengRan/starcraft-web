// Automatic slots follow rally groups. Explicit bindings follow individual units,
// so merging or splitting a squad never steals unrelated units into a hotkey.
export class ControlGroups {
  digits = '1234567890'.split('')
  auto = new Map<string,number>()
  custom = new Map<string,Set<number>>()
  selection = new Set<number>()

  sync(units, available) {
    const alive = new Set(units.filter(u=>!u.dead).map(u=>u.id))
    for (const [key,ids] of this.custom) {
      for (const id of ids) if (!alive.has(id)) ids.delete(id)
      if (!ids.size) this.custom.delete(key)
    }
    const groups = new Set<number>(available.map(u=>u.group))
    for (const [key,id] of this.auto) if (!groups.has(id)) this.auto.delete(key)
    const covered = new Set(this.auto.values())
    for (const group of [...groups].sort((a,b)=>a-b)) {
      if (covered.has(group)) continue
      const squad=available.filter(u=>u.group===group)
      if ([...this.custom.values()].some(ids=>ids.size===squad.length&&squad.every(u=>ids.has(u.id)))) continue
      const key = this.digits.find(k=>!this.custom.has(k)&&!this.auto.has(k))
      if (!key) break
      this.auto.set(key,group)
    }
  }
  recall(key, available) {
    const saved = this.custom.get(key)
    return available.filter(u=>saved ? saved.has(u.id) : u.group===this.auto.get(key))
  }
  bind(key, team, all, append) {
    const ids = new Set<number>(team.map(u=>u.id))
    if (append) for (const u of this.recall(key,all)) ids.add(u.id)
    if (!ids.size) return false
    this.auto.delete(key)
    this.custom.set(key,ids)
    return true
  }
  select(team, toggle=false) {
    const remove=toggle && team.every(u=>this.selection.has(u.id))
    if (!toggle) this.selection.clear()
    for (const u of team) {
      if (remove) this.selection.delete(u.id)
      else this.selection.add(u.id)
    }
  }
}
