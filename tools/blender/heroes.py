"""Normalises downloaded hero cars to the same layout as cars.py: Body, Wheel_xx, BodyLow, WheelLow with role-named materials.
blender -b --python heroes.py -- IN.glb OUT.glb"""
import bpy, sys, math
from mathutils import Vector
I, O = sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=I)
sc = bpy.context.scene; bpy.context.view_layer.update()
def role(n):
    n = n.lower()
    for k, r in (('paint', 'paint'), ('glass', 'glass'), ('light_red', 'tail'), ('taillight', 'tail'), ('signal', 'amber'), ('light', 'lamp'), ('tyre', 'rubber'), ('tire', 'rubber'), ('rubber', 'rubber'), ('interior', 'interior'), ('floormat', 'interior'), ('panel', 'interior'),
        ('chrome', 'chrome'), ('hardware', 'chrome'), ('metal', 'rim'), ('wheel', 'rim'), ('rim', 'rim'), ('disc', 'rim'), ('license', 'plate')):
        if k in n: return r
    return 'black'
R = {r: bpy.data.materials.new('_'+r) for r in 'paint glass black chrome rubber rim lamp tail interior plate amber'.split()}
ms = [o for o in sc.objects if o.type == 'MESH']
wheels = {}; body = []
print('@@mats', sorted({m.name for o in ms for m in o.data.materials if m}))
for o in ms:
    w = o.matrix_world.copy(); names = [o.name]; p = o.parent
    while p: names.append(p.name); p = p.parent
    o.data = o.data.copy(); o.parent = None; o.matrix_world = w
    for i, m in enumerate(o.data.materials): o.data.materials[i] = R[role(m.name if m else '')]
    c = sum((w@Vector(b) for b in o.bound_box), Vector())/8
    if any('wheel' in n.lower() or 'tire' in n.lower() for n in names) and 'steering' not in o.name.lower() and abs(c.x) > .5 and c.z < .7:
        wheels.setdefault(('F' if c.y < 0 else 'R')+('L' if c.x > 0 else 'R'), []).append(o)
    else: body.append(o)
def join(obs, n):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.active_object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.name = n; return o
def dec(o, target):
    t = sum(len(p.vertices)-2 for p in o.data.polygons)
    if t > target:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target/t; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
B = join(body, 'Body'); W = {k: join(v, 'W_'+k) for k, v in wheels.items()}
for e in [o for o in sc.objects if o.type != 'MESH']: bpy.data.objects.remove(e)
def ctr(o): b = [Vector(v) for v in o.bound_box]; lo = [min(v[i] for v in b) for i in range(3)]; hi = [max(v[i] for v in b) for i in range(3)]; return Vector([(a+c)/2 for a, c in zip(lo, hi)]), (hi[2]-lo[2])/2, lo[2]
info = {k: ctr(o) for k, o in W.items()}; print('@@', I.split('/')[-1], {k: ([round(x, 2) for x in v[0]], round(v[1], 3)) for k, v in info.items()})
src = W['RL']; sc.cursor.location = info['RL'][0]; bpy.ops.object.select_all(action='DESELECT'); src.select_set(True); bpy.context.view_layer.objects.active = src
bpy.ops.object.origin_set(type='ORIGIN_CURSOR'); src.location = (0, 0, 0); dec(src, 3500); dec(B, 42000)
r = info['RL'][1]; z = r
for v in B.data.vertices: v.co.z -= info['RL'][2]
for k, (c, _, _) in info.items():
    o = src.copy(); o.name = 'Wheel_'+k; sc.collection.objects.link(o); o.location = (c.x, c.y, z); o.rotation_euler = (0, 0, 0 if c.x > 0 else math.pi)
for a, n, t in ((B, 'BodyLow', 6000), (src, 'WheelLow', 500)):
    q = a.copy(); q.data = a.data.copy(); q.name = n; sc.collection.objects.link(q); dec(q, t)
for k in W: bpy.data.objects.remove(bpy.data.objects['W_'+k])
for r_, m in R.items(): m.name = r_
bpy.ops.export_scene.gltf(filepath=O, export_format='GLB', export_apply=True, export_texcoords=False)
print('@@ body', len(B.data.polygons), [m.name for m in B.data.materials])
