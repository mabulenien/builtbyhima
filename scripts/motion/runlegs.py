"""Running legs for the treadmill run, written from how people run (joint angles over one stride, about 11 km/h):
feet land under him on two separate lines, the planted foot moves with the belt and never slides, the heel comes up behind and the knee drives forward.
Trunk, head and arms stay as they are in the file.  python3 scripts/motion/runlegs.py [f]     (safe to run again)"""
import os
import sys

import numpy as np
from scipy.interpolate import CubicSpline

from rig import Ex, about, inv, mul, rot, unit, frm

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/3d/')
g = 'f/' if 'f' in sys.argv[1:] else ''
PERIOD, OFF = .75, .38                                   # one stride in seconds; the foot leaves the belt at 38 % of it
LINE, SWING, OUT = .050, .072, 6.                        # half the distance between the two foot lines on the belt and in the air; toes out, degrees
LAND, FLAT, PEEL = -9., .055, .19                        # foot angle at landing, when it is flat, when the heel starts to rise

loop = lambda k, v: CubicSpline(k, v, bc_type='periodic')
thigh = loop([0, .06, .13, .20, .28, .36, .42, .48, .56, .64, .72, .80, .87, .94, 1], [22, 21, 14, 5, -6, -15, -19, -16, -1, 18, 35, 44, 41, 30, 22])          # forward of straight down
knee = loop([0, .06, .13, .20, .28, .36, .42, .50, .58, .66, .73, .80, .87, .94, 1], [17, 29, 41, 42, 34, 23, 24, 48, 80, 102, 104, 86, 54, 24, 17])             # bend
pitch_air = CubicSpline([OFF, .46, .56, .66, .73, .80, .87, .94, 1], [54, 71, 79, 77, 65, 41, 10, -9, LAND], bc_type=((1, 330.), (1, 60.)))                     # toes down
sm = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))


def pitch(p):
    peel = 54 * np.clip((p - PEEL) / (OFF - PEEL), 0, 1) ** 1.75
    return np.where(p < OFF, LAND * (1 - sm(p / FLAT)) + peel, pitch_air(p))


ex = Ex(ROOT + g + 'run.bbh')
stand = Ex(ROOT + g + 'dbcurl.bbh')
st = {b: (stand.world(b)[0][0], stand.world(b)[1][0]) for b in ('LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase')}
n = ex.n
ex.t = PERIOD / (n - 1) * np.arange(1, n + 1)
u = np.arange(n) / (n - 1)
FLOOR = float(os.environ.get('BELT', .211 if not g else .211))                 # height of the belt's top under his soles
rel = lambda s: ex.world(s + 'Foot')[0][:, 2]
first = lambda v: np.angle(np.sum(v[:-1] * np.exp(-2j * np.pi * u[:-1])))
was = first(rel('Left') - rel('Right'))

l1 = np.linalg.norm(st['LeftUpLeg'][0] - st['LeftLeg'][0])
l2 = np.linalg.norm(st['LeftLeg'][0] - st['LeftFoot'][0])
P = np.linspace(0, 1, 400, endpoint=False)
R = np.radians
fz = lambda p: l1 * np.sin(R(thigh(p))) + l2 * np.sin(R(thigh(p) - knee(p)))
fy = lambda p: -l1 * np.cos(R(thigh(p))) - l2 * np.cos(R(thigh(p) - knee(p)))
now = first(np.append(fz(u[:-1]) - fz((u[:-1] + .5) % 1), 0))
shift = (was - now) / (2 * np.pi)                        # left foot lands here in the file's own time

hip = ex.world('Hips')[0]
sock = {s: ex.world(s + 'UpLeg')[0] - hip for s in ('Left', 'Right')}
AH = st['LeftFoot'][0][1]                                # ankle height over the sole
tb = st['LeftToeBase'][0] - st['LeftFoot'][0]
BALL, HEEL = np.hypot(tb[2], tb[0]), -.085               # ball of the foot and the heel's edge, ahead of the ankle


TOE = .080
toe_on = lambda p: 24 * sm((p - .28) / (OFF - .28))         # the toes stay on the belt while the heel rises, and leave last


def planted(p):
    """ankle (ahead of the ball line, height) while the shoe is on the belt"""
    a = R(pitch(p))
    ball = np.stack([-BALL * np.cos(a) + AH * np.sin(a) + BALL, AH * np.cos(a) + BALL * np.sin(a) + TOE * np.sin(R(toe_on(p)))], -1)      # rolls over the ball, then the toes
    heel = np.stack([-HEEL * np.cos(a) + AH * np.sin(a) + HEEL, AH * np.cos(a) + HEEL * np.sin(a)], -1)       # rolls over the heel's edge
    return np.where((a >= 0)[:, None], ball, heel)


on = P[P < OFF]
pl = planted(on)
speed, start = np.polyfit(on, fz(on) - pl[:, 0], 1)      # belt speed that suits these legs
bob = lambda p: -.022 * np.cos(4 * np.pi * (p - .17))    # lowest in mid stance, highest in the air
SINK = float(os.environ.get('SINK', .025))
mid = (on > .05) & (on < .30)
base = np.mean(pl[mid, 1] - fy(on[mid]) - bob(on[mid])) - SINK  # hip socket height over the belt


start += .035                                            # land a little ahead, leave before the leg is stretched out
h = 1e-3
spot = lambda x: np.array([start + speed * x + planted(np.array([x]))[0, 0], planted(np.array([x]))[0, 1]])
KEY = np.array([[.46, -.425, .295], [.54, -.395, .400], [.62, -.285, .450], [.70, -.125, .430], [.78, .050, .355], [.86, .195, .268], [.93, .245, .200]])
leave, meet = spot(OFF - 1e-6), spot(0.)
free = CubicSpline(np.r_[OFF, KEY[:, 0], 1], np.r_[leave[None], KEY[:, 1:], meet[None]],
                   bc_type=((1, [speed * .8, .75]), (1, [speed, -.45])))      # it leaves and meets the belt at the belt's own speed


def ankle(p):
    """ahead of the hip, height over the belt"""
    p = p % 1
    q = planted(np.minimum(p, OFF))
    return np.where((p < OFF)[:, None], np.stack([start + speed * p + q[:, 0], q[:, 1]], -1), free(p))


def basis(y, x):
    y = unit(y); x = unit(x - y * np.sum(x * y, -1, keepdims=True)); z = np.cross(x, y)
    return np.stack([x, y, z], -1)


ph = {'Left': (u - shift) % 1, 'Right': (u - shift + .5) % 1}
sway = .014 * np.cos(2 * np.pi * (ph['Left'] - .17))      # the hips move over the standing leg
sockh = (sock['Left'][:, 1] + sock['Right'][:, 1]) / 2
sz = np.mean([sock[s][:, 2] for s in sock], 0)
H = np.stack([np.mean(hip[:, 0]) + sway, FLOOR + base + bob(ph['Left']) - np.mean(sockh), np.full(n, hip[:, 2].mean())], 1)
ex.set_world_pos('Hips', H)
rep = []
for s, sg in (('Left', 1), ('Right', -1)):
    p = ph[s]; a = ankle(p); U = ex.world(s + 'UpLeg')[0]
    air = np.where(p < OFF, 0, np.sin(np.pi * np.clip((p - OFF) / (1 - OFF), 0, 1)) ** 2)
    A = np.stack([np.mean(hip[:, 0]) + sg * (LINE + (SWING - LINE) * air), FLOOR + a[:, 1], H[:, 2] + sz.mean() + a[:, 0]], 1)
    d = A - U; D = np.linalg.norm(d, axis=1); far = D / (l1 + l2); D = np.minimum(D, (l1 + l2) * .997); e = unit(d)
    yaw = R(sg * OUT); ahead = np.array([np.sin(yaw * .6), 0, np.cos(yaw * .6)])
    side = unit(np.cross(-e, ahead)); side *= np.sign(side[:, :1]); fwd = unit(np.cross(side, -e)); fwd *= np.sign(np.sum(fwd * (ahead + np.array([0, .3, 0])), 1, keepdims=True))
    k = (l1 ** 2 - l2 ** 2 + D ** 2) / (2 * D); K = U + e * k[:, None] + fwd * np.sqrt(np.maximum(l1 ** 2 - k ** 2, 0))[:, None]; F = U + e * D[:, None]
    for b, c, x, y in ((s + 'UpLeg', s + 'Leg', U, K), (s + 'Leg', s + 'Foot', K, F)):
        s0 = st[b][0] - st[c][0]
        B0 = basis(np.repeat(s0[None], n, 0), np.repeat(np.array([[1., 0, 0]]), n, 0)); B1 = basis(x - y, side)
        ex.set_world_rot(b, mul(frm(B1 @ B0.transpose(0, 2, 1)), np.repeat(st[b][1][None], n, 0)))
    f0 = sg * np.arctan2(tb[0], tb[2])               # which way the shoe points when he stands
    turn = about([0, 1, 0], np.full(n, yaw - f0)); ax = rot(about([0, 1, 0], np.full(n, yaw)), [1., 0, 0])
    qf = mul(about(ax, R(pitch(p))), turn)
    ex.set_world_rot(s + 'Foot', mul(qf, st[s + 'Foot'][1]))
    toe = np.where(p < OFF, pitch(p) * (pitch(p) < 0) + toe_on(p), 0) + np.where(p >= OFF, pitch(p) - (54 - 24) * (1 - sm((p - OFF) / .12)), 0)
    ex.set_world_rot(s + 'ToeBase', mul(mul(about(ax, R(toe)), turn), st[s + 'ToeBase'][1]))
    kb = 180 - np.degrees(np.arccos(np.clip(np.sum(unit(U - K) * unit(F - K), 1), -1, 1)))
    rep.append('%s: reach %.3f, knee bend %d to %d, foot slides %.1f mm' % (s, far.max(), kb.min(), kb.max(), 1000 * abs(ex.world(s + 'Foot')[0] - A).max()))
print('stand foot dir', tb, 'belt %.1f km/h' % (-speed / PERIOD * 3.6), 'bob %.1f cm' % (100 * np.ptp(H[:, 1])), '| hips were', hip[:, 1].mean().round(3), 'now', H[:, 1].mean().round(3), *rep, sep='\n')
ex.save()
