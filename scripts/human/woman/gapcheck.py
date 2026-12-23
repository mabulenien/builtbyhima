import sys,numpy as np;sys.path.insert(0,'.')
import grip;from grip import *
from scipy.spatial import cKDTree
for S in('Left','Right'):
    h=Hand(S)
    for r in(.0149,.0159,.0199):
        c,d=h.bar(r);X,TH=h.close(r,c,d);X['Thumb'],b=h.lock(r,c,d,X);Q=h.skin(X);g=1000*h.gap(Q,c,d,r)
        th=(h.w['Thumb3']>.5);fi=sum(h.w[f+str(k)] for f in('Index','Middle') for k in(2,3))>.5
        print(S,r,{f:[round(g[h.w[f+str(k)]>.55].min(),1) for k in(1,2,3)] for f in AL},'thumb to fingers mm',round(1000*cKDTree(Q[fi]).query(Q[th])[0].min(),1),'thumb angles',b.x.round())
