from zipfile import ZipFile
import xml.etree.ElementTree as et,sys,re,json
z=ZipFile(sys.argv[1])
xml=lambda s:et.fromstring(z.read("xl/"+s+".xml"))
ss=[''.join(t.text or '' for t in e.findall('.//{*}t')) for e in xml('sharedStrings')]
def sheet(i):
 cells={}
 for c in xml('worksheets/sheet'+str(i)).findall('.//{*}c'):
  v=c.findtext('{*}v') or '';cells[c.get('r')]=ss[int(v)] if c.get('t')=='s' else v
 return lambda col,r:cells.get(col+str(r),'').strip()
from collections import defaultdict,Counter
from hashlib import sha256
# Keep transcripts private. Only tactical names and abstract unit/response tags are exported.
tags={
'T':'死神=reaper 光头|劫掠=armor 坦克=tank 火车|恶火=buggy 维京=jet 解放=liberator 女妖=banshee 大和|战列=cruiser 运输|空投|船=lift 机枪|枪兵|生化=rifle 雷神=thor 地雷=mine 导弹车|飓风=racer 幽灵|鬼兵=ghost',
'Z':'火蟑螂|破坏=ravager 蟑螂=shell 狗|跳虫=mite 毒爆|爆虫=bomb 飞龙=bat 刺蛇=needle 地刺|潜伏=lurker 飞蛇=viper 雷兽|牛=ultra 腐化=corrupt 虫群宿主=host 感染=infestor',
'P':'隐刀=dark 航母=carrier 虚空=void 闪电=templar 不朽=heavy 巨像=spire 凤凰=wing 先知=oracle 追|闪烁=ray 叉|狂热=blade 棱镜=prism 使徒=adept 自爆球=nova 妈妈船=mothership'}
def types(r,x):
 return [v for t in tags[r].split() for k,v in [t.split('=')] if re.search(k,x)]
def family(s):
 return re.sub(r'^(?:前置|野|速|裸双)|[\s+、/]|(?:压制|运营|战术|一波|流|[ⅠⅡ]+)$','',s.upper()).replace('前置','野').replace('毒爆','爆虫').replace('机枪兵','枪兵')
plans={}
def add(p,n,stage,name,detail,branches):
 if not name:return
 key=p+':'+family(name)
 row=plans.setdefault(key,dict(pair=p,name=name,stage=stage,ref=[],mix=[],answers=[]))
 row['ref'].append(n)
 for k in (types(p[0],name) or types(p[0],detail))[:3]:
  if k not in row['mix']:row['mix'].append(k)
 row['answers']+=branches
f=sheet(2)
for i in range(2,135):
 r=f('A',i) or r
 stage=f('B',i) or stage
 for e,c,t in zip('TZP','CGK','EIM'):
  add(r+e,'2:'+c+str(i),stage,f(c,i),f(t,i),[])
for idx,lim in [(1,160),(3,30)]:
 f=sheet(idx)
 for i in range(1,lim):
  n=f('A',i)
  if re.fullmatch('[TZP]V[TZP]',n.upper()):p=n.upper()[::2];continue
  if not n or '流程' not in f('B',i):continue
  answers=[]
  for c in list('DEFGHIJKLMNOPQRSTUVWXYZ')+['AA','AB']:
   v=f(c,i);m=re.search(r'(\d+)\s*%',v)
   if m:answers.append([int(m[1]),types(p[1],v) or [next((k for k in ('VS','经济','科技') if k in v),'其他')],types(p[0],f(c,i+1))[:3]])
  add(p,str(idx)+':A'+str(i),'初期',n,f('B',i+1),answers)
routes=json.load(open('data/routes.json'))
groups=defaultdict(list)
for p,rows in routes.items():
 for i,x in enumerate(rows):
  groups[(p,x['style'],x['techid'],x['focus'])].append((p,i,x['file']))
bags=[]
for g in groups.values():
 for b in bags[:]:
  if {v[2] for v in g}&{v[2] for v in b}:g+=b;bags.remove(b)
 bags.append(g)
split={p:[] for p in routes}
for p in sorted(routes):
 if len(split[p])>=2:continue
 for b in sorted(bags,key=lambda b:(abs(len(b)-2),str(b))):
  if not any(x[0]==p for x in b) or any(i in split[q] for q,i,_ in b):continue
  for q,i,_ in b:split[q].append(i)
  if len(split[p])>=2:break
files=[set(),set()]
for p,rows in routes.items():
 for i,x in enumerate(rows):files[int(i in split[p])].add(x['file'])
 assert 0<len(split[p])<9
assert not files[0]&files[1]
def partition(key):return int(sha256(('v2'+key).encode()).hexdigest()[:8],16)%5==0
for key,row in plans.items():row['validation']=partition(key)
for p in routes:assert len({v['validation'] for v in plans.values() if v['pair']==p})==2
print('validation routes',split,'unique',list(map(len,files)),'sheets',Counter(n[0] for v in plans.values() for n in v['ref']),'families',Counter(v['validation'] for v in plans.values()),'responses',sum(len(v['answers']) for v in plans.values()))
open('data/openings.json','w').write('{"holdout":'+json.dumps(split)+',"book":[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in plans.values())+']}\n')
