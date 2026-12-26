import mh,lib,fit1,numpy as np,io,scipy.sparse as sp
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from PIL import Image
from rig import unit
o,T=fit1.target()
NB=13380
F=mh.body;TF=lib.tris(F)
def graph(F,n):
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]);e=np.sort(e,1);u,c=np.unique(e,axis=0,return_counts=True)
    A=sp.coo_matrix((np.ones(len(u)),(u[:,0],u[:,1])),(n,n));A=(A+A.T).tocsr();return A,u,c
def color(o):
    im=np.asarray(Image.open(io.BytesIO(o['img'][1])).convert('RGB'))/255.;h,w=im.shape[:2]
    if o.get('flip'):pass
    x=np.clip((o['UV'][:,0]%1*w).astype(int),0,w-1);y=np.clip((o['UV'][:,1]%1*h).astype(int),0,h-1);return im[y,x]
if __name__=='__main__':
    A,u,c=graph(F,NB);b=u[c==1];print('boundary edges',len(b));
    import collections
    # loops
    G=sp.coo_matrix((np.ones(len(b)),(b[:,0],b[:,1])),(NB,NB));k,l=sp.csgraph.connected_components(G+G.T);P=np.load('out/posed.npz')['Q']
    for q in np.unique(l[b[:,0]]):
        v=np.where(l==q)[0];print(len(v),P[v].mean(0).round(3))
    print('components',sp.csgraph.connected_components(A)[0])
    C=color(o);or_=(C[:,0]-C[:,2])>.3;print('orange',or_.sum(),o['V'][or_].min(0),o['V'][or_].max(0))
    lib.render('out/c.jpg',[(o['V'],o['T'],C**2.2,o['N'])],cam=(0,90,180,270),W=520,H=620,z=1.05)
