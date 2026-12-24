"""Rocketbox avatar -> game GLB, plus shared animation clips.
blender -b --python people.py -- RAW OUT Name:tris ...   |   -- RAW OUT anim:m | anim:f"""
import bpy, sys, os, glob
from mathutils import Quaternion, Vector, Matrix
RAW, OUT, *JOBS = sys.argv[sys.argv.index('--')+1:]
def load_char(n):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f'{RAW}/people/{n}/{n}.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mesh = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
    for o in list(bpy.data.objects):
        if o not in (arm, mesh): bpy.data.objects.remove(o)
    arm.animation_data_clear(); bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); mesh.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); arm.name = 'Rig'; return arm, mesh
FACE = 'Eye Jaw Lip Tongue Mouth Masseter Caninus Cheek eyebrow Eyebrow Nose'.split()
def char(n, tris):
    arm, me = load_char(n); d = me.data
    keep = {}
    for b in arm.data.bones:
        q = b
        while q.parent and (any(f in q.name for f in FACE) or ('Finger' in q.name and len(q.name.split('Finger')[1]) > 1) or 'Nub' in q.name): q = q.parent
        keep[b.name] = q.name
    gi = {g.index: g.name for g in me.vertex_groups}
    w = [{} for _ in d.vertices]
    for v in d.vertices:
        for g in v.groups: k = keep.get(gi[g.group], gi[g.group]); w[v.index][k] = w[v.index].get(k, 0)+g.weight
    me.vertex_groups.clear(); vg = {}
    for i, x in enumerate(w):
        for k, a in x.items(): (vg.get(k) or vg.setdefault(k, me.vertex_groups.new(name=k))).add([i], a, 'REPLACE')
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for b in list(arm.data.edit_bones):
        if keep.get(b.name, b.name) != b.name: arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')
    tex = {os.path.basename(p)[:-4].split('_', 1)[1]: p for p in glob.glob(f'{RAW}/people/{n}/*.tga')}
    for i, m in enumerate(d.materials):
        part = m.name.split('.')[0].split('_', 1)[1]; nm = bpy.data.materials.new(part); nm.use_nodes = True; nt = nm.node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .62 if part == 'head' else .8
        size = 1024 if tris > 6000 or part == 'body' else 512
        if part+'_color' in tex:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tex[part+'_color']); t.image.scale(size, size); nt.links.new(t.outputs[0], b.inputs['Base Color'])
            if 'opacity' in part: nt.links.new(t.outputs[1], b.inputs['Alpha'])
        if part+'_normal' in tex and 'opacity' not in part:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tex[part+'_normal']); t.image.colorspace_settings.name = 'Non-Color'; t.image.scale(size//2 if tris < 6000 else size, size//2 if tris < 6000 else size)
            k = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], b.inputs['Normal'])
        d.materials[i] = nm
    t0 = sum(len(p.vertices)-2 for p in d.polygons)
    if t0 > tris: 
        m = me.modifiers.new('d', 'DECIMATE'); m.ratio = tris/t0; me.modifiers.move(len(me.modifiers)-1, 0); bpy.context.view_layer.objects.active = me; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{n}.glb', export_format='GLB', export_animations=False, export_image_format='WEBP', export_image_quality=82, export_all_influences=False)
    print('@@', n, 'tris', t0, '->', len(d.polygons), 'bones', len(arm.data.bones), [m.name for m in d.materials], [round(v, 2) for v in me.dimensions], os.path.getsize(f'{OUT}/{n}.glb')//1024, 'KB')
CLIPS = {'m': dict(idle='m_idle_neutral_01', walk='m_walk_neutral', run='m_run_neutral', sprint='m_run_fast_01', sit='m_sit'), 'f': dict(idle='f_idle_neutral_02', walk='f_walk_neutral', run='f_run_neutral')}
def anims(sex):
    arm, me = load_char('Male_Adult_09' if sex == 'm' else 'Female_Adult_01'); bpy.data.objects.remove(me)
    skip = lambda n: any(f in n for f in FACE) or 'Nub' in n or ('Finger' in n and len(n.split('Finger')[1]) > 1)
    bones = [b.name for b in arm.data.bones if not skip(b.name)]; rest = {b.name: b.matrix_local.to_quaternion() for b in arm.data.bones}; par = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}; head = {b.name: b.matrix_local.translation.copy() for b in arm.data.bones}
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    arm.animation_data_create(); sc = bpy.context.scene; sc.render.fps = 30
    for clip, f in CLIPS[sex].items():
        p = f'{RAW}/anim/{f}.fbx'
        if not os.path.exists(p): print('@@ missing', p); continue
        before = set(bpy.data.objects); acts = set(bpy.data.actions); bpy.ops.import_scene.fbx(filepath=p); new = [o for o in bpy.data.objects if o not in before]
        A = next(o for o in new if o.type == 'ARMATURE' and 'Bip01' in o.name); f0, f1 = map(int, A.animation_data.action.frame_range)
        if clip in ('sit',): f1 = f0+1
        S = []
        for fr in range(f0, f1+1):
            sc.frame_set(fr); mw = A.matrix_world
            S.append(({b: (mw@A.pose.bones[b].matrix).to_quaternion() for b in bones}, (mw@A.pose.bones[bones[0]].matrix).translation.copy()))
        travel = S[-1][1]-S[0][1]; n = len(S)-1; loop = clip in ('walk', 'run', 'sprint')
        act = bpy.data.actions.new(clip); arm.animation_data.action = act; prev = {}
        for i, (Q, loc) in enumerate(S):
            for b in bones:
                P = par[b]; q = Q[b]
                rel = (rest[P].inverted()@rest[b]).inverted()@(Q[P].inverted()@q) if P in Q else rest[b].inverted()@q
                if b in prev and prev[b].dot(rel) < 0: rel.negate()
                prev[b] = rel.copy(); arm.pose.bones[b].rotation_quaternion = rel; arm.pose.bones[b].keyframe_insert('rotation_quaternion', frame=i)
            l = loc.copy(); base = S[0][1]; k = i/n
            l.x -= base.x+(travel.x*k if loop else 0); l.y -= base.y+(travel.y*k if loop else 0)
            arm.pose.bones[bones[0]].location = rest[bones[0]].inverted()@(l-head[bones[0]]); arm.pose.bones[bones[0]].keyframe_insert('location', frame=i)
        tr = arm.animation_data.nla_tracks.new(); tr.name = clip; tr.strips.new(clip, 0, act); arm.animation_data.action = None
        print('@@ clip', sex, clip, 'frames', n, 'speed', round(travel.length/(n/30), 2), 'pelvis z', round(S[0][1].z, 2))
        for o in new: bpy.data.objects.remove(o)
        for a in set(bpy.data.actions)-acts-{act}: bpy.data.actions.remove(a)
    sc.frame_set(0)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/anim_{sex}.glb', export_format='GLB', export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=True)
for j in JOBS:
    a, b = j.split(':'); anims(b) if a == 'anim' else char(a, int(b))
