"""How the new hand closes: every finger bends about the middle of its own joints until its skin meets the handle, the
fingers lie side by side, and the thumb wraps the other way and locks over them. Lengths in metres, in the hand's own frame:
axis 0 from the index to the little knuckle, axis 1 toward the fingertips, axis 2 out of the palm."""
import numpy as np
from scipy.optimize import least_squares
import lib, fit1
from rig import unit
o, T = fit1.target(); names = list(o['names'])
D = np.load('out/rest.npz'); Y, TRI = D['Y'], lib.tris(D['F1']); W = np.load('out/w1t.npy')
FN = ('Index', 'Middle', 'Ring', 'Pinky'); AL = ('Thumb',) + FN
YAW = dict(Index=-1., Middle=0., Ring=4., Pinky=11.)            # degrees each finger leans to its neighbours as it closes
MOVE = dict(Index=(.0022, 0, 0), Middle=(.0006, .001, -.001), Ring=(-.0014, 0, .001), Pinky=(-.0050, -.002, .003))   # the palm cups
LIM = (88, 105, 65)
K = .77                                                                        # her fingers are this much of the thickness of his
WG = (150, 4., 5., 120., 12., .25)                                             # thumb: where its pad rests, that the pad faces the handle, that it lies across the fingers
class Hand:
    def __init__(s, S):
        i = names.index(S + 'Hand'); M = o['bind'][i]; R = M[:3, :3] / np.linalg.norm(M[:3, :3], axis=0); s.R, s.c = R, M[:3, 3]; s.S = S
        J = {f + str(k): R.T @ (T[S + 'Hand' + f + str(k)] - s.c) for f in AL for k in (1, 2, 3, 4)}
        a = unit(J['Pinky1'] - J['Index1']); y = unit(J['Middle1']); y = unit(y - a * (a @ y)); p = np.cross(a, y); s.sg = np.sign(p @ (J['Thumb3'] - J['Middle1'])); p = p * s.sg
        s.B = np.stack([a, y, p]); s.mid = (J['Middle1'] + J['Ring1']) / 2; s.J = {k: s.B @ (v - s.mid) for k, v in J.items()}   # frame B may be left-handed: sg
        w = W[:, [k for k, n in enumerate(names) if n.startswith(S + 'Hand')]]; s.ix = np.where(w.sum(1) > .02)[0]
        s.P = ((Y[s.ix] - s.c) @ R - s.mid) @ s.B.T; s.bn = [n[len(S) + 4:] for n in names if n.startswith(S + 'Hand')]; q = w[s.ix]; s.w = {n: q[:, k] for k, n in enumerate(s.bn)}; s.w[''] = s.w[''] + 1 - q.sum(1)
        # the middle of each joint, from the skin around it
        s.C = {}
        for f in AL:
            wf = sum(s.w[f + str(k)] for k in (1, 2, 3))
            for k in (1, 2, 3):
                j = s.J[f + str(k)]; d = unit(s.J[f + str(k + 1)] - j); m = (abs((s.P - j) @ d) < .004) & (wf > .5 if k > 1 else np.linalg.norm(s.P - j, axis=1) < .018)
                s.C[f + str(k)] = j.copy()
                if f != 'Thumb':
                    if k > 1: q = s.P[m]; s.C[f + str(k)][2] = .45 * q[:, 2].min() + .55 * q[:, 2].max() - .001; s.C[f + str(k)][0] = (q[:, 0].min() + q[:, 0].max()) / 2
                    else: s.C[f + str(k)] = j + [0, 0, .0055]
    def rm(s, axis, deg):
        """rotation matrix, right-handed about an axis given in this frame"""
        a = unit(np.asarray(axis, float)); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); t = np.radians(deg); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
    def finger(s, f, th):
        """bend by three angles beyond the rest pose; returns (R, t) per bone: x -> R x + t"""
        d = unit((s.C[f + '3'] - s.C[f + '1']) * [1, 1, 0]); ax = np.array([d[1], -d[0], 0]) ; yaw = YAW[f] * min(1, th[0] / 25); A = s.rm([0, 0, 1], yaw); out = []; R = A; t = s.C[f + '1'] + MOVE[f] - R @ s.C[f + '1']; ang = 0
        for k in (1, 2, 3):
            c = s.C[f + str(k)]; c2 = R @ c + t; ang += th[k - 1]; R = s.rm([0, 0, 1], yaw * (1, .25, -.2)[k - 1]) @ s.rm(ax, ang); t = c2 - R @ c; out.append((R, t))
        return out
    def skin(s, X, sub=slice(None)):
        """dual-quaternion-like blend is close to linear here with small joints: linear blend, enough to find contact"""
        P = s.P[sub]; Q = P * s.w[''][sub][:, None]
        for f in AL:
            for k in (1, 2, 3):
                R, t = X.get(f, [(np.eye(3), np.zeros(3))] * 3)[k - 1]; Q = Q + s.w[f + str(k)][sub][:, None] * (P @ R.T + t)
        return Q
    def bar(s, r, v=-.012, press=.0025, tilt=.14):
        """the handle lies across the palm just under the finger roots: centre, direction"""
        m = (abs(s.P[:, 0]) < .012) & (abs(s.P[:, 1] - v) < .006); return np.array([0, v, s.P[m][:, 2].max() - press + r]), unit(np.array([1., tilt, .01]))
    def gap(s, Q, c, d, r):
        q = Q - c; return np.linalg.norm(q - np.outer(q @ d, d), axis=1) - r
    def close(s, r, c, d):
        """each finger curls until its three pads lie on the handle: root, middle and tip bend together as tendons pull them"""
        X, TH = {}, {}
        for f in FN:
            M = [s.w[f + str(k)] > .55 for k in (1, 2, 3)]; M[0] &= (s.P[:, 1] > s.C[f + '1'][1] + .020); any_ = M[0] | M[1] | M[2]; sub = np.where(any_)[0]; m = [k[sub] for k in M]; full = s.P, s.w
            def F(th):
                g = s.gap(s.skin({f: s.finger(f, th)}, sub), c, d, r); e = [1000 * g[k].min() + .8 for k in m]
                return [(3 * q if q < 0 else w * q) for q, w in zip(e, (1.5, .8, 1.2))] + [.03 * (th[1] - 80), .05 * (th[2] - .5 * th[1])] + [.3 * (max(0, q - l) + min(0, q)) for q, l in zip(th, LIM)]
            th = min((least_squares(F, x0, diff_step=.01, bounds=([18, 25, 8], LIM)) for x0 in ((55., 75., 35.), (40., 90., 45.), (65., 60., 30.))), key=lambda q: q.cost).x
            X[f], TH[f] = s.finger(f, th), th
        return X, TH
    def thumb_at(s, x):
        """thumb: base turns two ways and rolls, the two outer joints only bend"""
        j1, j2, j3 = (s.C['Thumb' + str(k)] for k in (1, 2, 3)); d1 = unit(j2 - j1); out = []
        if not hasattr(s, 'TH'):                                      # the joints bend across the wide side of the thumb (the side the nail lies on), toward its pad
            s.TH = {}
            for k in (2, 3):
                P = s.P[s.w['Thumb%d' % k] > .6]; u = unit(s.J['Thumb%d' % (k + 1)] - s.J['Thumb%d' % k]); q = P - P.mean(0); q = q - np.outer(q @ u, u); a = np.linalg.eigh(q.T @ q)[1][:, 2]; pad = np.cross(a, u); a = a * np.sign(pad[0]); s.TH[k] = a, np.cross(a, u), u
        R = s.rm([1, 0, 0], x[0]) @ s.rm([0, 1, 0], x[1]) @ s.rm(d1, x[2]); t = j1 - R @ j1; out.append((R, t))
        c2 = R @ j2 + t; R2 = R @ s.rm(s.TH[2][1], x[5] if len(x) > 5 else 0) @ s.rm(s.TH[2][0], x[3]); t2 = c2 - R2 @ j2; out.append((R2, t2)); c3 = R2 @ j3 + t2; R3 = R2 @ s.rm(s.TH[3][0], x[4]); out.append((R3, c3 - R3 @ j3)); return out
    def lock(s, r, c, d, X):
        """the thumb goes round the other side of the handle and rests on the index and middle fingers"""
        Q = s.skin(X); seg = lambda f, k: (X[f][k - 1][0] @ s.C[f + str(k)] + X[f][k - 1][1])
        tip = s.J['Thumb4']; end = lambda f: X[f][2][0] @ (s.C[f + '3'] + (s.J[f + '4'] - s.J[f + '3']) * .75) + X[f][2][1]
        goal = .62 * (.6 * seg('Index', 3) + .4 * end('Index')) + .38 * (.6 * seg('Middle', 3) + .4 * end('Middle')); out_ = unit(goal - c - d * ((goal - c) @ d)); goal = goal + out_ * .0175 * K; T_ = s.TH if hasattr(s, 'TH') else (s.thumb_at(np.zeros(6)), s.TH)[1]
        caps = []
        for f, R_ in (('Index', .0095 * K), ('Middle', .0095 * K), ('Ring', .009 * K)):
            p2, p3 = seg(f, 2), seg(f, 3); R3, t3 = X[f][2]; p4 = R3 @ (s.C[f + '3'] + (s.J[f + '4'] - s.J[f + '3']) * .75) + t3; caps += [(p2, p3, R_), (p3, p4, R_ - .001)]
        def F(x):
            X1 = s.thumb_at(x); p2, p3 = X1[1][0] @ s.C['Thumb2'] + X1[1][1], X1[2][0] @ s.C['Thumb3'] + X1[2][1]; t = p3 + (X1[2][0] @ (tip - s.C['Thumb3'])) * .8; pc = p3 + (t - p3) * .72; pad = X1[2][0] @ T_[3][1]; al = X1[2][0] @ T_[3][2]; q = pc - c; q = unit(q - d * (q @ d))
            e = [WG[0] * (pc - goal), WG[1] * (1 + pad @ q), WG[2] * min(0, al @ d - .8), WG[4] * max(0, al @ q + WG[5])]; m_ = (p2 + p3) / 2 - c; e.append(WG[3] * max(0, np.linalg.norm(m_ - d * (m_ @ d)) - r - .0115 * K))
            for p, R_ in ((p2, .012), ((p2 + p3) / 2, .0105), (p3, .0105), ((p3 + t) / 2, .0095), (t, .0085)):
                q = p - c; e.append(1500 * min(0, np.linalg.norm(q - d * (q @ d)) - r - R_ * K))
                for a, b, rr in caps:
                    k = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); e.append(1500 * min(0, np.linalg.norm(p - a - k * (b - a)) - rr - R_ * K))
            lim = lambda a, lo, hi: .1 * (max(0, a - hi) + min(0, a - lo)); e.append([.02 * x[5], lim(x[3], 5, 50), lim(x[4], 10, 65), lim(x[2], -45, 45), lim(x[0], -45, 45), lim(x[1], -60, 60), .01 * x[0], .01 * x[1], .012 * x[2], .006 * (x[3] - 30), .006 * (x[4] - 45)])
            return np.concatenate([np.atleast_1d(np.asarray(k, float)) for k in e])
        best = min((least_squares(F, x0, diff_step=.001, bounds=([-55, -20, -60, 0, 0, -18], [55, 75, 60, 55, 75, 18])) for x0 in [(a, b, g, 25, 35, 0) for a in (-35, 5, 35) for b in (0, 40) for g in (-25, 25)]), key=lambda q: q.cost); return s.thumb_at(best.x), best
def show(h, items, out, z=9, W=420):
    """items: (transforms, bar) -> pictures from the palm side, the front, the back, below"""
    L = []
    keep = np.where(h.w[''] < 2)[0]; g = -np.ones(len(Y), int); g[h.ix] = np.arange(len(h.ix)); t = g[TRI]; t = t[(t >= 0).all(1)]
    for X, b in items:
        Q = h.skin(X); V, F, C = [Q * [h.sg, 1, 1]], [t if h.sg * h.sg > 0 else t], [np.full_like(Q, .72)]
        if b is not None:
            c, d, r = b; u = unit(np.cross(d, [0, 0, 1])); v = np.cross(d, u); a = np.linspace(0, 2 * np.pi, 33)[:-1]; e = np.concatenate([c + d * q + r * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) for q in (-.07, .07)]); f = np.array([(k, (k + 1) % 32, 32 + k) for k in range(32)] + [((k + 1) % 32, 32 + (k + 1) % 32, 32 + k) for k in range(32)])
            if h.sg > 0: f = f
            n0 = len(Q); V.append(e * [h.sg, 1, 1]); C.append(np.tile([.85, .3, .05], (64, 1))); F.append(np.r_[f, f[:, ::-1]] + n0)
        V, F, C = np.concatenate(V), np.concatenate(F), np.concatenate(C); V = V @ np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1.]])
        L.append((V, F, C))
    lib.render(out, L, cam=((0, 10), (60, 10), (130, 10), (180, 10), (270, 0)), W=W, H=W, z=z, look=(0, .02, .02))
if __name__ == '__main__':
    h = Hand('Left'); it = []
    for r in (.0149, .0199):
        c, d = h.bar(r); X, TH = h.close(r, c, d); print(r, 'bar', 1000 * c, {k: np.round(v) for k, v in TH.items()}); X['Thumb'], b = h.lock(r, c, d, X); print('thumb', b.x.round(0), 'forces', b.fun.round(1), round(b.cost, 3)); it.append((X, (c, d, r)))
    show(h, [({}, None)] + it, '/tmp/h/grip.jpg')
