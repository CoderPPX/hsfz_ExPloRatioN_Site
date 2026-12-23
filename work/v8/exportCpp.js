import {classPlate} from './src/classPlates.js'
import {sheet,texturesReady} from './src/surfaceLibrary.js'
import {World} from './src/world.js'
import {grounds} from './src/grounds.js'
import {academic} from './src/academic.js'
import {library} from './src/library.js'
import {outer} from './src/outer.js'
import {chess} from './src/chess.js'
import {setGymShow} from './src/auditorium.js'
import {makeAvatar} from './src/avatar.js'
import {sites,drawMapBase} from './src/map.js'
import {diagram} from './src/diagram.js'
import {views} from './src/views.js'
import {roomPoint,frontSign,lessonYaw,bays} from './src/plan.js'

const MAT_ANTI_TILE = new Set(['stone','granite','grass','track','terrazzo','plaster'])
const MAT_EXT_WIN_RE = /[gG]lass|glazing|window|玻璃|透明篮板/

window.stageCpp = async () => {
  await document.fonts.ready
  const w = new World()
  w.enableLv2()
  grounds(w); academic(w); library(w); outer(w)
  const chessStart = w.obstacles.length, setChess = chess(w), chessEnd = w.obstacles.length
  const model = w.finish()
  w.expand(model)
  setChess(false)
  const dividers = model.getObjectByName('食堂 · 隔板与座号')
  if (dividers) dividers.visible = false
  const avatar = makeAvatar()
  model.add(avatar.root)
  setGymShow(model, true)
  model.updateMatrixWorld(true)

  // Register shared sheets
  const shared = ['patina', 'patinaNR', 'places', 'canopy', 'canopyNR'].map(name => sheet(name))
  for (let i = 0; !texturesReady; i++) {
    if (i > 1500) throw Error('Timed out loading campus texture sheets')
    await new Promise(resolve => setTimeout(resolve, 20))
  }

  // Materials & textures
  const mats = [], textures = [], relief = [], objects = []
  const bakedGeoList = []
  const bakedGeoMap = new Map()
  const lv2ChunkMap = new Map()
  const lv2Chunks = []
  const nodes = []

  function addUnique(arr, o) {
    if (!o) return -1
    const i = arr.indexOf(o)
    if (i >= 0) return i
    arr.push(o)
    return arr.length - 1
  }

  function getOrCreateLv2Chunk(groupName, matName, matIndex, geo) {
    const key = groupName + '\0' + matName
    let id = lv2ChunkMap.get(key)
    if (id !== undefined) return id
    const list = w.lv2Batches[groupName]?.[matName]
    if (!list || !list.length) return -1
    geo.computeBoundingBox()
    const bb = geo.boundingBox
    id = lv2Chunks.length
    lv2Chunks.push({
      name: groupName + ' · ' + matName,
      group: groupName,
      mat: matName,
      materialIndex: matIndex,
      instances: list,
      aabbMin: bb ? [bb.min.x, bb.min.y, bb.min.z] : [0, 0, 0],
      aabbMax: bb ? [bb.max.x, bb.max.y, bb.max.z] : [0, 0, 0],
    })
    lv2ChunkMap.set(key, id)
    return id
  }

  function getOrCreateBakedMesh(geo, name, matIndex) {
    let id = bakedGeoMap.get(geo)
    if (id !== undefined) return id
    geo.computeBoundingBox()
    const bb = geo.boundingBox
    id = bakedGeoList.length
    bakedGeoList.push({
      name,
      geo,
      materialIndex: matIndex,
      aabbMin: bb ? [bb.min.x, bb.min.y, bb.min.z] : [0, 0, 0],
      aabbMax: bb ? [bb.max.x, bb.max.y, bb.max.z] : [0, 0, 0],
    })
    bakedGeoMap.set(geo, id)
    return id
  }

  model.traverse(o => {
    if (!o.name && o.isGroup && o.children[0]?.material?.isShaderMaterial) o.name = '礼堂 · 光束'
    if (o.material?.isShaderMaterial) o.material.name = '舞台追光'
    if (o.isMesh && !o.material.name) o.material.name = '人物 · 校服'
    addUnique(objects, o)

    let chunkType = 0
    let chunkIndex = -1
    let matIndex = -1
    if (o.isMesh && o.geometry) {
      matIndex = addUnique(mats, o.material)
      const lv2Key = o.geometry.userData?.lv2Key
      if (lv2Key) {
        chunkIndex = getOrCreateLv2Chunk(lv2Key.group, lv2Key.mat, matIndex, o.geometry)
        if (chunkIndex >= 0) chunkType = 1
      }
      if (chunkType === 0) {
        chunkIndex = getOrCreateBakedMesh(o.geometry, o.name || 'baked', matIndex)
        chunkType = 2
      }
    }

    const parentIndex = objects.indexOf(o.parent)
    const wm = o.matrixWorld.elements.slice()
    const flags = (o.castShadow ? 1 : 0) | (o.visible ? 2 : 0) | (o.receiveShadow === false ? 8 : 0)
    nodes.push({
      name: o.name || '细节',
      parentIndex,
      chunkType,
      chunkIndex,
      materialIndex: matIndex,
      worldMat: wm,
      flags,
    })
  })

  // Material records
  const matRecords = mats.map(m => {
    const texIdx = addUnique(textures, m.map)
    const nrIdx = addUnique(relief, m.normalMap)
    const mName = m.name || ''
    let flags = 0
    if (m.isMeshBasicMaterial || m.isShaderMaterial) flags |= 1 // unlit
    if (m.transparent) flags |= 2 // transparent
    if (m.side === 2) flags |= 4 // doubleSide
    if (MAT_ANTI_TILE.has(mName)) flags |= 8 // antiTile
    if (mName === 'mirror') flags |= 16 // mirror
    if (mName === 'water') flags |= 32 // water
    if (mName === 'leaf' || mName === 'hedge') flags |= 64 // foliage
    if (mName === 'light') flags |= 128 // light
    if (MAT_EXT_WIN_RE.test(mName)) flags |= 256 // extWindow
    if (mName === '舞台追光') flags |= (1 << 11) | 4 | 2 | 1 // additiveBeam | doubleSide | transparent | unlit
    if ((m.alphaTest ?? 0) > 0.0) flags |= 512 // alphaTest
    if (m.vertexColors) flags |= 1024 // vertexColor
    const col = m.color || m.uniforms?.tint?.value
    return {
      name: mName,
      diffuseTex: texIdx,
      normalTex: nrIdx,
      color: col ? [col.r, col.g, col.b, m.opacity ?? 1] : [1, 1, 1, m.opacity ?? 1],
      roughness: m.roughness ?? 0.69,
      metalness: m.metalness ?? 0.0,
      alphaTest: m.alphaTest ?? 0.0,
      normalGain: m.normalScale?.x ?? 1.0,
      uvOffset: m.map ? [m.map.offset.x, m.map.offset.y] : [0, 0],
      uvRepeat: m.map ? [m.map.repeat.x, m.map.repeat.y] : [1, 1],
      flags,
    }
  })

  // Serialize textures (keep webSurfaces/*.webp referenced directly, only dump canvas PNGs)
  const webSurfaceNames = new Set([
    'oak','oakNR','wood','woodNR','plaster','plasterNR','stone','stoneNR',
    'track','trackNR','grass','grassNR','patina','patinaNR','places',
    'canopy','canopyNR','hsfzClasses','hsfzWall2','hsfzWall3','hsfzWall4',
    'hsfzWall5','hsfzWall6','mathWeekly'
  ])

  async function exportTex(t, prefix, idx, isLinear) {
    const img = t.image
    if (!img?.width || !img?.height) throw Error('Invalid texture ' + prefix + idx + ' ' + t.name)
    const rawName = (t.name || '').replace(/\s*·\s*albedo$/, '').trim()
    const repeat = (t.wrapS === 1000) // THREE.RepeatWrapping
    if (webSurfaceNames.has(rawName)) {
      return {
        file: 'webSurfaces/' + rawName + '.webp',
        isWebpRef: true,
        width: img.width,
        height: img.height,
        isLinear,
        repeat,
        name: rawName,
      }
    }
    let canvas = img
    if (!img.toDataURL) {
      canvas = document.createElement('canvas')
      canvas.width = img.width; canvas.height = img.height
      const ctx = canvas.getContext('2d')
      if (t.isDataTexture) {
        const pixels = new ImageData(new Uint8ClampedArray(img.data.buffer, img.data.byteOffset, img.data.byteLength), img.width, img.height)
        ctx.putImageData(pixels, 0, 0)
      } else ctx.drawImage(img, 0, 0)
    }
    const file = 'textures/' + prefix + idx + '.png'
    await window.saveFile(file, canvas.toDataURL('image/png').split(',')[1])
    return {
      file,
      isWebpRef: false,
      width: img.width,
      height: img.height,
      isLinear,
      repeat,
      name: rawName || (prefix + idx),
    }
  }

  const texRecords = []
  for (let i = 0; i < textures.length; i++) {
    texRecords.push(await exportTex(textures[i], 'T', i, false))
  }
  const nrOffset = texRecords.length
  for (let i = 0; i < relief.length; i++) {
    texRecords.push(await exportTex(relief[i], 'NR', i, true))
  }
  // Adjust matRecords normalTex index to point into unified texRecords[]
  for (const mr of matRecords) {
    if (mr.normalTex >= 0) mr.normalTex += nrOffset
  }

  // Pack Lv.2 primitives binary
  const primDescs = []
  const primVertChunks = []
  const primIdxChunks = []
  let pvOff = 0, piOff = 0
  for (const pr of w.lv2Prims) {
    primDescs.push({
      vertexOffset: pvOff,
      vertexCount: pr.vertexCount,
      indexOffset: piOff,
      indexCount: pr.indexCount,
    })
    primVertChunks.push(pr.verts)
    primIdxChunks.push(pr.indices)
    pvOff += pr.vertexCount
    piOff += pr.indexCount
  }

  // Pack Lv.2 instances binary (208 bytes per instance, matching Lv2InstanceGpu)
  let totalInst = 0
  for (const ch of lv2Chunks) totalInst += ch.instances.length
  const instBuf = new ArrayBuffer(totalInst * 208)
  const instF32 = new Float32Array(instBuf)
  const instU32 = new Uint32Array(instBuf)
  const chunkMetas = []
  let instCursor = 0
  for (let ci = 0; ci < lv2Chunks.length; ci++) {
    const ch = lv2Chunks[ci]
    let totalV = 0, totalI = 0
    const startInst = instCursor
    for (const inst of ch.instances) {
      const base = instCursor * 52 // 208 / 4
      // modelMat (16 floats)
      for (let k = 0; k < 16; k++) instF32[base + k] = inst.m[k]
      // normalMat padded 3x vec4 columns (12 floats)
      instF32[base + 16] = inst.nm[0]; instF32[base + 17] = inst.nm[1]; instF32[base + 18] = inst.nm[2]; instF32[base + 19] = 0
      instF32[base + 20] = inst.nm[3]; instF32[base + 21] = inst.nm[4]; instF32[base + 22] = inst.nm[5]; instF32[base + 23] = 0
      instF32[base + 24] = inst.nm[6]; instF32[base + 25] = inst.nm[7]; instF32[base + 26] = inst.nm[8]; instF32[base + 27] = 0
      // uvRect (4)
      for (let k = 0; k < 4; k++) instF32[base + 28 + k] = inst.uv[k]
      // normalCenter (4)
      for (let k = 0; k < 4; k++) instF32[base + 32 + k] = inst.nc[k]
      // extra0 (4)
      for (let k = 0; k < 4; k++) instF32[base + 36 + k] = inst.e0[k]
      // extra1 (4)
      for (let k = 0; k < 4; k++) instF32[base + 40 + k] = inst.e1[k]
      // scalars
      instU32[base + 44] = inst.col >>> 0
      instU32[base + 45] = inst.flags >>> 0
      instU32[base + 46] = inst.primId >>> 0
      instU32[base + 47] = totalV >>> 0
      instU32[base + 48] = totalI >>> 0
      instF32[base + 49] = inst.h
      instF32[base + 50] = inst.d
      instU32[base + 51] = ci >>> 0

      const pr = primDescs[inst.primId]
      totalV += pr.vertexCount
      totalI += pr.indexCount
      instCursor++
    }
    chunkMetas.push({
      name: ch.name,
      instanceOffset: startInst,
      instanceCount: ch.instances.length,
      totalVertices: totalV,
      totalIndices: totalI,
      materialIndex: ch.materialIndex,
      aabbMin: ch.aabbMin,
      aabbMax: ch.aabbMax,
    })
  }

  // Pack baked meshes binary (right-handed OpenGL coords, NO Z flip, NO winding flip!)
  const bakedVertChunks = []
  const bakedIdxChunks = []
  const bakedMetas = []
  let bvOff = 0, biOff = 0
  for (const bm of bakedGeoList) {
    const g = bm.geo
    const p = g.attributes.position
    const n = g.attributes.normal
    const c = g.attributes.color
    const uv = g.attributes.uv
    const vCount = p.count
    const vBuf = new ArrayBuffer(vCount * 40)
    const vF32 = new Float32Array(vBuf)
    const vU32 = new Uint32Array(vBuf)
    for (let i = 0; i < vCount; i++) {
      const b = i * 10
      vF32[b + 0] = p.getX(i); vF32[b + 1] = p.getY(i); vF32[b + 2] = p.getZ(i)
      vF32[b + 3] = n ? n.getX(i) : 0; vF32[b + 4] = n ? n.getY(i) : 1; vF32[b + 5] = n ? n.getZ(i) : 0
      vF32[b + 6] = uv ? uv.getX(i) : 0; vF32[b + 7] = uv ? uv.getY(i) : 0
      let r = 255, gr = 255, bl = 255
      if (c) {
        r = Math.max(0, Math.min(255, Math.round(c.getX(i) * 255)))
        gr = Math.max(0, Math.min(255, Math.round(c.getY(i) * 255)))
        bl = Math.max(0, Math.min(255, Math.round(c.getZ(i) * 255)))
      }
      vU32[b + 8] = (r | (gr << 8) | (bl << 16) | (255 << 24)) >>> 0
      vU32[b + 9] = 0
    }
    const indices = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({length: vCount}, (_, i) => i)
    bakedVertChunks.push(new Uint8Array(vBuf))
    bakedIdxChunks.push(indices)
    bakedMetas.push({
      name: bm.name,
      vertexOffset: bvOff,
      vertexCount: vCount,
      indexOffset: biOff,
      indexCount: indices.length,
      materialIndex: bm.materialIndex,
      aabbMin: bm.aabbMin,
      aabbMax: bm.aabbMax,
    })
    bvOff += vCount
    biOff += indices.length
  }

  // Build gameplay CampusData.json (right-handed positions matching Three.js views/sites)
  const ob = w.obstacles
  const lifts = w.lifts.map(l => {
    const fn = l.drive(model)
    fn(.12345, true)
    const inner = ob.findIndex(b => b.lo === .12345)
    const roof = ob.findIndex(b => Math.abs(b.lo - 3.19045) < .000001)
    fn(0, false)
    return {s: l.s, name: l.name, cab: l.cab, inner, roof, blocks: l.doorSets.map(d => ob.indexOf(d.block))}
  })
  const balconies = w.balconies.map(d => ({
    x: d.x, z: d.z, y: d.Y, a: d.a, s: d.s, i: d.i, name: d.group.name,
    left: ob.indexOf(d.box[0]), right: ob.indexOf(d.box[1])
  }))
  const rooms = [-1, 1].flatMap(s => bays.map((b, i) => {
    const [x, z] = roomPoint(s, i, -frontSign(s, i) * 3.68, -1.95)
    const [cx, cz] = roomPoint(s, i, 0, -1.865)
    const [ux, uz] = roomPoint(s, i, 1, -1.865)
    return {
      x, z, cx, cz, classes: [2,3,4,5,6].map(f => classPlate(s, f, i).label),
      ux: (ux - cx) / .95, uz: (uz - cz) / .95, yaw: lessonYaw(s, i), s, i,
      start: b.start, end: b.end, baseV: b.base, q: b.q
    }
  }))
  const viewList = views.map(([name, ref, x, y, z, yaw, pitch = .012, lens = 1, weather = 0, flag]) =>
    ({name, ref, x, y, z, yaw, pitch, lens, weather, flag: flag === undefined ? -1 : +flag}))
  const siteList = sites.map(([name, ref, x, z, yaw, fl, u, v]) =>
    ({name, ref, x, z, yaw, fl, u, v}))
  const gameplay = {
    blocks: ob, schoolDoors: w.schoolDoors, seats: w.seats,
    balconies, rooms, lifts, chessStart, chessEnd,
    views: viewList, sites: siteList
  }

  // Export static vector-baked campus map & 1F-6F teaching wing floorplans
  {
    const mapCanvas = document.createElement('canvas')
    mapCanvas.width = 1536
    mapCanvas.height = 1536
    drawMapBase(mapCanvas, 520, 0, -35)
    await window.saveFile('ui/map_campus.png', mapCanvas.toDataURL('image/png').split(',')[1])

    const planCanvas = document.createElement('canvas')
    planCanvas.width = 1420
    planCanvas.height = 980
    for (let fl = 1; fl <= 6; fl++) {
      diagram(planCanvas, fl, null, 0, false)
      await window.saveFile(`ui/plan_${fl}f.png`, planCanvas.toDataURL('image/png').split(',')[1])
    }
  }

  // Trigger binary downloads (fast, avoids huge JSON/base64 IPC overhead)
  async function saveBlob(name, parts) {
    const blob = new Blob(parts)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    return blob.size
  }

  const pvBytes = await saveBlob('lv2_prim_verts.bin', primVertChunks)
  const piBytes = await saveBlob('lv2_prim_indices.bin', primIdxChunks)
  const instBytes = await saveBlob('lv2_instances.bin', [instBuf])
  const bvBytes = await saveBlob('baked_verts.bin', bakedVertChunks)
  const biBytes = await saveBlob('baked_indices.bin', bakedIdxChunks)

  return {
    manifest: {
      version: 1,
      primDescs,
      lv2Chunks: chunkMetas,
      bakedMeshes: bakedMetas,
      materials: matRecords,
      textures: texRecords,
      nodes,
      counts: {
        primitiveCount: primDescs.length,
        primitiveVertexCount: pvOff,
        primitiveIndexCount: piOff,
        lv2ChunkCount: chunkMetas.length,
        lv2InstanceCount: totalInst,
        bakedMeshCount: bakedMetas.length,
        bakedVertexCount: bvOff,
        bakedIndexCount: biOff,
        materialCount: matRecords.length,
        textureCount: texRecords.length,
        sceneNodeCount: nodes.length,
      },
      sizes: { pvBytes, piBytes, instBytes, bvBytes, biBytes },
    },
    gameplay,
  }
}
