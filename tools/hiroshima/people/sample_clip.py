# Samples a Rocketbox animation clip (FBX) once, in a clean scene, into a JSON file: every bone's pose matrix at every frame, plus the rest pose.
# (Done apart from the figure build because the pelvis movement is only read correctly in a scene that holds nothing else.)
import bpy, sys, json, os
from mathutils import Vector
SP = sys.argv[sys.argv.index('--')+1]; names = sys.argv[sys.argv.index('--')+2:]
for n in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=f"{SP}/rb_chars/anim_xy/{n}.fbx")
    A = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    act = A.animation_data.action; f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    m = lambda x: [list(r) for r in x]
    bpy.context.scene.frame_set(f0)
    out = {'fps': 30, 'frames': f1 - f0 + 1, 'world': m(A.matrix_world), 'worlds': [], 'rest': {b.name: m(b.matrix_local) for b in A.data.bones}, 'dir': {b.name: list((sum((c.head_local for c in b.children), Vector((0, 0, 0))) / len(b.children) if b.children else b.tail_local) - b.head_local) for b in A.data.bones}, 'pose': []}
    for fr in range(f0, f1 + 1):
        bpy.context.scene.frame_set(fr)
        out['worlds'].append(m(A.matrix_world))
        out['pose'].append({b.name: m(A.pose.bones[b.name].matrix) for b in A.data.bones})
    os.makedirs(f"{SP}/clips", exist_ok=True)
    json.dump(out, open(f"{SP}/clips/{n}.json", 'w'))
    print('SAMPLED', n, out['frames'], 'object at 0,8,16,32:', [tuple(round(out['worlds'][i][r][3], 3) for r in range(3)) for i in (0, 8, 16, 32)])
