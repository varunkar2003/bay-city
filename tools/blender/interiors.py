# Walk-in rooms with light baked into one texture each. args: OUTDIR NAME. Door is at y=0, x=0; the room runs to +y.
import bpy, sys, math, random, json
out, name = sys.argv[-2:]; W, D, H = {'safe': (8, 9.5, 2.9), 'wear': (10, 11, 3.6), 'arms': (8, 9, 3.2), 'bar': (10, 11, 3.4)}[name]; R = random.Random(name); mats, solid = {}, []; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
PAL = [(.5,.06,.05),(.65,.38,.06),(.08,.22,.12),(.05,.13,.33),(.62,.58,.5),(.25,.06,.14),(.10,.35,.37),(.05,.05,.06),(.5,.22,.13),(.75,.73,.70)]
def mat(c, r=.6, m=0, e=0):
    k = (tuple(round(v, 3) for v in c), r, m, e)
    if k not in mats:
        M = bpy.data.materials.new('m'); M.use_nodes = True; b = M.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m*.5
        if e: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
        mats[k] = M
    return mats[k]
def box(x, y, z, w, d, h, c, r=.6, m=0, e=0, rot=0, bev=.012, hit=False, rx=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z+h/2), rotation=(rx, 0, rot)); o = bpy.context.active_object; o.scale = (w, d, h); bpy.ops.object.transform_apply(location=False, rotation=False)
    if bev and min(w, d, h) > .04: q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = 2
    o.data.materials.append(mat(c, r, m, e)); 
    if hit: solid.append([round(v, 3) for v in (x, z+h/2, -y, w/2, h/2, d/2)])
    return o
def cyl(x, y, z, r, h, c, ro=.5, m=0, e=0, r2=None, rot=None, n=20):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z+h/2), rotation=rot or (0, 0, 0)); o = bpy.context.active_object; o.data.materials.append(mat(c, ro, m, e)); bpy.ops.object.shade_smooth_by_angle(); return o
def ball(x, y, z, r, c, sz=1, e=0): bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=r, location=(x, y, z)); o = bpy.context.active_object; o.scale.z = sz; o.data.materials.append(mat(c, .6, 0, e)); bpy.ops.object.shade_smooth(); return o
def table(x, y, r=.42, c=(.36,.21,.11)): cyl(x, y, .72, r, .04, c); cyl(x, y, 0, .035, .72, (.05,.05,.05)); cyl(x, y, 0, .24, .025, (.05,.05,.05)); solid.append([x, .37, -y, r*.8, .37, r*.8])
def chair(x, y, a, c=(.28,.16,.08), s=.43):
    dx, dy = math.sin(a), math.cos(a); box(x, y, .43, s, s, .05, c, rot=-a); box(x-dx*s*.46, y-dy*s*.46, .48, s, .035, .44, c, rot=-a); [cyl(x+(i*dy+j*dx)*s*.42, y+(j*dy-i*dx)*s*.42, 0, .016, .43, (.06,.06,.06), n=8) for i in (-1, 1) for j in (-1, 1)]
def plant(x, y, s=1):
    cyl(x, y, 0, .17*s, .34*s, (.5,.45,.4), .8, r2=.21*s)
    for i in range(20): a, t = i*2.4, R.uniform(.25, .95); o = box(x+math.cos(a)*.17*s, y+math.sin(a)*.17*s, .38*s+t*.5*s, .09*s, .015, .44*s, (.05,.16,.05), bev=0); o.rotation_euler = (R.uniform(-.6,.6), R.uniform(-.6,.6), a)
def pend(x, y, z=2.1, c=(.06,.06,.06), p=30): cyl(x, y, z, .18, .18, c, r2=.04); ball(x, y, z+.02, .055, (1,.80,.52), e=20); cyl(x, y, z+.18, .006, H-z-.18, (.03,.03,.03), n=6); lamp(x, y, z-.08, p, (1,.78,.5), .12)
def lamp(x, y, z, p, c, s, sy=None): l = bpy.data.lights.new('a', 'AREA'); l.energy = p; l.color = c; l.shape = 'RECTANGLE'; l.size = s; l.size_y = sy or s; o = bpy.data.objects.new('a', l); o.location = (x, y, z); sc.collection.objects.link(o)
def frame(x, y, z, w, h, side='n'):
    a = {'n': 0, 'w': math.pi/2, 'e': -math.pi/2}[side]; ox, oy = {'n': (0, -.03), 'w': (.03, 0), 'e': (-.03, 0)}[side]; box(x+ox, y+oy, z, w, .04, h, (.05,.045,.04), rot=a); box(x+ox*1.8, y+oy*1.8, z+.04, w-.08, .012, h-.08, (.7,.67,.6), rot=a, bev=0)
    for i in range(3): box(x+ox*2.1+math.cos(a)*(i-1)*w*.22, y+oy*2.1+math.sin(a)*(i-1)*w*.22, z+h*R.uniform(.15,.4), w*.2, .01, h*R.uniform(.25,.5), R.choice(PAL), rot=a, bev=0)
def books(x0, x1, y, z, dep=.2):
    u = x0
    while u < x1-.05: w = R.uniform(.025,.05); box(u+w/2, y, z, w*.92, dep, R.uniform(.2,.3), [v*.75 for v in R.choice(PAL)], bev=0); u += w+.002
def rack(x, y, L, n):
    [cyl(x+s*L/2, y, 0, .018, 1.5, (.6,.6,.6), .2, 1, n=10) for s in (-1, 1)]; box(x, y, 1.48, L+.05, .03, .03, (.6,.6,.6), .2, 1); c = R.choice(PAL); solid.append([x, .75, -y, L/2, .75, .25])
    for i in range(n): box(x-L/2+.06+i*(L-.12)/(n-1), y, .62+R.uniform(0,.13), .045, .44, .80, [v*R.uniform(.6,1.2) for v in (c if R.random() < .5 else R.choice(PAL))], .9)
def manne(x, y, c):
    cyl(x, y, 0, .24, .03, (.5,.5,.5), .3, 1); cyl(x, y, 0, .017, .85, (.5,.5,.5), .3, 1, n=10); cyl(x, y, .8, .16, .30, c, .9, r2=.14); cyl(x, y, 1.1, .14, .44, c, .9, r2=.18); ball(x, y, 1.54, .18, c, .35); cyl(x, y, 1.57, .05, .13, (.8,.76,.7)); ball(x, y, 1.8, .1, (.8,.76,.7), 1.3); cyl(x, y, .28, .20, .54, [v*.6 for v in c], .9, r2=.16); solid.append([x, .9, -y, .22, .9, .22])
def gun(x, y, z, k, side='n'):
    a = {'n': 0, 'w': math.pi/2, 'e': -math.pi/2}[side]; c, s = math.cos(a), math.sin(a); B = lambda u, v, w, h, col, r=.35: box(x+c*u, y+s*u, z+v, w, .035, h, col, r, .8, rot=a, bev=.004); dk, wd = (.035,.036,.04), (.24,.11,.05)
    if k: B(0, .03, .42, .07, dk); B(.40, .055, .42, .022, dk); B(.26, .015, .24, .05, wd if k > 1 else dk); B(-.34, -.02, .30, .10, wd if k > 1 else dk); B(-.10, -.09, .05, .12, dk); B(.06, -.12, .06, .15, dk)
    else: B(0, 0, .2, .045, dk); B(-.07, -.09, .05, .10, dk)
# shell
wall, fl, ce = {'safe': ((.66,.62,.54),(.30,.18,.10),(.80,.79,.76)), 'wear': ((.78,.76,.71),(.42,.30,.20),(.82,.81,.79)), 'arms': ((.33,.35,.32),(.36,.35,.33),(.25,.25,.24)), 'bar': ((.20,.08,.055),(.20,.11,.06),(.06,.05,.05))}[name]
box(0, D/2, -.2, W+.4, D+.4, .2, [v*.5 for v in fl], bev=0); box(0, D/2, H, W+.4, D+.4, .2, ce, .95, bev=0); box(0, D+.1, 0, W+.4, .2, H, wall, .95, bev=0); box(0, -.1, 0, W+.4, .2, H, wall, .95, bev=0); [box(s*(W/2+.1), D/2, 0, .2, D+.4, H, wall, .95, bev=0) for s in (-1, 1)]
if name != 'arms': 
    for i in range(int(W/.18)): k = R.uniform(.75,1.2); box(-W/2+.09+i*.18, D/2, 0, .173, D, .006, [v*k for v in fl], .5, bev=0)
else: [box(-W/2+i*.8, D/2, 0, .012, D, .004, (.2,.2,.19), bev=0) for i in range(11)]; [box(0, i*.8, 0, W, .012, .004, (.2,.2,.19), bev=0) for i in range(12)]
[box(x, y, 0, w, d, .11, [min(1, v*1.15) for v in wall]) for x, y, w, d in ((0, D-.015, W, .03), (-W/2+.015, D/2, .03, D), (W/2-.015, D/2, .03, D))]
box(0, .01, 0, 1.25, .08, 2.25, (.10,.07,.05)); box(0, .05, .03, 1.05, .05, 2.12, (.22,.12,.07) if name != 'arms' else (.25,.27,.28)); ball(.42, .1, 1.05, .035, (.7,.6,.35)); box(0, 1.0, .006, 1.4, .9, .015, (.12,.11,.10), .95)
S = lambda *a, **k: box(*a, hit=True, **k)
if name == 'safe':
    c = (.13,.20,.25); S(-2.4, 4.6, .08, 2.3, .95, .36, c, bev=.06); box(-2.4, 5.0, .32, 2.3, .24, .52, c, bev=.07); [box(-2.4+s*1.06, 4.6, .1, .2, .95, .52, c, bev=.05) for s in (-1, 1)]; [box(-3.0+i*1.2, 4.75, .5, .42, .16, .38, R.choice(PAL), bev=.06, rot=.15) for i in (0, 1)]
    S(-2.4, 3.2, .32, 1.1, .6, .05, (.30,.17,.09)); box(-2.4, 3.2, 0, .9, .45, .32, (.24,.13,.07)); box(-2.1, 3.2, .37, .28, .2, .03, (.6,.1,.08)); cyl(-2.7, 3.15, .37, .04, .09, (.85,.83,.78)); box(-2.4, 3.9, .006, 3.2, 2.9, .015, (.44,.33,.26), .98); box(-2.4, 3.9, .012, 2.9, 2.6, .013, (.55,.47,.40), .98)
    S(-2.4, 1.45, 0, 1.7, .42, .45, (.22,.13,.07)); box(-2.4, 1.45, .5, 1.35, .06, .78, (.015,.015,.018), .2); box(-2.4, 1.485, .53, 1.29, .01, .72, (.12,.22,.36), e=1.2, bev=0)
    S(2.7, 7.6, .1, 1.8, 2.2, .3, (.26,.15,.08)); box(2.7, 7.55, .38, 1.74, 2.15, .22, (.78,.75,.70), .95, bev=.07); box(2.7, 7.1, .5, 1.82, 1.4, .14, (.12,.18,.28), .95, bev=.06); [box(2.28+i*.84, 8.4, .58, .66, .42, .16, (.86,.84,.80), .95, bev=.07) for i in (0, 1)]; box(2.7, D-.08, .2, 2.0, .1, 1.1, (.24,.14,.07)); S(1.4, 8.7, 0, .48, .45, .52, (.26,.15,.08)); cyl(1.4, 8.7, .52, .07, .16, (.5,.45,.4)); cyl(1.4, 8.7, .68, .16, .22, (1,.78,.5), e=5, r2=.11); lamp(1.4, 8.7, 1.1, 10, (1,.76,.5), .2)
    S(-1.9, D-.32, 0, 3.4, .62, .88, (.36,.42,.40)); box(-1.9, D-.34, .88, 3.46, .68, .045, (.10,.10,.10), .2); box(-1.9, D-.2, 1.5, 3.4, .36, .74, (.36,.42,.40)); [box(-3.3+i*.7, D-.64, .1, .62, .014, .70, (.40,.46,.44)) for i in range(5)]; [box(-3.3+i*.7, D-.39, 1.54, .62, .014, .66, (.40,.46,.44)) for i in range(5)]; S(.25, D-.36, 0, .74, .70, 1.95, (.68,.69,.70), .3, .9); box(-1.4, D-.34, .93, .62, .5, .012, (.02,.02,.02), .1); cyl(-1.5, D-.3, .94, .11, .14, (.6,.6,.6), .3, 1); table(-1.6, 7.3, .55); chair(-2.35, 7.3, 1.57); chair(-.85, 7.3, -1.57); cyl(-1.6, 7.3, .76, .14, .07, (.75,.72,.66), r2=.2); [ball(-1.62+i*.08, 7.28+.05*(i%2), .85, .045, R.choice([(.6,.08,.04),(.75,.35,.03)])) for i in range(3)]
    S(3.35, 3.4, .74, .75, 1.6, .04, (.30,.17,.09)); [box(3.35, 3.4+s*.76, 0, .7, .04, .74, (.1,.1,.1)) for s in (-1, 1)]; box(3.55, 3.4, .92, .04, .72, .42, (.015,.015,.018), .2); box(3.522, 3.4, .94, .01, .68, .38, (.10,.25,.42), e=1.5, bev=0); cyl(3.55, 3.4, .78, .03, .15, (.05,.05,.05)); chair(2.65, 3.4, 1.57, (.06,.06,.07), .5); [box(3.85, 1.2, z, .28, 1.5, .03, (.24,.14,.07)) for z in (.4, .8, 1.2, 1.6, 2.0)]; solid.append([3.85, 1, -1.2, .15, 1, .75])
    for z in (.43, .83, 1.23, 1.63):
        u = .5
        while u < 1.85: w = R.uniform(.025,.05); box(3.85, u, z, .2, w*.92, R.uniform(.2,.3), [v*.75 for v in R.choice(PAL)], bev=0); u += w+.002
    frame(-2.4, D, 0, .1, .1) if 0 else None; frame(-W/2, 4.4, 1.35, 1.3, .85, 'w'); frame(W/2, 5.4, 1.4, .7, .9, 'e'); plant(-3.5, 2.0, 1.4); plant(3.5, 5.6, 1.1); pend(-1.6, 7.3, 1.75, (.5,.2,.05), 25); pend(-2.4, 3.6, 2.2, (.75,.70,.6), 45); lamp(1.4, 3, H-.05, 60, (1,.86,.70), 1.2)
if name == 'wear':
    [rack(x, y, 1.7, 20) for x, y in ((-3.2, 3.2), (-3.2, 5.0), (-3.2, 6.8), (3.2, 3.2), (3.2, 5.0))]; [manne(x, y, c) for x, y, c in ((-1.3, 1.9, (.5,.06,.05)), (1.6, 1.7, (.06,.07,.10)), (2.5, 1.5, (.68,.60,.46)), (-2.2, 1.6, (.08,.22,.24)))]
    S(0, 4.4, 0, 1.5, .9, .76, (.52,.40,.28)); [box(-.5+(i%4)*.34, 4.2+(i//4)*.4, .76, .28, .34, .05+.035*(i%3), R.choice(PAL), .95) for i in range(8)]; S(.4, 9.0, 0, 3.0, .7, 1.05, (.24,.15,.09)); box(.4, 8.97, 1.05, 3.1, .8, .05, (.74,.72,.68), .3); box(1.3, 9.0, 1.1, .36, .28, .26, (.05,.05,.05)); box(1.3, 9.1, 1.36, .4, .03, .28, (.02,.02,.02), rx=-.2)
    for i in range(5):
        for z in (.9, 1.5, 2.1): box(-3.9+i*1.0, D-.2, z, .95, .36, .03, (.40,.28,.18)); [box(-4.2+i*1.0+j*.3, D-.2, z+.03, .26, .3, .07+.04*R.randint(0, 3), R.choice(PAL), .95) for j in range(3)]
    solid.append([-1.9, 1, -(D-.2), 2.5, 1, .2]); [box(x, D-.05, .15, 1.0, .05, 2.2, (.78,.80,.82), .1, 1) for x in (2.3, 3.6)]; [S(x+.66, D-.8, 0, .06, 1.6, 2.3, (.70,.67,.6)) for x in (1.0, 2.3, 3.6)]; box(4.55, 6.9, 0, .6, 1.8, .44, (.30,.12,.09), .95, bev=.05); solid.append([4.55, .22, -6.9, .3, .22, .9]); frame(W/2, 5.0, 1.6, 1.2, 1.4, 'e'); frame(-W/2, 5.0, 1.8, 1.8, 1.1, 'w'); plant(4.4, 8.3, 1.5); plant(-4.4, .8, 1.4)
    box(0, D-.05, 2.75, 3.2, .06, .5, (.05,.05,.05)); [box(-1.35+i*.3, D-.1, 2.88, .16, .03, .24, (1,.82,.6), e=6, bev=0) for i in range(10)]
    for x in (-2.8, 0, 2.8): box(x, D/2, H-.06, .1, D-1, .05, (.05,.05,.05)); [cyl(x, y, H-.22, .06, .16, (.05,.05,.05), r2=.04) for y in (2, 4, 6, 8.5)]; lamp(x, 3.2, H-.25, 70, (1,.90,.78), .5, 3); lamp(x, 7.6, H-.25, 70, (1,.90,.78), .5, 3)
if name == 'arms':
    S(0, 6.6, 0, 6.2, .75, .96, (.16,.10,.06)); box(0, 6.6, .96, 6.3, .85, .05, (.24,.14,.08), .35); box(0, 6.21, .35, 5.6, .02, .5, (.25,.32,.34), .1); [gun(-2.4+i*.6, 6.6, 1.03, 0) for i in range(9)]; box(2.6, 6.7, 1.01, .34, .28, .26, (.05,.05,.05))
    box(0, D-.05, .95, 7.2, .06, 1.95, (.20,.12,.07)); [box(0, D-.09, 1.0+i*.12, 7.2, .012, .015, (.10,.06,.035), bev=0) for i in range(16)]; [gun(-2.9+c*1.2, D-.14, 1.25+r*.42, 1+(c+r) % 2) for c in range(6) for r in range(4)]; S(0, D-.25, 0, 7.2, .45, .85, (.18,.11,.065)); [box(-3.2+i*.8, D-.485, .08, .72, .015, .7, (.23,.14,.08)) for i in range(9)]
    for s, sd in ((-1, 'w'), (1, 'e')):
        x = s*(W/2-.04); box(x, 3.4, .95, .06, 4.2, 1.7, (.20,.12,.07)); [gun(x-s*.08, 2.0+c*1.35, 1.2+r*.45, 1+(c+r) % 2, sd) for c in range(3) for r in range(3)]; S(s*(W/2-.3), 3.4, 0, .5, 4.2, .85, (.18,.11,.065))
        for i in range(14): box(s*(W/2-.3), 1.6+i*.27, .85, .3, .2, .1+.05*(i%3), R.choice([(.25,.28,.16),(.42,.30,.10),(.35,.08,.05)]), .8)
    S(-1.6, 2.6, 0, 1.0, .7, .5, (.22,.25,.15)); box(-1.6, 2.6, .5, 1.04, .74, .06, (.19,.22,.13)); S(-1.5, 2.5, .56, .7, .5, .34, (.26,.18,.10)); S(1.7, 3.2, 0, .9, .9, .4, (.26,.18,.10)); [cyl(1.45+i*.25, 3.2, .4, .09, .3, (.24,.27,.17)) for i in range(3)]; box(0, D-.12, 2.94, 2.6, .05, .2, (1,.45,.12), e=4)
    for y in (2.4, 5.0, 7.6): box(0, y, H-.1, 4.2, .22, .06, (.92,.96,1), e=5, bev=0); box(0, y, H-.05, 4.3, .3, .05, (.3,.3,.3)); lamp(0, y, H-.14, 75, (.93,.97,1), 4, .2)
if name == 'bar':
    S(.6, 8.6, 0, 7.6, .7, 1.08, (.14,.065,.03)); box(.6, 8.5, 1.08, 7.8, .95, .06, (.085,.035,.018), .25); [box(-3.0+i*.9, 8.235, .12, .8, .02, .84, (.18,.085,.04)) for i in range(9)]; cyl(.6, 8.15, .18, .02, 7.4, (.6,.45,.2), .2, 1, rot=(0, math.pi/2, 0)).location.z = .2
    for r_ in range(3):
        box(.6, D-.18, 1.25+r_*.48, 7.0, .3, .035, (.10,.05,.025)); box(.6, D-.03, 1.22+r_*.48, 7.0, .02, .03, (1,.52,.2), e=10)
        for i in range(48): cyl(-2.75+i*.143, D-.18+R.uniform(-.05,.05), 1.285+r_*.48, .036, R.uniform(.2,.32), R.choice([(.25,.09,.02),(.03,.13,.05),(.5,.45,.4),(.4,.2,.04),(.3,.04,.03)]), .15, n=8)
    S(.6, D-.25, 0, 7.2, .5, .95, (.12,.055,.03))
    for i in range(7): x = -2.4+i; cyl(x, 7.75, .74, .19, .07, (.30,.045,.035)); cyl(x, 7.75, 0, .024, .74, (.55,.55,.55), .2, 1); cyl(x, 7.75, 0, .2, .025, (.55,.55,.55), .2, 1)
    for x, y in ((-1.9, 2.6), (.6, 2.9), (-1.6, 5.2), (1.0, 5.4)): table(x, y, .5, (.17,.08,.04)); chair(x-.72, y, 1.57); chair(x+.72, y, -1.57); cyl(x+.12, y-.1, .76, .045, .13, (.45,.24,.05), .2); cyl(x-.15, y+.05, .76, .045, .08, (.45,.24,.05), .2); pend(x, y, 1.95, (.30,.18,.04), 16)
    for y in (2.4, 4.6): S(4.35, y, 0, .75, 1.7, .46, (.30,.045,.035), bev=.06); box(4.72, y, .46, .2, 1.7, .62, (.30,.045,.035), bev=.06)
    S(-4.2, 5.6, .78, 1.25, 2.3, .12, (.16,.08,.04)); box(-4.2, 5.6, .9, 1.05, 2.1, .012, (.04,.20,.10), .98); [box(-4.2+s*.5, 5.6+t*.95, 0, .12, .12, .8, (.16,.08,.04)) for s in (-1, 1) for t in (-1, 1)]; [ball(-4.35+(i%3)*.12, 5.2+(i//3)*.12, .94, .03, R.choice(PAL)) for i in range(9)]; lamp(-4.2, 5.6, 1.9, 22, (1,.82,.55), .5, 1.6); box(-4.2, 5.6, 1.95, .4, 1.5, .14, (.05,.16,.08))
    [pend(-2.4+i*1.2, 8.4, 2.1, (.30,.18,.04), 12) for i in range(6)]; frame(-W/2, 2.4, 1.3, 1.5, 1.0, 'w'); frame(W/2, 3.5, 1.6, 2.2, .9, 'e'); frame(-W/2, 8.8, 1.4, .8, 1.1, 'w'); box(W/2-.05, 6.6, 1.9, .04, 1.4, .5, (1,.08,.22), e=5); lamp(W/2-.3, 6.6, 2.1, 14, (1,.1,.25), .3, 1.2); lamp(0, 1.6, H-.1, 25, (1,.6,.35), 1)
import time; T0 = time.time(); print('@@ modelled', len(sc.objects), flush=True)
for o in sc.objects: o.select_set(o.type == 'MESH')
bpy.context.view_layer.objects.active = next(o for o in sc.objects if o.type == 'MESH'); bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.active_object; o.name = 'room'; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0012, area_weight=.0); bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('bake', 2048, 2048, float_buffer=True)
for m in o.data.materials: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t
r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 5; r.threads_mode = 'FIXED'; r.threads = 3; r.bake.margin = 3; bpy.ops.object.bake(type='COMBINED', use_clear=True)
sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 88; img.save_render(f'{out}/room_{name}.jpg', scene=sc)
M = bpy.data.materials.new('baked'); o.data.materials.clear(); o.data.materials.append(M)
for p in o.data.polygons: p.material_index = 0
bpy.ops.export_scene.gltf(filepath=f'{out}/room_{name}.glb', export_format='GLB', export_normals=False, use_selection=True); json.dump({'w': W, 'd': D, 'h': H, 'solid': solid}, open(f'{out}/room_{name}.json', 'w')); print('@@', name, len(o.data.polygons), round(time.time()-T0), 's', flush=True)
