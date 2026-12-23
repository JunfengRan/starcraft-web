"""Reproduce the final schedule by matchup and audit every game before reporting."""
import hashlib
import itertools
import json
import shutil
import subprocess
import sys
from pathlib import Path

root = Path('dist/spar')
out = root/'final'
holdout = json.loads(Path('data/openings.json').read_text())['holdout']
# Whole blocks only. Re-run affected matchups after a change of tactics.
# The second ZZ block supplements the first, which is kept in full.
batches = [
    (1, 'ZZ,PP', '012', 5),
    (3, 'ZZ', '0', 5),
    (3, 'TT,TP', '012', 5),
    (3, 'TZ', '01', 5),
    (6, 'TZ', '2', 5),
    (6, 'ZP', '0', 5),
    (7, 'ZP', '12', 5),
]

def expected(batch, pairs, maps, blocks):
    for pair,m,i,rating,rev,combo in itertools.product(
            pairs.split(','), map(int,maps), range(blocks), (2500,4000,6000), (0,1), range(4)):
        key = f'validation-{batch}-{m}-{pair}-{i}-{rating}-{rev}-{combo}'
        digest = hashlib.sha256(key.encode()).digest()
        seeds = [int.from_bytes(digest[n:n+4],'little') for n in (0,4)]
        for leg in (0,1):
            a,b = pair[leg],pair[1-leg]
            yield (key,leg), dict(map=m, race=a, enemy=b, mmr=rating, bot=rating,
                reverse=bool(rev), validation=True, n=1, style=0,
                seed=seeds[1-leg], route=holdout[a+b][(combo>>(1-leg))&1],
                sparring=dict(seed=seeds[leg],route=holdout[b+a][(combo>>leg)&1]))

def collect():
    games,examples = {},{}
    for batch,pairs,maps,blocks in batches:
        folder=root/f'validation-{batch}'
        schedule=dict(expected(batch,pairs,maps,blocks))
        for line in (folder/'results.ndjson').read_text().splitlines():
            r=json.loads(line)
            key=r['id'],r['leg']
            if key not in schedule:
                continue
            assert key not in games, key
            o=r['opt']
            assert o == schedule[key], key
            assert r['result'] in [0,1,2] and 0<r['steps']<=12000
            name=f"{o['map']}{o['race']}{o['enemy']}-{r['result']}.json"
            examples.setdefault(name,folder/name)
            games[key]=line
        missing=schedule.keys()-games.keys()
        assert not missing, (pairs,len(missing),'missing games')
    out.mkdir(exist_ok=True, parents=True)
    for f in out.glob('[0-2][TZP][TZP]-[0-2].json'):
        if f.name not in examples:
            f.unlink()
    for name,source in examples.items():
        shutil.copyfile(source,out/name)
    (out/'results.ndjson').write_text(''.join(games[k]+'\n' for k in sorted(games)))
    print(len(games),'games,',len(examples),'examples')
    subprocess.run([sys.executable,'tools/spar-report.py',str(out)],check=True)
    import csv
    with (out/'summary.csv').open(encoding='utf-8-sig') as f:
        matrix=list(csv.DictReader(f))
    assert len(matrix)==27
    failed=[(r['地图'],r['对阵'],r['胜率%']) for r in matrix if r['结论']!='通过']
    if failed:
        raise SystemExit(f'未达到胜率目标 {failed}')

if __name__=='__main__':
    if '--run' in sys.argv:
        for batch,pairs,maps,blocks in batches:
            subprocess.run(['node','tools/spar.mjs','validation',str(blocks),'8',pairs,str(batch),maps],check=True)
    collect()
