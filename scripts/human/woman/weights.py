"""Bone weights of the skin, tuned: calm shoulder, armpit that belongs to the trunk, waist that belongs to the hips"""
import numpy as np,lib
from fit2 import o,T
from cloth import graph3,sm
D=np.load('out/rest.npz');Y0=D['Y'];Y=lib.toman(Y0);W=D['W1'].copy();names=o['names'];ix={n:i for i,n in enumerate(names)};T1=lib.tris(D['F1']);n1=len(Y);A=graph3(T1,n1);dg=np.maximum(np.asarray(A.sum(1)).ravel(),1)
hand=np.minimum(sum(W[:,i] for i,n in enumerate(names) if 'Hand' in n or 'ForeArm' in n),1)
tr=sm(Y[:,1],1.12,1.2)*(1-sm(hand,.0,.05))*(1-sm(Y[:,1],1.55,1.6))
for _ in range(10):W=W*(1-.5*tr[:,None])+.5*tr[:,None]*((A@W)/dg[:,None])
for S_,sg in(('Left',1.),('Right',-1.)):
    a=ix[S_+'Arm'];u=W[:,a].copy();d=(Y0-T[S_+'Arm'])*1.15;low=sm(-(d[:,1]*.75-d[:,0]*sg*.65),-.03,.05)
    v=(1-low)*sm(u,.12,1.)+low*sm(u,.40,1.)
    for _ in range(30):v=.5*v+.5*(A@v)/dg
    v=v*tr+u*(1-tr);rest=1-u;f=np.where(rest>1e-6,(1-v)/np.maximum(rest,1e-6),1.);W=W*np.where(rest<=1e-6,1,f)[:,None];W[:,a]=np.where(rest<=1e-6,u,v)
leg=[ix['LeftUpLeg'],ix['RightUpLeg']];mv=W[:,leg]*sm(Y[:,1],.98,1.07)[:,None];W[:,leg]-=mv;W[:,ix['Hips']]+=mv.sum(1)
b=sm(Y[:,1],.93,.98)*(1-sm(Y[:,1],1.12,1.2))*(1-sm(hand+W[:,ix['LeftArm']]+W[:,ix['RightArm']],.0,.05))
for _ in range(12):W=W+.5*b[:,None]*((A@W)/dg[:,None]-W)
# the back fold of the armpit: spread the turn evenly over the whole fold
import scipy.sparse as sp
from scipy.sparse.linalg import splu
L=sp.eye(n1)-sp.diags(1/dg)@A
for sg in(1,-1):
    r=np.linalg.norm(Y-np.array([sg*.195,1.33,-.085]),axis=1);q=1-sm(r,.055,.095);k=np.where((q>0))[0];c=1-q[k]
    M=sp.diags(c**2*4+1e-4)+sp.diags(q[k])@L[k][:,k]
    nb=L[k]@W-L[k][:,k]@W[k]
    W[k]=np.clip(splu(sp.csc_matrix(M)).solve((c**2*4+1e-4)[:,None]*W[k]-q[k][:,None]*nb),0,None)
# knees: the skin turns over a longer stretch, like a kneecap gliding over the joint
kn=sm(Y[:,1],.40,.47)*(1-sm(Y[:,1],.66,.73))*(1-sm(hand,.0,.05))
for _ in range(70):W=W+.5*kn[:,None]*((A@W)/dg[:,None]-W)
W/=np.maximum(W.sum(1,keepdims=True),1e-9);np.save('out/w1t.npy',W);print('weights',W.shape)
