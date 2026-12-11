import bpy, bmesh, sys, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from figlib import *
args = sys.argv[sys.argv.index('--')+1:]
SP = args[0]; keys = args[1:]
MAP = {'Bip01 Pelvis':'pelvis','Bip01 Spine':'spine_01','Bip01 Spine1':'spine_02','Bip01 Spine2':'spine_03','Bip01 Neck':'neck_01','Bip01 Head':'head'}  # (the animation's bones for ours)
for s, t in (('L','l'),('R','r')):
    MAP.update({f'Bip01 {s} Clavicle':f'clavicle_{t}', f'Bip01 {s} UpperArm':f'upperarm_{t}', f'Bip01 {s} Forearm':f'lowerarm_{t}', f'Bip01 {s} Hand':f'hand_{t}', f'Bip01 {s} Thigh':f'thigh_{t}', f'Bip01 {s} Calf':f'calf_{t}', f'Bip01 {s} Foot':f'foot_{t}', f'Bip01 {s} Toe0':f'ball_{t}'})
EX = "C:/Users/Joao.Pedro/Documents/makehuman/v1py3/exports"
SPECS = {
  'young':   dict(clip='f_walk_neutral', hair_from='Japanese_OldTradWoman_01', hair_from_height=1.42, fbx='Japanese_YoungTradWoman_01', glasses=False, height=1.50),
  'oldw':    dict(clip='f_walk_slow_01', fbx='Japanese_OldTradWoman_01', glasses=False, height=1.42, grey_hair=True),
  'yak1':    dict(deep_cull=True, clip='m_walk_neutral', fbx='Japanese_OldYakuzaGuy_01', glasses=False, height=1.70),
  'kidf45':  dict(clip='f_walk_neutral', fbx='JAP_TradChildFem_01', glasses=False, height=1.30, wartime=True, cloth_col=[0.34, 0.37, 0.50], boots_col=[0.20, 0.14, 0.09]),
  'kidf':    dict(clip='f_walk_neutral', fbx='JAP_TradChildFem_01', glasses=False, height=1.30),
  'kidm45':  dict(clip='m_walk_neutral', fbx='JAP_TradChildMale_01', glasses=False, height=1.32, wartime=True),
  'kidm':    dict(clip='m_walk_neutral', fbx='JAP_TradChildMale_01', glasses=False, height=1.32),
  'yak2':    dict(deep_cull=True, clip='m_walk_neutral', fbx='Japanese_OldYakuzaGuy_02', glasses=False, height=1.70),
}
TARGET = {'body': int(os.environ.get('BODYT', '2600')), 'cloth': 1900, 'hair': 900, 'boots': 300, 'eyes': 300, 'glasses': 400, 'brow': 192}  # triangles each part is reduced to
TILE = {'body': 1024, 'cloth': 512, 'hair': 256, 'boots': 256, 'eyes': 128, 'brow': 128, 'glasses': 128}
DROP = ('teeth', 'tongue')  # (never drawn)
FULL = {'body': 2048, 'cloth': 1024, 'hair': 1024, 'boots': 512, 'eyes': 512, 'brow': 512, 'lash': 512, 'glasses': 512}  # the longest side of each part's picture close up (your files are 2048 and 4096 for the body and suits)
ALPHA = ('hair', 'brow', 'lash', 'glasses')  # (parts with a cut-out picture)

def kind_of(name):
    n = name.lower()
    if 'eyelash' in n: return 'lash'
    if 'hair' in n or 'bangs' in n or n.startswith('short01'): return 'hair'
    if 'eyebrow' in n: return 'brow'
    if 'boots' in n or 'flipflops' in n or n.startswith('shoes'): return 'boots'
    if 'glasses' in n: return 'glasses'
    if 'high-poly' in n or 'low-poly' in n: return 'eyes'
    if 'generic' in n: return 'body'
    return 'cloth'

def diffuse_path(mesh):
    m = mesh.data.materials[0]
    for nd in m.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image:
            p = bpy.path.abspath(nd.image.filepath)
            if not any(t in os.path.basename(p).lower() for t in ('norm', 'nrm', 'spec')) and os.path.exists(p): return p
    raise RuntimeError('no diffuse for ' + mesh.name)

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

def eye_picture(size):
    """An eye, painted: off-white, a brown iris with a darker rim, a black pupil. The tile reaches one eyeball's radius each way from its middle."""
    v, u = np.mgrid[0:size, 0:size].astype(np.float32); d = np.hypot((u + 0.5) / size - 0.5, (v + 0.5) / size - 0.5) * 2
    a = np.ones((size, size, 4), dtype=np.float32); a[..., :3] = (0.92, 0.89, 0.84)
    iris = d < 0.30; a[iris, :3] = (0.36, 0.22, 0.12)
    a[(d > 0.26) & iris, :3] = (0.18, 0.11, 0.07)
    a[d < 0.11, :3] = (0.04, 0.03, 0.02)
    return a

def fit_eye_uvs(o):
    """The export's eyeball map has the front of the eye at a plain corner of its picture (so the iris never faces forward). Looking from the front (-Y), put each eyeball's
    front straight onto the middle of the painted tile instead."""
    vs = o.data.vertices
    uv = {}
    for side in (-1, 1):
        ids = [v.index for v in vs if side * v.co.x > 0]
        c = sum((vs[i].co for i in ids), Vector()) / len(ids); r = max((vs[i].co - c).length for i in ids)
        for i in ids: uv[i] = (0.5 + (vs[i].co.x - c.x) / (2 * r), 0.5 + (vs[i].co.z - c.z) / (2 * r))
    uvl = o.data.uv_layers.active.data
    for p in o.data.polygons:
        for l, i in zip(p.loop_indices, p.vertices): uvl[l].uv = uv[i]

SKIN_TINT = np.array([0.90, 0.80, 0.70], dtype=np.float32)  # the export's skin picture is a pale northern-European scan: warmed and deepened towards a Japanese tone

def tinted(a, k, spec, name=''):
    """The skin (body, hands, face all share one picture) in a Japanese tone; and the donor's blonde hair (only the young woman has it) dark brown-black."""
    a = a.copy()
    if k == 'body': a[..., :3] *= SKIN_TINT
    elif k == 'cloth' and spec.get('wartime'):  # plain wartime clothes: the shirt a dull khaki, the shorts a dark one (or the colour the spec names: a faded indigo kimono), keeping the cloth's light and shade
        lum = (a[..., :3] * np.array([0.299, 0.587, 0.114], dtype=np.float32)).sum(-1, keepdims=True)
        col = np.array(spec.get('cloth_col') or ([0.30, 0.27, 0.17] if 'trunks' in name.lower() else [0.62, 0.56, 0.38]), dtype=np.float32)
        a[..., :3] = np.clip(col * np.clip(0.45 + lum * 0.9, 0.3, 1.4), 0, 1)
    elif k == 'boots' and spec.get('boots_col'):  # (worn straw-and-wood sandals instead of bright plastic ones)
        lum = (a[..., :3] * np.array([0.299, 0.587, 0.114], dtype=np.float32)).sum(-1, keepdims=True)
        a[..., :3] = np.clip(np.array(spec['boots_col'], dtype=np.float32) * np.clip(0.5 + lum * 1.2, 0.3, 1.5), 0, 1)
    elif k == 'hair' and spec.get('grey_hair'):
        lum = (a[..., :3] * np.array([0.299, 0.587, 0.114], dtype=np.float32)).sum(-1, keepdims=True)
        a[..., :3] = np.clip(lum * 0.9 + 0.12, 0, 1) * np.array([0.9, 0.9, 0.92], dtype=np.float32)
    elif k == 'hair' and spec.get('hair_from'):
        lum = (a[..., :3] * np.array([0.299, 0.587, 0.114], dtype=np.float32)).sum(-1, keepdims=True)
        a[..., :3] = np.clip(lum * 0.2, 0, 1) * np.array([1.0, 0.85, 0.72], dtype=np.float32)
    return a

def full_part(o, key, spec):
    """A part exactly as exported: its own mesh (every triangle) and its own picture (at most FULL pixels along the longest side), in a material of its own."""
    k = kind_of(o.name)
    a = eye_picture(FULL[k]) if k == 'eyes' else tinted(load_px(diffuse_path(o))[0], k, spec, o.name)
    sh, sw = a.shape[:2]; f = min(1.0, FULL[k] / max(sw, sh))
    a = scaled(a, max(1, round(sw * f)), max(1, round(sh * f)))
    if k not in ALPHA: a = a.copy(); a[..., 3] = 1.0
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); c.name = 'full_' + o.name
    c.data.materials.clear()
    c.data.materials.append(atlas_material(f'{key}_{o.name}', a, f"{SP}/glb/mh_{key}_{o.name}.png", alpha=k in ALPHA))
    for p in c.data.polygons: p.material_index = 0
    while len(c.data.uv_layers) > 1: c.data.uv_layers.remove(c.data.uv_layers[-1])
    c.data.uv_layers[0].name = 'UVMap'  # (one name for all, or the join keeps the places of only one part's pictures)
    return c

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
    for o in keep:
        if kind_of(o.name) == 'eyes': fit_eye_uvs(o)
    # lod0, close up: the export itself, every part with its own picture
    lod0 = join([full_part(o, key, spec) for o in keep]); lod0.name = 'lod0'
    clear_normals(lod0)
    # lod1 and lod2, further away: the parts simplified, their pictures shrunk into one
    lashes = [o for o in keep if kind_of(o.name) == 'lash']; keep = [o for o in keep if kind_of(o.name) != 'lash']
    for o in lashes: bpy.data.objects.remove(o)  # (the lashes are too fine to show from there)
    tiles = []; order = []
    for o in keep:
        k = kind_of(o.name); o['kind'] = k
        a = eye_picture(TILE[k]) if k == 'eyes' else tinted(load_px(diffuse_path(o))[0], k, spec, o.name)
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
    mesh.name = 'lod1'
    select_only([mesh]); mesh.parent = arm; lod0.parent = arm
    far = add_lod(arm, mesh, 1100, 'lod2')
    out = f"{SP}/glb/mh_{key}.glb"
    export_glb(arm, [lod0, mesh, far], out)
    zz = [v.co.z for v in mesh.data.vertices]; print('RANGE', min(zz), max(zz), sum(1 for z in zz if z > 2))
    print("BUILT", key, "->", tris(lod0), tris(mesh), tris(far), "tris", round(os.path.getsize(out)/1024), "KB")
for k in keys: build(k)
