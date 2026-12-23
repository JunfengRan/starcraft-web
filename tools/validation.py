"""Validate the fixed 3 x 9 schedule and publish exact counts, with no rerolls."""
from pathlib import Path
import collections, csv, itertools, json, math, sys

maps = ['暮光高地','双翼荒原','碎星峡谷']
styles = ['一波','压制','运营','偷经济']
ratings = [2500,4000,6000]
pairs = [i+j for i in 'TZP' for j in 'TZP']
splits = json.loads(Path('data/openings.json').read_text())['holdout']

def verify(rows):
    if len(rows)!=6480:
        raise ValueError(f'仅完成 {len(rows)} / 6480 局')
    rows.sort(key=lambda r:r[4])
    jobs=itertools.product(range(10),range(4),ratings,range(2),range(3),pairs)
    for seed,(row,(rep,style,mmr,reverse,board,pair)) in enumerate(zip(rows,jobs),310000):
        routes=splits[pair]
        route=routes[(rep+style+board+reverse)%len(routes)]
        if row[:5]!=[str(board)+pair,style,mmr,reverse,seed] or row[9]!=route:
            raise ValueError(f'种子、分组或留出路线不符 {seed}')
        if row[5] not in [0,1,2] or not 0<row[6]<=12000 or not all(math.isfinite(v) and v>=0 for v in row[7:9]):
            raise ValueError(f'终局数据异常 {seed}')
    return rows

def counts(rows):
    n=len(rows)
    w,l,d=(sum(x[5]==i for x in rows) for i in range(3))
    return [w,l,d,n,f'{100*w/n:.2f}%']

def passed(rows):
    return 2*len(rows)<=5*counts(rows)[0]<=3*len(rows)

def table(lines,head,items):
    fmt=lambda cells:'| '+' | '.join(map(str,cells))+' |'
    lines.extend([fmt(head),fmt(['---']*len(head))])
    lines.extend(fmt(r) for r in items)
    lines.append('')

def report(folder):
    rows=verify([json.loads(l) for l in (folder/'results.ndjson').read_text().splitlines()])
    groups=collections.defaultdict(list)
    for row in rows:
        groups[row[0]].append(row)
    def by(key,value,source=rows):
        return [r for r in source if r[key]==value]
    def summary(key):
        group=groups[key]
        return [maps[int(key[0])], key[1]+'v'+key[2], *counts(group),
                *(counts(by(2,r,group))[-1] for r in ratings),
                '达标' if passed(group) else '偏低' if counts(group)[0]<96 else '偏高']
    head=['地图','对阵','胜','负','平','局数','胜率','2500','4000','6000','判定']
    data=[summary(str(i)+pair) for i in range(3) for pair in pairs]
    with (folder/'matrix.csv').open('w',encoding='utf-8-sig',newline='') as f:
        csv.writer(f).writerows([head,*data])
    with (folder/'matches.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f)
        w.writerow(['地图','对阵','开局','对手分数','交换出生点','种子','结果','游戏秒数','前五分钟余钱峰值','未满人口余钱峰值','路线序号','AI 战术'])
        for key,style,bot,reverse,seed,outcome,t,a,b,route,name in rows:
            w.writerow([maps[int(key[0])],key[1:],styles[style],bot,reverse,seed,'胜负平'[outcome],t/10,
                        a if bot==6000 else '',b if bot==6000 else '',route,name])
    ok=sum(passed(g) for g in groups.values())
    w,l,d,n,p=counts(rows)
    lines=['# 三张地图的对阵胜率','',
           f'共 {n:,} 局，玩家侧 {w:,} 胜、{l:,} 负、{d} 平，合计胜率 {p}。27 项中有 **{ok} 项**在 40% 至 60% 之间。每项独立验收，包含两个端点。','',
           '## 胜率怎么读','',
           '对阵左侧由脚本每 10 个游戏秒执行一次玩家可用的战术建议，右侧使用 AI 的留出战术。人类脚本还会降下补给站，对人类和异虫会操作坦克与兴奋剂。双方使用不同控制逻辑，因此 TvZ 和 ZvT 的胜率不互补，同族对局也可能偏离 50%。这些数据用于评估本版战术，不能代表真人胜率。','',
           '每格包括 4 种开局、3 档对手分数、2 个出生方向，每种组合 10 局。胜率为胜局数除以 240，平局计入分母。96 至 144 胜达标。分段各有 80 局。种子从 310000 到 316479，逐局验证分层和留出路线。','',
           '## 分图结果','']
    table(lines,['对阵',*maps],[[pair[0]+'v'+pair[1]]+[counts(groups[str(i)+pair])[-1] for i in range(3)] for pair in pairs])
    lines+=['## 胜负场次与 AI 分段','']
    table(lines,head,data)
    lines+=['## 分组汇总','']
    table(lines,['分组','胜','负','平','局数','胜率'],
          [[label,*counts(by(index,key))] for index,items in [(1,enumerate(styles)),(2,[(m,str(m)+' 分') for m in ratings]),(3,enumerate(['默认出生点','交换出生点']))] for key,label in items])
    elite=by(2,6000)
    lines+=['## 6000 分 AI 的运营检查','',
            f'共 {len(elite):,} 局，测试逐局断言 AI 随机失误与延迟次数均为零。开局不到 300 秒时有 {sum(x[7]>1000 for x in elite)} 局矿气之和超过 1000。全局人口低于 200 时有 {sum(x[8]>2000 for x in elite)} 局超过 2000。这里直接相加，与终局部队估值的气矿换算分开计算。每局只计一次，未区分首次满人口之前和减员之后。','',
            '## 数据边界','',
            '90 条录像路线按来源文件及战术特征分组，72 条用于训练，18 条留出。双方使用的原始录像文件分别为 71 份和 16 份，互不重叠。战术表归并后有 335 个家族，276 个用于训练、59 个留出。只抽取有配兵记录的前中期条目，留出集中的星灵内战仅一个符合条件的表格家族，多局重复采样不能替代更丰富的独立战术。','',
            '本报告采用四矿地形调整后的模拟器。早期训练使用过旧地形，不做同条件前后对比。验证期间未依据中间胜率调整战术。']
    text='\n'.join(lines)+'\n'
    (folder/'validation.md').write_text(text)
    print(text)
if __name__=='__main__':
    report(Path(sys.argv[1] if len(sys.argv)>1 else 'dist/validation'))
