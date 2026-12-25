import numpy as np,struct,lzma,os,glob
D=os.path.dirname(os.path.abspath(__file__))
for p in glob.glob(D+'/sq/*.sq'):
    o=D+'/c/'+os.path.basename(p)[:-3]+'.mdd'
    if os.path.exists(o):continue
    b=open(p,'rb').read();nf,nv,lo,hi=struct.unpack('<iiff',b[:16]);h=b[16:16+4*nf];r=lzma.decompress(b[16+4*nf:]);x=np.frombuffer(r,'u1').reshape(2,-1).T.tobytes();d=np.frombuffer(x,'<u2').reshape(nf,3,nv).transpose(0,2,1);q=d.copy()
    for f in range(1,nf):q[f]=d[f]+q[f-1] if f<2 else d[f]+2*q[f-1]-q[f-2]
    A=(q.astype('f4')/65535*(hi-lo)+lo).astype('>f4');open(o,'wb').write(struct.pack('>ii',nf,nv)+h+A.tobytes());print('unpacked',o)
