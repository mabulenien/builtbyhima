"""Everything the app needs of the new man in one small file: skin, shorts, shoes, dot, bone weights with twist helpers, muscle channels."""
import numpy as np,json,sys,lib,fit1,struct
from scipy.spatial import cKDTree
import scipy.sparse as sp
from rig import about,rot
o,T=fit1.target();names=list(o['names'][:54]) if 'DbLeft' not in o['names'] else list(o['names'])
D=np.load('out/rest.npz');C=np.load('out/cloth.npz');Y=D['Y'];Yr=D['Yr'];F1=D['F1'];W1=D['W1'];n1=len(Y);T1=lib.tris(F1);T2=lib.tris(D['F2']);ANG=float(D['ang'])
ix={n:i for i,n in enumerate(names)};J={n:o['bind'][ix[n]][:3,3]*1. for n in names}
if abs(J['Head'][1])>10:J={k:v/100 for k,v in J.items()}
J={k:np.array(T[k]) if k in T else v for k,v in J.items()}
sm=lambda x,lo,hi:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x)-lo)/(hi-lo),0,1))
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
NY=lib.normals(Y,T1);NR=lib.normals(D['Zr'],T2)[:n1];NZ=lib.normals(D['Z'],T2)[:n1]
def graph(T,n):
    e=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0);A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n));A=(A+A.T).tocsr();return A,np.maximum(np.asarray(A.sum(1)).ravel(),1)
A,dg=graph(T1,n1);S=Y.copy()
for _ in range(14):S=S+.5*((A@S)/dg[:,None]-S)
det=np.clip(np.sum((Y-S)*NY,1),-.004,.004)          # the carved relief: + on a muscle belly, - in a groove
for _ in range(1):det=.6*det+.4*(A@det)/dg
W1=np.load('out/w1t.npy')
grp=lambda *p:sum(W1[:,i] for i,n in enumerate(names) if any(n.startswith(q) for q in p))
# ---- muscle channels -------------------------------------------------------------------------------------------
CH=[];M=[]
def add(name,mask,h,k=.5):CH.append(name);M.append(mask*(h+k*det))
def limb(a,b):
    ax=unit(b-a);L=np.linalg.norm(b-a);s=((Y-a)@ax)/L;r=Y-a-(s*L)[:,None]*ax;return ax,L,s,r
def facing(r,ax,d):
    d=unit(d-ax*(d@ax));return unit(r)@d
def ridge(p,q,w,lo=0,hi=1):
    d=q-p;L=np.linalg.norm(d);t=np.clip((Y-p)@d/L/L,-.2,1.2);dist=np.linalg.norm(np.cross(Y-p,d/L),axis=1);return np.exp(-(dist/w)**2)*sm(t,lo-.12,lo+.12)*(1-sm(t,hi-.12,hi+.12))
g=lambda x,c,s:np.exp(-((x-c)/s)**2)
Z=np.array([0,0,1.])
for side,sg in(('Left',1.),('Right',-1.)):
    a,e,w=J[side+'Arm'],J[side+'ForeArm'],J[side+'Hand'];kn,hp,an=J[side+'Leg'],J[side+'UpLeg'],J[side+'Foot'];X=np.array([sg,0,0])
    ax,L,s,r=limb(a,e);wa=grp(side+'Arm')+grp(side+'ForeArm')*sm(1.1-s,0,.1);f=facing(r,ax,Z)
    wa=np.minimum(wa,1)
    add('biceps'+side,wa*g(s,.56,.24)*sm(f,.1,.85),.0085)
    add('triceps'+side,wa*g(s,.45,.27)*sm(-f,.0,.8),.0055,.7)
    ax,L,s,r=limb(e,w);wf=np.minimum(grp(side+'ForeArm')+grp(side+'Hand'),1);med=facing(r,ax,-X)
    add('flexor'+side,wf*g(s,.24,.24)*sm(med,-.1,.8),.0035,.8)
    add('extensor'+side,wf*g(s,.2,.24)*sm(-med,-.1,.8),.0038,.8)
    # tendons: two cords on the inside of the wrist, four on the back of the hand
    mid=J[side+'HandMiddle1'];fwd=unit(J[side+'HandIndex1']-J[side+'HandPinky1']);ha=unit(mid-w);pal=unit(np.cross(ha,fwd));pal=pal*np.sign(pal@-X)
    tn=np.zeros(n1);wh=np.minimum(grp(side+'Hand')+grp(side+'ForeArm'),1);dn=NY@pal
    for q in(-.004,.006):tn=np.maximum(tn,ridge(e+(w-e)*.55+pal*.02+fwd*q,w+pal*.018+fwd*q,.0032,.15,.95)*sm(dn,.2,.7))
    bk=np.zeros(n1)
    for k,fn in enumerate(('Index','Middle','Ring','Pinky')):
        b=J[side+'Hand'+fn+'1'];st=w+fwd*(.009-.006*k)-pal*.012;bk=np.maximum(bk,ridge(st,b-pal*.012,.0034,.05,.95)*sm(-dn,.2,.7))
    add('tendon'+side,wh*tn,.0016,0);add('knuckle'+side,wh*bk,.0013,.4)
    p=a+X*.03+np.array([0,-.025,.0]);d=np.linalg.norm((Y-p)/[.055,.075,.07],axis=1);add('delt'+side,np.exp(-d**2)*sm(Y[:,0]*sg,.15,.2),.005,.7)
    d=np.linalg.norm((Y-[sg*.085,1.345,.09])/[.075,.07,.09],axis=1);add('pec'+side,np.exp(-d**2)*sm(NY[:,2],-.1,.5)*(1-np.minimum(grp(side+'Arm'),1)*.5),.006,.7)
    d=np.linalg.norm((Y-[sg*.125,1.25,-.07])/[.06,.10,.08],axis=1);add('lat'+side,np.exp(-d**2)*sm(-NY[:,2]+.5*NY[:,0]*sg,-.1,.5)*(1-np.minimum(grp(side+'Arm',side+'Fore',side+'Hand'),1)),.006,.8)
    d=np.linalg.norm((Y-[sg*.065,1.46,-.06])/[.06,.05,.06],axis=1);add('trap'+side,np.exp(-d**2)*sm(-NY[:,2]+NY[:,1],-.1,.6),.005,.7)
    ax,L,s,r=limb(hp,kn);f=facing(r,ax,Z);wl=grp(side+'UpLeg')
    add('quad'+side,wl*sm(s,.35,.6)*(1-sm(s,.86,1.0))*sm(f,-.1,.6),.004,1.)
    add('ham'+side,wl*sm(s,.35,.6)*(1-sm(s,.85,1.0))*sm(-f,.1,.7),.004,.9)
    ax,L,s,r=limb(kn,an);f=facing(r,ax,Z);wl=grp(side+'Leg')
    add('calf'+side,wl*g(s,.27,.2)*sm(-f,-.1,.7),.006,.8)
fr=sm(NY[:,2],.0,.5);tor=grp('Spine','Hips')
add('abs',tor*fr*sm(Y[:,1],1.03,1.1)*(1-sm(Y[:,1],1.26,1.31))*(1-sm(abs(Y[:,0]),.11,.15)),-.002,.9)
add('chest',tor*sm(Y[:,1],1.2,1.3)*(1-sm(Y[:,1],1.4,1.45))*(.35+.65*sm(NY[:,2],-.3,.4)),.0055,0)
add('belly',tor*sm(NY[:,2],-.2,.5)*sm(Y[:,1],.98,1.1)*(1-sm(Y[:,1],1.2,1.28)),.0055,0)
nk=np.maximum(ridge(np.array([.052,1.60,-.02]),np.array([.016,1.455,.045]),.009),ridge(np.array([-.052,1.60,-.02]),np.array([-.016,1.455,.045]),.009));add('neck',nk*np.minimum(grp('neck','Spine','Head'),1),.003,.3)
M=np.array(M)
for _ in range(2):M=.6*M+.4*np.array([(A@m)/dg for m in M])     # soft edges
print(len(CH),'channels, max mm',dict(zip(CH,(abs(M).max(1)*1000).round(1))))
def grad(V,T,d):                                    # surface gradient of the displacement, for the light
    a,b,c=V[T[:,0]],V[T[:,1]],V[T[:,2]];n=np.cross(b-a,c-a);A2=np.maximum(np.einsum('ij,ij->i',n,n),1e-16)[:,None]
    gr=(d[T[:,0]][:,None]*np.cross(n,c-b)+d[T[:,1]][:,None]*np.cross(n,a-c)+d[T[:,2]][:,None]*np.cross(n,b-a))/A2;ar=np.sqrt(A2);G=np.zeros_like(V);w=np.zeros((len(V),1))
    for k in range(3):np.add.at(G,T[:,k],gr*ar);np.add.at(w,T[:,k],ar)
    return G/np.maximum(w,1e-12)
G=np.array([grad(Yr,T1,m) for m in M])
# ---- twist helpers ---------------------------------------------------------------------------------------------
HELP=[]
for S_ in('Left','Right'):HELP+=[S_+k for k in('Fore0','Fore1','Fore2','Arm0','Thigh0','ArmH','ThighH')]
ALL=names+HELP;hx={n:i for i,n in enumerate(ALL)}
def spread(P,W):
    O=np.concatenate([W,np.zeros((len(P),len(HELP)))],1)
    for S_ in('Left','Right'):
        a,e,w=J[S_+'Arm'],J[S_+'ForeArm'],J[S_+'Hand'];L=np.linalg.norm(w-e);s=np.clip((P-e)@(w-e)/L/L,0,1);s=np.clip((s-.06)/.86,0,1);k=O[:,hx[S_+'ForeArm']].copy()
        O[:,hx[S_+'ForeArm']]=0;O[:,hx[S_+'Fore0']]=k*np.clip(1-2*s,0,1);O[:,hx[S_+'Fore1']]=k*(1-abs(2*s-1));O[:,hx[S_+'Fore2']]=k*np.clip(2*s-1,0,1)
        for b,h,p,q,r in((S_+'Arm',S_+'Arm0',a,e,.75),(S_+'UpLeg',S_+'Thigh0',J[S_+'UpLeg'],J[S_+'Leg'],.8)):
            L=np.linalg.norm(q-p);s=1-sm((P-p)@(q-p)/L/L,.0,r);k=O[:,hx[b]].copy();O[:,hx[b]]=k*(1-s);O[:,hx[h]]=k*s
    # a joint that opens wide bends in two easy steps: trunk -> half way -> limb
    for S_ in('Left','Right'):
        for b,h,hf_,lim in((S_+'Arm',S_+'Arm0',S_+'ArmH',('Fore','Hand')),(S_+'UpLeg',S_+'Thigh0',S_+'ThighH',('Leg','Foot','Toe'))):
            a_=[hx[b],hx[h]];oth=[i for n,i in hx.items() if i not in a_ and not n.startswith((S_+'Fore',S_+'Hand',S_+'Leg',S_+'Foot',S_+'Toe')) and i!=hx[hf_]];p=O[:,a_].sum(1);t=O[:,oth].sum(1);tot=p+t;u=p/np.maximum(tot,1e-9)
            O[:,hx[hf_]]=tot*(1-abs(2*u-1));O[:,a_]*=(np.clip(2*u-1,0,1)/np.maximum(u,1e-9))[:,None];O[:,oth]*=(np.clip(1-2*u,0,1)/np.maximum(1-u,1e-9))[:,None]
    O[O.sum(1)<=0,0]=1;i=np.argsort(-O,1)[:,:4];w=np.take_along_axis(O,i,1);w/=w.sum(1,keepdims=True);return i,w
fitw=np.load('out/l1.npz')['w']
# ---- parts -----------------------------------------------------------------------------------------------------
hexc=lambda c:np.array(c)
SK=np.array([.835,.795,.75]);OR=np.array([.93,.37,.12])
parts=[]
def part(Pr,N,P,W,T,col,m=None,g=None,uv=None):
    i,w=spread(P,W);parts.append(dict(P=Pr,N=N,i=i,w=w,T=T,c=col,m=m,g=g,uv=uv if uv is not None else np.zeros((len(P),3))))
YB=np.load('out/legfix.npy')
tf=np.cross(Y[T1[:,1]]-Y[T1[:,0]],Y[T1[:,2]]-Y[T1[:,0]]);tf/=np.maximum(np.linalg.norm(tf,axis=1,keepdims=True),1e-12);wr=np.ones(n1)
for k in range(3):np.minimum.at(wr,T1[:,k],np.sum(tf*NY[T1[:,k]],1))
wr=((wr<.35)&(fitw>5)).astype(float);print('folded spots',int(wr.sum()))
for _ in range(2):wr=np.maximum(wr,.7*np.asarray((A.multiply(1)@(wr>0).astype(float))>0,float))
fixd=Yr.copy()
for _ in range(25):fixd=fixd+wr[:,None]*.6*((A@fixd)/dg[:,None]-fixd)
Yr=fixd
armw=grp('LeftArm','LeftFore','LeftHand','RightArm','RightFore','RightHand')
fitw=np.load('out/l1.npz')['w'];U_=np.load('out/uv1.npz');uvt=np.concatenate([U_['UV1'][:,[0,1,2]],U_['UV1'][:,[0,2,3]]]);okt=np.concatenate([U_['ok1']]*2)
y=Y[T1][:,:,1];keep=~(((y>.785)&(y<1.06)&(C['cover'][T1]>.003)&(armw[T1]<.3)).all(1)|(y<.066).all(1));tb=T1[keep];uvt=uvt[keep];okt=okt[keep]
# give every corner its place on the picture: a vertex on a seam is doubled
kk=np.concatenate([tb.reshape(-1,1),np.round(uvt.reshape(-1,2)*30000)*np.repeat(okt,3)[:,None]],1);uq,inv=np.unique(kk,axis=0,return_inverse=True);bv=uq[:,0].astype(int);UVB=np.concatenate([uq[:,1:]/30000,(uq[:,1:].sum(1)>0)[:,None]],1);tb=inv.reshape(-1,3)
np.savez('out/bv.npz',bv=bv,tb=tb);cav=np.clip(det/.003,-1,1);cav=np.where(cav<0,cav*.40,cav*.05)
hand=np.minimum(grp('LeftHand','RightHand'),1);cav=np.clip(cav,-.42,.05)
cav=cav*np.minimum(hand,1)*.6
part((Yr+(YB-Y))[bv],NR[bv],Y[bv],W1[bv],tb,(SK*(1+cav)[:,None])[bv],M[:,bv],G[:,bv],UVB)
V=C['V'].copy();Tc=C['T'];
# the legs of the shorts: a little longer and looser towards the hem, so they stay on the thighs when he sits deep
V0_=V.copy();lo_=V[:,1].min();dn_=np.clip((.862-V[:,1])/(.862-lo_),0,1);LONG,LOOSE=.036,.0065
for sg_ in(1,-1):
    m_=V[:,0]*sg_>0;k_=J['LeftUpLeg' if sg_>0 else 'RightUpLeg'];q_=J['LeftLeg' if sg_>0 else 'RightLeg'];ax_=unit(q_-k_);t_=((V[m_]-k_)@ax_)[:,None];r_=V[m_]-k_-t_*ax_
    r_[:,1]=0;in_=np.clip(-unit(r_)[:,0]*sg_,0,1)[:,None]                        # the inside of the thigh stays close, the two legs must not meet
    V[m_]+=ax_*(LONG*dn_[m_]**1.3)[:,None]+unit(r_)*(LOOSE*dn_[m_]**1.2)[:,None]*(1-.8*in_)
tr=cKDTree(Y);dd,ii=tr.query(V,k=6);q=1/(dd+.004)**2;q/=q.sum(1,keepdims=True)
bel=CH.index('belly');Ms=np.zeros((len(CH),len(V)));Ms[bel]=(M[bel][ii]*q).sum(1);Gs=np.zeros((len(CH),len(V),3));Gs[bel]=np.einsum('nk,nkj->nj',q,G[bel][ii])
CW=C['W'].copy();zb=sm(V[:,1],1.0,1.05)
for n_ in('LeftUpLeg','RightUpLeg'):
    j_=names.index(n_);mv=CW[:,j_]*zb;CW[:,j_]-=mv;CW[:,names.index('Hips')]+=mv
SKW=np.einsum('nk,nkj->nj',q,W1[ii]).copy()
for n_ in('LeftUpLeg','RightUpLeg'):
    j_=names.index(n_);SKW[:,names.index('Hips')]+=SKW[:,j_];SKW[:,j_]=0
zc=sm(V[:,1],1.02,1.07)[:,None]*.9;CW=CW*(1-zc)+SKW*zc
# between the legs the two halves share one smooth pull, so the cloth never tears into teeth when the legs open
import scipy.sparse as sp_
_,kk_=np.unique(np.round(V*20000).astype(int),axis=0,return_inverse=True);kk_=kk_.ravel();nk=kk_.max()+1;ek=np.concatenate([kk_[Tc[:,[0,1]]],kk_[Tc[:,[1,2]]],kk_[Tc[:,[2,0]]]]);Mk=sp_.coo_matrix((np.ones(len(ek)),(ek[:,0],ek[:,1])),(nk,nk));Mk=((Mk+Mk.T)>0).astype(float).tocsr();Mk=sp_.diags(1/np.maximum(np.asarray(Mk.sum(1)).ravel(),1))@Mk
c_=np.bincount(kk_);Wk=np.stack([np.bincount(kk_,CW[:,j])/c_ for j in range(CW.shape[1])],1);Pk=np.stack([np.bincount(kk_,V[:,j])/c_ for j in range(3)],1);cy=.872
near=np.exp(-(np.linalg.norm((Pk-[0,cy,0])*[1,1,.0],axis=1)/.085)**4)[:,None]
for _ in range(150):Wk=Wk+.6*near*(Mk@Wk-Wk)
CW=Wk[kk_];calmV=np.clip(1.15*np.exp(-(np.linalg.norm(V[:,:2]-[0,.868],axis=1)/.085)**4),0,1)
part(V,C['N'],V,CW,Tc,np.tile(OR,(len(V),1)),Ms,Gs,np.concatenate([C['UV'],np.where(C['inn'],0,-1.)[:,None]],1))      # -1: the cloth picture
SV=C['SV'];SW=np.zeros((len(SV),len(names)));np.add.at(SW,(np.arange(len(SV))[:,None],C['SJ'].astype(int)),C['SW']);dd,ii=tr.query(SV,k=4);q=1/(dd+.002);q/=q.sum(1,keepdims=True);SB=np.einsum('nk,nkj->nj',q,W1[ii]);k=C['Sw'][:,None];SW=SW*(1-k)+SB*k
lum=C['SC'].mean(1);lum=np.clip(lum/np.median(lum),.72,1.08);part(SV,C['SN'],SV,SW,C['ST'],(SK*1.02)[None]*lum[:,None])
# the orange dot: a clean round patch lying on the skin of the left chest
c0=np.array([.137,1.402,.132]);tz=cKDTree(D['Z']);NZ2=lib.normals(D['Z'],T2);NR2=lib.normals(D['Zr'],T2);c0=D['Z'][tz.query(c0)[1]];n0=NZ2[tz.query(c0,k=30)[1]].mean(0);n0/=np.linalg.norm(n0);u0=unit(np.cross([0,1.,0],n0));v0=np.cross(n0,u0)
ang_=np.linspace(0,2*np.pi,49)[:-1];pts=[c0]+[c0+r_*(np.cos(t)*u0+np.sin(t)*v0) for r_ in(.005,.010,.015,.0195) for t in ang_];pts=np.array(pts)
for _ in range(4):
    dq,iq=tz.query(pts,k=8);q=1/(dq+.002)**2;q/=q.sum(1,keepdims=True);h_=np.einsum('nk,nk->n',q,np.einsum('nkj,nkj->nk',pts[:,None]-D['Z'][iq],NZ2[iq]));pts=pts-np.einsum('nk,nkj->nj',q,NZ2[iq])*h_[:,None]
dq,iq=tz.query(pts,k=8);q=1/(dq+.002)**2;q/=q.sum(1,keepdims=True);RRd=np.einsum('nk,nkj->nj',q,D['Zr'][iq]-D['Z'][iq]);nrd=unit(np.einsum('nk,nkj->nj',q,NR2[iq]))
t=[(0,1+k,1+(k+1)%48) for k in range(48)]+[x for r_ in range(3) for k in range(48) for x in((1+r_*48+k,49+r_*48+k,49+r_*48+(k+1)%48),(1+r_*48+k,49+r_*48+(k+1)%48,1+r_*48+(k+1)%48))];t=np.array(t)
dq,iq=tr.query(pts,k=4);q=1/(dq+.001)**2;q/=q.sum(1,keepdims=True)
part(pts+RRd+nrd*.0021,nrd,pts,np.einsum('nk,nkj->nj',q,W1[iq]),t,np.tile(OR,(len(pts),1)),np.einsum('nk,cnk->cn',q,M[:,iq]),np.einsum('nk,cnkj->cnj',q,G[:,iq]))
# ---- the soft skin: a light cage of the body that is evened out in every frame, so no joint can crease, pinch or hollow ------------
SOFT=json.load(open('soft.json')) if __import__('os').path.exists('soft.json') else {}
import subdiv
NB=13380;F0=D['F0'];_,S1=subdiv.cc(F0,NB);S1=S1.tocsr()
usd=np.zeros(NB,bool);usd[F0[F0>=0]]=1
CP=(Yr+(YB-Y))[:NB];C0=Y[:NB];Wc=W1[:NB];gc=lambda *p:np.minimum(sum(Wc[:,i] for i,n in enumerate(names) if any(n.startswith(q) for q in p)),1)
hnd=gc('LeftHand','RightHand');hed=gc('Head');fot=gc('LeftFoot','RightFoot','LeftToe','RightToe')
stren=(1-sm(hnd,.35,.95))*(1-sm(hed,.2,.8))*(1-sm(fot,.1,.6))*usd;stren[C0[:,1]<.16]=0
act=(stren>0);T0=np.concatenate([F0[:,:3],F0[F0[:,3]>=0][:,[0,2,3]]]);ring=np.zeros(NB,bool);ring[T0[act[T0].any(1)].ravel()]=1
ci_=np.where(ring)[0];cm_=-np.ones(NB,int);cm_[ci_]=np.arange(len(ci_));Tk=T0[ring[T0].all(1)];Tk=cm_[Tk];nc=len(ci_)
cbi,cbw=spread(C0[ci_],Wc[ci_]);print('cage',nc,'points',len(Tk),'faces, moving',int(act.sum()))
def top4(R):                                        # rows of cage weights -> the four strongest
    R=R.tocsr();n=R.shape[0];I4=np.zeros((n,4),int);W4=np.zeros((n,4))
    for r in range(n):
        a,b=R.indptr[r],R.indptr[r+1];j=R.indices[a:b];w=R.data[a:b];q=cm_[j]>=0;j,w=cm_[j[q]],w[q]
        if len(j):
            o_=np.argsort(-w)[:4];I4[r,:len(o_)]=j[o_];W4[r,:len(o_)]=w[o_]
    s_=W4.sum(1,keepdims=True);t_=np.asarray(R.sum(1)).ravel()[:,None];return I4,np.where(s_>0,W4/np.maximum(s_,1e-9),0)
B4=top4(S1);R1=S1
def near(P_,k=6):
    dd,ii=tr.query(P_,k=k);q=1/(dd+.004)**2;q/=q.sum(1,keepdims=True);M_=sp.csr_matrix((q.ravel(),(np.repeat(np.arange(len(P_)),k),ii.ravel())),(len(P_),n1));return top4(M_@R1)
nearV=near(V);nearV=(nearV[0],nearV[1]*(1-calmV)[:,None])                # between the legs the cloth does not listen to the skin points, left and right would pull it apart
soft4=[(B4[0][bv],B4[1][bv]),nearV,(np.zeros((len(SV),4),int),np.zeros((len(SV),4))),near(pts,4)]
# ---- pack --------------------------------------------------------------------------------------------------------
P=[];N=[];I=[];Wt=[];Col=[];Tt=[];FX=[[],[],[]];FI=[];UVA=[];CK=[];CW=[];base=0
for pi_,p in enumerate(parts):
    used,inv=np.unique(p['T'],return_inverse=True);Tt.append(inv.reshape(-1,3)+base);base+=len(used);CK.append(soft4[pi_][0][used]);CW.append(soft4[pi_][1][used]);P.append(p['P'][used]);UVA.append(p['uv'][used]);N.append(unit(p['N'][used]));I.append(p['i'][used]);Wt.append(p['w'][used]);Col.append(np.clip(p["c"][used],0,1)**2.2)
    m=p['m'][:,used] if p['m'] is not None else np.zeros((len(CH),len(used)));gg=p['g'][:,used] if p['g'] is not None else np.zeros((len(CH),len(used),3))
    top=np.argsort(-abs(m),0)[:3];FI.append(np.concatenate([top.T,0*top[:1].T],1));k=np.arange(len(used))
    for c in range(3):FX[c].append(np.concatenate([gg[top[c],k],m[top[c],k][:,None]],1))
P=np.concatenate(P);N=np.concatenate(N);I=np.concatenate(I);Wt=np.concatenate(Wt);Col=np.concatenate(Col);Tt=np.concatenate(Tt);FI=np.concatenate(FI);FX=[np.concatenate(x) for x in FX]
AMT=.012;GR=.8;lo,hi=P.min(0),P.max(0);mid=(lo+hi)/2;half=(hi-lo).max()/2
blocks=[]
def blk(name,a,n,norm):blocks.append((name,a,n,norm))
pad=lambda a:np.concatenate([a,np.zeros((len(a),1))],1)
blk('position',np.round(pad((P-mid)/half)*32767).astype('<i2'),4,1);blk('normal',np.round(pad(N)*127).astype('i1'),4,1);blk('bi',I.astype('u1'),4,0)
wq=np.round(Wt*255);wq[:,0]+=255-wq.sum(1);blk('bw',wq.astype('u1'),4,1);blk('col',np.round(pad(Col)*255).astype('u1'),4,1);blk('fi',FI.astype('u1'),4,0)
blk('nuv',np.round(pad(np.concatenate(UVA))*32767).astype('<i2'),4,1)
for c in range(3):blk('f%d'%c,np.round(np.clip(FX[c]/[GR,GR,GR,AMT],-1,1)*127).astype('i1'),4,1)
blk('ck',np.concatenate(CK).astype('<u2'),4,0);cw_=np.round(np.concatenate(CW)*255);cw_[:,0]+=np.where(abs(np.concatenate(CW).sum(1)-1)<1e-3,255-cw_.sum(1),0);blk('cw',cw_.astype('u1'),4,1)
blk('index',Tt.astype('<u4').ravel(),1,0)
ncage=len(blocks);blk('cp',CP[ci_].astype('<f4'),3,0);blk('cbi',cbi.astype('u1'),4,0);cq=np.round(cbw*255);cq[:,0]+=255-cq.sum(1);blk('cbw',cq.astype('u1'),4,0);blk('cs',np.round(stren[ci_]*255).astype('u1'),1,0);blk('ct',Tk.astype('<u2').ravel(),1,0)
off=0;at=[];body=b''
for name,a,n,norm in blocks:
    b=a.tobytes();b+=b'\0'*(-len(b)%4);at.append(dict(n=name,o=off,c=int(a.size),k=n,t=a.dtype.str[1:],z=norm));body+=b;off+=len(b)
im={}
for k_,f_ in(('normal','out/man_n.jpg'),('shade','out/man_s.jpg'),('cloth','out/cloth_n.jpg'),('clothShade','out/cloth_s.jpg')):
    b=open(f_,'rb').read();im[k_]=[off,len(b)];b+=b'\0'*(-len(b)%4);body+=b;off+=len(b)
hd=dict(v=2,cage=at[ncage:],img=im,joints=ALL,nb=len(names),bind=[np.round(o['ibm'][i].T.ravel(),6).tolist() for i in range(len(names))],mid=mid.tolist(),half=float(half),amt=AMT,gr=GR,lift=ANG,shoulder={s:J[s+'Arm'].tolist() for s in('Left','Right')},ch=CH,at=at[:ncage],J={k:np.round(J[k],5).tolist() for k in J})
h=json.dumps(hd,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
out=sys.argv[1] if len(sys.argv)>1 else 'out/man.bin';open(out,'wb').write(b'BBH1'+struct.pack('<I',len(h))+h+body);print(out,len(P),'verts',len(Tt),'tris',round((8+len(h)+len(body))/1e6,2),'MB')
