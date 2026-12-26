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
Z = onto(Z, leg * .12 * g(y, .585, .085), Q)

# ---- 3. the relief: the carved muscles and the lines between them stay, only evened out
S = smooth(Z, 260, body); N = lib.normals(S, T2); N = smooth(N, 6); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
d = np.sum((Z - S) * N, 1)
front = sm(N[:, 2], .1, .6); trunk = tk * sm(y, 1.0, 1.05) * (1 - sm(y, 1.5, 1.56))
wide = 14 + 0 * y                                                   # how far the edges are spread (rounds)
ds = smooth(d, 1); ds2 = smooth(d, 90)
k = 1.12 + .08 * arm
ribs = trunk * sm(abs(Z[:, 0]), .075, .105) * (1 - sm(y, 1.27, 1.33)) * sm(y, 1.06, 1.12)            # no comb of cuts along the ribs
low = trunk * sm(-N[:, 2], .0, .5) * (1 - sm(y, 1.18, 1.26))         # calm lower back
new = k * ds; new = new * (1 - .8 * np.maximum(.15 * ribs, .1 * low)) + .8 * np.maximum(.15 * ribs, .1 * low) * .9 * ds2
new = np.where(new < 0, -.013 * np.tanh(-new / .013), .013 * np.tanh(new / .013))
Z = np.where(body[:, None] > 0, S + (Z - S) * (1 - body[:, None]) + N * (new * body)[:, None], Z)
# smoothing thins round limbs a little: give the girth back
lost = np.sum((D['Z'] - Z) * N, 1); Z = Z + N * (smooth(lost, 160) * body * .85)[:, None]

# ---- 4. a real middle: the belly is a full wall, not a hollow under the ribs
x = Z[:, 0]; z = Z[:, 2]
full = trunk * front * g(y, 1.115, .085) * np.exp(-(x / .10) ** 4) * .013
side = trunk * sm(abs(N[:, 0]), .35, .8) * g(y, 1.12, .08) * .006
back = trunk * sm(-N[:, 2], .1, .6) * g(y, 1.13, .09) * .007
Z = Z + N * smooth(full + side + back, 30)[:, None]
Z = smooth(Z, 1, body)

def stats(P, y0): q = P[used & (abs(P[:, 1] - y0) < .008) & (arm < .2)]; return (np.ptp(q[:, 0]) * 100).round(1), (np.ptp(q[:, 2]) * 100).round(1)
for y0 in (1.35, 1.25, 1.15, 1.1): print('girth at', y0, 'was', stats(D['Z'], y0), 'now', stats(Z, y0))

# ---- the ankle of a person: a straight Achilles line that runs down into the heel, ankle bones on both sides, the heel low inside the shoe
low_ = (1 - sm(y, .17, .30)) * used * (1 - arm); Z = Z * (1 - low_[:, None]) + Q * low_[:, None]
from scipy.interpolate import PchipInterpolator as Curve
Yk = [.04, .07, .10, .13, .16, .19, .22, .25, .28]                   # heights; back line (Achilles down to the heel), front line, half width, middle
bk = Curve(Yk, [-.124, -.122, -.117, -.109, -.103, -.102, -.106, -.114, -.128]); fr = Curve(Yk, [.045, .040, .026, .004, -.009, -.015, -.024, -.034, -.041])
hw = Curve(Yk, [.032, .032, .032, .031, .0295, .0285, .0300, .0340, .0390]); mx = Curve(Yk, [.1725, .1725, .1725, .1725, .172, .171, .1695, .1645, .1610])
for sg in (1, -1):
    v_ = np.where(used & (Z[:, 0] * sg > 0) & (Z[:, 1] < .275) & (arm < .5))[0]; X = Z[v_]; yy = np.clip(X[:, 1], .04, .28); zc_, hd = (bk(yy) + fr(yy)) / 2, (fr(yy) - bk(yy)) / 2
    a_, b_ = (X[:, 0] * sg - mx(yy)) / hw(yy), (X[:, 2] - zc_) / hd; f_ = np.arctan2(b_, a_); ca, sb = np.cos(f_), np.sin(f_)
    wide_ = hw(yy) * (1 - .30 * np.clip(-sb, 0, 1) ** 2 - .12 * np.clip(sb, 0, 1) ** 2)
    bump = .0042 * np.exp(-((yy - np.where(ca > 0, .150, .160)) / .013) ** 2 - ((sb + np.where(ca > 0, .12, -.10)) / .38) ** 2)      # ankle bones: the outer one lower and further back
    G_ = np.c_[sg * (mx(yy) + ca * wide_ + np.sign(ca) * bump), X[:, 1], zc_ + sb * hd]; t_ = (1 - sm(yy, .20, .272))[:, None]; Z[v_] = X * (1 - t_) + G_ * t_
Z = smooth(Z, 12, g(y, .225, .05) * (1 - arm) * used); Z = smooth(Z, 3, (y < .22) * (1 - arm) * used)

# ---- 5. the head: the smooth blank face of the approved character, both halves alike, one clean line down to the neck
hv = np.where((hf > .02) & used)[0]; tr = cKDTree(Z[hv]); d_, i_ = tr.query(Z[hv] * [-1, 1, 1], k=4); q_ = 1 / (d_ + .0005); q_ /= q_.sum(1, keepdims=True)
Nh = lib.normals(Z, T2)[hv]; mir = np.einsum('nk,nkj->nj', q_, Z[hv][i_]) * [-1, 1, 1]
Z[hv] += Nh * (.5 * np.clip(np.sum((mir - Z[hv]) * Nh, 1), -.006, .006) * sm(hf[hv], .3, .8))[:, None]
Z = smooth(Z, 14, np.clip(hf, 0, 1) * used)

# ---- the same body with the arms lifted, as the exercise skin needs it
des = lambda S: sum(W2[:, ix[n]] for n in names if n.startswith(S + 'Hand') or n in (S + 'Arm', S + 'ForeArm'))
ang = float(D['ang']) * (des('Left') - des('Right')); Zr = Zr0 + rot(about(np.array([0, 0, 1.]), ang), Z - D['Z'])
D.update(Zo=D['Z'], Z=Z, Zr=Zr, Y=Z[:n1], Yr=Zr[:n1]); np.savez('out/rest.npz', **D)
if __name__ == '__main__':
    lib.render('/tmp/h/s1.jpg', [(D['Z'], T2)], cam=(0, 40, 90, 180), W=520, H=900, z=1.35, look=(0, .95, 0))
    lib.render('/tmp/h/s2.jpg', [(Z, T2)], cam=(0, 40, 90, 140), W=520, H=520, z=5, look=(0, 1.62, 0))
