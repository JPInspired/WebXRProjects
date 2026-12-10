# Shared helpers: turn an imported character into one skinned mesh with one atlas texture, game-sized, ready for the Hiroshima crowd.
import bpy, sys, math, os, numpy as np
from mathutils import Vector

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for im in list(bpy.data.images): bpy.data.images.remove(im)

def load_px(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.empty(w*h*4, dtype=np.float32); img.pixels.foreach_get(a)
    return a.reshape(h, w, 4), img

def resize(a, size):
    h, w = a.shape[:2]
    img = bpy.data.images.new("tmp", w, h, alpha=True)
    img.pixels.foreach_set(a.ravel()); img.scale(size, size)
    out = np.empty(size*size*4, dtype=np.float32); img.pixels.foreach_get(out)
    bpy.data.images.remove(img)
    return out.reshape(size, size, 4)

def scaled(a, w, h):
    """The picture a (rows of pixels) made w by h."""
    sh, sw = a.shape[:2]
    if (sw, sh) == (w, h): return a
    img = bpy.data.images.new("tmp", sw, sh, alpha=True)
    img.pixels.foreach_set(a.ravel()); img.scale(w, h)
    out = np.empty(w*h*4, dtype=np.float32); img.pixels.foreach_get(out)
    bpy.data.images.remove(img)
    return out.reshape(h, w, 4)

def import_fbx(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.animation_data: o.animation_data_clear()  # (a leftover one-frame action would put the 0.01 scale back at every scene update)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    return new

def select_only(objs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]

def to_metres(arm, meshes):
    """Bakes the object scale/rotation (the FBX files carry a 0.01 or 0.1 scale and a turn) into the data, so the glb is in metres, upright, facing -Y."""
    for o in meshes + [arm]:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    for e in [o for o in bpy.data.objects if o.type == 'EMPTY']: bpy.data.objects.remove(e)
    select_only(meshes + [arm]); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def bake_pose_as_rest(arm, meshes):
    """The MakeHuman bind pose lives in pose values: apply the modifier on each mesh, make the pose the rest, put the modifier back."""
    for o in meshes:
        select_only([o])
        for m in list(o.modifiers):
            if m.type == 'ARMATURE': bpy.ops.object.modifier_apply(modifier=m.name)
    select_only([arm]); bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.select_all(action='SELECT'); bpy.ops.pose.armature_apply(); bpy.ops.object.mode_set(mode='OBJECT')
    for o in meshes:
        md = o.modifiers.new('Armature', 'ARMATURE'); md.object = arm

def rename_bones(arm, meshes, mapping):
    for old, new in mapping.items():
        if old in arm.data.bones: arm.data.bones[old].name = new
        for o in meshes:
            vg = o.vertex_groups.get(old)
            if vg: vg.name = new

def join(meshes):
    select_only(meshes); bpy.ops.object.join(); return bpy.context.view_layer.objects.active

def clear_normals(o):
    select_only([o])
    try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception: pass
    for p in o.data.polygons: p.use_smooth = True
    for e in o.data.edges: e.use_edge_sharp = False  # (the import marks edges sharp, which splits the shading into flat patches: a smooth cloth looks faceted)

def decimate(o, ratio, protect=None):
    """Reduces the mesh; `protect` is a vertex group (weight 1 = free to simplify, 0 = left alone)."""
    if ratio >= 1: return
    select_only([o])
    md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = ratio
    if protect: md.vertex_group = protect; md.vertex_group_factor = 1.0
    bpy.ops.object.modifier_apply(modifier=md.name)

def tris(o): return sum(len(p.vertices)-2 for p in o.data.polygons)

def pack_atlas(tiles, size=1024, big=None):
    """tiles: list of (key, rgba array, square pow2). Binary-splits a square atlas; with big=<key> that tile takes a whole square of its own on the left and the rest share the right square
    (an atlas twice as wide). Returns the atlas array and {key: (ox, oy, scale_u, scale_v)} in UV units."""
    W = size*2 if big else size
    atlas = np.zeros((size, W, 4), dtype=np.float32); atlas[..., 3] = 1.0
    placed = {}
    rest = list(tiles)
    x_off = 0
    if big:
        bk, ba = next(t for t in tiles if t[0] == big)
        assert ba.shape[0] == size
        atlas[:, 0:size] = ba; placed[bk] = (0.0, 0.0, size/W, 1.0); rest = [t for t in tiles if t[0] != big]; x_off = size
    free = [(x_off, 0, size)]
    for key, a in sorted(rest, key=lambda t: -t[1].shape[0]):
        s = a.shape[0]
        free.sort(key=lambda fr: fr[2])
        spot = next(fr for fr in free if fr[2] >= s)
        free.remove(spot); x, y, fs = spot
        while fs > s:
            fs //= 2
            free += [(x+fs, y, fs), (x, y+fs, fs), (x+fs, y+fs, fs)]
        atlas[y:y+s, x:x+s] = a
        placed[key] = (x/W, y/size, s/W, s/size)
    return atlas, placed

def remap_uvs(o, material_keys, placed, pad_px, tile_px):
    """Moves each polygon's UVs into its tile. material_keys[i] is the atlas key of material slot i."""
    uvl = o.data.uv_layers.active.data
    n = len(uvl); uv = np.empty(n*2, dtype=np.float32); uvl.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    mi = np.empty(len(o.data.polygons), dtype=np.int32); o.data.polygons.foreach_get('material_index', mi)
    tot = np.empty(len(o.data.polygons), dtype=np.int32); o.data.polygons.foreach_get('loop_total', tot)
    per_loop = np.repeat(mi, tot)
    out = uv.copy()
    for slot, key in enumerate(material_keys):
        ox, oy, su, sv = placed[key]
        sel = per_loop == slot
        pad = pad_px / tile_px[key]
        u = np.clip(uv[sel, 0], 0, 1) * (1 - 2*pad) + pad
        v = np.clip(uv[sel, 1], 0, 1) * (1 - 2*pad) + pad
        out[sel, 0] = ox + u*su; out[sel, 1] = oy + v*sv
    uvl.foreach_set('uv', out.ravel())

def atlas_material(name, atlas, path_png, alpha=True):
    img = bpy.data.images.new(name, atlas.shape[1], atlas.shape[0], alpha=True)
    img.pixels.foreach_set(atlas.ravel()); img.filepath_raw = path_png; img.file_format = 'PNG'; img.save()
    img = bpy.data.images.load(path_png)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    for nd in list(nt.nodes): nt.nodes.remove(nd)
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bs.outputs[0], out.inputs[0])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img
    nt.links.new(tn.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.9; bs.inputs['Specular IOR Level'].default_value = 0.0
    if alpha:
        nt.links.new(tn.outputs['Alpha'], bs.inputs['Alpha']); m.surface_render_method = 'BLENDED'
    return m

BODY = {'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r'}
NEXT = {'pelvis': 'spine_01', 'spine_01': 'spine_02', 'spine_02': 'spine_03', 'spine_03': 'neck_01', 'neck_01': 'head'}  # (a bone points to the next joint of its chain...)
for _s in ('l', 'r'): NEXT.update({f'clavicle_{_s}': f'upperarm_{_s}', f'upperarm_{_s}': f'lowerarm_{_s}', f'lowerarm_{_s}': f'hand_{_s}', f'thigh_{_s}': f'calf_{_s}', f'calf_{_s}': f'foot_{_s}', f'foot_{_s}': f'ball_{_s}'})
CONT = {'head': 'neck_01', 'hand_l': 'lowerarm_l', 'hand_r': 'lowerarm_r', 'ball_l': 'foot_l', 'ball_r': 'foot_r'}  # (...and these, with nothing after them, carry on the way the bone before them points)

def add_walk(arm, clip_json, mapping, name='walk'):
    """Puts a walk cycle of the Rocketbox animation library (sampled by sample_clip.py; the same Bip01 skeleton, rested in a different pose) onto this figure's renamed
    bones, as one action. Each bone is first turned to lie along the animation skeleton's rest direction, then given the same turn the animation gives its bone, so every limb
    points where the animation's limb points. The body is kept in place (the travel is taken out and written on the armature as `walkStride`, the ground one cycle covers),
    and the movement of the pelvis is scaled by the leg length of this figure. Done by hand, hierarchy first."""
    import json
    from mathutils import Matrix
    C = json.load(open(clip_json)); M = lambda r: Matrix(r)
    inv = {v: k for k, v in mapping.items()}
    N = C['frames']; worlds = [M(w) for w in C['worlds']]; Aw = worlds[0]
    Fw = arm.matrix_world.copy(); Fi = Fw.inverted()
    rot3 = lambda m: m.to_3x3().normalized()
    names = [b.name for b in arm.data.bones]
    src = {n: inv.get(n, n) for n in names}
    mapped = [n for n in names if n in BODY and src[n] in C['rest']]  # (the bones of the body the animation moves; the others, such as fingers and the face, just follow their parent)
    rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
    Arest = {n: M(C['rest'][src[n]]) for n in mapped}
    RF = {n: rot3(Fw @ rest[n]) for n in names}
    RA = {n: rot3(Aw @ Arest[n]) for n in mapped}
    # the way each bone points at rest, in the world: towards the next joint of its chain (the bones' own tails are not reliable in these files)
    headF = lambda n: Fw @ rest[n].translation; headA = lambda n: Aw @ Arest[n].translation
    def along(head):
        out = {}
        for n in mapped:
            t = n
            while t not in NEXT: t = CONT[t]
            out[n] = (head(NEXT[t]) - head(t)).normalized()
        return out
    wF = along(headF); wA = along(headA)
    fwd, upv = Vector((0, -1, 0)), Vector((0, 0, 1))
    def canon(d):  # (a frame for a bone: along it, and rolled so the front of the body is on the same side: the two skeletons are bound with different rolls)
        d = d.normalized(); r = upv if abs(d.dot(fwd)) > 0.85 else fwd
        x = (r - d * r.dot(d)).normalized()
        return Matrix((x, d, x.cross(d))).transposed()
    S = {n: (canon(wA[n]) @ canon(wF[n]).inverted()) for n in mapped}  # (turns this figure's bone to lie along, and face the same way as, the animation's rest bone)
    order = sorted(arm.data.bones, key=lambda b: len(b.parent_recursive))
    leg = lambda W, R, a, b: ((W @ R[a].translation) - (W @ R[b].translation)).length
    k = leg(Fw, rest, 'thigh_l', 'calf_l') / leg(Aw, Arest, 'thigh_l', 'calf_l')
    pos = [(worlds[i] @ M(C['pose'][i][src['pelvis']])).translation for i in range(N)]
    travel = pos[-1] - pos[0]
    arm['walkStride'] = abs(travel.y) * k
    print("WALK", name, "frames", N, "leg-length scale", round(k, 4), "stride", round(arm['walkStride'], 3), "m; aligning turns (degrees, largest)", sorted([(round(S[n].to_quaternion().angle * 180 / math.pi, 1), n) for n in mapped], reverse=True)[:4])
    sc = bpy.context.scene; sc.render.fps = C['fps']
    arm.animation_data_create(); arm.animation_data.action = None
    for n in names: arm.pose.bones[n].rotation_mode = 'QUATERNION'
    report = []; worst = 0.0; joints = {}
    for i in range(N):
        pose = {}
        for b in order:
            base = pose[b.parent.name] @ (rest[b.parent.name].inverted() @ rest[b.name]) if b.parent else rest[b.name].copy()
            if b.name in mapped:
                pm = worlds[i] @ M(C['pose'][i][src[b.name]])
                D = rot3(pm) @ RA[b.name].inverted()
                target = Fi.to_3x3().normalized() @ (D @ S[b.name] @ RF[b.name])
                basis_rot = base.to_3x3().normalized().inverted() @ target
            else:
                basis_rot = Matrix.Identity(3)
            loc = Vector((0, 0, 0))
            if b.name == 'pelvis':  # (the pelvis carries the movement of the body, the rest follow)
                d = (pm.translation - (Aw @ Arest[b.name]).translation) - travel * (i / (N - 1))  # (the movement, with the travel taken out)
                loc = base.to_3x3().inverted() @ (Fi.to_3x3() @ (d * k))
            pose[b.name] = base @ (Matrix.Translation(loc) @ basis_rot.to_4x4())
            p = arm.pose.bones[b.name]
            p.rotation_quaternion = basis_rot.to_quaternion(); p.keyframe_insert('rotation_quaternion', frame=i + 1)
            if b.name == 'pelvis': p.location = loc; p.keyframe_insert('location', frame=i + 1)
        for a_, c_ in (('upperarm_l', 'lowerarm_l'), ('lowerarm_l', 'hand_l'), ('thigh_l', 'calf_l'), ('calf_l', 'foot_l'), ('upperarm_r', 'lowerarm_r'), ('thigh_r', 'calf_r')):
            dF = (Fw @ pose[c_].translation) - (Fw @ pose[a_].translation); dA = (worlds[i] @ M(C['pose'][i][src[c_]]).translation) - (worlds[i] @ M(C['pose'][i][src[a_]]).translation)
            joints[a_] = max(joints.get(a_, 0), dF.angle(dA) * 180 / math.pi)
        report.append((i + 1, round((Fw @ pose['ball_l'].translation).z, 3), round((Fw @ pose['ball_r'].translation).z, 3), round((Fw @ pose['pelvis'].translation).z, 3), round((Fw @ pose['pelvis'].translation).y, 3)))
    print("WALK limb direction error vs animation (degrees, worst)", round(worst, 2), "; joint to joint, measured on the posed skeletons:", {k: round(v, 1) for k, v in joints.items()})
    print("WALK ball l/r, pelvis z/y per frame", report[::5])
    sc.frame_start = 1; sc.frame_end = N
    arm.animation_data.action.name = name
    return worst

def add_lod(arm, mesh, target_tris, name):
    """A simpler copy of the figure (same skeleton, weights and picture) for people further away: the model carries its levels as lod0 (closest), lod1, lod2."""
    lod = mesh.copy(); lod.data = mesh.data.copy(); lod.name = name
    bpy.context.scene.collection.objects.link(lod)
    for m in lod.modifiers:
        if m.type == 'ARMATURE': m.object = arm
    decimate(lod, target_tris / tris(mesh)); clear_normals(lod)
    lod.parent = arm
    print("LOD", name, tris(mesh), "->", tris(lod), "tris")
    return lod

def export_glb(arm, mesh, path):
    meshes = mesh if isinstance(mesh, list) else [mesh]
    select_only([arm] + meshes, active=arm)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_animations=bool(arm.animation_data and arm.animation_data.action), export_animation_mode='ACTIONS', export_nla_strips=False, export_skins=True, export_extras=True,
        export_yup=True, export_image_format=os.environ.get('IMGFMT', 'WEBP'), export_image_quality=85, export_materials='EXPORT', export_normals=True, export_texcoords=True, export_cameras=False, export_lights=False)

def render_preview(mesh, path, face=True):
    import math
    sc = bpy.context.scene
    w = bpy.data.worlds.new("w"); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.62,0.66,0.72,1); sc.world = w
    sun = bpy.data.lights.new("sun", 'SUN'); sun.energy = 3.0; sun.use_shadow = False; so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(50), 0, math.radians(30))
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co; cam.clip_end = 500; cam.lens = 85
    sc.render.engine = os.environ.get('ENGINE', 'BLENDER_EEVEE'); sc.render.resolution_x = sc.render.resolution_y = 450
    if sc.render.engine == 'BLENDER_WORKBENCH': sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'TEXTURE'
    for mt in bpy.data.materials: mt.surface_render_method = 'DITHERED'
    dg = bpy.context.evaluated_depsgraph_get(); e = mesh.evaluated_get(dg); m = e.to_mesh(); zs = [v.co.z for v in m.vertices]; e.to_mesh_clear()
    z1, z0 = max(zs), min(zs); H = z1 - z0
    co.location = (0, -H*0.9, z1 - H*0.075); co.rotation_euler = (math.radians(90), 0, 0)
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)

def set_height(arm, meshes, height):
    """Uniformly scales the figure to a real height in metres (the MakeHuman exports come out ten times too big)."""
    zs = [v.co.z for o in meshes for v in o.data.vertices]
    k = height / (max(zs) - min(zs))
    for o in meshes + [arm]: o.scale = (k, k, k)
    select_only(meshes + [arm]); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
