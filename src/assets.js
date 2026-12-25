// Loads the compressed models written by tools/compress.mjs.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export async function loadModel(url) {
  const r = await fetch(url + '.gz'); if (!r.ok) throw new Error(`${url}: ${r.status}`); let b = await r.arrayBuffer(); const m = new Uint8Array(b, 0, 2);
  // some web servers unpack .gz files on the way, so look at the data rather than trusting the name
  if (m[0] === 0x1f && m[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return loader.parseAsync(b, '');
}
