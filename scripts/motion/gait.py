"""Walking and running from recordings of real people, put on the app's own characters.
Recordings: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), free to include in commercial products.
  python3 scripts/motion/gait.py <folder with the .bvh files>
Writes run (treadmill run), and gives treadmill (incline walk), farmerwalk and suitcase real legs, hips and trunk."""
import json
import os
import sys

import numpy as np

import bvh
import rig
from rig import HINGE, Arm, Ex, about, between, frm, inv, mul, nlerp, ring, rot, smooth_sign, unit

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/3d/')
FPS = 48


def record(path, first, length):
    """one full stride (left + right step) as a perfect loop, walking towards +z on the spot, sizes in leg lengths"""
    P, R, dt = bvh.load(path)
    leg = np.linalg.norm(P['LeftUpLeg'][0] - P['LeftLeg'][0]) + np.linalg.norm(P['LeftLeg'][0] - P['LeftFoot'][0])
    go = P['Hips'][first + length] - P['Hips'][first]
    head = inv(about([0, 1, 0], np.arctan2(go[0], go[2])))
    n = int(round(length * dt * FPS))
    at = first + np.linspace(0, length, n + 1)
    i0 = np.floor(at).astype(int)
    fr = at - i0
    k = np.arange(n + 1) / n
    q, p = {}, {}
    for j in R:
        w = mul(head, frm(R[j]))
        w = nlerp(w[i0], w[i0 + 1], fr)
        end = mul(w[0], inv(w[-1]))                     # what is missing to close the loop, spread over the stride
        q[j] = smooth_sign(mul(nlerp(np.tile([0., 0, 0, 1], (n + 1, 1)), np.tile(end, (n + 1, 1)), k), w))
    for j in P:
        w = rot(head, P[j] - P['Hips'][first]) / leg
        w = w[i0] * (1 - fr)[:, None] + w[i0 + 1] * fr[:, None]
        p[j] = w
    drift = (p['Hips'][-1] - p['Hips'][0]) * k[:, None]
    for j in p:
        p[j] = p[j] - drift
        p[j] = p[j] + (p[j][0] - p[j][-1]) * k[:, None]
    return q, p, n + 1, np.linalg.norm(go) / leg / (length * dt)


def lerp_fill(v, good):
    """keep v where good, glide in between (on a loop)"""
    n = len(v)
    i = np.where(good)[0]
    return np.interp(np.arange(n), np.concatenate([i - n, i, i + n]), np.tile(v[i], 3))


def gait(src, out, rec, slope=0.0, stride=1.0, lean=0.0, arms=True, level=0.0):
    ex = Ex(ROOT + src + '.bbh')
    stand = Ex(ROOT + ('f/' if src.startswith('f/') else '') + 'dbcurl.bbh')      # standing square: flat feet, straight back
    fist = {s: Arm(ex, s) for s in ('Left', 'Right')}
    keepW = {b: ex.world(b) for b in ('LeftHand', 'RightHand', 'Hips', 'Spine')}
    props = [b for b in ex.q if b.startswith('Db')]
    propW = {b: ex.world(b) for b in props}
    q, p, n, speed = rec
    ex.resize(n, 1 / FPS)
    st = {b: (stand.world(b)[0][0], stand.world(b)[1][0]) for b in stand.q if b in stand.id}
    leg = np.linalg.norm(st['LeftUpLeg'][0] - st['LeftLeg'][0]) + np.linalg.norm(st['LeftLeg'][0] - st['LeftFoot'][0])
    tip = about([1, 0, 0], np.full(n, -slope))         # the belt's slope
    # trunk and head: turn exactly as recorded, on top of standing straight
    def put(b, w):
        ex.set_world_rot(b, mul(w, st[b][1]))
    base = {}
    for b, j in (('Hips', 'Hips'), ('Spine02', 'LowerBack'), ('Spine01', 'Spine'), ('Spine', 'Spine1'), ('neck', 'Neck'), ('Head', 'Head')):
        w = q[j]
        yaw = about([0, 1, 0], np.full(n, -np.median(rig.twist_y(w))))             # face straight ahead on average
        base[b] = mul(about([1, 0, 0], np.full(n, lean * (.5 if b in ('Hips', 'Spine02') else 1) if b not in ('neck', 'Head') else 0.)), mul(yaw, w))
    # keep the gaze level: the recording's average nod is the actor's own habit
    nod = np.mean([rot(x, [0, 0, 1.])[1] for x in base['Head']])
    base['Head'] = mul(about([1, 0, 0], np.full(n, np.arcsin(nod) + 0.05)), base['Head'])
    base['neck'] = nlerp(base['Spine'], base['Head'], np.full(n, .5))
    hips = np.zeros((n, 3))
    hips[:] = st['Hips'][0]
    m = (p['Hips'] - p['Hips'].mean(0)) * leg
    hips += m * [1, 1, 1]
    ex.set_world_pos('Hips', hips)
    for b in ('Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head'):
        put(b, base[b])
    # legs: thigh and shin point where the runner's did, the foot rolls as his did
    legs = {}
    for s in ('Left', 'Right'):
        for b, a, c in ((s + 'UpLeg', s + 'UpLeg', s + 'Leg'), (s + 'Leg', s + 'Leg', s + 'Foot')):
            w = mul(q[a], st[b][1])
            nxt = s + 'Leg' if b.endswith('UpLeg') else s + 'Foot'
            have = rot(q[a], st[nxt][0] - st[b][0])
            aim = unit(p[c] - p[a]) + [WIDE * (1 if s == 'Left' else -1), 0, 0]    # room for bigger thighs than the actor's
            ex.set_world_rot(b, mul(between(have, aim), w))
        put(s + 'Foot', q[s + 'Foot'])
        put(s + 'ToeBase', q[s + 'ToeBase'])
    # ground contact, from the shoe sole measured on the standing character (heel, ball, toe tip: height, depth)
    heel, ball, toe = SOLE['f' if src.startswith('f/') else 'm']
    def soles():
        o = {}
        for s in ('Left', 'Right'):
            A, qa = ex.world(s + 'Foot')
            T, qt = ex.world(s + 'ToeBase')
            fq, tq = mul(qa, inv(st[s + 'Foot'][1])), mul(qt, inv(st[s + 'ToeBase'][1]))
            a0, t0 = st[s + 'Foot'][0], st[s + 'ToeBase'][0]
            o[s] = np.stack([A + rot(fq, [0, heel[0] - a0[1], heel[1] - a0[2]]), T + rot(fq, [0, ball[0] - t0[1], ball[1] - t0[2]]), T + rot(tq, [0, toe[0] - t0[1], toe[1] - t0[2]])], 1)
        return o
    lows = {s: v[..., 1].min(1) for s, v in soles().items()}
    low = np.minimum(lows['Left'], lows['Right'])
    on = {}
    down = np.zeros(n, bool)                            # a planted foot travels backwards with the ground; when neither does, the runner flies
    for s in ('Left', 'Right'):
        tb = p[s + 'ToeBase']
        v = ring(np.gradient(tb[:, 2]) * FPS, 1)
        on[s] = (v < -.62 * speed) & (tb[:, 1] < tb[:, 1].min() + .09)
        down |= on[s]
    fix = ring(lerp_fill(FLOOR - low, down), 1.0)
    fix = np.maximum(fix, FLOOR - low)
    ex.set_world_pos('Hips', hips + np.stack([0 * fix, fix, 0 * fix], 1))
    skin = GROUND.get(out)                              # how far the shoe skin really is from the ground (measure_ground.mjs), per foot
    hop = np.zeros(n)
    for i in range(n):                                  # airborne between the steps
        if not down[i]:
            a = b = 0
            while not down[(i - a - 1) % n]:
                a += 1
            while not down[(i + b + 1) % n]:
                b += 1
            hop[i] = HOP * np.sin(np.pi * (a + 1) / (a + b + 2)) if a + b > 1 else 0
    # tilt the ground under the feet and bend the knees to match, the trunk stays upright
    hip = ex.world('Hips')[0]
    want = {}
    for s in ('Left', 'Right'):
        A, qa = ex.world(s + 'Foot')
        lift = np.zeros(n)
        if skin:
            lo = np.array(skin[s])
            lift = ring(np.where(on[s], -lo, np.maximum(0, -lo)), 1)
        want[s] = (rot(tip, A * [1, 1, stride]) + np.stack([0 * lift, level + lift + hop, 0 * lift], 1), mul(tip, qa), mul(tip, ex.world(s + 'ToeBase')[1]))
    up = np.stack([0 * hop, level + hop, 0 * hop], 1)
    L = np.linalg.norm(st['LeftUpLeg'][0] - st['LeftLeg'][0]) + np.linalg.norm(st['LeftLeg'][0] - st['LeftFoot'][0])
    sock = {s: ex.world(s + 'UpLeg')[0] + up for s in ('Left', 'Right')}
    drop = np.zeros(n)
    for _ in range(40):                                 # nobody walks on locked knees: sink just enough for both feet to reach
        far = np.max([np.linalg.norm(want[s][0] - sock[s] + np.stack([0 * drop, drop, 0 * drop], 1), axis=1) for s in want], 0) / L
        drop += ring(np.maximum(0, far - REACH), 3) * L * 1.5
    ex.set_world_pos('Hips', hip + up - np.stack([0 * drop, drop, 0 * drop], 1))
    for s in ('Left', 'Right'):
        A, qa, qt = want[s]
        U, K = ex.world(s + 'UpLeg')[0], ex.world(s + 'Leg')[0]
        F = ex.world(s + 'Foot')[0]
        l1, l2 = np.linalg.norm(K - U, axis=1).mean(), np.linalg.norm(F - K, axis=1).mean()
        d = np.linalg.norm(A - U, axis=1)
        legs[s] = (d / (l1 + l2)).max()
        d = np.minimum(d, (l1 + l2) * .9995)
        x = np.degrees(np.arccos(np.clip(np.sum(unit(U - K) * unit(F - K), -1), -1, 1)))
        want_x = np.degrees(np.arccos(np.clip((l1 ** 2 + l2 ** 2 - d ** 2) / (2 * l1 * l2), -1, 1)))
        side = rot(ex.world(s + 'UpLeg')[1], rot(inv(st[s + 'UpLeg'][1]), [1., 0, 0]))   # knee axis: his left-right axis carried by the thigh
        ex.set_world_rot(s + 'Leg', mul(about(side, np.radians(x - want_x)), ex.world(s + 'Leg')[1]))
        F = ex.world(s + 'Foot')[0]
        ex.set_world_rot(s + 'UpLeg', mul(between(F - U, A - U), ex.world(s + 'UpLeg')[1]))
        ex.set_world_rot(s + 'Foot', qa)
        ex.set_world_rot(s + 'ToeBase', qt)
    for s, sg in (('Left', 1), ('Right', -1)):
        j = {'a': s + 'Arm', 'f': s + 'ForeArm', 'h': s + 'Hand'}
        if arms:                                        # arms swing as recorded; the relaxed fist is the app's own
            sh = 'Shoulder'
            a = Arm(ex, s)
            da, df = unit(p[j['f']] - p[j['a']]), unit(p[j['h']] - p[j['f']])
            da = unit(da + [.10 * sg, 0, 0])            # our character is far more muscular: the arms hang wider than the runner's
            df = unit(df + [.06 * sg, 0, 0])
            E = a.S + da * a.l1
            H = E + df * a.l2
            nn = np.cross(a.S - E, H - E)
            f0 = a.fore0(E, H, nn)
            tau = np.radians(8 * -sg)                   # thumbs up, knuckles out
            qh = mul(f0, mul(a.bindH, about([0, 1, 0], np.full(n, tau))))
            a.set(nn, H, qh)
        else:                                           # loaded hands hang from the shoulders and ride with them
            a, old = Arm(ex, s), fist[s]
            hp, hq = keepW[s + 'Hand']
            ride = about([0, 1, 0], .5 * rig.twist_y(base['Spine']))
            qh = mul(ride, hq[0])
            a.set(rot(ride, old.n[0]), a.S + rot(ride, (hp - old.S).mean(0)), qh)
            for b in props:
                if b.endswith(s):
                    P0, Q0 = propW[b]
                    HP = ex.world(s + 'Hand')[0]
                    ex.set_world_rot(b, mul(qh, mul(inv(hq[0]), Q0[0])))
                    ex.set_world_pos(b, HP + rot(qh, rot(inv(hq[0]), P0[0] - hp[0])))
    print('%-14s %d frames %.2fs belt %.1f km/h | hip bounce %.1f cm | flight %d%% | leg reach %s | turn/frame max %s' % (
        out, n, n / FPS, speed * leg * 3.6, 100 * np.ptp(ex.world('Hips')[0][:, 1]), 100 * (~down).mean(), {k: round(v, 3) for k, v in legs.items()},
        {b: int(rig.step_deg(ex.q[b]).max()) for b in ('Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftArm', 'LeftForeArm')}))
    return ex


FLOOR, WIDE, HOP, REACH = 0.0, 0.035, 0.035, 0.985
HERE = os.path.dirname(os.path.abspath(__file__))
GROUND = json.load(open(HERE + '/ground.json')) if os.path.exists(HERE + '/ground.json') else {}
SOLE = {'m': ((.001, -.175), (.013, .04), (.022, .135)), 'f': ((.004, -.15), (.0, .04), (.003, .13))}
BELT = np.radians(8.07)          # slope of the app's treadmill model, and the height of its belt under him
BELT_Y = 0.295

if __name__ == '__main__':
    src = sys.argv[1]
    run = record(src + '/35_18.bvh', 70, 94)
    walk = record(src + '/07_02.bvh', 46, 131)          # brisk, arms swinging
    carry = record(src + '/35_01.bvh', 126, 135)        # calm, for loaded hands
    for g in ('', 'f/'):
        flat = BELT_Y * np.cos(BELT) - .08              # the same machine laid level for running
        ex = gait(g + 'treadmill', g + 'run', run, level=flat, lean=.03)
        ex.N[ex.id['mach_treadmill']].update(rotation=[float(np.sin(BELT / 2)), 0, 0, float(np.cos(BELT / 2))], translation=[0, -.08, 0])
        ex.save(ROOT + g + 'run.bbh', 'treadmill_run')
        gait(g + 'treadmill', g + 'treadmill', walk, slope=BELT, level=BELT_Y, stride=.88, lean=.06).save(name='treadmill_walk')
        for k in ('farmerwalk', 'suitcase'):
            gait(g + k, g + k, carry, arms=False).save()
