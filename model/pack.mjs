import {NodeIO} from '@gltf-transform/core';import {weld,simplify,quantize,prune,mergeDocuments,unpartition} from '@gltf-transform/functions';import {KHRMeshQuantization} from '@gltf-transform/extensions';import {MeshoptSimplifier} from 'meshoptimizer';import zlib from 'zlib';import fs from 'fs'
await MeshoptSimplifier.ready
const [,,o,...files]=process.argv,io=new NodeIO().registerExtensions([KHRMeshQuantization]);const d=await io.read(files[0]);for(const f of files.slice(1))mergeDocuments(d,await io.read(f))
const [first,...rest]=d.getRoot().listScenes();for(const s of rest){for(const n of s.listChildren())first.addChild(n);s.dispose()}
for(const m of d.getRoot().listMaterials()){m.setBaseColorTexture(null)}
for(const t of d.getRoot().listTextures())t.dispose()
await d.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:+(process.env.RATIO||.45),error:.0012}),quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:14}),prune({keepAttributes:true}),unpartition())
const b=await io.writeBinary(d);const z=zlib.gzipSync(b,{level:9});fs.writeFileSync(o,z)
let t=0;for(const m of d.getRoot().listMeshes())for(const p of m.listPrimitives())t+=p.getIndices().getCount()/3
console.log('tris',t,'raw',b.length>>10,'gz',z.length>>10,'KB',d.getRoot().listNodes().map(n=>n.getName()).join(' '))
