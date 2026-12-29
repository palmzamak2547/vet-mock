"""Divide the one bone surface of the Visible dog into its bones.

The source file (Visible dog, Ajou University) carries the whole skeleton as a single surface: joints are closed, so
no bone can be picked, named or shown alone. This finds where one bone ends and the next begins:

1. seeds.py marks, for each bone, faces that surely belong to it (read from cross sections of the model),
2. every other face goes to the bone it is nearest to along the surface, where a step over a concave edge (the
   groove of a joint) costs up to thirty times more,
3. a majority vote settles the borders, and a scrap that hangs on another bone goes to that bone,
4. each border is drawn as a smooth line across the faces it passes, which are cut along it.

The surface keeps its shape: a cut face lies where it lay, in pieces. Where the source has a joint closed (the end of the
fibula, the hip, a rib) the border is a judgement and stays marked for a look by the faculty.

    python3 -I scripts/atlas-bones/divide.py <detail.glb with a "bones" mesh> <out.json>

Needs numpy and scipy. The glb it was run on is public/atlas/canine-visible-ajou-detail-f6d63d2d1614.glb of 5.412.0
(git show); pack.mjs writes the models from the result.
"""
import base64
import json
import os
import struct
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def load(path, wanted):
    """Positions in the model's own units and faces of one named mesh."""
    data = open(path, 'rb').read()
    size = struct.unpack('<I', data[12:16])[0]
    doc, body = json.loads(data[20:20 + size]), data[28 + size:]

    def read(at):
        a = doc['accessors'][at]
        v = doc['bufferViews'][a['bufferView']]
        kind, wide = TYPES[a['componentType']], WIDTH[a['type']]
        row = wide * kind().itemsize
        step = v.get('byteStride', 0) or row
        raw = np.frombuffer(body, np.uint8, count=step * (a['count'] - 1) + row, offset=v.get('byteOffset', 0) + a.get('byteOffset', 0))
        out = np.lib.stride_tricks.as_strided(raw, (a['count'], row), (step, 1)).copy().view(kind).reshape(a['count'], wide)
        return out.astype(np.float64) / np.iinfo(kind).max if a.get('normalized') else out

    node = next(n for n in doc['nodes'] if n.get('name') == wanted)
    mesh = doc['meshes'][node['mesh']]['primitives'][0]
    points = read(mesh['attributes']['POSITION']) * np.array(node.get('scale', [1, 1, 1])) + np.array(node.get('translation', [0, 0, 0]))
    return points, read(mesh['indices']).reshape(-1, 3).astype(np.int64)


P, F = load(sys.argv[1], 'bones')
# The file keeps a vertex once for each normal; the surface needs it once.
grid, inverse = np.unique(np.round(P * 32767).astype(np.int64), axis=0, return_inverse=True)
F = inverse.reshape(-1)[F]
P = grid / 32767
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
nF = len(F)
C = P[F].mean(1)
X, Y, Z = C.T  # x runs from nose to tail, y up, z to the animal's left

edges = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
owner = np.tile(np.arange(nF), 3)
key = edges[:, 0] * len(P) + edges[:, 1]
order = np.argsort(key, kind='stable')
same = key[order][1:] == key[order][:-1]
a, b = owner[order][:-1][same], owner[order][1:][same]
normal = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
area = np.linalg.norm(normal, axis=1) / 2
normal /= 2 * area[:, None] + 1e-15
step = C[b] - C[a]
dist = np.linalg.norm(step, axis=1)
concave = np.einsum('ij,ij->i', normal[a], step) > 1e-9
angle = np.arccos(np.clip(np.einsum('ij,ij->i', normal[a], normal[b]), -1, 1))


def pieces(mask):
    """The connected pieces of some faces, as arrays of face numbers."""
    f = np.where(mask)[0]
    at = np.full(nF, -1)
    at[f] = np.arange(len(f))
    k = (at[a] >= 0) & (at[b] >= 0)
    n, label = connected_components(coo_matrix((np.ones(k.sum()), (at[a[k]], at[b[k]])), (len(f),) * 2), False)
    return [f[label == i] for i in range(n)]


# Loose surfaces of the source, largest first: 0 is the trunk with the hind legs, 1 the right foreleg, 2 the left one.
surfaces = sorted(pieces(np.ones(nF, bool)), key=lambda f: (-len(f), f[0]))
part = np.empty(nF, int)
for number, faces in enumerate(surfaces):
    part[faces] = number

seed = np.full(nF, -1)
names = []


def put(name, mask):
    """Faces that surely belong to a bone. The first claim stands."""
    if name not in names:
        names.append(name)
    seed[mask & (seed < 0)] = names.index(name)


def along(points, reach, dims=(0, 1), mask=None):
    """Faces within `reach` of a line of points, seen from the side unless `dims` says otherwise."""
    points = np.array(points, float)
    q = C[:, dims]
    best = np.full(nF, 9.0)
    if len(points) == 1:
        return np.linalg.norm(q - points[0], axis=1) < reach
    for p0, p1 in zip(points[:-1], points[1:]):
        t = np.clip(((q - p0) @ (p1 - p0)) / ((p1 - p0) @ (p1 - p0)), 0, 1)
        best = np.minimum(best, np.linalg.norm(q - (p0 + t[:, None] * (p1 - p0)), axis=1))
    return best < reach


here = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(here, 'seeds.py')).read(), 'seeds.py', 'exec'))

# Nearest seed along the surface. One start node for each bone leads to its seeds and nowhere back.
cost = dist * (1 + 30 * concave * np.maximum(0, angle - 0.15)) + 1e-9
sown = np.where(seed >= 0)[0]
total = nF + len(names)
graph = coo_matrix((np.r_[cost, cost, np.full(len(sown), 1e-9)], (np.r_[a, b, nF + seed[sown]], np.r_[b, a, sown])), (total, total)).tocsr()
reach, _, source = dijkstra(graph, True, np.arange(nF, total), return_predecessors=True, min_only=True)
bone = source[:nF] - nF
bone[~np.isfinite(reach[:nF])] = -1

for _ in range(6):
    votes = coo_matrix((np.r_[np.ones(2 * len(a)), np.full(nF, 0.6)], (np.r_[a, b, np.arange(nF)], np.r_[bone[b], bone[a], bone] + 1)), (nF, len(names) + 1)).toarray()
    votes[:, 0] = 0
    after = votes.argmax(1) - 1
    after[bone < 0] = -1
    after[seed >= 0] = seed[seed >= 0]
    bone = after

# A small piece of a bone that is joined to another bone only is a slip of the border.
for i in range(len(names)):
    own = sorted(pieces(bone == i), key=lambda f: -area[f].sum())
    for scrap in own[1:]:
        if area[scrap].sum() > 0.15 * area[own[0]].sum():
            continue
        inside = np.zeros(nF, bool)
        inside[scrap] = True
        touch = np.r_[bone[b[inside[a] & ~inside[b]]], bone[a[inside[b] & ~inside[a]]]]
        touch = touch[touch >= 0]
        if len(touch):
            bone[scrap] = np.bincount(touch).argmax()

# Loose surfaces no seed lies on: the hyoid under the skull, canals inside the jaws, crumbs of a few faces.
for faces in surfaces:
    if (bone[faces] >= 0).any():
        continue
    c, room = C[faces].mean(0), C[faces].max(0) - C[faces].min(0)
    if -0.66 < c[0] < -0.53 and c[1] < 0.36:
        put('hyoid', np.zeros(nF, bool))
        bone[faces] = names.index('hyoid')
    elif len(faces) >= 60 and c[0] < -0.8 and room.min() > 0.005:
        bone[faces] = names.index('mandible' if c[1] < 0.33 else 'skull')
loose, known = np.where(bone < 0)[0], np.where(bone >= 0)[0]
bone[loose] = bone[known[cKDTree(C[known]).query(C[loose])[1]]]

# Until here a border runs along the edges of faces, in teeth. How far each point belongs to each bone, spread like
# heat over about `width` of the surface, falls evenly from one bone to the next; the border is where two bones are
# equal. A point keeps its own bone by the area it stands for, so a dense bone cannot flow over a coarse neighbour.
def spread(width, rounds):
    nP = len(P)
    corners = coo_matrix((np.repeat(area, 3), (F.ravel(), np.repeat(bone, 3))), (nP, len(names))).toarray().astype(np.float32)
    own = corners.sum(1, keepdims=True) / 3
    share = start = corners / (own * 3 + 1e-20)
    links = np.unique(edges, axis=0)
    flow = np.full(2 * len(links), 0.6 * width ** 2, np.float32)
    web = coo_matrix((flow, (np.r_[links[:, 0], links[:, 1]], np.r_[links[:, 1], links[:, 0]])), (nP, nP)).tocsr()
    all_in = own + np.asarray(web.sum(1)) + 1e-20
    for _ in range(rounds):
        share = (own * start + web @ share) / all_in
    return share


share = spread(0.005, 60)
whose = share.argmax(1)
mids, at = [], {}


def cut(u, v):
    """The point between u and v where the border passes, one for each edge."""
    u, v = min(u, v), max(u, v)
    if (u, v) not in at:
        here, there = whose[u], whose[v]
        mine, theirs = share[u, here] - share[u, there], share[v, there] - share[v, here]
        at[u, v] = len(P) + len(mids)
        mids.append((u, v, float(np.clip(mine / (mine + theirs + 1e-12), 0.05, 0.95))))
    return at[u, v]


faces, bones = [], []
owners = whose[F]
whole = (owners[:, 0] == owners[:, 1]) & (owners[:, 1] == owners[:, 2])
for (i, j, k), (m, n, o) in zip(F[~whole].tolist(), owners[~whole].tolist()):
    if len({m, n, o}) == 3:
        x, y, z = cut(i, j), cut(j, k), cut(k, i)
        faces += [(i, x, z), (j, y, x), (k, z, y), (x, y, z)]
        bones += [m, n, o, m]
        continue
    while n != o:  # turn the face until its first corner is the one alone
        i, j, k, m, n, o = j, k, i, n, o, m
    x, z = cut(i, j), cut(k, i)
    faces += [(i, x, z), (x, j, k), (x, k, z)]
    bones += [m, n, n]
before = np.bincount(bone, area, len(names))
F = np.concatenate([F[whole], np.array(faces)])
bone = np.concatenate([owners[whole][:, 0], np.array(bones)])
u, v, t = (np.array(row) for row in zip(*mids))
P = np.concatenate([P, P[u] + (P[v] - P[u]) * t[:, None]])
after = np.bincount(bone, np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) / 2, len(names))
moved = np.abs(after / before - 1)
print(len(mids), 'points on the borders; area moved most:', *(f'{names[i]} {after[i] / before[i] - 1:+.0%}' for i in np.argsort(-moved)[:6]))

count = np.bincount(bone, minlength=len(names))
print(len(names), 'bones,', len(F), 'faces,', len(loose), 'in crumbs;', 'fewest:', min(zip(count, names)))
json.dump({
    'names': names,
    'points': base64.b64encode(np.round(P * 32767).astype('<i2').tobytes()).decode(),
    'faces': base64.b64encode(F.astype('<u4').tobytes()).decode(),
    # Points of a border: the two they lie between, for a normal as smooth as the surface round them.
    'mids': [[int(p), int(q), round(r, 4)] for p, q, r in mids],
    'bones': base64.b64encode(bone.astype(np.uint8).tobytes()).decode(),
}, open(sys.argv[2], 'w'))
