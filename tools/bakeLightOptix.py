"""Bake dual RGBA8 3D global illumination volumes using Blender Cycles OptiX RT Core.

Produces two gzipped 3D textures shared by both WebGL 2 and future C++ OpenGL 4.5:
  - skyGI.rgba.gz  : RGB = multi-bounce coloured sky GI (sqrt-encoded), A = 1-bounce sky openness
  - lampGI.rgba.gz : RGB = occluded multi-bounce luminaire GI (sqrt tone-mapped), A = vertical upBias

Usage:
  blender --background --python tools/bakeLightOptix.py -- \
    --scene /tmp/shipai_bake_scene.bin \
    --sky-out work/v8/webSurfaces/skyGI.rgba.gz \
    --lamp-out work/v8/webSurfaces/lampGI.rgba.gz \
    --samples 48 --grid 220x26x150
"""
import argparse
import gzip
import math
import struct
import sys
import time
from pathlib import Path

import bpy
import numpy as np


def gaussian_filter(arr, sigma, mode="nearest"):
    """Pure-NumPy separable 3D Gaussian filter (avoids requiring scipy inside Blender)."""
    if np.isscalar(sigma):
        sigmas = (float(sigma),) * arr.ndim
    else:
        sigmas = tuple(float(s) for s in sigma)
    out = arr.astype(np.float32, copy=True)
    pad_mode = "edge" if mode == "nearest" else mode
    for axis, s in enumerate(sigmas):
        if s <= 1e-4:
            continue
        r = max(1, int(math.ceil(3.0 * s)))
        x = np.arange(-r, r + 1, dtype=np.float32)
        k = np.exp(-0.5 * (x / s) ** 2)
        k /= k.sum()
        # Pad along current axis and convolve via vectorized slice sum
        pad_width = [(0, 0)] * out.ndim
        pad_width[axis] = (r, r)
        padded = np.pad(out, pad_width, mode=pad_mode)
        acc = np.zeros_like(out)
        for i, w in enumerate(k):
            sl = [slice(None)] * out.ndim
            sl[axis] = slice(i, i + out.shape[axis])
            acc += padded[tuple(sl)] * w
        out = acc
    return out


t0 = time.time()


def log(*args):
    print(f"[{time.time() - t0:6.1f}s]", *args, flush=True)


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--scene", required=True)
    p.add_argument("--sky-out", required=True)
    p.add_argument("--lamp-out", required=True)
    p.add_argument("--dir-out", default="")
    p.add_argument("--cpp-out", default="")
    p.add_argument("--samples", type=int, default=48)
    p.add_argument("--sun-samples", type=int, default=24)
    p.add_argument("--open-samples", type=int, default=16)
    p.add_argument("--grid", default="220x26x150")
    p.add_argument("--probe-size", type=float, default=0.06)
    return p.parse_args(argv)


def read_bksc(path):
    data = Path(path).read_bytes()
    magic, n_ov, n_ot, n_lv, n_lt = struct.unpack_from("<4sIIII", data, 0)
    if magic != b"BKSC":
        raise RuntimeError(f"Invalid magic in {path}: {magic!r}")
    off = 20

    def take(dtype, count):
        nonlocal off
        arr = np.frombuffer(data, dtype=dtype, count=count, offset=off).copy()
        off += arr.nbytes
        return arr

    o_pos = take("<f4", n_ov * 3).reshape(-1, 3)
    o_col = take("u1", n_ov * 3).reshape(-1, 3)
    o_idx = take("<u4", n_ot * 3).reshape(-1, 3)
    l_pos = take("<f4", n_lv * 3).reshape(-1, 3)
    l_col = take("u1", n_lv * 3).reshape(-1, 3)
    l_idx = take("<u4", n_lt * 3).reshape(-1, 3)
    assert off == len(data), f"Byte count mismatch: {off} != {len(data)}"
    return (o_pos, o_col, o_idx), (l_pos, l_col, l_idx)


def unity_to_blender(pos):
    # Unity/volume (x, y_up, z) -> Blender (x, -z, y_up)  (orthogonal right-handed transform)
    out = np.empty_like(pos)
    out[:, 0] = pos[:, 0]
    out[:, 1] = -pos[:, 2]
    out[:, 2] = pos[:, 1]
    return out


def make_tri_mesh_object(name, pos_unity, col_u8, idx, mat):
    n_verts = len(pos_unity)
    n_tris = len(idx)
    pos_bl = unity_to_blender(pos_unity)
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(n_verts)
    mesh.vertices.foreach_set("co", pos_bl.ravel())
    mesh.loops.add(n_tris * 3)
    mesh.loops.foreach_set("vertex_index", idx.ravel().astype(np.int32))
    mesh.polygons.add(n_tris)
    mesh.polygons.foreach_set("loop_start", np.arange(0, n_tris * 3, 3, dtype=np.int32))
    mesh.polygons.foreach_set("loop_total", np.full(n_tris, 3, dtype=np.int32))
    # Linear RGBA vertex colour attribute on POINT domain
    ca = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    rgba = np.empty((n_verts, 4), dtype=np.float32)
    rgba[:, :3] = col_u8.astype(np.float32) / 255.0
    rgba[:, 3] = 1.0
    ca.data.foreach_set("color", rgba.ravel())
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def make_opaque_material():
    mat = bpy.data.materials.new("CampusOpaqueMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.88
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.08
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "Col"
    nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_light_material():
    mat = bpy.data.materials.new("CampusLightMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 0.0
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "Col"
    nt.links.new(attr.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat, em


def build_probe_atlas(nx, ny, nz, lo, size, half_s):
    """Build one single Mesh containing tiny 6-face cubes for every voxel centre.

    Each probe occupies a 3x2 pixel tile in the float32 atlas image:
      row 0: (0,0)=+X, (1,0)=-X, (2,0)=+Y
      row 1: (0,1)=-Y, (1,1)=+Z(up), (2,1)=-Z(down)
    """
    n_probes = nx * ny * nz
    cols = math.ceil(math.sqrt(n_probes))
    rows = math.ceil(n_probes / cols)
    img_w = cols * 3
    img_h = rows * 2
    log(f"Probe grid {nx}x{ny}x{nz} = {n_probes} probes -> atlas {img_w}x{img_h}")

    spacing = size / np.array([nx, ny, nz], dtype=np.float32)
    # Order matches original volume layout: (z, y, x) C-order
    zz, yy, xx = np.meshgrid(
        np.arange(nz, dtype=np.float32),
        np.arange(ny, dtype=np.float32),
        np.arange(nx, dtype=np.float32),
        indexing="ij",
    )
    cx_u = (xx.ravel() + 0.5) * spacing[0] + lo[0]
    cy_u = (yy.ravel() + 0.5) * spacing[1] + lo[1]
    cz_u = (zz.ravel() + 0.5) * spacing[2] + lo[2]
    # Convert to Blender (x, -z, y)
    centres = np.stack([cx_u, -cz_u, cy_u], axis=1).astype(np.float32)

    s = np.float32(half_s)
    corners = np.array(
        [
            [-s, -s, -s],  # 0
            [ s, -s, -s],  # 1
            [ s,  s, -s],  # 2
            [-s,  s, -s],  # 3
            [-s, -s,  s],  # 4
            [ s, -s,  s],  # 5
            [ s,  s,  s],  # 6
            [-s,  s,  s],  # 7
        ],
        dtype=np.float32,
    )
    # Outward CCW quad faces: +X, -X, +Y, -Y, +Z(up), -Z(down)
    face_verts = np.array(
        [
            [1, 2, 6, 5],  # +X
            [3, 0, 4, 7],  # -X
            [2, 3, 7, 6],  # +Y
            [0, 1, 5, 4],  # -Y
            [4, 5, 6, 7],  # +Z (up)
            [3, 2, 1, 0],  # -Z (down)
        ],
        dtype=np.int32,
    )

    verts = (centres[:, None, :] + corners[None, :, :]).reshape(-1, 3)
    bases = (np.arange(n_probes, dtype=np.int32) * 8)[:, None, None]
    loops = (bases + face_verts[None, :, :]).reshape(-1)
    n_faces = n_probes * 6

    # Compute UVs: each face maps inside its exact 1x1 pixel cell
    p_idx = np.arange(n_probes, dtype=np.int32)
    px_base = (p_idx % cols) * 3
    py_base = (p_idx // cols) * 2
    ox = np.array([0, 1, 2, 0, 1, 2], dtype=np.int32)
    oy = np.array([0, 0, 0, 1, 1, 1], dtype=np.int32)
    px = (px_base[:, None] + ox[None, :]).astype(np.float32)  # (N, 6)
    py = (py_base[:, None] + oy[None, :]).astype(np.float32)  # (N, 6)

    pad = 0.08
    u0 = (px + pad) / img_w
    u1 = (px + 1.0 - pad) / img_w
    v0 = (py + pad) / img_h
    v1 = (py + 1.0 - pad) / img_h

    uvs = np.empty((n_probes, 6, 4, 2), dtype=np.float32)
    uvs[:, :, 0, 0] = u0; uvs[:, :, 0, 1] = v0
    uvs[:, :, 1, 0] = u1; uvs[:, :, 1, 1] = v0
    uvs[:, :, 2, 0] = u1; uvs[:, :, 2, 1] = v1
    uvs[:, :, 3, 0] = u0; uvs[:, :, 3, 1] = v1

    mesh = bpy.data.meshes.new("ProbeAtlas")
    mesh.vertices.add(n_probes * 8)
    mesh.vertices.foreach_set("co", verts.ravel())
    mesh.loops.add(n_faces * 4)
    mesh.loops.foreach_set("vertex_index", loops)
    mesh.polygons.add(n_faces)
    mesh.polygons.foreach_set("loop_start", np.arange(0, n_faces * 4, 4, dtype=np.int32))
    mesh.polygons.foreach_set("loop_total", np.full(n_faces, 4, dtype=np.int32))
    uv_layer = mesh.uv_layers.new(name="UVMap")
    uv_layer.data.foreach_set("uv", uvs.ravel())
    mesh.update()

    # Bake target float32 image + unconnected active Image Texture node
    img = bpy.data.images.new("ProbeBake", width=img_w, height=img_h, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"

    mat = bpy.data.materials.new("ProbeAtlasMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 1.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    for n in nt.nodes:
        n.select = False
    tex_node.select = True
    nt.nodes.active = tex_node

    obj = bpy.data.objects.new("ProbeAtlas", mesh)
    obj.data.materials.append(mat)
    # Probes receive irradiance only; never occlude scene rays or each other.
    obj.visible_camera = False
    obj.visible_diffuse = False
    obj.visible_glossy = False
    obj.visible_transmission = False
    obj.visible_volume_scatter = False
    obj.visible_shadow = False
    bpy.context.scene.collection.objects.link(obj)
    return obj, img, cols, rows, img_w, img_h


def extract_faces(img, n_probes, cols, img_w, img_h):
    """Read float32 RGBA atlas back into shape (n_probes, 6, 3)."""
    raw = np.empty(img_w * img_h * 4, dtype=np.float32)
    img.pixels.foreach_get(raw)
    arr = raw.reshape(img_h, img_w, 4)[:, :, :3]
    p_idx = np.arange(n_probes, dtype=np.int32)
    px_base = (p_idx % cols) * 3
    py_base = (p_idx // cols) * 2
    ox = np.array([0, 1, 2, 0, 1, 2], dtype=np.int32)
    oy = np.array([0, 0, 0, 1, 1, 1], dtype=np.int32)
    px = px_base[:, None] + ox[None, :]
    py = py_base[:, None] + oy[None, :]
    return arr[py, px].astype(np.float32)


def configure_optix(scene):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    used = []
    for dev in prefs.devices:
        dev.use = dev.type == "OPTIX"
        if dev.use:
            used.append(dev.name)
    if not used:
        raise RuntimeError("No OPTIX GPU devices found!")
    log("Using OptiX device(s):", ", ".join(used))
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.bake_type = "DIFFUSE"
    scene.render.bake.margin = 0
    scene.render.bake.use_pass_color = False
    scene.render.bake.use_clear = True
    scene.render.bake.target = "IMAGE_TEXTURES"


def setup_world(scene):
    world = bpy.data.worlds.new("BakeWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    return bg


def add_sun_light():
    """Add a directional sun aligned with Three.js sunDir=(0.54, 0.74, 0.52) in GL axes.

    Blender Z-up mapping from GL (x, y_up, z): (x, z, y_up) = (0.54, 0.52, 0.74).
    A Blender SUN emits along local -Z, so local +Z tracks the incoming sun direction.
    """
    from mathutils import Vector

    data = bpy.data.lights.new("CampusSun", type="SUN")
    data.color = (1.0, 0.93, 0.82)
    data.energy = 0.0
    data.angle = math.radians(1.5)
    obj = bpy.data.objects.new("CampusSun", data)
    sun_from = Vector((0.54, 0.52, 0.74)).normalized()
    obj.rotation_euler = sun_from.to_track_quat("Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return data


def faces_to_dir_vec(faces_rgb):
    """Project 6 cube faces (+X, -X, +Y, -Y, +Z_up, -Z_down in Blender) to GL dir vector."""
    lums = np.maximum(0.0, lum(faces_rgb))  # (N, 6)
    dx = lums[:, 0] - lums[:, 1]
    dy = lums[:, 4] - lums[:, 5]
    dz = lums[:, 2] - lums[:, 3]
    vec = np.stack([dx, dy, dz], axis=1).astype(np.float32)
    tot = lums.sum(axis=1) + 1e-4
    mag = np.linalg.norm(vec, axis=1)
    aniso = np.clip(mag / (tot * 0.35), 0.0, 1.0)
    return vec, aniso, tot


def add_ground_plane():
    mesh = bpy.data.meshes.new("BakeGround")
    h = 500.0
    z = -0.05
    mesh.vertices.add(4)
    mesh.vertices.foreach_set("co", np.array([-h, -h, z, h, -h, z, h, h, z, -h, h, z], dtype=np.float32))
    mesh.loops.add(4)
    mesh.loops.foreach_set("vertex_index", np.array([0, 1, 2, 3], dtype=np.int32))
    mesh.polygons.add(1)
    mesh.polygons.foreach_set("loop_start", np.array([0], dtype=np.int32))
    mesh.polygons.foreach_set("loop_total", np.array([4], dtype=np.int32))
    mesh.update()
    mat = bpy.data.materials.new("BakeGroundMat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.34, 0.32, 0.27, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.95
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.0
    obj = bpy.data.objects.new("BakeGround", mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def inpaint_3d(vol, valid, iters=3):
    """Fill buried/dead probe cells from valid 6-connected / 3x3x3 neighbours."""
    out = vol.copy()
    mask = valid.copy()
    is_vec = out.ndim == 4
    for _ in range(iters):
        if mask.all():
            break
        w = mask.astype(np.float32)
        ws = gaussian_filter(w, sigma=0.8, mode="nearest")
        fill = (~mask) & (ws > 1e-4)
        if not np.any(fill):
            break
        if is_vec:
            for c in range(out.shape[3]):
                s = gaussian_filter(out[:, :, :, c] * w, sigma=0.8, mode="nearest")
                out[:, :, :, c][fill] = s[fill] / ws[fill]
        else:
            s = gaussian_filter(out * w, sigma=0.8, mode="nearest")
            out[fill] = s[fill] / ws[fill]
        mask[fill] = True
    return out


def lum(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def main():
    args = parse_args()
    nx, ny, nz = (int(v) for v in args.grid.lower().split("x"))
    lo = np.array([-120.0, 0.0, -111.0], dtype=np.float32)
    size = np.array([308.0, 26.0, 210.0], dtype=np.float32)
    spacing = size / np.array([nx, ny, nz], dtype=np.float32)
    n_probes = nx * ny * nz

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_optix(scene)
    bg = setup_world(scene)

    log("Loading", args.scene)
    (o_pos, o_col, o_idx), (l_pos, l_col, l_idx) = read_bksc(args.scene)
    log(f"Opaque: {len(o_pos)} verts, {len(o_idx)} tris | Lights: {len(l_pos)} verts, {len(l_idx)} tris")

    opaque_mat = make_opaque_material()
    light_mat, em_node = make_light_material()
    make_tri_mesh_object("CampusOpaque", o_pos, o_col, o_idx, opaque_mat)
    if len(l_idx) > 0:
        make_tri_mesh_object("CampusLights", l_pos, l_col, l_idx, light_mat)
    add_ground_plane()
    sun_data = add_sun_light()

    probe_obj, img, cols, rows, img_w, img_h = build_probe_atlas(
        nx, ny, nz, lo, size, args.probe_size * 0.5
    )

    bpy.ops.object.select_all(action="DESELECT")
    probe_obj.select_set(True)
    bpy.context.view_layer.objects.active = probe_obj

    # Pass 1a: exact 1-bounce sky openness (shelter mask for rain / leaves / reflections)
    log(f"Pass 1a: sky openness ({args.open_samples} spp, 0 bounces)...")
    bg.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    bg.inputs["Strength"].default_value = 1.0
    em_node.inputs["Strength"].default_value = 0.0
    sun_data.energy = 0.0
    scene.cycles.samples = args.open_samples
    scene.cycles.max_bounces = 0
    scene.cycles.diffuse_bounces = 0
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT"})
    open_faces = extract_faces(img, n_probes, cols, img_w, img_h)
    # Mean of 5 non-bottom faces (+X, -X, +Y, -Y, +Z_up), normalized so full open sky = 1.0
    # (For open air over a ground plane: +Z sees 1.0 sky, 4 sides see ~0.5 each -> mean ≈ 0.60)
    openness = np.clip(lum(open_faces[:, :5, :]).mean(axis=1) / 0.60, 0.0, 1.0).reshape(nz, ny, nx)
    log(f"Pass 1a done: openness mean={openness.mean():.3f} max={openness.max():.3f}")

    # Pass 1b: multi-bounce coloured sky GI + full 3D directional GI vector
    log(f"Pass 1b: multi-bounce sky GI ({args.samples} spp, 3 bounces)...")
    bg.inputs["Color"].default_value = (0.80, 0.89, 1.0, 1.0)
    bg.inputs["Strength"].default_value = 1.0
    em_node.inputs["Strength"].default_value = 0.0
    sun_data.energy = 0.0
    scene.cycles.samples = args.samples
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
    sky_faces = extract_faces(img, n_probes, cols, img_w, img_h)
    sky_rgb = np.maximum(0.0, sky_faces.mean(axis=1)).reshape(nz, ny, nx, 3)
    dir_raw, _, dir_tot = faces_to_dir_vec(sky_faces)
    up_l = np.maximum(0.0, lum(sky_faces[:, 4, :]))
    dn_l = np.maximum(0.0, lum(sky_faces[:, 5, :]))
    up_bias = np.where((up_l + dn_l) > 1e-4, up_l / (up_l + dn_l + 1e-4), 0.5).reshape(nz, ny, nx)
    log(f"Pass 1b done: sky_rgb mean={sky_rgb.mean(axis=(0,1,2)).round(3)} max={sky_rgb.max(axis=(0,1,2)).round(3)}")

    # Pass 1c: sun indirect bounce ONLY (warm daylight bouncing into corridors/classrooms)
    log(f"Pass 1c: sun indirect bounce ({args.sun_samples} spp, 2 bounces)...")
    bg.inputs["Strength"].default_value = 0.0
    em_node.inputs["Strength"].default_value = 0.0
    sun_data.energy = 2.8
    scene.cycles.samples = args.sun_samples
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 2
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"INDIRECT"})
    sun_faces = extract_faces(img, n_probes, cols, img_w, img_h)
    sun_rgb = np.maximum(0.0, sun_faces.mean(axis=1)).reshape(nz, ny, nx, 3)
    sun_dir_raw, _, sun_tot = faces_to_dir_vec(sun_faces)
    sky_rgb = sky_rgb + sun_rgb * 0.65
    # Combine directional GI from sky + sun bounce weighted by irradiance
    comb_vec = dir_raw + sun_dir_raw * 0.65
    comb_tot = dir_tot + sun_tot * 0.65
    comb_mag = np.linalg.norm(comb_vec, axis=1)
    dir_vec = np.where((comb_mag > 1e-4)[:, None], comb_vec / np.maximum(comb_mag, 1e-4)[:, None], np.array([0.0, 1.0, 0.0], dtype=np.float32))
    dir_vec = dir_vec.reshape(nz, ny, nx, 3).astype(np.float32)
    anisotropy = np.clip(comb_mag / (comb_tot * 0.35 + 1e-4), 0.0, 1.0).reshape(nz, ny, nx).astype(np.float32)
    log(f"Pass 1c done: sun_bounce mean={sun_rgb.mean(axis=(0,1,2)).round(4)} max={sun_rgb.max(axis=(0,1,2)).round(3)}")

    # Pass 2: occluded multi-bounce coloured indoor luminaire GI
    log(f"Pass 2: occluded indoor lamp GI ({args.samples} spp, 2 bounces)...")
    bg.inputs["Strength"].default_value = 0.0
    sun_data.energy = 0.0
    em_node.inputs["Strength"].default_value = 18.0
    scene.cycles.samples = args.samples
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
    lamp_faces = extract_faces(img, n_probes, cols, img_w, img_h)
    lamp_rgb = np.maximum(0.0, lamp_faces.mean(axis=1)).reshape(nz, ny, nx, 3)
    log(f"Pass 2 done: lamp_rgb mean={lamp_rgb.mean(axis=(0,1,2)).round(4)} max={lamp_rgb.max(axis=(0,1,2)).round(3)}")

    # Inpaint dead/inside-wall probes so trilinear filtering near walls avoids black fringes
    valid = (lum(sky_rgb) > 1e-4) | (openness > 1e-4) | (lum(lamp_rgb) > 1e-4)
    log(f"Valid probes: {valid.sum()} / {valid.size} ({100.0 * valid.mean():.1f}%)")
    sky_rgb = inpaint_3d(sky_rgb, valid, iters=3)
    openness = inpaint_3d(openness, valid, iters=3)
    up_bias = inpaint_3d(up_bias, valid, iters=3)
    dir_vec = inpaint_3d(dir_vec, valid, iters=3)
    anisotropy = inpaint_3d(anisotropy, valid, iters=3)
    # Keep buried/solid-wall voxels at 0 for lamps so classroom light never bleeds into exterior walls.

    # Mild 3D smoothing (very tight sigma for lamps so walls remain crisp & leak-free)
    for c in range(3):
        sky_rgb[:, :, :, c] = gaussian_filter(sky_rgb[:, :, :, c], sigma=(0.55, 0.45, 0.55), mode="nearest")
        lamp_rgb[:, :, :, c] = gaussian_filter(lamp_rgb[:, :, :, c], sigma=(0.18, 0.15, 0.18), mode="nearest")
        dir_vec[:, :, :, c] = gaussian_filter(dir_vec[:, :, :, c], sigma=(0.55, 0.45, 0.55), mode="nearest")
    openness = gaussian_filter(openness, sigma=(0.45, 0.35, 0.45), mode="nearest")
    up_bias = gaussian_filter(up_bias, sigma=(0.5, 0.4, 0.5), mode="nearest")
    anisotropy = gaussian_filter(anisotropy, sigma=(0.5, 0.4, 0.5), mode="nearest")
    dnorm = np.linalg.norm(dir_vec, axis=3, keepdims=True)
    dir_vec = np.where(dnorm > 1e-4, dir_vec / np.maximum(dnorm, 1e-4), np.array([0.0, 1.0, 0.0], dtype=np.float32))

    # Perceptual RGBA8 encoding (matching WebGL 2 & C++ OpenGL 4.5 shaders)
    # Decode in shader:
    #   skyGI  = (skyTex.rgb  * skyTex.rgb)  * 2.0
    #   lampGI = (lampTex.rgb * lampTex.rgb)
    #   bentDir = normalize(dirTex.rgb * 2.0 - 1.0)
    sky_rgba = np.empty((nz, ny, nx, 4), dtype=np.uint8)
    sky_rgba[:, :, :, :3] = np.rint(np.clip(np.sqrt(np.maximum(0.0, sky_rgb / 2.0)), 0.0, 1.0) * 255.0).astype(np.uint8)
    sky_rgba[:, :, :, 3] = np.rint(np.clip(openness, 0.0, 1.0) * 255.0).astype(np.uint8)

    lamp_tm = 1.0 - np.exp(-np.maximum(0.0, lamp_rgb) * 1.2)
    lamp_rgba = np.empty((nz, ny, nx, 4), dtype=np.uint8)
    lamp_rgba[:, :, :, :3] = np.rint(np.clip(np.sqrt(lamp_tm), 0.0, 1.0) * 255.0).astype(np.uint8)
    lamp_rgba[:, :, :, 3] = np.rint(np.clip(up_bias, 0.0, 1.0) * 255.0).astype(np.uint8)

    dir_rgba = np.empty((nz, ny, nx, 4), dtype=np.uint8)
    dir_rgba[:, :, :, :3] = np.rint(np.clip(dir_vec * 0.5 + 0.5, 0.0, 1.0) * 255.0).astype(np.uint8)
    dir_rgba[:, :, :, 3] = np.rint(np.clip(anisotropy, 0.0, 1.0) * 255.0).astype(np.uint8)

    sky_out = Path(args.sky_out)
    lamp_out = Path(args.lamp_out)
    sky_out.parent.mkdir(parents=True, exist_ok=True)
    lamp_out.parent.mkdir(parents=True, exist_ok=True)
    sky_out.write_bytes(gzip.compress(sky_rgba.tobytes(), compresslevel=9))
    lamp_out.write_bytes(gzip.compress(lamp_rgba.tobytes(), compresslevel=9))
    log(f"Wrote {sky_out} ({sky_out.stat().st_size / 1024:.1f} KB)")
    log(f"Wrote {lamp_out} ({lamp_out.stat().st_size / 1024:.1f} KB)")
    if args.dir_out:
        dir_out = Path(args.dir_out)
        dir_out.parent.mkdir(parents=True, exist_ok=True)
        dir_out.write_bytes(gzip.compress(dir_rgba.tobytes(), compresslevel=9))
        log(f"Wrote {dir_out} ({dir_out.stat().st_size / 1024:.1f} KB)")

    # Reference campus probe diagnostics (Unity/volume coords matching original bakeLight.py)
    ref_pts = [
        ("聚清园广场", [0, 1, 19]),
        ("状元桥", [0, 1, 0]),
        ("东503室内", [43, 17, -20]),
        ("东503靠窗", [45, 18, -20]),
        ("东走廊", [38, 18, -20]),
        ("体育馆", [-84, 14, 43]),
        ("自华园", [131, 8, 3]),
        ("食堂", [111, 2, 84]),
    ]
    for label, pt in ref_pts:
        ix, iy, iz = np.floor((np.array(pt, dtype=np.float32) - lo) / spacing).astype(int)
        ix = int(np.clip(ix, 0, nx - 1))
        iy = int(np.clip(iy, 0, ny - 1))
        iz = int(np.clip(iz, 0, nz - 1))
        log(
            f"  {label:8s} {pt} | skyRGBA={sky_rgba[iz,iy,ix].tolist()} | "
            f"lampRGBA={lamp_rgba[iz,iy,ix].tolist()} | dirRGBA={dir_rgba[iz,iy,ix].tolist()}"
        )


if __name__ == "__main__":
    main()
