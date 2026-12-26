"""Shorts as a real garment over the new body, and the shoes, in the bind pose (legs are the same in the rest pose)."""
from fit2 import *
import sys
D=np.load('out/rest.npz');n1=len(D['Y']);Y=D['Y'];F1=D['F1'];W1=np.load('out/w1t.npy') if __name__=='__main__' else D['W1'];names=o['names'];ix={n:i for i,n in enumerate(names)}
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
sm=lambda x,lo,hi:(lambda t:t*t*(3-2*t))(np.clip((x-lo)/(hi-lo),0,1))
def graph3(T,n):
    e=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0);A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n));return (A+A.T).tocsr()
def clip(V,T,f,att):
    """keep the part where f>0, cutting triangles cleanly; att = per-vertex arrays carried along"""
    V=[*V];att=[[*a] for a in att];new={};out=[];f=np.where(abs(f)<1e-6,1e-6,f)
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in new:
            t=f[a]/(f[a]-f[b]);V.append(V[a]*(1-t)+V[b]*t)
            for q in att:q.append(q[a]*(1-t)+q[b]*t)
            new[k]=len(V)-1
        return new[k]
    for t in T:
        s=[f[i]>0 for i in t];c=sum(s)
        if c==3:out.append(tuple(t));continue
        if c==0:continue
        k=s.index(True) if c==1 else s.index(False);a,b,d=t[k],t[(k+1)%3],t[(k+2)%3]
        if c==1:out.append((a,cut(a,b),cut(a,d)))
        else:
            p,q=cut(a,b),cut(a,d);out+=[(p,b,d),(p,d,q)]
    V=np.array(V);T=np.array(out);u,inv=np.unique(T,return_inverse=True)
    return V[u],inv.reshape(-1,3),[np.array(a)[u] for a in att],np.array([new.get(k,-1)>=0 for k in new]) if 0 else None
def edge_loops(T):
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);es=set(map(tuple,e));nx={a:b for a,b in e if (b,a) not in es};L=[]
    while nx:
        a=next(iter(nx));l=[a]
        while nx.get(l[-1],a)!=a:l.append(nx[l[-1]])
        for q in l:nx.pop(q,None)
        L.append(l)
    return L
def loop(V,T,W):
    n=len(V);e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1);u,inv,ct=np.unique(e,axis=0,return_inverse=True,return_counts=True);inv=inv.ravel()
    op=np.zeros((len(u),3));np.add.at(op,inv,np.concatenate([V[T[:,2]],V[T[:,0]],V[T[:,1]]]))
    mid=(V[u[:,0]]+V[u[:,1]])/2;M=np.where((ct==2)[:,None],.75*mid+.125*op,mid)
    A=graph3(T,n);d=np.asarray(A.sum(1)).ravel();bd=np.zeros(n,bool);bd[u[ct==1].ravel()]=1
    be=3/(8*np.maximum(d,3));V2=np.where(bd[:,None],V,(1-d*be)[:,None]*V+be[:,None]*(A@V))
    m=len(T);a,b,c=n+inv[:m],n+inv[m:2*m],n+inv[2*m:]
    return np.concatenate([V2,M]),np.concatenate([np.c_[T[:,0],a,c],np.c_[a,T[:,1],b],np.c_[c,b,T[:,2]],np.c_[a,b,c]]),np.concatenate([W,(W[u[:,0]]+W[u[:,1]])/2])
if __name__=='__main__':
    C=color(o);V0,N0=o['V'],o['N'];handw=(np.isin(o['J'],[i for i,n in enumerate(names) if 'Arm' in n or 'Hand' in n])*o['W']).sum(1)
    or_=(C[:,0]-C[:,2]>.22)&(V0[:,1]>.68)&(V0[:,1]<1.12)&(handw<.2);Vt,Nt=V0[or_],N0[or_];print('shorts pts',or_.sum(),Vt.min(0),Vt.max(0))
    for lo in (-.2,-.15,-.1,-.05):
        q=(Vt[:,0]>lo)&(Vt[:,0]<lo+.05);print(lo,Vt[q][:,1].min().round(3),'front',Vt[q&(Vt[:,2]>0.03)][:,1].min().round(3),'back',Vt[q&(Vt[:,2]<-.05)][:,1].min().round(3))
    top=Vt[Vt[:,1]>1.0];print('waist top by side',[top[(abs(np.arctan2(top[:,0],top[:,2]+.03)-a)<.3)][:,1].max().round(3) for a in(0,1.5,3,-1.5)])
    armw=sum(W1[:,i] for i,n in enumerate(names) if 'Arm' in n or 'Hand' in n or 'Shoulder' in n)
    reg=(Y[:,1]>.66)&(Y[:,1]<1.17)&(armw<.3);T1=lib.tris(F1);T=T1[reg[T1].all(1)];u,inv=np.unique(T,return_inverse=True);T=inv.reshape(-1,3);B=Y[u];BW=W1[u];n=len(u)
    BN=lib.normals(Y,T1)[u]
    A=graph3(T,n);dg=np.asarray(A.sum(1)).ravel();L=sp.eye(n)-sp.diags(1/dg)@A;LL=(L.T@L).tocsr()
    cr=np.exp(-((B[:,0]/.05)**4))*np.clip((.97-B[:,1])/.04,0,1)*np.clip((B[:,1]-.845)/.025,0,1)
    cr=np.maximum(cr,np.exp(-((B[:,0]/.03)**4))*(B[:,2]<-.02)*np.clip((1.06-B[:,1])/.05,0,1)*np.clip((B[:,1]-.845)/.025,0,1))
    cr=np.maximum(cr,np.exp(-((B[:,0]/.03)**4+((B[:,1]-1.075)/.035)**4))*(B[:,2]>.02))
    B=splu((sp.diags(np.maximum(1-cr,.004))+3*sp.diags(cr)@L).tocsc()).solve(np.maximum(1-cr,.004)[:,None]*B);BN=lib.normals(B,T);act_c=1-cr
    X=B+.010*BN;base=X.copy();K=.05;tree=cKDTree(np.concatenate([Vt,K*Nt],1))
    act=((B[:,1]>.72)&(B[:,1]<1.118)).astype(float)*np.clip(act_c*1.5-.4,0,1)
    for lam in (300,100,40,15,6,3,2,1.5,1.5):
        Nn=lib.normals(X,T);d,i=tree.query(np.concatenate([X,K*Nn],1),k=3);q=1/(d+.003);q/=q.sum(1,keepdims=True)
        h=(np.einsum('nkj,nkj->nk',Vt[i]-X[:,None],Nt[i])*q).sum(1);cs=np.sum((Nt[i]*q[:,:,None]).sum(1)*Nn,1);lat=np.linalg.norm(Vt[i[:,0]]-X,axis=1)
        g=act*(cs>.4)*(abs(h)<.05)*(lat<.06);tg=X+Nn*h[:,None]
        X=base+splu((sp.diags(g+1e-5)+lam*LL).tocsc()).solve(g[:,None]*(tg-base))
    k=np.clip((B[:,1]-1.05)/.04,0,1);k=(k*k*(3-2*k))[:,None]*.8;k=k/.8;X=X*(1-k)+(B+.0035*BN)*k
    # never inside the body: at least 5 mm of air
    for _ in range(5):
        bt=cKDTree(Y);d,i=bt.query(X,k=4);nb=lib.normals(Y,T1)[i];h=np.einsum('nkj,nkj->nk',X[:,None]-Y[i],nb).mean(1);push=np.where((h>-.03)&(cr<.5),np.maximum(.006-.0035*np.clip((X[:,1]-1.05)/.04,0,1)-h,0),0)
        for _ in range(2):push=np.maximum(push,.5*push+.5*(A@push)/dg)
        X=X+lib.normals(X,T)*push[:,None]
    print('gap mm min/mean',1000*h.min(),1000*h.mean())
    X,T,BW=loop(X,T,BW);n=len(X);A=graph3(T,n);dg=np.asarray(A.sum(1)).ravel()
    free=np.exp(-((X[:,0]/.045)**4))*np.clip((.99-X[:,1])/.04,0,1)*np.clip((X[:,1]-.83)/.03,0,1)      # the crotch stays our own closed cloth
    for _ in range(4):
        Nn=lib.normals(X,T);d,i=tree.query(np.concatenate([X,K*Nn],1),k=4);q=1/(d+.0015);q/=q.sum(1,keepdims=True);h=(np.einsum('nkj,nkj->nk',Vt[i]-X[:,None],Nt[i])*q).sum(1);cs=np.sum((Nt[i]*q[:,:,None]).sum(1)*Nn,1)
        h=np.where((cs>.3)&(abs(h)<.012),h,0)*(1-free)
        for _ in range(2):h=.6*h+.4*(A@h)/dg
        X=X+Nn*h[:,None]
    ez=np.maximum(1-sm(X[:,1],.775,.79),sm(X[:,1],1.02,1.04))
    for _ in range(4):X=X+.5*ez[:,None]*((A@X)/dg[:,None]-X)
    fz=np.exp(-((X[:,0]/.065)**4))*np.clip((.935-X[:,1])/.05,0,1)*np.clip((X[:,1]-.78)/.04,0,1)
    fb=(1-sm(abs(X[:,0]),.05,.095))*sm(X[:,1],.80,.84)*(1-sm(X[:,1],.93,.99))*(X[:,2]>.0)      # calm cloth in front
    for _ in range(260):X=X+.5*fb[:,None]*((A@X)/dg[:,None]-X)
    for _ in range(60):X=X+.5*fz[:,None]*((A@X)/dg[:,None]-X)
    # the front hangs straight down to the fork like the approved shorts: no dent, no bulge
    from scipy.ndimage import gaussian_filter as gf
    from scipy.interpolate import RegularGridInterpolator as RG
    gx,gy=np.linspace(0,.16,33),np.linspace(.74,1.10,73);tx=[0,.03,.06,.09,.12];ty=[.76,.78,.80,.82,.84,.86,.88,.90,.92,.94,.98,1.02,1.06]
    tab=np.array([[.030,.046,.062,.077,.090,.101,.110,.117,.122,.125,.126,.126,.126],[.079,.085,.092,.098,.103,.107,.112,.117,.121,.123,.123,.123,.122],[.096,.101,.105,.107,.108,.110,.113,.115,.117,.118,.118,.117,.116],[.101,.104,.107,.109,.110,.111,.112,.112,.112,.111,.110,.107,.104],[.101,.103,.105,.106,.106,.105,.105,.104,.102,.100,.098,.090,.086]])
    A_,B_g=np.meshgrid(gx,gy,indexing='ij');fr_=X[:,2]>0;kt=cKDTree(np.c_[abs(X[fr_,0]),X[fr_,1]]);zf=np.array([X[fr_,2][j].max() if len(j) else .02 for j in kt.query_ball_point(np.c_[A_.ravel(),B_g.ravel()],.0065)]).reshape(A_.shape);zf=gf(np.maximum(zf,.02),1.2,mode='nearest')
    q2=np.c_[np.clip(abs(X[:,0]),0,.16),np.clip(X[:,1],.74,1.10)];now=RG((gx,gy),zf)(q2);want=RG((tx,ty),tab)(np.c_[np.clip(q2[:,0],0,.12),np.clip(q2[:,1],.76,1.06)])
    wz=(1-sm(abs(X[:,0]),.085,.12))*sm(X[:,1],.745,.775)*(1-sm(X[:,1],1.0,1.04));X[:,2]=np.where(X[:,2]>0,X[:,2]*(1+wz*(np.clip(want/now,.9,3.2)-1)),X[:,2])
    for _ in range(25):X=X+.5*(wz*(X[:,2]>.0))[:,None]*((A@X)/dg[:,None]-X)
    q=np.clip((.07-X[:,2])/.13,0,1);top=1.0705+.030*q*q*(3-2*q);q=np.clip((.05-X[:,2])/.12,0,1);hem=.7515+.0215*q*q*(3-2*q)
    k=abs(X[:,1]-top)<.0014;X[k,1]=top[k];k=abs(X[:,1]-hem)<.0014;X[k,1]=hem[k];f=np.minimum(top-X[:,1],X[:,1]-hem);f[abs(f)<1e-6]=0
    XS,TS,(WS,),_=clip(X,T,f,[BW]);_,cl=sp.csgraph.connected_components(graph3(TS,len(XS)));kp=cl==np.bincount(cl).argmax();TS=TS[kp[TS].all(1)];n=len(XS);A=graph3(TS,n);dg=np.maximum(np.asarray(A.sum(1)).ravel(),1)
    Lps=[l for l in edge_loops(TS) if len(l)>50];print('edges',[(len(l),XS[l].mean(0).round(3)) for l in Lps])
    ed=np.zeros(n);ed[np.concatenate(Lps)]=1
    for _ in range(10):WS=WS+.5*((A@WS)/dg[:,None]-WS)
    kt_=cKDTree(Y);yn_=lib.normals(Y,T1)
    for _ in range(3):
        d,i=kt_.query(XS,k=6);w=1/(d+.003)**2;w/=w.sum(1,keepdims=True);hh=np.einsum('nk,nkj,nkj->n',w,XS[:,None]-Y[i],yn_[i]);nn_=unit(np.einsum('nk,nkj->nj',w,yn_[i]));z=sm(XS[:,1],1.0,1.05)
        XS=XS+nn_*(z*np.where(hh<.0045,.0045-hh,np.where(hh>.007,(.007-hh)*sm(XS[:,1],1.04,1.075),0)))[:,None]
        for _ in range(4):XS=XS+.4*(z*(1-ed))[:,None]*((A@XS)/dg[:,None]-XS)
    V=[*XS];Wc=[*WS];Tt=[tuple(t) for t in TS]
    for l in Lps:
        q=XS[l].copy();c=q.mean(0);up=c[1]>1;prev=list(l)
        for _ in range(12):q=.5*q+.25*np.roll(q,1,0)+.25*np.roll(q,-1,0)
        for k,i in enumerate(l):V[i]=q[k]
        t=np.roll(q,-3,0)-np.roll(q,3,0);rad=np.c_[t[:,2],0*t[:,0],-t[:,0]]
        if np.sum(rad*(q-c))<0:rad=-rad
        rad/=np.linalg.norm(rad,axis=1,keepdims=True)
        for (dn,dy) in ((-.0012,.0010),(-.0030,.0008),(-.0042,-.003),(-.005,-.022)):
            row=[]
            for k,i in enumerate(l):V.append(q[k]+rad[k]*dn+np.array([0,dy if up else -dy,0]));Wc.append(WS[i]);row.append(len(V)-1)
            m=len(l)
            for k in range(m):
                a,b=prev[k],prev[(k+1)%m];d_,e_=row[k],row[(k+1)%m];Tt+=[(b,a,d_),(b,d_,e_)]
            prev=row
    V=np.array(V);Tt=np.array(Tt);Wc=np.array(Wc);NV=lib.normals(V,Tt)
    # flat pictures from six sides; the cloth normals and folds of the approved shorts are baked into them
    nout=len(TS);fn=np.cross(V[Tt[:,1]]-V[Tt[:,0]],V[Tt[:,2]]-V[Tt[:,0]]);sn=NV.copy();AF=graph3(Tt,len(V));dF=np.maximum(np.asarray(AF.sum(1)).ravel(),1)
    for _ in range(6):sn=.5*sn+.5*(AF@sn)/dF[:,None]
    m=sn[Tt].mean(1);ce=V[Tt].mean(1);side=abs(m[:,0])>1.0*abs(m[:,2]);sgx=np.sign(ce[:,0]);ch=np.where(np.arange(len(Tt))>=nout,6,1)*0+np.where(np.arange(len(Tt))>=nout,6,np.where(~side,np.where(m[:,2]>0,0,1),np.where((m[:,0]*sgx>0)&(abs(ce[:,0])>.07),np.where(sgx>0,2,3),6)))
    cor=np.concatenate([Tt.reshape(-1,1),np.repeat(ch,3)[:,None]],1);uq,inv=np.unique(cor,axis=0,return_inverse=True);vi,ci=uq.T;Tt=inv.reshape(-1,3);V=V[vi];Wc=Wc[vi];NV=NV[vi]
    inn=ci>5;ci=np.where(inn,0,ci)
    h_=np.where(ci<2,V[:,0]/.46+.5,(V[:,2]+.01)/.46+.5);v_=(1.125-V[:,1])/.41;UV=np.c_[(ci%3+.02+.96*np.clip(h_,0,1))/3,(ci//3+.02+.96*np.clip(v_,0,1))/2]
    print('shorts',len(V),len(Tt))
    from PIL import Image,ImageFilter
    from scipy.ndimage import gaussian_filter,distance_transform_edt
    RW,RH=1152,768;P=np.zeros((RH,RW,3));hv=np.zeros((RH,RW),bool);PN=np.zeros((RH,RW,3));m=14
    for i in range(m+1):
        for j in range(m+1-i):
            w=np.array([1-(i+j)/m,i/m,j/m]);To=Tt[:nout][~inn[Tt[:nout,0]]];uv=np.einsum('k,nkj->nj',w,UV[To]);x=np.clip((uv[:,0]*RW).astype(int),0,RW-1);y=np.clip((uv[:,1]*RH).astype(int),0,RH-1);P[y,x]=np.einsum('k,nkj->nj',w,V[To]);PN[y,x]=np.einsum('k,nkj->nj',w,NV[To]);hv[y,x]=1
    B_=np.load('out/cloud.npz');cp,cn,cc=B_['p'],B_['n'],B_['c'];q=(cp[:,1]>.72)&(cp[:,1]<1.13)&(cc[:,0]-cc[:,2]>.2);cp,cn,cc=cp[q],cn[q],cc[q]
    yy,xx=np.where(hv);pt=P[yy,xx];pn=unit(PN[yy,xx]);d,i=cKDTree(np.concatenate([cp,.012*cn],1)).query(np.concatenate([pt,.012*pn],1),k=4,workers=4);w=1/(d+.001);w/=w.sum(1,keepdims=True)
    nn=unit(np.einsum('nk,nkj->nj',w,cn[i]));fr=(1-sm(abs(pt[:,0]),.075,.115))*np.clip((.95-pt[:,1])/.05,0,1);k=np.clip((.014-d[:,0])/.008,0,1)*np.clip((np.sum(nn*pn,1)-.35)/.3,0,1)*(1-fr);kq=np.zeros((RH,RW));kq[yy,xx]=k;k=np.minimum(k,(gaussian_filter(kq,4)/np.maximum(gaussian_filter(hv.astype(float),4),1e-3))[yy,xx]*1.0);nn=unit(pn*(1-k[:,None])+nn*k[:,None])
    lum=np.einsum('nk,nk->n',w,cc[i][:,:,1]*.6+cc[i][:,:,0]*.4);L=np.zeros((RH,RW));L[yy,xx]=lum;g_=lambda s,Q:gaussian_filter(Q,s)/np.maximum(gaussian_filter(hv.astype(float),s),1e-3)
    KK_=np.zeros((RH,RW));KK_[yy,xx]=k;FR_=np.zeros((RH,RW));FR_[yy,xx]=1-(1-sm(abs(pt[:,0]),.10,.15))*(pt[:,1]<.93);sh=1+(np.clip(g_(1.,L)/np.maximum(g_(14,L),.05),.6,1.06)-1)*np.minimum(g_(4,KK_),KK_)*FR_
    im=np.zeros((RH,RW,3));im[yy,xx]=nn;idx=distance_transform_edt(~hv,return_distances=False,return_indices=True);im=im[idx[0],idx[1]];sh=np.where(hv,sh,1)[idx[0],idx[1]]
    im=unit(np.stack([gaussian_filter(im[...,c],.8) for c in range(3)],-1));Image.fromarray(np.round(im*127.5+127.5).astype('u1')).save('out/cloth_n.jpg',quality=88,subsampling=0);Image.fromarray(np.round(np.clip(sh/1.05,0,1)*255).astype('u1')).save('out/cloth_s.jpg',quality=82)
    # shoes: the approved ones, cut free of the old leg
    lt=cKDTree(Y);d,i=lt.query(V0);nb=lib.normals(Y,T1)[i];out=np.sum((V0-Y[i])*nb,1)
    TO=o['T'];ds=np.linalg.norm(V0-Y[i],axis=1)
    legv=(out<.0035)&(V0[:,1]>.112);sv=V0[:,1]<.232;ST=TO[sv[TO].all(1)]
    _,wd=np.unique(np.round(V0,5),axis=0,return_inverse=True);wd=wd.ravel();_,cl=sp.csgraph.connected_components(graph3(wd[ST],wd.max()+1));bc=np.bincount(cl);big=np.where(bc>1500)[0];print('shoe parts',bc[bc>50]);ST=ST[np.isin(cl[wd[ST[:,0]]],big)]
    # the old ankle stub sinks into the new leg and the new foot sinks into the shoe: no gap, no seam
    ww=np.bincount(wd,legv)/np.bincount(wd);AW=graph3(wd[TO],wd.max()+1);dw=np.asarray(AW.sum(1)).ravel()+1e-9
    for _ in range(2):ww=.5*ww+.5*(AW@ww)/dw
    V1=V0-nb*(ww[wd]*(np.clip(out,-.012,.0035)*sm(V0[:,1],.14,.172)+.003*sm(V0[:,1],.168,.195)))[:,None]
    YN=lib.normals(Y,T1);YB=Y-YN*(.004*(1-sm(Y[:,1],.14,.172)))[:,None];np.save('out/legfix.npy',YB)
    su,si=np.unique(ST,return_inverse=True);SV=V1[su];SN=N0[su];ST=si.reshape(-1,3);SJ=o['J'][su];SW=o['W'][su];SC=C[su]
    YNn=lib.normals(Y,T1)
    q=np.clip((.07-Y[:,2])/.13,0,1);tpY=1.0705+.030*q*q*(3-2*q)
    YB=np.load('out/legfix.npy');YB=YB-YNn*((.009+.009*sm(Y[:,1],.98,1.02))*sm(Y[:,1],.79,.82)*(1-sm(Y[:,1]-tpY,-.012,.006))*(armw<.3))[:,None];np.save('out/legfix.npy',YB)
    pv=or_
    cover=np.zeros(n1);ob=cKDTree(V0[pv]);d,i=ob.query(Y);cover=np.where(d<.035,np.sum((V0[pv][i]-Y)*lib.normals(Y,T1),1),0)
    np.savez('out/cloth.npz',V=V,T=Tt,W=Wc,ns=len(XS),N=NV,UV=UV,inn=inn,cover=cover,SV=SV,SN=SN,ST=ST,SJ=SJ,SW=SW,SC=SC,Sw=(ww[wd]*sm(V0[:,1],.10,.15))[su])
