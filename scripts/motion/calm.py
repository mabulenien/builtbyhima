"""Calms three moves. Run once, on the files from before: python3 calm.py <3d folder>
zottman: the hands turn over in a third of a second; the same movement gets more of its time there.
f/salpd: the resting arm trembles; its joints are evened out.
donkeycalf: the hands slid on the handles; now they stay where they took them."""
import sys
from rig import *

R = sys.argv[1].rstrip('/') + '/'


def report(e, tag):
    for h in ('LeftHand', 'RightHand'):
        p, q = e.world(h)
        print(tag, h, 'most per frame: %.1f cm %.0f deg' % (100 * np.linalg.norm(np.diff(p, axis=0), axis=1).max(), step_deg(q)[1:].max()))


def spread(f, turn=14., move=4.5):
    e = Ex(R + f)
    report(e, f)
    cost = np.full(e.n - 1, .55)
    for h in ('LeftHand', 'RightHand'):
        p, q = e.world(h)
        cost = np.maximum(cost, np.maximum(step_deg(q)[1:] / turn, 100 * np.linalg.norm(np.diff(p, axis=0), axis=1) / move))
    k = np.exp(-.5 * (np.arange(-5, 6) / 1.6) ** 2)
    cost = np.convolve(np.pad(cost, 5, 'edge'), k / k.sum(), 'valid')
    c = np.concatenate([[0], np.cumsum(cost)])
    at = np.interp(np.linspace(0, c[-1], e.n), c, np.arange(e.n))
    i = np.minimum(at.astype(int), e.n - 2)
    u = at - i
    for d in (e.p, e.k):
        for n in d:
            d[n] = d[n][i] + (d[n][i + 1] - d[n][i]) * u[:, None]
    for n in e.q:
        e.q[n] = nlerp(e.q[n][i], e.q[n][i + 1], u)
    report(e, ' now')
    e.save()


def even(f, side, s=2.2):
    e = Ex(R + f)
    report(e, f)
    w = int(4 * s)
    k = np.exp(-.5 * (np.arange(-w, w + 1) / s) ** 2)
    a = e.world(side + 'Hand')[0]
    for b in ('Shoulder', 'Arm', 'ForeArm', 'Hand'):
        q = smooth_sign(e.q[side + b])
        e.q[side + b] = unit(np.stack([np.convolve(np.pad(q[:, j], w, 'edge'), k / k.sum(), 'valid') for j in range(4)], 1))
    print(' hand moved at most %.1f cm' % (100 * np.linalg.norm(e.world(side + 'Hand')[0] - a, axis=1).max()))
    report(e, ' now')
    e.save()


def hold(f):
    """both hands stay exactly where they are on the first frame, the elbows give"""
    e = Ex(R + f)
    report(e, f)
    for s in ('Left', 'Right'):
        a, (el, _), (h, qh) = e.world(s + 'Arm')[0], e.world(s + 'ForeArm'), e.world(s + 'Hand')
        to, l1, l2 = np.repeat(h[:1], e.n, 0), np.linalg.norm(el - a, axis=1), np.linalg.norm(h - el, axis=1)
        d = np.linalg.norm(to - a, axis=1)
        print(s, 'arm stretched to %.2f of its length at most' % (d / (l1 + l2)).max())
        u = unit(to - a)
        out = np.repeat((el - a)[:1], e.n, 0)
        out = unit(out - u * np.sum(out * u, 1, keepdims=True))
        c = np.clip((l1 ** 2 + d ** 2 - l2 ** 2) / (2 * l1 * d), -1, 1)[:, None]
        elbow = a + l1[:, None] * (u * c + out * np.sqrt(1 - c * c))
        e.set_world_rot(s + 'Arm', mul(between(el - a, elbow - a), e.world(s + 'Arm')[1]))
        el2, q2 = e.world(s + 'ForeArm')
        e.set_world_rot(s + 'ForeArm', mul(between(e.world(s + 'Hand')[0] - el2, to - el2), q2))
        e.set_world_rot(s + 'Hand', np.repeat(qh[:1], e.n, 0))
        for b in ('Arm', 'ForeArm', 'Hand'):
            e.q[s + b] = smooth_sign(e.q[s + b])
        print(s, 'hand is off by at most %.2f cm' % (100 * np.linalg.norm(e.world(s + 'Hand')[0] - to, axis=1).max()),
              'joints turn at most', [round(step_deg(e.q[s + b])[1:].max(), 1) for b in ('Arm', 'ForeArm', 'Hand')])
    e.save()


for f in ('zottman.bbh', 'f/zottman.bbh'):
    spread(f)
even('f/salpd.bbh', 'Left')
for f in ('donkeycalf.bbh', 'f/donkeycalf.bbh'):
    hold(f)
