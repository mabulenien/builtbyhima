from fit2 import *
names=o['names'];ix={n:i for i,n in enumerate(names)}
D=np.load('out/posed.npz');Q=D['Q'][:NB].copy();W=D['W'][:NB]
A,u,c=graph(F,NB);deg=np.asarray(A.sum(1)).ravel();L=sp.eye(NB)-sp.diags(1/deg)@A   # umbrella
# --- head: put on the approved head's box, then relax the face away
V0,N0=o['V'],o['N'];C=color(o)
hw=W[:,ix['Head']];hd=hw>.5
oh=V0[(V0[:,1]>1.60)];chin=1.583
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
cen=np.array([0,1.69,(oz.max()+oz.min())/2]);hf=hd&(P[:,1]>jl)
fh_=hf[F].all(1);keep=F[~fh_];_,cl=sp.csgraph.connected_components(sp.coo_matrix((np.ones(4*len(keep)),(keep.ravel(),np.roll(keep,-1,1).ravel())),(NB,NB)));fc=cl[keep[:,0]];keep=keep[fc==np.bincount(fc).argmax()];e=np.stack([keep,np.roll(keep,-1,1)],-1).reshape(-1,2);es=set(map(tuple,e));nxt={b:a for a,b in e if (b,a) not in es}
loops=[]
while nxt:
    a=next(iter(nxt));l=[a]
    while nxt[l[-1]]!=a:l.append(nxt[l[-1]])
    for q in l:nxt.pop(q)
    loops.append(l)
print('neck line',[len(l) for l in loops]);loop=max(loops,key=len);R0=len(loop)
if len(loops)>1:raise SystemExit('more than one ring')
sel=(V0[:,1]>1.53)&(np.linalg.norm((V0-cen)[:,[0,2]],axis=1)<.13);sd=V0[sel]-cen;sr=np.linalg.norm(sd,axis=1);st=cKDTree(sd/sr[:,None])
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
dq,iq=st.query(dirs[fr],k=8);wq=1/(dq+.004);rq=(sr[iq]*wq).sum(1)/wq.sum(1);Q[fr]=cen+dirs[fr]*rq[:,None]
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
w*=np.clip((Q[:,1]-.15)/.03,0,1);w[hf]=1
skin=~((C[:,0]-C[:,2]>.22)&(V0[:,1]<1.2))&(V0[:,1]>.155)&~((V0[:,1]<.215)&(V0[:,2]>-.03))
sh=(Q[:,1]<1.08)&(Q[:,1]>.70);w[(Q[:,1]<1.075)&(Q[:,1]>.745)&(arm<.3)]=0
hnd=np.zeros(len(V0),bool)
for S in('Left','Right'):
    hi_=[i for i,n in enumerate(names) if n.startswith(S+'Hand')];hw_=np.isin(o['J'],hi_)*o['W'];hnd|=hw_.sum(1)>.3
ok=skin&~hnd;Vt,Nt=V0[ok],N0[ok]
oarm=(np.isin(o['J'],[i for i,n in enumerate(names) if ('Arm' in n)])*o['W']).sum(1)[ok]
K=.06
tree=cKDTree(np.concatenate([Vt,K*Nt,.05*oarm[:,None]],1))
base=Q.copy();X=Q.copy();LL=L.T@L+1e-6*sp.diags((~used)*1.)
def step(X,base,lam,maxd,L_=LL,W_=w,tr=TF,arm_=arm,n=NB):
    Nn=lib.normals(X,tr);d,i=tree.query(np.concatenate([X,K*Nn,.05*arm_[:,None]],1))
    dv=np.sum((Vt[i]-X)*Nt[i],1,keepdims=True)*Nt[i];lat=(Vt[i]-X)-dv;far=np.linalg.norm(lat,axis=1)
    g=W_*(np.sum(Nn*Nt[i],1)>.3)*(np.linalg.norm(dv,axis=1)<maxd)*(far<.02)
    tgt=X+dv
    lu=splu((sp.diags(g+1e-3*0+1e-5)+lam*L_).tocsc())
    return base+lu.solve(g[:,None]*(tgt-base)),g
for lam,md in ((30,.08),(10,.08),(5,.07),(2,.06),(1,.05),(.5,.05),(.3,.04),(.2,.04),(.1,.04),(.1,.04)):
    X,g=step(X,base,lam,md);print(lam,'mean pull',(np.linalg.norm(X-base,axis=1)*1000).mean().round(1),'used',int((g>.5).sum()))
np.savez('out/fit.npz',X=X,w=w,W=W,base=base)
cw=np.stack([np.ones(NB)*.8,.8-.6*(w<.5),.8-.6*(w<.05)],1)
lib.render('out/d.jpg',[(X,TF),(X,TF,cw),(o['V'],o['T'],None,o['N'])],cam=(0,40,90,180),W=520,H=620,z=1.05)
