"""Her hair, new: combed strands that all run to the tie, a wrapped tie, and a ponytail of eleven locks on its own little bones. Ears from the approved head."""
import numpy as np,lib
from scipy.special import sph_harm_y
from scipy.interpolate import CubicSpline,PchipInterpolator as Pch
from scipy.spatial import cKDTree
H=np.load('out/head.npz');hc,cen=H['hc'],H['cen'];unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12);sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
LM=[(l,m) for l in range(11) for m in range(-l,l+1)]
def rad(d):
    d=unit(d);th=np.arccos(np.clip(d[:,1],-1,1));ph=np.arctan2(d[:,0],d[:,2]);return np.stack([(sph_harm_y(l,abs(m),th,ph).real if m>=0 else sph_harm_y(l,abs(m),th,ph).imag) for l,m in LM],1)@hc
def grid(a,b,wrap):                                        # a rings of b points
    q=np.arange(a*b).reshape(a,b);r=np.roll(q,-1,1) if wrap else q[:,1:];q_=q if wrap else q[:,:-1];A,B,C,D=q_[:-1],r[:-1],r[1:],q_[1:];return np.concatenate([np.c_[A.ravel(),B.ravel(),C.ravel()],np.c_[A.ravel(),C.ravel(),D.ravel()]])
rng=np.random.default_rng(5)
def noise(n,k):                                            # smooth closed noise with about k bumps
    f=np.arange(1,2*k);a=rng.normal(size=(2,len(f)))*np.exp(-((f-k)/(k*.35))**2);t=np.linspace(0,2*np.pi,n,endpoint=False)[:,None]*f;x=(np.cos(t)*a[0]+np.sin(t)*a[1]).sum(1);return x/abs(x).max()
parts=[]
# ---- cap
tie=np.array([0,1.627,-.038]);nj,nt=250,30
az=np.radians([0,30,60,78,90,102,115,135,180]);hy=[1.573,1.569,1.555,1.541,1.515,1.482,1.468,1.460,1.457];f=Pch(az,hy)
a=np.linspace(0,2*np.pi,721)[:-1];aa=np.where(a>np.pi,2*np.pi-a,a);y=f(aa);d=unit(np.stack([np.sin(a),(y-cen[1])/.08,np.cos(a)],1))
for _ in range(8):p=cen+d*rad(d)[:,None];rh=np.linalg.norm((p-cen)[:,[0,2]],axis=1);d=unit(np.stack([np.sin(a)*rh,y-cen[1],np.cos(a)*rh],1))
p=cen+d*rad(d)[:,None];s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[p,p[:1]],axis=0),axis=1))];e=np.linspace(0,s[-1],nj,endpoint=False);d=unit(np.stack([np.interp(e,s,np.r_[d[:,k],d[0,k]]) for k in range(3)],1))
d0=unit(tie-cen);t=np.linspace(.02,1,nt)[:,None];th=np.arccos(d@d0)[None,:];D=(np.sin((1-t)*th)[...,None]*d0+np.sin(t*th)[...,None]*d[None])/np.sin(th)[...,None]
R=rad(D.reshape(-1,3)).reshape(nt,nj);L=th[0]*.09;fr=(1-t)*L                              # metres to the hairline
g1,g2,g3=noise(nj,34),noise(nj,62),noise(nj,13);gr=lambda g,w:np.stack([np.interp((np.arange(nj)+w*np.sin(3*x)*4)%nj,np.arange(nj+1),np.r_[g,g[0]]) for x in t[:,0]])
G=.55*gr(g1,1.)+.45*gr(g2,-.6)+.5*gr(g3,.5);rel=np.sin(t*th)*.085*2*np.pi/nj/.0016;G=G*np.clip(rel,0,1)
lift=.0052*sm(fr,-.0005,.008)+.0008+(1-sm(fr,.0,.012))*.0006*gr(g1,1.);H_=lift+.0017*G*sm(fr,.0,.006)
P=cen+D*(R+H_)[...,None];P[-1]=cen+D[-1]*(R[-1]-.002)[:,None];sh=np.clip(.90+.16*G,.70,1.04)
parts.append((P.reshape(-1,3),grid(nt,nj,1),sh.ravel(),None))
# ---- ponytail
K=np.array([[0,1.612,-.030],[0,1.640,-.044],[.001,1.668,-.068],[.003,1.671,-.104],[.006,1.622,-.134],[.010,1.552,-.143],[.012,1.478,-.133],[.013,1.405,-.123],[.015,1.338,-.134],[.013,1.282,-.156]])
rr=np.array([.017,.019,.029,.037,.041,.044,.043,.038,.029,.013]);ks=np.r_[0,np.cumsum(np.linalg.norm(np.diff(K,axis=0),axis=1))];cu=CubicSpline(ks,K);rc=Pch(ks,rr);Ls=ks[-1]
S=np.linspace(0,Ls,200);X=cu(S);Tn=unit(cu(S,1));side=np.array([1.,0,0]);N1=unit(side-Tn*(Tn@side)[:,None]);N2=np.cross(Tn,N1)
at=lambda q,A:np.stack([np.interp(q,S,A[:,k]) for k in range(3)],-1)
nr,nc=36,15;th=np.linspace(0,2*np.pi,nc,endpoint=False)
for i in range(11):
    core=i<3;a0=2*np.pi*(i/3 if core else (i-3)/8)+rng.uniform(-.15,.15);off=.22 if core else .62;end=Ls*(rng.uniform(.9,1.0) if core else rng.uniform(.80,.98));q=end*np.linspace(0,1,nr)**.95;u=q/end
    tw=a0+.9*(q/Ls)*rng.uniform(.5,1.1)+.18*np.sin(q*22+i);r=rc(q);c=at(q,X)+(at(q,N1)*np.cos(tw)[:,None]+at(q,N2)*np.sin(tw)[:,None])*(r*off*(1+.75*sm(u,.5,1)))[:,None]
    curl=.014*sm(u,.6,1);c=c+at(q,N1)*(curl*np.sin(u*7+i*1.7))[:,None]+at(q,N2)*(curl*np.cos(u*6+i))[:,None]
    ow=r*(.62 if core else .50)*np.clip((1-u)/.22,0,1)**.55*np.where(u<.02,.9,1)+.0004;tg=unit(np.gradient(c,axis=0));b1=unit(at(q,N1)-tg*np.sum(tg*at(q,N1),1,keepdims=True));b2=np.cross(tg,b1);fl=tw
    ph=rng.uniform(0,6);wob=1+.05*np.cos(3*th[None]+ph+q[:,None]*9)+.055*np.cos(7*th[None]+2*ph-q[:,None]*5)
    e1,e2=np.cos(th)[None]*wob,np.sin(th)[None]*wob;cr,sr=np.cos(tw)[:,None],np.sin(tw)[:,None];rad_=e1*.80;tan_=e2*1.18
    Q=c[:,None]+ow[:,None,None]*((rad_*cr-tan_*sr)[...,None]*b1[:,None]+(rad_*sr+tan_*cr)[...,None]*b2[:,None])
    outw=np.clip(((rad_*off*2+0*tan_)+.75),.35,1.1);s_=np.clip(.62+.36*outw,.6,1.)*(1+.9*(wob-1));s_=np.where(np.arange(nr)[:,None]<3,s_*.85,s_)
    parts.append((Q.reshape(-1,3),grid(nr,nc,1),s_.ravel(),np.repeat(q,nc)))
# ---- the tie: three wraps
ax=Tn[np.searchsorted(S,.022)];b1=np.array([1.,0,0]);b2=np.cross(ax,b1);c0=at(np.array([.018]),X)[0];na,nb=44,12
for j,(o_,r0,r1) in enumerate(((-.0088,.0265,.0062),(0,.0248,.0062),(.0088,.0232,.0060))):
    A,B=np.meshgrid(np.linspace(0,2*np.pi,na,endpoint=False),np.linspace(0,2*np.pi,nb,endpoint=False),indexing='ij');rr_=r0+r1*np.cos(B)*(1+.04*np.sin(9*A+6*B))
    Q=c0+ax*(o_+r1*np.sin(B)+.0016*np.sin(A+j*2))[...,None]+rr_[...,None]*(np.cos(A)[...,None]*b1+np.sin(A)[...,None]*b2);q=np.arange(na*nb).reshape(na,nb);q1=np.roll(q,-1,0);r_=np.roll(q,-1,1);r1_=np.roll(q1,-1,1)
    parts.append((Q.reshape(-1,3),np.concatenate([np.c_[q.ravel(),q1.ravel(),r1_.ravel()],np.c_[q.ravel(),r1_.ravel(),r_.ravel()]]),np.full(na*nb,.93)*(1-.12*(np.cos(B).ravel()<-.2)),None))
# ---- ears: cut from the approved head, sunk into the new one
o=lib.old();V,N,T=o['V'],o['N'],o['T'];z=(V[:,0]>.055)&(V[:,1]>1.452)&(V[:,1]<1.532)&(V[:,2]>-.03)&(V[:,2]<.05);dv=V-cen;dep=np.linalg.norm(dv,axis=1)-rad(dv);kz=z&(dep>-.004)
hairz=(V[:,2]<.002+.0*V[:,1])&(dep<.009);kz&=~hairz;F=T[kz[T].all(1)]
import scipy.sparse as sp
_,wd=np.unique(np.round(V,5),axis=0,return_inverse=True);wd=wd.ravel();e=wd[np.concatenate([F[:,:2],F[:,1:]])];cl=sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(wd.max()+1,)*2))[1];b=np.bincount(cl[wd[F[:,0]]]);F=F[cl[wd[F[:,0]]]==b.argmax()];u,inv=np.unique(F,return_inverse=True);F=inv.reshape(-1,3);E=V[u];d_=dep[u]
E=E-unit(E-cen)*(.0045*(1-sm(d_,.0015,.005)))[:,None];print('ear',len(E),E.min(0),E.max(0))
EN=N[u];parts.append((E,F,np.full(len(E),.98),None));parts.append((E*[-1,1,1],F[:,::-1],np.full(len(E),.98),None))
# ---- put together; the tail bends on five bones
jn=np.linspace(.040,Ls*.86,6)[:5];JP=at(jn,X);V=[];T=[];Sh=[];W=[];NN=[];base=0
for i,(P,F,s_,q) in enumerate(parts):
    n_=lib.normals(P,F)
    if i<len(parts)-2:
        if i==0:ok=np.sum(n_*(P-cen),1).mean()>0
        elif q is not None:ok=np.sum(n_.reshape(nr,nc,3)[7:24]*(P.reshape(nr,nc,3)-P.reshape(nr,nc,3).mean(1,keepdims=True))[7:24])>0
        else:ok=np.sum(n_*(P-(c0+((P-c0)@ax)[:,None]*ax)),1).mean()>0
        if not ok:F=F[:,::-1];n_=-n_
    w=np.zeros((len(P),6));
    if q is None:w[:,0]=1
    else:
        k=np.interp(q,np.r_[jn[0]-.02,(jn[:-1]+jn[1:])/2,Ls],np.arange(6)*1.);lo=np.minimum(k.astype(int),4);fr=k-lo;fr=fr*fr*(3-2*fr);w[np.arange(len(P)),lo]=1-fr;w[np.arange(len(P)),lo+1]+=fr
    V.append(P);T.append(F+base);base+=len(P);Sh.append(s_);W.append(w);NN.append(n_)
V,T,Sh,W,NN=[np.concatenate(x) for x in(V,T,Sh,W,NN)];end=at(np.array([Ls]),X)[0];np.savez('out/hair.npz',V=V,T=T,S=Sh,W=W,N=NN,J=np.r_[JP,end[None]]);print('hair',len(V),len(T),'bones',JP.round(3).tolist())
if __name__=='__main__':
    D=np.load('out/rest.npz');Y=D['Y'];T1=lib.tris(D['F1']);n=len(Y);VV=np.concatenate([Y,V]);TT=np.concatenate([T1,T+n]);C=np.concatenate([np.full((n,3),.62),.62*Sh[:,None]**2*np.ones(3)]);N_=np.concatenate([lib.normals(Y,T1),NN]);old=(o['V'],o['T'],np.full(o['V'].shape,.62),o['N'])
    lib.render('out/h1.jpg',[(VV,TT,C,N_),old],cam=(0,45,90,180,(-140,25)),W=400,H=440,z=5,look=(0,1.52,-.03))
