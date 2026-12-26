"""Front squat, arms crossed over the bar: elbows up and in front of the shoulders (they had dropped and met in the middle).
Hands keep their place on the bar.  python3 scripts/motion/frontsquat_arms.py     (safe to run again)"""
import os

import numpy as np

from rig import Arm, Ex

p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/3d/frontsquat.bbh')
ex = Ex(p)
for s, sg in (('Left', 1), ('Right', -1)):
    a = Arm(ex, s)
    E = a.S + np.array([-.094 * sg, .078, .213])
    E, tau = a.set(np.cross(a.S - E, a.H - E))
    print(s, 'elbow', E[[0, ex.n // 2]].round(3).tolist(), 'hand turn', np.degrees(tau[[0, ex.n // 2]]).round())
ex.save()
