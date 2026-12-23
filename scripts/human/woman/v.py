import sys,lib,numpy as np
exec(open('fit3.py').read().replace("lib.render(","0 and lib.render("))
s=(o['V'],o['T'],None,o['N']);a=(X,TF)
lib.render('out/v.jpg',[a,s,a,s],cam=(0,45,90,180),W=500,H=430,z=(3.4,3.4,2.4,2.4),look=((0,1.3,0),(0,1.3,0),(0,.8,0),(0,.8,0)))
