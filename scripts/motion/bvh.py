import numpy as np
def rot(ax,a):
  c,s=np.cos(a),np.sin(a); z=np.zeros_like(a); o=np.ones_like(a)
  M={'X':[[o,z,z],[z,c,-s],[z,s,c]],'Y':[[c,z,s],[z,o,z],[-s,z,c]],'Z':[[c,-s,z],[s,c,z],[z,z,o]]}[ax]
  return np.moveaxis(np.array(M),(0,1),(1,2))
def load(f):
  L=open(f).read().split('\n'); J=[];st=[];i=0;nc=0
  while 'MOTION' not in L[i]:
    w=L[i].split()
    if w:
      if w[0] in('ROOT','JOINT'): J.append(dict(n=w[1],p=st[-1] if st else -1)); st.append(len(J)-1)
      elif w[0]=='End': J.append(dict(n=J[st[-1]]['n']+'_end',p=st[-1],ch=[],c0=nc)); st.append(len(J)-1)
      elif w[0]=='OFFSET': J[st[-1]]['o']=np.array(list(map(float,w[1:4])))
      elif w[0]=='CHANNELS': J[st[-1]]['ch']=w[2:]; J[st[-1]]['c0']=nc; nc+=int(w[1])
      elif w[0]=='}': st.pop()
    i+=1
  dt=float(L[i+2].split()[-1]); D=np.array([list(map(float,l.split())) for l in L[i+3:] if l.strip()])
  D=D[1:]  # first frame is a T-pose
  n=len(D); P={};R={}
  for j in J:
    r=np.tile(np.eye(3),(n,1,1)); t=np.tile(j['o'],(n,1)).astype(float)
    for k,c in enumerate(j['ch']):
      v=D[:,j['c0']+k]
      if 'position' in c: t[:,'XYZ'.index(c[0])]=v
      else: r=r@rot(c[0],np.radians(v))
    if j['p']<0: R[j['n']]=r;P[j['n']]=t
    else:
      q=J[j['p']]['n']; R[j['n']]=R[q]@r; P[j['n']]=P[q]+np.einsum('nij,nj->ni',R[q],t)
  return P,R,dt
