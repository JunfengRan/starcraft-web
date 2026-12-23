import contextlib, csv, io, itertools, json, runpy, tempfile
from pathlib import Path
mod=runpy.run_path('tools/validation.py')
rows=[]
schedule=itertools.product(range(10),range(4),mod['ratings'],range(2),range(3),mod['pairs'])
for seed,(rep,style,mmr,reverse,board,pair) in enumerate(schedule,310000):
    picks=mod['splits'][pair]
    rows.append([str(board)+pair,style,mmr,reverse,seed,reverse,111,0,0,picks[(rep+style+reverse+board)%len(picks)],'策略'])
for wins,ok in [(95,False),(96,True),(144,True),(145,False)]:
    assert mod['passed']([[0]*5+[0]]*wins+[[0]*5+[2]]*(240-wins))==ok
for bad in [rows[1:],rows[:-1]+[rows[0]],rows[:-1]+[rows[-1][:9]+[100,'错误路线']]]:
    try:
        mod['verify'](bad)
    except ValueError:
        continue
    raise AssertionError('未检出样本缺失、重复或路线错误')
with tempfile.TemporaryDirectory() as name:
    folder=Path(name)
    (folder/'results.ndjson').write_text('\n'.join(map(json.dumps,reversed(rows))))
    with contextlib.redirect_stdout(io.StringIO()):
        mod['report'](folder)
    with (folder/'matrix.csv').open(encoding='utf-8-sig') as f:
        summary=list(csv.reader(f))[1:]
    assert len(summary)==27 and all(row[2:7]==['120','120','0','240','50.00%'] for row in summary)
    assert '27 项**' in (folder/'validation.md').read_text()
print('Checked all 6480 schedule slots, rejected corrupt results and verified inclusive thresholds.')

# The published matrix and the readable report must agree on every cell.
with Path('tests/map-results.csv').open(encoding='utf-8-sig') as f:
    matrix=list(csv.reader(f))[1:]
expected={(m,p[0]+'v'+p[1]) for m in mod['maps'] for p in mod['pairs']}
assert len(matrix)==27 and {(r[0],r[1]) for r in matrix}==expected
report=Path('地图胜率.md').read_text()
for row in matrix:
    wins,losses,draws,total=map(int,row[2:6])
    assert wins+losses+draws==total==240 and row[6]==f'{100*wins/total:.2f}%'
    assert (row[-1]=='达标')==(96<=wins<=144)
    assert '| '+' | '.join(row)+' |' in report
print('All 27 published rows agree with the validation matrix.')
