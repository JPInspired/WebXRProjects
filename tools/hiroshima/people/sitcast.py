# Seated people: the model's legs and spine posed by hand, then thrown on the ground as in shadowcast.py.
import bpy, sys, math, numpy as np
from mathutils import Euler, Vector
sys.argv = sys.argv[:sys.argv.index('--')+1] + sys.argv[sys.argv.index('--')+1:]
SP = sys.argv[sys.argv.index('--')+1]
exec(open(SP + '/tools/shadowcast.py').read().split('n = 0')[0])  # W, H, PX, STRETCH and raster()
SEAT = 0.46  # a step or kerb: the hips sit this high
POSES = {  # bone: (axis, degrees) in the bone's own frame; tried until the legs bend forward
    'thigh_l': ('X', -90), 'thigh_r': ('X', -90), 'calf_l': ('X', 90), 'calf_r': ('X', 90),
}
SIGN = float(sys.argv[sys.argv.index('--')+2]) if len(sys.argv) > sys.argv.index('--')+2 else 1.0
n = 100
for model in ('mh_yak1', 'mh_yak2', 'mh_young', 'mh_oldw'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f"{SP}/glb/{model}.glb")
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('lod1'))
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'; pb.rotation_euler = (0, 0, 0); pb.location = (0, 0, 0)
    for name, (ax, deg) in POSES.items():
        pb = arm.pose.bones[name]; e = [0, 0, 0]; e['XYZ'.index(ax)] = math.radians(deg * (SIGN if name.startswith('thigh') else 1)); pb.rotation_euler = e
    bpy.context.view_layer.update()
    for k, (yaw, lean) in enumerate(((90, 0.0), (270, 0.0), (75, 0.0))):
        dg = bpy.context.evaluated_depsgraph_get(); e = mesh.evaluated_get(dg); me = e.to_mesh()
        v = np.array([(e.matrix_world @ p.co)[:] for p in me.vertices])
        print('SIT', model, 'zrange', round(v[:,2].min(),2), round(v[:,2].max(),2), 'yrange', round(v[:,1].min(),2), round(v[:,1].max(),2))
        v[:, 2] -= v[:, 2].min() - 0.0
        t = math.radians(yaw); x = v[:, 0] * math.cos(t) - v[:, 1] * math.sin(t); y = v[:, 0] * math.sin(t) + v[:, 1] * math.cos(t); z = v[:, 2]
        y = y + z * STRETCH
        px = (x - (x.min() + x.max()) / 2) * PX + W / 2; py = H - 24 - (y - y.min()) * PX
        img = np.zeros((H, W), dtype=np.float32)
        raster(img, np.stack([px, py], 1), [tuple(tr.vertices) for tr in me.loop_triangles]); e.to_mesh_clear()
        rgba = np.zeros((H, W, 4), dtype=np.float32); rgba[..., :3] = 1.0; rgba[..., 3] = img
        out = bpy.data.images.new(f'sit{n}', W, H, alpha=True); out.pixels = rgba[::-1].ravel().tolist()
        out.filepath_raw = f"{SP}/shadows/shadow_{n}.png"; out.file_format = 'PNG'; out.save(); n += 1
