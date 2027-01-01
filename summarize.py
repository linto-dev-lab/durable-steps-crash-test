import json,glob,sys
from collections import defaultdict
fs=sorted(glob.glob(f'results/{sys.argv[1]}/*/result.json')); sigs=set(); tot=defaultdict(lambda:[0]*6)
for f in fs:
    d=json.load(open(f)); print('-',f.split('/')[2],d['node'],d['arch']); sigs.add(json.dumps(d['rows']))
    for r in d['rows']:
        for i,k in enumerate(['trials','killed','duplicated','missing','changedOutside','changedInside']): tot[(r['mode'],r['point'])][i]+=r[k]
print('\nmachines:',len(fs),' identical counts on all machines:',len(sigs)==1)
print('\n| mode | killed at | trials | killed | duplicated | missing | outside number changed | inside number changed |\n|---|---|---|---|---|---|---|---|')
for k,v in tot.items(): print('|',' | '.join(map(str,[*k,*v])),'|')
