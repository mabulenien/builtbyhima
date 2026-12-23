import json,glob,numpy as np,sys
from scipy.optimize import least_squares
np.set_printoptions(precision=1,suppress=True,linewidth=200)
import fit1
o,T=fit1.target();names=list(o['names'])
HF={}
for S in('Left','Right'):
    i=names.index(S+'Hand');M=o['bind'][i];R=M[:3,:3]/np.linalg.norm(M[:3,:3],axis=0);c=M[:3,3]
    HF[S]={f+str(k):R.T@(T[S+'Hand'+f+str(k)]-c) for f in('Thumb','Index','Middle','Ring','Pinky') for k in(1,2,3,4)}
def samp(t,n=26):
    t=np.array(t);A=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1);rng=np.random.default_rng(0);k=rng.choice(len(t),9000,p=A/A.sum());a,b=rng.random((2,9000));f=a+b>1;a[f],b[f]=1-a[f],1-b[f];return t[k,0]+(t[k,1]-t[k,0])*a[:,None]+(t[k,2]-t[k,0])*b[:,None]
if __name__=='__main__':
    for S in HF:print(S,{k:(1000*v).round(1) for k,v in HF[S].items()})
    D={}
    for p in glob.glob('/tmp/h/hand_%s?.json'%('f' if 'f' in sys.argv else '')):D.update(json.load(open(p)))
    res={}
    for f in sorted(D):
        for S in HF:
            for j,o_ in enumerate(D[f]):
                H=HF[S];ax0=H['Pinky1']-H['Index1'];ax0/=np.linalg.norm(ax0);mid=(H['Middle1']+H['Ring1'])/2;y=H['Middle1']/np.linalg.norm(H['Middle1']);best=None
                pn=np.cross(ax0,y);pn*=np.sign(pn@(H['Thumb3']-mid));
                for n,t in o_[S].items():
                    try:P=samp(t)
                    except Exception:continue
                    q=P-mid;s=q@ax0;u=q@pn;v=q@y;m=(abs(s)<.035)&(u>-.01)&(u<.075)&(v>-.075)&(v<.045);P=P[m]
                    if len(P)<60:continue
                    def F(x):
                        d=ax0+x[2]*y+x[3]*pn;d/=np.linalg.norm(d);c=mid+x[0]*y+x[1]*pn;r=P-c;return np.linalg.norm(r-np.outer(r@d,d),axis=1)-x[4]
                    r=least_squares(F,[0,.03,0,0,.015],loss='soft_l1',f_scale=.002);x=r.x;e=np.median(abs(F(x)))
                    if best is None or e<best[0]:best=(e,n,x,len(P),o_['H'+S])
                if best and .006<abs(best[2][4])<.06 and best[0]<.004:res.setdefault((f,S),[]).append(best)
    json.dump({f+'|'+S:[[float(e),n,x.tolist(),k,hh] for e,n,x,k,hh in v] for (f,S),v in res.items()},open('/tmp/h/bars%s.json'%('f' if 'f' in sys.argv else ''),'w'))
    print(len(D),'files',len(res),'hands on a bar')
    for (f,S),v in res.items():
        if S=='Right' or (f,'Right') not in res:print(f,S,' | '.join('%s e%.1f v%.0f u%.0f tilt %.2f %.2f r%.1f'%(n,1000*e,1000*x[0],1000*x[1],x[2],x[3],1000*x[4]) for e,n,x,k,hh in v))
    print('none:',[f for f in D if (f,'Left') not in res and (f,'Right') not in res])
