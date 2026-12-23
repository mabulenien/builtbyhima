import json,base64,io,sys;from PIL import Image,ImageDraw
D={}
for k in range(4):
    try:D.update(json.load(open('/tmp/h/hs_%d.json'%k)))
    except Exception as e:print(e)
import os
if os.environ.get('ONLY'):D={k:v for k,v in D.items() if k in os.environ['ONLY'].split(',')}
N=sorted(D);per=int(sys.argv[1]) if len(sys.argv)>1 else 48;cols=3
for p in range(0,len(N),per):
    q=N[p:p+per];s=Image.open(io.BytesIO(base64.b64decode(D[q[0]][0].split(',')[1]))).size[0];rows=-(-len(q)//cols);m=Image.new('RGB',(cols*4*s,rows*s));d=ImageDraw.Draw(m)
    for i,f in enumerate(q):
        for j,x in enumerate(D[f]):m.paste(Image.open(io.BytesIO(base64.b64decode(x.split(',')[1]))),((i%cols*4+j)*s,i//cols*s))
        d.text((i%cols*4*s+4,i//cols*s+3),f,fill=(200,0,0))
    m.save('/tmp/h/hsheet%d.jpg'%(p//per),quality=85);print(m.size)
