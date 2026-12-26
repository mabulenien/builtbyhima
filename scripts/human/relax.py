"""Flatten the deep back fold of the armpit into a calm membrane, so lifting the arm opens clean skin."""
import numpy as np,lib,os,shutil
import scipy.sparse as sp
from scipy.sparse.linalg import splu
from cloth import graph3,sm
if not os.path.exists('out/rest0.npz'):shutil.copy('out/rest.npz','out/rest0.npz')
D=dict(np.load('out/rest0.npz'));Y0=D['Y'].copy();Z0=D['Z'].copy()
def flat(V,V0,T):
    n=len(V);A=graph3(T,n);dg=np.maximum(np.asarray(A.sum(1)).ravel(),1);L=(sp.eye(n)-sp.diags(1/dg)@A).tocsr();V=V.copy();s2=(n/45726)**2
    for g,(c0,r0,r1) in enumerate((((.195,1.33,-.085),.032,.062),((-.195,1.33,-.085),.032,.062),((.168,1.37,-.107),.014,.04),((-.182,1.374,-.114),.022,.052))):
        q=1-sm(np.linalg.norm(V0-np.array(c0),axis=1),r0,r1);k=np.where(q>0)[0];c=(1-q[k])**3*.5/s2**.5+1e-5
        Lk=L[k];x=splu(sp.csc_matrix(sp.diags(c)+sp.diags(q[k])@Lk[:,k])).solve(c[:,None]*V[k]-q[k][:,None]*(Lk@V-Lk[:,k]@V[k]));print(g,len(k),'moved mm',np.linalg.norm(x-V[k],axis=1).max()*1000);V[k]=x
    return V
T1=lib.tris(D['F1']);T2=lib.tris(D['F2'])
D['Y']=flat(D['Y'],Y0,T1);D['Yr']=flat(D['Yr'],Y0,T1);D['Z']=flat(D['Z'],Z0,T2);D['Zr']=flat(D['Zr'],Z0,T2);np.savez('out/rest.npz',**D)
