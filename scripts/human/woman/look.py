import sys;import lib,io,numpy as np
from PIL import Image
o=lib.old('f/squat.bbh')
im=np.asarray(Image.open(io.BytesIO(o['img'][1])).convert('RGB'))/255.;h,w=im.shape[:2]
C=im[np.clip((o['UV'][:,1]%1*h).astype(int),0,h-1),np.clip((o['UV'][:,0]%1*w).astype(int),0,w-1)]
Image.open(io.BytesIO(o['img'][0])).resize((900,900)).save('out/on.jpg');Image.open(io.BytesIO(o['img'][1])).resize((900,900)).save('out/oc.jpg')
it=(o['V'],o['T'],C**2.2,o['N'])
lib.render('out/o1.jpg',[it,it,it],cam=(0,45,90,180),W=520,H=560,z=(6.5,4,3.2),look=((0,1.55,-.03),(0,1.2,0),(0,.85,0)))
