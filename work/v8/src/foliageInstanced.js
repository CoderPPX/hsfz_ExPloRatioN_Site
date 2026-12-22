import * as T from 'three'
import {canopyUV, folded, spray, preparePlanting} from './planting.js'

const {sin, cos, PI} = Math, TAU = PI * 2
const UP = new T.Vector3(0, 1, 0)
const rng = s => () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296)

const GREEN_PALETTE = ['#7aa364', '#6e9f55', '#9ab864', '#5f8d66', '#8fb25c', '#688e54']
const BARK_PALETTE = ['#b8a998', '#ad9e8e', '#c2b29f', '#a69889']

class GeoMerger {
  constructor() {
    this.p = []
    this.n = []
    this.c = []
    this.u = []
    this.i = []
  }
  addTube(pts, radii, sides, col, aoStart = 0.85, aoEnd = 1.0, uvScale = 2.6) {
    const nPts = pts.length
    if (nPts < 2) return
    const base = this.p.length / 3
    let dist = 0
    let prevTan = null
    let sideA = new T.Vector3(1, 0, 0)
    const sideB = new T.Vector3()
    const tan = new T.Vector3()
    const nrm = new T.Vector3()
    const vtx = new T.Vector3()
    for (let k = 0; k < nPts; k++) {
      if (k > 0) dist += pts[k].distanceTo(pts[k - 1])
      if (k === 0) tan.subVectors(pts[1], pts[0]).normalize()
      else if (k === nPts - 1) tan.subVectors(pts[nPts - 1], pts[nPts - 2]).normalize()
      else tan.subVectors(pts[k + 1], pts[k - 1]).normalize()
      if (!prevTan) {
        const ref = Math.abs(tan.y) < 0.9 ? UP : new T.Vector3(1, 0, 0)
        sideA.crossVectors(tan, ref).normalize()
      } else {
        const q = new T.Quaternion().setFromUnitVectors(prevTan, tan)
        sideA.applyQuaternion(q).normalize()
      }
      sideB.crossVectors(tan, sideA).normalize()
      prevTan = tan.clone()

      const t = k / (nPts - 1)
      const r = radii[k]
      const ao = aoStart + (aoEnd - aoStart) * t
      const uReps = Math.max(1, Math.round(TAU * r * uvScale))
      for (let s = 0; s <= sides; s++) {
        const ang = (s / sides) * TAU
        const ca = cos(ang), sa = sin(ang)
        nrm.set(
          sideA.x * ca + sideB.x * sa,
          sideA.y * ca + sideB.y * sa,
          sideA.z * ca + sideB.z * sa
        ).normalize()
        vtx.copy(pts[k]).addScaledVector(nrm, r)
        this.p.push(vtx.x, vtx.y, vtx.z)
        this.n.push(nrm.x, nrm.y, nrm.z)
        this.c.push(col.r * ao, col.g * ao, col.b * ao)
        this.u.push((s / sides) * uReps, dist * uvScale * 0.55)
      }
    }
    const stride = sides + 1
    for (let k = 0; k < nPts - 1; k++) {
      for (let s = 0; s < sides; s++) {
        const a = base + k * stride + s
        const b = a + stride
        this.i.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  }
  addCard(geo, pos, rot, sx, sy, sz, col, uvRect, crownCenter, crownR) {
    const m = new T.Matrix4().compose(pos, rot, new T.Vector3(sx, sy, sz))
    const nm = new T.Matrix3().getNormalMatrix(m)
    const e = geo.attributes
    const base = this.p.length / 3
    const v = new T.Vector3()
    const vn = new T.Vector3()
    const out = new T.Vector3()
    for (let k = 0; k < e.position.count; k++) {
      v.fromBufferAttribute(e.position, k).applyMatrix4(m)
      this.p.push(v.x, v.y, v.z)
      vn.fromBufferAttribute(e.normal, k).applyMatrix3(nm).normalize()
      out.set(v.x - crownCenter.x, (v.y - crownCenter.y) + crownR * 0.22, v.z - crownCenter.z)
      const olen = out.length()
      if (olen > 1e-5) {
        out.multiplyScalar(1 / olen)
        vn.lerp(out, 0.84).normalize()
      }
      this.n.push(vn.x, vn.y, vn.z)
      const dist = v.distanceTo(crownCenter)
      const ao = 0.56 + 0.44 * Math.min(1, dist / Math.max(0.15, crownR))
      this.c.push(col.r * ao, col.g * ao, col.b * ao)
      this.u.push(uvRect.x + uvRect.w * e.uv.getX(k), uvRect.y + uvRect.h * e.uv.getY(k))
    }
    if (geo.index) {
      const arr = geo.index.array
      for (let k = 0; k < arr.length; k++) this.i.push(base + arr[k])
    } else {
      for (let k = 0; k < e.position.count; k++) this.i.push(base + k)
    }
  }
  toGeometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    const colArr = new Uint8Array(this.c.length)
    for (let k = 0; k < this.c.length; k++) {
      colArr[k] = Math.max(0, Math.min(255, Math.round(this.c[k] * 255)))
    }
    g.setAttribute('color', new T.Uint8BufferAttribute(colArr, 3, true))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2))
    g.setIndex(this.i)
    return g
  }
}

function buildTreeArchetype(kind) {
  const r = rng(401921 + kind * 7717)
  const bark = new GeoMerger()
  const canopy = new GeoMerger()
  const barkBaseCol = new T.Color('#ffffff')
  const pink = kind === 3

  // Species silhouette parameters (normalized: base y=0, trunk top y=1.0, crown radius ~1.0)
  const forkY = kind === 0 ? 0.48 : kind === 1 ? 0.54 : kind === 2 ? 0.58 : 0.50
  const nBoughs = kind === 1 ? 9 : 8
  const baseR = kind === 0 ? 0.080 : kind === 2 ? 0.070 : 0.074
  const hasAerial = kind === 0

  // Curved organic main trunk (7 height segments, S-curve + twist)
  const trunkPts = []
  const trunkRadii = []
  const leanA = r() * TAU
  const leanAmp = 0.045 + r() * 0.04
  for (let i = 0; i <= 7; i++) {
    const t = i / 7
    const y = -0.04 + t * 1.02
    const flare = t < 0.22 ? Math.pow(1 - t / 0.22, 2.2) * 0.022 : 0
    const rad = baseR * (1 - 0.62 * t) + flare
    const cx = cos(leanA) * sin(t * PI * 1.15) * leanAmp + cos(leanA + 1.4) * t * 0.03
    const cz = sin(leanA) * sin(t * PI * 1.15) * leanAmp + sin(leanA + 1.4) * t * 0.03
    trunkPts.push(new T.Vector3(cx, y, cz))
    trunkRadii.push(rad)
  }
  bark.addTube(trunkPts, trunkRadii, 10, barkBaseCol, 0.80, 0.96, 3.2)

  // 7 gentle ground-hugging buttress roots
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + (r() - 0.5) * 0.32
    const len = 0.12 + r() * 0.06
    const rPts = [
      new T.Vector3(cos(a) * baseR * 0.55, 0.16 + r() * 0.04, sin(a) * baseR * 0.55),
      new T.Vector3(cos(a) * len * 0.58, 0.06 + r() * 0.03, sin(a) * len * 0.58),
      new T.Vector3(cos(a) * len, -0.045, sin(a) * len),
    ]
    bark.addTube(rPts, [baseR * 0.32, baseR * 0.38, baseR * 0.44], 5, barkBaseCol, 0.86, 0.72, 3.0)
  }

  const evalTrunk = t => {
    const f = Math.max(0, Math.min(1, t)) * 7
    const i0 = Math.min(6, Math.floor(f))
    return trunkPts[i0].clone().lerp(trunkPts[i0 + 1], f - i0)
  }

  // Collect twig tips for lush clustered foliage cards
  const tips = []
  const spin = r() * TAU
  const crownCenter = new T.Vector3(0, 1.04, 0)
  let crownSum = new T.Vector3()

  for (let i = 0; i < nBoughs; i++) {
    const a = spin + i * 2.39996 + (r() - 0.5) * 0.28
    const frac = i / nBoughs
    const startT = forkY + frac * (0.94 - forkY)
    const p0 = evalTrunk(startT)
    const reach = (kind === 0 ? 0.88 : kind === 2 ? 0.72 : 0.80) * (0.80 + r() * 0.32) * (1 - 0.22 * frac)
    const lift = (kind === 2 ? 0.55 : pink ? 0.48 : 0.34) * (0.65 + frac * 0.7) + r() * 0.16
    const p1 = new T.Vector3(
      p0.x + cos(a) * reach * 0.48,
      p0.y + lift * 0.48,
      p0.z + sin(a) * reach * 0.48
    )
    const p2 = new T.Vector3(
      p0.x + cos(a + (r() - 0.5) * 0.25) * reach,
      p0.y + lift,
      p0.z + sin(a + (r() - 0.5) * 0.25) * reach
    )
    const r0 = baseR * (0.50 - 0.18 * frac)
    const r1 = r0 * 0.64
    const r2 = r0 * 0.34
    bark.addTube([p0, p1, p2], [r0, r1, r2], 6, barkBaseCol, 0.82, 0.96, 2.8)

    // Delicate curved aerial banyan roots (archetype 0 only, 4-5 strands total)
    if (hasAerial && i < 5 && frac < 0.62) {
      const rp0 = p0.clone().lerp(p1, 0.55 + r() * 0.35)
      const swayA = r() * TAU
      const swayAmp = 0.025 + r() * 0.025
      const rPts = []
      const rRadii = []
      for (let st = 0; st < 5; st++) {
        const u = st / 4
        const wave = sin(u * PI * 1.4) * swayAmp
        rPts.push(new T.Vector3(
          rp0.x + cos(swayA) * wave + (r() - 0.5) * 0.008,
          rp0.y * (1 - u) - 0.02 * u,
          rp0.z + sin(swayA) * wave + (r() - 0.5) * 0.008
        ))
        rRadii.push(0.0045 + (0.0024 - 0.0045) * u)
      }
      bark.addTube(rPts, rRadii, 4, barkBaseCol, 0.88, 0.76, 4.0)
    }

    // 2-3 secondary limbs per bough
    const nSec = i % 2 === 0 ? 3 : 2
    for (let j = 0; j < nSec; j++) {
      const sa = a + (j - (nSec - 1) * 0.5) * (0.72 + r() * 0.32)
      const sp0 = j === nSec - 1 ? p2 : p1.clone().lerp(p2, 0.35 + r() * 0.45)
      const sReach = (0.28 + r() * 0.22) * (pink ? 1.05 : 1.0)
      const sLift = (0.14 + r() * 0.24) * (kind === 2 ? 1.15 : 1.0)
      const sp1 = new T.Vector3(
        sp0.x + cos(sa) * sReach * 0.55,
        sp0.y + sLift * 0.6,
        sp0.z + sin(sa) * sReach * 0.55
      )
      const sp2 = new T.Vector3(
        sp0.x + cos(sa) * sReach,
        sp0.y + sLift,
        sp0.z + sin(sa) * sReach
      )
      bark.addTube([sp0, sp1, sp2], [r1 * 0.72, r1 * 0.44, r1 * 0.20], 5, barkBaseCol, 0.86, 0.98, 2.5)
      tips.push(sp2)
      crownSum.add(sp2)

      // 2 tapered tertiary twigs per secondary limb (kept compact so leaves wrap them cleanly)
      const nTert = 2
      for (let k = 0; k < nTert; k++) {
        const ta = sa + (k === 0 ? -0.68 : 0.68) + (r() - 0.5) * 0.35
        const tp0 = k === 0 ? sp1 : sp1.clone().lerp(sp2, 0.55)
        const tReach = 0.09 + r() * 0.11
        const tLift = 0.05 + r() * 0.12
        const tp1 = new T.Vector3(
          tp0.x + cos(ta) * tReach,
          tp0.y + tLift,
          tp0.z + sin(ta) * tReach
        )
        bark.addTube([tp0, tp1], [r1 * 0.34, 0.006], 4, barkBaseCol, 0.88, 1.0, 2.0)
        tips.push(tp1)
        crownSum.add(tp1)
      }
    }
  }

  // Crown apex tip
  const apex = evalTrunk(1.0).add(new T.Vector3(0, 0.32, 0))
  tips.push(apex)
  crownSum.add(apex)
  crownCenter.copy(crownSum).divideScalar(tips.length)

  // Compute crown bounding radius for smooth spherical normal transfer & interior AO
  let crownR = 0.85
  for (const t of tips) {
    crownR = Math.max(crownR, t.distanceTo(crownCenter) + 0.28)
  }

  // Place 165-205 small layered curved foliage cards tightly clustered around twig tips
  const targetCards = kind === 0 ? 200 : kind === 1 ? 185 : kind === 2 ? 175 : 190
  const cardsPerTip = Math.max(2, Math.floor(targetCards / tips.length))
  let totalCards = 0
  const col = new T.Color()
  const rot = new T.Quaternion()
  const euler = new T.Euler()
  const cardPos = new T.Vector3()

  for (let ti = 0; ti < tips.length; ti++) {
    const tip = tips[ti]
    const nCards = cardsPerTip + (totalCards < targetCards && ti % 2 === 0 ? 1 : 0)
    for (let c = 0; c < nCards && totalCards < targetCards + 12; c++) {
      const a = c * 2.39996 + r() * 1.4
      const offR = 0.04 + r() * 0.16
      const offY = (c / nCards - 0.42) * 0.20 + (r() - 0.5) * 0.10
      cardPos.set(tip.x + cos(a) * offR, tip.y + offY, tip.z + sin(a) * offR)

      const sz = 0.30 + r() * 0.18
      euler.set(-0.25 - r() * 1.25, a, (r() - 0.5) * 0.72)
      rot.setFromEuler(euler)

      const isPinkCard = pink && r() < 0.52
      const tileIdx = isPinkCard ? (5 + Math.floor(r() * 2)) : Math.floor(r() * 5)
      const light = 0.82 + r() * 0.34
      if (isPinkCard) col.setRGB(light, light * 0.98, light * 0.95)
      else col.setRGB(light, light, light)

      const cardGeo = (c % 2 === 0) ? spray : folded
      canopy.addCard(cardGeo, cardPos, rot, sz, sz * (0.80 + r() * 0.28), sz, col, canopyUV[tileIdx], crownCenter, crownR)
      totalCards++
    }
  }

  return {
    barkGeo: bark.toGeometry(),
    canopyGeo: canopy.toGeometry(),
    cardCount: totalCards,
  }
}

function buildGrassTuftGeometry() {
  // 5 slender arched blades arranged in a soft mini-cluster
  const p = [], n = [], u = [], idx = []
  const segs = 3
  const baseHalfW = 0.011
  const heights = [1.0, 0.84, 0.92, 0.68, 0.76]
  const leans = [0.052, 0.068, 0.040, 0.075, 0.032]
  const offsets = [0.018, 0.036, 0.028, 0.045, 0.024]
  for (let b = 0; b < 5; b++) {
    const yaw = (b * TAU) / 5 + (b % 2 ? 0.22 : -0.16)
    const dx = cos(yaw), dz = sin(yaw)
    const px = -dz, pz = dx
    const ox = dx * offsets[b], oz = dz * offsets[b]
    const lean = leans[b]
    const hScale = heights[b]
    const vStart = p.length / 3

    for (let s = 0; s < segs; s++) {
      const t = s / segs
      const y = t * hScale
      const bend = t * t * lean
      const hw = baseHalfW * (1 - 0.72 * t)
      const cx = ox + dx * bend, cz = oz + dz * bend
      // Upward-biased smooth normal tilted slightly outward
      const nx = dx * (0.28 + 0.18 * t)
      const ny = 0.94
      const nz = dz * (0.28 + 0.18 * t)
      const nl = Math.hypot(nx, ny, nz)

      p.push(cx - px * hw, y, cz - pz * hw)
      n.push(nx / nl, ny / nl, nz / nl)
      u.push(0, t)

      p.push(cx + px * hw, y, cz + pz * hw)
      n.push(nx / nl, ny / nl, nz / nl)
      u.push(1, t)
    }
    // Tapered tip vertex
    const tipBend = lean * 1.06
    p.push(ox + dx * tipBend, hScale, oz + dz * tipBend)
    const nl = Math.hypot(dx * 0.45, 0.9, dz * 0.45)
    n.push((dx * 0.45) / nl, 0.9 / nl, (dz * 0.45) / nl)
    u.push(0.5, 1)

    for (let s = 0; s < segs - 1; s++) {
      const r0 = vStart + s * 2
      idx.push(r0, r0 + 1, r0 + 2, r0 + 1, r0 + 3, r0 + 2)
    }
    const last = vStart + (segs - 1) * 2
    const tip = last + 2
    idx.push(last, last + 1, tip)
  }

  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2))
  g.setIndex(idx)
  return g
}

function rasterizeObstacleHeights(model, treeSpecs, gridMinX, gridMinZ, cell, gridW, gridH) {
  const heights = new Float32Array(gridW * gridH)
  heights.fill(-99)

  const v0 = new T.Vector3()
  const v1 = new T.Vector3()
  const v2 = new T.Vector3()
  const m = new T.Matrix4()

  model.updateMatrixWorld(true)
  model.traverse(obj => {
    if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return
    const mat = obj.material
    const mn = (mat && mat.name) ? mat.name : ''
    if (mn === 'grass' || mn === 'light' || mn === 'canopy' || mn === 'leaf' || mn === 'bark' || mn === 'hedge' || mn === 'water' || mn === 'grassBlades' || mn.startsWith('label')) return
    let grp = obj.parent
    while (grp) {
      if (grp.name === '天际线' || grp.name === '校园 · 实例化乔木' || grp.name === '校园 · 实例化草地') return
      grp = grp.parent
    }

    const pos = obj.geometry.attributes.position
    const index = obj.geometry.index
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3)
    m.copy(obj.matrixWorld)

    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2
      v0.fromBufferAttribute(pos, i0).applyMatrix4(m)
      v1.fromBufferAttribute(pos, i1).applyMatrix4(m)
      v2.fromBufferAttribute(pos, i2).applyMatrix4(m)

      const maxY = Math.max(v0.y, v1.y, v2.y)
      const minY = Math.min(v0.y, v1.y, v2.y)
      if (maxY < -0.02 || minY > 0.95) continue

      const minX = Math.min(v0.x, v1.x, v2.x)
      const maxX = Math.max(v0.x, v1.x, v2.x)
      const minZ = Math.min(v0.z, v1.z, v2.z)
      const maxZ = Math.max(v0.z, v1.z, v2.z)

      // Skip huge underground base slabs
      if (maxX - minX > 120 && maxZ - minZ > 120 && maxY < 0.02) continue

      const ix0 = Math.max(0, Math.floor((minX - gridMinX) / cell) - 1)
      const ix1 = Math.min(gridW - 1, Math.floor((maxX - gridMinX) / cell) + 1)
      const iz0 = Math.max(0, Math.floor((minZ - gridMinZ) / cell) - 1)
      const iz1 = Math.min(gridH - 1, Math.floor((maxZ - gridMinZ) / cell) + 1)
      if (ix0 > ix1 || iz0 > iz1) continue

      for (let iz = iz0; iz <= iz1; iz++) {
        const row = iz * gridW
        for (let ix = ix0; ix <= ix1; ix++) {
          const idx = row + ix
          if (maxY > heights[idx]) heights[idx] = maxY
        }
      }
    }
  })

  // Block 0.45 m radius around every tree trunk
  const trunkCells = Math.ceil(0.45 / cell)
  for (const s of treeSpecs) {
    const cx = Math.floor((s.x - gridMinX) / cell)
    const cz = Math.floor((s.z - gridMinZ) / cell)
    for (let dz = -trunkCells; dz <= trunkCells; dz++) {
      const iz = cz + dz
      if (iz < 0 || iz >= gridH) continue
      for (let dx = -trunkCells; dx <= trunkCells; dx++) {
        const ix = cx + dx
        if (ix < 0 || ix >= gridW) continue
        if (dx * dx + dz * dz <= trunkCells * trunkCells) heights[iz * gridW + ix] = 10
      }
    }
  }
  return heights
}

export function buildInstancedFoliage(w, model) {
  preparePlanting(w)
  const treeSpecs = w.treeSpecs || []
  const grassBeds = w.grassBeds || []

  // --- Part A: 4 True 3D Botanical Tree Archetypes ---
  const treeGroup = new T.Group()
  treeGroup.name = '校园 · 实例化乔木'
  const buckets = [[], [], [], []]
  for (const s of treeSpecs) {
    const arch = s.pink ? 3 : (Math.abs(s.seed) % 3)
    buckets[arch].push(s)
  }

  const dummy = new T.Object3D()
  const col = new T.Color()
  const barkCol = new T.Color()
  let treeMeshCount = 0

  for (let arch = 0; arch < 4; arch++) {
    const list = buckets[arch]
    if (!list.length) continue
    const {barkGeo, canopyGeo} = buildTreeArchetype(arch)
    const barkInst = new T.InstancedMesh(barkGeo, w.materials.bark, list.length)
    const canopyInst = new T.InstancedMesh(canopyGeo, w.materials.canopy, list.length)
    barkInst.name = `乔木树干 · 原型${arch}`
    canopyInst.name = `乔木树冠 · 原型${arch}`
    barkInst.castShadow = barkInst.receiveShadow = true
    canopyInst.castShadow = canopyInst.receiveShadow = true
    barkInst.frustumCulled = canopyInst.frustumCulled = false

    for (let i = 0; i < list.length; i++) {
      const s = list[i]
      const r = rng(s.seed ^ 0x51a7b3)
      const yaw = r() * TAU
      const tiltX = (r() - 0.5) * 0.08
      const tiltZ = (r() - 0.5) * 0.08
      const sx = 0.90 + r() * 0.22
      const sz = 0.90 + r() * 0.22

      dummy.position.set(s.x, s.y, s.z)
      dummy.rotation.set(tiltX, yaw, tiltZ)
      dummy.scale.set(s.R * sx, s.H, s.R * sz)
      dummy.updateMatrix()

      barkInst.setMatrixAt(i, dummy.matrix)
      canopyInst.setMatrixAt(i, dummy.matrix)

      barkCol.set(BARK_PALETTE[Math.floor(r() * BARK_PALETTE.length)])
      barkInst.setColorAt(i, barkCol)

      if (s.pink) {
        col.set('#f2eee0').multiplyScalar(0.95 + r() * 0.12)
      } else {
        col.set(GREEN_PALETTE[Math.floor(r() * GREEN_PALETTE.length)]).multiplyScalar(0.92 + r() * 0.22)
      }
      canopyInst.setColorAt(i, col)
    }
    barkInst.instanceMatrix.needsUpdate = true
    canopyInst.instanceMatrix.needsUpdate = true
    if (barkInst.instanceColor) barkInst.instanceColor.needsUpdate = true
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true

    treeGroup.add(barkInst, canopyInst)
    treeMeshCount += 2
  }
  model.add(treeGroup)

  // --- Part B: 3D Wind-Animated Instanced Grass Meadow ---
  const gridMinX = -115, gridMinZ = -85, cell = 0.35
  const gridW = Math.ceil(230 / cell)
  const gridH = Math.ceil(170 / cell)
  const obsHeights = rasterizeObstacleHeights(model, treeSpecs, gridMinX, gridMinZ, cell, gridW, gridH)

  const maxTufts = 48000
  const weights = grassBeds.map(b => b.dx * b.dz * (b.isTurf ? 1.0 : 10.0))
  const totalWeight = weights.reduce((a, b) => a + b, 0)

  const matrices = []
  const colors = []
  const gRng = rng(8812347)
  const bedCol = new T.Color()

  if (totalWeight > 0) {
    for (let bi = 0; bi < grassBeds.length; bi++) {
      const b = grassBeds[bi]
      const target = Math.min(maxTufts - matrices.length, Math.round((weights[bi] / totalWeight) * maxTufts))
      if (target <= 0) continue

      const ca = cos(b.angle), sa = sin(b.angle)
      bedCol.set(b.col)
      let placed = 0
      const maxTries = target * 3

      for (let tr = 0; tr < maxTries && placed < target; tr++) {
        const lx = (gRng() - 0.5) * b.dx * 0.96
        const lz = (gRng() - 0.5) * b.dz * 0.96
        const wx = b.cx + ca * lx + sa * lz
        const wz = b.cz - sa * lx + ca * lz

        const ix = Math.floor((wx - gridMinX) / cell)
        const iz = Math.floor((wz - gridMinZ) / cell)
        if (ix >= 0 && ix < gridW && iz >= 0 && iz < gridH) {
          if (obsHeights[iz * gridW + ix] > b.topY - 0.005) continue
        }

        const h = b.isTurf ? (0.040 + gRng() * 0.025) : (0.085 + gRng() * 0.070)
        const ws = 0.85 + gRng() * 0.45
        dummy.position.set(wx, b.topY - 0.004, wz)
        dummy.rotation.set(0, gRng() * TAU, 0)
        dummy.scale.set(ws, h, ws)
        dummy.updateMatrix()
        matrices.push(dummy.matrix.clone())

        // Organic low-frequency sunlit / lush meadow patch variation
        const patch = 0.90 + 0.16 * sin(wx * 0.23) * cos(wz * 0.19) + (gRng() - 0.5) * 0.14
        colors.push(
          Math.min(1.2, bedCol.r * patch * (0.94 + gRng() * 0.12)),
          Math.min(1.2, bedCol.g * patch * (0.96 + gRng() * 0.10)),
          Math.min(1.2, bedCol.b * patch * (0.86 + gRng() * 0.12))
        )
        placed++
      }
    }
  }

  let grassTuftCount = 0
  if (matrices.length > 0) {
    const grassGeo = buildGrassTuftGeometry()
    const grassMat = new T.MeshStandardMaterial({
      name: 'grassBlades',
      roughness: 0.78,
      metalness: 0,
      vertexColors: false,
      side: T.DoubleSide,
    })
    // Bucket tufts into 40m x 40m spatial chunks for per-chunk frustum culling
    const chunkSize = 40
    const buckets = new Map()
    for (let i = 0; i < matrices.length; i++) {
      const m = matrices[i].elements
      const wx = m[12], wy = m[13], wz = m[14]
      const key = Math.floor(wx / chunkSize) + ',' + Math.floor(wz / chunkSize)
      let b = buckets.get(key)
      if (!b) {
        b = {
          indices: [],
          minX: wx, minY: wy, minZ: wz,
          maxX: wx, maxY: wy, maxZ: wz,
        }
        buckets.set(key, b)
      } else {
        if (wx < b.minX) b.minX = wx
        if (wy < b.minY) b.minY = wy
        if (wz < b.minZ) b.minZ = wz
        if (wx > b.maxX) b.maxX = wx
        if (wy > b.maxY) b.maxY = wy
        if (wz > b.maxZ) b.maxZ = wz
      }
      b.indices.push(i)
    }

    const grassGroup = new T.Group()
    grassGroup.name = '校园 · 实例化草地'
    const instC = new T.Color()
    for (const [key, b] of buckets) {
      const count = b.indices.length
      const chunkMesh = new T.InstancedMesh(grassGeo, grassMat, count)
      chunkMesh.name = 'grassBlades_' + key
      chunkMesh.castShadow = false
      chunkMesh.receiveShadow = true
      chunkMesh.frustumCulled = false
      for (let j = 0; j < count; j++) {
        const idx = b.indices[j]
        chunkMesh.setMatrixAt(j, matrices[idx])
        instC.setRGB(colors[idx * 3], colors[idx * 3 + 1], colors[idx * 3 + 2])
        chunkMesh.setColorAt(j, instC)
      }
      chunkMesh.instanceMatrix.needsUpdate = true
      if (chunkMesh.instanceColor) chunkMesh.instanceColor.needsUpdate = true
      chunkMesh.userData.cullBox = new T.Box3(
        new T.Vector3(b.minX - 0.25, b.minY, b.minZ - 0.25),
        new T.Vector3(b.maxX + 0.25, b.maxY + 0.35, b.maxZ + 0.25)
      )
      grassGroup.add(chunkMesh)
    }
    model.add(grassGroup)
    grassTuftCount = matrices.length
  }

  return {treeCount: treeSpecs.length, treeMeshCount, grassTuftCount, grassBedCount: grassBeds.length}
}
