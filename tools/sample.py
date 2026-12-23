"""Sample real openings from the research tracker cache. Usage: python3 tools/sample.py games"""
import sys,json,collections,itertools
from pathlib import Path
from math import log1p
samples=collections.defaultdict(list)
races={'Z':('Hatchery','SpawningPool','RoachWarren BanelingNest HydraliskDen Spire','Zergling Queen Roach Hydralisk Mutalisk'),
'P':('Nexus','Gateway','TwilightCouncil RoboticsFacility Stargate','Zealot Stalker Adept Immortal Colossus Oracle Phoenix'),
'T':('CommandCenter','Barracks','Factory Starport BarracksReactor BarracksTechLab','Marine Marauder Hellion SiegeTank Medivac VikingFighter Cyclone')}
labels={'Z':['跳虫','虫后','蟑螂','刺蛇','异龙'],'P':['狂热者','追猎者','使徒','不朽者','巨像','先知','凤凰'],'T':['陆战队员','劫掠者','恶火','攻城坦克','医疗运输机','维京战机','飓风']}
tech_labels={'Z':['蟑螂温室','爆虫巢穴','刺蛇巢','尖塔'],'P':['光影议会','机械台','星门'],'T':['重工厂','星港','反应堆','科技实验室']}
total=0
for f in sorted(Path(sys.argv[1]).glob('*.json')):
 a,n,v,m,frames,ps,minerals,build,born,commands,killed=json.loads(f.read_text())
 total+=1
 if len(ps)!=2 or frames<22.4*215:continue
 for pid,(player,r) in ps.items():
  opp=next(x[1] for k,x in ps.items() if k!=pid)
  if opp not in 'ZPT' or r not in races:continue
  h,g,t,u=races[r];t=t.split();u=u.split()
  rows=[(round(x[0]/22.4),x[2]) for x in build if str(x[1])==pid and x[0]<22.4*480]
  def time(k):return [s for s,b in rows if b==k][:8]
  tech=sorted([(s,k) for k in t for s in time(k)])
  units=sorted([(round(s/22.4),k) for s,j,k in born if str(j)==pid and k in u and s<22.4*420]+[(s,k) for s,k in rows if k in u and s<420])
  if not units or not time(g):continue
  cnt=[sum(b==k for s,b in units) for k in u]
  order=sorted(range(len(u)),key=lambda i:-cnt[i]*(2 if i>=3 else 1))
  focus=order[0]
  side=order[1] if cnt[order[1]] else focus
  bases=time(h)
  start=(bases+[500])[0]
  speed=0 if start<90 else 1 if start<155 else 2
  early=sum(k not in ('Queen','Medivac') and s<=230 for s,k in units)
  mass=sum(s<=300 for s in time(g))
  third=(bases+[500,500])[1]
  style=0 if speed==2 or (early>=12 and third>270) else 3 if third<200 and early<10 else 1 if early>=6 or mass>=3 else 2
  # Recorded first substantial army milestone. Departure is a separate simulation rule.
  mark=next((s for i,(s,k) in enumerate(units,1) if i>=8),min(420,round(frames/22.4)))
  techid=t.index(tech[0][1]) if tech else -1
  key=(style,techid,focus,side,min(4,mass),min(3,sum(s<300 for s in bases)))
  feat=[style==i for i in range(4)]+[techid==i for i in range(4)]+[log1p(c)*.68 for c in cnt]+[min(start,240)/110,min(third,420)/200,mark/170,min(mass,5)/2]
  name=['一波','压制','运营','偷经济'][style]+' · '+(tech_labels[r][techid] if tech else '基础')+' · '+labels[r][focus]+('＋'+labels[r][side] if side!=focus else '')
  data=dict(player=player,archive=a,file=n,version=v,map=m,name=name,style=style,expand=bases,prod=time(g),tech=tech[:8],gas=time({'P':'Assimilator','T':'Refinery','Z':'Extractor'}[r]),units=dict(zip(u,cnt)),mark=mark,focus=focus,side=side,techid=techid,early=early)
  samples[opp+r].append((key,feat,data))
out={}
for k,rows in samples.items():
 selected=[];names=set();keys=set();files=set()
 for i in range(10):
  def score(row):
   key,x,d=row
   return min([sum((v-w)**2 for v,w in zip(x,y)) for _,y,_ in selected] or [sum(d['units'].values())*.01])+(d['style']==i%4)*4
  best=max((r for r in rows if r[0] not in keys and r[2]['name'] not in names and r[2]['file'] not in files),key=score)
  selected.append(best);keys.add(best[0]);names.add(best[2]['name']);files.add(best[2]['file'])
 out[k]=[d for _,_,d in selected]
 print(k,len(rows),len(selected),[d['name'] for d in out[k]])
assert total>=838 and len(out)==9
Path('data/routes.json').write_text(json.dumps(out,ensure_ascii=False,indent=1))
