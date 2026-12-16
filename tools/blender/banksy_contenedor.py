"""Banksy: calado de la primera página (curvas de "corte") y contenedor de cartón negro.

Uso: python banksy_contenedor.py entrada.blend salida.blend corte.json
- La página 0 ("Plano") recibe grosor de papel y el calado real (booleano aplicado a la malla),
  así el corte se mueve con la animación «leer» que ya existe.
- Contenedor de cartón piedra negro (paredes de 1,5 mm), con marco calado al frente y ranura abajo.
- Fotogramas 1 → 40: el libro baja y sale por la ranura (Empty "Libro" padre de los vacíos del libro).
- corte.json: los polígonos del calado en coordenadas de la página (para el lector web).
"""
import bpy, bmesh, sys, json, math
from mathutils import Vector, Matrix

src, dst, cut_json = sys.argv[1], sys.argv[2], sys.argv[3]
bpy.ops.wm.open_mainfile(filepath=src)
if bpy.context.object and bpy.context.object.mode != "OBJECT":
    bpy.ops.object.mode_set(mode="OBJECT")  # el .blend venía guardado en modo edición
scene = bpy.context.scene
scene.frame_set(1)
coll = bpy.data.collections["Collection"]

PAPER = 0.00025      # grosor de la página calada
WALL = 0.0015        # cartón piedra
GAP = 0.001          # holgura entre libro y caja
BORDER = 0.016       # ancho del marco frontal

page = bpy.data.objects["Plano"]
corte = bpy.data.objects["corte"]
curves = [o for o in corte.children_recursive if o.type == "CURVE"]
print("curvas del corte:", len(curves))

# ---------------- 1) cortador a partir de las curvas ----------------
dg = bpy.context.evaluated_depsgraph_get()
bm = bmesh.new()
polys = []
page_inv = page.matrix_world.inverted()
for c in curves:
    me = bpy.data.meshes.new_from_object(c.evaluated_get(dg), depsgraph=dg)
    me.transform(c.matrix_world)
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
# polígonos (contornos) para el lector: los splines de cada curva en coords locales de la página
for c in curves:
    for sp in c.data.splines:
        pts = []
        res = 12
        bp = sp.bezier_points
        n = len(bp)
        for i in range(n):
            a, b = bp[i], bp[(i + 1) % n]
            for t in range(res):
                u = t / res
                p = ((1 - u) ** 3) * a.co + 3 * ((1 - u) ** 2) * u * a.handle_right + 3 * (1 - u) * u * u * b.handle_left + (u ** 3) * b.co
                w = c.matrix_world @ p
                pts.append([round(w.x, 6), round(w.y, 6)])
        polys.append(pts)

for v in bm.verts:
    v.co.z = -0.003
ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
for v in [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]:
    v.co.z = 0.003
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
cut_me = bpy.data.meshes.new("cortador")
bm.to_mesh(cut_me)
bm.free()
cutter = bpy.data.objects.new("cortador", cut_me)
coll.objects.link(cutter)

# ---------------- 2) página 0: grosor + calado, aplicados a la malla ----------------
sd = page.modifiers["Deformación_simple"]
sd.show_viewport = sd.show_render = False
sol = page.modifiers.new("Papel", "SOLIDIFY")
sol.thickness = PAPER
sol.offset = 1.0
sol.use_even_offset = True
boo = page.modifiers.new("Calado", "BOOLEAN")
boo.operation = "DIFFERENCE"
boo.solver = "EXACT"
boo.object = cutter
boo.use_self = True          # las curvas se superponen entre sí
boo.use_hole_tolerant = True
# el booleano usa coordenadas de mundo; el cortador ya está en mundo
dg = bpy.context.evaluated_depsgraph_get()
cut_page = bpy.data.meshes.new_from_object(page.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
page.modifiers.remove(boo)
page.modifiers.remove(sol)
old = page.data
page.data = cut_page
bm = bmesh.new()
bm.from_mesh(cut_page)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
# sobre el bloque, sin tocarlo (evita parpadeo entre caras coplanares)
for v in bm.verts:
    v.co.z += 0.00005
bm.to_mesh(cut_page)
bm.free()
sd.show_viewport = sd.show_render = True
print("página calada:", len(cut_page.vertices), "vértices (antes", len(old.vertices), ")")

paper = bpy.data.materials.new("Papel blanco")
paper.use_nodes = True
bsdf = paper.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.93, 0.92, 0.9, 1)
bsdf.inputs["Roughness"].default_value = 0.9
page.data.materials.clear()
page.data.materials.append(paper)

bpy.data.objects.remove(cutter)
for o in [corte] + curves:
    bpy.data.objects.remove(o)
for n in ("Curve.011", "Vacío.004"):
    if n in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[n])

# La contratapa (Plano.002) repetía el volumen del bloque, con la página 1 en su cara superior
# (se veía espejada a través del calado). Se deja solo su cara inferior: un plano con la
# página final, mirando hacia abajo, 0,05 mm bajo el bloque.
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
blk = bpy.data.objects["Plano.001"].evaluated_get(dg)
_bm = blk.to_mesh()
z_bot = min((blk.matrix_world @ v.co).z for v in _bm.vertices)
blk.to_mesh_clear()
back = bpy.data.objects["Plano.002"]
back.modifiers.clear()
if back.animation_data:
    back.animation_data_clear()
back_me = back.data               # se edita en su sitio (reasignar .data no surte efecto aquí)
inv = back.matrix_world.inverted()
for v in back_me.vertices:
    w = back.matrix_world @ v.co
    w.z = z_bot - 0.00005
    v.co = inv @ w
for poly in back_me.polygons:
    poly.material_index = 1          # Material.003 = página final
back_me.flip_normals()
print("contratapa:", len(back_me.vertices), "vértices, z", round((back.matrix_world @ back_me.vertices[0].co).z * 1000, 3), "mm")

# ---------------- 3) contenedor ----------------
dg = bpy.context.evaluated_depsgraph_get()
lo = Vector((1e9, 1e9, 1e9))
hi = Vector((-1e9, -1e9, -1e9))
for n in ("Plano", "Plano.001", "Plano.002"):
    ob = bpy.data.objects[n].evaluated_get(dg)
    me = ob.to_mesh()
    for v in me.vertices:
        w = ob.matrix_world @ v.co
        lo = Vector(map(min, lo, w))
        hi = Vector(map(max, hi, w))
    ob.to_mesh_clear()
print("libro", [round(x * 1000, 2) for x in lo], [round(x * 1000, 2) for x in hi])

ix0, ix1 = lo.x - GAP, hi.x + GAP           # interior
iy0, iy1 = lo.y - GAP, hi.y + GAP
iz0, iz1 = lo.z - GAP, hi.z + GAP
ox0, ox1 = ix0 - WALL, ix1 + WALL           # exterior
oy1 = iy1 + WALL
oz0, oz1 = iz0 - WALL, iz1 + WALL

bm = bmesh.new()


def box(x0, x1, y0, y1, z0, z1):
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r["verts"]:
        v.co.x = x0 if v.co.x < 0 else x1
        v.co.y = y0 if v.co.y < 0 else y1
        v.co.z = z0 if v.co.z < 0 else z1


box(ox0, ox1, iy0, oy1, oz0, iz0)                 # fondo (detrás del libro)
box(ox0, ix0, iy0, iy1, iz0, iz1)                 # pared izquierda
box(ix1, ox1, iy0, iy1, iz0, iz1)                 # pared derecha
box(ox0, ox1, iy1, oy1, iz0, iz1)                 # pared superior
# abajo no hay pared: es la ranura por donde sale el libro
# frente: marco con ventana
fx0, fx1, fy0, fy1 = ox0 + BORDER, ox1 - BORDER, iy0 + BORDER, oy1 - BORDER
box(ox0, ox1, iy0, fy0, iz1, oz1)
box(ox0, ox1, fy1, oy1, iz1, oz1)
box(ox0, fx0, fy0, fy1, iz1, oz1)
box(fx1, ox1, fy0, fy1, iz1, oz1)
bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-7)
box_me = bpy.data.meshes.new("Contenedor")
bm.to_mesh(box_me)
bm.free()
box_ob = bpy.data.objects.new("Contenedor", box_me)
coll.objects.link(box_ob)
card = bpy.data.materials.new("Cartón piedra negro")
card.use_nodes = True
b2 = card.node_tree.nodes.get("Principled BSDF")
b2.inputs["Base Color"].default_value = (0.018, 0.018, 0.018, 1)
b2.inputs["Roughness"].default_value = 0.85
box_me.materials.append(card)

# ---------------- 4) el libro sale por la ranura: 1 → 40 ----------------
D = (iy1 - iy0) + WALL + 0.004   # distancia para quedar completamente fuera, justo debajo
box_ob.location.y = D
libro = bpy.data.objects.new("Libro", None)
libro.empty_display_type = "ARROWS"
libro.empty_display_size = 0.03
coll.objects.link(libro)
for n in ("Vacío.001", "Vacío.002", "Vacío.006"):
    ob = bpy.data.objects[n]
    mw = ob.matrix_world.copy()
    ob.parent = libro
    ob.matrix_world = mw
libro.location.y = D
libro.keyframe_insert("location", index=1, frame=1)
libro.location.y = 0.0
libro.keyframe_insert("location", index=1, frame=40)
for l in libro.animation_data.action.layers:
    for st in l.strips:
        for cb in st.channelbags:
            for fc in cb.fcurves:
                for k in fc.keyframe_points:
                    k.interpolation = "BEZIER"
                    k.easing = "AUTO"

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=dst, compress=True)
json.dump({"page": {"x0": round(lo.x, 6), "x1": round(hi.x, 6), "y0": round(lo.y, 6), "y1": round(hi.y, 6)}, "polys": polys}, open(cut_json, "w"))
print("guardado", dst, "· contenedor", [round(x * 1000, 1) for x in (ox1 - ox0, oy1 - iy0, oz1 - oz0)], "mm")
