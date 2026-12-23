exec(open('fit3.py').read().replace("lib.render(","0 and lib.render("))
import subdiv,sys
F1,S1=subdiv.cc(F,NB);n1=S1.shape[0]
Y=S1@X;w1=np.clip(S1@w,0,1);arm1=S1@arm;W1=S1@W
# more freedom at the finer level: follow the carved look, but calmer where joints bend
A1,_,_=graph(F1,n1);L1=sp.eye(n1)-sp.diags(1/np.maximum(np.asarray(A1.sum(1)).ravel(),1))@A1;LL1=(L1.T@L1).tocsr();T1=lib.tris(F1)
b1=Y.copy()
for lam in (4,2,1,.5,.3,.2,.2):
    Y,g=step(Y,b1,lam,.02,LL1,w1,T1,arm1,n1);print(lam,(np.linalg.norm(Y-b1,axis=1)*1000).max().round(1))

F2,S2=subdiv.cc(F1,n1);n2=S2.shape[0];Z=S2@Y;w2=np.clip(S2@w1,0,1);arm2=S2@arm1;A2,_,_=graph(F2,n2);L2=0;T2=lib.tris(F2)
# finest level: only small shifts along the surface normal
b2=Z.copy()
for _ in range(3):
    N2=lib.normals(Z,T2);d,i=tree.query(np.concatenate([Z,K*N2,.05*arm2[:,None]],1),k=4);q=1/(d+.002);q/=q.sum(1,keepdims=True)
    h=(np.einsum('nkj,nkj->nk',Vt[i]-Z[:,None],Nt[i])*q).sum(1);cs=np.sum((Nt[i]*q[:,:,None]).sum(1)*N2,1);h=np.where((cs>.5)&(abs(h)<.006),h,0)*w2
    for _ in range(3):h=.5*h+.5*(A2@h)/np.maximum(np.asarray(A2.sum(1)).ravel(),1)
    Z=Z+N2*h[:,None]
print('fine',abs(Z-b2).max())
np.savez('out/l2.npz',Z=Z,F=F2)
np.savez('out/l1.npz',Y=Y,w=w1,W=W1,F=F1,arm=arm1)

# --- rest pose with the arms lifted 32 degrees: half way through what a shoulder does
from rig import about,rot
ANG=np.radians(32);T_=dict(T);raw=D['Q'][:NB]
for S,sg in(('Left',1),('Right',-1)):
    R=about([0,0,1.],np.array(sg*ANG));c0=T[S+'Arm']
    for n in T:
        if n.startswith(S+'Hand') or n==S+'ForeArm':T_[n]=c0+rot(R,T[n]-c0)
        if n==S+'hinge':T_[n]=rot(R,T[n])
Pm=D['P'];rr=fit1.repose(Pm,names,T_)[0][:NB];rr[hf]=raw[hf];rr[~used]=raw[~used]
def desc(S):return sum(W[:,ix[n]] for n in names if n.startswith(S+'Hand') or n in(S+'Arm',S+'ForeArm'))
ang=ANG*(desc('Left')-desc('Right'))
Sall=S2@S1;ang2=Sall@ang;RR=about(np.array([0,0,1.]),ang2)
Zr=Sall@rr+rot(RR,Z-Sall@raw)
Yr=Zr[:n1]
np.savez('out/rest.npz',F0=F,Zr=Zr,Yr=Yr,Z=Z,Y=Z[:n1],F1=F1,F2=F2,W1=W1,W2=S2@W1,ang=ANG,hf=np.asarray(Sall@hf.astype(float)))
lib.render('out/f.jpg',[(Zr,T2)],cam=(0,40,90,180),W=520,H=620,z=2.0,look=(0,1.3,0))
lib.render('out/e4.jpg',[(Z,T2),(Z,T2)],cam=(0,40,90,-120),W=520,H=620,z=(2.4,5),look=((0,.5,0),(0,1.56,0)))
