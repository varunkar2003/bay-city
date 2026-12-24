"""Street furniture: Poly Haven scans reduced for real time + modelled lamps/signals. blender -b --python props.py -- RAWMODELS OUT.glb"""
import bpy, sys, math
from mathutils import Vector
RAW, OUT = sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; done = []
def take(d, keep, name, tris, off=None, size=512):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{RAW}/{d}/{d}.gltf'); new = [o for o in bpy.data.objects if o not in before]
    ks = [o for o in new if o.type == 'MESH' and keep(o.name)]
    if off:
        for o in ks:
            if o.name.split('.')[0] in off: o.location = off[o.name.split('.')[0]]
    for o in new:
        if o not in ks: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in ks: o.select_set(True)
    bpy.context.view_layer.objects.active = ks[0]
    if len(ks) > 1: bpy.ops.object.join()
    o = bpy.context.active_object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.name = name
    b = [Vector(x) for x in o.bound_box]; cx = (min(p.x for p in b)+max(p.x for p in b))/2; cy = (min(p.y for p in b)+max(p.y for p in b))/2; z = min(p.z for p in b)
    for q in o.data.vertices: q.co -= Vector((cx, cy, z))
    t = sum(len(p.vertices)-2 for p in o.data.polygons)
    if t > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris/t; bpy.ops.object.modifier_apply(modifier='d')
    for m in o.data.materials:
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > size: n.image.scale(size, size)
    print('@@', name, t, '->', len(o.data.polygons), [round(x, 2) for x in o.dimensions])
take('fire_hydrant', lambda n: 'aged' not in n and 'chain' not in n, 'hydrant', 1600)
take('metal_trash_can', lambda n: 'rust' not in n and 'lid' not in n, 'trashcan', 1200)
take('utility_box_01', lambda n: True, 'utilbox', 900); take('trashbag', lambda n: True, 'trashbag', 700)
take('concrete_road_barrier_02', lambda n: True, 'barrier', 700)
take('modular_street_seating', lambda n: n.split('.')[0] in ('seat', 'seat_back', 'crossbar', 'legs_single', 'back_support_r', 'back_support_l'), 'bench', 1800)
def mat(n, c, r=.5, m=0, e=None):
    x = bpy.data.materials.new(n); x.use_nodes = True; b = next(k for k in x.node_tree.nodes if k.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
    if e: b.inputs['Emission Color'].default_value = (*e, 1); b.inputs['Emission Strength'].default_value = 1
    return x
pole, dark, bulb, red, amb, grn, yel, clear = mat('pole', (.16,.17,.18), .45, .6), mat('darkpaint', (.02,.022,.022), .5), mat('bulb', (.9,.88,.8), .3, 0, (1,.8,.55)), mat('sig_r', (.3,.01,.01), .3), mat('sig_a', (.3,.16,.01), .3), mat('sig_g', (.01,.25,.08), .3), mat('sigyellow', (.55,.38,.03), .5), mat('shelter', (.35,.42,.45), .08)
class K:
    def __init__(s): s.v, s.f, s.m, s.ms = [], [], [], []
    def mi(s, m):
        if m not in s.ms: s.ms.append(m)
        return s.ms.index(m)
    def tube(s, m, pts, r, n=10):
        i0 = len(s.v)
        for k, p in enumerate(pts):
            p = Vector(p); d = (Vector(pts[min(k+1, len(pts)-1)])-Vector(pts[max(k-1, 0)])).normalized(); a = Vector((0,1,0)) if abs(d.y) < .9 else Vector((1,0,0)); a = (a-d*a.dot(d)).normalized(); b = d.cross(a); rr = r[k] if isinstance(r, (list, tuple)) else r
            for i in range(n): q = 2*math.pi*i/n; s.v.append(p+(a*math.cos(q)+b*math.sin(q))*rr)
        for k in range(len(pts)-1):
            for i in range(n): s.f.append((i0+k*n+i, i0+k*n+(i+1) % n, i0+(k+1)*n+(i+1) % n, i0+(k+1)*n+i)); s.m.append(s.mi(m))
        for k in (0, len(pts)-1): s.f.append(tuple(i0+k*n+i for i in range(n))); s.m.append(s.mi(m))
    def box(s, m, c, d):
        i = len(s.v); c = Vector(c); d = Vector(d)/2; s.v += [c+Vector((a*d.x, b*d.y, e*d.z)) for a in (-1,1) for b in (-1,1) for e in (-1,1)]
        for q in ((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)): s.f.append(tuple(i+k for k in q)); s.m.append(s.mi(m))
    def make(s, n):
        import bmesh
        me = bpy.data.meshes.new(n); me.from_pydata([tuple(x) for x in s.v], [], s.f)
        for m in s.ms: me.materials.append(m)
        me.polygons.foreach_set('material_index', s.m); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=.6)
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        print('@@', n, len(s.f), [round(x, 2) for x in o.dimensions])
k = K() # street lamp, arm reaches towards -Y (game +Z)
k.tube(pole, [(0,0,0),(0,0,.5),(0,0,.55),(0,0,7)], [.13,.12,.085,.06]); k.tube(pole, [(0,0,6.9),(0,-.25,7.6),(0,-.9,7.95),(0,-1.9,8.05)], [.055,.05,.045,.04], 8)
k.box(dark, (0,-2.25,8.06), (.30,.85,.10)); k.box(bulb, (0,-2.28,8.0), (.24,.66,.03)); k.make('lamp')
def head(k, c):
    k.box(sigb, c, (.36,.22,1.02))
    for i, m in enumerate((red, amb, grn)): z = c[2]+.32-.32*i; k.tube(m, [(c[0],c[1]-.10,z),(c[0],c[1]-.125,z)], .115, 14); k.tube(dark, [(c[0],c[1]-.11,z+.10),(c[0],c[1]-.27,z+.12)], .10, 6) if False else k.box(dark, (c[0], c[1]-.19, z+.135), (.27,.18,.02))
sigb = yel; k = K() # signal: faces -Y, arm reaches -X
k.tube(pole, [(0,0,0),(0,0,.4),(0,0,.45),(0,0,6.1)], [.16,.15,.10,.08]); k.tube(pole, [(0,0,5.8),(-1.5,0,6.05),(-5.6,0,6.1)], [.07,.06,.045], 8); head(k, (-5.2,-.12,5.75)); head(k, (-.0,-.28,3.2)); k.make('signal')
k = K()
for x in (-1.9, 1.9): k.box(dark, (x,.6,1.25), (.08,.08,2.5)); k.box(dark, (x,-.6,1.25), (.08,.08,2.5))
k.box(dark, (0,0,2.55), (4.1,1.6,.12)); k.box(clear, (0,.6,1.35), (3.7,.02,2.0)); k.box(clear, (-1.9,0,1.35), (.02,1.1,2.0)); k.box(dark, (0,.35,.48), (3,.4,.05))
for x in (-1.2, 1.2): k.box(dark, (x,.35,.24), (.06,.3,.48))
k.make('busstop')
k = K(); k.tube(yel, [(0,0,0),(0,0,1.0),(0,0,1.04)], [.09,.09,.05], 10); k.make('bollard')
k = K(); k.box(dark, (0,0,.02), (.42,.42,.04)); org = mat('cone', (.85,.16,.02), .6); wh = mat('conew', (.85,.85,.85), .5); k.tube(org, [(0,0,.04),(0,0,.28)], [.16,.115]); k.tube(wh, [(0,0,.28),(0,0,.45)], [.115,.08]); k.tube(org, [(0,0,.45),(0,0,.72)], [.08,.03]); k.make('cone')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=80)
