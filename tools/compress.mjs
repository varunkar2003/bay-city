// Shrinks new models and textures before they are committed: node tools/compress.mjs [folder]
//   *.glb            -> *.glb.gz  Meshopt, then gzip. Lossless: no quantisation, because the game merges raw vertex data.
//   tex/*.jpg        -> *.webp    higher quality for normal maps, where errors show up as wrong lighting.
// The original is removed once its smaller version is written. src/assets.js loads the .glb.gz files.
import fs from 'node:fs'; import path from 'node:path'; import { gzipSync } from 'node:zlib'; import { fileURLToPath } from 'node:url';
import sharp from 'sharp'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/assets'));
await MeshoptEncoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
async function model(f) { const d = await io.read(f); d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); return gzipSync(await io.writeBinary(d), { level: 9 }); }
const quality = f => /_nor\./.test(f) ? 92 : /_arm\./.test(f) ? 82 : 88;
const image = f => sharp(f).webp({ quality: quality(f), smartSubsample: true, effort: 6 }).toBuffer();

let before = 0, after = 0;
for (const rel of fs.readdirSync(root, { recursive: true })) {
  const f = path.join(root, rel), glb = f.endsWith('.glb'); if (!glb && !(f.endsWith('.jpg') && path.basename(path.dirname(f)) === 'tex')) continue;
  const out = glb ? f + '.gz' : f.replace(/\.jpg$/, '.webp'), was = fs.statSync(f).size, data = await (glb ? model : image)(f);
  fs.writeFileSync(out, data); fs.rmSync(f); before += was; after += data.length; console.log(`${rel}  ${(was / 1024).toFixed(0)} -> ${(data.length / 1024).toFixed(0)} KB`);
}
console.log(before ? `Total ${(before / 1e6).toFixed(1)} -> ${(after / 1e6).toFixed(1)} MB` : 'Nothing to do.');
