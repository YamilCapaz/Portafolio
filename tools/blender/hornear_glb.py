"""Hornea las animaciones hechas con modificadores (pliegue, curvatura de página) en shape keys
y exporta un .glb para la web.

Uso (con Blender o el módulo bpy):
  blender -b "archivo.blend" --python hornear_glb.py -- salida.glb
  python hornear_glb.py archivo.blend salida.glb

Tramos de la línea de tiempo (iguales en todos los libros):
  1-40    abrir   (desdoblar; solo libros que se pliegan)
  60-100  leer    (abre la primera página)
  120-160 cerrar  (la cierra)
"""
import bpy, sys

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
if len(argv) == 2:
    bpy.ops.wm.open_mainfile(filepath=argv[0])
out = argv[-1]

STEP = 3
RANGES = [(1, 40), (60, 100), (120, 160)]
MAX_TEX = 1400          # ancho máximo de las texturas dentro del .glb
EPS = 1e-6

scene = bpy.context.scene
samples = []
for a, b in RANGES:
    fr = list(range(a, b + 1, STEP))
    if fr[-1] != b:
        fr.append(b)
    samples += fr
REST = 40   # forma base: abierta y plana

meshes = [o for o in scene.objects if o.type == "MESH"]


def coords_at(ob, f):
    scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    co = [v.co.copy() for v in me.vertices]
    ev.to_mesh_clear()
    return co


for ob in meshes:
    scene.frame_set(REST)
    dg = bpy.context.evaluated_depsgraph_get()
    baked = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    base = [v.co.copy() for v in baked.vertices]
    shapes = {}
    for f in samples:
        co = coords_at(ob, f)
        if len(co) != len(base):
            raise RuntimeError(f"{ob.name}: la topología cambia en el fotograma {f}")
        if max((a - b).length for a, b in zip(co, base)) > EPS:
            shapes[f] = co

    # Reemplaza la malla por la horneada y quita los modificadores
    ob.modifiers.clear()
    ob.data = baked
    if ob.animation_data and ob.animation_data.action:
        act = ob.animation_data.action
        for l in act.layers:
            for st in l.strips:
                for cb in st.channelbags:
                    for fc in [fc for fc in cb.fcurves if fc.data_path.startswith("modifiers")]:
                        cb.fcurves.remove(fc)
    if not shapes:
        continue
    ob.shape_key_add(name="Basis", from_mix=False)
    keys = {}
    for f, co in shapes.items():
        kb = ob.shape_key_add(name=f"f{f:03d}", from_mix=False)
        for v, c in zip(kb.data, co):
            v.co = c
        keys[f] = kb
    # Cada key vale 1 en su fotograma y 0 en los muestreos vecinos (interpolación lineal)
    for f, kb in keys.items():
        i = samples.index(f)
        for j, val in ((i - 1, 0.0), (i, 1.0), (i + 1, 0.0)):
            if 0 <= j < len(samples):
                kb.value = val
                kb.keyframe_insert("value", frame=samples[j])
    sk_act = ob.data.shape_keys.animation_data.action
    for l in sk_act.layers:
        for st in l.strips:
            for cb in st.channelbags:
                for fc in cb.fcurves:
                    for k in fc.keyframe_points:
                        k.interpolation = "LINEAR"
    print(f"{ob.name}: {len(baked.vertices)} vértices, {len(keys)} shape keys")

# Texturas más livianas para la web
for img in bpy.data.images:
    if img.size[0] > MAX_TEX:
        w, h = img.size
        img.scale(MAX_TEX, round(h * MAX_TEX / w))
        img.pack()
        img.file_format = "JPEG"

for ob in [o for o in scene.objects if o.type in {"CAMERA", "LIGHT"}]:
    bpy.data.objects.remove(ob)

scene.frame_start, scene.frame_end = 1, 160
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_animations=True,
    export_animation_mode="SCENE",
    export_morph=True,
    export_morph_normal=False,
    export_force_sampling=True,
    export_frame_step=1,
    export_image_format="JPEG",
    export_jpeg_quality=82,
    export_cameras=False,
    export_lights=False,
)
print("exportado", out)
