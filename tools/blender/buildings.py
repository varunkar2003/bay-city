"""Procedural city buildings with real window depth, storefronts, cornices and rooftop kit.
blender -b --python buildings.py -- OUT.glb
Each building becomes objects  <name>.hi / <name>.lo ; materials are role names the game replaces.
Wall UVs are metres. Glass UVs are (window id + position inside window). Vertex colour tints 'trim'."""
import bpy, sys, math, random
OUT = sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True)
MN = ['wall', 'wall2', 'trim', 'glass', 'shop', 'sign', 'roof']; M = {n: bpy.data.materials.new(n) for n in MN}
for m in M.values(): m.use_nodes = True
W, DK, MET, ST = (.86,.85,.82), (.055,.057,.06), (.42,.44,.46), (.62,.58,.52)

class B:
    def __init__(s, lo): s.v, s.f, s.uv, s.c, s.m, s.lo, s.wid = [], [], [], [], [], lo, 0
    def quad(s, m, p, uv, col=W):
        i = len(s.v); s.v += p; s.f.append((i, i+1, i+2, i+3)); s.uv += uv; s.c += [col]*4; s.m.append(MN.index(m))
    def box(s, m, x0, y0, z0, x1, y1, z1, col=W, bottom=False, top=None):
        P = lambda x, y, z: (x, y, z)
        def q(a, b, c, d, w, h, u=0, v=0, mm=m): s.quad(mm, [a, b, c, d], [(u, v), (u+w, v), (u+w, v+h), (u, v+h)], col)
        dx, dy, dz = x1-x0, y1-y0, z1-z0
        q(P(x0,y0,z0),P(x1,y0,z0),P(x1,y0,z1),P(x0,y0,z1),dx,dz,x0,z0); q(P(x1,y1,z0),P(x0,y1,z0),P(x0,y1,z1),P(x1,y1,z1),dx,dz,x0,z0)
        q(P(x1,y0,z0),P(x1,y1,z0),P(x1,y1,z1),P(x1,y0,z1),dy,dz,y0,z0); q(P(x0,y1,z0),P(x0,y0,z0),P(x0,y0,z1),P(x0,y1,z1),dy,dz,y0,z0)
        q(P(x0,y0,z1),P(x1,y0,z1),P(x1,y1,z1),P(x0,y1,z1),dx,dy,x0,y0,top or m)
        if bottom: q(P(x0,y1,z0),P(x1,y1,z0),P(x1,y0,z0),P(x0,y0,z0),dx,dy)
    def cyl(s, m, x, y, z0, r, h, col, n=12, r2=None):
        r2 = r if r2 is None else r2
        for i in range(n):
            a, b = 2*math.pi*i/n, 2*math.pi*(i+1)/n
            s.quad(m, [(x+r*math.cos(a), y+r*math.sin(a), z0), (x+r*math.cos(b), y+r*math.sin(b), z0), (x+r2*math.cos(b), y+r2*math.sin(b), z0+h), (x+r2*math.cos(a), y+r2*math.sin(a), z0+h)], [(i/n*4, 0), ((i+1)/n*4, 0), ((i+1)/n*4, h), (i/n*4, h)], col)
            if r2 == r: s.quad(m, [(x, y, z0+h), (x+r*math.cos(a), y+r*math.sin(a), z0+h), (x+r*math.cos(b), y+r*math.sin(b), z0+h), (x, y, z0+h)], [(0, 0)]*4, col)
    def side(s, o, r, n):
        """local frame on a facade: P(u, z, d) with d = outward offset"""
        return lambda u, z, d=0: (o[0]+r[0]*u+n[0]*d, o[1]+r[1]*u+n[1]*d, z)
    def lbox(s, P, m, u0, u1, z0, z1, d0, d1, col=W):
        q = lambda a, w, h, u, v: s.quad(m, a, [(u, v), (u+w, v), (u+w, v+h), (u, v+h)], col)
        q([P(u0,z0,d1),P(u1,z0,d1),P(u1,z1,d1),P(u0,z1,d1)], u1-u0, z1-z0, u0, z0)
        q([P(u0,z1,d1),P(u1,z1,d1),P(u1,z1,d0),P(u0,z1,d0)], u1-u0, d1-d0, u0, 0); q([P(u0,z0,d0),P(u1,z0,d0),P(u1,z0,d1),P(u0,z0,d1)], u1-u0, d1-d0, u0, 0)
        q([P(u0,z0,d0),P(u0,z0,d1),P(u0,z1,d1),P(u0,z1,d0)], d1-d0, z1-z0, 0, z0); q([P(u1,z0,d1),P(u1,z0,d0),P(u1,z1,d0),P(u1,z1,d1)], d1-d0, z1-z0, 0, z0)
    def wq(s, P, m, u0, u1, z0, z1, d=0, col=W):
        if u1-u0 > .001 and z1-z0 > .001: s.quad(m, [P(u0,z0,d),P(u1,z0,d),P(u1,z1,d),P(u0,z1,d)], [(u0,z0),(u1,z0),(u1,z1),(u0,z1)], col)
    def gl(s, P, m, u0, u1, z0, z1, d):
        i = s.wid; s.wid += 1; a, b = i % 64, i//64; e = .002
        s.quad(m, [P(u0,z0,d),P(u1,z0,d),P(u1,z1,d),P(u0,z1,d)], [(a+e,b+e),(a+1-e,b+e),(a+1-e,b+1-e),(a+e,b+1-e)], W)

def win_row(s, P, wall, w, z, fh, bays, ww, wh, sill, dep, trim, style):
    bw = w/bays; z0 = z+sill; z1 = z0+wh
    if s.lo:
        s.wq(P, wall, 0, w, z, z+fh)
        for i in range(bays): c = (i+.5)*bw; s.gl(P, 'glass', c-ww/2, c+ww/2, z0, z1, .04)
        return
    s.wq(P, wall, 0, w, z, z0); s.wq(P, wall, 0, w, z1, z+fh)
    for i in range(bays+1):
        a = 0 if i == 0 else (i-.5)*bw+ww/2; b = w if i == bays else (i+.5)*bw-ww/2; s.wq(P, wall, a, b, z0, z1)
    for i in range(bays):
        c = (i+.5)*bw; a, b = c-ww/2, c+ww/2; rc = trim if style != 'plain' else W; rm = 'trim' if style != 'plain' else wall
        for q in ([P(a,z0,0),P(a,z0,-dep),P(a,z1,-dep),P(a,z1,0)], [P(b,z0,-dep),P(b,z0,0),P(b,z1,0),P(b,z1,-dep)]): s.quad(rm, q, [(0,z0),(dep,z0),(dep,z1),(0,z1)], rc)
        s.quad(rm, [P(a,z0,0),P(b,z0,0),P(b,z0,-dep),P(a,z0,-dep)], [(a,0),(b,0),(b,dep),(a,dep)], rc); s.quad(rm, [P(a,z1,-dep),P(b,z1,-dep),P(b,z1,0),P(a,z1,0)], [(a,0),(b,0),(b,dep),(a,dep)], rc)
        s.gl(P, 'glass', a, b, z0, z1, -dep)
        t = .05; g = -dep+.03
        if style == 'sash': s.lbox(P, 'trim', a, b, (z0+z1)/2-t/2, (z0+z1)/2+t/2, -dep, g+.02, trim); s.wq(P, 'trim', a, a+t, z0, z1, g, trim); s.wq(P, 'trim', b-t, b, z0, z1, g, trim); s.wq(P, 'trim', a, b, z1-t, z1, g, trim); s.wq(P, 'trim', a, b, z0, z0+t, g, trim)
        else:
            s.wq(P, 'trim', c-t/2, c+t/2, z0, z1, g, DK)
            if ww > 2: s.wq(P, 'trim', a+ww/4-t/2, a+ww/4+t/2, z0, z1, g, DK); s.wq(P, 'trim', b-ww/4-t/2, b-ww/4+t/2, z0, z1, g, DK)
            s.wq(P, 'trim', a, b, z0, z0+t, g, DK)
        if style == 'sash': s.lbox(P, 'trim', a-.12, b+.12, z0-.12, z0, 0, .10, ST); s.lbox(P, 'trim', a-.14, b+.14, z1, z1+.24, 0, .06, ST)

def shops(s, P, w, h, bays, wall, rnd, col):
    bw = w/bays
    s.wq(P, wall, 0, w, h-.55, h); door = rnd.randrange(bays)
    for i in range(bays):
        a, b = i*bw, (i+1)*bw; pw = .35
        if s.lo: s.wq(P, wall, a, b, 0, h-.55); s.gl(P, 'shop', a+pw, b-pw, .5, h-1.35, .04)
        else:
            s.lbox(P, wall, a-pw if i else a, a+pw, 0, h-.55, -.3, .06); 
            if i == bays-1: s.lbox(P, wall, b-pw, b, 0, h-.55, -.3, .06)
            f = DK if col is None else col
            s.wq(P, 'trim', a+pw, b-pw, 0, .5, -.12, f); s.gl(P, 'shop', a+pw, b-pw, .5, h-1.35, -.2)
            s.quad('trim', [P(a+pw,.5,-.12),P(b-pw,.5,-.12),P(b-pw,.5,-.2),P(a+pw,.5,-.2)], [(0,0)]*4, f)
            for k in range(1, 4): u = a+pw+(bw-2*pw)*k/4; s.lbox(P, 'trim', u-.035, u+.035, .5, h-1.35, -.2, -.12, f)
            if i == door: c = (a+b)/2; s.lbox(P, 'trim', c-.62, c-.54, 0, 2.5, -.2, .0, f); s.lbox(P, 'trim', c+.54, c+.62, 0, 2.5, -.2, .0, f); s.lbox(P, 'trim', c-.62, c+.62, 2.42, 2.5, -.2, .0, f); s.gl(P, 'shop', c-.54, c+.54, .08, 2.42, -.08)
        r = rnd.randrange(16); sz0, sz1 = h-1.35, h-.55; d = .10
        s.quad('sign', [P(a+pw,sz0,d),P(b-pw,sz0,d),P(b-pw,sz1,d),P(a+pw,sz1,d)], [(0,1-(r+1)/16),(1,1-(r+1)/16),(1,1-r/16),(0,1-r/16)])
        if not s.lo:
            s.quad('trim', [P(a+pw,sz1,-.2),P(a+pw,sz1,d),P(b-pw,sz1,d),P(b-pw,sz1,-.2)][::-1], [(0,0)]*4, DK); s.quad('trim', [P(a+pw,sz0,-.2),P(b-pw,sz0,-.2),P(b-pw,sz0,d),P(a+pw,sz0,d)], [(0,0)]*4, DK)
            if rnd.random() < .5:
                ac = rnd.choice([(.35,.05,.05),(.05,.16,.10),(.06,.09,.2),(.5,.42,.3)]); z1, z0 = h-1.35, h-1.95
                s.quad('trim', [P(a+pw,z0,1.35),P(b-pw,z0,1.35),P(b-pw,z1,.1),P(a+pw,z1,.1)], [(0,0)]*4, ac); s.quad('trim', [P(b-pw,z0,1.34),P(a+pw,z0,1.34),P(a+pw,z1,.09),P(b-pw,z1,.09)], [(0,0)]*4, ac)
                s.quad('trim', [P(a+pw,z0-.22,1.35),P(b-pw,z0-.22,1.35),P(b-pw,z0,1.35),P(a+pw,z0,1.35)], [(0,0)]*4, ac)

def sides(s, x, y): # centred footprint x*y -> four facades
    a, b = x/2, y/2
    return [(s.side((-a,-b),(1,0),(0,-1)), x), (s.side((a,-b),(0,1),(1,0)), y), (s.side((a,b),(-1,0),(0,1)), x), (s.side((-a,b),(0,-1),(-1,0)), y)]
def rooftop(s, x, y, z, rnd, wall, tank=False, par=1.0, cx=0, cy=0):
    a, b, t = x/2, y/2, .3
    s.quad('roof', [(cx-a,cy-b,z),(cx+a,cy-b,z),(cx+a,cy+b,z),(cx-a,cy+b,z)], [(0,0),(x,0),(x,y),(0,y)])
    for r in ((-a,-b,a,-b+t), (-a,b-t,a,b), (-a,-b+t,-a+t,b-t), (a-t,-b+t,a,b-t)): s.box(wall, cx+r[0], cy+r[1], z, cx+r[2], cy+r[3], z+par, top='trim', col=ST)
    s.box(wall, cx-2, cy+b*.15, z, cx+2, cy+b*.15+3.5, z+2.8, top='roof')
    if s.lo: return
    for _ in range(int(x*y/70)):
        px, py = rnd.uniform(-a+2, a-3), rnd.uniform(-b+1.5, b-3); 
        if abs(px) < 3.4 and b*.15-1.5 < py < b*.15+4.5: continue
        g = rnd.uniform(.38,.55); w, d, h = rnd.uniform(1.2,2.4), rnd.uniform(1,1.8), rnd.uniform(.9,1.6); s.box('trim', cx+px, cy+py, z+.2, cx+px+w, cy+py+d, z+.2+h, (g,g,g*1.02)); s.cyl('trim', cx+px+w/2, cy+py+d/2, z+.2+h, min(w,d)*.36, .12, DK, 12)
    if tank:
        tx, ty = cx-a*.5, cy-b*.45
        for i in (-1,1):
            for j in (-1,1): s.box('trim', tx+i*1.1-.08, ty+j*1.1-.08, z, tx+i*1.1+.08, ty+j*1.1+.08, z+3, DK)
        s.cyl('trim', tx, ty, z+3, 1.75, 3.2, (.22,.13,.07), 16); s.cyl('trim', tx, ty, z+6.2, 1.9, 1.1, (.12,.10,.09), 16, .02)

def fire_escape(s, P, u, z0, fh, n):
    if s.lo: return
    for i in range(n):
        z = z0+i*fh; s.lbox(P, 'trim', u-2, u+2, z-.06, z, 0, 1.2, DK)
        for zz in (z+.5, z+1.0): s.lbox(P, 'trim', u-2, u+2, zz-.02, zz+.02, 1.16, 1.2, DK)
        for k in range(9): q = u-2+k*.5; s.lbox(P, 'trim', q-.012, q+.012, z, z+1, 1.17, 1.19, DK)
        for e in (u-2, u+1.96): s.lbox(P, 'trim', e, e+.04, z+.96, z+1.0, 0, 1.2, DK)
        if i < n-1:
            for k in range(12): t = k/12; s.lbox(P, 'trim', u-1.5+t*2.7, u-1.5+t*2.7+.24, z+t*fh, z+t*fh+.03, .45, 1.05, DK)

def masonry(s, rnd, x, y, floors, fh, bays, style='sash', ww=1.25, wh=1.75, trim=(.75,.72,.66), cornice=True, esc=True, tank=True, shop=True, gh=4.4, balc=False, sc=None):
    for k, (P, w) in enumerate(sides(s, x, y)):
        n = max(2, round(w/bays))
        if shop: shops(s, P, w, gh, max(2, round(w/5.5)), 'wall2', rnd, sc)
        else: win_row(s, P, 'wall2', w, 0, gh, n, ww, wh, 1.3, .22, trim, style)
        s.lbox(P, 'trim', -.12, w+.12, gh-.02, gh+.28, 0, .16, ST)
        for f in range(floors): win_row(s, P, 'wall', w, gh+f*fh, fh, n, ww, wh, .85, .2, trim, style)
        top = gh+floors*fh
        if cornice:
            for (d, h0, h1) in ((.2,-.5,-.15), (.42,-.15,.2), (.62,.2,.42)): s.lbox(P, 'trim', -d, w+d, top+h0, top+h1, -.02, d, trim)
            if not s.lo:
                for q in range(int(w/1.1)): u = (q+.5)*w/int(w/1.1); s.lbox(P, 'trim', u-.12, u+.12, top-.5, top+.2, 0, .5, trim)
        if esc and k in (0, 2): fire_escape(s, P, w*.5, gh+.5, fh, floors)
        if balc:
            bw = w/n
            for f in range(floors):
                for i in range(0, n, 2):
                    c = (i+.5)*bw; z = gh+f*fh+.02
                    s.lbox(P, 'trim', c-1.5, c+1.5, z, z+.16, 0, 1.4, W)
                    if not s.lo: s.lbox(P, 'trim', c-1.5, c+1.5, z+1.1, z+1.15, 1.33, 1.4, DK); s.lbox(P, 'trim', c-1.48, c+1.48, z+.16, z+1.05, 1.35, 1.37, (.32,.38,.40))
    rooftop(s, x, y, gh+floors*fh, rnd, 'wall', tank)
def curtain(s, rnd, x, y, z0, floors, fh, bay, mull=DK, sp=(.10,.12,.14), cx=0, cy=0, fins=True):
    a, b = x/2, y/2
    F = [(s.side((cx-a,cy-b),(1,0),(0,-1)), x), (s.side((cx+a,cy-b),(0,1),(1,0)), y), (s.side((cx+a,cy+b),(-1,0),(0,1)), x), (s.side((cx-a,cy+b),(0,-1),(-1,0)), y)]
    for P, w in F:
        n = round(w/bay); bw = w/n; H = floors*fh
        for f in range(floors):
            z = z0+f*fh; s.wq(P, 'trim', 0, w, z, z+.75, .03, sp)
            for i in range(n): s.gl(P, 'glass', i*bw, (i+1)*bw, z+.75, z+fh, 0)
            if not s.lo: s.lbox(P, 'trim', 0, w, z+.70, z+.78, 0, .10, mull)
        if not s.lo:
            for i in range(n+1): u = min(w-.03, max(.03, i*bw)); s.lbox(P, 'trim', u-.035, u+.035, z0, z0+H, 0, .22 if fins and i % 2 == 0 else .1, mull)
def lobby(s, rnd, x, y, h):
    for P, w in sides(s, x, y):
        n = max(2, round(w/6)); bw = w/n; s.wq(P, 'wall2', 0, w, h-.9, h)
        for i in range(n):
            s.lbox(P, 'wall2', i*bw, i*bw+.9, 0, h-.9, -.3, .12) if not s.lo else s.wq(P, 'wall2', i*bw, i*bw+.9, 0, h-.9)
            s.gl(P, 'shop', i*bw+.9, (i+1)*bw, 0, h-.9, -.25 if not s.lo else 0)
            if not s.lo:
                for k in (1, 2): u = i*bw+.9+(bw-.9)*k/3; s.lbox(P, 'trim', u-.04, u+.04, 0, h-.9, -.25, -.15, DK)

def b_brick(s, r): masonry(s, r, 22, 20, 5, 3.4, 2.9)
def b_brown(s, r): masonry(s, r, 18, 20, 4, 3.5, 2.7, trim=(.52,.47,.40), sc=(.05,.12,.09))
def b_painted(s, r): masonry(s, r, 26, 22, 6, 3.3, 3.1, trim=(.86,.84,.8), ww=1.4)
def b_resid(s, r): masonry(s, r, 26, 22, 9, 3.1, 3.7, style='plain', ww=2.3, wh=2.0, cornice=False, esc=False, tank=False, balc=True)
def b_shoprow(s, r): masonry(s, r, 34, 18, 1, 3.6, 3.2, trim=(.8,.78,.72), esc=False, tank=False)
def b_office(s, r): masonry(s, r, 30, 26, 12, 3.6, 3.7, style='plain', ww=3.1, wh=1.9, cornice=False, esc=False, tank=False, gh=5)
def b_hotel(s, r): masonry(s, r, 28, 24, 14, 3.3, 3.2, trim=(.80,.75,.64), ww=1.5, wh=2.0, esc=False, gh=5.2)
def b_deco(s, r):
    lobby(s, r, 34, 34, 6.5); z = 6.5
    for x, fl in ((34, 8), (27, 9), (20, 8)):
        for P, w in sides(s, x, x):
            n = round(w/2.8)
            for f in range(fl): win_row(s, P, 'wall', w, z+f*3.6, 3.6, n, 1.35, 2.35, .7, .3, (.55,.5,.42), 'plain')
            if not s.lo:
                for i in range(n+1): u = min(w-.35, max(.35, i*w/n)); s.lbox(P, 'wall', u-.35, u+.35, z, z+fl*3.6+1.4, 0, .28)
        z += fl*3.6; rooftop(s, x, x, z, r, 'wall', False) if x == 20 else s.quad('roof', [(-x/2,-x/2,z),(x/2,-x/2,z),(x/2,x/2,z),(-x/2,x/2,z)], [(0,0),(x,0),(x,x),(0,x)])
    for i, w in enumerate((8, 5.5, 3)): s.box('wall', -w/2, -w/2, z+i*4, w/2, w/2, z+(i+1)*4)
    s.cyl('trim', 0, 0, z+12, .35, 14, MET, 8, .04)
def b_tower(s, r):
    lobby(s, r, 32, 32, 7); curtain(s, r, 32, 32, 7, 30, 3.9, 2.0); rooftop(s, 32, 32, 7+30*3.9, r, 'wall2', par=2.2)
def b_tower2(s, r):
    lobby(s, r, 38, 30, 6); curtain(s, r, 38, 30, 6, 5, 3.9, 2.4, (.5,.52,.54), (.35,.37,.38)); s.quad('roof', [(-19,-15,25.5),(19,-15,25.5),(19,15,25.5),(-19,15,25.5)], [(0,0),(38,0),(38,30),(0,30)])
    curtain(s, r, 26, 24, 25.5, 19, 3.9, 2.4, (.5,.52,.54), (.35,.37,.38), 3, 0); rooftop(s, 26, 24, 25.5+19*3.9, r, 'wall2', par=1.8, cx=3)
def b_mid(s, r):
    lobby(s, r, 30, 28, 5.5)
    for P, w in sides(s, 30, 28):
        n = round(w/5)
        for f in range(10): win_row(s, P, 'wall', w, 5.5+f*3.8, 3.8, n, 4.3, 2.5, .8, .35, W, 'plain')
    rooftop(s, 30, 28, 5.5+38, r, 'wall')

for name, fn in list(globals().items()):
    if not name.startswith('b_'): continue
    for lo in (False, True):
        s = B(lo); fn(s, random.Random(name)); me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f)
        for m in MN: me.materials.append(M[m])
        me.polygons.foreach_set('material_index', s.m); uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', [c for t in s.uv for c in t])
        ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER'); ca.data.foreach_set('color', [k for c in s.c for k in (*c, 1)])
        o = bpy.data.objects.new(name[2:]+('_lo' if lo else '_hi'), me); bpy.context.collection.objects.link(o)
        print('@@', o.name, 'tris', len(s.f)*2, 'dims', [round(d, 1) for d in o.dimensions])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_vertex_color='ACTIVE', export_all_vertex_colors=True)
