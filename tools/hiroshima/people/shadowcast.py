# Casts real people (our own models, posed in their walk) onto the ground as a low sun would, and saves each shadow as a white-on-transparent mask.
import bpy, sys, math, numpy as np
SP = sys.argv[sys.argv.index('--')+1]
W, H, PX = 256, 512, 180.0  # 1 m = 180 px: the picture is 1.42 m wide and 2.84 m long
STRETCH = 1.0 / math.tan(math.radians(40))  # sun 32 degrees above the horizon: a shadow is this many times its object's height
def raster(img, pts, tris):
    for a, b, c in tris:
        p0, p1, p2 = pts[a], pts[b], pts[c]
        x0, x1 = int(max(0, min(p0[0], p1[0], p2[0]))), int(min(W - 1, max(p0[0], p1[0], p2[0])))
        y0, y1 = int(max(0, min(p0[1], p1[1], p2[1]))), int(min(H - 1, max(p0[1], p1[1], p2[1])))
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        d = (p1[1] - p2[1]) * (p0[0] - p2[0]) + (p2[0] - p1[0]) * (p0[1] - p2[1])
        if abs(d) < 1e-9: continue
        l1 = ((p1[1] - p2[1]) * (xs - p2[0]) + (p2[0] - p1[0]) * (ys - p2[1])) / d
        l2 = ((p2[1] - p0[1]) * (xs - p2[0]) + (p0[0] - p2[0]) * (ys - p2[1])) / d
        m = (l1 >= -0.001) & (l2 >= -0.001) & (l1 + l2 <= 1.001)
        img[y0:y1 + 1, x0:x1 + 1][m] = 1.0
n = 0
for model in ('mh_young', 'mh_yak1', 'mh_oldw', 'mh_yak2'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f"{SP}/glb/{model}.glb")
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('lod1'))
    for o in bpy.data.objects:
        if o.type == 'MESH' and o is not mesh: o.hide_viewport = True
    act = next(a for a in bpy.data.actions if a.name.lower().startswith('walk') and 'stride' not in a.name.lower())
    arm.animation_data.action = act
    f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    for k, (frac, yaw) in enumerate(((0.0, 90), (0.25, 90), (0.5, 270), (0.75, 70), (0.12, 250), (0.6, 100))):
        bpy.context.scene.frame_set(int(f0 + (f1 - f0) * frac))
        dg = bpy.context.evaluated_depsgraph_get(); e = mesh.evaluated_get(dg); me = e.to_mesh()
        v = np.array([(e.matrix_world @ p.co)[:] for p in me.vertices])
        t = math.radians(yaw); x = v[:, 0] * math.cos(t) - v[:, 1] * math.sin(t); y = v[:, 0] * math.sin(t) + v[:, 1] * math.cos(t); z = v[:, 2]
        y = y - y.min() * 0 + z * STRETCH  # the sun shines from -Y: each point's shadow falls further along +Y the higher it is
        px = (x - (x.min() + x.max()) / 2) * PX + W / 2
        py = H - 24 - ((y - np.min(v[:, 1] * 0 + 0)) * PX)
        pts = np.stack([px, py], 1)
        img = np.zeros((H, W), dtype=np.float32)
        raster(img, pts, [tuple(tr.vertices) for tr in me.loop_triangles])
        e.to_mesh_clear()
        rgba = np.zeros((H, W, 4), dtype=np.float32); rgba[..., :3] = 1.0; rgba[..., 3] = img
        out = bpy.data.images.new(f'sh{n}', W, H, alpha=True); out.pixels = rgba[::-1].ravel().tolist()
        out.filepath_raw = f"{SP}/shadows/shadow_{n}.png"; out.file_format = 'PNG'; out.save(); n += 1
        print('SHADOW', model, k, n - 1, 'rows', int(np.nonzero(img.sum(1))[0].min()), int(np.nonzero(img.sum(1))[0].max()))
