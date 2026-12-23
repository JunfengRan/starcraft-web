from pathlib import Path
import io,zipfile,json,sc2reader,sys
from multiprocessing import Pool
root=Path(sys.argv[1])
def parse(pair):
    archive,name=pair
    out=Path('games')/(name+'.json')
    if out.exists():return
    with zipfile.ZipFile(root/archive) as z:
        r=sc2reader.load_replay(io.BytesIO(z.read(name)),load_level=4)
    ps={p.pid:[p.name,p.play_race[0]] for p in r.players}
    builds=[];born=[];minerals=[];actions=[];ids=set();killed=[]
    for e in r.tracker_events:
        n=getattr(e,'unit_type_name','')
        if not e.frame and 'MineralField' in n:minerals.append([e.x,e.y])
        if e.name=='UnitDiedEvent' and e.unit_id in ids:killed.append([e.frame,e.unit_id])
        if getattr(e,'control_pid',None) not in ps:continue
        if e.name=='UnitInitEvent':
            builds.append([e.frame,e.control_pid,n,e.unit_id,e.x,e.y])
            if n in ('Hatchery','Nexus','CommandCenter'):ids.add(e.unit_id)
        if e.name=='UnitBornEvent' and e.frame and n not in ('Larva','Egg','Interceptor','Broodling'):
            born.append([e.frame,e.control_pid,n])
    for e in r.game_events:
        p=getattr(e,'player',None)
        if p not in r.players:continue
        if e.name=='SelectionEvent':
            for i in ids.intersection(e.new_unit_ids):actions.append([e.frame,p.pid,'Select',i])
        if e.name=='TargetUnitCommandEvent' and e.target_unit_id in ids:actions.append([e.frame,p.pid,'Target',e.target_unit_id])
        a=getattr(e,'ability_name','') or ''
        if a.startswith(('Train','Morph','WarpIn')):actions.append([e.frame,p.pid,a,0])
    out.write_text(json.dumps([archive,name,r.release_string,r.map_name,r.frames,ps,minerals,builds,born,actions,killed]))
if __name__=='__main__':
    Path('games').mkdir(exist_ok=True)
    jobs=[]
    for a in ('full.zip','esl.zip','iem-long.zip'):
        with zipfile.ZipFile(root/a) as z:jobs.extend((a,n) for n in z.namelist() if n.endswith('.SC2Replay'))
    print(len(jobs),flush=True)
    with Pool(4) as pool:
        for k,_ in enumerate(pool.imap_unordered(parse,jobs)):
            if k%100==0: print(k,flush=True)
