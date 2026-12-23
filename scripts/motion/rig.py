"""Read, pose and write the app's exercise files (assets/3d/*.bbh = glTF JSON; buffer 0 = movement + equipment,
buffer 1 = the shared character). Quaternions are x, y, z, w as in glTF. World space: y up, the character faces +z, his left is +x."""
import base64
import json

import numpy as np


# ---- quaternions (arrays of any leading shape)
def mul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0)
    bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
                     aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


def inv(q):
    return np.asarray(q, float) * [-1, -1, -1, 1]


def rot(q, v):
    q, v = np.asarray(q, float), np.asarray(v, float)
    sh = np.broadcast_shapes(q.shape[:-1], v.shape[:-1])
    q, v = np.broadcast_to(q, sh + (4,)), np.broadcast_to(v, sh + (3,))
    t = 2 * np.cross(q[..., :3], v)
    return v + q[..., 3:] * t + np.cross(q[..., :3], t)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def about(axis, ang):
    ang = np.asarray(ang, float)[..., None] / 2
    return np.concatenate([np.broadcast_to(unit(np.asarray(axis, float)), ang.shape[:-1] + (3,)) * np.sin(ang), np.cos(ang)], -1)


def between(a, b):
    """shortest rotation taking direction a to direction b"""
    a, b = np.broadcast_arrays(unit(np.asarray(a, float)), unit(np.asarray(b, float)))
    return unit(np.concatenate([np.cross(a, b), 1 + np.sum(a * b, -1, keepdims=True)], -1))


def frm(m):
    """rotation matrices (n,3,3) to quaternions"""
    out = []
    for r in np.asarray(m):
        k = np.array([[r[0, 0] - r[1, 1] - r[2, 2], 0, 0, 0], [r[0, 1] + r[1, 0], r[1, 1] - r[0, 0] - r[2, 2], 0, 0],
                      [r[0, 2] + r[2, 0], r[1, 2] + r[2, 1], r[2, 2] - r[0, 0] - r[1, 1], 0],
                      [r[2, 1] - r[1, 2], r[0, 2] - r[2, 0], r[1, 0] - r[0, 1], np.trace(r)]]) / 3
        out.append(np.linalg.eigh(k)[1][:, -1])
    return smooth_sign(np.array(out))


def smooth_sign(q):
    q = np.array(q, float)
    for i in range(1, len(q)):
        if np.dot(q[i], q[i - 1]) < 0:
            q[i] = -q[i]
    return q


def nlerp(a, b, t):
    b = np.where(np.sum(a * b, -1, keepdims=True) < 0, -b, b)
    return unit(a + (b - a) * np.asarray(t, float)[..., None])


def step_deg(q):
    """turn from each frame to the next, last to first included at index 0"""
    return np.degrees(2 * np.arccos(np.clip(np.abs(np.sum(q * np.roll(q, 1, 0), -1)), 0, 1)))


# ---- files
class Ex:
    def __init__(self, path):
        self.path = path
        self.g = g = json.load(open(path))
        self.raw = base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1])
        self.N = g['nodes']
        self.id = {n.get('name'): i for i, n in enumerate(self.N)}
        self.parent = {c: i for i, n in enumerate(self.N) for c in n.get('children', [])}
        a = g['animations'][0]
        self.q, self.p, self.k, self.t = {}, {}, {}, None          # turns, places, sizes (cables and ropes stretch)
        for c in a['channels']:
            s = a['samplers'][c['sampler']]
            t = self.acc(s['input'])[:, 0]
            if self.t is None or len(t) > len(self.t):
                self.t = t
        self.n = len(self.t)
        for c in a['channels']:
            s, name, path_ = a['samplers'][c['sampler']], self.N[c['target']['node']]['name'], c['target']['path']
            self.id[name] = c['target']['node']              # a cable has a bone and a mesh with the same name: the bone is the one that moves
            v = self.acc(s['output'])
            if len(v) != self.n:
                assert np.allclose(v, v[0], atol=1e-3), (path, name)
                v = np.repeat(v[:1], self.n, 0)
            {'rotation': self.q, 'translation': self.p, 'scale': self.k}[path_][name] = np.array(v, float)

    def acc(self, i):
        a = self.g['accessors'][i]
        b = self.g['bufferViews'][a['bufferView']]
        n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        o = b.get('byteOffset', 0) + a.get('byteOffset', 0)
        assert b['buffer'] == 0 and a['componentType'] == 5126
        return np.frombuffer(self.raw, '<f4', a['count'] * n, o).reshape(a['count'], n)

    def resize(self, n, dt):
        """start a new movement of n frames from the first frame of this one"""
        self.n, self.t = n, dt * (1 + np.arange(n))
        for d in (self.q, self.p, self.k):
            for k in d:
                d[k] = np.repeat(d[k][:1], n, 0)

    def world(self, name):
        """world position and rotation of a node on every frame"""
        i, chain = self.id[name], []
        while i is not None:
            chain.append(i)
            i = self.parent.get(i)
        P, Q, S = np.zeros((self.n, 3)), np.tile([0., 0, 0, 1], (self.n, 1)), 1.0
        for i in reversed(chain):
            nd = self.N[i]
            nm = nd.get('name')
            P = P + rot(Q, S * self.p.get(nm, np.tile(nd.get('translation', [0, 0, 0]), (self.n, 1))))
            Q = mul(Q, self.q.get(nm, np.tile(nd.get('rotation', [0, 0, 0, 1]), (self.n, 1))))
            S *= nd.get('scale', [1])[0]
        return P, unit(Q)

    def set_world_rot(self, name, Q):
        self.q[name] = unit(mul(inv(self.world(self.N[self.parent[self.id[name]]]['name'])[1]), Q))

    def set_world_pos(self, name, P):
        par = self.N[self.parent[self.id[name]]]['name']
        a, q = self.world(par)
        s, i = 1.0, self.id[par]
        while i is not None:
            s *= self.N[i].get('scale', [1])[0]
            i = self.parent.get(i)
        self.p[name] = rot(inv(q), P - a) / s

    def save(self, path=None, name=None):
        g = self.g
        a = g['animations'][0]
        if name:
            a['name'] = name
        blobs = {}
        def add(v, typ):
            v = np.asarray(v, '<f4')
            g['bufferViews'].append({'buffer': 0, 'blob': v.tobytes()})
            acc = {'bufferView': len(g['bufferViews']) - 1, 'componentType': 5126, 'count': len(v), 'type': typ}
            if typ == 'SCALAR':
                acc['min'], acc['max'] = [float(v.min())], [float(v.max())]
            g['accessors'].append(acc)
            return len(g['accessors']) - 1
        full = add(self.t[:, None], 'SCALAR')
        ends = add(self.t[[0, -1]][:, None], 'SCALAR')
        ch, sm = [], []
        for path_, d, typ in (('rotation', self.q, 'VEC4'), ('translation', self.p, 'VEC3'), ('scale', self.k, 'VEC3')):
            for nm, v in d.items():
                v = smooth_sign(v) if typ == 'VEC4' else v
                still = np.ptp(v, 0).max() < 1e-5
                sm.append({'input': ends if still else full, 'output': add(v[[0, -1]] if still else v, typ), 'interpolation': 'STEP' if still else 'LINEAR'})
                ch.append({'sampler': len(sm) - 1, 'target': {'node': self.id[nm], 'path': path_}})
        a['channels'], a['samplers'] = ch, sm
        # keep only what is still used, and pack buffer 0 again
        used, views = {}, {}
        def acc_i(i):
            return used.setdefault(i, len(used))
        for m in g['meshes']:
            for p in m['primitives']:
                p['attributes'] = {k: acc_i(v) for k, v in p['attributes'].items()}
                if 'indices' in p:
                    p['indices'] = acc_i(p['indices'])
                assert not p.get('targets')
        for s in g.get('skins', []):
            if 'inverseBindMatrices' in s:
                s['inverseBindMatrices'] = acc_i(s['inverseBindMatrices'])
        for s in sm:
            s['input'], s['output'] = acc_i(s['input']), acc_i(s['output'])
        g['accessors'] = [g['accessors'][i] for i in used]
        def view_i(i):
            return views.setdefault(i, len(views))
        for x in g['accessors']:
            if 'bufferView' in x:
                x['bufferView'] = view_i(x['bufferView'])
        for m in g['meshes']:
            for p in m['primitives']:
                e = p.get('extensions', {}).get('KHR_draco_mesh_compression')
                if e:
                    e['bufferView'] = view_i(e['bufferView'])
        for im in g.get('images', []):
            if 'bufferView' in im:
                im['bufferView'] = view_i(im['bufferView'])
        out, nv = b'', []
        for i in views:
            b = dict(g['bufferViews'][i])
            if b['buffer'] == 0:
                data = b.pop('blob', None)
                if data is None:
                    o = b.get('byteOffset', 0)
                    data = self.raw[o:o + b['byteLength']]
                out += b'\0' * (-len(out) % 4)
                b['byteOffset'], b['byteLength'] = len(out), len(data)
                out += data
            nv.append(b)
        g['bufferViews'] = nv
        g['buffers'][0] = {'byteLength': len(out), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(out).decode()}
        json.dump(g, open(path or self.path, 'w'), separators=(',', ':'), ensure_ascii=False)


# ---- arms and legs
def hinge_of(ex, a, b, c):
    """the bend axis of a joint in the upper bone's own space, read on the frames where it is well bent.
    Returns the axis and, per frame, whether the file bends the joint the right way round."""
    A, qa = ex.world(a)
    B, _ = ex.world(b)
    C, _ = ex.world(c)
    n = np.cross(A - B, C - B) / (np.linalg.norm(A - B, axis=1) * np.linalg.norm(C - B, axis=1))[:, None]
    s = np.linalg.norm(n, axis=1)
    return rot(inv(qa), unit(n)), s


HINGE = {'Left': np.array([-0.66, 0, 0.7513]), 'Right': np.array([-0.69, 0, -0.7238])}   # elbow axis in upper-arm space, same in every file


def twist_y(q):
    """the part of a rotation that turns about the bone's own length, in radians"""
    a = 2 * np.arctan2(q[..., 1], q[..., 3])
    return (a + np.pi) % (2 * np.pi) - np.pi


class Arm:
    """One arm written the way an elbow works: shoulder, elbow and wrist points, the bend axis, and how far the forearm and hand are turned."""

    def __init__(self, ex, side):
        self.ex, self.s = ex, side
        self.S, self.qa = ex.world(side + 'Arm')
        self.E, self.qf = ex.world(side + 'ForeArm')
        self.H, self.qh = ex.world(side + 'Hand')
        self.l1 = np.linalg.norm(self.E - self.S, axis=1).mean()
        self.l2 = np.linalg.norm(self.H - self.E, axis=1).mean()
        self.bindF = np.array(ex.N[ex.id[side + 'ForeArm']].get('rotation', [0, 0, 0, 1]), float)
        self.bindH = np.array(ex.N[ex.id[side + 'Hand']].get('rotation', [0, 0, 0, 1]), float)
        self.hinge = unit(HINGE[side])
        self.mid = np.radians(-28 if side == 'Left' else 28)   # palm half way between fully up and fully down
        c = np.cross(self.S - self.E, self.H - self.E) / (self.l1 * self.l2)
        self.sin = np.linalg.norm(c, axis=1)
        self.n = rot(self.qa, self.hinge)              # bend axis of every frame (the files keep it on the elbow hinge)
        self.sign = np.sign(np.sum(c * self.n, -1))
        f0 = self.fore0(self.E, self.H, self.n)
        self.phi = twist_y(mul(inv(f0), self.qf))
        self.tau = twist_y(mul(inv(self.bindH), mul(inv(f0), self.qh)))

    @staticmethod
    def frame(y, n, hinge):
        """rotation that puts the bone's length on y and its hinge axis on n"""
        y = unit(y)
        z = unit(n - y * np.sum(n * y, -1, keepdims=True))
        h = unit(np.broadcast_to(hinge - np.array([0, 1, 0]) * hinge[1], y.shape))
        q = between(np.array([0., 1, 0]), y)
        h1 = rot(q, h)
        a = np.arctan2(np.sum(np.cross(h1, z) * y, -1), np.sum(h1 * z, -1))
        return unit(mul(about(y, a), q))

    def fore0(self, E, H, n):
        return self.frame(H - E, n, rot(inv(self.bindF), self.hinge))

    def in_range(self, tau):
        """the same hand turn, counted from the middle of what a wrist can do"""
        return (tau - self.mid + np.pi) % (2 * np.pi) - np.pi + self.mid

    def elbow(self, H, n):
        d = np.linalg.norm(H - self.S, axis=1, keepdims=True)
        u = (H - self.S) / d
        n = unit(n - u * np.sum(n * u, -1, keepdims=True))
        d = np.minimum(d, (self.l1 + self.l2) * 0.9999)
        a = (self.l1 ** 2 - self.l2 ** 2 + d ** 2) / (2 * d)
        return self.S + u * a + np.cross(n, u) * np.sqrt(np.maximum(self.l1 ** 2 - a ** 2, 0))

    def set(self, n, H=None, qh=None):
        """pose the arm: wrist at H, hand turned qh, elbow on the side given by the bend axis n"""
        ex, s = self.ex, self.s
        H = self.H if H is None else H
        qh = self.qh if qh is None else unit(qh)
        E = self.elbow(H, n)
        f0 = self.fore0(E, H, n)
        tau = np.unwrap(twist_y(mul(inv(self.bindH), mul(inv(f0), qh))))
        tau -= 2 * np.pi * np.round((np.median(tau) - self.mid) / (2 * np.pi))
        ex.set_world_rot(s + 'Arm', self.frame(E - self.S, n, self.hinge))
        ex.set_world_rot(s + 'ForeArm', mul(f0, about([0, 1, 0], 0.56 * tau)))   # the forearm carries a bit over half of the hand's turn
        ex.set_world_rot(s + 'Hand', qh)
        return E, tau


def ring(v, sigma):
    """blur over time on a loop"""
    if sigma <= 0:
        return v
    k = np.arange(-int(4 * sigma) - 1, int(4 * sigma) + 2)
    w = np.exp(-k ** 2 / (2 * sigma ** 2))
    return sum(wi * np.roll(v, int(i), 0) for wi, i in zip(w / w.sum(), k))


def ring_q(q, sigma):
    """blur rotations on a loop, going the short way round"""
    q = smooth_sign(q)
    if np.dot(q[0], q[-1]) < 0:                        # a loop that ends on the opposite sign: blur each frame against its neighbours
        k = np.arange(-int(4 * sigma) - 1, int(4 * sigma) + 2)
        out = []
        for i in range(len(q)):
            nb = q[(i + k) % len(q)]
            nb = smooth_sign(nb)
            out.append((np.exp(-k ** 2 / (2 * sigma ** 2))[:, None] * nb).sum(0))
        return smooth_sign(unit(np.array(out)))
    return unit(ring(q, sigma))


def steady_q(q, near=35, start=False):
    """a hand that never lets go: keep the orientation most frames agree on and glide over the frames that flipped away from it"""
    ang = np.degrees(2 * np.arccos(np.clip(np.abs(q @ q.T), 0, 1)))
    good = np.where(ang[0 if start else np.argmax((ang < near).sum(1))] < near)[0]
    out, n = np.array(q), len(q)
    for i in range(n):
        if i in good:
            continue
        a = max([g for g in good if g < i], default=good[-1] - n)
        b = min([g for g in good if g > i], default=good[0] + n)
        out[i] = nlerp(q[a % n], q[b % n], np.array((i - a) / (b - a)))
    return smooth_sign(out), n - len(good)
