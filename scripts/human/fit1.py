"""MakeHuman body -> our skeleton (bind pose of the app files), then its surface pulled onto the approved look."""
import mh,lib,json,numpy as np
from rig import between,rot,unit,mul,inv
RIG=json.load(open(mh.D+'rigs/standard/rig.default.json'))
WJ=json.load(open(mh.D+'rigs/standard/weights.default.json'))['weights']
from collections import defaultdict
cube=defaultdict(set)
for f,g in zip(mh.F,mh.G):
    if g.startswith('joint'):cube[g].update(f)
def head(P,b,end='head'):
    h=RIG[b][end]
    if h['strategy']=='CUBE':return P[list(cube[h['cube_name']])].mean(0)
    if h['strategy']=='MEAN':return P[h['vertex_indices']].mean(0)
    return P[h['vertex_index']]
FING={'Thumb':1,'Index':2,'Middle':3,'Ring':4,'Pinky':5}
MAP={}   # MakeHuman bone -> our bone
for S,s in (('Left','L'),('Right','R')):
    for a,b in {'clavicle':'Shoulder','shoulder01':'Shoulder','upperarm01':'Arm','upperarm02':'Arm','lowerarm01':'ForeArm','lowerarm02':'ForeArm','wrist':'Hand','metacarpal1':'Hand','metacarpal2':'Hand','metacarpal3':'Hand','metacarpal4':'Hand','upperleg01':'UpLeg','upperleg02':'UpLeg','lowerleg01':'Leg','lowerleg02':'Leg','foot':'Foot'}.items():MAP[a+'.'+s]=S+b
    for f,i in FING.items():
        for k in (1,2,3):MAP['finger%d-%d.%s'%(i,k,s)]=S+'Hand%s%d'%(f,k)
    MAP['pelvis.'+s]='Hips';MAP['breast.'+s]='Spine'
MAP.update(root='Hips',spine05='Hips',spine04='Spine02',spine03='Spine01',spine02='Spine',spine01='Spine',neck01='neck',neck02='neck',neck03='Head',head='Head')
def our(b):
    if b in MAP:return MAP[b]
    if b.startswith('toe'):return ('Left' if b.endswith('L') else 'Right')+'ToeBase'
    return 'Head'
def weights(names):
    W=np.zeros((len(mh.V),len(names)));ix={n:i for i,n in enumerate(names)}
    for b,l in WJ.items():
        if l:
            l=np.array(l);W[l[:,0].astype(int),ix[our(b)]]+=l[:,1]
    s=W.sum(1,keepdims=True);W[s[:,0]==0,ix['Head']]=1
    return W/np.maximum(W.sum(1,keepdims=True),1e-9)
def joints(P):
    J={}
    for S,s in (('Left','L'),('Right','R')):
        for b,n in (('clavicle','Shoulder'),('upperarm01','Arm'),('lowerarm01','ForeArm'),('wrist','Hand'),('upperleg01','UpLeg'),('lowerleg01','Leg'),('foot','Foot'),('toe2-1','ToeBase')):J[S+n]=head(P,b+'.'+s)
        for f,i in FING.items():
            for k in (1,2,3):J[S+'Hand%s%d'%(f,k)]=head(P,'finger%d-%d.%s'%(i,k,s))
            J[S+'Hand%s4'%f]=head(P,'finger%d-3.%s'%(i,s),'tail')
    J['neck']=head(P,'neck01');J['Head']=head(P,'head');return J
def basis(a,b,c):
    y=unit(b-a);z=unit(np.cross(y,c));x=np.cross(z,y)
    return np.stack([x,y,z],-1)
def repose(P,names,T):
    """P: MakeHuman verts in metres; T: name -> target joint position"""
    A=joints(P);W=weights(names);out=np.zeros_like(P);M={}
    def seg(n,a,b,ta,tb,ref,tref,cross=1.):
        B0=basis(a,b,ref);B1=basis(ta,tb,tref);k=np.linalg.norm(tb-ta)/np.linalg.norm(b-a)
        L=B1@np.diag([cross,k,cross])@B0.T;M[n]=(L,ta-L@a)
    hs,ht=(A['LeftUpLeg']+A['RightUpLeg'])/2,(T['LeftUpLeg']+T['RightUpLeg'])/2
    ky=(T['neck'][1]-ht[1])/(A['neck'][1]-hs[1]);kx=1.0;L=np.diag([kx,ky,1.]);tor=(L,ht-L@hs)
    for n in ('Hips','Spine02','Spine01','Spine','LeftShoulder','RightShoulder'):M[n]=tor
    seg('neck',A['neck'],A['Head'],T['neck'],T['Head'],np.array([1.,0,0]),np.array([1.,0,0]))
    top=P[:13380,1].max();kh=(T['top']-T['Head'][1])/(top-A['Head'][1]);L=np.diag([kh,kh,kh]);M['Head']=(L,T['Head']-L@A['Head'])
    for S in ('Left','Right'):
        g=lambda n:(A[S+n],T[S+n])
        def pal(D):return np.cross(D[S+'HandIndex1']-D[S+'Hand'],D[S+'HandPinky1']-D[S+'Hand'])   # palm normal
        # elbow axis: MakeHuman's own bend at rest; ours is the app's hinge
        from rig import HINGE
        ea=np.cross(A[S+'Arm']-A[S+'ForeArm'],A[S+'Hand']-A[S+'ForeArm']);et=T[S+'hinge'];
        if np.linalg.norm(ea)>0:ea=unit(ea)
        seg(S+'Arm',A[S+'Arm'],A[S+'ForeArm'],T[S+'Arm'],T[S+'ForeArm'],ea,et)
        seg(S+'ForeArm',A[S+'ForeArm'],A[S+'Hand'],T[S+'ForeArm'],T[S+'Hand'],ea,et)
        seg(S+'Hand',A[S+'Hand'],A[S+'HandMiddle1'],T[S+'Hand'],T[S+'HandMiddle1'],pal(A),pal(T))
        for f in FING:
            for k in (1,2,3):
                a,b=S+'Hand%s%d'%(f,k),S+'Hand%s%d'%(f,k+1)
                pa,pt=pal(A),pal(T)
                if f=='Thumb':
                    q=lambda D:np.cross(D[S+'HandThumb2']-D[S+'HandThumb1'],D[S+'HandIndex1']-D[S+'Hand']);pa,pt=q(A),q(T)
                seg(a,A[a],A[b],T[a],T[b],pa,pt)
        xa=np.array([1.,0,0])
        seg(S+'UpLeg',A[S+'UpLeg'],A[S+'Leg'],T[S+'UpLeg'],T[S+'Leg'],xa,xa);seg(S+'Leg',A[S+'Leg'],A[S+'Foot'],T[S+'Leg'],T[S+'Foot'],xa,xa)
        seg(S+'Foot',A[S+'Foot'],A[S+'ToeBase'],T[S+'Foot'],T[S+'ToeBase'],xa,xa);M[S+'ToeBase']=M[S+'Foot']
    for i,n in enumerate(names):
        w=W[:,i]
        if n in M and w.any():out+=w[:,None]*(P@M[n][0].T+M[n][1])
    return out,W,A
def target():
    o=lib.old();T={n:o['bind'][i][:3,3] for i,n in enumerate(o['names'])};T['top']=o['V'][:,1].max()
    from rig import HINGE
    for S in ('Left','Right'):
        i=o['names'].index(S+'Arm');T[S+'hinge']=o['bind'][i][:3,:3]@HINGE[S];T[S+'hinge']=unit(T[S+'hinge'])
        for f in FING:
            a,b=T[S+'Hand%s2'%f],T[S+'Hand%s3'%f];T[S+'Hand%s4'%f]=b+(b-a)*(.95 if f!='Thumb' else 1.1)
    return o,T
if __name__=='__main__':
    o,T=target();P=mh.male()/10;P[:,1]-=P[:13380,1].min();P*=T['top']/P[:13380,1].max()
    A=joints(P)
    for S in ('Left',):
        e=np.cross(A[S+'Arm']-A[S+'ForeArm'],A[S+'Hand']-A[S+'ForeArm']);print('mh elbow bend sin',np.linalg.norm(e)/np.linalg.norm(A[S+'Arm']-A[S+'ForeArm'])/np.linalg.norm(A[S+'Hand']-A[S+'ForeArm']),'axis',unit(e),'ours',T[S+'hinge'],'geom',unit(np.cross(T[S+'Arm']-T[S+'ForeArm'],T[S+'Hand']-T[S+'ForeArm'])))
        for n in ('Arm','ForeArm','Hand','HandMiddle1','UpLeg','Leg','Foot'):print(n,A[S+n].round(3),T[S+n].round(3))
    Q,W,_=repose(P,o['names'],T);np.savez('out/posed.npz',Q=Q,P=P,W=W)
    F=lib.tris(mh.body)
    lib.render('out/b.jpg',[(o['V'],o['T'],None,o['N']),(Q,F)],cam=(0,40,90,180),W=520,H=620,z=1.05)
    c=T['LeftHand']
    lib.render('out/b2.jpg',[(o['V'],o['T'],None,o['N']),(Q,F)],cam=(0,60,120,250),W=500,H=500,z=7,look=(c[0],c[1]-.06,c[2]))
