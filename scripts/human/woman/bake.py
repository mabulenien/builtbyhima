"""Carved detail of the approved body -> object-space normal picture + groove shading, on the human mesh's own UV layout."""
import numpy as np,mh,lib,io,subdiv,time
from fit2 import o,color
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,distance_transform_edt
from PIL import Image
from rig import about,rot
D=np.load('out/rest.npz');F0=D['F0'];VT=np.array(mh.VT);body=mh.body;FT=np.array([f for f,g in zip(mh.FT,mh.G) if g=='body'])
ky={tuple(sorted(f)):i for i,f in enumerate(body.tolist())}
UV0=np.zeros((len(F0),4,2));ok0=np.zeros(len(F0),bool)
for i,f in enumerate(F0.tolist()):
    k=ky.get(tuple(sorted(f)))
    if k is None:continue
    ok0[i]=1;mp=dict(zip(body[k].tolist(),FT[k].tolist()))
    UV0[i]=VT[[mp[v] for v in f]]
UV0[...,1]=1-UV0[...,1]
assert not ok0[F0[:,3]<0].any()
def childuv(U,ok,F):
    c=U.mean(1);q=[np.ones(len(F),bool)]*3+[F[:,3]>=0];return np.concatenate([np.stack([U[:,j],(U[:,j]+U[:,(j+1)%4])/2,c,(U[:,j-1]+U[:,j])/2],1)[q[j]] for j in range(4)]),np.concatenate([ok[q[j]] for j in range(4)])
UV1,ok1=childuv(UV0,ok0,F0);UV2,ok2=childuv(UV1,ok1,D['F1']);np.savez('out/uv1.npz',UV1=UV1,ok1=ok1)
print('uv range',UV0[ok0].min((0,1)),UV0[ok0].max((0,1)))
if __name__=='__main__':
    t0=time.time();R=2048;Z=D['Z'];F2=D['F2'];N2=lib.normals(Z,lib.tris(F2))
    # texel -> point on the skin: splat each fine quad on a small grid
    P=np.zeros((R,R,3),np.float32);NN=np.zeros((R,R,3),np.float32);have=np.zeros((R,R),bool)
    ed=np.abs(UV2-np.roll(UV2,1,1)).max((1,2))*R;q=ok2;print('texels per fine edge',np.percentile(ed[q],[50,90,99,100]))
    for lo,hi in((0,3),(3,6),(6,12),(12,24),(24,99)):
        s=q&(ed>lo)&(ed<=hi) if lo else q&(ed<=hi)
        if not s.any():continue
        m=int(hi*1.6)+1;a=np.linspace(0,1,m)
        for x in a:
            for y in a:
                w=np.array([(1-x)*(1-y),x*(1-y),x*y,(1-x)*y]);uv=np.einsum('k,nkj->nj',w,UV2[s]);px=np.clip((uv*R).astype(int),0,R-1)
                P[px[:,1],px[:,0]]=np.einsum('k,nkj->nj',w,Z[F2[s]]);NN[px[:,1],px[:,0]]=np.einsum('k,nkj->nj',w,N2[F2[s]]);have[px[:,1],px[:,0]]=1
    print('filled',have.mean(),time.time()-t0)
    # the approved body as a dense cloud with its own detail normals
    V,N,T,UV=o['V'],o['N'],o['T'],o['UV'];im=np.asarray(Image.open(io.BytesIO(o['img'][0])).convert('RGB'))/127.5-1;ic=np.asarray(Image.open(io.BytesIO(o['img'][1])).convert('RGB'))/255.
    a,b,c=T.T;du1=UV[b]-UV[a];du2=UV[c]-UV[a];det=du1[:,0]*du2[:,1]-du1[:,1]*du2[:,0];det=np.where(abs(det)<1e-12,1e-12,det);e1=V[b]-V[a];e2=V[c]-V[a]
    Tn=(e1*du2[:,1:]-e2*du1[:,1:])/det[:,None];Bn=-(e2*du1[:,:1]-e1*du2[:,:1])/det[:,None];nrm=lambda x:x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-12);Tn=nrm(Tn);Bn=nrm(Bn)
    cp=[];cn=[];cc=[];K=4
    for i in range(K):
        for j in range(K-i):
            w=np.array([(i+1/3)/K,(j+1/3)/K]);w=np.array([1-w.sum(),*w]);p=np.einsum('k,nkj->nj',w,V[T]);n=nrm(np.einsum('k,nkj->nj',w,N[T]));uv=np.einsum('k,nkj->nj',w,UV[T])%1
            h,wd=im.shape[:2];x=im[(uv[:,1]*(h-1)).astype(int),(uv[:,0]*(wd-1)).astype(int)];h,wd=ic.shape[:2];cl=ic[(uv[:,1]*(h-1)).astype(int),(uv[:,0]*(wd-1)).astype(int)]
            t=nrm(Tn-n*np.sum(Tn*n,1,keepdims=True));bb=np.cross(n,t);bb*=np.sign(np.sum(bb*Bn,1,keepdims=True));cp.append(p);cn.append(nrm(t*x[:,:1]+bb*x[:,1:2]+n*x[:,2:]));cc.append(cl)
    cp=np.concatenate(cp);cn=np.concatenate(cn);cc=np.concatenate(cc);print('cloud',len(cp));np.savez('out/cloud.npz',p=cp.astype('f4'),n=cn.astype('f4'),c=cc.astype('f4'))
    yy,xx=np.where(have);pt=P[yy,xx].astype(float);pn=nrm(NN[yy,xx].astype(float));KK=.012
    d,i=cKDTree(np.concatenate([cp,KK*cn],1)).query(np.concatenate([pt,KK*pn],1),k=3,workers=4,distance_upper_bound=.03);print('query',time.time()-t0)
    bad=~np.isfinite(d);d=np.where(bad,1,d);i=np.where(bad,0,i);w=1/(d+.001);w/=w.sum(1,keepdims=True);n=nrm(np.einsum('nk,nkj->nj',w,cn[i]));col=np.einsum('nk,nkj->nj',w,cc[i])
    # where the new body is human on its own (hands, feet, face, neck front) keep its own shape
    fit=np.load('out/l1.npz')['w'];fw=fit[F0]if len(fit)<1 else None
    tr=cKDTree(D['Y']);dq,iq=tr.query(pt,k=3,workers=4);wf=fit[iq].mean(1)
    PT0=pt;pt=lib.toman(pt);dd_=np.minimum(*[np.linalg.norm(pt-np.array([.137*g_,1.402,.132]),axis=1) for g_ in(1,-1)])
    k=np.clip((wf-.35)/.4,0,1)*np.clip((.009-d[:,0])/.004,0,1)*np.clip((np.sum(n*pn,1)-.35)/.3,0,1)
    for g_ in(1,-1):k=k*np.clip((np.linalg.norm(pt-np.array([g_*.18,1.338,-.072]),axis=1)-.05)/.035,0,1)      # deep armpit fold: the human shape alone
    for c_ in((.168,1.37,-.107),(-.189,1.382,-.120)):k=k*np.clip((np.linalg.norm(pt-np.array(c_),axis=1)-.018)/.02,0,1)
    k=k*np.clip((pt[:,1]-.24)/.1,0,1)      # shins above the shoe: calm skin
    pt=PT0;hdw=D['W1'][:,o['names'].index('Head')];k=k*(1-np.clip(hdw[iq].mean(1)*2,0,1))
    Cv=color(o);ov=(Cv[:,0]-Cv[:,2])>.25;bnd=np.zeros(len(V),bool);mx=ov[T].any(1)&~ov[T].all(1);bnd[T[mx].ravel()]=1;print('cloth edge',bnd.sum());db=cKDTree(V[bnd]).query(pt,workers=4)[0];k=k*np.clip((db-.007)/.012,0,1)
    n=nrm(pn*(1-k[:,None])+n*k[:,None])
    ang=np.zeros(len(D['Y']));
    W1=D['W1'];names=o['names'];ds=lambda S:sum(W1[:,q] for q,nn in enumerate(names) if nn.startswith(S+'Hand') or nn in(S+'Arm',S+'ForeArm'));ang=float(D['ang'])*(ds('Left')-ds('Right'));A=(ang[iq]*(1/(dq+1e-4))).sum(1)/(1/(dq+1e-4)).sum(1)
    n=rot(about(np.array([0,0,1.]),A),n)
    lum=col.mean(1);orange=(col[:,0]-col[:,2])>.2;L=np.full((R,R),np.nan);L[yy,xx]=np.where(orange|(k<.5),np.nan,lum)
    v=np.isfinite(L);L0=np.where(v,L,0);bl=lambda s:gaussian_filter(L0,s)/np.maximum(gaussian_filter(v.astype(float),s),1e-3);dotc=np.array([.137,1.402,.132]);sm_=[np.full(P.shape[:2],9.) for g_ in(1,-1)];sf=np.clip((np.minimum(*sm_)-.04)/.02,0,1);sh=np.where(v,np.clip(bl(1.2)/np.maximum(bl(40),.05),.62,1.05),1);kk=np.zeros((R,R));kk[yy,xx]=k;sh=1+1.55*(sh-1)*sf*np.clip(gaussian_filter(kk,6)/np.maximum(gaussian_filter(have.astype(float),6),1e-3)*2-1,0,1);sh=gaussian_filter(sh,1.)
    img=np.zeros((R,R,3),np.float32);img[yy,xx]=n;idx=distance_transform_edt(~have,return_distances=False,return_indices=True);img=img[idx[0],idx[1]];sh=sh[idx[0],idx[1]]
    for c_ in range(3):img[...,c_]=gaussian_filter(img[...,c_],.8)
    g4=nrm(np.stack([gaussian_filter(img[...,c_],5) for c_ in range(3)],-1));odd=gaussian_filter((np.sum(nrm(img)*g4,-1)<.8).astype(float),2);bb=np.zeros((R,R),bool);q_=np.linalg.norm(lib.toman(P)-np.array([-.075,1.245,.11]),axis=2)<.03;bb|=q_;arm=np.zeros((R,R))
    for g_ in(1,-1):arm=np.maximum(arm,1-np.clip((np.linalg.norm(lib.toman(P)-np.array([g_*.195,1.33,-.085]),axis=2)-.045)/.025,0,1))
    odd=np.clip(odd*4,0,1)*np.maximum(bb,arm);img=nrm(img)*(1-odd[...,None])+g4*odd[...,None]
    img=nrm(img);Image.fromarray(np.round(img*127.5+127.5).astype('u1')).save('out/man_n.jpg',quality=88,subsampling=0);Image.fromarray(np.round(np.clip(sh/1.05,0,1)*255).astype('u1')).resize((1024,1024),Image.LANCZOS).save('out/man_s.jpg',quality=82)
    import os;print('kb',os.path.getsize('out/man_n.jpg')//1024,os.path.getsize('out/man_s.jpg')//1024,time.time()-t0)
