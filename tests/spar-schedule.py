"""Check the design before spending CPU time on a full simulation."""
import collections
import runpy

mod=runpy.run_path('tools/verify-spar.py')
games={}
for batch in mod['batches']:
    for key,o in mod['expected'](*batch):
        assert key not in games
        games[key]=o
assert len(games)==4560
assert len({(o['seed'],o['sparring']['seed']) for o in games.values()})==len(games)
strata=collections.defaultdict(collections.Counter)
for (k,leg),o in games.items():
    other=games[k,1-leg]
    assert o['seed']==other['sparring']['seed'] and o['route']==other['sparring']['route']
    assert o['race']==other['enemy'] and o['enemy']==other['race']
    assert o['reverse']==other['reverse'] and o['map']==other['map']
    assert o['mmr']==o['bot']==other['bot']
    strata[o['map'],o['race']+o['enemy']][o['mmr'],o['reverse'],o['route'],o['sparring']['route']]+=1
assert len(strata)==27
for (m,p),counts in strata.items():
    assert len(counts)==24 and len(set(counts.values()))==1
    assert sum(counts.values())==(480 if (m,p)==(0,'ZZ') else 240 if p[0]==p[1] else 120)
print('27 groups, balanced spawns, 3 ratings, 4 route combinations and distinct simulated legs')
