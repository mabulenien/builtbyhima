"""MakeHuman (CC0) base human -> strong young man, as npz"""
import numpy as np,gzip,json,glob,os
D='/tmp/mh/pkg/data/'
V=[];F=[];VT=[];FT=[];G=[];g=''
for l in open(D+'3dobjs/base.obj'):
    p=l.split()
    if not p:continue
    if p[0]=='v':V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt':VT.append([float(x) for x in p[1:3]])
    elif p[0]=='g':g=p[1]
    elif p[0]=='f':
        a=[q.split('/') for q in p[1:]];F.append([int(q[0])-1 for q in a]);FT.append([int(q[1])-1 for q in a] if len(a[0])>1 and a[0][1] else [0]*4);G.append(g)
V=np.array(V)
def tgt(name,w=1):
    p=D+'targets/'+name+'.target.gz';out=np.zeros_like(V)
    for l in gzip.open(p,'rt'):
        q=l.split()
        if len(q)==4 and q[0][0]!='#':out[int(q[0])]=[float(x) for x in q[1:]]
    return w*out
if __name__=='__main__':
    from collections import Counter
    print(len(V),Counter(G).most_common(6),Counter(map(len,F)))
    for d in ('macrodetails/proportions','macrodetails/height','torso','arms','legs','hands','head','neck','stomach'):
        print(d,[os.path.basename(x)[:-10] for x in glob.glob(D+'targets/'+d+'/*')][:60])
    j=json.load(open(D+'rigs/standard/weights.default.json'));print(list(j)[:9],len(j['weights']),list(j['weights'])[:200])
def male():
    P=V.copy();a='maxmuscle-averageweight'
    for r in ('caucasian','african','asian'):P+=tgt('macrodetails/%s-male-young'%r,1/3)
    P+=tgt('macrodetails/universal-male-young-'+a);P+=tgt('macrodetails/proportions/male-young-%s-idealproportions'%a)
    for s in 'lr':
        for n in ('arms/%s-upperarm-muscle-incr','arms/%s-upperarm-shoulder-muscle-incr','arms/%s-lowerarm-muscle-incr','legs/%s-upperleg-muscle-incr','legs/%s-lowerleg-muscle-incr'):P+=tgt(n%s,.6)
    P+=tgt('torso/torso-muscle-pectoral-incr',.8)+tgt('torso/torso-muscle-dorsi-incr',.8)+tgt('torso/torso-vshape-incr',.5)
    return P
body=np.array([f for f,g in zip(F,G) if g=='body'])
def female():
    P=V.copy();a='maxmuscle-averageweight'
    for r in ('caucasian','african','asian'):P+=tgt('macrodetails/%s-female-young'%r,1/3)
    P+=tgt('macrodetails/universal-female-young-'+a);P+=tgt('macrodetails/proportions/female-young-%s-idealproportions'%a);P+=tgt('breast/female-young-%s-mincup-maxfirmness'%a)
    for s in 'lr':
        for n in ('arms/%s-upperarm-muscle-incr','arms/%s-upperarm-shoulder-muscle-incr','arms/%s-lowerarm-muscle-incr','legs/%s-upperleg-muscle-incr','legs/%s-lowerleg-muscle-incr'):P+=tgt(n%s,.5)
    return P
