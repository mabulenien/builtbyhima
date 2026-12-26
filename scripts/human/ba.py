import json,base64,io
from PIL import Image,ImageDraw
g=lambda p:{k:v for i in(0,1) for k,v in json.load(open(f'/tmp/h/{p}_{i}.json')).items()}
B,A=g('ob'),g('oa');im=lambda x:Image.open(io.BytesIO(base64.b64decode(x.split(',')[1]))).resize((240,240))
m=Image.new('RGB',(1920,240*8));d=ImageDraw.Draw(m)
for r,f in enumerate(sorted(A)):
    for j in range(4):m.paste(im(B[f][j]),(j*240,r*240));m.paste(im(A[f][j]),(960+j*240,r*240))
    d.text((4,r*240+4),f,fill=(200,0,0))
m.save('/tmp/h/ba.jpg')
