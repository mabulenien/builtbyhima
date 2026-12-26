"""New clean shoes, one piece each: rounded upper with an open padded collar, laces, toe cap and heel seams, on a flat sole.
Same size and place as the approved ones. Writes them into out/cloth.npz (run after cloth.py)."""
import numpy as np
import scipy.sparse as sp
import lib, fit1
from cloth import clip, edge_loops
from scipy.interpolate import PchipInterpolator as Curve

o, T = fit1.target(); names = list(o['names'])
sm = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((x - lo) / (hi - lo), 0, 1))
g = lambda x, w: np.exp(-(x / w) ** 2)
C0, A = np.array([.179, 0, -.014]), np.array([.061, 0, .998]); B = np.array([A[2], 0, -A[0]])     # his left shoe: along it, across it

S0, S1 = -.158, .139                                             # heel and toe
k = [-.158, -.12, -.074, -.03, .012, .05, .08, .11, .139]
lo = Curve(k, [-.060, -.061, -.055, -.053, -.058, -.061, -.062, -.056, -.046]); hi = Curve(k, [.057, .059, .056, .058, .068, .069, .065, .052, .038])
top = Curve([-.158, -.08, -.045, -.015, .012, .04, .075, .11, .139], [.215, .215, .190, .146, .117, .098, .083, .070, .058])
def ends(s, r0=.052, r1=.066):                                   # round heel, round toe
    a = np.clip((s - S0) / r0, 0, 1); b = np.clip((S1 - s) / r1, 0, 1)
    return (1 - (1 - a) ** 2.3) ** (1 / 2.3) * (1 - (1 - b) ** 2.3) ** (1 / 2.3)
def grid(n, m, wrap=False):
    q = np.arange(n * m).reshape(n, m); a, b, c, d = q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]
    return np.concatenate([np.c_[a.ravel(), b.ravel(), c.ravel()], np.c_[a.ravel(), c.ravel(), d.ravel()]])
def graph(T, n):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); M = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)); M = ((M + M.T) > 0).astype(float).tocsr(); return M, np.asarray(M.sum(1)).ravel()

# ---- upper: a loft of rounded arches from heel to toe
n, m = 110, 73
t = np.linspace(0, 1, n); s = S0 + (S1 - S0) * (.55 * t + .45 * (1 - np.cos(np.pi * t)) / 2); s[0] += 2e-4; s[-1] -= 2e-4
th = np.linspace(0, np.pi, m); E = ends(s); Y0 = .024
c, w = (lo(s) + hi(s)) / 2, (hi(s) - lo(s)) / 2 * E * .95
toe = np.clip((S1 - s) / .05, 0, 1); H = (top(s) - Y0) * (1 - (1 - toe) ** 2.4) ** (1 / 2.4)
pw = 2 / (2.2 + .5 * sm(s, .03, .1))[:, None]
u = c[:, None] + w[:, None] * np.sign(np.cos(th)) * abs(np.cos(th)) ** pw; y = Y0 + H[:, None] * np.sin(th) ** pw
lean = (1 - sm(s, -.15, -.03))[:, None] * .011 * np.clip((y - .03) / .09, 0, 1.3) ** 1.6
P = np.stack([np.repeat(s[:, None], m, 1) + lean, u, y], -1).reshape(-1, 3); F = grid(n, m)
q = np.arange(n * m).reshape(n, m); re_ = np.arange(n * m)      # close the heel and the toe: left and right edge are one line there
for i in (0, n - 1):
    for j in range(m // 2): a, b = q[i, j], q[i, m - 1 - j]; P[a] = (P[a] + P[b]) / 2; re_[b] = a
F = re_[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
M, dg = graph(F, n * m); dg = np.maximum(dg, 1); bd = np.zeros(n * m, bool); q = np.arange(n * m).reshape(n, m); bd[q[:, 0]] = bd[q[:, -1]] = 1
for _ in range(12): P = P + np.where(bd, 0, .5)[:, None] * ((M @ P) / dg[:, None] - P)
N = lib.normals(P, F)
if N[q[n // 2, m // 2], 2] < 0: F = F[:, ::-1]; N = -N
P[re_ != np.arange(n * m)] = P[re_[re_ != np.arange(n * m)]]
s, u, y = P.T; mid = c[np.clip(np.searchsorted(np.linspace(0, 1, n), 0), 0, n - 1)] * 0 + (lo(s) + hi(s)) / 2; v = u - mid
# ---- seams and laces, pressed into or raised from the surface
up = sm(N[:, 2], .1, .45); d = np.zeros(len(P)); sh = np.zeros(len(P))
def seam(dist, mask, deep=.0013, w=.0022):
    global d, sh
    a = g(dist, w) * mask; d = d - deep * a; sh = np.maximum(sh, .22 * a)
seam(s - (.083 - 9 * v ** 2), sm(y, .026, .034))                                            # toe cap
seam(s - (-.088 + .30 * (y - .03)), sm(y, .026, .034) * (s < -.02))                         # heel piece
pan = abs(v) - (.021 + .10 * np.clip(s, 0, .1)); inp = sm(s, .000, .012) * (1 - sm(s, .070, .076)) * (y > .06)
seam(pan, inp); seam(s - .0745, sm(-pan, -.002, .003) * (y > .05))
d = d + .0016 * sm(pan, .0, .006) * (1 - sm(pan, .018, .04)) * inp                            # the panel the laces go through
for j in range(4):
    a = g(s - (.016 + .0155 * j) - .10 * abs(v), .0034) * (1 - sm(pan, .004, .008)) * (y > .06); d = d + .0030 * a
    b = g(abs(s - (.016 + .0155 * j) - .10 * abs(v)) - .0052, .0022) * (1 - sm(pan, .004, .008)) * (y > .06); sh = np.maximum(sh, .16 * b)
P = P + N * d[:, None]; sh = np.maximum(sh, .25 * (1 - sm(y, .026, .034)))
# ---- the back of the shoe holds the ankle
from scipy.spatial import cKDTree as KD_
YL = np.load('out/legfix.npy'); qL = (YL[:, 0] * C0[0] > 0) & (YL[:, 1] < .22); YL = YL[qL]; ql = np.c_[(YL - C0) @ A, (YL - C0) @ B, YL[:, 1]]
DP = np.zeros((len(P), 2))
for i in np.where((P[:, 2] > .035) & (P[:, 0] < .06))[0]:
    s_, u_, y_ = P[i]; nb = ql[abs(ql[:, 2] - max(y_, .055)) < .012]; cc_ = np.array([np.clip(s_, -.085, .03), nb[:, 1].mean()]); d_ = np.array([s_, u_]) - cc_; r_ = np.hypot(*d_)
    if r_ < 1e-4: continue
    d_ /= r_; rel_ = nb[:, :2] - cc_; al = rel_ @ d_; pe = abs(rel_ @ np.array([-d_[1], d_[0]])); k_ = (pe < .012) & (al > 0)
    if k_.any(): DP[i] = d_ * (al[k_].max() + .008 - r_) * sm(y_, .040, .100) * (1 - sm(s_, .0, .05))
for _ in range(60): DP = .4 * DP + .6 * (M @ DP) / dg[:, None]
P[:, :2] += DP * 1.05
N = lib.normals(P, F)
# ---- open collar
s, y = P[:, 0], P[:, 2]; col = .098 + .024 * (1 - sm(s, -.150, -.105)) + .022 * sm(s, -.045, -.012)
P, F, (sh,), _ = clip(P, F, np.where(s < .03, col - y, 1.), [sh[:, None]]); sh = sh[:, 0]
L = max((l for l in edge_loops(F) if P[l][:, 2].mean() > .08), key=len); X = P[L]
for _ in range(14): X = .5 * X + .25 * np.roll(X, 1, 0) + .25 * np.roll(X, -1, 0)
V, Fs, Sh = [*P], [tuple(x) for x in F], [*sh]
for a, x in zip(L, X): V[a] = x
r = np.roll(X, -2, 0) - np.roll(X, 2, 0); r = np.c_[r[:, 1], -r[:, 0], 0 * r[:, 0]]; r *= np.sign(np.sum(r * (X - X.mean(0)))); r /= np.linalg.norm(r, axis=1, keepdims=True); prev = L
for dn, dy, z in ((.0010, .0030, 0), (-.0010, .0055, 0), (-.0040, .0066, 0), (-.0070, .0050, .04), (-.0085, .0010, .12), (-.0090, -.006, .25), (-.0085, -.024, .3)):   # padded rim, rolled in
    row = []
    for j in range(len(L)): V.append(X[j] + r[j] * dn + [0, 0, dy]); Sh.append(z); row.append(len(V) - 1)
    for j in range(len(L)):
        a, b, e, f = prev[j], prev[(j + 1) % len(L)], row[j], row[(j + 1) % len(L)]; Fs += [(b, a, e), (b, e, f)]
    prev = row
P, F, sh = np.array(V), np.array(Fs), np.array(Sh); N = lib.normals(P, F)
# ---- sole: one outline, rounded edges, a thin line round it
k = 150; a = np.linspace(0, 2 * np.pi, k, endpoint=False); x = -np.cos(a); ss = (S0 + S1) / 2 + (S1 - S0) / 2 * x; ss = np.clip(ss, S0 + 1e-5, S1 - 1e-5); ho = (lo(ss) + hi(ss)) / 2; wo = (hi(ss) - lo(ss)) / 2 * ends(ss)
O = np.c_[ss, ho + wo * np.where(np.sin(a) >= 0, 1, -1)]
for _ in range(400):                                             # even steps round the outline
    pass
d_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[O, O[:1]], axis=0), axis=1))]; e = np.linspace(0, d_[-1], k, endpoint=False); O = np.stack([np.interp(e, d_, np.r_[O[:, j], O[0, j]]) for j in (0, 1)], 1)
for _ in range(6): O = .5 * O + .25 * np.roll(O, 1, 0) + .25 * np.roll(O, -1, 0)
nr = np.roll(O, -1, 0) - np.roll(O, 1, 0); nr = np.c_[nr[:, 1], -nr[:, 0]]; nr *= np.sign(np.sum(nr * (O - O.mean(0)))); nr /= np.linalg.norm(nr, axis=1, keepdims=True)
rings = [(-.006, .0285, .3), (.0005, .0290, .22), (.0030, .0285, 0), (.0046, .0268, 0), (.0052, .0240, 0), (.0052, .0215, .03), (.0040, .0200, .22), (.0052, .0185, .03), (.0054, .0150, 0), (.0054, .0070, 0), (.0048, .0030, .04), (.0030, .0008, .1), (-.001, .0, .15), (-.012, .0, .15), (-.028, .0, .15), (-.045, 0, .15)]
V, Sh, Fs = [], [], []
for j, (dn, h, z) in enumerate(rings):
    lift = .010 * np.clip((O[:, 0] - .085) / .054, 0, 1) ** 2 * (h < .018)                    # the toe rises a touch from the floor
    q_ = O + nr * dn if dn > -.02 else O.mean(0) * [0, 1] + (O - O.mean(0) * [0, 1]) * [1 + dn / .20, 1 + dn / .062]
    V.append(np.c_[q_, h + lift * (1 - h / .018)]); Sh.append(np.full(k, z))
for j in range(len(rings) - 1):
    for i in range(k):
        a, b, e, f = j * k + i, j * k + (i + 1) % k, (j + 1) * k + i, (j + 1) * k + (i + 1) % k; Fs += [(a, b, e), (b, f, e)]
j = (len(rings) - 1) * k; V.append(V[-1].mean(0)[None]); Sh.append(np.array([.15])); Fs += [(j + i, j + (i + 1) % k, j + k) for i in range(k)]
P2, F2, s2 = np.concatenate(V), np.array(Fs), np.concatenate(Sh); N2 = lib.normals(P2, F2)
i = 4 * k; 
if N2[i] @ np.r_[nr[0], 0] < 0: F2 = F2[:, ::-1]; N2 = -N2
F = np.concatenate([F, F2 + len(P)]); P = np.concatenate([P, P2]); N = np.concatenate([N, N2]); sh = np.concatenate([sh, s2]); print('one shoe', len(P), len(F), 'floor', P[:, 2].min())
# ---- bones: the whole shoe follows the foot, the front bends at the ball
toe = sm(P[:, 0], .022, .088); X = C0 + P[:, [0]] * A + P[:, [1]] * B + P[:, [2]] * np.array([0, 1., 0]); XN = N[:, [0]] * A + N[:, [1]] * B + N[:, [2]] * np.array([0, 1., 0])
jl, jr = [names.index(q) for q in ('LeftFoot', 'LeftToeBase')], [names.index(q) for q in ('RightFoot', 'RightToeBase')]
D = dict(np.load('out/cloth.npz')); old = D['SV']; J = {q: np.array(T[q]) for q in ('LeftFoot', 'RightFoot')}; print('mirror check', J, old[old[:, 0] < 0].min(0), old[old[:, 0] < 0].max(0)) if 'SO' not in D else 0
if np.linalg.det(np.stack([A, B, [0, 1, 0]])) < 0: F = F[:, ::-1]
if np.sum(np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]) * XN[F].mean(1)) < 0: F = F[:, ::-1]
fl = np.array([-1., 1, 1]); nn = len(X); W = np.c_[1 - toe, toe, 0 * toe, 0 * toe]; Z = np.zeros((nn, 2), int)
D.update(SO=1, SV=np.r_[X, X * fl], SN=np.r_[XN, XN * fl], ST=np.r_[F, F[:, ::-1] + nn], SJ=np.r_[np.c_[np.tile(jl, (nn, 1)), Z], np.c_[np.tile(jr, (nn, 1)), Z]], SW=np.r_[W, W], SC=np.repeat(np.r_[1 - sh, 1 - sh][:, None], 3, 1), Sw=np.zeros(2 * nn))
np.savez('out/cloth.npz', **D)
