"""Mountain climber: both knees drive to the chest in turn on smooth paths (the old legs jumped half a metre from one frame to the next).
Hands, trunk and head stay.  python3 scripts/motion/climberlegs.py     (safe to run again)"""
import os

import numpy as np

from rig import Ex, about, frm, inv, mul, rot, unit

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/3d/')
ex, stand = Ex(R + 'climber.bbh'), Ex(R + 'dbcurl.bbh')
n = ex.n
u = np.arange(n) / (n - 1)
HIPS = .465
BACK, IN = np.array([.175, -1.215]), np.array([.31, -.56])       # foot height and place: leg long, knee under the chest


def basis(y, x):
    y = unit(y); x = unit(x - y * np.sum(x * y, -1, keepdims=True))
    return np.stack([x, y, np.cross(x, y)], -1)


# hips a little higher, turning about the shoulders, so the driving knee clears the mat (hands stay where they are)
sh = (ex.world('LeftArm')[0] + ex.world('RightArm')[0]) / 2
h, sock = ex.world('Hips')[0], (ex.world('LeftUpLeg')[0] + ex.world('RightUpLeg')[0]) / 2
up = np.maximum(0, HIPS - sock[:, 1].mean())
if up > .002:
    keep = {b: ex.world(b)[1] for b in ('LeftArm', 'RightArm', 'Head')}
    qh, r = ex.world('Hips')[1], sock - sh
    t = about([1, 0, 0], np.full(n, up / np.linalg.norm(r, axis=1).mean()))
    ex.set_world_rot('Hips', mul(t, qh)); ex.set_world_pos('Hips', sh + rot(t, h - sh))
    for b in keep:
        ex.set_world_rot(b, keep[b])
for s, sg, off in (('Left', 1, 0), ('Right', -1, .5)):
    p = (u + off) % 1
    k = np.where(p < .5, .5 - .5 * np.cos(2 * np.pi * np.clip(p / .5, 0, 1)), 0)        # in and out during his half, then planted
    k = k ** .85
    lift = .10 * np.sin(np.pi * k)
    U = ex.world(s + 'UpLeg')[0]
    A = np.stack([U[:, 0] * .95, BACK[0] + (IN[0] - BACK[0]) * k + lift, BACK[1] + (IN[1] - BACK[1]) * k], 1)
    b = {q: (stand.world(s + q)[0][0], stand.world(s + q)[1][0]) for q in ('UpLeg', 'Leg', 'Foot', 'ToeBase')}
    l1, l2 = np.linalg.norm(b['UpLeg'][0] - b['Leg'][0]), np.linalg.norm(b['Leg'][0] - b['Foot'][0])
    d = A - U; D = np.linalg.norm(d, axis=1); far = (D / (l1 + l2)).max(); D = np.minimum(D, (l1 + l2) * .995); e = unit(d)
    pole = unit(np.stack([.25 * sg * k + .25 * sg * np.sin(np.pi * k), -.75 + .25 * k, .35 + .8 * k], 1)); fwd = unit(pole - e * np.sum(pole * e, 1, keepdims=True))
    a = (l1 ** 2 - l2 ** 2 + D ** 2) / (2 * D); K = U + e * a[:, None] + fwd * np.sqrt(np.maximum(l1 ** 2 - a ** 2, 0))[:, None]; F = U + e * D[:, None]
    side = np.cross(-e, fwd); side *= np.sign(side[:, :1])
    for q, c, x, y in (('UpLeg', 'Leg', U, K), ('Leg', 'Foot', K, F)):
        B0 = basis(np.repeat((b[q][0] - b[c][0])[None], n, 0), np.repeat([[1., 0, 0]], n, 0))
        ex.set_world_rot(s + q, mul(frm(basis(x - y, side) @ B0.transpose(0, 2, 1)), np.repeat(b[q][1][None], n, 0)))
    pitch = np.radians(72 - 22 * k + 14 * np.sin(np.pi * k))                             # on the ball of the foot, heel up
    toe = np.radians(38 - 8 * k + 24 * np.sin(np.pi * k))
    ex.set_world_rot(s + 'Foot', mul(about([1, 0, 0], pitch), np.repeat(b['Foot'][1][None], n, 0)))
    ex.set_world_rot(s + 'ToeBase', mul(about([1, 0, 0], toe), np.repeat(b['ToeBase'][1][None], n, 0)))
    print(s, 'reach %.3f' % far, 'lowest knee %.3f' % K[:, 1].min(), 'toe height %.3f to %.3f' % (ex.world(s + 'ToeBase')[0][:, 1].min(), ex.world(s + 'ToeBase')[0][:, 1].max()))
ex.save()
