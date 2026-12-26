"""Second generation: the body redrawn soft. Input: the fitted body (out/rest0.npz as made by fit4) and the plain human base (out/posed.npz).
Output: out/rest.npz with the same points, so clothes, weights and the exercise files keep working."""
import numpy as np, lib, mh, subdiv, scipy.sparse as sp
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from rig import about, rot
import fit1
o, T = fit1.target(); NB = 13380
D = dict(np.load('out/rest0.npz')); F0 = D['F0']; Z = D['Z'].copy(); Zr0 = D['Zr'].copy(); F2 = D['F2']; T2 = lib.tris(F2); n2 = len(Z); n1 = len(D['Y'])
_, S1 = subdiv.cc(F0, NB); _, S2 = subdiv.cc(D['F1'], n1); SA = (S2 @ S1).tocsr()
names = o['names']; W2 = D['W2']; ix = {n: i for i, n in enumerate(names)}
sm = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x) - lo) / (hi - lo), 0, 1))
g = lambda x, c, s: np.exp(-((x - c) / s) ** 2)
e = np.concatenate([F2[:, [0, 1]], F2[:, [1, 2]], F2[:, [2, 3]], F2[:, [3, 0]]]); u = np.unique(np.sort(e, 1), axis=0)
A = sp.coo_matrix((np.ones(len(u)), (u[:, 0], u[:, 1])), (n2, n2)); A = (A + A.T).tocsr(); dg = np.maximum(np.asarray(A.sum(1)).ravel(), 1); M = sp.diags(1 / dg) @ A
grp = lambda *p: np.minimum(sum(W2[:, i] for i, n in enumerate(names) if any(n.startswith(q) for q in p)), 1)
hand = grp('LeftHand', 'RightHand'); arm = np.minimum(grp('LeftArm', 'RightArm', 'LeftFore', 'RightFore') + hand, 1); head = grp('Head')
hf = D['hf']; body = (1 - sm(hand, .02, .5)) * (1 - np.clip(hf * 1.5, 0, 1)); used = np.zeros(n2, bool); used[T2.ravel()] = 1; body = body * used
def smooth(X, k, w=None, l=.5):
    for _ in range(k): X = X + l * (M @ X - X) * (1 if w is None else w[:, None] if X.ndim == 2 else w)
    return X
Q = SA @ np.load('out/posed.npz')['Q'][:NB]                      # the plain human in our pose
y = Z[:, 1]

# ---- 1. the scan's left and right halves are averaged (trunk and legs), so no side has its own dents
tk = sm(1 - arm, .55, 1) * body
N = lib.normals(Z, T2); Mi = Z * [-1, 1, 1]; Ni = N * [-1, 1, 1]
ok = used & (hand < .1); tr = cKDTree(np.c_[Mi[ok], .03 * Ni[ok]]); d, i = tr.query(np.c_[Z, .03 * N], k=4, workers=4); q = 1 / (d + .001); q /= q.sum(1, keepdims=True); i = np.where(ok)[0][i]
h = (np.einsum('nkj,nj->nk', Mi[i] - Z[:, None], N) * q).sum(1); h = np.where(abs(h) < .02, h, 0); h = smooth(h, 6)
Z = Z + N * (.5 * h * tk)[:, None]

# ---- 2. knees and shins of a human: the carved kneecap and the shin cuts give way to the plain human leg
def onto(Z, w, P, maxd=.03):                                       # pull towards the surface P along the normal
    N = lib.normals(Z, T2); NP = lib.normals(P, T2); tr = cKDTree(np.c_[P[used], .03 * NP[used]]); d, i = tr.query(np.c_[Z, .03 * N], k=4, workers=4); i = np.where(used)[0][i]
    q = 1 / (d + .001); q /= q.sum(1, keepdims=True); h = np.clip((np.einsum('nkj,nj->nk', P[i] - Z[:, None], N) * q).sum(1), -maxd, maxd); return Z + N * (smooth(h, 8) * w)[:, None]
leg = grp('LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg') * body
Z = onto(Z, leg * .45 * g(y, .585, .085), Q)

# ---- 3. the relief: bellies stay, cuts become soft valleys
S = smooth(Z, 260, body); N = lib.normals(S, T2); N = smooth(N, 6); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
d = np.sum((Z - S) * N, 1)
front = sm(N[:, 2], .1, .6); trunk = tk * sm(y, 1.0, 1.05) * (1 - sm(y, 1.5, 1.56))
wide = 14 + 0 * y                                                   # how far the edges are spread (rounds)
ds = smooth(d, 7); ds2 = smooth(d, 90)
k = 1.18 + .12 * arm - .22 * trunk * front * (1 - sm(y, 1.25, 1.32))
ribs = trunk * sm(abs(Z[:, 0]), .075, .105) * (1 - sm(y, 1.27, 1.33)) * sm(y, 1.06, 1.12)            # no comb of cuts along the ribs
low = trunk * sm(-N[:, 2], .0, .5) * (1 - sm(y, 1.18, 1.26))         # calm lower back
new = k * ds; new = new * (1 - .8 * np.maximum(ribs, .5 * low)) + .8 * np.maximum(ribs, .5 * low) * .9 * ds2
new = np.where(new < 0, -.0062 * np.tanh(-new / .0062), .013 * np.tanh(new / .013))
Z = np.where(body[:, None] > 0, S + (Z - S) * (1 - body[:, None]) + N * (new * body)[:, None], Z)
# smoothing thins round limbs a little: give the girth back
lost = np.sum((D['Z'] - Z) * N, 1); Z = Z + N * (smooth(lost, 160) * body * .85)[:, None]

# ---- 4. a real middle: the belly is a full wall, not a hollow under the ribs
x = Z[:, 0]; z = Z[:, 2]
full = trunk * front * g(y, 1.115, .085) * np.exp(-(x / .10) ** 4) * .013
side = trunk * sm(abs(N[:, 0]), .35, .8) * g(y, 1.12, .08) * .011
back = trunk * sm(-N[:, 2], .1, .6) * g(y, 1.13, .09) * .007
Z = Z + N * smooth(full + side + back, 30)[:, None]
Z = smooth(Z, 3, body)

def stats(P, y0): q = P[used & (abs(P[:, 1] - y0) < .008) & (arm < .2)]; return (np.ptp(q[:, 0]) * 100).round(1), (np.ptp(q[:, 2]) * 100).round(1)
for y0 in (1.35, 1.25, 1.15, 1.1): print('girth at', y0, 'was', stats(D['Z'], y0), 'now', stats(Z, y0))

Z = smooth(Z, 60, g(y, 1.235, .045) * sm(abs(Z[:, 0]), .062, .085) * (1 - arm) * used)      # no nick where the last rib meets the belly wall
# ---- the ankle and foot of a person inside a low shoe
low_ = (1 - sm(y, .17, .30)) * used * (1 - arm); Z = Z * (1 - low_[:, None]) + Q * low_[:, None]; Z = smooth(Z, 25, g(y, .235, .06) * (1 - arm) * used)

# ---- 5. the head: skull, brow, nose, cheeks, jaw and ears of a person, softened like a shop mannequin
src = np.load('out/posed.npz')['P'][:NB]; T0 = lib.tris(mh.body); mhW = np.load('out/posed.npz')['W'][:NB, ix['Head']]
fv = np.where(mhW > .5)[0]; ph = src[fv]; P1, G1 = subdiv.cc(mh.body, NB)[::-1]; s1 = P1 @ src; hw1 = P1 @ mhW; HT = lib.tris(G1); HT = HT[(hw1[HT] > .35).all(1)]
top = src[:, 1].max(); front_ = np.percentile(ph[:, 2], 99.5)
jawy = src[fv][(ph[:, 2] > ph[:, 2].max() - .06)][:, 1].min()
CH, TP = 1.578, T['top'] - .004; kk = (TP - CH) / (top - jawy)
old = D['Z'][hf > .9]; zc = (old[:, 2].max() + old[:, 2].min()) / 2; mid = np.array([0, jawy, (ph[:, 2].max() - .018 + ph[:, 2].min()) / 2])
Hs = (s1 - mid) * [kk * 1.04, kk, kk * 1.02] + [0, CH, zc + .002]
np.savez('out/head_src.npz', V=Hs, T=HT)
cen = np.array([0, 1.675, zc])
hv = np.where(hf > .02)[0]; dr = Z[hv] - cen; dr /= np.linalg.norm(dr, axis=1, keepdims=True)
tri = Hs[HT] - cen; a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
# outermost hit of a ray grid over the sphere, then a soft blur
GT, GP = 256, 512; th = (np.arange(GT) + .5) / GT * np.pi; pp = (np.arange(GP) + .5) / GP * 2 * np.pi
R = np.zeros((GT, GP)); m = 9
for i_ in range(m + 1):
    for j_ in range(m + 1 - i_):
        w = np.array([1 - (i_ + j_) / m, i_ / m, j_ / m]); p = a * w[0] + b * w[1] + c * w[2]; r = np.linalg.norm(p, axis=1); ti = np.clip((np.arccos(np.clip(p[:, 1] / r, -1, 1)) / np.pi * GT).astype(int), 0, GT - 1); pi = (np.arctan2(p[:, 0], p[:, 2]) % (2 * np.pi) / (2 * np.pi) * GP).astype(int) % GP; np.maximum.at(R, (ti, pi), r)
from scipy.ndimage import gaussian_filter, distance_transform_edt, grey_closing
idx = distance_transform_edt(R <= 0, return_distances=False, return_indices=True); R = R[idx[0], idx[1]]; R = (R + R[:, ::-1]) / 2
def blur(R, s): X = np.concatenate([R[:, -80:], R, R[:, :80]], 1); return gaussian_filter(X, (s, s * 1.0), mode='nearest')[:, 80:-80]
soft = blur(grey_closing(R, (13, 13), mode='wrap'), 7.5); fine = blur(R, 2.2); pg, tg = np.meshgrid(pp, th)
pa = np.minimum(pg, 2 * np.pi - pg); ear = np.exp(-((pa - 1.66) / .36) ** 4 - ((tg - 1.60) / .30) ** 4); nose = np.exp(-(pa / .20) ** 4 - ((tg - 1.62) / .22) ** 4)
mouth = sm(tg, 1.70, 1.86) * (1 - sm(pa, .9, 1.4)); soft = soft * (1 - mouth) + blur(soft, 16) * mouth
RR = soft * (1 - ear) + fine * ear; RR = RR * (1 - .5 * nose) + blur(R, 6.5) * .5 * nose
from scipy.interpolate import RegularGridInterpolator as RG
f = RG((np.r_[0, th, np.pi], np.r_[pp[0] - 2 * np.pi / GP, pp, pp[-1] + 2 * np.pi / GP]), np.pad(np.pad(RR, ((0, 0), (1, 1)), mode='wrap'), ((1, 1), (0, 0)), mode='edge'))
# spread the head's points evenly for a round grid first, then put them on the new surface
for _ in range(30):
    full_ = Z.copy(); full_[hv] = cen + dr * .1; dr = dr + .5 * (np.clip((hf[hv] - .5) * 2, 0, 1)[:, None]) * ((M[hv] @ full_ - cen) / .1 - dr) * (hf[hv] > .9)[:, None]; dr /= np.linalg.norm(dr, axis=1, keepdims=True)
r = f(np.c_[np.arccos(np.clip(dr[:, 1], -1, 1)), np.arctan2(dr[:, 0], dr[:, 2]) % (2 * np.pi)]); t = sm(hf[hv], .02, .98)[:, None]
Z[hv] = Z[hv] * (1 - t) + (cen + dr * r[:, None]) * t
nk = np.clip(1 - abs(hf - .5) * 1.0, 0, 1) * 0 + g(y, 1.575, .035) * (1 - arm) * used * (1 - sm(hf, .3, .9)); Z = smooth(Z, 160, nk)
Z = smooth(Z, 5, np.clip(hf, 0, 1) * used)

# ---- the same body with the arms lifted, as the exercise skin needs it
des = lambda S: sum(W2[:, ix[n]] for n in names if n.startswith(S + 'Hand') or n in (S + 'Arm', S + 'ForeArm'))
ang = float(D['ang']) * (des('Left') - des('Right')); Zr = Zr0 + rot(about(np.array([0, 0, 1.]), ang), Z - D['Z'])
D.update(Z=Z, Zr=Zr, Y=Z[:n1], Yr=Zr[:n1]); np.savez('out/rest.npz', **D)
if __name__ == '__main__':
    lib.render('/tmp/h/s1.jpg', [(D['Z'], T2)], cam=(0, 40, 90, 180), W=520, H=900, z=1.35, look=(0, .95, 0))
    lib.render('/tmp/h/s2.jpg', [(Z, T2)], cam=(0, 40, 90, 140), W=520, H=520, z=5, look=(0, 1.62, 0))
