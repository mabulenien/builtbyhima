"""Puts the human grip into the exercise files: the hand sits on the handle the same way in every exercise and on every frame,
the arm follows with a small reach, and the fingers close to the handle's thickness.
python3 handbake.py [names...]   reads /tmp/cur (files before this step), /tmp/h/hand_*.json, /tmp/h/barsf.json"""
import sys, os, json, glob
import numpy as np
from concurrent.futures import ProcessPoolExecutor
import grip
from grip import Hand, AL, FN, o, T, names, unit
from rig import Arm, Ex, about, ring_q, mul, inv, rot, between, frm
from floor import body_turn, flat_fingers, palms_down, turn_to
SRC, OUT = '/tmp/curf/', '/home/user/builtbyhima/assets/3d/f/'
REST = {'Index': (8, 14, 7), 'Middle': (13, 18, 9), 'Ring': (17, 21, 10), 'Pinky': (20, 23, 11)}            # an easy open hand
FIST = .0105
RADIUS = dict(slcalf=.0149, pullthrough=.0126, cyraise=.0149, lateral=.0149, htmachine=.020, kbgoblet=.0149, tbarrow=.0149)
FLOOR = 'pushup plank climber diamondpush pikepush birddog burpee nordic'.split(); LEAVE = FLOOR + ['frontsquat']
def pose(h, X):
    """transforms in the hand's drawing frame -> bone turns and places, relative to the bone above"""
    i = names.index(h.S + 'Hand'); out = {}; Rb = {}
    for f in AL:
        prev = (np.array([0., 0, 0, 1]), np.zeros(3))
        for k in (1, 2, 3):
            n = h.S + 'Hand' + f + str(k); M = o['bind'][names.index(n)][:3, :3]; M = M / np.linalg.norm(M, axis=0); q0 = frm([h.R.T @ M])[0]; p0 = h.R.T @ (T[n] - h.c)
            R, t = X[f][k - 1]; Rh = h.B.T @ R @ h.B; q = unit(mul(frm([Rh])[0], q0)); p = h.B.T @ (R @ (h.B @ (p0 - h.mid)) + t) + h.mid
            out[n] = (unit(mul(inv(prev[0]), q)), rot(inv(prev[0]), p - prev[1])); prev = (q, p)
    return out
def easy(h):
    X = {f: h.finger(f, REST[f]) for f in FN}; X['Thumb'] = h.thumb_at((6, 22, 0, 6, 12)); return X
def solve(a):
    S, r = a; h = Hand(S)
    if r == 0: return a, pose(h, easy(h)), None
    c, d = h.bar(max(r, .0119)); c = c + [0, 0, r - max(r, .0119)]; X, TH = h.close(r, c, d); X['Thumb'], b = h.lock(r, c, d, X); return a, pose(h, X), ((h.B.T @ c + h.mid), h.B.T @ d)
def scale(e, n):
    s, i = 1.0, e.id[n]
    while i is not None: s *= e.N[i].get('scale', [1])[0]; i = e.parent.get(i)
    return s
def at(v, t, T_, q=False):
    j = np.clip(np.searchsorted(T_, t) - 1, 0, len(T_) - 2); u = np.clip((t - T_[j]) / (T_[j + 1] - T_[j]), 0, 1); a, b = v[j], v[j + 1]
    if q and a @ b < 0: b = -b
    x = a + (b - a) * u; return unit(x) if q else x
def run(a):
    f, bars, P = a; e = Ex(SRC + f + '.bbh'); rep = []
    e0 = Ex(SRC + f + '.bbh') if f in BRACE else e
    if f in BRACE: brace(e, f)
    if f == 'pallof': press_out(e)
    if f == 'kickback':                                           # the forearm snapped at both ends of the movement: one smooth swing, the dumbbell stays in the hand
        hp, hq = e.world('RightHand'); dp, dq = e.world('DbRight')
        for b in ('RightArm', 'RightForeArm', 'RightHand'): e.q[b] = ring_q(e.q[b], 2.2)
        np_, nq = e.world('RightHand'); t = mul(nq, inv(hq)); e.set_world_pos('DbRight', np_ + rot(t, dp - hp)); e.set_world_rot('DbRight', mul(t, dq))
    if f in ('sideplank', 'copenhagen'):                          # the hand rests on the hip instead of inside it
        a = Arm(e, 'Left'); a.set(a.n, H=a.H + np.array([-.03, .045, .0]))
    for S in ('Left', 'Right'):
        H = S + 'Hand'
        if S in BRACE.get(f, '').split(): rep.append(S + ' brace'); continue
        V = 'Right' if f == 'invrow' else S; v = [b for b in bars.get(f + '|' + V, []) if b[0] < .0025 and abs(b[2][4]) < .03 and abs(b[2][3]) < .2 and f != 'htmachine' and f + S != 'slcalfRight']; two = np.degrees(2 * np.arccos(min(1, abs(e.q.get(H + 'Middle2', np.tile(e.N[e.id[H + 'Middle2']].get('rotation', [0, 0, 0, 1]), (e.n, 1)))[0][3]))))
        if f in LEAVE or (two < 60 and two > 1): continue
        v = [b for b in v if b[1] == v[0][1]] if f in ('facepull', 'pullthrough') else v      # only the rope end this hand holds
        r = RADIUS.get(f, round(abs(v[0][2][4]), 4) if v else FIST)
        if two < 1 or (f in OPEN and not v): r = 0
        ps, seat = P[S, r]
        if len(v) >= 1 and seat is not None:
            h = HANDS[V]; hp, hq = e.world(H); W = []
            for b in v:
                Hp, Hq, t = np.array(b[4][0]), np.array(b[4][1]), b[4][2]
                x = b[2]; d = h.ax0 + x[2] * h.y + x[3] * h.pn; d = unit(d); c = h.m2 + x[0] * h.y + x[1] * h.pn; W.append((t, rot(Hq, c) + Hp, rot(Hq, d)))
            best = (9, '-', 0, 0, 0, 0)
            if f == 'pallof': v = [[*v[0][:1], 'cable_stirb', *v[0][2:]]]
            for nd in e.id:                                       # the part that carries the handle: the one it never moves against
                if nd is None or nd.startswith(S + 'Hand') or 'mixamo' in nd: continue
                if len({b[1] for b in v}) == 1 and (len(W) == 1 or f in ('facepull', 'pullthrough')) and nd not in (v[0][1], v[0][1][:-2]): continue
                if nd in ('Hips',) or any(nd.startswith(k) for k in ('Left', 'Right', 'Spine', 'neck', 'Head', 'head')): continue
                p, q = e0.world(nd); L = [(rot(inv(at(q, t, e.t, True)), c - at(p, t, e.t)), rot(inv(at(q, t, e.t, True)), d)) for t, c, d in W]
                c0, d0 = L[0]; er = max(np.linalg.norm((c - c0) - d0 * ((c - c0) @ d0)) + .05 * np.linalg.norm(np.cross(d, d0)) for c, d in L[1:] + L[:1])
                if er < best[0] - 1e-5: best = (er, nd, c0, d0, p, q)
            er, nd, c0, d0, p, q = best
            if e0 is not e: p, q = e.world(nd)
            if er < (.009 if f == 'cyraise' else .006):
                C, Dn = rot(q, c0) + p, rot(q, d0); cs = rot(hq, seat[0]) + hp; dl = C - cs; dl = dl - Dn * np.sum(dl * Dn, 1, keepdims=True); m = np.linalg.norm(dl, axis=1); w = 1. if f in ('invrow', 'cgpulldown') else np.where(m < .05, 1, np.clip((.085 - m) / .035, 0, 1)); dl = dl * np.reshape(w * np.ones(e.n), (-1, 1))
                A, E = e.world(S + 'Arm')[0], e.world(S + 'ForeArm')[0]; aq, fq = e.world(S + 'Arm')[1], e.world(S + 'ForeArm')[1]; Wn = hp + dl
                la, lb = np.linalg.norm(E - A, axis=1), np.linalg.norm(hp - E, axis=1); D_ = np.linalg.norm(Wn - A, axis=1); k = np.maximum(1, D_ / (.9995 * (la + lb))); k2 = np.minimum(k, 1.05); la, lb = la * k2, lb * k2
                ax = unit(Wn - A); D_ = np.minimum(D_, la + lb - 1e-6); x = (la ** 2 - lb ** 2 + D_ ** 2) / (2 * D_); yy = np.sqrt(np.maximum(la ** 2 - x ** 2, 0)); el = E - A; ax0 = unit(hp - A); el = rot(between(ax0, ax), el); el = unit(el - ax * np.sum(el * ax, 1, keepdims=True)); En = A + ax * x[:, None] + el * yy[:, None]; We = A + ax * D_[:, None]
                e.set_world_rot(S + 'Arm', mul(between(E - A, En - A), aq)); e.set_world_rot(S + 'ForeArm', mul(between(hp - E, We - En), fq)); e.set_world_pos(S + 'ForeArm', En); e.set_world_pos(H, We); e.set_world_rot(H, hq)
                if nd in ('DbLeft', 'DbRight') and np.linalg.norm(We - Wn, axis=1).max() > 5e-4: e.set_world_pos(nd, p + We - Wn)      # her arm is out: the dumbbell comes the rest of the way
                rep.append('%s on %s r%.1f moved %.0f-%.0f mm stretch %.1f%% left %.1f mm' % (S, nd, 1000 * r, 1000 * m.min(), 1000 * m.max(), 100 * (k2.max() - 1), 1000 * np.linalg.norm(We - Wn, axis=1).max()))
            else: rep.append('%s NO CARRIER %s %.1f mm' % (S, nd, 1000 * er))
        else: rep.append('%s free r%.1f' % (S, 1000 * r))
        sc = scale(e, H)
        for n, (q, p) in ps.items(): e.q[n] = np.repeat(q[None], e.n, 0); e.p[n] = np.repeat((p / sc)[None], e.n, 0)
    if rep: e.save(OUT + f + '.bbh')
    return f, rep
OPEN = 'backext boxstepup bwrevlunge cfront conccurl declinesitup kbclean kbpress kbsnatch ohdbext pistol salpd sapush sarow suitcase kickback onearmrow'.split()
BRACE = dict(onearmrow='Left', kickback='Left', benchdip='Left Right', sideplank='Right', copenhagen='Right', bwglutebridge='Left Right', slglutebridge='Left Right')
def brace(e, f):
    """a hand that carries weight on a bench or on the floor is an open, flat palm"""
    PALM = .036 if f not in ("onearmrow", "kickback", "benchdip") else .031; pad = .45
    if f in ('onearmrow', 'kickback'):                            # the straight arm did not reach the pad: the chest comes down a little, the working arm keeps its pose
        P, Q = e.world('Spine02'); sh = e.world('LeftArm')[0]; H = e.world('LeftHand')[0]; keep = {b: e.world('Right' + b) for b in ('Arm', 'ForeArm', 'Hand')}; db = e.world('DbRight')
        nk = {b: e.world(b)[1] for b in ('Head',)}
        L = Arm(e, 'Left'); want = pad + PALM + np.sqrt(np.maximum((.982 * (L.l1 + L.l2)) ** 2 - np.sum(((sh - H) * [1, 0, 1]) ** 2, 1), 0)); r = sh - P; l = np.hypot(r[:, 1], r[:, 2]); th = np.arctan2(r[:, 1], r[:, 2]) - np.arcsin(np.clip((want - P[:, 1]) / l, -1, 1))
        e.set_world_rot('Spine02', mul(about(np.array([1., 0, 0]), th), Q)); e.set_world_rot('Head', nk['Head'])
        for b in keep: e.set_world_rot('Right' + b, keep[b][1])
        e.set_world_pos('DbRight', db[0] + e.world('RightHand')[0] - keep['Hand'][0]); print(f, 'chest down', np.degrees(th).max().round(1))
    if f == 'benchdip':
        A = (e.world('LeftFoot')[0] + e.world('RightFoot')[0]) / 2; sh = e.world('LeftArm')[0]; body_turn(e, about(np.array([1., 0, 0]), np.full(e.n, -.042 / np.linalg.norm((sh - A)[0]))), A, np.zeros(3))
    for S in BRACE[f].split():
        a = Arm(e, S); H = np.repeat(a.H.mean(0)[None], e.n, 0); H[:, 1] = PALM + (pad if f in ('onearmrow', 'kickback', 'benchdip') else .008 if 'plank' in f or f == 'copenhagen' else 0)
        if f == 'benchdip': H[:, 2] = -.115
        if 'bridge' in f: H[:, [0, 2]] = (a.S + (H - a.S) * .93)[:, [0, 2]].mean(0)       # her shorter arm still lays the palm flat
        a.set(a.n, H=H, qh=palms_down(e, S, a.qh, 1, 0 if f in ('onearmrow', 'kickback', 'benchdip') else None)); flat_fingers(e, S, np.ones(e.n)); print(f, S, 'palm off by %.1f mm' % (1000 * np.linalg.norm(e.world(S + 'Hand')[0] - H, axis=1).max()))
        if f == 'benchdip':                                      # the fingers fold over the front edge of the bench
            for k, d in ((1, -38), (2, -72), (3, -84)):
                for F in ('Index', 'Middle', 'Ring', 'Pinky'):
                    b = S + 'Hand' + F + str(k); c = S + 'Hand' + F + str(k + 1)
                    if c in e.id: turn_to(e, b, c, np.array([0, np.sin(np.radians(d)), np.cos(np.radians(d))]))
def press_out(e):
    """pallof: the handle flew 20 cm ahead of the hands; it now goes out and back with them, and the cable follows"""
    M = (e.world('LeftHand')[0] + e.world('RightHand')[0]) / 2; d = (M - M[0]) * [1, 1, 1]; P = e.world('cable_stirb')[0]; W, Q = e.world('cable_wire'); a = rot(Q, np.array([1., 0, 0])); k0 = e.k['cable_wire'][:, 0]
    L = np.median(((P[0] - W[0]) @ a[0]) / k0[0]); a0 = a[0] * k0[0] * L; en = a0 + d; l = np.linalg.norm(en, axis=1)
    e.set_world_pos('cable_stirb', P[0] + d); e.set_world_rot('cable_wire', mul(between(np.repeat(a[:1], e.n, 0), en / l[:, None]), np.repeat(Q[:1], e.n, 0))); e.k['cable_wire'][:, 0] = l / L; print('pallof wire', L.round(3), l.min().round(3), l.max().round(3), P[0].round(3))
HANDS = {}
for S in ('Left', 'Right'):
    h = Hand(S); J = {k: h.B.T @ v + h.mid for k, v in h.J.items()}; h.ax0 = unit(J['Pinky1'] - J['Index1']); h.m2 = (J['Middle1'] + J['Ring1']) / 2; h.y = unit(J['Middle1']); pn = np.cross(h.ax0, h.y); h.pn = pn * np.sign(pn @ (J['Thumb3'] - h.m2)); HANDS[S] = h
if __name__ == '__main__':
    bars = json.load(open('/tmp/h/barsf.json')); fs = sys.argv[1:] or sorted(os.path.basename(p)[:-4] for p in glob.glob(SRC + '*.bbh'))
    rs = {0, FIST, *RADIUS.values()} | {round(abs(b[2][4]), 4) for v in bars.values() for b in v[:4] if b[0] < .0025 and abs(b[2][4]) < .03}
    with ProcessPoolExecutor(4) as x:
        P = {a: (p, s) for a, p, s in x.map(solve, [(S, r) for S in ('Left', 'Right') for r in sorted(rs)])}
        for f, r in x.map(run, [(f, bars, P) for f in fs]): print(f, ' | '.join(r))
