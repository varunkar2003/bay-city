"""Builds realistic everyday cars from parametric lofts. Usage: blender -b --python cars.py -- OUTDIR [type...]
Nose points to -Y in Blender (= +Z in glTF). Units are metres."""
import bpy, bmesh, sys, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--')+1:]
OUT, KINDS = argv[0], argv[1:]

def interp(pts, x):
    """Monotone-ish smooth interpolation through (x, y) points."""
    if x <= pts[0][0]: return pts[0][1]
    for i in range(len(pts)-1):
        (x0, y0), (x1, y1) = pts[i], pts[i+1]
        if x <= x1:
            t = (x-x0)/(x1-x0)
            def slope(j):
                if j <= 0 or j >= len(pts)-1: return 0
                a = (pts[j][1]-pts[j-1][1])/(pts[j][0]-pts[j-1][0]); b = (pts[j+1][1]-pts[j][1])/(pts[j+1][0]-pts[j][0])
                return 0 if a*b <= 0 else 2*a*b/(a+b)
            m0, m1, h = slope(i), slope(i+1), x1-x0
            if i == 0: m0 = (y1-y0)/h
            if i == len(pts)-2: m1 = (y1-y0)/h
            t2, t3 = t*t, t*t*t
            return (2*t3-3*t2+1)*y0+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*y1+(t3-t2)*h*m1
    return pts[-1][1]

# L = coordinate along the car, + is the front
CARS = {
 'sedan': dict(len=4.75, w=0.915, belt=0.93, roof=1.44, wb=(1.42,-1.42), r=0.335, z0=0.19,
   top=[(-2.375,.90),(-2.2,1.0),(-1.75,1.045),(-1.3,1.04),(.8,1.0),(1.1,.985),(1.7,.90),(2.15,.79),(2.375,.66)],
   green=dict(cowl=1.02, front=.22, rear=-1.02, tail=-1.92, b=-.18, c=-1.05, inset=.075, tumble=.20)),
 'hatch': dict(len=4.15, w=0.89, belt=0.95, roof=1.47, wb=(1.30,-1.27), r=0.32, z0=0.18,
   top=[(-2.075,.92),(-1.95,1.02),(-1.6,1.05),(.75,1.02),(1.0,1.0),(1.5,.92),(1.88,.81),(2.075,.68)],
   green=dict(cowl=1.0, front=.25, rear=-1.55, tail=-1.98, b=-.2, c=-1.12, inset=.07, tumble=.18)),
 'suv': dict(len=4.7, w=0.955, belt=1.09, roof=1.72, wb=(1.40,-1.40), r=0.375, z0=0.24,
   top=[(-2.35,1.05),(-2.25,1.15),(-1.8,1.19),(.8,1.17),(1.1,1.15),(1.7,1.08),(2.15,.97),(2.35,.80)],
   green=dict(cowl=1.04, front=.38, rear=-1.88, tail=-2.24, b=-.1, c=-1.12, inset=.07, tumble=.17)),
 'van': dict(len=5.2, w=0.98, belt=1.15, roof=2.02, wb=(1.70,-1.55), r=0.35, z0=0.22,
   top=[(-2.6,1.15),(-2.5,1.22),(-2.0,1.24),(1.4,1.22),(1.75,1.17),(2.2,1.05),(2.48,.92),(2.6,.75)],
   green=dict(cowl=1.78, front=1.0, rear=-2.44, tail=-2.54, b=.42, c=-.9, inset=.05, tumble=.10, panel=True)),
 'coupe': dict(len=4.6, w=0.935, belt=0.89, roof=1.33, wb=(1.42,-1.36), r=0.345, z0=0.155,
   top=[(-2.3,.86),(-2.18,.96),(-1.8,.99),(-1.2,.985),(.7,.95),(1.0,.935),(1.6,.87),(2.05,.75),(2.3,.60)],
   green=dict(cowl=.92, front=.02, rear=-.75, tail=-1.95, b=-.62, c=-1.0, inset=.085, tumble=.23)),
}

MATS = {}
def mat(name, col=(.5,.5,.5), rough=.5, metal=0, alpha=1, emit=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1
    MATS[name] = m; return m
def setup_mats():
    MATS.clear()
    mat('paint', (.45,.03,.03), .28, .3); mat('glass', (.02,.025,.03), .04, 0, .72); mat('black', (.012,.012,.013), .55)
    mat('chrome', (.75,.75,.77), .15, 1); mat('rubber', (.018,.018,.018), .88); mat('rim', (.55,.56,.58), .28, .95)
    mat('lamp', (.9,.92,.95), .08, .3, 1, (.05,.05,.05)); mat('tail', (.42,.008,.008), .15, 0, 1, (.05,0,0)); mat('interior', (.045,.042,.04), .85)
    mat('lens', (.06,.065,.07), .06, .4); mat('plate', (.8,.8,.78), .5); mat('amber', (.8,.25,.02), .2)

def obj(name, verts, faces, mats, idx=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in mats: me.materials.append(MATS[m])
    for i, p in enumerate(me.polygons):
        p.use_smooth = smooth
        if idx: p.material_index = idx[i]
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def V(x, L, z): return Vector((x, -L, z))
def apply(o):
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def fix_normals(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
def box(name, c, s, m, bev=.02):
    x, y, z = [v/2 for v in s]
    vs = [Vector((a*x, b*y, d*z))+c for a in (-1,1) for b in (-1,1) for d in (-1,1)]
    o = obj(name, vs, [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)], [m]); fix_normals(o)
    if bev:
        b = o.modifiers.new('b', 'BEVEL'); b.width = min(bev, min(s)*.45); b.segments = 2; apply(o)
    return o

def body(c):
    H, w = c['len']/2, c['w']
    # denser stations at both ends so the bumpers round off properly
    N = 56; Ls = [H*math.sin(math.pi/2*(-1+2*i/N))*.35 + H*(-1+2*i/N)*.65 for i in range(N+1)]
    secs = []
    for L in Ls:
        e = max(0, (abs(L)-(H-.62))/.62); front = L > 0
        plan = w*(1-(.27 if front else .17)*e**2.6)             # corners rounded in plan view
        ht = interp(c['top'], L)
        z0 = c['z0'] + (.09 if front else .13)*max(0, (abs(L)-(H-.45))/.45)**2
        sh = min(c['belt'], ht-.035)                             # shoulder height
        flare = sum(math.exp(-((L-a)/.42)**2) for a in c['wb'])*.018
        zm = z0+(sh-z0)*.52
        half = [(0, z0), (plan*.55, z0), (plan*.90, z0+.005), (plan*.955, z0+.05), (plan*.975+flare*.6, z0+.16),
                (plan*.985+flare, zm-.05), (plan*.992+flare, zm+.06), (plan*.998+flare*.6, sh-.13), (plan*.99+flare*.3, sh-.065),
                (plan*.965, sh-.02), (plan*.92, sh+.004), (plan*.80, sh+(ht-sh)*.42), (plan*.58, sh+(ht-sh)*.80), (plan*.30, sh+(ht-sh)*.96), (0, ht)]
        secs.append([(x, z) for x, z in half])
    verts, faces, M = [], [], len(secs[0])
    ring = 2*M-2
    for L, half in zip(Ls, secs):
        # nose and tail lean back a little towards the top
        for x, z in half: verts.append(V(x, L, z))
        for x, z in reversed(half[1:-1]): verts.append(V(-x, L, z))
    for i in range(N):
        for j in range(ring):
            a, b = i*ring+j, i*ring+(j+1)%ring; faces.append((a, b, b+ring, a+ring))
    # rounded end caps
    for end, s in ((0, -1), (N, 1)):
        base = end*ring; prev = list(range(base, base+ring)); cz = (c['z0']+interp(c['top'], Ls[end]))/2+.02
        for k, (sc, d) in enumerate(((.955, .035), (.86, .058), (.6, .075), (.25, .082))):
            new = []
            for j in range(ring):
                v = verts[base+j]; new.append(len(verts)); verts.append(V(v.x*sc, Ls[end]+s*d, cz+(v.z-cz)*sc))
            for j in range(ring): faces.append((prev[j], prev[(j+1)%ring], new[(j+1)%ring], new[j]))
            prev = new
        faces.append(tuple(prev))
    o = obj('body', verts, faces, ['paint', 'black']); fix_normals(o)
    for p in o.data.polygons:
        if p.center.z < c['z0']+.075: p.material_index = 1
    sub = o.modifiers.new('s', 'SUBSURF'); sub.levels = 1; apply(o)
    return o

def cyl(name, L, z, r, x0, x1, m, n=40):
    vs, fs = [], []
    for x in (x0, x1):
        for i in range(n): a = 2*math.pi*i/n; vs.append(V(x, L+r*math.cos(a), z+r*math.sin(a)))
    fs = [(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)]+[tuple(range(n)), tuple(range(n, 2*n))]
    o = obj(name, vs, fs, [m]); fix_normals(o); return o

def cut_arches(o, c):
    parts = []
    for L in c['wb']:
        for s in (-1, 1):
            k = cyl('cut', L, c['r']+.01, c['r']+.055, s*(c['w']-.30), s*(c['w']+.2), 'black')
            b = o.modifiers.new('b', 'BOOLEAN'); b.object = k; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'; apply(o); bpy.data.objects.remove(k)
    return parts

def greenhouse(c):
    g = c['green']; w = c['w']; roof = c['roof']; tb = g['tumble']; van = g.get('panel')
    cowlz, tailz = interp(c['top'], g['cowl']), interp(c['top'], g['tail'])
    # u loop on the +x half: (kind, position). front centre -> A pillar -> side -> C pillar -> rear centre
    WS = [0, .22, .44, .64, .80, .90]                 # windshield, fraction of half width
    side = [('A', 0.0), ('A', .055), ('S', None)]
    vs_rows = [0, .05, .11, .30, .5, .7, .86, .93, 1.0]
    rows = []; tags = None
    for v in vs_rows:
        vv = v
        Lf = g['cowl']+(g['front']-g['cowl'])*(1-(1-vv)**1.12); Lr = g['tail']+(g['rear']-g['tail'])*(1-(1-vv)**1.12)
        hw = (w-g['inset'])-tb*vv**1.25
        zf = cowlz-.03+(roof-.045-(cowlz-.03))*vv; zs = c['belt']-.02+(roof-.045-(c['belt']-.02))*vv; zr = tailz-.03+(roof-.045-(tailz-.03))*vv
        pts, tg = [], []
        for f in WS: pts.append((hw*f, Lf-.15*f**2.4*(1-.35*vv), zf+(zs-zf)*f**3*.6)); tg.append('W')
        Ls0 = Lf-.30
        pts.append((hw*.975, Lf-.21, zf+(zs-zf)*.85)); tg.append('A'); pts.append((hw*.998, Ls0, zs)); tg.append('A')
        Lr0 = Lr+.26
        bL, cL = g['b'], g['c']
        # keep pillars upright but between the ends of this row
        def cl(x): return max(Lr0+.05, min(Ls0-.05, x))
        ss = [(cl(Ls0-(Ls0-bL)*.5), 'S'), (cl(bL+.045), 'S'), (cl(bL-.045), 'B'), (cl((bL+cL)/2), 'R'), (cl(cL+.05), 'R'), (cl(cL-.05), 'C'), (cl((cL-.05+Lr0)/2), 'Q')]
        # force strictly decreasing
        last = Ls0
        for i, (L, t) in enumerate(ss):
            rem = len(ss)-i; L = min(L, last-.03); L = max(L, Lr0+.03*rem); L = min(L, last-.012); ss[i] = (L, t); last = L
        for L, t in ss: pts.append((hw*(1-.012*((L-g['b'])/1.5)**2), L, zs)); tg.append(t)
        pts.append((hw*.985, Lr0-.02, zs)); tg.append('Q'); pts.append((hw*.95, Lr+.10, zr+(zs-zr)*.4)); tg.append('D')
        for f in reversed(WS[:-1]): pts.append((hw*f, Lr+.09*f**2, zr)); tg.append('T')
        rows.append(pts); tags = tg
    n = len(rows[0]); verts = []; ring = 2*n-2
    for r in rows:
        for x, L, z in r: verts.append(V(x, L, z))
        for x, L, z in reversed(r[1:-1]): verts.append(V(-x, L, z))
    faces, idx = [], []
    def seg(j):  # tag of the segment between points j and j+1 on the half loop
        a, b = tags[j], tags[j+1]
        if a == 'W' and b == 'W': return 'glass'
        if a == 'A' and b == 'S' or a == 'S' and b == 'S': return 'glass'
        if a == 'B' and b == 'R' or a == 'R' and b == 'R': return 'paint' if van else 'glass'
        if a == 'C' and b == 'Q': return 'paint' if van else ('glass' if c['kind'] in ('suv',) else 'paint')
        if a == 'T' and b == 'T': return 'glass'
        if a == 'S' and b == 'B': return 'black'
        if a == 'R' and b == 'C': return 'paint' if van else 'black'
        return 'paint'
    names = ['paint', 'glass', 'black']
    for i in range(len(rows)-1):
        for j in range(ring):
            a, b = i*ring+j, i*ring+(j+1) % ring; faces.append((a, b, b+ring, a+ring))
            jj = j if j < n-1 else ring-1-j; k = seg(jj)
            if k != 'paint' and (i == 0 or i >= len(rows)-2): k = 'black' if i == 0 or k == 'black' else 'paint'
            if k == 'glass' and (i == 1 or i == len(rows)-3): k = 'black'
            idx.append(names.index(k))
    # crowned roof cap
    base = (len(rows)-1)*ring; prev = list(range(base, base+ring)); top = rows[-1]
    cL = sum(p[1] for p in top)/n; crown = .045
    for sc, dz in ((.965, .55), (.88, .80), (.68, .93), (.4, .985), (.15, 1)):
        new = []
        for j in range(ring):
            v = verts[base+j]; new.append(len(verts)); L = -v.y; verts.append(V(v.x*sc, cL+(L-cL)*sc, v.z+crown*dz))
        for j in range(ring): faces.append((prev[j], prev[(j+1) % ring], new[(j+1) % ring], new[j])); idx.append(0)
        prev = new
    faces.append(tuple(prev)); idx.append(0)
    o = obj('greenhouse', verts, faces, names, idx); fix_normals(o)
    # sink the glass slightly so pillars and seals catch light
    bm = bmesh.new(); bm.from_mesh(o.data)
    gl = [f for f in bm.faces if f.material_index == 1]
    bmesh.ops.inset_region(bm, faces=gl, thickness=.006, depth=-.007, use_even_offset=True)
    bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = True
    return o

class Proj:
    """Drops detail patches and seams onto finished surfaces."""
    def __init__(s, objs):
        bm = bmesh.new()
        for o in objs: bm.from_mesh(o.data)
        s.t = BVHTree.FromBMesh(bm); bm.free()
    def hit(s, o, d, off):
        h, n, _, _ = s.t.ray_cast(o, d)
        if h is None: return None
        if n.dot(d) > 0: n = -n
        return h+n*off
    def patch(s, name, fn, d, m, nu=10, nv=4, off=.004):
        vs = []
        for j in range(nv+1):
            for i in range(nu+1):
                p = s.hit(fn(i/nu, j/nv), d, off)
                if p is None: return None
                vs.append(p)
        fs = [(j*(nu+1)+i, j*(nu+1)+i+1, (j+1)*(nu+1)+i+1, (j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)]
        o = obj(name, vs, fs, [m])
        if sum((p.normal for p in o.data.polygons), Vector()).dot(d) > 0: o.data.flip_normals()
        return o
    def seam(s, pts, d, wdt=.0045, m='black', off=.0015):
        P = []
        for a, b in zip(pts, pts[1:]):
            k = max(2, int((b-a).length/.05))
            for i in range(k): P.append(a.lerp(b, i/k))
        P.append(pts[-1]); H = [s.hit(p, d, off) for p in P]; vs, fs = [], []
        for i, p in enumerate(H):
            if p is None: return
            q = H[min(i+1, len(H)-1)] or p; r = H[max(i-1, 0)] or p
            t = (q-r); t = t.normalized() if t.length > 1e-6 else Vector((0, 0, 1)); side = t.cross(d).normalized()*wdt
            vs += [p-side, p+side]
        fs = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(H)-1)]
        o = obj('seam', vs, fs, [m]); 
        if sum((p.normal for p in o.data.polygons), Vector()).dot(d) > 0: o.data.flip_normals()

def details(c, bod, gr):
    pr = Proj([bod]); H, w, belt, z0 = c['len']/2, c['w'], c['belt'], c['z0']; g = c['green']; fz = interp(c['top'], H); rz = interp(c['top'], -H)
    F = Vector((0, 1, 0)); R = Vector((0, -1, 0))
    fx = w*.73
    for s in (-1, 1):
        # headlights wrap round the corner: cast along a diagonal
        d = Vector((-s*.42, 1, 0)).normalized(); top = fz+.035; ht = .115 if c['kind'] != 'coupe' else .075
        def hl(u, v, s=s): 
            x = s*(fx*.56+u*fx*.50); return Vector((x, -H-.6, top-.02-ht*(1-v)*(1-.45*(1-u))-.02*(1-u)))-Vector((-s*.42, 0, 0))*.6
        pr.patch('hl_bezel', lambda u, v: hl(u*1.06-.03, v*1.24-.12), d, 'black', 12, 5, .003)
        pr.patch('hl', hl, d, 'lens', 12, 4, .008)
        pr.patch('led', lambda u, v: hl(.06+u*.88, .74+v*.16), d, 'lamp', 12, 1, .012)
        for q in (.30, .66): pr.patch('proj', lambda u, v: hl(q-.10+u*.20, .16+v*.46), d, 'lamp', 4, 2, .011)
        d2 = Vector((-s*.35, -1, 0)).normalized(); th = .13 if c['kind'] not in ('suv', 'van') else .24
        def tl(u, v, s=s): return Vector((s*(w*.42+u*w*.40), H+.6, rz-.03-th*(1-v)*(.62+.38*u)))-Vector((-s*.35, 0, 0))*.6
        pr.patch('tl_bezel', lambda u, v: tl(u*1.05-.025, v*1.2-.1), d2, 'black', 12, 5, .003)
        pr.patch('tl', tl, d2, 'tail', 12, 4, .008)
        # fog / lower side intake
        def fog(u, v, s=s): return Vector((s*(w*.50+u*w*.20), -H-.6, z0+.17+v*.085*(.5+.5*u)))
        pr.patch('fog', fog, F, 'black', 6, 3, .003)
        # doors
        d3 = Vector((-s, 0, 0)); X = s*(w+.5); fl = z0+.13; bt = belt-.035
        Lf = c['wb'][0]-c['r']-.13; ab = g['b']; Lr = max(g['c']-.05, c['wb'][1]+c['r']+.12)
        pr.seam([V(X, Lf+.1, bt), V(X, Lf+.02, belt-.3), V(X, Lf, fl+.08), V(X, Lf-.07, fl), V(X, ab, fl)], d3)
        pr.seam([V(X, ab, bt), V(X, ab, fl)], d3)
        if c['kind'] != 'coupe': pr.seam([V(X, ab, fl), V(X, Lr+.12, fl), V(X, Lr+.03, fl+.14), V(X, Lr-.08, belt-.35), V(X, Lr-.10, bt)], d3)
        # crease and sill trim
        def sill(u, v): return V(X, c['wb'][0]-c['r']-.10-u*(c['wb'][0]-c['wb'][1]-2*c['r']-.2), z0+.055+v*.055)
        pr.patch('sill', sill, d3, 'black', 20, 2, .006)
        for hL in ([ab+.13] if c['kind'] == 'coupe' else [ab+.13, Lr+.10]):
            p = pr.hit(V(X, hL, belt-.13), d3, .014)
            if p: box('handle', p, (.022, .17, .026), 'paint', .01)
        # mirrors
        mx = Vector((s*(w+.055), -(g['cowl']-.42), belt+.10)); box('mirror', mx, (.19, .10, .125), 'paint', .035)
        box('mirror_arm', mx+Vector((-s*.09, .0, -.055)), (.10, .05, .03), 'black', .01); box('mirror_glass', mx+Vector((0, .051, 0)), (.155, .006, .095), 'chrome', .002)
    # grille, lower intake, plates, bumper seams
    gh = .15 if c['kind'] != 'coupe' else .07
    grille = lambda u, v: Vector(((u*2-1)*w*.37*(.86+.14*v), -H-.6, fz-.105-gh*(1-v)))
    pr.patch('grille', grille, F, 'black', 16, 5, .004)
    for k in range(5): 
        v = (k+.5)/5; pr.patch('slat', lambda u, t: grille(u*.96+.02, v+(t-.5)*.055), F, 'chrome' if k in (0, 4) else 'rim', 14, 1, .013)
    pr.patch('intake', lambda u, v: Vector(((u*2-1)*w*.52*(1-.12*v), -H-.6, z0+.10+v*.12)), F, 'black', 16, 4, .004)
    pr.patch('plate_f', lambda u, v: Vector(((u*2-1)*.17, -H-.6, z0+.245+v*.08)), F, 'plate', 4, 2, .016)
    pr.patch('plate_r', lambda u, v: Vector(((u*2-1)*.17, H+.6, rz-.24+v*.085)), R, 'plate', 4, 2, .014)
    pr.patch('diff', lambda u, v: Vector(((u*2-1)*w*.62, H+.6, z0+.13+v*.13)), R, 'black', 16, 3, .004)
    for s in (-1, 1): 
        p = V(s*w*.48, -H-.03, z0+.10); e = cyl('exh', p.y*-1, p.z, .001, 0, .001, 'chrome', 8); bpy.data.objects.remove(e)
        vs, fs, n = [], [], 16
        for L, r in ((-H-.075, .036), (-H-.075, .030), (-H+.1, .030), (-H+.1, .036)):
            for i in range(n): a = 2*math.pi*i/n; vs.append(V(s*w*.48+r*1.5*math.cos(a), L, z0+.10+r*math.sin(a)))
        for q in range(4): fs += [(q*n+i, q*n+(i+1) % n, ((q+1) % 4)*n+(i+1) % n, ((q+1) % 4)*n+i) for i in range(n)]
        if c['kind'] in ('sedan', 'coupe'): fix_normals(obj('exhaust', vs, fs, ['chrome']))
    D = Vector((0, 0, -1)); hz = 3
    # bonnet and boot shut lines
    hl0, hl1 = g['cowl']+.05, H-.17
    for s in (-1, 1): pr.seam([Vector((s*w*.80, -hl0, hz)), Vector((s*w*.79, -(hl0+.5), hz)), Vector((s*w*.70, -hl1, hz))], D)
    pr.seam([Vector((-w*.70, -hl1, hz)), Vector((0, -hl1-.05, hz)), Vector((w*.70, -hl1, hz))], D)
    if c['kind'] in ('sedan', 'coupe'):
        tl0 = g['tail']-.03
        for s in (-1, 1): pr.seam([Vector((s*w*.74, -tl0, hz)), Vector((s*w*.72, H-.12, hz))], D)
    # tailgate / boot rear seam
    pr.seam([Vector((-w*.78, H+.6, rz-.28)), Vector((w*.78, H+.6, rz-.28))], R)
    # wipers
    for s in (-.42, .22):
        box('wiper', V(s*w+.1, g['cowl']-.035, interp(c['top'], g['cowl'])+.012), (.55, .018, .014), 'black', .004)
    if c['kind'] == 'suv':
        for s in (-1, 1): box('rail', V(s*(w-.33), (g['front']+g['rear'])/2, c['roof']+.03), (.035, 1.9, .035), 'chrome', .012)

def interior(c):
    g, w, b = c['green'], c['w'], c['belt']; zf = c['z0']+.12
    box('floor', V(0, (g['cowl']+g['tail'])/2, b-.13), (w*1.62, g['cowl']-g['tail']-.25, .03), 'interior', 0)
    box('dash', V(0, g['cowl']-.33, b+.0), (w*1.62, .36, .17), 'interior', .05)
    seats = [g['b']+.02] + ([g['c']+.10] if c['kind'] not in ('van','coupe') else [])
    dz = -.11 if c['kind'] == 'coupe' else -.05 if c['kind'] in ('sedan', 'hatch') else 0
    for L in seats:
        for s in (-1, 1):
            o = box('seat', V(s*.37, L-.10, b+.06+dz), (.48, .14, .44), 'interior', .05); h = box('head', V(s*.37, L-.15, b+.36+dz), (.25, .09, .15), 'interior', .04)
    # steering wheel on the left
    vs, fs, n, m = [], [], 20, 6; ctr = V(.37, g['cowl']-.58, b+.10)
    for i in range(n):
        a = 2*math.pi*i/n
        for j in range(m):
            q = 2*math.pi*j/m; r = .175+.014*math.cos(q); p = Vector((r*math.cos(a), .014*math.sin(q), r*math.sin(a))); p.rotate(__import__('mathutils').Euler((-.4, 0, 0))); vs.append(ctr+p)
    for i in range(n):
        for j in range(m): fs.append((i*m+j, ((i+1) % n)*m+j, ((i+1) % n)*m+(j+1) % m, i*m+(j+1) % m))
    fix_normals(obj('steer', vs, fs, ['black']))

def wheel(c, spokes):
    """One wheel centred on the origin, outer face towards +X."""
    r = c['r']; hw = .112; rr = r*.70; n = 36
    def lathe(name, prof, m, n=n):
        vs, fs = [], []; k = len(prof)
        for i in range(n):
            a = 2*math.pi*i/n
            for x, q in prof: vs.append(Vector((x, q*math.cos(a), q*math.sin(a))))
        for i in range(n):
            for j in range(k-1): fs.append((i*k+j, i*k+j+1, ((i+1) % n)*k+j+1, ((i+1) % n)*k+j))
        o = obj(name, vs, fs, [m]); fix_normals(o); return o
    lathe('tyre', [(hw*.86, rr), (hw, rr+.02), (hw*1.04, r*.86), (hw*.94, r*.965), (hw*.78, r), (hw*.3, r*1.002), (hw*.27, r*.985), (hw*.2, r*.985), (hw*.17, r*1.002), (-hw*.17, r*1.002), (-hw*.2, r*.985), (-hw*.27, r*.985), (-hw*.3, r*1.002), (-hw*.78, r), (-hw*.94, r*.965), (-hw, r*.86), (-hw*.86, rr)], 'rubber')
    lathe('barrel', [(hw*.90, rr+.004), (hw*.93, rr-.004), (hw*.86, rr-.018), (hw*.62, rr-.024)], 'rim')
    lathe('barrel2', [(hw*.62, rr-.024), (-hw*.8, rr-.03)], 'black')
    lathe('disc', [(hw*.02, r*.10), (hw*.02, r*.40), (-hw*.06, r*.40)], 'interior', 24)
    lathe('back', [(-hw*.1, .0), (-hw*.1, rr-.02)], 'black', 24)
    lathe('hub', [(hw*.74, 0.0005), (hw*.74, r*.10), (hw*.66, r*.17), (hw*.3, r*.19)], 'rim', 20)
    for i in range(spokes):
        a = 2*math.pi*i/spokes; ww = .50/spokes*r*2.0
        vs = []
        for q, x, wd in ((r*.13, hw*.66, ww*.9), (rr*.6, hw*.60, ww*.62), (rr-.012, hw*.80, ww*.8)):
            for t, dx in ((-1, -.028), (-.55, 0), (.55, 0), (1, -.028)):
                p = Vector((x+dx, t*wd/2, q)); p.rotate(__import__('mathutils').Euler((a, 0, 0))); vs.append(p)
        fs = [(k*4+j, k*4+j+1, (k+1)*4+j+1, (k+1)*4+j) for k in range(2) for j in range(3)]
        o = obj('spoke', vs, fs, ['rim'], smooth=False)
        if sum((p.normal for p in o.data.polygons), Vector()).x < 0: o.data.flip_normals()

def join(name):
    obs = [o for o in bpy.context.collection.objects if o.type == 'MESH' and not o.get('done')]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = bpy.context.active_object; o.name = name; o.data.name = name; o['done'] = 1
    bpy.context.scene.cursor.location = (0, 0, 0); bpy.ops.object.origin_set(type='ORIGIN_CURSOR'); return o

for kind in KINDS or CARS:
    bpy.ops.wm.read_factory_settings(use_empty=True); setup_mats(); c = CARS[kind]; c['kind'] = kind
    b = body(c); gr = greenhouse(c); details(c, b, gr); interior(c); cut_arches(b, c)
    for L in c['wb']:
        for s in (-1, 1): # dark liner inside each arch
            k = cyl('liner', L, c['r']+.01, c['r']+.054, s*(c['w']-.29), s*(c['w']-.03), 'black', 28)
            bm = bmesh.new(); bm.from_mesh(k.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 4 and abs(f.calc_center_median().x) > c['w']-.1], context='FACES')
            bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(k.data); bm.free()
    B = join('Body')
    m = B.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True
    bpy.context.view_layer.objects.active = B; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38)); apply(B)
    wheel(c, {'sedan': 10, 'hatch': 7, 'suv': 5, 'van': 8, 'coupe': 5}[kind]); W = join('Wheel')
    for n, L, s in (('FL', c['wb'][0], 1), ('FR', c['wb'][0], -1), ('RL', c['wb'][1], 1), ('RR', c['wb'][1], -1)):
        o = W.copy(); o.name = 'Wheel_'+n; bpy.context.collection.objects.link(o); o.location = V(s*(c['w']-.115), L, c['r']); o.rotation_euler = (0, 0, 0 if s > 0 else math.pi)
    bpy.data.objects.remove(W)
    for src, n, rt in (('Body', 'BodyLow', .2), ('Wheel_FL', 'WheelLow', .16)):
        o = bpy.data.objects[src]; q = o.copy(); q.data = o.data.copy(); q.name = n; bpy.context.collection.objects.link(q); q.location = (0, 0, 0)
        m = q.modifiers.new('d', 'DECIMATE'); m.ratio = rt; apply(q); print('@@ ', n, len(q.data.polygons))
    tris = sum(len(p.vertices)-2 for o in bpy.context.collection.objects for p in o.data.polygons)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{kind}.glb', export_format='GLB', export_apply=True)
    print('@@', kind, 'tris', tris)
