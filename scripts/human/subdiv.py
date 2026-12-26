import numpy as np,scipy.sparse as sp
def cc(F,n):
    """Catmull-Clark on quads and triangles (a triangle has -1 in its last place): new quads and the matrix that makes the new vertices"""
    F=np.asarray(F);m=len(F);k=np.where(F[:,3]<0,3,4);nx=np.where(np.arange(4)[None]+1<k[:,None],np.roll(F,-1,1),F[:,:1]);use=np.arange(4)[None]<k[:,None]
    a,b=F[use],nx[use];fi=np.repeat(np.arange(m),k);es=np.sort(np.stack([a,b],1),1);u,inv=np.unique(es,axis=0,return_inverse=True);inv=inv.ravel();ne=len(u)
    Fp=sp.csr_matrix((1/k[fi],(fi,a)),(m,n));Em=sp.csr_matrix((np.full(2*ne,.5),(np.repeat(np.arange(ne),2),u.ravel())),(ne,n))
    EF=sp.csr_matrix((np.full(len(a),.5),(inv,fi)),(ne,m));Ep=.5*Em+.5*EF@Fp
    val=np.bincount(u.ravel(),minlength=n).astype(float);iv=1/np.maximum(val,1)
    VF=sp.csr_matrix((np.ones(len(a)),(a,fi)),(n,m));VE=sp.csr_matrix((np.ones(2*ne),(u.ravel(),np.repeat(np.arange(ne),2))),(n,ne))
    Vp=sp.diags(iv*iv)@(VF@Fp)+sp.diags(2*iv*iv)@(VE@Em)+sp.diags(np.maximum(val-3,0)*iv)
    S=sp.vstack([Vp,Ep,Fp]).tocsr();E=np.full((m,4),-1);E[use]=inv+n;c=np.arange(m)+n+ne;NF=[]
    for j in range(4):
        q=use[:,j];pr=np.where(j==0,k-1,j-1);NF.append(np.stack([F[q,j],E[q,j],c[q],E[np.arange(m)[q],pr[q]]],1))
    return np.concatenate(NF),S
