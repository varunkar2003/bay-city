# Renders furnished rooms once; the window shader re-projects them with correct depth. args: OUTDIR START STEP
import bpy, sys, math, random
out, start, step = sys.argv[-3], int(sys.argv[-2]), int(sys.argv[-1])
NAMES = ['grocery', 'clothes', 'cafe', 'books', 'laundry', 'salon', 'records', 'bar', 'living', 'bedroom', 'office', 'kitchen', 'living2', 'meeting', 'study', 'empty']
PAL = [(.55,.06,.05),(.75,.42,.05),(.08,.25,.12),(.05,.14,.38),(.7,.66,.55),(.28,.05,.16),(.85,.75,.2),(.1,.4,.42),(.06,.06,.07),(.6,.25,.15)]
def build(ix):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; R = random.Random(ix*7+3); name = NAMES[ix]; shop = ix < 8; W, H, D = (4.2, 2.8, 5.) if shop else (2.4, 2.4, 3.3); mats = {}
    def mat(c, r=.55, m=0, e=0):
        k = (tuple(round(v, 3) for v in c), r, m, e)
        if k not in mats:
            M = bpy.data.materials.new('m'); M.use_nodes = True; b = M.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
            if e: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
            mats[k] = M
        return mats[k]
    def box(x, y, z, w, d, h, c, r=.55, m=0, e=0, rot=0, bev=.012):  # x,y centre, z bottom
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z+h/2), rotation=(0, 0, rot)); o = bpy.context.active_object; o.scale = (w, d, h); bpy.ops.object.transform_apply(location=False, rotation=False)
        if min(w, d, h) > .05 and bev: q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = 2
        o.data.materials.append(mat(c, r, m, e)); return o
    def cyl(x, y, z, r, h, c, ro=.4, m=0, e=0, r2=None, rot=None, n=24):
        bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z+h/2), rotation=rot or (0, 0, 0)); o = bpy.context.active_object; o.data.materials.append(mat(c, ro, m, e)); bpy.ops.object.shade_smooth_by_angle() if hasattr(bpy.ops.object, 'shade_smooth_by_angle') else None; return o
    def ball(x, y, z, r, c, sz=1, ro=.6): bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=r, location=(x, y, z)); o = bpy.context.active_object; o.scale.z = sz; o.data.materials.append(mat(c, ro)); bpy.ops.object.shade_smooth(); return o
    def shelf(x0, x1, y, z0, z1, rows, dep=.32, fill='prod', c=(.35,.24,.14)):
        box((x0+x1)/2, y, z0, x1-x0, .03, z1-z0, c); sp = (z1-z0)/rows
        for i in range(rows):
            z = z0+i*sp; box((x0+x1)/2, y-dep/2, z, x1-x0, dep, .03, c); u = x0+.05
            while u < x1-.06:
                if fill == 'book': w, h = R.uniform(.025,.05), sp*R.uniform(.55,.85); cc = [v*.7 for v in R.choice(PAL)]
                elif fill == 'vinyl': w, h = .28, .28; cc = R.choice(PAL)
                else: w, h = R.uniform(.07,.15), sp*R.uniform(.35,.75)
                if fill == 'prod':
                    cc = R.choice(PAL); n = R.randint(1, 4)
                    for _ in range(n):
                        if u+w > x1-.04: break
                        (cyl(u+w/2, y-dep*.6, z+.03, w*.42, h, cc, .35, n=12) if w < .1 else box(u+w/2, y-dep*.6, z+.03, w*.92, .16, h, cc, .45, bev=.006)); u += w
                    u += .02; continue
                if u+w > x1-.03: break
                box(u+w/2, y-dep*.5, z+.03, w*.9, .2 if fill == 'book' else .02, h, cc, .6, bev=0); u += w+(.02 if fill == 'vinyl' else .002)
        for x in (x0, x1): box(x, y-dep/2, z0, .03, dep, z1-z0, c)
    def table(x, y, r=.36, c=(.45,.29,.16)): cyl(x, y, .72, r, .035, c, .35); cyl(x, y, 0, .03, .72, (.05,.05,.05), .4, .8); cyl(x, y, 0, .2, .02, (.05,.05,.05), .4, .8)
    def chair(x, y, a, c=(.08,.08,.08), s=.42):
        dx, dy = math.sin(a), math.cos(a); box(x, y, .44, s, s, .05, c, rot=-a); box(x-dx*s*.46, y-dy*s*.46, .49, s, .035, .42, c, rot=-a)
        for i in (-1, 1):
            for j in (-1, 1): cyl(x+(i*dy+j*dx)*s*.42, y+(j*dy-i*dx)*s*.42, 0, .015, .44, (.06,.06,.06), .4, .7, n=8)
    def plant(x, y, s=1):
        cyl(x, y, 0, .15*s, .3*s, (.5,.45,.4), .7, r2=.19*s)
        for i in range(16):
            a, t = i*2.4, R.uniform(.25, .9); o = box(x+math.cos(a)*.16*s, y+math.sin(a)*.16*s, .35*s+t*.5*s, .09*s, .02, .42*s, (.05,.17,.05), .5, bev=0, rot=a); o.rotation_euler = (R.uniform(-.6,.6), R.uniform(-.6,.6), a)
    def pend(x, y, z=2.0, c=(.06,.06,.06)): cyl(x, y, z, .16, .16, c, .4, r2=.04); ball(x, y, z+.02, .05, (1,.8,.5)).data.materials[0] = mat((1,.78,.48), .5, 0, 25); cyl(x, y, z+.16, .006, H-z-.16, (.03,.03,.03), n=6)
    def frame(x, z, w, h, c): box(x, D-.03, z, w, .04, h, (.05,.045,.04)); box(x, D-.055, z+.04, w-.08, .01, h-.08, c, .7, bev=0); box(x+w*.1, D-.062, z+h*.3, w*.35, .006, h*.35, R.choice(PAL), .7, bev=0)
    wall = R.choice([(.72,.67,.58),(.62,.66,.66),(.78,.74,.68),(.50,.56,.50),(.70,.55,.44)]); fl = (.36,.23,.13) if not shop or ix in (2,3,6,7) else (.52,.51,.48)
    if name == 'bar': wall = (.16,.07,.05)
    if name in ('laundry', 'salon', 'grocery'): wall = (.80,.81,.78)
    box(W/2, D/2, -.1, W+.2, D+.4, .1, fl, .35, bev=0); box(W/2, D/2, H, W+.2, D+.4, .1, (.78,.77,.74) if name != 'bar' else (.07,.06,.06), .9, bev=0); box(W/2, D+.05, 0, W+.2, .1, H, wall, .9, bev=0); box(-.05, D/2, 0, .1, D, H, wall, .9, bev=0); box(W+.05, D/2, 0, .1, D, H, wall, .9, bev=0); box(W/2, D-.01, 0, W, .03, .1, (.8,.79,.76), bev=0)
    if fl[0] < .4:
        for i in range(int(W/.16)): k = R.uniform(.75,1.2); box(i*.16+.08, D/2, 0, .152, D, .004, [v*k for v in fl], .35, bev=0)
    else:
        for i in range(8): box(i*.6, D/2, 0, .012, D, .003, (.3,.3,.29), bev=0); box(W/2, i*.7, 0, W, .012, .003, (.3,.3,.29), bev=0)
    if name == 'grocery':
        shelf(.2, W-.2, D-.03, 0, 2.2, 6); shelf(.0, .02, 1, 0, .1, 1)
        for x in (1.15, 2.95):
            for s in (0, 1): shelf(x-.55, x+.55, 2.6+s*.7, 0, 1.45, 4)
        box(3.5, 1.0, 0, .9, .6, .95, (.55,.52,.46)); box(3.5, .95, .95, .3, .25, .22, (.05,.05,.05)); 
        for i in range(24): ball(.35+(i%6)*.15, .75+(i//6)*.15, .82, .07, R.choice([(.6,.08,.04),(.75,.35,.03),(.3,.5,.08)]))
        box(.72, 1.0, 0, 1.0, .7, .76, (.3,.2,.11))
    if name == 'clothes':
        for x, y in ((.8, 3.2), (3.3, 3.4), (2.1, 4.4)):
            cyl(x-.6, y, 0, .015, 1.45, (.6,.6,.6), .2, 1); cyl(x+.6, y, 0, .015, 1.45, (.6,.6,.6), .2, 1); box(x, y, 1.44, 1.24, .025, .025, (.6,.6,.6), .2, 1); c = R.choice(PAL)
            for i in range(15): box(x-.54+i*.077, y, .62+R.uniform(0,.12), .045, .42, .76, [v*R.uniform(.6,1.2) for v in (c if R.random() < .5 else R.choice(PAL))], .85, bev=.01)
        for x, c in ((.75, (.55,.06,.05)), (1.75, (.06,.07,.09)), (3.35, (.75,.68,.55))):
            cyl(x, .75, 0, .2, .02, (.5,.5,.5), .3, 1); cyl(x, .75, 0, .015, .8, (.5,.5,.5), .3, 1); cyl(x, .75, .75, .15, .28, c, .85, r2=.13); cyl(x, .75, 1.03, .13, .42, c, .85, r2=.17); ball(x, .75, 1.45, .17, c, .35); cyl(x, .75, 1.48, .05, .12, (.8,.76,.7)); ball(x, .75, 1.7, .1, (.8,.76,.7), 1.3); cyl(x, .75, .28, .19, .5, [v*.6 for v in c], .9, r2=.15)
        box(2.4, 2.2, 0, 1.1, .6, .75, (.6,.5,.38)); [box(2.05+i*.23, 2.2, .75, .2, .3, .05+.03*(i%3), R.choice(PAL), .9) for i in range(4)]; frame(2.1, 1.5, 1.2, .8, (.8,.78,.72))
    if name == 'cafe':
        box(2.6, 4.0, 0, 2.8, .6, 1.05, (.22,.13,.07)); box(2.6, 3.95, 1.05, 2.9, .7, .05, (.75,.73,.70), .15); box(3.3, 3.9, 1.1, .6, .4, .42, (.6,.6,.62), .2, 1); [cyl(1.5+i*.12, 3.9, 1.1, .04, .1, (.85,.83,.78)) for i in range(6)]; box(2.2, 3.85, 1.1, .7, .4, .3, (.75,.85,.88), .05); shelf(1.4, 3.9, D-.03, 1.45, 2.3, 2)
        for x, y in ((.9, 1.0), (3.1, 1.2), (.9, 2.7), (2.7, 2.5)): table(x, y); chair(x-.5, y, math.pi/2, (.35,.2,.1)); chair(x+.5, y, -math.pi/2, (.35,.2,.1)); cyl(x+.08, y-.08, .755, .035, .07, (.9,.88,.84))
        [pend(x, 3.6) for x in (1.6, 2.6, 3.6)]; pend(.9, 1.6); plant(.35, 4.5, 1.3); box(2.6, D-.04, 2.32, 2.2, .03, .4, (.03,.035,.03))
    if name == 'books':
        shelf(.1, W-.1, D-.03, 0, 2.5, 7, fill='book')
        for x in (.9, 3.3): shelf(x-.65, x+.65, 3.0, 0, 1.6, 4, fill='book')
        box(2.1, 1.3, 0, 1.6, .8, .74, (.30,.18,.09))
        for i in range(12): [box(1.45+(i%6)*.26, 1.1+(i//6)*.36, .74+k*.035, .18, .25, .033, R.choice(PAL), .6, rot=R.uniform(-.2,.2), bev=0) for k in range(R.randint(1,5))]
        chair(.6, 1.5, .6, (.35,.08,.06), .6); pend(2.1, 1.4, 1.9)
    if name == 'laundry':
        for i in range(6):
            for z in (0, .95):
                x = .4+i*.68; box(x, D-.35, z, .64, .7, .92, (.80,.82,.84), .25); cyl(x, D-.71, z+.45-.02, .22, .04, (.6,.62,.65), .2, 1, rot=(math.pi/2, 0, 0)); cyl(x, D-.735, z+.45-.02, .17, .03, (.02,.03,.05), .05, rot=(math.pi/2, 0, 0)); box(x, D-.71, z+.78, .5, .02, .1, (.1,.12,.15))
        box(2.1, 2.4, 0, 2.2, .7, .82, (.85,.85,.83)); [box(1.4+i*.5, 2.4, .82, .34, .3, .14, R.choice(PAL), .9) for i in range(3)]
        for i in range(5): chair(.5+i*.6, .9, math.pi, (.65,.25,.05))
        box(W-.25, 3.2, 0, .45, .8, 1.75, (.55,.05,.05)); box(W/2, D-.03, 2.1, 2.6, .03, .4, (.05,.2,.5))
    if name == 'salon':
        for i in range(3):
            x = .75+i*1.35; box(x, D-.04, .95, .85, .03, 1.35, (.9,.9,.92), .02, 1); box(x, D-.2, .8, 1.0, .35, .05, (.35,.22,.13)); cyl(x, 3.6, 0, .22, .04, (.6,.6,.6), .2, 1); cyl(x, 3.6, 0, .05, .45, (.6,.6,.6), .2, 1); box(x, 3.6, .45, .58, .55, .14, (.05,.05,.05), .35); box(x, 3.36, .58, .54, .12, .6, (.05,.05,.05), .35); box(x, D-.05, 2.32, .85, .05, .06, (1,.93,.82), e=12)
        box(1.0, 1.2, 0, 1.4, .5, .42, (.12,.28,.27), .8); box(1.0, 1.0, .42, 1.4, .14, .4, (.12,.28,.27), .8); plant(2.1, 1.0, 1.4); box(3.4, 1.3, 0, 1.0, .5, 1.05, (.75,.72,.66))
    if name == 'records':
        shelf(.15, W-.15, D-.03, 1.0, 2.5, 4, .1, 'vinyl', (.06,.06,.06))
        for x in (1.0, 3.1):
            for y in (2.0, 3.4): box(x, y, 0, 1.3, .75, .8, (.40,.26,.14)); [box(x-.58+i*.05, y, .72, .012, .6, .28, R.choice(PAL), .5, bev=0) for i in range(24)]
        box(2.1, D-.4, 0, 3.6, .5, .85, (.1,.08,.07)); [cyl(1.2+i*1.7, D-.4, .87, .15, .02, (.02,.02,.02), .2) for i in range(2)]; box(.5, .9, 0, .5, .4, 1.1, (.04,.04,.04)); [pend(x, 2.6, 2.1, (.5,.07,.04)) for x in (1, 3.1)]
    if name == 'bar':
        box(2.1, 3.7, 0, 3.8, .6, 1.08, (.20,.09,.04)); box(2.1, 3.6, 1.08, 3.9, .8, .06, (.10,.045,.02), .12)
        for r in range(3):
            box(2.1, D-.15, 1.2+r*.42, 3.6, .25, .03, (.12,.06,.03)); box(2.1, D-.02, 1.2+r*.42, 3.6, .02, .03, (1,.55,.2), e=14)
            for i in range(30): cyl(.4+i*.118, D-.15, 1.23+r*.42, .032, R.uniform(.18,.3), R.choice([(.25,.09,.02),(.03,.13,.05),(.5,.45,.4),(.4,.2,.04)]), .08, n=10)
        for i in range(5): cyl(.6+i*.75, 2.95, .72, .17, .06, (.35,.05,.04), .5); cyl(.6+i*.75, 2.95, 0, .02, .72, (.6,.6,.6), .2, 1); cyl(.6+i*.75, 2.95, 0, .17, .02, (.6,.6,.6), .2, 1)
        [pend(.8+i*.87, 3.5, 1.85, (.35,.22,.05)) for i in range(4)]; table(.9, 1.2); table(3.1, 1.3); chair(1.4, 1.2, -1.57); chair(2.6, 1.3, 1.57)
    if name.startswith('living'):
        c = (.18,.24,.30) if name == 'living' else (.45,.20,.11); box(1.2, 2.7, .08, 1.7, .8, .34, c, .95, bev=.05); box(1.2, 3.05, .3, 1.7, .22, .5, c, .95, bev=.06); [box(.42+i*1.56, 2.7, .1, .18, .8, .5, c, .95, bev=.05) for i in (0, 1)]; [box(.85+i*.7, 2.8, .5, .36, .14, .32, R.choice(PAL), .95, bev=.05) for i in (0, 1)]
        box(1.2, 1.5, .3, .9, .5, .05, (.35,.22,.12)); box(1.2, 1.5, 0, .7, .35, .3, (.3,.18,.1)); box(1.2, 1.8, .0, 1.9, 1.8, .012, (.5,.42,.35), .95, bev=0); frame(1.2, 1.25, .95, .65, (.75,.7,.62)); cyl(2.15, 2.9, 0, .015, 1.45, (.1,.1,.1), n=8); cyl(2.15, 2.9, 1.4, .18, .25, (1,.78,.5), e=5, r2=.12); plant(.25, 1.4, .9)
    if name == 'bedroom':
        box(1.1, 2.3, .1, 1.5, 1.8, .3, (.3,.19,.1)); box(1.1, 2.25, .4, 1.45, 1.75, .18, (.8,.78,.74), .95, bev=.05); box(1.1, 1.8, .5, 1.5, 1.0, .12, (.16,.25,.35), .95, bev=.05); [box(.75+i*.7, 2.95, .56, .55, .35, .14, (.88,.86,.82), .95, bev=.06) for i in (0, 1)]; box(1.1, D-.06, .2, 1.7, .08, 1.0, (.28,.17,.09)); box(2.1, 2.95, 0, .4, .4, .5, (.3,.19,.1)); cyl(2.1, 2.95, .5, .1, .22, (1,.75,.45), e=7, r2=.07); frame(1.1, 1.45, .8, .55, (.6,.62,.6))
    if name in ('office', 'study'):
        for x in ((.65, 1.75) if name == 'office' else (1.2,)): box(x, 2.0, .72, 1.05, .6, .035, (.55,.5,.44)); [box(x+s*.48, 2.0, 0, .04, .55, .72, (.3,.3,.3)) for s in (-1, 1)]; box(x, 2.15, .88, .56, .03, .34, (.02,.02,.02), .2); box(x, 2.133, .9, .52, .005, .3, (.18,.35,.6), e=1.5); cyl(x, 2.15, .75, .02, .15, (.1,.1,.1)); chair(x, 1.45, 0, (.06,.07,.08), .46); box(x+.33, 1.95, .755, .2, .28, .05, (.85,.85,.82))
        shelf(.2, 2.2, D-.03, .0 if name == 'study' else 1.4, 2.1, 5 if name == 'study' else 2, fill='book'); plant(2.15, 2.8, 1)
        if name == 'office': [box(.8+i*.8, 1.6, H-.03, .25, 1.6, .03, (1,.97,.92), e=6, bev=0) for i in (0, 1)]
    if name == 'kitchen':
        box(1.2, D-.3, 0, 2.3, .6, .88, (.70,.72,.68)); box(1.2, D-.32, .88, 2.35, .64, .04, (.1,.1,.1), .15); box(1.2, D-.18, 1.45, 2.3, .34, .68, (.70,.72,.68)); [box(.35+i*.57, D-.605, .1, .5, .012, .7, (.75,.77,.73)) for i in range(4)]; box(.3, D-.33, 0, .6, .66, 1.95, (.7,.71,.72), .25, .9); cyl(1.6, D-.3, .92, .1, .13, (.7,.7,.7), .2, 1); table(1.4, 1.6, .5); chair(.8, 1.6, 1.57, (.55,.4,.25)); chair(2.0, 1.6, -1.57, (.55,.4,.25)); pend(1.4, 1.6, 1.6, (.6,.25,.05))
    if name == 'meeting':
        box(1.2, 1.9, .72, 1.1, 1.9, .05, (.30,.20,.12)); box(1.2, 1.9, 0, .3, 1.2, .72, (.1,.1,.1)); [chair(1.2+s*.75, 1.2+i*.65, -s*1.57, (.07,.07,.08), .44) for s in (-1, 1) for i in range(3)]; box(1.2, D-.04, .95, 1.4, .05, .8, (.02,.02,.02), .2); box(1.2, D-.07, .98, 1.34, .005, .74, (.2,.4,.6), e=1.2); box(1.2, 1.8, H-.04, .3, 1.8, .04, (1,.97,.92), e=6, bev=0)
    if name == 'empty': [box(.4+i*.42, 2.6+R.uniform(-.3,.3), 0, .4, .4, .3+.1*(i%3), (.42,.29,.17), .9, rot=R.uniform(-.3,.3)) for i in range(4)]; box(1.7, 2.9, 0, .7, .05, 1.9, (.75,.73,.7))
    # lights + camera that frames the window opening exactly
    warm = {'bar': (1,.55,.28), 'cafe': (1,.76,.52), 'bedroom': (1,.74,.48)}.get(name, (1,.93,.84) if shop else (1,.84,.66)); pw = {'bar': 28, 'cafe': 70}.get(name, 120 if shop else 42)
    for y in (D*.28, D*.72):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = pw/2; l.color = warm; l.size = W*.5; l.size_y = .5; l.shape = 'RECTANGLE'; o = bpy.data.objects.new('a', l); o.location = (W/2, y, H-.06); sc.collection.objects.link(o)
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.location = (W/2, -D, H/2); co.rotation_euler = (math.pi/2, 0, 0); cam.sensor_fit = 'HORIZONTAL'; cam.angle = 2*math.atan(W/2/D); cam.clip_start = D-.02
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5,.6,.75,1); w.node_tree.nodes['Background'].inputs[1].default_value = .25
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; r.threads_mode = 'FIXED'; r.threads = 3; r.resolution_x, r.resolution_y = 512, 384; ax, ay = W/512, H/384; r.pixel_aspect_x, r.pixel_aspect_y = max(1, ax/ay), max(1, ay/ax); sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.filepath = f'{out}/{ix:02d}.png'; bpy.ops.render.render(write_still=True); print('@@', name, flush=True)
import os
only = [int(v) for v in os.environ.get('ONLY', '').split(',') if v] or list(range(16))
for ix in only[start::step]: build(ix)
