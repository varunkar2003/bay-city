"""Street trees, palms and bushes: leaf cards are rendered from modelled leaves, then hung on generated branches.
blender -b --python nature.py -- OUTDIR"""
import bpy, sys, math, random
from mathutils import Vector, Euler, Matrix
OUT = sys.argv[sys.argv.index('--')+1]
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    try: sc.render.engine = 'BLENDER_EEVEE'
    except TypeError: sc.render.engine = 'BLENDER_EEVEE_NEXT'
    return sc
def simple(n, col, rough=.6):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m
def render_card(path, build, seed):
    sc = reset(); rnd = random.Random(seed); build(rnd)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (1, 1, 1, 1)
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 1.2; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.5, .4, 0); sc.collection.objects.link(lo)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 2.05; co = bpy.data.objects.new('c', c); co.location = (0, 0, 5); sc.collection.objects.link(co); sc.camera = co
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.filepath = path; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; bpy.ops.render.render(write_still=True)
def mesh(n, v, f, mats, idx=None, uv=None, nor=None):
    me = bpy.data.meshes.new(n); me.from_pydata([tuple(x) for x in v], [], f)
    for m in mats: me.materials.append(m)
    if idx: me.polygons.foreach_set('material_index', idx)
    if uv: me.uv_layers.new(name='UVMap').data.foreach_set('uv', [c for t in uv for c in t])
    me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    if nor: me.normals_split_custom_set_from_vertices([tuple(x) for x in nor])
    o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); return o
def broad(rnd):
    ms = [simple(f'l{i}', c) for i, c in enumerate(((.055,.105,.022),(.075,.13,.03),(.04,.08,.017),(.11,.16,.04)))]; tw = simple('tw', (.09,.06,.035)); v, f, ix = [], [], []
    def leaf(p, a, s, tilt):
        M = Matrix.Translation(p)@Euler((tilt[0], tilt[1], a)).to_matrix().to_4x4(); b = len(v)
        for x, y, z in ((0,0,0),(.2,.25,.05),(.24,.5,.06),(.13,.8,.03),(0,1,-.04),(-.13,.8,.03),(-.24,.5,.06),(-.2,.25,.05),(0,.5,0)): v.append(M@Vector((x*s,y*s,z*s)))
        for i in range(8): f.append((b+i, b+(i+1) % 8, b+8)); ix.append(m)
    for t in range(13):
        a = t/13*6.283+rnd.uniform(-.2,.2); L = rnd.uniform(.62,.84); d = Vector((math.cos(a), math.sin(a), 0)); s_ = Vector((-d.y, d.x, 0))*.008; b = len(v); v.extend([s_, -s_, d*L-s_*.4, d*L+s_*.4]); f.append((b, b+1, b+2, b+3)); ix.append(4)
        for k in range(15): m = rnd.randrange(4); r = L*(k+2)/16; leaf(d*r+Vector((0,0,rnd.uniform(0,.3))), a-1.57+rnd.choice((-1,1))*rnd.uniform(.3,1.2), rnd.uniform(.13,.21), (rnd.uniform(-.6,.6), rnd.uniform(-.6,.6)))
    mesh('c', v, f, ms+[tw], ix)
def frond(rnd):
    m1, m2 = simple('a', (.055,.105,.025)), simple('b', (.20,.22,.07)); v, f, ix = [], [], []
    for k in range(64):
        y = -.98+1.9*k/64; L = .42*math.sin(min(1, (k+6)/22)*1.57)*(1-.55*(k/64)**2)
        for s in (-1, 1):
            t = Vector((s*L, .28+.12*k/64, rnd.uniform(-.05,.05))); b = len(v); v.extend([Vector((0,y,0)), Vector((s*L*.5,y+.13,.02))+Vector((0,.018,0)), Vector((0,y,0))+t, Vector((s*L*.5,y+.13,.02))-Vector((0,.016,0))]); f.append((b,b+1,b+2,b+3)); ix.append(0)
    b = len(v); v.extend([Vector((-.02,-1,.05)), Vector((.02,-1,.05)), Vector((.004,.95,.05)), Vector((-.004,.95,.05))]); f.append((b,b+1,b+2,b+3)); ix.append(1); mesh('c', v, f, [m1, m2], ix)
render_card(OUT+'/leaf_broad.png', broad, 3); render_card(OUT+'/leaf_palm.png', frond, 5)

reset(); bark, leaf, palm = [bpy.data.materials.new(n) for n in ('bark', 'leaf', 'palm')]
def tube(v, f, uv, nor, a, b, r0, r1, n=7):
    d = (b-a).normalized(); s = d.orthogonal().normalized(); t = d.cross(s); i0 = len(v); L = (b-a).length
    for p, r, h in ((a, r0, 0), (b, r1, L)):
        for k in range(n): q = 2*math.pi*k/n; o = s*math.cos(q)+t*math.sin(q); v.append(p+o*r); nor.append(o)
    for k in range(n): f.append((i0+k, i0+(k+1) % n, i0+n+(k+1) % n, i0+n+k)); uv.extend([(k/n*2, 0), ((k+1)/n*2, 0), ((k+1)/n*2, L), (k/n*2, L)])
def tree(name, seed, H, R, cards, lo=False):
    rnd = random.Random(seed); v, f, uv, nor, ix = [], [], [], [], []; tips = []
    def grow(p, d, L, r, lvl):
        q = p+d*L; tube(v, f, uv, nor, p, q, r, r*.72, 8 if lvl == 0 else 5)
        if lvl >= (2 if lo else 3) : tips.append(q); return
        for i in range(3 if lvl else 4):
            a = rnd.uniform(0, 6.28); e = (d+Vector((math.cos(a), math.sin(a), rnd.uniform(-.05,.5)))*rnd.uniform(.55,.85)).normalized(); grow(q-d*L*rnd.uniform(0,.25), e, L*rnd.uniform(.58,.76), r*.6, lvl+1)
        if lvl: tips.append(q)
    grow(Vector((0,0,0)), Vector((rnd.uniform(-.04,.04), rnd.uniform(-.04,.04), 1)), H*.36, H*.021, 0); ix = [0]*len(f)
    c = sum(tips, Vector())/len(tips); 
    for k in range(cards):
        if k < len(tips): p = tips[k]
        else:
            u = Vector((rnd.gauss(0,1), rnd.gauss(0,1), rnd.gauss(0,1))).normalized()*rnd.uniform(.55,1)**.5; p = c+Vector((u.x*R, u.y*R, u.z*R*.72))
        s = rnd.uniform(.75,1.15)*(1.75 if lo else 1.15); e = Euler((rnd.uniform(-1.3,1.3), rnd.uniform(-1.3,1.3), rnd.uniform(0,6.28))).to_matrix(); i0 = len(v)
        for x, y in ((-1,-1),(1,-1),(1,1),(-1,1)): w = p+e@Vector((x*s, y*s, 0)); v.append(w); n = (w-c+Vector((0,0,R*.35))); nor.append(n.normalized())
        f.append((i0,i0+1,i0+2,i0+3)); uv.extend([(0,0),(1,0),(1,1),(0,1)]); ix.append(1)
    o = mesh(name, v, f, [bark, leaf], ix, uv, nor); print('@@', name, len(f)*2, [round(x, 1) for x in o.dimensions])
for i, (H, R) in enumerate(((8.5, 2.7), (10.5, 3.3), (7, 2.3))):
    tree(f'tree{i}_hi', 11+i, H, R, 150); tree(f'tree{i}_lo', 11+i, H, R, 46, True)
def palmtree(name, seed, H, lo):
    rnd = random.Random(seed); v, f, uv, nor = [], [], [], []; p = Vector((0,0,0)); d = Vector((rnd.uniform(-.1,.1), rnd.uniform(-.1,.1), 1)).normalized(); n = 5 if lo else 10
    for k in range(n): q = p+d*H/n; tube(v, f, uv, nor, p, q, .24-.09*k/n+(.08 if k == 0 else 0), .24-.09*(k+1)/n, 6 if lo else 9); p = q; d = (d+Vector((0,0,.05))).normalized()
    ix = [0]*len(f); N = 18 if lo else 38
    for k in range(N):
        a = 2.4*k; el = 1.1-1.75*k/N; L = rnd.uniform(3.0,3.7); prev = p; hd = Vector((math.cos(a), math.sin(a), 0)); sd = Vector((-hd.y, hd.x, 0)); S = 2 if lo else 4; w = .72
        for j in range(S):
            e0 = el-1.25*(j/S)**1.3; q = prev+(hd*math.cos(e0)+Vector((0,0,1))*math.sin(e0))*L/S; i0 = len(v)
            for P, s in ((prev,-1),(prev,1),(q,1),(q,-1)): v.append(P+sd*s*w); nor.append((hd*.5+Vector((0,0,1))).normalized())
            f.append((i0,i0+1,i0+2,i0+3)); uv.extend([(0,j/S),(1,j/S),(1,(j+1)/S),(0,(j+1)/S)]); ix.append(1); prev = q
    o = mesh(name, v, f, [bark, palm], ix, uv, nor); print('@@', name, len(f)*2, [round(x, 1) for x in o.dimensions])
palmtree('palm0_hi', 1, 9.5, False); palmtree('palm0_lo', 1, 9.5, True); palmtree('palm1_hi', 8, 12, False); palmtree('palm1_lo', 8, 12, True)
rnd = random.Random(4); v, f, uv, nor = [], [], [], []
for k in range(34):
    p = Vector((rnd.uniform(-.7,.7), rnd.uniform(-.7,.7), rnd.uniform(.25,.8))); e = Euler((rnd.uniform(-1.2,1.2), rnd.uniform(-1.2,1.2), rnd.uniform(0,6.3))).to_matrix(); i0 = len(v)
    for x, y in ((-1,-1),(1,-1),(1,1),(-1,1)): w = p+e@Vector((x*.5,y*.5,0)); w.z = max(0, w.z); v.append(w); nor.append((w+Vector((0,0,.2))).normalized())
    f.append((i0,i0+1,i0+2,i0+3)); uv.extend([(0,0),(1,0),(1,1),(0,1)])
mesh('bush_hi', v, f, [leaf], None, uv, nor)
bpy.ops.export_scene.gltf(filepath=OUT+'/nature.glb', export_format='GLB', export_materials='EXPORT', export_image_format='NONE')
