"""Her top and shorts: snug cloth that spans the hollows, with clean edges, made straight on the new body (arms-lifted rest pose)."""
from fit2 import *
from cloth import clip,edge_loops,loop,graph3,unit,sm
D=np.load('out/rest.npz');Y=D['Y'];R=D['Yr'];T1=lib.tris(D['F1']);W=np.load('out/w1t.npy');names=o['names'];n1=len(Y);A=graph3(T1,n1);dg=np.maximum(np.asarray(A.sum(1)).ravel(),1)
armw=np.minimum(sum(W[:,i] for i,n in enumerate(names) if ('Arm' in n or 'Hand' in n)),1);C=color(o);V0=o['V'];hid=(np.isin(o['J'],[i for i,n in enumerate(names) if 'Hand' in n])*o['W']).sum(1)<.2
orv=((C[:,0]-C[:,2])>.25)*1.;d,i=cKDTree(V0[hid]).query(Y,k=5);om=(orv[hid][i].mean(1)>.5)*1.
def diffuse(f,k):
    for _ in range(k):f=.5*f+.5*(A@f)/dg
    return f
edges=np.unique(np.sort(np.concatenate([T1[:,[0,1]],T1[:,[1,2]],T1[:,[2,0]]]),1),axis=0)
def crossing(f,q):
    e=edges[q[edges].all(1)];a,b=f[e[:,0]],f[e[:,1]];k=(a>0)!=(b>0);e=e[k];t=a[k]/(a[k]-b[k]);return Y[e[:,0]]*(1-t)[:,None]+Y[e[:,1]]*t[:,None]
def height(P,c,hi):                                    # a soft closed line: height by angle round the axis c
    B=lambda a:np.stack([np.ones_like(a),np.cos(a),np.cos(2*a)]+[abs(np.sin(a))],1)
    a=np.arctan2(P[:,0]-c[0],P[:,2]-c[1]);w=np.ones(len(P))
    for _ in range(8):k=np.linalg.lstsq(B(a)*w[:,None],P[:,1]*w,rcond=None)[0];r=P[:,1]-B(a)@k;w=1/(abs(r)+.004)
    print('line',(P[:,1].min().round(3),P[:,1].max().round(3)),'spread mm',(np.median(abs(r))*1000).round(1));return lambda Q:B(np.arctan2(Q[:,0]-c[0],Q[:,2]-c[1]))@k
f0=diffuse(om*2-1,3);tr=armw<.35
wa=height(crossing(f0,tr&(Y[:,1]>.88)&(Y[:,1]<1.03)),(0,-.02),1);bd=height(crossing(f0,tr&(Y[:,1]>1.06)&(Y[:,1]<1.17)),(0,-.02),0)
hem=[height(crossing(f0,tr&(Y[:,1]>.68)&(Y[:,1]<.80)&(Y[:,0]*s>.0)),(s*.09,-.01),0) for s in(1,-1)]
LONG=.030;hem=[(lambda P,h=h:h(P)-LONG) for h in hem]        # a little longer than the old shorts, so a deep squat stays covered
y=Y[:,1];print('waist',wa(np.array([[0,0,.1],[0,0,-.1],[.1,0,0]])),'band',bd(np.array([[0,0,.1],[0,0,-.1],[.1,0,0]])),'hem',hem[0](np.array([[.09,0,.1],[.09,0,-.1],[.2,0,0]])))
# neck and arm openings: his and hers alike on both sides
mir=Y*[-1,1,1];mi=cKDTree(Y).query(mir)[1];om=np.where((Y[:,2]>-.035)&(y>1.262),0,om);ot=np.maximum(om,(y<1.18)*1.)*(y>1.0);ot=diffuse(ot*2-1,3);ot=(ot+ot[mi])/2;ot=diffuse(ot,3)
# the straps, measured on the approved top: middle line and width
q_=(orv>0)&hid&(V0[:,1]>1.21)&(V0[:,2]>-.055);S_=np.c_[abs(V0[q_,0]),V0[q_,1:]];pa=np.arctan2(S_[:,2]+.04,(S_[:,1]-1.24)*1.);bn=np.linspace(-.1,1.45,16);line=[]
for a0,a1 in zip(bn[:-1],bn[1:]):
    k=(pa>=a0)&(pa<a1)
    if k.sum()>8:line.append(np.r_[np.median(S_[k],0),np.ptp(np.percentile(S_[k,0],[8,92]))])
line=np.array(line);print('strap',line.round(3).tolist())
k=line[:,3]<.045;pl=line[k][:,:3];t_=np.linspace(0,1,len(pl));pl=np.stack([np.polyval(np.polyfit(t_,pl[:,j],3),np.linspace(-.12,1.05,30)) for j in range(3)],1);pp=np.c_[abs(Y[:,0]),Y[:,1:]];dst=np.full(n1,9.)
for a,b in zip(pl[:-1],pl[1:]):
    t_=np.clip((pp-a)@(b-a)/((b-a)@(b-a)),0,1);dst=np.minimum(dst,np.linalg.norm(pp-a-t_[:,None]*(b-a),axis=1))
ax_=abs(Y[:,0]);inn=np.interp(y,[1.2,1.225,1.2265,1.231,1.240,1.256,1.281,1.336],[-.05,-.004,.012,.027,.043,.057,.066,.071]);oute=np.interp(y,[1.18,1.235,1.253,1.28,1.336],[.2,.15,.118,.101,.097])
fr_=(Y[:,2]>.03)&(y>1.19)&(y<1.34)&(armw<.5);ot=np.where(fr_,np.minimum(np.minimum((ax_-inn),(oute-ax_))/.02,np.where(y<1.24,ot,9)),ot)
ot=diffuse(ot,2);ot=np.maximum(ot,(.0135-dst)/.02)
# the neckline itself: a round scoop, exact distance to its curve, untouched by the smoothing above
nx=np.linspace(0,1,60);ny=np.interp(nx,np.linspace(0,1,8),[0,1,2,3,4,5,6,7]);cv=np.stack([np.interp(ny,range(8),[0,.022,.043,.060,.070,.074,.075,.074]),np.interp(ny,range(8),[1.232,1.232,1.235,1.243,1.257,1.275,1.300,1.345])],1)
from scipy.ndimage import gaussian_filter1d as gf
cv=gf(cv,2.,axis=0,mode='nearest');pq=np.c_[ax_,y];dn=np.full(n1,9.)
for a_,b_ in zip(cv[:-1],cv[1:]):
    t_=np.clip((pq-a_)@(b_-a_)/max((b_-a_)@(b_-a_),1e-12),0,1);dn=np.minimum(dn,np.linalg.norm(pq-a_-t_[:,None]*(b_-a_),axis=1))
dn=dn*np.where((y>np.interp(ax_,cv[:,0],cv[:,1]))&(ax_<cv[-1,0]),-1,1)
fz=(Y[:,2]>.03)&(y>1.17)&(y<1.33)&(armw<.5);mx=np.clip((y-1.232)/.045,0,1);mx=mx*mx*(3-2*mx);arm_=np.clip(ot,-1,1)*(1-mx)+np.clip((oute-ax_)/.02,-1,1)*mx;ot=np.where(fz,np.minimum(dn/.02,np.where(dn<.03,np.maximum(arm_,(ax_<.085)*1.),arm_)),ot)
SH=np.minimum(wa(Y)-y,y-np.where(Y[:,0]>0,hem[0](Y),hem[1](Y)));SH[armw>.35]=-1
TP=np.minimum(ot*.03,y-bd(Y));TP[(armw>.6)|(y<1.0)]=-1
# ---- calm cloth
def cloth(f,name,reg,lift,calm,its):
    q=reg;T=T1[q[T1].all(1)];u,inv=np.unique(T,return_inverse=True);T=inv.reshape(-1,3);B=R[u];n=len(u);BN=lib.normals(R,T1)[u];Al=graph3(T,n);dl=np.maximum(np.asarray(Al.sum(1)).ravel(),1);X=B+BN*lift
    cm=calm(Y[u]);inn_=np.ones(n);inn_[np.concatenate(edge_loops(T))]=0;nr=lib.normals(R,T1);bt=cKDTree(R[u])
    for k in range(its):
        s_=(inn_*np.where(k<30,.5,.5*cm))[:,None];X=X+s_*((Al@X)/dl[:,None]-X)
        if k%6==5 or k>its-3:
            h=np.sum((X-B)*BN,1);p=np.maximum(lift-h,0)
            p=np.maximum(p,.5*p+.5*(Al@p)/dl);X=X+BN*p[:,None];h=np.sum((X-B)*BN,1);X=X-BN*np.maximum(h-(lift+.0015+.6*np.maximum(f[u],0)),0)[:,None]
    att=np.eye(1)
    X,T,E=loop(X,T,np.concatenate([f[u][:,None],W[u],Y[u]],1));fe=E[:,0] if name=='top' else np.minimum(wa(X)-X[:,1],X[:,1]-np.where(X[:,0]>0,hem[0](X),hem[1](X)));fe=np.minimum(fe,X[:,1]-bd(X)) if name=='top' else fe;XS,TS,(E,),_=clip(X,T,np.where(abs(fe)<2e-5,0,fe),[E])
    nn_=len(XS);G=graph3(TS,nn_);_,cl=sp.csgraph.connected_components(G);TS=TS[(cl==np.bincount(cl).argmax())[TS].all(1)];us,inv=np.unique(TS,return_inverse=True);XS=XS[us];E=E[us];TS=inv.reshape(-1,3)
    Ls=[l for l in edge_loops(TS) if len(l)>20];print(name,'edges',[(len(l),XS[l].mean(0).round(2).tolist()) for l in Ls])
    ed=np.concatenate(Ls);bN=lib.normals(R,T1);n=len(XS)
    for l in Ls:                                       # clean edge lines
        q_=XS[l].copy()
        for k in range(45):q_=.5*q_+.25*np.roll(q_,1,0)+.25*np.roll(q_,-1,0)
        dd,ii=cKDTree(R).query(q_,k=4);w_=1/(dd+.002);w_/=w_.sum(1,keepdims=True);nb=unit(np.einsum('nk,nkj->nj',w_,bN[ii]));h=np.einsum('nk,nk->n',w_,np.einsum('nkj,nkj->nk',q_[:,None]-R[ii],bN[ii]));q_=q_+nb*(lift-h)[:,None];XS[l]=q_
    G=graph3(TS,n);dG=np.maximum(np.asarray(G.sum(1)).ravel(),1);isE=np.zeros(n,bool);isE[ed]=1;de=cKDTree(XS[ed]).query(XS)[0]
    for _ in range(8):XS=XS+(.5*(~isE)*np.exp(-(de/.012)**2))[:,None]*((G@XS)/dG[:,None]-XS)
    return XS,TS,E,Ls,de
def finish(XS,TS,E,Ls,ridge,lift,wide):
    n=len(XS);N=lib.normals(XS,TS);sh=np.ones(n)
    for l in Ls:
        d_=cKDTree(XS[l]).query(XS)[0];wd=wide(XS[l].mean(0),len(l))
        g=np.exp(-((d_-wd)/.0026)**2)*(wd>.01);XS=XS-N*(g*.0012)[:,None]+N*(sm(wd-d_,.0,.004)*sm(d_,.0,.003)*.0009)[:,None];sh=np.minimum(sh,1-.22*g)
    V=[*XS];Tt=[tuple(t) for t in TS];Em=[*E];Sh=[*sh]
    for l in Ls:
        q=XS[l];t=unit(np.roll(q,-1,0)-np.roll(q,1,0));nn=N[l];ow=np.cross(t,nn);ce=lib.tris
        vn=unit(np.stack([XS[TS].mean(1)[np.where((TS==i).any(1))[0]].mean(0) for i in l])-q);ow*=-np.sign(np.sum(ow*vn,1).mean());prev=l
        for a,h,s_ in((.0009,-.0007,.98),(.0011,-.0020,.85),(.0002,-lift*1.05,.7),(-.004,-lift-.002,.6)):
            row=[]
            for k,i in enumerate(l):V.append(q[k]+ow[k]*a+nn[k]*h);Em.append(E[i]);Sh.append(s_);row.append(len(V)-1)
            m=len(l)
            for k in range(m):
                a_,b=prev[k],prev[(k+1)%m];c,d=row[k],row[(k+1)%m];Tt+=[(b,a_,c),(b,c,d)]
            prev=row
    V=np.array(V);Tt=np.array(Tt);return V,Tt,np.array(Em),np.array(Sh),lib.normals(V,Tt)
g3=lambda P,c,r:np.exp(-(((P-np.array(c))/r)**2).sum(1)*1.0)
LS,LT=.0042,.0036
a=cloth(SH,'shorts',(SH>-.04)&(armw<.35),LS,lambda P:np.clip(1.6*g3(P,[0,.80,.03],[.045,.09,.13])+1.3*g3(P,[0,.87,-.13],[.02,.09,.08])+1.2*np.exp(-((P[:,1]-.95)/.03)**2),0.04,1),170)
s=finish(*a[:4],None,LS,lambda c,m:.028 if c[1]>.85 else .012)
b=cloth(TP,'top',(TP>-.04)&(armw<.75),LT,lambda P:np.clip(1.5*g3(P,[0,1.18,.09],[.035,.07,.08])+1.3*np.exp(-((P[:,1]-1.125)/.03)**2)+.9*(P[:,2]<-.04),.05,1),150)
t=finish(*b[:4],None,LT,lambda c,m:.026 if m>200 and c[1]<1.18 else .006)
O={}
for k,(V,Tt,E,Sh,N) in(('s',s),('t',t)):O.update({k+'V':V,k+'T':Tt,k+'W':E[:,1:55],k+'Y':E[:,55:],k+'S':Sh,k+'N':N});print(k,len(V),len(Tt))
hide=np.maximum(SH,TP);np.savez('out/garment.npz',hide=hide,**O)
if __name__=='__main__':
    keep=T1[~(hide[T1]>.018).all(1)];OR=np.array([.93,.37,.12])**2.2;V=np.concatenate([R,s[0],t[0]]);n=len(R);T=np.concatenate([keep,s[1]+n,t[1]+n+len(s[0])]);co=np.concatenate([np.full((n,3),.65),OR*s[3][:,None],OR*t[3][:,None]]);NN=np.concatenate([lib.normals(R,T1),s[4],t[4]])
    lib.render('out/g1.jpg',[(V,T,co,NN)]*2,cam=(0,45,90,180),W=500,H=430,z=(4.5,4.5),look=((0,1.2,0),(0,.84,0)));lib.render('out/g2.jpg',[(V,T,co,NN)]*2,cam=(-45,(10,-35),150,(120,30)),W=500,H=430,z=(4.5,4.5),look=((0,1.2,0),(0,.84,0)))
