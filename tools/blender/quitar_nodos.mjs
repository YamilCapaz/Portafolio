// Quita nodos (y su animación) de un glb sin comprimir. Uso (con @gltf-transform instalado):
//   node quitar_nodos.mjs entrada.glb salida.glb "Plano.004" "Plano.001"
import { NodeIO } from '@gltf-transform/core';
import { prune } from '@gltf-transform/functions';
const [,, inp, out, ...names] = process.argv;
const io = new NodeIO();
const doc = await io.read(inp);
const root = doc.getRoot();
for (const n of root.listNodes()) if (names.includes(n.getName())) {
  for (const a of root.listAnimations()) for (const c of a.listChannels()) if (c.getTargetNode() === n) { c.getSampler()?.dispose(); c.dispose(); }
  n.listChildren().forEach(ch => ch.dispose()); n.dispose();
}
await doc.transform(prune());
await io.write(out, doc);
console.log(root.listMeshes().map(m => m.getName()).join(' '));
