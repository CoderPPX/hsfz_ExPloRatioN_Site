// Export opaque campus geometry and ceiling luminaires from the Web source
// in pure Node.js (no browser needed) for offline Blender Cycles OptiX baking.
// Output coordinates match the light volume axes (Unity Y-up: x, y, -z_gl).
const fs = require('node:fs')
const path = require('node:path')

const repoRoot = path.resolve(__dirname, '..')
const esbuild = require(path.join(repoRoot, 'work/node_modules/esbuild'))

let outPath = '/tmp/shipai_bake_scene.bin'
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--out' && process.argv[i + 1]) {
    outPath = path.resolve(process.argv[++i])
  }
}

function makeGradient() { return { addColorStop() {} } }
function makeCtx(canvas) {
  const target = {
    canvas,
    fillStyle: '#000', strokeStyle: '#000', font: '16px sans-serif',
    textAlign: 'left', textBaseline: 'alphabetic', lineWidth: 1,
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    lineCap: 'butt', lineJoin: 'miter',
    shadowColor: 'transparent', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
    measureText(s) {
      return { width: String(s ?? '').length * 10, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 }
    },
    createLinearGradient: makeGradient,
    createRadialGradient: makeGradient,
    createConicGradient: makeGradient,
    createPattern() { return {} },
    getImageData(x, y, w, h) {
      const W = Math.max(1, Math.floor(w || 1)), H = Math.max(1, Math.floor(h || 1))
      return { data: new Uint8ClampedArray(W * H * 4), width: W, height: H }
    },
    createImageData(w, h) {
      if (typeof w === 'object' && w) return { data: new Uint8ClampedArray(w.width * w.height * 4), width: w.width, height: w.height }
      const W = Math.max(1, Math.floor(w || 1)), H = Math.max(1, Math.floor(h || 1))
      return { data: new Uint8ClampedArray(W * H * 4), width: W, height: H }
    },
    getLineDash() { return [] },
    getTransform() { return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } },
    isPointInPath() { return false },
    isPointInStroke() { return false },
  }
  return new Proxy(target, {
    get(obj, prop) { return prop in obj ? obj[prop] : () => {} },
    set(obj, prop, val) { obj[prop] = val; return true },
  })
}
function makeCanvas() {
  const c = {
    width: 300, height: 150, style: {},
    getContext() { return makeCtx(c) },
    toDataURL() { return 'data:image/png;base64,' },
    toBlob(cb) { if (cb) cb(null) },
    addEventListener() {}, removeEventListener() {},
  }
  return c
}
globalThis.window = globalThis
globalThis.devicePixelRatio = 1
globalThis.OffscreenCanvas = class OffscreenCanvas {
  constructor(w, h) { this.width = w; this.height = h }
  getContext() { return makeCtx(this) }
}
globalThis.Path2D = class Path2D { constructor() {} }
for (const m of ['moveTo','lineTo','bezierCurveTo','quadraticCurveTo','arc','arcTo','ellipse','rect','roundRect','closePath','addPath']) {
  globalThis.Path2D.prototype[m] = function () {}
}
globalThis.Image = class Image {
  constructor() { this.width = 64; this.height = 64; this._src = '' }
  addEventListener() {}
  removeEventListener() {}
  set src(v) { this._src = v; if (this.onload) queueMicrotask(() => this.onload()) }
  get src() { return this._src }
}
globalThis.document = {
  createElement(tag) {
    const t = String(tag).toLowerCase()
    if (t === 'canvas') return makeCanvas()
    if (t === 'img') return new globalThis.Image()
    return { style: {}, appendChild() {}, setAttribute() {}, addEventListener() {}, removeEventListener() {} }
  },
  createElementNS(ns, tag) { return this.createElement(tag) },
  fonts: { ready: Promise.resolve() },
  body: { appendChild() {} },
}
if (!globalThis.performance) globalThis.performance = require('node:perf_hooks').performance

const t0 = Date.now()
const entryCode = `
export { World } from './src/world.js'
export { grounds } from './src/grounds.js'
export { academic } from './src/academic.js'
export { library } from './src/library.js'
export { outer } from './src/outer.js'
`
const built = esbuild.buildSync({
  stdin: {
    contents: entryCode,
    resolveDir: path.join(repoRoot, 'work/v8'),
    loader: 'js',
    sourcefile: 'bakeEntry.js',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
})
const bundledCode = built.outputFiles[0].text.replace(
  /JSON\.parse\(['"]__WEB_FINISHES__['"]\)/,
  "new Proxy({}, { get: () => 'AA==' })"
)
const mod = { exports: {} }
new Function('require', 'module', 'exports', bundledCode)(require, mod, mod.exports)
const { World, grounds, academic, library, outer } = mod.exports

const w = new World()
grounds(w)
academic(w)
library(w)
outer(w)
const model = w.finish()
if (typeof w.expand === 'function') w.expand(model)
model.updateMatrixWorld(true)

const SKIP_MATS = new Set(['glass', 'glazing', 'stairGlass', 'water', 'silk', '人物 · 校服'])

const opaquePosChunks = []
const opaqueColChunks = []
const opaqueIdxChunks = []
let opaqueVertCount = 0
let opaqueTriCount = 0

const lightPosChunks = []
const lightColChunks = []
const lightIdxChunks = []
let lightVertCount = 0
let lightTriCount = 0

let skippedMeshes = 0
let meshCount = 0

model.traverse(obj => {
  if (!obj.isMesh || !obj.geometry) return
  const mat = obj.material
  const matName = String(mat?.name || '')
  const objName = String(obj.name || '')
  if (
    !mat ||
    mat.transparent ||
    (mat.alphaTest && mat.alphaTest > 0) ||
    SKIP_MATS.has(matName) ||
    matName.startsWith('标牌') ||
    objName.includes('棋艺社') ||
    objName.includes('天际线')
  ) {
    skippedMeshes++
    return
  }

  const geo = obj.geometry
  const posAttr = geo.attributes.position
  if (!posAttr || posAttr.count === 0) return
  const colAttr = geo.attributes.color
  const indexAttr = geo.index
  const n = posAttr.count
  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(n / 3)
  if (triCount === 0) return

  const e = obj.matrixWorld.elements
  const m0 = e[0], m1 = e[1], m2 = e[2]
  const m4 = e[4], m5 = e[5], m6 = e[6]
  const m8 = e[8], m9 = e[9], m10 = e[10]
  const m12 = e[12], m13 = e[13], m14 = e[14]

  const srcPos = posAttr.array
  const srcCol = colAttr ? colAttr.array : null
  const colIsFloat = colAttr ? (srcCol instanceof Float32Array) : false
  const colNorm = colAttr ? !!colAttr.normalized : false
  const colItemSize = colAttr ? colAttr.itemSize : 3

  const pos = new Float32Array(n * 3)
  const col = new Uint8Array(n * 3)
  for (let i = 0; i < n; i++) {
    const x = srcPos[i * 3]
    const y = srcPos[i * 3 + 1]
    const z = srcPos[i * 3 + 2]
    const wx = m0 * x + m4 * y + m8 * z + m12
    const wy = m1 * x + m5 * y + m9 * z + m13
    const wz = m2 * x + m6 * y + m10 * z + m14
    // Convert right-handed GL (x, y, z) to volume/Unity axes (x, y, -z)
    pos[i * 3] = wx
    pos[i * 3 + 1] = wy
    pos[i * 3 + 2] = -wz

    if (srcCol) {
      let r = srcCol[i * colItemSize]
      let g = srcCol[i * colItemSize + 1]
      let b = srcCol[i * colItemSize + 2]
      if (colIsFloat) {
        r = Math.max(0, Math.min(255, Math.round(r * 255)))
        g = Math.max(0, Math.min(255, Math.round(g * 255)))
        b = Math.max(0, Math.min(255, Math.round(b * 255)))
      } else if (colNorm) {
        // Already 0..255 Uint8Array
      }
      col[i * 3] = r
      col[i * 3 + 1] = g
      col[i * 3 + 2] = b
    } else {
      col[i * 3] = 255
      col[i * 3 + 1] = 255
      col[i * 3 + 2] = 255
    }
  }

  meshCount++
  const idxArr = indexAttr ? indexAttr.array : null

  if (matName === 'light') {
    const kept = []
    for (let t = 0; t < triCount; t++) {
      const i0 = idxArr ? idxArr[t * 3] : t * 3
      const i1 = idxArr ? idxArr[t * 3 + 1] : t * 3 + 1
      const i2 = idxArr ? idxArr[t * 3 + 2] : t * 3 + 2
      // Match original bakeLight.py luminaire filter (linear G byte > 134, horizontal area 0.001..0.59, y > 1.5)
      if (col[i0 * 3 + 1] <= 134) continue
      const x0 = pos[i0 * 3], y0 = pos[i0 * 3 + 1], z0 = pos[i0 * 3 + 2]
      const x1 = pos[i1 * 3], y1 = pos[i1 * 3 + 1], z1 = pos[i1 * 3 + 2]
      const x2 = pos[i2 * 3], y2 = pos[i2 * 3 + 1], z2 = pos[i2 * 3 + 2]
      const meanY = (y0 + y1 + y2) / 3
      if (meanY <= 1.5) continue
      // Vertical component of cross((v1-v0), (v2-v0)) gives 2x horizontal projected area
      const ax = x1 - x0, az = z1 - z0
      const bx = x2 - x0, bz = z2 - z0
      const hArea = 0.5 * Math.abs(az * bx - ax * bz)
      if (hArea <= 0.001 || hArea >= 0.59) continue
      // Flip winding to preserve outward normal after z -> -z
      kept.push(lightVertCount + i0, lightVertCount + i2, lightVertCount + i1)
    }
    if (kept.length > 0) {
      lightPosChunks.push(pos)
      lightColChunks.push(col)
      lightIdxChunks.push(Uint32Array.from(kept))
      lightVertCount += n
      lightTriCount += kept.length / 3
    }
  } else {
    const idx = new Uint32Array(triCount * 3)
    const base = opaqueVertCount
    for (let t = 0; t < triCount; t++) {
      const i0 = idxArr ? idxArr[t * 3] : t * 3
      const i1 = idxArr ? idxArr[t * 3 + 1] : t * 3 + 1
      const i2 = idxArr ? idxArr[t * 3 + 2] : t * 3 + 2
      // Flip winding to preserve outward normal after z -> -z
      idx[t * 3] = base + i0
      idx[t * 3 + 1] = base + i2
      idx[t * 3 + 2] = base + i1
    }
    opaquePosChunks.push(pos)
    opaqueColChunks.push(col)
    opaqueIdxChunks.push(idx)
    opaqueVertCount += n
    opaqueTriCount += triCount
  }
})

// Write binary BKSC file
fs.mkdirSync(path.dirname(outPath), { recursive: true })
const fd = fs.openSync(outPath, 'w')
const header = Buffer.alloc(20)
header.write('BKSC', 0, 4, 'ascii')
header.writeUInt32LE(opaqueVertCount, 4)
header.writeUInt32LE(opaqueTriCount, 8)
header.writeUInt32LE(lightVertCount, 12)
header.writeUInt32LE(lightTriCount, 16)
fs.writeSync(fd, header)

const writeTypedArrays = chunks => {
  for (const arr of chunks) {
    fs.writeSync(fd, Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength))
  }
}
writeTypedArrays(opaquePosChunks)
writeTypedArrays(opaqueColChunks)
writeTypedArrays(opaqueIdxChunks)
writeTypedArrays(lightPosChunks)
writeTypedArrays(lightColChunks)
writeTypedArrays(lightIdxChunks)
fs.closeSync(fd)

const sizeMB = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2)
console.log(
  `Exported ${outPath} (${sizeMB} MB) in ${Date.now() - t0}ms | ` +
  `meshes=${meshCount} skipped=${skippedMeshes} | ` +
  `opaque: ${opaqueVertCount} verts, ${opaqueTriCount} tris | ` +
  `lights: ${lightVertCount} verts, ${lightTriCount} tris`
)
