"""Floor moves that really touch the floor: flat palms, tucked toes that stay on one spot, knees and shins on the mat.
Run once per file on the originals (git show <commit>:assets/3d/x.bbh): python3 scripts/motion/floor.py <in dir> <out dir> [f/]"""
import os
import sys

import numpy as np

from rig import Arm, Ex, about, between, inv, mul, nlerp, rot, unit

MAT = 0.008
FINGERS = ('Index', 'Middle', 'Ring', 'Pinky')
X = np.array([1.0, 0, 0])
SIZE = 1.0                                                        # his measures; she is .9 of them


def sm(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def turn_to(ex, bone, child, d, w=1.0):
    """turn a bone so that it points along d (world), blended by w; everything below it goes along"""
    P, Q = ex.world(bone)
    C, _ = ex.world(child)
    a = unit(C - P)
    d = unit(a + (unit(np.broadcast_to(d, a.shape)) - a) * np.reshape(w, (-1, 1)) * np.ones((len(a), 1)))
    ex.set_world_rot(bone, mul(between(a, d), Q))


def flat_fingers(ex, s, w):
    """open hand on the floor: every finger comes down from the knuckle and its pad lies on the mat"""
    for f in FINGERS:
        for k, slope in ((1, -16), (2, -9)):
            b, c = f'{s}Hand{f}{k}', f'{s}Hand{f}{k + 1}'
            if b not in ex.id or c not in ex.id:
                continue
            P, _ = ex.world(b)
            C, _ = ex.world(c)
            h = unit((C - P) * [1, 0, 1])
            a = np.radians(slope)
            turn_to(ex, b, c, h * np.cos(a) + np.array([0, np.sin(a), 0]), w)
    for k, slope in ((1, -12), (2, -3)):
        b, c = f'{s}HandThumb{k}', f'{s}HandThumb{k + 1}'
        P, C = ex.world(b)[0], ex.world(c)[0]
        a = np.radians(slope)
        turn_to(ex, b, c, unit((C - P) * [1, 0, 1]) * np.cos(a) + np.array([0, np.sin(a), 0]), w)


def palms_down(ex, s, qh, w, heading=None):
    """the files had the hand on its back: turn it about its own length, thumbs in, palm on the floor (w: how much, per frame)"""
    g = 1 if s == 'Left' else -1
    H, Q = ex.world(s + 'Hand')
    loc = lambda b: rot(inv(Q), ex.world(s + b)[0] - H)
    y = unit(loc('HandMiddle1'))
    back = unit(np.cross(y, loc('HandPinky1') - loc('HandIndex1'))) * g
    n, f = rot(qh, back), rot(qh, y)
    # flat first: fingers level, then the back of the hand straight up
    goal = unit(f * [1, 0, 1])
    if heading is not None:                                        # degrees the fingers point inwards
        a = np.radians(heading)
        goal = np.broadcast_to(np.array([-g * np.sin(a), 0, np.cos(a)]), f.shape)
    lay = between(f, goal)
    n = rot(lay, n)
    ang = np.arctan2(np.sum(np.cross(n, np.array([0, 1.0, 0])) * goal, -1), n[:, 1])
    ang = np.where(ang * g > 0, ang - 2 * np.pi * g, ang)
    w = np.reshape(w, (-1,)) * np.ones(len(f))
    half = unit(lay * w[:, None] + np.array([0, 0, 0, 1.0]) * (1 - w[:, None]))
    return unit(mul(about(rot(half, f), ang * w), mul(half, qh)))


def body_turn(ex, R, pivot, shift):
    """move the whole body: turn by R about pivot, then shift"""
    P, Q = ex.world('Hips')
    ex.set_world_pos('Hips', pivot + rot(R, P - pivot) + shift)
    ex.set_world_rot('Hips', mul(R, Q))


def tuck(ex, s, w, toe, ball_dir):
    """toes flat on the floor, foot standing on the ball"""
    turn_to(ex, s + 'Foot', s + 'ToeBase', -ball_dir, w)
    _, Q = ex.world(s + 'ToeBase')
    b = np.where(np.sum(Q * toe, -1, keepdims=True) < 0, -toe, toe)
    w = np.reshape(w, (-1, 1))
    ex.set_world_rot(s + 'ToeBase', unit(Q * (1 - w) + b * w))


def press(ex, stand, palm, elbow=None, slide=True, knee_up=0, hands=None, back=0):
    """push-up family: hands (or forearms) and toes on the mat, the body one straight line that turns about the toes"""
    up = np.array([0, .125, -.045]) * SIZE
    arms = {s: Arm(ex, s) for s in ('Left', 'Right')}
    A = {s: ex.world(s + 'Foot')[0].copy() for s in arms}
    drop = min(arms[s].H[:, 1].min() for s in arms) - palm if elbow is None else min(arms[s].E[:, 1].min() for s in arms) - elbow
    ref = {s: A[s][np.argmin(A[s][:, 2])] if not slide else A[s][0] for s in arms}
    y = .045 * SIZE + up[1]
    low = np.stack([A[s][:, 2] for s in arms]).min(0)              # the foot that stands furthest back carries the turn
    mid = np.stack([np.zeros(ex.n), np.where(A['Left'][:, 2] <= A['Right'][:, 2], A['Left'][:, 1], A['Right'][:, 1]), low], -1)
    goal = np.array([0, y, min(ref[s][2] for s in arms) - back])
    if not slide:
        mid = np.repeat(mid[np.argmin(low)][None], ex.n, 0)
    S = (arms['Left'].S + arms['Right'].S) / 2
    want = S[:, 1] - drop
    r = S - mid
    L = np.hypot(r[:, 1], r[:, 2])
    th = np.arctan2(r[:, 1], r[:, 2]) - np.arcsin(np.clip((want - y) / L, -1, 1))
    body_turn(ex, about(X, th), mid, goal - mid)
    bend = Arm(ex, 'Right').n
    for s in arms:
        near = 1 - sm(np.linalg.norm(A[s] - ref[s], axis=1), .03, .16) if not slide else np.ones(ex.n)
        if not slide:                                              # the knee that drives forward stays clear of the floor
            _, q = ex.world(s + 'UpLeg')
            shin = ex.world(s + 'Leg')[1]
            ex.set_world_rot(s + 'UpLeg', mul(about(X, np.radians(-knee_up) * (1 - near)), q))
            K, P = ex.world(s + 'Leg')[0], ex.world(s + 'UpLeg')[0]
            r = K - P
            L = np.hypot(r[:, 1], r[:, 2])
            up_ = np.arcsin(np.clip((r[:, 1] + np.maximum(.1 - K[:, 1], 0) * (1 - near)) / L, -1, 1)) - np.arcsin(np.clip(r[:, 1] / L, -1, 1))
            ex.set_world_rot(s + 'UpLeg', mul(about(X, -up_ * np.sign(r[:, 2])), ex.world(s + 'UpLeg')[1]))
            ex.set_world_rot(s + 'Leg', nlerp(shin, ex.world(s + 'Leg')[1], np.full(ex.n, .35)))
            # and its foot swings through above the floor
            turn_to(ex, s + 'Foot', s + 'ToeBase', np.array([0, -.8, .6]), 1 - near)
            T, K = ex.world(s + 'ToeBase')[0], ex.world(s + 'Leg')[0]
            r = T - K
            L = np.hypot(r[:, 1], r[:, 2])
            low = np.maximum(.095 - T[:, 1], 0) * (1 - near)
            now = np.arctan2(r[:, 1], -r[:, 2])
            more = np.arcsin(np.clip((r[:, 1] + low) / L, -1, 1)) - now
            ex.set_world_rot(s + 'Leg', mul(about(X, np.clip(more, 0, .5)), ex.world(s + 'Leg')[1]))
        tuck(ex, s, near, stand[s], up)
        a = Arm(ex, s)
        H = arms[s].H.copy()
        H[:, 1] = palm
        H[:, 2] -= back
        if hands:
            H[:, 0] = hands[0] * (1 if s == 'Left' else -1)
        a.set(bend if s == 'Right' else bend * [1, -1, -1], H=H, qh=palms_down(ex, s, arms[s].qh, 1, hands and hands[1]))
        flat_fingers(ex, s, np.ones(ex.n))


def kneel(ex, palm, knee, lift=5.0):
    """hands and knees: shins and the tops of the feet lie on the mat"""
    arms = {s: Arm(ex, s) for s in ('Left', 'Right')}
    leg = {s: {b: ex.world(s + b)[1] for b in ('UpLeg', 'Leg', 'Foot')} for s in arms}
    K = {s: ex.world(s + 'Leg')[0] for s in arms}
    F = {s: ex.world(s + 'Foot')[0] for s in arms}
    P, _ = ex.world('Hips')
    down = min(K[s][:, 1].min() for s in arms) - knee
    body_turn(ex, about(X, np.full(ex.n, -np.radians(lift))), P, np.array([0, -down, 0]))
    for s in arms:
        ex.set_world_rot(s + 'UpLeg', leg[s]['UpLeg'])
        ex.set_world_rot(s + 'Leg', leg[s]['Leg'])
        w = 1 - sm(F[s][:, 1], F[s][:, 1].min() + .03, F[s][:, 1].min() + .2)
        turn_to(ex, s + 'Foot', s + 'ToeBase', np.array([0, .07, -1.0]), w)
        a = Arm(ex, s)
        old = arms[s]
        hold = 1 - sm(old.H[:, 1], old.H[:, 1].min() + .01, old.H[:, 1].min() + .2)
        H0 = old.H.copy()
        H0[:, 1] += palm - old.H[:, 1].min()
        a.set(a.n, H=a.H + (H0 - a.H) * hold[:, None], qh=palms_down(ex, s, old.qh, 1))
        flat_fingers(ex, s, hold)


def nordic(ex, palm):
    for s in ('Left', 'Right'):
        a = Arm(ex, s)
        y = a.H[:, 1]
        w = 1 - sm(y, y.min() + .02, y.min() + .35)
        H = a.H.copy()
        H[:, 1] += (palm - y.min()) * w
        a.set(a.n, H=H, qh=palms_down(ex, s, a.qh, w))
        flat_fingers(ex, s, w)


def burpee(ex, stand, palm):
    """hands go down to the floor, feet jump back to a tucked plank and in again"""
    arms = {s: Arm(ex, s) for s in ('Left', 'Right')}
    y = np.minimum(arms['Left'].H[:, 1], arms['Right'].H[:, 1])
    w = 1 - sm(y, y.min() + .13, y.min() + .45)
    A = (ex.world('LeftFoot')[0] + ex.world('RightFoot')[0]) / 2
    P, _ = ex.world('Hips')
    long = sm(np.linalg.norm(P - A, axis=1), .55, .85) * sm(P[:, 2] - A[:, 2], .3, .7) * w
    S = (arms['Left'].S + arms['Right'].S) / 2
    want = S[:, 1] - (y - palm) * w
    toe = np.minimum(ex.world('LeftToeBase')[0][:, 1], ex.world('RightToeBase')[0][:, 1])
    goal = A.copy()
    goal[:, 1] -= np.maximum(toe - toe[0], 0) * w * (1 - long)      # crouching feet stay on the floor
    goal[:, 1] += (.17 * SIZE - A[:, 1]) * long
    r = S - A
    L = np.hypot(r[:, 1], r[:, 2])
    th = np.arctan2(r[:, 1], r[:, 2]) - np.arcsin(np.clip((want - goal[:, 1]) / L, -1, 1))
    body_turn(ex, about(X, th * long), A, goal - A)
    legs = {s + b: ex.world(s + b)[1] for s in arms for b in ('UpLeg', 'Leg', 'Foot')}
    want = want + .07 * w * (1 - long)                               # the arms still reach from a crouch
    P, _ = ex.world('Hips')
    S = (ex.world('LeftArm')[0] + ex.world('RightArm')[0]) / 2
    r = S - P
    L = np.hypot(r[:, 1], r[:, 2])
    th = np.arctan2(r[:, 1], r[:, 2]) - np.arcsin(np.clip((want - P[:, 1]) / L, -1, 1))
    body_turn(ex, about(X, np.where(w > 0, th, 0) * w), P, np.zeros(3))
    for s in arms:
        for b in ('UpLeg', 'Leg', 'Foot'):
            ex.set_world_rot(s + b, legs[s + b])
        tuck(ex, s, long, stand[s], np.array([0, .125, -.045]) * SIZE)
        a, o = Arm(ex, s), arms[s]
        H = o.H.copy()
        H[:, 1] += (palm - H[:, 1]) * w
        a.set(a.n, H=H, qh=palms_down(ex, s, o.qh, w))
        flat_fingers(ex, s, w)


if __name__ == '__main__':
    src, dst = sys.argv[1:3]
    sex = sys.argv[3] if len(sys.argv) > 3 else ''
    k = .82 if sex else 1.0                                      # narrower shoulders
    SIZE = .9 if sex else 1.0
    st = Ex(os.path.join(src, sex + 'squat.bbh'))
    stand = {s: st.world(s + 'ToeBase')[1][:1] for s in ('Left', 'Right')}
    for f, kw in (('pushup', {'hands': (.25 * k, 0)}), ('diamondpush', {'hands': (.105 * k, 32)}), ('plank', {'elbow': .078 * SIZE, 'back': .07}), ('climber', {'slide': False, 'knee_up': 20, 'hands': (.23 * k, 0)}), ('pikepush', {'hands': (.23 * k, 0)})):
        e = Ex(os.path.join(src, sex + f + '.bbh'))
        press(e, stand, .036, **kw)
        e.save(os.path.join(dst, sex + f + '.bbh'))
    e = Ex(os.path.join(src, sex + 'birddog.bbh'))
    kneel(e, .036, .046 * SIZE)
    e.save(os.path.join(dst, sex + 'birddog.bbh'))
    e = Ex(os.path.join(src, sex + 'nordic.bbh'))
    nordic(e, .036)
    e.save(os.path.join(dst, sex + 'nordic.bbh'))
    e = Ex(os.path.join(src, sex + 'burpee.bbh'))
    burpee(e, stand, .036)
    e.save(os.path.join(dst, sex + 'burpee.bbh'))
