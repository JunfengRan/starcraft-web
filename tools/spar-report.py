"""Audit paired games. No inference of the other leg, no re-use of a result."""
import collections
import csv
import json
from pathlib import Path
import sys

folder = Path(sys.argv[1])
rows = [json.loads(line) for line in (folder/'results.ndjson').read_text().splitlines()]
seats = collections.defaultdict(list)
pairs = collections.defaultdict(dict)
for r in rows:
    o = r['opt']
    assert o['mmr'] == o['bot'] and o['seed'] != o['sparring']['seed']
    assert r['leg'] not in pairs[r['id']]
    assert r['result'] in (0,1,2) and 0 < r['steps'] <= 12000
    pairs[r['id']][r['leg']] = r
    seats[(o['map'], o['race']+o['enemy'])].append(r)
for legs in pairs.values():
    if len(legs) < 2 and '--partial' in sys.argv:
        continue
    a,b = (legs[i]['opt'] for i in (0,1))
    for k in ('mmr','map','reverse','validation'):
        assert a[k] == b[k]
    for k in ('seed','route'):
        assert a.get(k) == b['sparring'].get(k) and b.get(k) == a['sparring'].get(k)
    assert a['race'] == b['enemy'] and b['race'] == a['enemy']

def percent(group):
    if not group:
        return '-'
    return round(100*sum(r['result']==0 for r in group)/len(group),2)

print('地图 对阵 总场 胜 负 平 胜率 左下 右上 首局 次局 2500 4000 6000')
table=[]
for key,group in sorted(seats.items()):
    m,p=key
    win,loss,draw=(sum(r['result']==i for r in group) for i in range(3))
    rounds=[percent([r for r in group if r['leg']==leg]) for leg in (0,1)]
    spawns=[percent([r for r in group if r['opt']['reverse']==rev]) for rev in (0,1)]
    ratings=[percent([r for r in group if r['opt']['mmr']==mmr]) for mmr in (2500,4000,6000)]
    pct=percent(group)
    ok=abs(100*win-50*len(group))<=(5 if p[0]==p[1] else 10)*len(group)
    row=['暮光高地 双翼荒原 碎星峡谷'.split()[m],p,len(group),win,loss,draw,pct,*spawns,*rounds,*ratings,'通过' if ok else '未通过']
    print(*row)
    table.append(row)
if '--partial' not in sys.argv:
    with (folder/'summary.csv').open('w',encoding='utf-8-sig') as f:
        writer=csv.writer(f,lineterminator='\n')
        writer.writerow('地图 对阵 总场 胜 负 平 胜率% 左下% 右上% 首局% 次局% 2500% 4000% 6000% 结论'.split())
        writer.writerows(table)
    with (folder/'games.csv').open('w',encoding='utf-8-sig') as f:
        writer=csv.writer(f,lineterminator='\n')
        writer.writerow('配对编号 场次 地图 席位0种族 席位1种族 分段 席位0出生点 席位0种子 席位1种子 席位0路线 席位1路线 席位0策略 席位1策略 席位0结果 用时秒 席位0结算价值 席位1结算价值'.split())
        for r in sorted(rows,key=lambda v:(v['id'],v['leg'])):
            o=r['opt']
            writer.writerow([r['id'],r['leg']+1,o['map'],o['race'],o['enemy'],o['mmr'],'右上' if o['reverse'] else '左下',
                             o['sparring']['seed'],o['seed'],o['sparring'].get('route'),o.get('route'),*r['plans'],
                             '胜负平'[r['result']],r['steps']/10,*r['score']])
    print('通过',sum(t[-1]=='通过' for t in table),'/',len(table))
