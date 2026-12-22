import * as T from 'three'

// Shared single-RT Planar Reflection Pool for:
//   1. All 12 restroom mirrors (coplanar vertical plane z = -22.3285, normal (0,0,-1))
//   2. The Lotus Pond (horizontal plane y = 0.088, normal (0,1,0))
// Only renders when the player is near and looking at the active surface (0 ms elsewhere).
export function createWaterReflection(renderer, scene, model, sky, culling, avatar, yWater = 0.088) {
  const zMirror = -22.3285
  const waterMeshes = []
  const mirrorMeshes = []
  const grassMeshes = []
  model.traverse(o => {
    if (!o.isMesh) return
    if (o.material?.name === 'water') waterMeshes.push(o)
    else if (o.material?.name === 'mirror') mirrorMeshes.push(o)
    else if (o.material?.name === 'grassBlades' || o.name === 'grassBlades') grassMeshes.push(o)
  })

  const rt = new T.WebGLRenderTarget(512, 512, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: true,
    type: T.UnsignedByteType,
  })
  const mirrorRT = new T.WebGLRenderTarget(512, 512, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: true,
    type: T.UnsignedByteType,
    samples: Math.min(renderer.capabilities.maxSamples, 4),
  })
  const texUniform = { value: rt.texture }
  const reflectCam = new T.PerspectiveCamera()
  const reflectMat = new T.Matrix4()
  const active = { value: 0 }
  const mirrorActive = { value: 0 }
  const inReflectPass = { value: 0 }

  // Reusable temporaries (zero per-frame allocations)
  const dims = new T.Vector2()
  const fwd = new T.Vector3()
  const up = new T.Vector3()
  const target = new T.Vector3()
  const oldSkyPos = new T.Vector3()
  const pondSphere = new T.Sphere(new T.Vector3(0, yWater, 0), 15.8)
  const projScreen = new T.Matrix4()
  const frustum = new T.Frustum()
  const clipPlane = new T.Plane()
  const clipVec = new T.Vector4()
  const q = new T.Vector4()
  const waterNormal = new T.Vector3(0, 1, 0)
  const waterPoint = new T.Vector3(0, yWater - 0.005, 0)
  const mirrorNormal = new T.Vector3(0, 0, -1)
  const mirrorPoint = new T.Vector3(0, 0, zMirror + 0.005)

  function applyObliqueClip(normal, point) {
    clipPlane.setFromNormalAndCoplanarPoint(normal, point)
    clipPlane.applyMatrix4(reflectCam.matrixWorldInverse)
    clipVec.set(clipPlane.normal.x, clipPlane.normal.y, clipPlane.normal.z, clipPlane.constant)
    const pe = reflectCam.projectionMatrix.elements
    q.x = (Math.sign(clipVec.x) + pe[8]) / pe[0]
    q.y = (Math.sign(clipVec.y) + pe[9]) / pe[5]
    q.z = -1.0
    q.w = (1.0 + pe[10]) / pe[14]
    clipVec.multiplyScalar(2.0 / clipVec.dot(q))
    pe[2] = clipVec.x
    pe[6] = clipVec.y
    pe[10] = clipVec.z + 1.0 - 0.004
    pe[14] = clipVec.w
  }

  function configureMirrorCam(cam, maxFar = 1e6) {
    reflectCam.fov = cam.fov
    reflectCam.aspect = cam.aspect
    reflectCam.zoom = cam.zoom
    reflectCam.near = cam.near
    reflectCam.far = Math.min(cam.far, maxFar)
    reflectCam.up.copy(up)
    reflectCam.lookAt(target)
    reflectCam.updateMatrixWorld(true)
    reflectCam.updateProjectionMatrix()
    reflectMat.multiplyMatrices(reflectCam.projectionMatrix, reflectCam.matrixWorldInverse)
  }

  function update(cam) {
    cam.updateMatrixWorld()
    fwd.set(0, 0, -1).applyQuaternion(cam.quaternion)

    // Priority 1: active restroom mirror (player inside either north wing washroom looking towards z = -22.33)
    const ax = Math.abs(cam.position.x)
    if (
      mirrorMeshes.length > 0 &&
      ax > 19.5 && ax < 39.0 &&
      cam.position.z < -22.34 && cam.position.z > -36.5 &&
      fwd.z > -0.35
    ) {
      renderer.getDrawingBufferSize(dims)
      const rw = Math.max(512, dims.x | 0)
      const rh = Math.max(512, dims.y | 0)
      if (mirrorRT.width !== rw || mirrorRT.height !== rh) mirrorRT.setSize(rw, rh)

      reflectCam.position.set(cam.position.x, cam.position.y, 2 * zMirror - cam.position.z)
      fwd.z = -fwd.z
      up.set(0, 1, 0).applyQuaternion(cam.quaternion)
      up.z = -up.z
      if (Math.abs(fwd.dot(up)) > 0.99) up.set(0, 1, 0)
      target.copy(reflectCam.position).add(fwd)
      configureMirrorCam(cam)
      if (culling) culling.clip(reflectCam)
      applyObliqueClip(mirrorNormal, mirrorPoint)

      const prevTarget = renderer.getRenderTarget()
      const prevAutoUpdate = renderer.shadowMap.autoUpdate
      const prevVis = mirrorMeshes.map(m => m.visible)
      const prevGrassVis = grassMeshes.map(m => m.visible)
      for (let i = 0; i < mirrorMeshes.length; i++) mirrorMeshes[i].visible = false
      for (let i = 0; i < grassMeshes.length; i++) grassMeshes[i].visible = false
      // Show explorer avatar in the mirror in both 1st-person and 3rd-person views
      const prevAvatarVis = avatar?.root ? avatar.root.visible : false
      if (avatar?.root) avatar.root.visible = true
      oldSkyPos.copy(sky.position)
      sky.position.copy(reflectCam.position)
      renderer.shadowMap.autoUpdate = false

      renderer.setRenderTarget(mirrorRT)
      renderer.clear()
      renderer.render(scene, reflectCam)

      renderer.setRenderTarget(prevTarget)
      renderer.shadowMap.autoUpdate = prevAutoUpdate
      sky.position.copy(oldSkyPos)
      if (avatar?.root) avatar.root.visible = prevAvatarVis
      for (let i = 0; i < mirrorMeshes.length; i++) mirrorMeshes[i].visible = prevVis[i]
      for (let i = 0; i < grassMeshes.length; i++) grassMeshes[i].visible = prevGrassVis[i]
      if (culling) culling.reset()
      texUniform.value = mirrorRT.texture
      active.value = 0
      mirrorActive.value = 1
      return
    }

    // Priority 2: Lotus Pond horizontal planar reflection
    mirrorActive.value = 0
    if (cam.position.y <= yWater + 0.02 || Math.hypot(cam.position.x, cam.position.z) > 58) {
      active.value = 0
      return
    }
    projScreen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projScreen)
    if (!frustum.intersectsSphere(pondSphere)) {
      active.value = 0
      return
    }

    renderer.getDrawingBufferSize(dims)
    const scale = Math.min(0.5, 640 / Math.max(1, dims.x))
    const rw = Math.max(256, (dims.x * scale) | 0)
    const rh = Math.max(144, (dims.y * scale) | 0)
    if (rt.width !== rw || rt.height !== rh) rt.setSize(rw, rh)

    // Mirror camera across y = yWater while preserving a right-handed frame
    reflectCam.position.set(cam.position.x, 2 * yWater - cam.position.y, cam.position.z)
    fwd.y = -fwd.y
    up.set(0, 1, 0).applyQuaternion(cam.quaternion)
    up.y = -up.y
    up.negate()
    if (Math.abs(fwd.dot(up)) > 0.99) up.set(0, 0, 1)
    target.copy(reflectCam.position).add(fwd)
    configureMirrorCam(cam, 135)
    if (culling) culling.clip(reflectCam)
    applyObliqueClip(waterNormal, waterPoint)

    const prevTarget = renderer.getRenderTarget()
    const prevAutoUpdate = renderer.shadowMap.autoUpdate
    const prevVis = waterMeshes.map(m => m.visible)
    const prevGrassVis = grassMeshes.map(m => m.visible)
    for (let i = 0; i < waterMeshes.length; i++) waterMeshes[i].visible = false
    for (let i = 0; i < grassMeshes.length; i++) grassMeshes[i].visible = false
    oldSkyPos.copy(sky.position)
    sky.position.copy(reflectCam.position)
    renderer.shadowMap.autoUpdate = false
    inReflectPass.value = 1

    renderer.setRenderTarget(rt)
    renderer.clear()
    renderer.render(scene, reflectCam)

    inReflectPass.value = 0
    renderer.setRenderTarget(prevTarget)
    renderer.shadowMap.autoUpdate = prevAutoUpdate
    sky.position.copy(oldSkyPos)
    for (let i = 0; i < waterMeshes.length; i++) waterMeshes[i].visible = prevVis[i]
    for (let i = 0; i < grassMeshes.length; i++) grassMeshes[i].visible = prevGrassVis[i]
    if (culling) culling.reset()
    texUniform.value = rt.texture
    active.value = 1
  }

  return { texture: texUniform, matrix: { value: reflectMat }, active, mirrorActive, inReflectPass, update }
}
