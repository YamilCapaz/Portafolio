"""Agrega el pliegue vertical ("abrir") a la revista.

Uso: python fold.py entrada.blend salida.blend [signo]
Fotograma 1 = doblada (mitad izquierda sobre la derecha), fotograma 40 = abierta.
"""
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix

src, dst = sys.argv[1], sys.argv[2]
SIGN = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0

FOLD_X = 0.100          # pliegue a 100 mm del borde izquierdo
F_CLOSED, F_OPEN = 1, 40

bpy.ops.wm.open_mainfile(filepath=src)
scene = bpy.context.scene
LAYERS = sorted(o.name for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("Plano"))
scene.frame_set(F_CLOSED)

# 1) Plano.003: sus 6 hojas son instancias; hay que "realizarlas" para que el pliegue las afecte.
p3 = bpy.data.objects["Plano.003"]
gn = next(m for m in p3.modifiers if m.type == "NODES")
ng = gn.node_group
if not any(n.bl_idname == "GeometryNodeRealizeInstances" for n in ng.nodes):
    out = next(n for n in ng.nodes if n.bl_idname == "NodeGroupOutput")
    link = next(l for l in ng.links if l.to_node == out)
    real = ng.nodes.new("GeometryNodeRealizeInstances")
    real.location = (out.location.x - 200, out.location.y - 150)
    from_sock = link.from_socket
    ng.links.remove(link)
    ng.links.new(from_sock, real.inputs[0])
    ng.links.new(real.outputs[0], out.inputs[0])
# Su Solidify no tenía efecto sobre instancias; se apaga para que el aspecto no cambie.
for m in p3.modifiers:
    if m.type == "SOLIDIFY":
        m.show_viewport = m.show_render = False

# 2) Grosor real de la pila (bordes inferior y superior en Z, en mundo).
dg = bpy.context.evaluated_depsgraph_get()
zmin, zmax = math.inf, -math.inf
for n in LAYERS:
    ob = bpy.data.objects[n].evaluated_get(dg)
    me = ob.to_mesh()
    for v in me.vertices:
        z = (ob.matrix_world @ v.co).z
        zmin, zmax = min(zmin, z), max(zmax, z)
    ob.to_mesh_clear()
R = (zmax - zmin) + 0.0003        # radio de la capa exterior; la interior queda casi tocándose
W = math.pi * R                   # ancho de la franja que se curva
print(f"stack z {zmin*1000:.3f}..{zmax*1000:.3f} mm  R={R*1000:.2f} mm  franja={W*1000:.2f} mm")

# 3) Más resolución en la franja del pliegue (cortes cada 0.4 mm; los UV se interpolan).
lo, hi = FOLD_X - W / 2 - 0.001, FOLD_X + W / 2 + 0.001
cuts = [lo + i * 0.0004 for i in range(int((hi - lo) / 0.0004) + 1)]
for n in LAYERS:
    ob = bpy.data.objects[n]
    mw_inv = ob.matrix_world.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    for x in cuts:
        co = mw_inv @ Vector((x, 0, 0))
        no = (mw_inv.to_3x3().transposed().inverted() @ Vector((1, 0, 0))).normalized()
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, dist=1e-7)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()

# 4) Empty "Pliegue": eje local Z = línea del pliegue (Y del mundo), local Y = hacia arriba (Z del mundo).
#    Se coloca en el borde derecho de la franja, a la altura de la base de la pila.
piv = bpy.data.objects.get("Pliegue") or bpy.data.objects.new("Pliegue", None)
if piv.name not in scene.collection.all_objects:
    bpy.data.collections["Collection"].objects.link(piv)
piv.empty_display_type = "SINGLE_ARROW"
piv.empty_display_size = 0.02
piv.matrix_world = Matrix.Translation((FOLD_X + W / 2, 0.0, zmin)) @ Matrix.Rotation(math.pi / 2, 4, "X")
root = bpy.data.objects["Vacío.003"]
mw = piv.matrix_world.copy()
piv.parent = root
piv.matrix_parent_inverse = root.matrix_world.inverted()
piv.matrix_world = mw

# 5) Modificador de pliegue al final de cada capa, animado 1 → 40.
for n in LAYERS:
    ob = bpy.data.objects[n]
    m = ob.modifiers.get("Pliegue") or ob.modifiers.new("Pliegue", "SIMPLE_DEFORM")
    m.deform_method = "BEND"
    m.deform_axis = "Z"
    m.origin = piv
    # Límites como fracción del ancho del objeto (0..210 mm medido desde el Empty).
    x0, x1 = 0.0, 0.210
    span = x1 - x0
    m.limits = ((FOLD_X - W / 2 - x0) / span, (FOLD_X + W / 2 - x0) / span)
    m.angle = SIGN * math.pi
    m.keyframe_insert("angle", frame=F_CLOSED)
    m.angle = 0.0
    m.keyframe_insert("angle", frame=F_OPEN)
    fcs = [f for l in ob.animation_data.action.layers for st in l.strips for cb in st.channelbags
           for f in cb.fcurves if f.data_path == 'modifiers["Pliegue"].angle']
    for k in fcs[0].keyframe_points:
        k.interpolation = "BEZIER"
        k.easing = "AUTO"

scene.frame_set(F_CLOSED)
bpy.ops.wm.save_as_mainfile(filepath=dst, compress=True)
print("saved", dst)
