// Quita los metadatos EXIF (segmentos APP1) de las texturas JPEG de un .glb, sin recomprimirlas.
// Algunas imágenes traen "orientación EXIF" (p. ej. girar 90°): Blender la ignora, pero el navegador
// la aplica y la textura aparece girada y estirada en la web (pasó con los cantos de Veo Leo).
// Uso (desde una carpeta con @gltf-transform/core, /extensions y meshoptimizer instalados):
//   node sin_exif.mjs entrada.glb salida.glb      (también sirve con modelos ya comprimidos con meshopt)
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
const [, , inp, out] = process.argv;
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(inp);
const strip = (b) => {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null; // no es JPEG
  const parts = [b.subarray(0, 2)];
  let i = 2, dropped = 0;
  while (i < b.length - 4 && b[i] === 0xff) {
    const m = b[i + 1];
    if (m === 0xda) break; // empieza la imagen: el resto se copia tal cual
    const len = (b[i + 2] << 8) | b[i + 3];
    if (m === 0xe1) dropped++;
    else parts.push(b.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  if (!dropped) return null;
  parts.push(b.subarray(i));
  return Buffer.concat(parts);
};
for (const t of doc.getRoot().listTextures()) {
  const s = strip(t.getImage());
  if (s) {
    t.setImage(new Uint8Array(s));
    console.log("EXIF quitado:", t.getName());
  }
}
await io.write(out, doc);
