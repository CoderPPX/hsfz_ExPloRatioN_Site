"""Bake 24-probe octahedral reflection atlas using Blender Cycles OptiX RT Core.

Produces a 6x4 (3072x2048) octahedral reflection atlas compatible with both
WebGL 2 (work/v8/src/reflections.js) and future C++17 OpenGL 4.5 renderer.

Usage:
  flatpak run org.blender.Blender --background --python tools/bakeProbesOptix.py -- \
    --scene /tmp/shipai_bake_scene.bin \
    --out /tmp/places_atlas.png \
    --preview /tmp/places_preview.png \
    --samples 24 --cell 512
"""
import argparse
import math
import struct
import sys
import time
from pathlib import Path

import bpy
import numpy as np

t0 = time.time()


def log(*args):
    print(f"[{time.time() - t0:6.1f}s]", *args, flush=True)


# 24 open-space probes in Three.js world coordinates (x, y, z).
# Grid layout: 6 columns x 4 rows (index = row * 6 + col).
PROBES = [
    ("pond",             (  0.0,   3.2,    0.0)),  # 0
    ("wing_corridor",    ( 34.1,  14.0,    4.0)),  # 1 (mirrored X)
    ("classroom",        ( 39.65, 14.0,   12.0)),  # 2 (mirrored X)
    ("elevator_lobby",   ( 28.35,  1.75,  32.8)),  # 3 (mirrored X)
    ("gewu_foyer_1f",    (  0.0,   2.0,  -47.0)),  # 4
    ("gewu_upper_labs",  ( 12.5,   9.9,  -49.0)),  # 5
    ("north_forecourt",  (  0.0,   3.0,  -32.0)),  # 6
    ("track_field",      ( 12.0,   4.0, -108.0)),  # 7
    ("track_grandstand", ( 16.0,   3.5, -135.0)),  # 8
    ("south_gate",       (  0.0,   3.5,   76.0)),  # 9
    ("jinde_court",      (  0.0,   3.0,   48.0)),  # 10
    ("east_road_south",  ( 58.0,   3.5,   22.0)),  # 11
    ("east_road_north",  ( 72.0,   4.0,  -30.0)),  # 12
    ("dorm_interior",    (108.5,   1.7,  -28.0)),  # 13
    ("canteen_1f",       (115.0,   2.1,  -72.0)),  # 14
    ("canteen_ext",      ( 96.0,   3.5,  -72.0)),  # 15
    ("gym_hall_1f",      (-78.0,   4.5,  -28.0)),  # 16
    ("gym_auditorium",   (-78.0,  15.0,  -40.0)),  # 17
    ("gym_plaza",        (-54.0,   3.5,  -28.0)),  # 18
    ("west_library",     (-94.0,   4.2,   16.0)),  # 19
    ("west_court",       (-64.0,   3.5,   28.0)),  # 20
    ("dezheng_plaza",    (-72.0,   3.5,   72.0)),  # 21
    ("pilotis",          ( 36.5,   2.0,  -10.0)),  # 22 (mirrored X)
    ("roofline",         (  0.0,  16.5,    0.0)),  # 23
]


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--scene", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--hdr-out", default="/tmp/places_atlas_hdr.npy")
    p.add_argument("--preview", default="")
    p.add_argument("--exposure", type=float, default=2.2)
    p.add_argument("--samples", type=int, default=24)
    p.add_argument("--cell", type=int, default=512)
    p.add_argument("--eq-w", type=int, default=1024)
    p.add_argument("--eq-h", type=int, default=512)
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
    # Unity/volume (x, y_up, z) -> Blender (x, -z, y_up)
    # Combined with exportBakeScene (x, y, -z_gl), Three.js (x, y, z) -> Blender (x, z, y)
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
    bsdf.inputs["Roughness"].default_value = 0.85
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.12
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "Col"
    nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_light_material(strength=3.2):
    mat = bpy.data.materials.new("CampusLightMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = strength
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "Col"
    nt.links.new(attr.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def setup_world_sky(scene):
    world = bpy.data.worlds.new("CampusSkyWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    sky = nt.nodes.new("ShaderNodeTexSky")
    # Match campus sun normalize(0.54, 0.74, 0.52) -> Blender (0.54, 0.52, 0.74)
    sx, sy, sz = 0.54, 0.52, 0.74
    slen = math.sqrt(sx * sx + sy * sy + sz * sz)
    sx, sy, sz = sx / slen, sy / slen, sz / slen
    try:
        sky.sky_type = "PREETHAM"
        sky.sun_direction = (sx, sy, sz)
        sky.turbidity = 2.6
        bg.inputs["Strength"].default_value = 0.55
    except Exception:
        # Fallback for newer Blender sky models if PREETHAM is removed
        sky.sky_type = "NISHITA"
        sky.sun_disc = True
        sky.sun_elevation = math.asin(sz)
        sky.sun_rotation = math.atan2(sx, sy)
        bg.inputs["Strength"].default_value = 0.22
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def build_octahedral_lut(cell, eq_w, eq_h):
    """Precompute bilinear equirectangular sampling coordinates for a cell x cell octahedral face.

    tex.flipY = false in WebGL, so row 0 (top of image) corresponds to v_cell = 0 (qy = -1).
    """
    lin = (np.arange(cell, dtype=np.float32) + 0.5) / float(cell)
    uu, vv = np.meshgrid(lin, lin)  # uu: col, vv: row
    qx = (uu - 0.5) / 0.47
    qy = (vv - 0.5) / 0.47

    # Exact octahedral guard-band border folding for seamless mip filtering
    mx = np.abs(qx) > 1.0
    qx = np.where(mx, np.sign(qx) * (2.0 - np.abs(qx)), qx)
    qy = np.where(mx, -qy, qy)
    my = np.abs(qy) > 1.0
    qy = np.where(my, np.sign(qy) * (2.0 - np.abs(qy)), qy)
    qx = np.where(my, -qx, qx)

    # Inverse octahedral projection -> unit direction (dx, dy, dz) in Three.js world space
    dy = 1.0 - np.abs(qx) - np.abs(qy)
    sx = np.where(qx >= 0.0, 1.0, -1.0)
    sy = np.where(qy >= 0.0, 1.0, -1.0)
    dx = np.where(dy < 0.0, (1.0 - np.abs(qy)) * sx, qx)
    dz = np.where(dy < 0.0, (1.0 - np.abs(qx)) * sy, qy)
    inv_len = 1.0 / np.maximum(np.sqrt(dx * dx + dy * dy + dz * dz), 1e-8)
    dx *= inv_len
    dy *= inv_len
    dz *= inv_len

    # Equirectangular UV matching camera rotation (pi/2, 0, 0) in Blender (x, z, y)
    u = (np.arctan2(dx, dz) / (2.0 * math.pi) + 0.5) % 1.0
    v = np.arcsin(np.clip(dy, -1.0, 1.0)) / math.pi + 0.5

    px = u * eq_w - 0.5
    py = np.clip(v * eq_h - 0.5, 0.0, eq_h - 1.0001)
    x0 = np.floor(px).astype(np.int32) % eq_w
    x1 = (x0 + 1) % eq_w
    y0 = np.floor(py).astype(np.int32)
    y1 = np.minimum(y0 + 1, eq_h - 1)
    fx = (px - np.floor(px)).astype(np.float32)[..., None]
    fy = (py - np.floor(py)).astype(np.float32)[..., None]
    return x0, x1, y0, y1, fx, fy


def sample_equirect_to_oct(eq_rgb, lut):
    x0, x1, y0, y1, fx, fy = lut
    c00 = eq_rgb[y0, x0]
    c10 = eq_rgb[y0, x1]
    c01 = eq_rgb[y1, x0]
    c11 = eq_rgb[y1, x1]
    c0 = c00 * (1.0 - fx) + c10 * fx
    c1 = c01 * (1.0 - fx) + c11 * fx
    return c0 * (1.0 - fy) + c1 * fy


def tonemap_and_srgb(rgb_lin, exposure=2.2):
    # Gentle soft-shoulder HDR compression preserving sky/lamp highlights without clipping
    c = np.maximum(rgb_lin, 0.0) * exposure
    c = c / (1.0 + 0.35 * c)
    return np.clip(c, 0.0, 1.0) ** (1.0 / 2.2)


def write_png_via_blender(path, rgb_srgb_top_down):
    h, w, _ = rgb_srgb_top_down.shape
    rgba = np.ones((h, w, 4), dtype=np.float32)
    # Blender save() writes row H-1 as the top of the PNG, so flip vertically
    rgba[:, :, :3] = rgb_srgb_top_down[::-1, :, :]
    img = bpy.data.images.new(name=Path(path).stem, width=w, height=h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.filepath_raw = str(path)
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def main():
    args = parse_args()
    log(f"Loading scene {args.scene}...")
    opaque, light = read_bksc(args.scene)
    log(f"Opaque: {len(opaque[0])} verts, {len(opaque[2])} tris | Light: {len(light[0])} verts, {len(light[2])} tris")

    # Reset Blender scene cleanly
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    optix_count = 0
    for dev in prefs.devices:
        dev.use = dev.type == "OPTIX"
        if dev.use:
            optix_count += 1
            log(f"Enabled OptiX device: {dev.name}")
    if optix_count == 0:
        raise RuntimeError("No OPTIX GPU devices found!")

    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.samples = args.samples
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.cycles.transmission_bounces = 0
    scene.cycles.volume_bounces = 0
    scene.cycles.transparent_max_bounces = 2
    scene.cycles.sample_clamp_indirect = 6.0
    scene.cycles.sample_clamp_direct = 12.0

    # Keep raw linear output for EXR
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0

    scene.render.resolution_x = args.eq_w
    scene.render.resolution_y = args.eq_h
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    scene.render.image_settings.color_mode = "RGB"

    setup_world_sky(scene)
    mat_opaque = make_opaque_material()
    mat_light = make_light_material(strength=6.5)
    make_tri_mesh_object("CampusOpaque", opaque[0], opaque[1], opaque[2], mat_opaque)
    make_tri_mesh_object("CampusLight", light[0], light[1], light[2], mat_light)

    # Single panoramic equirectangular camera
    cam_data = bpy.data.cameras.new("ProbeCam")
    cam_data.type = "PANO"
    cam_data.panorama_type = "EQUIRECTANGULAR"
    cam_data.clip_start = 0.12
    cam_data.clip_end = 600.0
    cam_obj = bpy.data.objects.new("ProbeCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    cam_obj.rotation_euler = (math.pi / 2.0, 0.0, 0.0)

    cols, rows = 6, 4
    cell = args.cell
    atlas_w, atlas_h = cols * cell, rows * cell
    atlas = np.zeros((atlas_h, atlas_w, 3), dtype=np.float32)
    lut = build_octahedral_lut(cell, args.eq_w, args.eq_h)
    tmp_exr = "/tmp/probe_tmp.exr"

    log(f"Baking {len(PROBES)} probes ({cols}x{rows} @ {cell}px = {atlas_w}x{atlas_h}, {args.samples} spp)...")
    for idx, (name, (tx, ty, tz)) in enumerate(PROBES):
        # Three.js (x, y, z) -> Blender (x, z, y)
        cam_obj.location = (tx, tz, ty)
        scene.render.filepath = tmp_exr
        p_t0 = time.time()
        bpy.ops.render.render(write_still=True)

        img = bpy.data.images.load(tmp_exr, check_existing=False)
        px = np.empty(args.eq_w * args.eq_h * 4, dtype=np.float32)
        img.pixels.foreach_get(px)
        bpy.data.images.remove(img)
        eq_rgb = px.reshape(args.eq_h, args.eq_w, 4)[:, :, :3]

        oct_rgb = sample_equirect_to_oct(eq_rgb, lut)
        c_idx = idx % cols
        r_idx = idx // cols
        atlas[r_idx * cell : (r_idx + 1) * cell, c_idx * cell : (c_idx + 1) * cell] = oct_rgb
        mean_l = float(oct_rgb.mean())
        p95_l = float(np.percentile(oct_rgb, 95))
        log(f"  [{idx:02d}/23] {name:<17s} Three({tx:6.1f},{ty:5.2f},{tz:6.1f}) mean={mean_l:.3f} p95={p95_l:.3f} ({time.time()-p_t0:.2f}s)")

    if args.hdr_out:
        log(f"Saving raw linear HDR atlas: {args.hdr_out}")
        np.save(args.hdr_out, atlas)

    srgb_atlas = tonemap_and_srgb(atlas, exposure=args.exposure)
    log(f"Writing atlas PNG: {args.out} ({atlas_w}x{atlas_h})...")
    write_png_via_blender(args.out, srgb_atlas)

    if args.preview:
        # 2x box-downsample for quick visual inspection
        prev = srgb_atlas.reshape(atlas_h // 2, 2, atlas_w // 2, 2, 3).mean(axis=(1, 3))
        log(f"Writing preview PNG: {args.preview} ({atlas_w//2}x{atlas_h//2})...")
        write_png_via_blender(args.preview, prev)

    # Clean up temp EXR
    try:
        Path(tmp_exr).unlink(missing_ok=True)
    except Exception:
        pass
    log("Done!")


if __name__ == "__main__":
    main()
