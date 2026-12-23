"""Fixes arms that snapped from one frame to the next in the exercise files (elbow, forearm or hand turning over in a single frame).
Wrist positions stay where they were, so grips and contacts do not change. Run once on the files listed below.
  python3 scripts/motion/repair_arms.py"""
import os
import sys

import numpy as np

import rig
from rig import Arm, Ex, about, inv, mul, ring, ring_q, rot, step_deg, steady_q, unit

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/3d/')
# hold: the hand keeps one grip for the whole rep ('start': the one it begins with).  turn: the hand really turns over, so it needs time to do it (blur in frames); prop = what turns with it.
JOBS = {
    'salpd': dict(hold=1), 'f/salpd': dict(hold=1), 'f/donkeycalf': dict(hold=1), 'slcalf': dict(hold='start', side_of=60), 'cgpulldown': dict(hold=1), 'f/cgpulldown': dict(hold=1),
    'mcpullover': dict(hold=1), 'vup': dict(elbow=3), 'f/vup': dict(elbow=3), 'burpee': dict(elbow=3), 'f/burpee': dict(elbow=3),
    'zottman': dict(turn=3, prop='Db', side_of=60), 'f/zottman': dict(turn=3, prop='Db', side_of=60),
    'kbclean': dict(turn=1.5, elbow=1.5), 'f/kbclean': dict(turn=1.5, elbow=1.5), 'kbsnatch': dict(turn=1.5, elbow=1.5), 'f/kbsnatch': dict(turn=1.5, elbow=1.5),
    'kbpress': dict(elbow=1.5), 'f/kbpress': dict(elbow=1.5), 'f/kickback': {}, 'f/ohdbext': dict(turn=1.5), 'pallof': dict(turn=1), 'f/pallof': dict(turn=1),
    'frontsquat': dict(turn=1.5), 'sumo': {}, 'trapbar': {}, 'rower': {}, 'skierg': {},
}


def swivel(a, H):
    """elbow side as an angle about the shoulder-wrist line, measured in a frame that is carried along without spinning"""
    u = unit(H - a.S)
    e = unit(np.cross(u[0], [0.3, 0.5, 0.8]))
    es = [e]
    for i in range(1, len(u)):
        e = rot(rig.between(u[i - 1], u[i]), e)
        es.append(unit(e - u[i] * np.dot(e, u[i])))
    es = np.array(es)
    back = rot(rig.between(u[-1], u[0]), es[-1])       # spread the small mismatch at the end of the loop over the rep
    gap = np.arctan2(np.dot(np.cross(back, es[0]), u[0]), np.dot(back, es[0]))
    es = rot(about(u, gap * np.arange(len(u)) / len(u)), es)
    f = np.cross(u, es)
    n = a.n - u * np.sum(a.n * u, -1, keepdims=True)
    return u, es, f, np.arctan2(np.sum(n * f, -1), np.sum(n * es, -1))


def fix(name, hold=0, turn=0, elbow=2, prop=None, side_of=0, write=True):
    ex = Ex(ROOT + name + '.bbh')
    msg = [name]
    for side in ('Left', 'Right'):
        a = Arm(ex, side)
        before = [step_deg(ex.q[side + b]).max() for b in ('Arm', 'ForeArm', 'Hand')]
        if max(before) < 13 and not prop:
            continue                                   # this arm was fine
        H, qh, tau0 = a.H, a.qh, a.in_range(a.tau)
        if hold:
            qh, k = steady_q(qh, start=hold == 'start')
            if k:
                qh = ring_q(qh, 1.5)
        if prop:
            node = prop + side
            c, qp = ex.world(node)
            grip, rel = np.median(rot(inv(qh), c - H), 0), mul(inv(qh[0]), qp[0])
        for _ in range(3 if prop else 1):
            u, es, f, al = swivel(a, H)
            z = np.exp(1j * al)
            if side_of:                                # the elbow stays on the side it has when the rep starts
                bad = np.abs(np.angle(z / z[0])) > np.radians(side_of)
                good = np.where(~bad)[0]
                z = np.exp(1j * np.interp(np.arange(len(z)), good, np.unwrap(np.angle(z[good]))))
            if hold:                                   # single flips: follow what most of the neighbours do
                k = np.arange(-12, 13)
                z = np.array([z[(i + k) % len(z)][np.argmin([np.abs(z[(i + k) % len(z)] - w).sum() for w in z[(i + k) % len(z)]])] for i in range(len(z))])
            # when elbow side and palm turn over together, go round the way a wrist can: through thumbs-up, never past palm-up
            al, dt = np.angle(z), 0 if hold or side_of else np.diff(tau0, append=tau0[0])
            da = np.diff(al, append=al[0]) + dt
            da = (da + np.pi) % (2 * np.pi) - np.pi - dt
            wrap = da.sum()
            al = al[0] + np.concatenate([[0], np.cumsum(da)[:-1]])
            ramp = wrap * np.arange(len(al)) / len(al)
            al = ring(al - ramp, elbow) + ramp
            n = es * np.cos(al)[:, None] + f * np.sin(al)[:, None]
            if turn:                                   # blur the palm turn itself (always inside the wrist's range) and what is left of the wrist bend
                m = mul(inv(a.bindH), mul(inv(a.fore0(a.elbow(H, n), H, n)), a.qh))
                t = a.in_range(rig.twist_y(m))
                qh = mul(a.fore0(a.elbow(H, n), H, n), mul(a.bindH, mul(ring_q(mul(m, about([0, 1, 0], -t)), turn), about([0, 1, 0], ring(t, turn)))))
            if prop:                                   # the dumbbell turns with the hand and the hand turns round the handle
                H = c - rot(qh, grip)
        if prop:
            ex.set_world_rot(node, mul(qh, rel))
        E, tau = a.set(n, H, qh)
        after = [step_deg(ex.q[side + b]).max() for b in ('Arm', 'ForeArm', 'Hand')]
        P = ex.world(side + 'Hand')[0]
        if side == 'Right':
            tau = -tau
        msg.append('%s %s>%s elbow %.0fcm wrist %.1fmm palm %.0f..%.0f was %.0f..%.0f' % (side[0], '/'.join('%.0f' % x for x in before), '/'.join('%.0f' % x for x in after),
                   100 * np.linalg.norm(E - a.E, axis=1).max(), 1000 * np.linalg.norm(P - a.H, axis=1).max(), *np.degrees([tau.min(), tau.max()]), *np.degrees(np.sort(tau0 * (-1 if side == 'Right' else 1))[[0, -1]])))
    print(' | '.join(msg))
    if write:
        ex.save()


def close_loop(name, frames):
    """the last frame did not lead back into the first one: add a few frames that glide there"""
    ex = Ex(ROOT + name + '.bbh')
    k = np.arange(1, frames + 1) / (frames + 1)
    for q in ex.q:
        ex.q[q] = np.concatenate([ex.q[q], rig.nlerp(np.repeat(ex.q[q][-1:], frames, 0), ex.q[q][0], k)])
    for p in ex.p:
        ex.p[p] = np.concatenate([ex.p[p], ex.p[p][-1:] + (ex.p[p][:1] - ex.p[p][-1:]) * k[:, None]])
    ex.t = np.concatenate([ex.t, ex.t[-1] + np.median(np.diff(ex.t)) * np.arange(1, frames + 1)])
    ex.n += frames
    ex.save()


# second round, also done once: fix('cgpulldown', elbow=5), close_loop('frontsquat', 5), close_loop('dbstepup', 5)
if __name__ == '__main__':
    only = [x for x in sys.argv[1:] if x != '--dry']
    for k, v in JOBS.items():
        if not only or k in only:
            fix(k, write='--dry' not in sys.argv, **v)
