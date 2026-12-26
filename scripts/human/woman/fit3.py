from fit2 import *
names=o['names'];ix={n:i for i,n in enumerate(names)}
D=np.load('out/posed.npz');Q=D['Q'][:NB].copy();W=D['W'][:NB]
A,u,c=graph(F,NB);deg=np.asarray(A.sum(1)).ravel();L=sp.eye(NB)-sp.diags(1/deg)@A   # umbrella
# --- head: put on the approved head's box, then relax the face away
V0,N0=o['V'],o['N'];C=color(o)
hw=W[:,ix['Head']];hd=hw>.5
oh=np.array([[-.086,1.5,-.082],[.086,1.5,.131]]);chin=1.405
P=D['P'][:NB]
import json
fh=np.where(hd)[0];ph=P[fh]
def jaw():
    v=np.where((P[:,2]>ph[:,2].max()-.06)&hd)[0];return P[v][:,1].min()
lo,hi=jaw(),P[:,1].max();k=(T['top']-chin)/(hi-lo)
print('jaw',lo,hi,k);c0=np.array([0,hi,(ph[:,2].max()-.02+ph[:,2].min())/2]);oz=oh[:,2];c1=np.array([0,T['top'],(oz.max()+oz.min())/2]);kx=np.ptp(oh[:,0])/.155
Hh=(P-c0)*[k*1.0,k,k]+c1
nk=W[:,ix['neck']]
Q=Q-(W[:,[ix['Head']]]*(P@np.zeros((3,3))+0))
# rebuild blended head part: replace old head contribution
A0=fit1.joints(D['P']);top=P[:,1].max();kh=(T['top']-T['Head'][1])/(top-A0['Head'][1]);old_h=(P-A0['Head'])*kh+T['Head']
Q=Q+hw[:,None]*(Hh-old_h)
# relax ears, eyes, nose, mouth: heavy smoothing of the head only
def smooth(X,mask,lam):
    M=sp.diags(mask);return splu((sp.eye(NB)+lam*M@(L.T@L if 0 else L)).tocsc()).solve(X)
jl=lo+.006+(ph[:,2].max()-.02-P[:,2])*.40;m=np.clip((P[:,1]-jl+.004)/.02,0,1)*hd
Q=smooth(Q,m,250.)
# the face, ears and mouth are left out: a plain head is built in clean rings from the neck line up to the crown
cen=np.array([0,1.52,.024]);hf=hd&(P[:,1]>jl)
fh_=hf[F].all(1);keep=F[~fh_];_,cl=sp.csgraph.connected_components(sp.coo_matrix((np.ones(4*len(keep)),(keep.ravel(),np.roll(keep,-1,1).ravel())),(NB,NB)));fc=cl[keep[:,0]];keep=keep[fc==np.bincount(fc).argmax()];e=np.stack([keep,np.roll(keep,-1,1)],-1).reshape(-1,2);es=set(map(tuple,e));nxt={b:a for a,b in e if (b,a) not in es}
loops=[]
while nxt:
    a=next(iter(nxt));l=[a]
    while nxt[l[-1]]!=a:l.append(nxt[l[-1]])
    for q in l:nxt.pop(q)
    loops.append(l)
print('neck line',[len(l) for l in loops]);loop=max(loops,key=len);R0=len(loop)
if len(loops)>1:raise SystemExit('more than one ring')
sel=(V0[:,1]>1.36)&(np.linalg.norm((V0-cen)[:,[0,2]],axis=1)<.13)&(np.sum(N0*unit(V0-cen),1)>.25)
hairy=(V0[:,1]>1.575)|(V0[:,2]<.0+.6*(V0[:,1]-1.5))
earz=(abs(V0[:,0])>.066)&(V0[:,2]>-.045)&(V0[:,2]<.045)&(V0[:,1]>1.44)&(V0[:,1]<1.545)
sel&=(V0[:,1]<1.632)&~earz&~((V0[:,2]<-.0835)&(V0[:,1]>1.40))&~((V0[:,1]>1.585)&(V0[:,2]<-.015))&~((V0[:,1]<1.47)&(V0[:,2]<.045))&~(hairy&(V0[:,1]<1.46))&~((V0[:,1]>1.555)&(V0[:,1]<1.6)&(V0[:,2]>.06))
from scipy.special import sph_harm_y
LM=[(l,m) for l in range(11) for m in range(-l,l+1)]
def harm(d):
    th=np.arccos(np.clip(d[:,1],-1,1));ph=np.arctan2(d[:,0],d[:,2]);return np.stack([(sph_harm_y(l,abs(m),th,ph).real if m>=0 else sph_harm_y(l,abs(m),th,ph).imag) for l,m in LM],1)
hd_=V0[sel]-cen;hr=np.linalg.norm(hd_,axis=1)-.005*hairy[sel];hd_=np.concatenate([hd_,hd_*[-1,1,1]]);hr=np.r_[hr,hr];ct=np.unique(np.round(unit(hd_)*20),axis=0,return_inverse=True,return_counts=True);hw2=1/ct[2][ct[1].ravel()]
HB=harm(unit(hd_));pen=np.array([(l*(l+1))**2 for l,m in LM])*5e-5*hw2.sum()/400
hc=np.linalg.solve(HB.T@(HB*hw2[:,None])+np.diag(pen+1e-9),HB.T@(hw2*hr));print('head fit mm',np.percentile(abs(HB@hc-hr)*1000,[50,90,99]).round(1))
rad=lambda d:harm(unit(d))@hc
np.savez('out/head.npz',hc=hc,cen=cen)
mv=np.zeros((NB,3));mv[loop]=cen+unit(Q[loop]-cen)*rad(Q[loop]-cen)[:,None]-Q[loop];print('neck line moved mm',(np.linalg.norm(mv[loop],axis=1)*1000).max().round(1))
lp=np.zeros(NB);lp[loop]=1;Q=Q+splu((sp.diags(lp+2e-3)+2*(L.T@L)).tocsc()).solve(mv)
NR=22;ld=unit(Q[loop]-cen);pole=np.array([0,1.,.15]);pole/=np.linalg.norm(pole);gr=[loop];fv=list(np.where(~np.isin(np.arange(NB),keep.ravel()))[0])
assert len(fv)>NR*R0+1
new_=fv[:(NR-1)*R0+1];dirs=np.zeros((NB,3));dirs[loop]=ld
for r in range(1,NR):
    row=new_[(r-1)*R0:r*R0];gr.append(row);dirs[row]=unit(ld*np.sin((1-r/NR)*np.pi/2)+pole*np.sin(r/NR*np.pi/2)*1.2)
top_=new_[-1];dirs[top_]=pole
Fn=[list(f) for f in keep]
for r in range(NR-1):
    for q in range(R0):a,b=q,(q+1)%R0;Fn.append([gr[r][a],gr[r][b],gr[r+1][b],gr[r+1][a]])
for q in range(R0):Fn.append([gr[-1][q],gr[-1][(q+1)%R0],top_,-1])
F=np.array(Fn);TF=np.concatenate([F[:,:3],F[F[:,3]>=0][:,[0,2,3]]])
def graph(F,n):
    q=F[F[:,3]>=0];t=F[F[:,3]<0];e=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]],t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);u=np.unique(np.sort(e,1),axis=0)
    A=sp.coo_matrix((np.ones(len(u)),(u[:,0],u[:,1])),(n,n));return (A+A.T).tocsr(),u,None
A,_,_=graph(F,NB);deg=np.maximum(np.asarray(A.sum(1)).ravel(),1);L=sp.diags((np.asarray(A.sum(1)).ravel()>0)*1.)-sp.diags(1/deg)@A
used=np.zeros(NB,bool);used[TF.ravel()]=1
fr=np.array(new_);Pn=(sp.diags(1/deg)@A).tocsr()[fr]
for _ in range(400):dirs[fr]=unit(Pn@dirs)
Q[fr]=cen+dirs[fr]*rad(dirs[fr])[:,None]
W[fr]=0;W[fr,ix['Head']]=1;hf[:]=False;hf[fr]=True;fn=lib.normals(Q,TF);print('outward',(np.sum(fn[fr]*dirs[fr],1)>0).mean())
Q[~used]=[0,1.2,0]
# --- which of our verts may follow the approved surface
J=lambda n:T[n]
w=np.ones(NB)
arm=sum(W[:,ix[S+b]] for S in('Left','Right') for b in('Arm','ForeArm','Hand'))
for S in('Left','Right'):
    hand=sum(W[:,ix[n]] for n in names if n.startswith(S+'Hand'));w[hand>.02]=0
    fa=unit(J(S+'Hand')-J(S+'ForeArm'));t=(Q-J(S+'ForeArm'))@fa/np.linalg.norm(J(S+'Hand')-J(S+'ForeArm'));on=W[:,ix[S+'ForeArm']]>.3
    w[on]*=np.clip((.86-t[on])/.12,0,1)                      # wrist: the old one ends in a cuff
    d=np.linalg.norm(Q-J(S+'ForeArm'),axis=1);w*=np.where(d<.07,np.clip((d-.03)/.04,.15,1),1)
    d=np.linalg.norm(Q-J(S+'Leg'),axis=1);w*=np.where(d<.11,np.clip((d-.045)/.055,0,1),1)
    # armpit
    p=J(S+'Arm')+np.array([-.02 if S=='Left' else .02,-.09,0]);d=np.linalg.norm((Q-p)*[1,1,.8],axis=1);w*=np.clip((d-.045)/.04,0,1)
w*=np.clip((Q[:,1]-.19)/.05,0,1);w[hf]=0;w*=1-np.clip((Q[:,1]-1.375)/.03,0,1)*(1-np.clip((Q[:,2]-.02)/.03,0,1))
for sx in(1,-1):w*=np.clip((np.linalg.norm(Q-[sx*.09,1.137,.06],axis=1)-.018)/.03,0,1)
w*=1-(Q[:,2]<-.05)*(1-np.clip((abs(Q[:,0])-.035)/.025,0,1))*np.clip((Q[:,1]-1.19)/.03,0,1)*np.clip((1.40-Q[:,1])/.02,0,1)      # the ponytail lay on the back here
PIN={NB:hf*1.}
PIN[NB][loop]=1
skin=(V0[:,1]>.15)&~((V0[:,1]<.20)&(V0[:,2]>-.03))&~((V0[:,2]<-.0835)&(V0[:,1]>1.31)&(V0[:,2]<-.0835-(1.40-V0[:,1])*.6))&((V0[:,1]<1.40)|((V0[:,1]<1.45)&(V0[:,2]>.02)))
sh=(Q[:,1]<1.08)&(Q[:,1]>.70);w*=1-np.clip((.028-abs(Q[:,0]))/.012,0,1)*(Q[:,1]<.82)*(Q[:,1]>.6)
hnd=np.zeros(len(V0),bool)
for S in('Left','Right'):
    hi_=[i for i,n in enumerate(names) if n.startswith(S+'Hand')];hw_=np.isin(o['J'],hi_)*o['W'];hnd|=hw_.sum(1)>.3
ok=skin&~hnd;Vt,Nt=V0[ok],N0[ok]
oarm=(np.isin(o['J'],[i for i,n in enumerate(names) if ('Arm' in n)])*o['W']).sum(1)[ok]
K=.06
tree=cKDTree(np.concatenate([Vt,K*Nt,.05*oarm[:,None]],1))
LL=L.T@L+1e-6*sp.diags((~used)*1.)
# the parts under the clothes are a plain mannequin: smoothed right out before anything is fitted
g_=lambda c,r:np.clip(1.6-np.linalg.norm((Q-c)/r,axis=1),0,1)
pl=np.maximum.reduce([g_([.07,1.21,.09],[.085,.085,.09]),g_([-.07,1.21,.09],[.085,.085,.09]),g_([0,.80,0],[.05,.075,.13])])*(arm<.3)
Q=splu((sp.diags(np.where(pl>0,np.maximum(1-pl,1e-3),1))+sp.diags(pl*8)@LL).tocsc()).solve(np.where(pl>0,np.maximum(1-pl,1e-3),1)[:,None]*Q)
base=Q.copy();X=Q.copy()
def step(X,base,lam,maxd,L_=LL,W_=w,tr=TF,arm_=arm,n=NB):
    Nn=lib.normals(X,tr);d,i=tree.query(np.concatenate([X,K*Nn,.05*arm_[:,None]],1))
    dv=np.sum((Vt[i]-X)*Nt[i],1,keepdims=True)*Nt[i];lat=(Vt[i]-X)-dv;far=np.linalg.norm(lat,axis=1)
    g=W_*(np.sum(Nn*Nt[i],1)>.3)*(np.linalg.norm(dv,axis=1)<maxd)*(far<.02)
    tgt=X+dv
    lu=splu((sp.diags(g+PIN.get(n,0)+1e-5)+lam*L_).tocsc())
    return base+lu.solve(g[:,None]*(tgt-base)),g
for lam,md in ((30,.08),(10,.08),(5,.07),(2,.06),(1,.05),(.5,.05),(.3,.04),(.2,.04),(.1,.04),(.1,.04)):
    X,g=step(X,base,lam,md);print(lam,'mean pull',(np.linalg.norm(X-base,axis=1)*1000).mean().round(1),'used',int((g>.5).sum()))
def untwist(X,F_T,A_,it=40,lim=.45):
    dg_=np.maximum(np.asarray(A_.sum(1)).ravel(),1);X=X.copy()
    for k in range(it):
        nf=np.cross(X[F_T[:,1]]-X[F_T[:,0]],X[F_T[:,2]]-X[F_T[:,0]]);nf/=np.maximum(np.linalg.norm(nf,axis=1,keepdims=True),1e-14);Nv=lib.normals(X,F_T);bad=np.zeros(len(X))
        for j in range(3):np.maximum.at(bad,F_T[:,j],(np.sum(nf*Nv[F_T[:,j]],1)<lim)*1.)
        bad*=(X[:,1]>.11)*(X[:,1]<1.5)*handfree(X)
        if not bad.any():break
        for _ in range(2):bad=np.maximum(bad,.7*((A_@bad)/dg_>0.1))
        X=X+.6*bad[:,None]*((A_@X)/dg_[:,None]-X)
    print('twisted spots left',int((bad>.9).sum()),'after',k);return X
handfree=lambda X:np.min([np.linalg.norm(X-T[S+'HandMiddle1'],axis=1) for S in('Left','Right')],0)>.14
near=np.exp(-(cKDTree(X[loop]).query(X)[0]/.011)**2)*(used)
for _ in range(14):
    X=X+.55*near[:,None]*((A@X)/deg[:,None]-X);X[fr]=cen+unit(X[fr]-cen)*rad(X[fr]-cen)[:,None]
X=untwist(X,TF,A)
np.savez('out/fit.npz',X=X,w=w,W=W,base=base)
cw=np.stack([np.ones(NB)*.8,.8-.6*(w<.5),.8-.6*(w<.05)],1)
lib.render('out/d.jpg',[(X,TF),(X,TF,cw),(o['V'],o['T'],None,o['N'])],cam=(0,40,90,180),W=520,H=620,z=1.05)
