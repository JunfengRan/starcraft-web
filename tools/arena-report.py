import json,sys,collections
folder='dist/'+sys.argv[1]
rows=[json.loads(x) for x in open(folder+'/results.ndjson')]
assert len(rows)==len({r[4] for r in rows})
print('完成',len(rows))
for k in (0,1,2,3):
 for v in sorted({r[k] for r in rows}):
  sub=[r for r in rows if r[k]==v]
  n=len(sub);w,l,d=[sum(r[5]==j for r in sub) for j in range(3)]
  print(v,w,l,d,n,round(100*w/n,2),'达标' if n==240 and 2*n<=5*w<=3*n else '待验' if n!=240 else '未通过')
elite=[r for r in rows if r[2]>=6000]
print('高分局',len(elite),'5分钟前超过1000',sum(r[7]>1000 for r in elite),'未满人口超过2000',sum(r[8]>2000 for r in elite))
