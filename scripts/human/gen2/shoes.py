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

S0, S1 = -.137, .139                                             # heel and toe
k = [-.137, -.10, -.06, -.02, .02, .055, .085, .115, .139]
lo = Curve(k, [-.043, -.044, -.044, -.045, -.050, -.055, -.057, -.051, -.040]); hi = Curve(k, [.037, .039, .040, .044, .052, .057, .056, .045, .031])
top = Curve([-.137, -.08, -.04, -.005, .026, .050, .080, .110, .139], [.215, .215, .205, .172, .131, .101, .076, .063, .049])
def ends(s, r0=.066, r1=.070):                                   # round heel, round toe
    a = np.clip((s - S0) / r0, 0, 1); b = np.clip((S1 - s) / r1, 0, 1)
    return np.sqrt(1 - (1 - a) ** 2) * (1 - (1 - b) ** 2.3) ** (1 / 2.3)
def grid(n, m, wrap=False):
    q = np.arange(n * m).reshape(n, m); a, b, c, d = q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]
    return np.concatenate([np.c_[a.ravel(), b.ravel(), c.ravel()], np.c_[a.ravel(), c.ravel(), d.ravel()]])
def graph(T, n):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); M = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)); M = ((M + M.T) > 0).astype(float).tocsr(); return M, np.asarray(M.sum(1)).ravel()

# ---- upper: a loft of rounded arches from heel to toe
n, m = 140, 91
t = np.linspace(0, 1, n); s = S0 + (S1 - S0) * (.55 * t + .45 * (1 - np.cos(np.pi * t)) / 2); s[0] += 2e-4; s[-1] -= 2e-4
th = np.linspace(0, np.pi, m); E = ends(s); Y0 = .024
c, w = (lo(s) + hi(s)) / 2, (hi(s) - lo(s)) / 2 * E * .95
toe = np.clip((S1 - s) / .05, 0, 1); H = (top(s) - Y0) * (1 - (1 - toe) ** 2.4) ** (1 / 2.4)
pw = 2 / (2.2 + .5 * sm(s, .03, .1))[:, None]
u = c[:, None] + w[:, None] * np.sign(np.cos(th)) * abs(np.cos(th)) ** pw; y = Y0 + H[:, None] * np.sin(th) ** pw
lean = (1 - sm(s, -.15, -.03))[:, None] * .000 * np.clip((y - .03) / .09, 0, 1.3) ** 1.6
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
def seam(dist, mask, deep=.0014, w=.0028):
    global d, sh
    a = g(dist, w) * mask; d = d - deep * a; sh = np.maximum(sh, .22 * a)
seam(s - (.083 - 9 * v ** 2), sm(y, .026, .034))                                            # toe cap
seam(s - (-.070 + .30 * (y - .03)), sm(y, .026, .034) * (s < -.02))                         # heel piece
pan = abs(v) - (.0145 + .12 * np.clip(s - .02, 0, .1)); inp = sm(s, .018, .030) * (1 - sm(s, .070, .076)) * (1 - sm(pan, .010, .022))
seam(pan, inp); seam(s - .0745, sm(-pan, -.002, .003) * (y > .05))
d = d + .0022 * sm(pan, .0, .005) * (1 - sm(pan, .018, .04)) * inp                            # the panel the laces go through
P = P + N * d[:, None]; sh = np.maximum(sh, .25 * (1 - sm(y, .026, .034)))
# ---- the back of the shoe leans in and holds the ankle
back = Curve([.0, .03, .06, .085, .105, .13, .16, .25], [-.137, -.137, -.136, -.128, -.117, -.107, -.105, -.105]); a0 = -.03; k_ = np.clip((a0 - P[:, 0]) / (a0 - S0), 0, 1)
mi_ = (lo(P[:, 0]) + hi(P[:, 0])) / 2; P[:, 1] = mi_ + (P[:, 1] - mi_) * (1 - .16 * sm(P[:, 2], .040, .115) * (1 - sm(P[:, 0], -.055, .015)))
P[:, 0] -= k_ ** 1.4 * (back(P[:, 2]) - S0) * -1
from scipy.spatial import cKDTree as KD_
YL = np.load('out/legfix.npy'); qL = (YL[:, 0] * C0[0] > 0) & (YL[:, 1] < .22); YL = YL[qL]; ql = np.c_[(YL - C0) @ A, (YL - C0) @ B, YL[:, 1]]
DP = np.zeros((len(P), 2))
for i in np.where((P[:, 2] > .035) & (P[:, 0] < .085))[0]:
    s_, u_, y_ = P[i]; nb = ql[abs(ql[:, 2] - max(y_, .055)) < .012]; cc_ = np.array([np.clip(s_, -.075, .015), nb[:, 1].mean()]); d_ = np.array([s_, u_]) - cc_; r_ = np.hypot(*d_)
    if r_ < 1e-4: continue
    d_ /= r_; rel_ = nb[:, :2] - cc_; al = rel_ @ d_; pe = abs(rel_ @ np.array([-d_[1], d_[0]])); k_ = (pe < .012) & (al > 0)
    if k_.any(): DP[i] = d_ * (al[k_].max() + .0085 - r_) * sm(y_, .035, .095) * (1 - sm(s_, .030, .080))
for _ in range(60): DP = .4 * DP + .6 * (M @ DP) / dg[:, None]
P[:, :2] += DP * 1.05
N = lib.normals(P, F)
# ---- open collar
s, y = P[:, 0], P[:, 2]; col = .110 + .018 * (1 - sm(s, -.106, -.050)) + .030 * sm(s, -.050, .012)
P, F, (sh,), _ = clip(P, F, np.where(s < .06, col - y, 1.), [sh[:, None]]); sh = sh[:, 0]
ML, dl = graph(F, len(P)); be = np.zeros(len(P), bool); L_ = max((l for l in edge_loops(F) if P[l][:, 2].mean() > .08), key=len); be[L_] = 1; bo = np.zeros(len(P), bool); [bo.__setitem__(l, True) for l in edge_loops(F)]
near = np.exp(-(KD_(P[L_]).query(P)[0] / .007) ** 2) * ~bo
for _ in range(25): P = P + .6 * near[:, None] * ((ML @ P) / np.maximum(dl, 1)[:, None] - P)
L = max((l for l in edge_loops(F) if P[l][:, 2].mean() > .08), key=len); X = P[L]
for _ in range(40): X = .5 * X + .25 * np.roll(X, 1, 0) + .25 * np.roll(X, -1, 0)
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
from scipy.interpolate import LinearNDInterpolator as LI
q_ = (P[:, 0] > -.01) & (N[:, 2] > .15); hy = LI(P[q_][:, :2], P[q_][:, 2]); LV, LF, LS = [], [], []
for j in range(5):
    s0_ = .034 + .0098 * j; wd = .0145 + .12 * (s0_ - .02) + .0025; uu = np.linspace(-wd, wd, 25); mi = (lo(s0_) + hi(s0_)) / 2; ss_ = s0_ + .10 * abs(uu) - .001
    yy_ = hy(np.c_[ss_, uu + mi]); yy_ = np.where(np.isfinite(yy_), yy_, np.nanmin(yy_)); e_ = abs(uu) / wd
    for _ in range(3): yy_[1:-1] = .5 * yy_[1:-1] + .25 * (yy_[2:] + yy_[:-2])
    c_ = np.c_[ss_, uu + mi, yy_ + .0016 - .0045 * sm(e_, .84, 1.)]; tg_ = np.gradient(c_, axis=0); tg_ /= np.linalg.norm(tg_, axis=1, keepdims=True); up_ = np.cross(np.array([1., 0, 0]) * np.ones_like(tg_), tg_); up_ *= np.sign(up_[:, 2:]); up_ += [.55, 0, 0]; up_ -= tg_ * np.sum(up_ * tg_, 1, keepdims=True); up_ /= np.linalg.norm(up_, axis=1, keepdims=True); sd_ = np.cross(tg_, up_)
    b_ = sum(len(x) for x in LV); an = np.arange(10) / 10 * 2 * np.pi; LV.append((c_[:, None] + sd_[:, None] * (.0033 * np.cos(an))[None, :, None] + up_[:, None] * (.0018 * np.sin(an))[None, :, None]).reshape(-1, 3)); LS.append(np.tile(np.where(np.sin(an) < -.2, .22, .0), 25))
    for a_ in range(24):
        for q in range(10): i0, i1, i2, i3 = b_ + a_ * 10 + q, b_ + a_ * 10 + (q + 1) % 10, b_ + a_ * 10 + 10 + q, b_ + a_ * 10 + 10 + (q + 1) % 10; LF += [(i0, i1, i2), (i1, i3, i2)]
LV, LF, LS = np.concatenate(LV), np.array(LF), np.concatenate(LS); LN = lib.normals(LV, LF)
if LN[2 + 12 * 10][2] < 0: LF = LF[:, ::-1]
F = np.concatenate([F, LF + len(P)]); P = np.concatenate([P, LV]); sh = np.concatenate([sh, LS])
# the sole is slimmer under the toes than under the heel
thin = lambda s: 1.02 - .22 * sm(s, -.06, .09)
P[:, 2] -= (1 - thin(P[:, 0])) * .0285 * (1 - sm(P[:, 2], .026, .060)); N = lib.normals(P, F)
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
rings = [(dn * .6 if dn > 0 else dn, h, z) for dn, h, z in rings]
for j, (dn, h, z) in enumerate(rings):
    lift = .010 * np.clip((O[:, 0] - .085) / .054, 0, 1) ** 2 * (h < .018)                    # the toe rises a touch from the floor
    q_ = O + nr * dn if dn > -.02 else O.mean(0) * [0, 1] + (O - O.mean(0) * [0, 1]) * [1 + dn / .20, 1 + dn / .062]
    V.append(np.c_[q_, h + lift * (1 - h / .018)]); Sh.append(np.full(k, z))
for j in range(len(rings) - 1):
    for i in range(k):
        a, b, e, f = j * k + i, j * k + (i + 1) % k, (j + 1) * k + i, (j + 1) * k + (i + 1) % k; Fs += [(a, b, e), (b, f, e)]
j = (len(rings) - 1) * k; V.append(V[-1].mean(0)[None]); Sh.append(np.array([.15])); Fs += [(j + i, j + (i + 1) % k, j + k) for i in range(k)]
for q_ in V: q_[:, 2] = q_[:, 2] * thin(q_[:, 0])
P2, F2, s2 = np.concatenate(V), np.array(Fs), np.concatenate(Sh); N2 = lib.normals(P2, F2)
i = 4 * k; 
if N2[i] @ np.r_[nr[0], 0] < 0: F2 = F2[:, ::-1]; N2 = -N2
F = np.concatenate([F, F2 + len(P)]); P = np.concatenate([P, P2]); N = np.concatenate([N, N2]); sh = np.concatenate([sh, s2]); print('one shoe', len(P), len(F), 'floor', P[:, 2].min())
# ---- bones: the whole shoe follows the foot, the front bends at the ball
toe = sm(P[:, 0], .034, .092); X = C0 + P[:, [0]] * A + P[:, [1]] * B + P[:, [2]] * np.array([0, 1., 0]); XN = N[:, [0]] * A + N[:, [1]] * B + N[:, [2]] * np.array([0, 1., 0])
jl, jr = [names.index(q) for q in ('LeftFoot', 'LeftToeBase')], [names.index(q) for q in ('RightFoot', 'RightToeBase')]
D = dict(np.load('out/cloth.npz')); old = D['SV']; J = {q: np.array(T[q]) for q in ('LeftFoot', 'RightFoot')}; print('mirror check', J, old[old[:, 0] < 0].min(0), old[old[:, 0] < 0].max(0)) if 'SO' not in D else 0
if np.linalg.det(np.stack([A, B, [0, 1, 0]])) < 0: F = F[:, ::-1]
if np.sum(np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]) * XN[F].mean(1)) < 0: F = F[:, ::-1]
fl = np.array([-1., 1, 1]); nn = len(X); W = np.c_[1 - toe, toe, 0 * toe, 0 * toe]; Z = np.zeros((nn, 2), int)
D.update(SO=1, SV=np.r_[X, X * fl], SN=np.r_[XN, XN * fl], ST=np.r_[F, F[:, ::-1] + nn], SJ=np.r_[np.c_[np.tile(jl, (nn, 1)), Z], np.c_[np.tile(jr, (nn, 1)), Z]], SW=np.r_[W, W], SC=np.repeat(np.r_[1 - sh, 1 - sh][:, None], 3, 1), Sw=np.zeros(2 * nn))
np.savez('out/cloth.npz', **D)
