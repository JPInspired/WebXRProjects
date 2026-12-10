import bpy, sys, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from figlib import *
args = sys.argv[sys.argv.index('--')+1:]
SP = args[0]; keys = args[1:]
SPECS = {
  'bm02_45': dict(dir='Business_Male_02', mode='man45'), 'bm02': dict(dir='Business_Male_02', mode='orig'),
  'm09': dict(dir='Male_Adult_09', mode='orig'), 'm10': dict(dir='Male_Adult_10', mode='orig'),
  'f03': dict(dir='Female_Adult_03', mode='orig'), 'f03_45': dict(dir='Female_Adult_03', mode='woman45'),
  'cf1': dict(dir='Female_Child_01', mode='kid'), 'cm1': dict(dir='Male_Child_01', mode='kid'),
  'cf1_45': dict(dir='Female_Child_01', mode='kid45'), 'cm1_45': dict(dir='Male_Child_01', mode='kid45'),
}
MAP = {'Bip01 Pelvis':'pelvis','Bip01 Spine':'spine_01','Bip01 Spine1':'spine_02','Bip01 Spine2':'spine_03','Bip01 Neck':'neck_01','Bip01 Head':'head'}
for s, t in (('L','l'),('R','r')):
    MAP.update({f'Bip01 {s} Clavicle':f'clavicle_{t}', f'Bip01 {s} UpperArm':f'upperarm_{t}', f'Bip01 {s} Forearm':f'lowerarm_{t}', f'Bip01 {s} Hand':f'hand_{t}',
                f'Bip01 {s} Thigh':f'thigh_{t}', f'Bip01 {s} Calf':f'calf_{t}', f'Bip01 {s} Foot':f'foot_{t}', f'Bip01 {s} Toe0':f'ball_{t}'})
TILE = int(os.environ.get('TILE', '512'))

def man_repaint(rgb, target=(0.34, 0.31, 0.17)):
    mx = rgb.max(-1); mn = rgb.min(-1); sat = (mx-mn)/np.maximum(mx, 1e-4)
    r, g, b = rgb[...,0], rgb[...,1], rgb[...,2]
    skin = (r > g) & (g > b*0.9) & (sat > 0.18) & (sat < 0.7) & (mx > 0.3) & (r-b > 0.12)
    lum = rgb.mean(-1); white = (mx > 0.62) & (sat < 0.2)
    tgt = np.array(target, dtype=np.float32)
    cloth = np.clip(tgt*np.clip(0.55 + (lum - 0.10)*3.0, 0.25, 1.6)[..., None], 0, 1)
    out = rgb.copy(); m = (~skin) & (~white); out[m] = cloth[m]
    out[white] = (rgb*np.array([1.0, 0.97, 0.88], dtype=np.float32))[white]
    return out

def raster(mask, tri):
    h, w = mask.shape
    pts = np.array([[p[0]*(w-1), p[1]*(h-1)] for p in tri])
    x0, y0 = np.floor(pts.min(0)).astype(int); x1, y1 = np.ceil(pts.max(0)).astype(int)
    x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, w-1); y1 = min(y1, h-1)
    if x1 < x0 or y1 < y0: return
    xs, ys = np.meshgrid(np.arange(x0, x1+1), np.arange(y0, y1+1))
    (ax, ay), (bx, by), (cx, cy) = pts
    den = (by-cy)*(ax-cx) + (cx-bx)*(ay-cy)
    if abs(den) < 1e-9: return
    l1 = ((by-cy)*(xs-cx) + (cx-bx)*(ys-cy))/den; l2 = ((cy-ay)*(xs-cx) + (ax-cx)*(ys-cy))/den; l3 = 1-l1-l2
    ins = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
    mask[ys[ins], xs[ins]] = True

def woman_repaint(mesh_obj, body_slot, rgb):
    """Cream long-sleeved blouse and indigo trousers, painted where the bones say arms/torso and legs are; widens the legs a little (cm units)."""
    mesh = mesh_obj.data; h, w = rgb.shape[:2]
    names = {vg.index: vg.name for vg in mesh_obj.vertex_groups}
    wts = [{names[g.group]: g.weight for g in v.groups} for v in mesh.vertices]
    ws = lambda d, ks: sum(x for n, x in d.items() if any(k in n for k in ks))
    zs = np.array([v.co.z for v in mesh.vertices])
    neck_z = max(v.co.z for i, v in enumerate(mesh.vertices) if ws(wts[i], ['Neck']) > 0.5)
    cloth = np.array([ws(d, ['UpperArm','Forearm','Clavicle','Spine','Pelvis']) > 0.5 and ws(d, ['Hand','Finger','Neck','Head','Foot','Toe']) < 0.3 for d in wts]) & (zs < neck_z - 0.01)
    leg = np.array([ws(d, ['Thigh','Calf']) > 0.5 and ws(d, ['Foot','Toe']) < 0.3 for d in wts])
    uv = mesh.uv_layers.active.data
    mc = np.zeros((h, w), dtype=bool); mt = np.zeros((h, w), dtype=bool)
    for poly in mesh.polygons:
        if poly.material_index != body_slot: continue
        vs = list(poly.vertices); ls = list(poly.loop_indices)
        for k in range(1, len(vs)-1):
            idx = (0, k, k+1); tv = [vs[i] for i in idx]; tuv = [uv[ls[i]].uv for i in idx]
            if all(cloth[v] for v in tv): raster(mc, tuv)
            elif all(leg[v] for v in tv): raster(mt, tuv)
    lum = rgb.mean(-1)
    purple = (rgb[...,2] > rgb[...,1]*1.25) & (rgb[...,0] > rgb[...,1]*1.25) & ((rgb.max(-1)-rgb.min(-1)) > 0.12)
    out = rgb.copy()
    indigo = np.array([0.10, 0.12, 0.20], dtype=np.float32); blouse = np.array([0.80, 0.76, 0.66], dtype=np.float32)
    dt = np.clip(0.95 + (lum - lum[mt].mean())*3.0, 0.5, 1.5)[..., None]; out[mt] = np.clip(indigo*dt, 0, 1)[mt]
    mc |= purple
    dc = np.clip(0.80 + (lum - lum[mc].mean())*1.2, 0.55, 1.15)[..., None]; out[mc] = np.clip(blouse*dc, 0, 1)[mc]
    zmin = zs.min()
    for i, v in enumerate(mesh.vertices):
        if not leg[i]: continue
        cx = (-1 if v.co.x < 0 else 1) * 8.5; zz = v.co.z - zmin
        s_ = float(np.clip((zz - 10)/45, 0, 1)); down = 1.0 - float(np.clip((zz - 75)/20, 0, 1))
        v.co.x = cx + (v.co.x - cx)*(1 + 0.45*s_*down); v.co.y = v.co.y*(1 + 0.30*s_*down)
    mesh.update()
    return out

SKIN_WARM = np.array([0.93, 0.85, 0.74], dtype=np.float32)

def kid_repaint(mesh_obj, kinds, tex, war, boy):
    """Children: black hair and a warmer skin tone, in every era; in 1945 also plain wartime clothes (a dull blouse or shirt, dark indigo trousers or khaki shorts).
    Painted where the bones say torso, arms and legs are (as for the women), and hair where the head's polygons are above the brows or behind the ears."""
    mesh = mesh_obj.data
    names = {vg.index: vg.name for vg in mesh_obj.vertex_groups}
    wts = [{names[g.group]: g.weight for g in v.groups} for v in mesh.vertices]
    ws = lambda d, ks: sum(x for n, x in d.items() if any(k in n for k in ks))
    zs = np.array([v.co.z for v in mesh.vertices]); ys = np.array([v.co.y for v in mesh.vertices])
    head = np.array([ws(d, ['Head']) > 0.5 for d in wts])
    neck_z = zs[head].min()
    cloth = np.array([ws(d, ['UpperArm','Forearm','Clavicle','Spine','Pelvis']) > 0.5 and ws(d, ['Hand','Finger','Neck','Head','Foot','Toe']) < 0.3 for d in wts]) & (zs < neck_z - 0.01)
    leg = np.array([ws(d, ['Thigh','Calf']) > 0.5 and ws(d, ['Foot','Toe']) < 0.3 for d in wts])
    hz = zs[head]; hy = ys[head]
    zlo, zhi = hz.min(), hz.max(); ycen = (hy.min() + hy.max()) / 2
    brow_z = zlo + (zhi - zlo) * 0.78
    uv = mesh.uv_layers.active.data
    hb, wb = tex['body'].shape[:2]; hh, wh = tex['head'].shape[:2]
    m_top = np.zeros((hb, wb), dtype=bool); m_leg = np.zeros((hb, wb), dtype=bool); m_hair = np.zeros((hh, wh), dtype=bool)
    slot = {k: kinds.index(k) for k in ('body', 'head')}
    for poly in mesh.polygons:
        vs = list(poly.vertices); ls = list(poly.loop_indices)
        for k in range(1, len(vs) - 1):
            idx = (0, k, k + 1); tv = [vs[i] for i in idx]; tuv = [uv[ls[i]].uv for i in idx]
            if poly.material_index == slot['body']:
                if all(cloth[v] for v in tv): raster(m_top, tuv)
                elif all(leg[v] for v in tv): raster(m_leg, tuv)
            elif poly.material_index == slot['head']:
                cz = sum(zs[v] for v in tv) / 3; cy = sum(ys[v] for v in tv) / 3
                if cz > brow_z or cy > ycen + 0.02 or cz < zlo + (zhi - zlo) * 0.08 and cy > ycen - 0.03: raster(m_hair, tuv)
    body = tex['body'][..., :3]; headp = tex['head'][..., :3]
    mx = body.max(-1); mn = body.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-4); r_, g_, b_ = body[..., 0], body[..., 1], body[..., 2]
    skin_b = (r_ > g_) & (g_ > b_ * 0.9) & (sat > 0.12) & (sat < 0.75) & (r_ - b_ > 0.08)
    lum_b = body.mean(-1)
    out = body.copy()
    if war:
        top = np.array([0.50, 0.47, 0.33] if boy else [0.76, 0.72, 0.62], dtype=np.float32)
        low = np.array([0.24, 0.22, 0.14] if boy else [0.10, 0.12, 0.20], dtype=np.float32)
        for m, col, lo in ((m_top & ~skin_b, top, 0.3), (m_leg & ~skin_b, low, 0.3)):
            f = np.clip(0.55 + (lum_b - lum_b[m].mean()) * 1.6, 0.3, 1.5)[..., None]
            out[m] = np.clip(col * f, 0, 1)[m]
    sk = skin_b & ~m_top & ~m_leg if war else skin_b
    out[sk] = np.clip(out[sk] * SKIN_WARM, 0, 1)
    tex['body'][..., :3] = out
    lum_h = headp.mean(-1)
    outh = headp.copy()
    outh[m_hair] = (np.clip(lum_h * 0.3, 0, 1)[..., None] * np.array([1.0, 0.88, 0.78], dtype=np.float32))[m_hair]
    mxh = headp.max(-1); mnh = headp.min(-1); sath = (mxh - mnh) / np.maximum(mxh, 1e-4)
    skin_h = (headp[..., 0] > headp[..., 2]) & ~m_hair & (sath > 0.1)
    outh[skin_h] = np.clip(outh[skin_h] * SKIN_WARM, 0, 1)
    tex['head'][..., :3] = outh

def build(key):
    spec = SPECS[key]; d = f"{SP}/rb_chars/{spec['dir']}"
    reset()
    objs = import_fbx(f"{d}/{spec['dir']}.fbx")
    arm = [o for o in objs if o.type == 'ARMATURE'][0]; meshes = [o for o in objs if o.type == 'MESH']
    for b in arm.data.bones:  # (the children's skeleton is the same, named Bip02: give it the adults' names)
        if b.name.startswith('Bip02 '): b.name = 'Bip01 ' + b.name[6:]
    for o in meshes:
        for vg in o.vertex_groups:
            if vg.name.startswith('Bip02 '): vg.name = 'Bip01 ' + vg.name[6:]
    mesh = join(meshes) if len(meshes) > 1 else meshes[0]
    kinds = [m.name.split('.')[0].split('_')[-1] for m in mesh.data.materials]
    pre = next(f for f in os.listdir(f"{d}/Textures") if f.endswith('_body_color.tga')).split('_body')[0]
    tex = {}
    for k in ('body', 'head', 'opacity'):
        path = f"{d}/Textures/{pre}_{k}_color.tga"
        if not os.path.exists(path):  # (the children have no cut-out picture: nothing of them is see-through)
            tex[k] = np.ones_like(tex['body']); continue
        a, _ = load_px(path); tex[k] = a
    if spec['mode'] == 'man45': tex['body'][..., :3] = man_repaint(tex['body'][..., :3])
    elif spec['mode'] == 'woman45': tex['body'][..., :3] = woman_repaint(mesh, kinds.index('body'), tex['body'][..., :3])
    elif spec['mode'] in ('kid', 'kid45'): kid_repaint(mesh, kinds, tex, spec['mode'] == 'kid45', spec['dir'].startswith('Male'))
    tiles = []
    for k in ('body', 'head', 'opacity'):
        a = resize(tex[k], TILE)
        if k != 'opacity': a[..., 3] = 1.0
        tiles.append((k, a))
    atlas, placed = pack_atlas(tiles, size=TILE*2)
    to_metres(arm, [mesh]); mesh = bpy.context.view_layer.objects.active if False else mesh
    rename_bones(arm, [mesh], MAP)
    before = tris(mesh)
    uvl0 = mesh.data.uv_layers.active.data; u0 = np.empty(len(uvl0)*2, dtype=np.float32); uvl0.foreach_get('uv', u0); u0 = u0.reshape(-1, 2)
    remap_uvs(mesh, kinds, placed, pad_px=2, tile_px={k: TILE for k in kinds})
    u1 = np.empty(len(uvl0)*2, dtype=np.float32); uvl0.foreach_get('uv', u1); u1 = u1.reshape(-1, 2)
    mi_ = np.empty(len(mesh.data.polygons), dtype=np.int32); mesh.data.polygons.foreach_get('material_index', mi_); tot_ = np.empty(len(mesh.data.polygons), dtype=np.int32); mesh.data.polygons.foreach_get('loop_total', tot_); pl_ = np.repeat(mi_, tot_)
    rs = np.random.RandomState(1)
    for L in rs.choice(len(u0), 8):
        kk = kinds[pl_[L]]; src = tex[kk]; sh, sw = src.shape[:2]
        a = src[int(u0[L,1]*(sh-1)), int(u0[L,0]*(sw-1)), :3]; b = atlas[int(u1[L,1]*(atlas.shape[0]-1)), int(u1[L,0]*(atlas.shape[1]-1)), :3]
        print("CHK", kk, np.round(u0[L],3), np.round(u1[L],3), np.round(a,2), np.round(b,2))
    decimate(mesh, RATIO); clear_normals(mesh)
    mesh.data.materials.clear()
    mesh.data.materials.append(atlas_material(key, atlas, f"{SP}/glb/{key}_atlas.png"))
    for p in mesh.data.polygons: p.material_index = 0
    clip = os.environ.get('CLIP')
    if clip: add_walk(arm, f"{SP}/clips/{'f' if spec['dir'].startswith('Female') else 'm'}_{clip}.json", MAP)
    select_only([mesh]); mesh.parent = arm
    mesh.name = 'lod0'
    mid = add_lod(arm, mesh, 3000, 'lod1'); far = add_lod(arm, mesh, 1100, 'lod2')
    if os.environ.get('PREVIEW'): render_preview(mesh, f"{SP}/pre_{key}.png")
    out = f"{SP}/glb/{key}.glb"
    export_glb(arm, [mesh, mid, far], out)
    print("BUILT", key, before, "->", tris(mesh), "tris", round(os.path.getsize(out)/1024), "KB")
RATIO = float(os.environ.get('RATIO', '0.5'))
for k in keys: build(k)
