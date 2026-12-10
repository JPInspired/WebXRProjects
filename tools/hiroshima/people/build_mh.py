import bpy, bmesh, sys, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from figlib import *
args = sys.argv[sys.argv.index('--')+1:]
SP = args[0]; keys = args[1:]
MAP = {'Bip01 Pelvis':'pelvis','Bip01 Spine':'spine_01','Bip01 Spine1':'spine_02','Bip01 Spine2':'spine_03','Bip01 Neck':'neck_01','Bip01 Head':'head'}  # (the animation's bones for ours)
for s, t in (('L','l'),('R','r')):
    MAP.update({f'Bip01 {s} Clavicle':f'clavicle_{t}', f'Bip01 {s} UpperArm':f'upperarm_{t}', f'Bip01 {s} Forearm':f'lowerarm_{t}', f'Bip01 {s} Hand':f'hand_{t}', f'Bip01 {s} Thigh':f'thigh_{t}', f'Bip01 {s} Calf':f'calf_{t}', f'Bip01 {s} Foot':f'foot_{t}', f'Bip01 {s} Toe0':f'ball_{t}'})
EX = "C:/Users/Joao.Pedro/Documents/makehuman/v1py3/exports"
def S(c):  # (the pictures are handled as stored, so colours are used as they are)
    return tuple(c)
SKIN = {'young': S((0.80, 0.60, 0.47)), 'old': S((0.74, 0.54, 0.42)), 'man': S((0.72, 0.52, 0.40))}
SPECS = {
  'young45': dict(clip='f_walk_neutral', hair_from='Japanese_OldTradWoman_01', hair_from_height=1.42, fbx='Japanese_YoungTradWoman_01', skin='young', hair=S((0.18, 0.15, 0.14)), kimono=S((0.17, 0.20, 0.32)), glasses=False, height=1.50),
  'young':   dict(clip='f_walk_neutral', hair_from='Japanese_OldTradWoman_01', hair_from_height=1.42, fbx='Japanese_YoungTradWoman_01', skin='young', hair=(0.06, 0.045, 0.04), kimono=S((0.58, 0.17, 0.18)), glasses=False, height=1.50),
  'oldw45':  dict(clip='f_walk_slow_01', fbx='Japanese_OldTradWoman_01', skin='old', hair=S((0.76, 0.75, 0.73)), kimono=S((0.27, 0.30, 0.25)), glasses=False, height=1.42),
  'oldw':    dict(clip='f_walk_slow_01', fbx='Japanese_OldTradWoman_01', skin='old', hair=(0.62, 0.61, 0.60), kimono=S((0.30, 0.40, 0.45)), glasses=False, height=1.42),
  'yak1':    dict(deep_cull=True, clip='m_walk_neutral', fbx='Japanese_OldYakuzaGuy_01', skin='man', hair=None, kimono=None, glasses=False, height=1.70),
  'yak2':    dict(deep_cull=True, clip='m_walk_neutral', fbx='Japanese_OldYakuzaGuy_02', skin='man', hair=None, kimono=None, glasses=False, height=1.70),
}
TARGET = {'body': int(os.environ.get('BODYT', '2600')), 'cloth': 1900, 'hair': 900, 'boots': 300, 'eyes': 300, 'glasses': 400, 'brow': 192}  # triangles each part is reduced to
TILE = {'body': 1024, 'cloth': 512, 'hair': 256, 'boots': 256, 'eyes': 128, 'brow': 128, 'glasses': 128}
DROP = ('teeth', 'tongue', 'eyelash')

def kind_of(name):
    n = name.lower()
    if 'hair' in n: return 'hair'
    if 'eyebrow' in n: return 'brow'
    if 'boots' in n: return 'boots'
    if 'glasses' in n: return 'glasses'
    if 'high-poly' in n: return 'eyes'
    if 'generic' in n: return 'body'
    return 'cloth'

def diffuse_path(mesh):
    m = mesh.data.materials[0]
    for nd in m.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image:
            p = bpy.path.abspath(nd.image.filepath)
            if not any(t in os.path.basename(p).lower() for t in ('norm', 'nrm', 'spec')) and os.path.exists(p): return p
    raise RuntimeError('no diffuse for ' + mesh.name)

def lum(rgb): return (rgb*np.array([0.3, 0.59, 0.11], dtype=np.float32)).sum(-1, keepdims=True)

def recolour(rgb, target, keep=1.0):
    """Gives the picture the target colour but keeps its light and dark (its pattern)."""
    l = lum(rgb); l = l / max(float(l.mean()), 1e-4)
    return np.clip(np.array(target, dtype=np.float32)*np.clip(l, 0.2, 2.0)*keep, 0, 1)

def skin_tone(rgb, tone):
    """Shifts the skin to the wanted tone by one multiplication per colour, so every detail of the picture stays."""
    mean = rgb.reshape(-1, 3)[lum(rgb).reshape(-1) > 0.05].mean(0)
    return np.clip(rgb * (np.array(tone, dtype=np.float32) / np.maximum(mean, 1e-4)), 0, 1)

def cull_body(body, arm, deep=False):
    bm = bmesh.new(); bm.from_mesh(body.data)
    names = {vg.index: vg.name for vg in body.vertex_groups}
    lay = bm.verts.layers.deform.active
    def dom(v):
        d = v[lay]; 
        return names[max(d.keys(), key=lambda g: d[g])] if d else ''
    cut = lambda n: n.startswith(('pelvis', 'spine_01', 'spine_02', 'upperarm', 'thigh', 'Root') + (('spine_03', 'lowerarm', 'calf') if deep else ()))  # (deep: the suits cover arms and legs to the wrist and ankle, and the simplified cloth would let the skin show through)
    dead = {v.index for v in bm.verts if cut(dom(v))}
    kill = [f for f in bm.faces if all(v.index in dead for v in f.verts)]
    bmesh.ops.delete(bm, geom=kill, context='FACES_ONLY')
    loose = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.to_mesh(body.data); bm.free()

def head_box(body):
    names = {vg.index: vg.name for vg in body.vertex_groups}
    pts = [v.co.copy() for v in body.data.vertices if sum(x.weight for x in v.groups if names[x.group] in ('head', 'neck_01')) > 0.5]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi

def swap_hair(arm, meshes, donor_fbx, donor_height):
    """Takes the hair mesh of another MakeHuman export and fits it to this head (same skeleton, so its weights carry over); this export's own hair is dropped."""
    body = next(o for o in meshes if kind_of(o.name) == 'body')
    d_objs = import_fbx(f"{EX}/{donor_fbx}.fbx")
    d_arm = next(o for o in d_objs if o.type == 'ARMATURE'); d_meshes = [o for o in d_objs if o.type == 'MESH']
    bake_pose_as_rest(d_arm, d_meshes); to_metres(d_arm, d_meshes); set_height(d_arm, d_meshes, donor_height)
    d_body = next(o for o in d_meshes if kind_of(o.name) == 'body'); hair = next(o for o in d_meshes if kind_of(o.name) == 'hair')
    (lo, hi), (dlo, dhi) = head_box(body), head_box(d_body)
    k = (hi.z - lo.z) / (dhi.z - dlo.z); c, dc = (lo + hi) / 2, (dlo + dhi) / 2
    for v in hair.data.vertices: v.co = c + (v.co - dc) * k
    hair.data.update()
    for m in hair.modifiers:
        if m.type == 'ARMATURE': m.object = arm
    for o in d_meshes:
        if o is not hair: bpy.data.objects.remove(o)
    bpy.data.objects.remove(d_arm)
    kept = [o for o in meshes if kind_of(o.name) != 'hair']
    for o in meshes:
        if kind_of(o.name) == 'hair': bpy.data.objects.remove(o)
    return kept + [hair]

def build(key):
    spec = SPECS[key]
    reset()
    objs = import_fbx(f"{EX}/{spec['fbx']}.fbx")
    arm = [o for o in objs if o.type == 'ARMATURE'][0]; meshes = [o for o in objs if o.type == 'MESH']
    bake_pose_as_rest(arm, meshes)  # (first: the pose values are in the file's own units)
    to_metres(arm, meshes); set_height(arm, meshes, spec['height'])
    if spec.get('hair_from'):  # the hair of another export (a CC0 one), fitted to this head
        meshes = swap_hair(arm, meshes, spec['hair_from'], spec['hair_from_height'])
    keep = []
    for o in meshes:
        n = o.name.lower()
        if any(d in n for d in DROP) or (not spec['glasses'] and 'glasses' in n): bpy.data.objects.remove(o); continue
        keep.append(o)
    tiles = []; order = []; kinds_used = {}
    for o in keep:
        k = kind_of(o.name); o['kind'] = k
        a, _ = load_px(diffuse_path(o))
        rgb = a[..., :3]
        if k == 'body': rgb = skin_tone(rgb, SKIN[spec['skin']])
        elif k == 'hair' and spec['hair']: rgb = recolour(rgb, spec['hair'])
        elif k == 'eyes': rgb = np.ones_like(rgb) * np.array(S((0.10, 0.07, 0.06)), dtype=np.float32)  # (plain dark eyes: the export's eye picture shows a pale blue-grey white and no iris from the front)
        elif k == 'brow': rgb = rgb * 0.8
        elif k == 'boots': rgb = recolour(rgb, S((0.10, 0.08, 0.07)))
        elif k == 'glasses': rgb = recolour(rgb, S((0.12, 0.11, 0.10)))
        elif k == 'cloth' and 'kimono' in o.name.lower(): rgb = recolour(rgb, spec['kimono'])
        elif k == 'cloth': rgb = rgb * 0.7  # (the suits come out lighter here than in MakeHuman)
        a = a.copy(); a[..., :3] = rgb
        if k == 'brow': a[..., 3] = np.clip(a[..., 3] * 2.0, 0, 1)  # (thin strokes shrunk to a small tile fade, and the cut-out drops them: make them solid)
        if k not in ('hair', 'brow', 'glasses'): a[..., 3] = 1.0
        size = TILE['cloth'] if k == 'cloth' else TILE[k]
        tiles.append((o.name, resize(a, size))); order.append((o, size))
        o.data.materials.clear()
    body = next(o for o in keep if o['kind'] == 'body'); cull_body(body, arm, spec.get("deep_cull", False))
    for o in keep:
        ratio = min(1.0, TARGET[o['kind']] / tris(o))
        protect = None
        if o['kind'] == 'body':  # the head keeps all its triangles (a face needs them); the rest of the body is simplified
            names = {vg.index: vg.name for vg in o.vertex_groups}
            g = o.vertex_groups.new(name='simplify')
            head_tris = 0
            for v in o.data.vertices:
                w = sum(x.weight for x in v.groups if names[x.group] in ('head', 'neck_01'))
                g.add([v.index], 0.12 if w > 0.5 else 1.0, 'REPLACE')
            protect = 'simplify'
            ratio = min(1.0, (TARGET['body'] - 0) / tris(o)) if False else ratio
        before_ = tris(o); decimate(o, ratio, protect); print('PART', o['kind'], o.name, before_, '->', tris(o))
    atlas, placed = pack_atlas(tiles, size=1024, big=body.name)
    # one slot per part, so the join keeps which part is which; then each part's UVs go into its own tile
    for o, size in order:
        while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[-1])
        o.data.uv_layers[0].name = 'UVMap'  # (one name for all, or the join keeps the pictures' places of only one part and the rest sample a corner)
        o.data.materials.append(bpy.data.materials.new('p_' + o.name))
        for p in o.data.polygons: p.material_index = 0
    sizes = {o.name: s for o, s in order}
    mesh = join([o for o, _ in order])
    slots = [m.name[2:] for m in mesh.data.materials]
    remap_uvs(mesh, slots, placed, pad_px=2, tile_px=sizes)
    clear_normals(mesh)
    mesh.data.materials.clear(); mesh.data.materials.append(atlas_material(key, atlas, f"{SP}/glb/mh_{key}_atlas.png"))
    for p in mesh.data.polygons: p.material_index = 0
    if spec.get('clip'): add_walk(arm, f"{SP}/clips/{spec['clip']}.json", MAP)
    select_only([mesh]); mesh.parent = arm
    lod = add_lod(arm, mesh)
    if os.environ.get('PREVIEW'): render_preview(mesh, f"{SP}/pre_mh_{key}.png")
    out = f"{SP}/glb/mh_{key}.glb"
    export_glb(arm, [mesh, lod], out)
    zz = [v.co.z for v in mesh.data.vertices]; print('RANGE', min(zz), max(zz), sum(1 for z in zz if z > 2))
    print("BUILT", key, "->", tris(mesh), "tris", round(os.path.getsize(out)/1024), "KB")
for k in keys: build(k)
