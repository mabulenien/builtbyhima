# Make every exercise of one gender use ONE shared character .bin by giving the character mesh its own skin
import json,glob,base64,struct,collections,sys,os
import numpy as np
sub=sys.argv[1]; dry=len(sys.argv)>2
CT={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
bins={}
def bufbytes(g,bi):
    u=g['buffers'][bi]['uri']
    if u.startswith('data:'): return base64.b64decode(u.split(',',1)[1])
    k=u[:-5]
    if k not in bins: bins[k]=open(f'{sub}/{k}.bin','rb').read()
    return bins[k]
def acc(g,ai):
    a=g['accessors'][ai];bv=g['bufferViews'][a['bufferView']];b=bufbytes(g,bv['buffer'])
    off=bv.get('byteOffset',0)+a.get('byteOffset',0);n=NC[a['type']];dt=CT[a['componentType']]
    return np.frombuffer(b,dt,a['count']*n,off).reshape(a['count'],n)
files=sorted(glob.glob(sub+'/*.bbh'))
use=collections.Counter(json.load(open(f))['buffers'][1]['uri'] for f in files)
canon=use.most_common(1)[0][0]
def charmesh(g):
    for ni,n in enumerate(g['nodes']):
        if 'mesh' in n and 'skin' in n:
            p=g['meshes'][n['mesh']]['primitives'][0]
            if g['bufferViews'][g['accessors'][p['attributes']['JOINTS_0']]['bufferView']]['buffer']==1: return ni,p
cg=json.load(open([f for f in files if json.load(open(f))['buffers'][1]['uri']==canon][0]))
cni,cp=charmesh(cg); CJ=acc(cg,cp['attributes']['JOINTS_0']).astype(int); W=acc(cg,cp['attributes']['WEIGHTS_0'])
canonlay=[(bv.get('byteOffset',0),bv['byteLength']) for bv in cg['bufferViews'] if bv['buffer']==1]
nC=CJ.max()+1
done=skip=0
for f in files:
    g=json.load(open(f)); u=g['buffers'][1]['uri']
    if u==canon: continue
    lay=[(bv.get('byteOffset',0),bv['byteLength']) for bv in g['bufferViews'] if bv['buffer']==1]
    if lay!=canonlay: print('skip (other mesh)',f,u); skip+=1; continue
    ni,p=charmesh(g); VJ=acc(g,p['attributes']['JOINTS_0']).astype(int); VW=acc(g,p['attributes']['WEIGHTS_0'])
    assert np.array_equal(VW,W)
    m={}
    mask=W>0
    for a,v in zip(CJ[mask],VJ[mask]):
        if m.setdefault(a,v)!=v: raise SystemExit(f'not a permutation {f}')
    sk=g['skins'][g['nodes'][ni]['skin']]; IBM=acc(g,sk['inverseBindMatrices'])
    order=[int(m.get(a,0)) for a in range(int(nC))]
    newJ=[int(sk["joints"][v]) for v in order]; newIBM=IBM[order].astype(np.float32).tobytes()
    # append IBM to buffer 0
    b0=bytearray(bufbytes(g,0)); pad=(-len(b0))%4; b0+=b'\0'*pad; off=len(b0); b0+=newIBM
    g['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(newIBM)})
    g['accessors'].append({'bufferView':len(g['bufferViews'])-1,'componentType':5126,"count":int(nC),'type':'MAT4'})
    g['buffers'][0]['uri']='data:application/octet-stream;base64,'+base64.b64encode(bytes(b0)).decode(); g['buffers'][0]['byteLength']=len(b0)
    ns={'joints':newJ,'inverseBindMatrices':len(g['accessors'])-1}
    if 'skeleton' in sk: ns['skeleton']=sk['skeleton']
    g['skins'].append(ns); g['nodes'][ni]['skin']=len(g['skins'])-1
    g['buffers'][1]['uri']=canon
    # verify: same bone + same IBM for every weighted influence
    for a,v in list(m.items()):
        assert newJ[a]==sk['joints'][v] and np.array_equal(np.frombuffer(newIBM,np.float32).reshape(-1,16)[a],IBM[v])
    if not dry:
        s=json.dumps(g,separators=(',',':')); open(f,'w').write(s)
    done+=1
print(sub,'canon',canon,'rewired',done,'skipped',skip)
