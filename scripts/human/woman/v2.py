import sys,lib,numpy as np
exec(open('fit3.py').read().replace("lib.render(","0 and lib.render("))
s=(o['V'],o['T'],None,o['N']);a=(X,TF);b=(base,TF)
print(Q[loop].min(0),Q[loop].max(0),[Q[loop][np.argmax(Q[loop][:,2])]])
lib.render('out/v.jpg',[b,a,s],cam=(0,45,90,(30,-25)),W=500,H=460,z=6,look=(0,1.45,0))
lib.render('out/v3.jpg',[b,a,s],cam=(20,60,(0,-20)),W=500,H=460,z=7,look=(0.03,1.15,0.05))
