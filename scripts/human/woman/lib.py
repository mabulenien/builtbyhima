import numpy as np,json,base64,subprocess,sys,os
sys.path.insert(0,'/home/user/builtbyhima/scripts/motion')
R='/home/user/builtbyhima/assets/3d/'
def old(path='f/squat.bbh'):
    g=json.load(open(R+path));b1=open(os.path.dirname(R+path)+'/'+g['buffers'][1]['uri'].replace('.json','.bin'),'rb').read();b0=base64.b64decode(g['buffers'][0]['uri'].split(',',1)[1])
    def acc(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];b=(b0,b1)[v['buffer']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];t={5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']]
        return np.frombuffer(b,t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],n)
    nd=[n for n in g['nodes'] if n.get('name')=='body'][0];p=g['meshes'][nd['mesh']]['primitives'][0];A=p['attributes'];s=g['skins'][nd['skin']]
    names=[g['nodes'][j]['name'] for j in s['joints']];ibm=acc(s['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float)
    bind=np.linalg.inv(ibm)
    im=[g['bufferViews'][x['bufferView']] for x in g['images']];im=[b1[v['byteOffset']:v['byteOffset']+v['byteLength']] for v in im]
    return dict(V=acc(A['POSITION']).astype(float),N=acc(A['NORMAL']).astype(float),UV=acc(A['TEXCOORD_0']).astype(float),J=acc(A['JOINTS_0']),W=acc(A['WEIGHTS_0']).astype(float),T=acc(p['indices']).reshape(-1,3).astype(int),names=names,bind=bind,ibm=ibm,img=im,g=g)
def normals(V,T):
    f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);n=np.zeros_like(V)
    for k in range(3):np.add.at(n,T[:,k],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def tris(F):F=np.asarray(F);return np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]])
def render(out,items,cam=(0,),W=500,H=800,z=1.0,look=(0,.9,0),cols=None):
    """items: list of (V,T,color(n,3)|None[,N]); cam: azimuth list or (az,el); one row per item"""
    d='/tmp/hrw';os.makedirs(d,exist_ok=True);js=[]
    for i,it in enumerate(items):
        V,T=it[0],it[1];C=it[2] if len(it)>2 and it[2] is not None else np.full_like(V,.8);N=it[3] if len(it)>3 else normals(V,T)
        for nm,a in (('p',V),('n',N),('c',C)):np.asarray(a,'<f4').tofile(f'{d}/{i}{nm}')
        np.asarray(T,'<u4').tofile(f'{d}/{i}t')
    looks=look if isinstance(look[0],(tuple,list)) else [look]*len(items)
    zs=z if isinstance(z,(list,tuple)) else [z]*len(items)
    json.dump(dict(n=len(items),cam=[c if isinstance(c,(tuple,list)) else (c,4) for c in cam],W=W,H=H,z=zs,look=looks,out=os.path.abspath(out)),open(d+'/job.json','w'))
    subprocess.run(['node','/home/user/woman/render.js'],check=True,timeout=170)

def toman(P):
    """her body measured in his: every height, width and depth that was tuned on the man can be used on her"""
    P=np.asarray(P,float);y=P[...,1];f=np.interp(y,[0,.6,.85,.94,1.046,1.156,1.27,1.33,1.42,1.6],[1.,1.1,1.15,1.17,1.2,1.25,1.38,1.4,1.2,1.0])
    return np.stack([P[...,0]*f,np.interp(y,[-.1,0,.136,.51,.855,.936,1.046,1.156,1.27,1.294,1.33,1.413,1.637],[-.1,0,.146,.57,.945,1.039,1.157,1.275,1.396,1.431,1.477,1.549,1.806]),P[...,2]*1.1],-1)
