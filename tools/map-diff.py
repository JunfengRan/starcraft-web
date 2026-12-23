"""Compare the previous and current maps at identical seeds and opening choices."""
import csv,json,sys
from pathlib import Path
from validation import maps,pairs,verify,counts,passed

def read(folder):
    return verify([json.loads(l) for l in (folder/'results.ndjson').read_text().splitlines()])

def compare(old,new):
    groups={str(i)+pair:[] for i in range(3) for pair in pairs}
    for a,b in zip(old,new,strict=True):
        if a[:5]!=b[:5] or a[9:]!=b[9:]:
            raise ValueError(f'初始设置或战术不同 {b[4]}')
        groups[b[0]].append((a,b))
    for key,group in groups.items():
        a,b=zip(*group)
        gain=sum(x[5]!=0 and y[5]==0 for x,y in group)
        loss=sum(x[5]==0 and y[5]!=0 for x,y in group)
        assert len(group)==240 and counts(b)[0]-counts(a)[0]==gain-loss
        yield [maps[int(key[0])],key[1]+'v'+key[2],counts(a)[-1],counts(b)[-1],
               f'{(gain-loss)*100/len(group):+.2f}',gain,loss,'达标' if passed(b) else '未达标']

if __name__=='__main__':
    before,after=map(Path,sys.argv[1:])
    rows=list(compare(read(before),read(after)))
    with (after/'changes.csv').open('w',encoding='utf-8-sig',newline='') as fp:
        csv.writer(fp).writerows([['地图','对阵','调整前','调整后','变化百分点','转胜局数','由胜转负或平','当前判定'],*rows])
    print('核对 6480 局相同种子和战术，以下五项胜率变化最大')
    for row in sorted(rows,key=lambda r:-abs(float(r[4])))[:5]:
        print(*row)
