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
    # the soft relief of the new body itself: directions from its finest surface, and a light shade in its valleys
    nrm=lambda x:x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-12)
    yy,xx=np.where(have);pt=P[yy,xx].astype(float);T2=lib.tris(F2);n=nrm(NN[yy,xx].astype(float))
    tr=cKDTree(D['Y']);dq,iq=tr.query(pt,k=3,workers=4);W1=D['W1'];names=o['names'];ds=lambda S:sum(W1[:,q] for q,nn in enumerate(names) if nn.startswith(S+'Hand') or nn in(S+'Arm',S+'ForeArm'));ang=float(D['ang'])*(ds('Left')-ds('Right'));A=(ang[iq]*(1/(dq+1e-4))).sum(1)/(1/(dq+1e-4)).sum(1)
    n=rot(about(np.array([0,0,1.]),A),n)
    import scipy.sparse as sp
    e=np.concatenate([F2[:,[0,1]],F2[:,[1,2]],F2[:,[2,3]],F2[:,[3,0]]]);M=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(Z),)*2);M=((M+M.T)>0).astype(float).tocsr();M=sp.diags(1/np.maximum(np.asarray(M.sum(1)).ravel(),1))@M
    cav=0
    for rounds,gain in((12,150.),(60,48.)):
        S=Z.copy()
        for _ in range(rounds):S=.5*S+.5*(M@S)
        cav=cav+np.clip(np.sum((Z-S)*N2,1)*gain,-.08,.04)
    cav=cav*(1-np.clip(D['hf'],0,1)*.6);dq,iq=cKDTree(Z).query(pt,k=3,workers=4);q_=1/(dq+1e-4);sh=np.ones((R,R));sh[yy,xx]=1+np.clip((cav[iq]*q_).sum(1)/q_.sum(1),-.09,.03)
    img=np.zeros((R,R,3),np.float32);img[yy,xx]=n;idx=distance_transform_edt(~have,return_distances=False,return_indices=True);img=img[idx[0],idx[1]];sh=sh[idx[0],idx[1]]
    for c_ in range(3):img[...,c_]=gaussian_filter(img[...,c_],.8)
    img=nrm(img);Image.fromarray(np.round(img*127.5+127.5).astype('u1')).save('out/man_n.jpg',quality=88,subsampling=0);Image.fromarray(np.round(np.clip(sh/1.05,0,1)*255).astype('u1')).resize((1024,1024),Image.LANCZOS).save('out/man_s.jpg',quality=82)
    import os;print('kb',os.path.getsize('out/man_n.jpg')//1024,os.path.getsize('out/man_s.jpg')//1024,time.time()-t0)
