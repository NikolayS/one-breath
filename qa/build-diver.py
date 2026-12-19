"""Bake the CC0 MakeHuman data into the fully suited One Breath character.
Run with Python 3, NumPy and SciPy. An optional folder caches the pinned inputs.
No geometry processing dependencies or network calls are needed by the game.
"""
from pathlib import Path
from base64 import b64encode
import gzip
import json
import sys
import subprocess
import tempfile
import urllib.request

import numpy as np
from scipy import sparse
from scipy.spatial import cKDTree

base = Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp())
base.mkdir(exist_ok=True, parents=True)
source = "https://raw.githubusercontent.com/makehumancommunity/mpfb2/232321450cb8f1090efb30dd70465c6749dc94d6/src/mpfb/data/"
destination = Path(__file__).resolve().parent.parent / 'docs/assets/swimmer.js'


def get(local, remote):
    path = base / local
    if not path.exists():
        urllib.request.urlretrieve(source + remote, path)
    return path


points, body, regions = [], [], {}
for line in get('base.obj', '3dobjs/base.obj').read_text().splitlines():
    if line.startswith('v '):
        points.append(list(map(float, line.split()[1:])))
    if line.startswith('g '):
        name = line.split()[1]
        regions[name] = set()
    if line.startswith('f '):
        face = [int(pair.split('/')[0])-1 for pair in line.split()[1:]]
        regions[name].update(face)
        if name == 'body':
            body.append(face)
p = np.array(points)
targets = {
    'african-male-young': 1/3,
    'asian-male-young': 1/3,
    'caucasian-male-young': 1/3,
    'universal-male-young-maxmuscle-averageweight': .53,
    'universal-male-young-maxmuscle-minweight': .22
}
for stem, amount in targets.items():
    with gzip.open(get(stem+'.gz', 'targets/macrodetails/'+stem+'.target.gz')) as stream:
        delta = np.loadtxt(stream)
        p[delta[:, 0].astype(int)] += delta[:, 1:]*amount
rig = json.loads(get('rig.json', 'rigs/standard/rig.mixamo.json').read_text())['bones']
weights = json.loads(get('weights.json','rigs/standard/weights.mixamo.json').read_text())['weights']


def locate(ref):
    ids = sorted(regions[ref['cube_name']]) if ref['strategy']=='CUBE' else ref['vertex_indices']
    return p[ids].mean(axis=0)


n = max(regions['body'])+1
p -= (locate(rig['mixamorig:LeftUpLeg']['head'])+locate(rig['mixamorig:RightUpLeg']['head']))*.5
p *= 1.832 / np.ptp(p[:n,1])
names = [key.split(':')[1] for key in rig]
bones = np.array([[locate(b['head']),locate(b['tail'])] for b in rig.values()])
p = p[:n]
w = np.zeros((n,len(bones)))
for col, key in enumerate(rig):
    for i, strength in weights[key]:
        if i < n:
            w[i, col] = strength
assert np.all(w.sum(1)>0)
if '--inspect' in sys.argv:
    print(n, len(body), p.min(axis=0), p.max(axis=0))
    for name, (a,b) in zip(names, bones):
        if not name.startswith('Right'):
            print(name, *(np.round(1000*np.r_[a,b]).astype(int)))
    for y in range(-960,881,20):
        cut = p[(np.abs(p[:,1]*1000-y)<10) & (np.abs(p[:,0])<.19)]
        if len(cut)>1:
            print(y,*np.rint(np.r_[cut[:,0].max(), cut[:,2].min(), cut[:,2].max()]*1000).astype(int))

# The final surface is the outer skin of an opaque 3 mm dry exterior race
# suit. Span recesses, simplify the ears inside the hood, flatten the suit
# at the pelvic gusset and join the toes inside a pair of neoprene socks.
f = np.asarray(body)
tris = np.vstack([f[:,[0,1,2]], f[:,[0,2,3]]])
edges = f.ravel(), np.roll(f, 1, axis=1).ravel()
adj = sparse.csr_matrix((np.ones(len(edges[0])),edges),shape=(n,n))
adj = sparse.diags(1/np.asarray(adj.sum(1)).ravel()) @ adj


def normalize(a):
    return a / np.maximum(1e-10, np.linalg.norm(a,axis=1, keepdims=True))


def vertex_normals(surface=p):
    a,b,c = surface[tris].transpose(1,0,2)
    flat = np.cross(b-a,c-a)
    out = np.zeros_like(p)
    for i in tris.T:
        np.add.at(out, i, flat)
    return normalize(out)


def s(a, b, x):
    t = ((x-a)/(b-a)).clip(0,1)
    return t*t*(3-2*t)


def blend(a, b, t):
    return a+(b-a)*t[:,None]


x,y,z = p.T.copy()
ax = np.abs(x)
arm = s(.19,.27,ax)*s(-.04,.04,y)
hand = s(.12,.21,z)*s(.41,.52,ax)
face = s(.09,.15,z)*s(.59,.64,y)
feet = s(-.85,-.90,y)
toes = s(.075,.165,z)*feet
hood = s(.58,.64,y)*(1-face)
hips = s(.15,.07,np.abs(y))*s(.19,.1,ax)
suit = 1-np.maximum(hand,face)
smoothness = suit * (.25+.63*np.maximum(toes,np.maximum(hood,hips)))
for _ in range(6):
    p[:] = blend(p, adj @ p, smoothness*.73)
# Preserve volume on large muscle groups and even out localized variations.
p[:] = blend(p,np.column_stack([x,y,z]),.65*(1-np.maximum(hips,np.maximum(hood,toes))))
# Smooth, continuous crown from the temple to the nape.
radii = np.array([.083,.126,.116])
offset = np.array([0,.735,.061])
coord = (p-offset)/radii
p[:] = blend(p, offset+radii*normalize(coord), hood*s(.59,.7,y)*.83)
# Close the eye sockets behind the mask with recessed natural lids.
for side in [-1,1]:
    eye = np.array([side*.032,.739,.147])
    eye_dist = np.linalg.norm(p-eye,axis=1)
    lid = (eye_dist<.013)
    p[lid,2] = np.maximum(p[lid,2], .147 + np.sqrt(np.maximum(0,.012**2 -
                    ((p[lid,:2]-eye[:2])**2).sum(axis=1))))
# Shape the fabric into an uninterrupted front/back at the seat.
elliptic = np.sqrt(np.maximum(.04,1-(p[:,0]/.172)**2))
cover = np.c_[p[:,:2], .024 + np.where(z>.028,.117,-.115)*elliptic]
p[:] = blend(p,cover, hips*s(-.104,-.032,y)*s(.058,.098,np.abs(z-.025))*.90)
for side in [-1,1]:
    m = (toes>0) & (x*side>0)
    d = np.array([side*.211,-.947,.137])
    r = np.array([.053,.031,.112])
    q = normalize((p[m]-d)/r)
    p[m] = blend(p[m],d+r*q,toes[m]*.9)
# The cuff is perpendicular to the radius, with a small rolled edge.
axis = normalize([bones[names.index('LeftHand'),0]-bones[names.index('LeftForeArm'),0]])[0]
cuff = ((np.column_stack([ax,y,z])-bones[names.index('LeftHand'),0])*axis).sum(axis=1)
material = s(.0,-.004,cuff+.021)*arm+(1-arm)*suit
p += vertex_normals()*(.0033*material+.0019*arm*np.exp(-((cuff+.023)/.004)**2))[:,None]

# Precompute a smooth, short-range occlusion term at the surface. It travels
# with the character. Directional light and caustics stay in world space.
normals = vertex_normals()
samples = cKDTree(p)
occlusion = np.empty(n)
for i in range(0,n,512):
    pts=p[i:i+512]
    distance,idx = samples.query(pts,k=72)
    direction = (p[idx]-pts[:,None,:]) / np.maximum(distance[:,:,None],1e-6)
    theta = np.maximum(0,(direction*normals[i:i+512,None,:]).sum(-1)-.01)
    amount = np.exp(-distance/.043)
    occlusion[i:i+512] = (theta*amount).sum(1)/np.maximum(amount.sum(1)-1,1)
ao = np.clip(1-occlusion*2.7,.28,1)
# One smooth influence pass prevents discontinuities at elbows and shoulders.
w /= w.sum(1,keepdims=True)
for _ in range(2):
    w = blend(w, adj @ w, .36*(1-hand))
idx = np.argsort(-w,axis=1,kind='stable')[:,:4]
value = np.take_along_axis(w,idx,axis=1)
value = np.round(255 * value/value.sum(1,keepdims=True)).astype(int)
value[:,0] += 255-value.sum(1)
assert value.min()>=0 and value.max()<=255
joint = {key:list(map(int,np.round(data.reshape(-1)*100000))) for key,data in zip(names,bones)}
streams = {
    'position': np.round(p*32767).astype('<i2'),
    'joints': idx.astype('u1'),
    'weights': value.astype('u1'),
    'detail': np.round(np.stack([ao,arm,s(-.20,.01,cuff)*arm,feet],1)*255).astype('u1'),
    'triangles': tris.astype('<u2'),
}
with destination.open('w') as out:
    out.write('// Generated by qa/build-diver.py from CC0 data. See MakeHuman-CC0.txt.\n')
    out.write('export const bind = '+json.dumps(joint,separators=(',',':'))+'\n')
    out.write("export const corrective = ''\n")
    for key, data in streams.items():
        payload = b64encode(data.tobytes()).decode()
        out.write('export const '+key+" = '"+payload+"'\n")

# Pose-space corrective for the end of scapular rotation. A pure armature
# overfills the axilla in a full overhead reach. Use the game's own pose as
# the basis, smooth the fold and impose an athletic streamline silhouette.
probe = Path(__file__).with_name("shoulder.mjs")
stretch = np.frombuffer(subprocess.check_output(["node",str(probe)]),'<f4').reshape((-1,3))
before = vertex_normals(stretch)
sx, sy, sz = stretch.T.copy()
x0,y0,z0 = p.T
area = s(.22,.375,y0)*s(.631,.549,y0)*s(.025,.1,np.abs(x0))*s(.375,.287,np.abs(x0))
shape = stretch.copy()
for _ in range(12):
    shape = blend(shape,adj@shape,.53*area)
sy = shape[:,1]
width = np.interp(sy,[.29,.35,.405,.515,.58,.66,.76,.9],[.155,.169,.179,.19,.199,.188,.17,.162])
# Gradual compression starts at the ribcage with almost no translation
# of the neck. Preserve the outer triceps contour as it folds above it.
absx = np.abs(shape[:,0])
dist = absx-width
target = width-.042*np.logaddexp(0,-dist/.042)
shape[:,0] = np.sign(sx)*np.maximum(0,target)
shape[:,2] += .008*s(.10,.17,absx)*np.tanh((sz-.025)*34)
shape = blend(stretch, shape, area*s(.235,.37,sy)*s(.91,.73,sy))
for _ in range(5):
    shape = blend(shape, adj@shape, area*.35)
offset = np.rint(10000*(shape-stretch)).astype(int)
# The normal delta is applied in the local frame of the animated ribcage.
direction = np.rint((vertex_normals(shape)-before)*10000).astype(int)
ids = np.where((np.max(abs(offset),axis=1)>2)|(np.max(abs(direction),axis=1)>500))[0]
extra = np.column_stack([ids,offset[ids],direction[ids]]).astype('<i2')
blob = b64encode(extra.tobytes()).decode()
destination.write_text(destination.read_text().replace("corrective = ''","corrective = '"+blob+"'"))
