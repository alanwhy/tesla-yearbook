"""Run in Blender: --background --python prepare-model.py -- source.glb result.glb."""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Matrix, Vector

source, target = map(lambda x: Path(x).resolve(), sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
corners = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
low = Vector(tuple(min(c[i] for c in corners) for i in range(3)))
high = Vector(tuple(max(c[i] for c in corners) for i in range(3)))
center = (low + high) / 2
center.z = low.z
scale = 4.69 / (high.y - low.y)
normalize = Matrix.Scale(scale, 4) @ Matrix.Rotation(-math.pi / 2, 4, 'Z') @ Matrix.Translation(-center)
before = 0
for obj in meshes:
    world = obj.matrix_world.copy()
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    obj.data = obj.data.copy()
    obj.data.transform(normalize @ world)
    count = sum(len(p.vertices)-2 for p in obj.data.polygons)
    before += count
    if count > 1000:
        material = obj.data.materials[0].name.lower() if obj.data.materials else ''
        ratio = .7 if material.startswith('primary') else .35
        if any(k in material for k in ['leather', 'carpet', 'belt', 'plastic']):
            ratio = .2
        modifier = obj.modifiers.new('Web display optimization', 'DECIMATE')
        modifier.ratio = ratio
        modifier.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=modifier.name)
for obj in list(bpy.context.scene.objects):
    if obj.type != 'MESH':
        bpy.data.objects.remove(obj, do_unlink=True)
groups = {}
for obj in meshes:
    key = tuple(m.name for m in obj.data.materials if m)
    # Each wheel object contains both sides of one axle. Keep wheel centres
    # separate from chrome trim and leave the brake callipers on the body.
    prefix = 'Front' if obj.name.startswith('wheels_') else 'Rear' if obj.name.startswith('wheels.001_') else 'Body'
    groups.setdefault((prefix, key), []).append(obj)
for (prefix, key), objects in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects: obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1: bpy.ops.object.join()
    bpy.context.object.name = prefix + '_' + (key[0] if key else 'unassigned')
bpy.ops.object.select_all(action='SELECT')
bpy.context.scene['model_title'] = 'Tesla 2018 Model 3'
bpy.context.scene['model_author'] = 'Ameer Studio'
bpy.context.scene['model_license'] = 'CC-BY-4.0'
bpy.context.scene['model_source'] = 'https://sketchfab.com/3d-models/tesla-2018-model-3-5ef9b845aaf44203b6d04e2c677e444f'
bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB', export_animations=False, export_cameras=False, export_lights=False, export_extras=True)
after = sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
print('MODEL_OPTIMIZATION', json.dumps({'originalTriangles': before, 'optimizedTriangles': after, 'lengthMeters': 4.69, 'meshes': len(groups), 'outputBytes': target.stat().st_size}))
