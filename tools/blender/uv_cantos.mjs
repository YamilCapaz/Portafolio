// Rehace las UV de los cantos del bloque de páginas (Veo Leo): en el .blend venían torcidas
// (un vértice cruzado) y la textura se veía corrida en diagonal.
// Uso (desde una carpeta con @gltf-transform/core instalado):
//   node uv_cantos.mjs entrada.glb salida.glb "Material.007:arriba" "Material.008:frente"
//   arriba = caras superior/inferior (u = grosor, v = ancho) · frente = canto exterior (u = grosor, v = alto)
import { NodeIO } from "@gltf-transform/core";
const [, , inp, out, ...specs] = process.argv;
const io = new NodeIO();
const doc = await io.read(inp);
const kinds = Object.fromEntries(specs.map((s) => s.split(":")));
for (const mesh of doc.getRoot().listMeshes())
  for (const prim of mesh.listPrimitives()) {
    const kind = kinds[prim.getMaterial()?.getName()];
    if (!kind) continue;
    const pos = prim.getAttribute("POSITION"), uv = prim.getAttribute("TEXCOORD_0");
    // límites del bloque entero (todas las primitivas de la malla)
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of mesh.listPrimitives()) {
      const a = p.getAttribute("POSITION");
      for (let i = 0; i < a.getCount(); i++) a.getElement(i, []).forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); });
    }
    const n = (x, k) => (x - lo[k]) / (hi[k] - lo[k]);
    for (let i = 0; i < pos.getCount(); i++) {
      const [x, y, z] = pos.getElement(i, []); // glTF: y = grosor (z de Blender), -z = alto (y de Blender)
      const u = 1 - n(y, 1);
      const v = kind === "arriba" ? n(x, 0) : 1 - n(z, 2);
      uv.setElement(i, [u, 1 - v]);
    }
    console.log("UV rehechas:", prim.getMaterial().getName(), kind, pos.getCount(), "vértices");
  }
await io.write(out, doc);
