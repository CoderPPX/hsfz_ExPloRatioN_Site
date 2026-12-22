"""Bake a 2048x2048 PBR foliage atlas (Albedo+AO & Tangent Normal+Roughness)
using headless Blender Cycles OptiX.

Atlas layout matches work/v8/src/planting.js `uv` array exactly (with flipY=true):
  Row 0 (top,    Y in [+1, +2]): tiles 0, 1, 2, 3  - broadleaf twig+leaf clusters
  Row 1 (        Y in [ 0, +1]): tile  4           - airier broadleaf cluster
                                 tiles 5, 6        - pink-blossom broadleaf clusters
                                 tile  7           - dense shrub / boxwood cluster
  Row 2 (        Y in [-1,  0]): tile  8           - grass / sedge tuft from bottom
                                 tile  9           - single curved fallen leaf (+X)
                                 tile  10          - 5-petal blossom cluster
                                 tile  11          - shrub blades with small blossoms
  Row 3 (bottom, Y in [-2, -1]): tile  12 (4x1)    - full arched palm frond

Usage:
  blender --background --python tools/bakeFoliageAtlas.py
"""
import math
import random
import time
from mathutils import Euler, Matrix, Vector
import bpy
import bmesh

t0 = time.time()


def log(*args):
    print(f"[{time.time() - t0:6.1f}s]", *args, flush=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles(scene, res=2048, samples=64, use_denoise=True):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    found_gpu = False
    for d in prefs.devices:
        if d.type == "OPTIX":
            d.use = True
            found_gpu = True
            log(f"Enabled OptiX device: {d.name}")
        else:
            d.use = False
    if not found_gpu:
        log("WARNING: No OptiX device found, falling back to CPU")
        scene.cycles.device = "CPU"

    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = use_denoise
    if use_denoise and found_gpu:
        scene.cycles.denoiser = "OPTIX"
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 1
    scene.cycles.transparent_max_bounces = 8


def make_camera(scene):
    cam_data = bpy.data.cameras.new("AtlasCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 4.0
    cam_data.clip_start = 0.1
    cam_data.clip_end = 50.0
    cam_obj = bpy.data.objects.new("AtlasCam", cam_data)
    cam_obj.location = (0.0, 0.0, 10.0)
    cam_obj.rotation_euler = (0.0, 0.0, 0.0)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def make_albedo_material(name, base_rgba, tip_rgba, roughness=0.45, ao_dist=0.055, ao_strength=0.42, is_leaf=False):
    """Vertex/UV-aware botanical material with base-to-tip gradient, optional pinnate veins & mottling, and Cycles AO."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.35

    uv = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv.outputs["UV"], sep.inputs["Vector"])

    # Slight brightness boost along midrib (abs(v - 0.5) near 0) and base->tip gradient
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = base_rgba
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = tip_rgba
    nt.links.new(sep.outputs["X"], ramp.inputs["Fac"])

    # Midrib highlight
    sub = nt.nodes.new("ShaderNodeMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = 0.5
    nt.links.new(sep.outputs["Y"], sub.inputs[0])

    absv = nt.nodes.new("ShaderNodeMath")
    absv.operation = "ABSOLUTE"
    nt.links.new(sub.outputs["Value"], absv.inputs[0])

    mid_ramp = nt.nodes.new("ShaderNodeMapRange")
    mid_ramp.inputs["From Min"].default_value = 0.0
    mid_ramp.inputs["From Max"].default_value = 0.068
    mid_ramp.inputs["To Min"].default_value = 1.15
    mid_ramp.inputs["To Max"].default_value = 1.0
    mid_ramp.clamp = True
    nt.links.new(absv.outputs["Value"], mid_ramp.inputs["Value"])

    # Cycles Ambient Occlusion for crisp soft self-shadowing between overlapping leaves
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 4
    ao.inputs["Distance"].default_value = ao_dist

    ao_map = nt.nodes.new("ShaderNodeMapRange")
    ao_map.inputs["From Min"].default_value = 0.0
    ao_map.inputs["From Max"].default_value = 1.0
    ao_map.inputs["To Min"].default_value = 1.0 - ao_strength
    ao_map.inputs["To Max"].default_value = 1.0
    ao_map.clamp = True
    nt.links.new(ao.outputs["AO"], ao_map.inputs["Value"])

    mul1 = nt.nodes.new("ShaderNodeMix")
    mul1.data_type = "RGBA"
    mul1.blend_type = "MULTIPLY"
    mul1.inputs["Factor"].default_value = 1.0
    nt.links.new(ramp.outputs["Color"], mul1.inputs[6])
    nt.links.new(mid_ramp.outputs["Result"], mul1.inputs[7])

    cur_col_out = mul1.outputs[2]
    if is_leaf:
        # Pinnate lateral veins: sin((u - 0.72 * abs(v - 0.5)) * 46)
        v_scale = nt.nodes.new("ShaderNodeMath")
        v_scale.operation = "MULTIPLY"
        v_scale.inputs[1].default_value = 0.72
        nt.links.new(absv.outputs["Value"], v_scale.inputs[0])

        u_sub = nt.nodes.new("ShaderNodeMath")
        u_sub.operation = "SUBTRACT"
        nt.links.new(sep.outputs["X"], u_sub.inputs[0])
        nt.links.new(v_scale.outputs["Value"], u_sub.inputs[1])

        u_freq = nt.nodes.new("ShaderNodeMath")
        u_freq.operation = "MULTIPLY"
        u_freq.inputs[1].default_value = 44.0
        nt.links.new(u_sub.outputs["Value"], u_freq.inputs[0])

        v_sin = nt.nodes.new("ShaderNodeMath")
        v_sin.operation = "SINE"
        nt.links.new(u_freq.outputs["Value"], v_sin.inputs[0])

        v_ridge = nt.nodes.new("ShaderNodeMapRange")
        v_ridge.inputs["From Min"].default_value = 0.72
        v_ridge.inputs["From Max"].default_value = 1.0
        v_ridge.inputs["To Min"].default_value = 0.96
        v_ridge.inputs["To Max"].default_value = 1.08
        v_ridge.clamp = True
        nt.links.new(v_sin.outputs["Value"], v_ridge.inputs["Value"])

        # Two-scale organic leaf mottling
        n1 = nt.nodes.new("ShaderNodeTexNoise")
        n1.inputs["Scale"].default_value = 22.0
        n1.inputs["Detail"].default_value = 3.0
        nt.links.new(uv.outputs["Object"], n1.inputs["Vector"])

        n2 = nt.nodes.new("ShaderNodeTexNoise")
        n2.inputs["Scale"].default_value = 65.0
        n2.inputs["Detail"].default_value = 4.0
        nt.links.new(uv.outputs["Object"], n2.inputs["Vector"])

        n_mix = nt.nodes.new("ShaderNodeMath")
        n_mix.operation = "ADD"
        nt.links.new(n1.outputs["Fac"], n_mix.inputs[0])
        nt.links.new(n2.outputs["Fac"], n_mix.inputs[1])

        mottle = nt.nodes.new("ShaderNodeMapRange")
        mottle.inputs["From Min"].default_value = 0.5
        mottle.inputs["From Max"].default_value = 1.5
        mottle.inputs["To Min"].default_value = 0.87
        mottle.inputs["To Max"].default_value = 1.11
        mottle.clamp = True
        nt.links.new(n_mix.outputs["Value"], mottle.inputs["Value"])

        vein_mul = nt.nodes.new("ShaderNodeMath")
        vein_mul.operation = "MULTIPLY"
        nt.links.new(v_ridge.outputs["Result"], vein_mul.inputs[0])
        nt.links.new(mottle.outputs["Result"], vein_mul.inputs[1])

        mul_detail = nt.nodes.new("ShaderNodeMix")
        mul_detail.data_type = "RGBA"
        mul_detail.blend_type = "MULTIPLY"
        mul_detail.inputs["Factor"].default_value = 1.0
        nt.links.new(cur_col_out, mul_detail.inputs[6])
        nt.links.new(vein_mul.outputs["Value"], mul_detail.inputs[7])
        cur_col_out = mul_detail.outputs[2]

    mul2 = nt.nodes.new("ShaderNodeMix")
    mul2.data_type = "RGBA"
    mul2.blend_type = "MULTIPLY"
    mul2.inputs["Factor"].default_value = 1.0
    nt.links.new(cur_col_out, mul2.inputs[6])
    nt.links.new(ao_map.outputs["Result"], mul2.inputs[7])

    # Softly lift shadows without blowing out Cycles AO or petal folds
    nt.links.new(mul2.outputs[2], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(mul2.outputs[2], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 0.22

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mat["nr_roughness"] = float(roughness)
    mat["is_leaf"] = bool(is_leaf)
    return mat


def make_normal_roughness_material(name, roughness, is_leaf=False):
    """Output exact OpenGL tangent-space Normal.xy (since cam looks straight down -Z)
    and roughness in B, flipping normal if pointing away from camera (+Z).
    Adds crisp procedural midrib & pinnate lateral vein ridges on leaf materials."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    geo = nt.nodes.new("ShaderNodeNewGeometry")

    # If Backfacing, negate normal so both sides report front-facing (+Z) normals
    neg = nt.nodes.new("ShaderNodeVectorMath")
    neg.operation = "SCALE"
    neg.inputs["Scale"].default_value = -1.0
    nt.links.new(geo.outputs["Normal"], neg.inputs[0])

    flip_mix = nt.nodes.new("ShaderNodeMix")
    flip_mix.data_type = "VECTOR"
    nt.links.new(geo.outputs["Backfacing"], flip_mix.inputs["Factor"])
    nt.links.new(geo.outputs["Normal"], flip_mix.inputs[4])
    nt.links.new(neg.outputs["Vector"], flip_mix.inputs[5])

    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(flip_mix.outputs[1], sep.inputs["Vector"])

    nx_val = sep.outputs["X"]
    ny_val = sep.outputs["Y"]
    if is_leaf:
        uv = nt.nodes.new("ShaderNodeTexCoord")
        uv_sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(uv.outputs["UV"], uv_sep.inputs["Vector"])

        sub = nt.nodes.new("ShaderNodeMath")
        sub.operation = "SUBTRACT"
        sub.inputs[1].default_value = 0.5
        nt.links.new(uv_sep.outputs["Y"], sub.inputs[0])

        absv = nt.nodes.new("ShaderNodeMath")
        absv.operation = "ABSOLUTE"
        nt.links.new(sub.outputs["Value"], absv.inputs[0])

        # Pinnate lateral vein cosine slope -> subtle normal ripple
        v_scale = nt.nodes.new("ShaderNodeMath")
        v_scale.operation = "MULTIPLY"
        v_scale.inputs[1].default_value = 0.72
        nt.links.new(absv.outputs["Value"], v_scale.inputs[0])

        u_sub = nt.nodes.new("ShaderNodeMath")
        u_sub.operation = "SUBTRACT"
        nt.links.new(uv_sep.outputs["X"], u_sub.inputs[0])
        nt.links.new(v_scale.outputs["Value"], u_sub.inputs[1])

        u_freq = nt.nodes.new("ShaderNodeMath")
        u_freq.operation = "MULTIPLY"
        u_freq.inputs[1].default_value = 44.0
        nt.links.new(u_sub.outputs["Value"], u_freq.inputs[0])

        v_cos = nt.nodes.new("ShaderNodeMath")
        v_cos.operation = "COSINE"
        nt.links.new(u_freq.outputs["Value"], v_cos.inputs[0])

        # Perturb X and Y gently by lateral vein slope (0.09)
        dx = nt.nodes.new("ShaderNodeMath")
        dx.operation = "MULTIPLY"
        dx.inputs[1].default_value = 0.085
        nt.links.new(v_cos.outputs["Value"], dx.inputs[0])

        # Sign of (v - 0.5) so left/right veins tilt symmetrically toward midrib
        v_sign = nt.nodes.new("ShaderNodeMapRange")
        v_sign.inputs["From Min"].default_value = -0.02
        v_sign.inputs["From Max"].default_value = 0.02
        v_sign.inputs["To Min"].default_value = -1.0
        v_sign.inputs["To Max"].default_value = 1.0
        v_sign.clamp = True
        nt.links.new(sub.outputs["Value"], v_sign.inputs["Value"])

        dy = nt.nodes.new("ShaderNodeMath")
        dy.operation = "MULTIPLY"
        nt.links.new(v_cos.outputs["Value"], dy.inputs[0])
        nt.links.new(v_sign.outputs["Result"], dy.inputs[1])

        dy_s = nt.nodes.new("ShaderNodeMath")
        dy_s.operation = "MULTIPLY"
        dy_s.inputs[1].default_value = 0.06
        nt.links.new(dy.outputs["Value"], dy_s.inputs[0])

        add_x = nt.nodes.new("ShaderNodeMath")
        add_x.operation = "ADD"
        nt.links.new(nx_val, add_x.inputs[0])
        nt.links.new(dx.outputs["Value"], add_x.inputs[1])

        add_y = nt.nodes.new("ShaderNodeMath")
        add_y.operation = "ADD"
        nt.links.new(ny_val, add_y.inputs[0])
        nt.links.new(dy_s.outputs["Value"], add_y.inputs[1])

        nx_val = add_x.outputs["Value"]
        ny_val = add_y.outputs["Value"]

    nx = nt.nodes.new("ShaderNodeMapRange")
    nx.inputs["From Min"].default_value = -1.0
    nx.inputs["From Max"].default_value = 1.0
    nx.inputs["To Min"].default_value = 0.0
    nx.inputs["To Max"].default_value = 1.0
    nx.clamp = True
    nt.links.new(nx_val, nx.inputs["Value"])

    ny = nt.nodes.new("ShaderNodeMapRange")
    ny.inputs["From Min"].default_value = -1.0
    ny.inputs["From Max"].default_value = 1.0
    ny.inputs["To Min"].default_value = 0.0
    ny.inputs["To Max"].default_value = 1.0
    ny.clamp = True
    nt.links.new(ny_val, ny.inputs["Value"])

    comb = nt.nodes.new("ShaderNodeCombineColor")
    nt.links.new(nx.outputs["Result"], comb.inputs["Red"])
    nt.links.new(ny.outputs["Result"], comb.inputs["Green"])
    comb.inputs["Blue"].default_value = float(roughness)

    nt.links.new(comb.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


class MeshBuilder:
    def __init__(self):
        self.verts = []
        self.faces = []
        self.uvs = []
        self.mat_idx = []

    def _add_face(self, vs, uvs, mi):
        base = len(self.verts)
        self.verts.extend(vs)
        self.faces.append(tuple(range(base, base + len(vs))))
        self.uvs.append(uvs)
        self.mat_idx.append(mi)

    def add_leaf(self, xform, length, width, arch=0.14, vfold=0.18, asym=0.08, tip_sharp=1.35, segs=8, rounded=False, mi=0):
        """Add a 3D curved, V-folded asymmetric leaf pointing along local +X."""
        left_pts = []
        mid_pts = []
        right_pts = []
        ts = [i / segs for i in range(segs + 1)]
        for t in ts:
            # Smooth botanical ovate/elliptical silhouette
            if rounded:
                profile = math.pow(math.sin(math.pi * t), 0.55) * (0.88 + 0.18 * math.sin(math.pi * t))
            else:
                profile = math.sin(math.pi * (t ** 0.78)) * (1.0 - 0.12 * (t ** tip_sharp))
            w = max(0.0, width * 0.5 * profile)
            wl = w * (1.0 + asym)
            wr = w * (1.0 - asym)
            x = t * length
            # Arch along length (downward slightly at tip)
            z_mid = arch * length * math.sin(math.pi * t) - 0.04 * length * t * t
            z_edge = z_mid + vfold * w
            # Gentle curve along midrib
            y_mid = 0.03 * length * math.sin(math.pi * t) * asym
            left_pts.append(xform @ Vector((x, y_mid + wl, z_edge)))
            mid_pts.append(xform @ Vector((x, y_mid, z_mid)))
            right_pts.append(xform @ Vector((x, y_mid - wr, z_edge)))

        for i in range(segs):
            t0_, t1_ = ts[i], ts[i + 1]
            # Left half
            if i == 0:
                self._add_face(
                    [mid_pts[0], mid_pts[1], left_pts[1]],
                    [(t0_, 0.5), (t1_, 0.5), (t1_, 0.92)],
                    mi,
                )
                self._add_face(
                    [mid_pts[0], right_pts[1], mid_pts[1]],
                    [(t0_, 0.5), (t1_, 0.08), (t1_, 0.5)],
                    mi,
                )
            elif i == segs - 1:
                self._add_face(
                    [mid_pts[i], mid_pts[i + 1], left_pts[i]],
                    [(t0_, 0.5), (t1_, 0.5), (t0_, 0.92)],
                    mi,
                )
                self._add_face(
                    [mid_pts[i], right_pts[i], mid_pts[i + 1]],
                    [(t0_, 0.5), (t0_, 0.08), (t1_, 0.5)],
                    mi,
                )
            else:
                self._add_face(
                    [mid_pts[i], mid_pts[i + 1], left_pts[i + 1], left_pts[i]],
                    [(t0_, 0.5), (t1_, 0.5), (t1_, 0.92), (t0_, 0.92)],
                    mi,
                )
                self._add_face(
                    [mid_pts[i], right_pts[i], right_pts[i + 1], mid_pts[i + 1]],
                    [(t0_, 0.5), (t0_, 0.08), (t1_, 0.08), (t1_, 0.5)],
                    mi,
                )

    def add_blade(self, xform, length, width, curve_y=0.0, arch=0.12, mi=0):
        """Long slender curved grass or palm pinna blade pointing along local +X."""
        segs = 5
        left_pts = []
        mid_pts = []
        right_pts = []
        ts = [i / segs for i in range(segs + 1)]
        for t in ts:
            w = width * 0.5 * (1.0 - t * 0.92) * math.sqrt(max(0.05, 1.0 - 0.15 * (1.0 - t) ** 2))
            x = t * length
            y = curve_y * (t ** 1.7)
            z = arch * length * math.sin(math.pi * t * 0.88)
            z_e = z + w * 0.38
            left_pts.append(xform @ Vector((x, y + w, z_e)))
            mid_pts.append(xform @ Vector((x, y, z)))
            right_pts.append(xform @ Vector((x, y - w, z_e)))

        for i in range(segs):
            t0_, t1_ = ts[i], ts[i + 1]
            self._add_face(
                [mid_pts[i], mid_pts[i + 1], left_pts[i + 1], left_pts[i]],
                [(t0_, 0.5), (t1_, 0.5), (t1_, 0.95), (t0_, 0.95)],
                mi,
            )
            self._add_face(
                [mid_pts[i], right_pts[i], right_pts[i + 1], mid_pts[i + 1]],
                [(t0_, 0.5), (t0_, 0.05), (t1_, 0.05), (t1_, 0.5)],
                mi,
            )

    def add_tube(self, points, radii, sides=5, mi=0):
        """3D tapered curved twig tube along a polyline."""
        rings = []
        for idx, p in enumerate(points):
            if idx == 0:
                tangent = (points[1] - points[0]).normalized()
            elif idx == len(points) - 1:
                tangent = (points[-1] - points[-2]).normalized()
            else:
                tangent = (points[idx + 1] - points[idx - 1]).normalized()
            up = Vector((0, 0, 1)) if abs(tangent.z) < 0.9 else Vector((0, 1, 0))
            side_a = tangent.cross(up).normalized()
            side_b = tangent.cross(side_a).normalized()
            r = radii[idx]
            ring = []
            for s in range(sides):
                ang = 2.0 * math.pi * s / sides
                ring.append(p + (side_a * math.cos(ang) + side_b * math.sin(ang)) * r)
            rings.append(ring)

        for i in range(len(rings) - 1):
            t0_ = i / max(1, len(rings) - 1)
            t1_ = (i + 1) / max(1, len(rings) - 1)
            for s in range(sides):
                sn = (s + 1) % sides
                u0 = s / sides
                u1 = (s + 1) / sides
                self._add_face(
                    [rings[i][s], rings[i + 1][s], rings[i + 1][sn], rings[i][sn]],
                    [(t0_, u0), (t1_, u0), (t1_, u1), (t0_, u1)],
                    mi,
                )

    def add_blossom(self, center, radius, yaw, rng, petal_mi, stamen_mi):
        """3D cupped 5-petal blossom with raised golden stamens."""
        base_m = Matrix.Translation(center) @ Euler((rng.uniform(-0.22, 0.22), rng.uniform(-0.22, 0.22), yaw)).to_matrix().to_4x4()
        for k in range(5):
            ang = 2.0 * math.pi * k / 5.0 + rng.uniform(-0.08, 0.08)
            plen = radius * rng.uniform(0.86, 1.08)
            pw = radius * rng.uniform(0.68, 0.82)
            tilt = rng.uniform(0.24, 0.44)
            pm = base_m @ Euler((0.0, -tilt, ang)).to_matrix().to_4x4()
            # Rounded petal via smooth broad V-cupped petal shape
            self.add_leaf(pm, plen, pw, arch=0.15, vfold=0.22, asym=rng.uniform(-0.04, 0.04), tip_sharp=0.8, segs=7, rounded=True, mi=petal_mi)
        # Golden stamen cluster at heart
        for k in range(5):
            ang = 2.0 * math.pi * k / 5.0 + 0.3
            r = radius * 0.14
            h = radius * 0.11
            sm = base_m @ Matrix.Translation((r * math.cos(ang), r * math.sin(ang), h * 0.6))
            d = radius * 0.075
            # Tiny diamond octa-cap
            p_top = sm @ Vector((0, 0, d))
            p0 = sm @ Vector((d, 0, 0))
            p1 = sm @ Vector((0, d, 0))
            p2 = sm @ Vector((-d, 0, 0))
            p3 = sm @ Vector((0, -d, 0))
            for a, b in ((p0, p1), (p1, p2), (p2, p3), (p3, p0)):
                self._add_face([p_top, a, b], [(0.8, 0.5), (0.3, 0.3), (0.3, 0.7)], stamen_mi)

    def to_object(self, name, materials):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        uv_layer = mesh.uv_layers.new(name="UVMap")
        for poly, poly_uvs, mi in zip(mesh.polygons, self.uvs, self.mat_idx):
            poly.material_index = mi
            poly.use_smooth = True
            for li, uv in zip(poly.loop_indices, poly_uvs):
                uv_layer.data[li].uv = uv
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        for m in materials:
            obj.data.materials.append(m)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def tile_center(col, row):
    # row 0 = top (+1.5), row 3 = bottom (-1.5)
    return (-1.5 + col, 1.5 - row)


def clamp_in_tile(x, y, cx, cy, half=0.455):
    return (max(cx - half, min(cx + half, x)), max(cy - half, min(cy + half, y)))


def build_broadleaf_tile(mb, cx, cy, rng, n_branches, leaf_mis, twig_mi, dense=False, pink=False, petal_mi=None, stamen_mi=None, small_white_mi=None):
    """Build a crisp, airy organic twig+leaf cluster inside a 1x1 unit tile centered at (cx, cy)."""
    safe_r = 0.36 if not dense else 0.37
    # Base woody stem rising gently from near bottom center
    stem_pts = [
        Vector((cx + rng.uniform(-0.04, 0.04), cy - 0.36, -0.055)),
        Vector((cx + rng.uniform(-0.05, 0.05), cy - 0.14, -0.032)),
        Vector((cx + rng.uniform(-0.04, 0.04), cy + 0.06, -0.015)),
    ]
    mb.add_tube(stem_pts, [0.016, 0.012, 0.008], sides=5, mi=twig_mi)

    for j in range(n_branches):
        ang = j * 2.39996 + rng.uniform(-0.24, 0.24)
        rad = safe_r * math.sqrt((j + 0.35) / n_branches)
        ex, ey = clamp_in_tile(cx + math.cos(ang) * rad, cy + math.sin(ang) * rad, cx, cy, 0.35)
        ez = rng.uniform(-0.035, 0.038)
        start_t = rng.uniform(0.15, 0.9)
        if start_t < 0.5:
            sp = stem_pts[0].lerp(stem_pts[1], start_t * 2.0)
        else:
            sp = stem_pts[1].lerp(stem_pts[2], (start_t - 0.5) * 2.0)
        ep = Vector((ex, ey, ez - 0.015))
        mp = sp.lerp(ep, 0.52) + Vector((rng.uniform(-0.03, 0.03), rng.uniform(-0.03, 0.03), rng.uniform(-0.01, 0.012)))
        mb.add_tube([sp, mp, ep], [0.0085, 0.006, 0.0032], sides=4, mi=twig_mi)

        # Sub-sprig rosette of 3D V-folded leaflets
        n_leaves = 8 if dense else 6
        for k in range(n_leaves):
            la = ang + (k - (n_leaves - 1) * 0.5) * 0.88 + rng.uniform(-0.22, 0.22)
            # Small radial spread from branch tip, clamped safely inside tile margin
            dist_off = rng.uniform(0.01, 0.07)
            lx = max(cx - 0.37, min(cx + 0.37, ex + math.cos(la) * dist_off))
            ly = max(cy - 0.37, min(cy + 0.37, ey + math.sin(la) * dist_off))
            lz = ez + rng.uniform(-0.025, 0.035) + k * 0.004

            if pink and rng.random() < 0.36:
                br = rng.uniform(0.068, 0.105)
                bx = max(cx - 0.36, min(cx + 0.36, lx))
                by = max(cy - 0.36, min(cy + 0.36, ly))
                mb.add_blossom(Vector((bx, by, lz + 0.038)), br, rng.uniform(0, 6.28), rng, petal_mi, stamen_mi)
            else:
                llen = rng.uniform(0.105, 0.165) * (0.94 if dense else 1.06)
                lwid = llen * rng.uniform(0.48, 0.62)
                pitch = rng.uniform(-0.22, 0.22)
                roll = rng.uniform(-0.28, 0.28)
                xf = Matrix.Translation((lx, ly, lz)) @ Euler((roll, pitch, la)).to_matrix().to_4x4()
                mb.add_leaf(
                    xf,
                    llen,
                    lwid,
                    arch=rng.uniform(0.10, 0.18),
                    vfold=rng.uniform(0.18, 0.28),
                    asym=rng.uniform(-0.08, 0.08),
                    segs=7,
                    mi=rng.choice(leaf_mis),
                )
        if small_white_mi is not None and j % 3 == 0:
            bx = max(cx - 0.37, min(cx + 0.37, ex + rng.uniform(-0.03, 0.03)))
            by = max(cy - 0.37, min(cy + 0.37, ey + rng.uniform(-0.03, 0.03)))
            mb.add_blossom(Vector((bx, by, ez + 0.048)), rng.uniform(0.055, 0.082), rng.uniform(0, 6.28), rng, small_white_mi, stamen_mi)


def build_grass_tile(mb, cx, cy, rng, blade_mis):
    """Tile 8: lush arched grass/sedge tuft anchored near bottom of tile."""
    base_y = cy - 0.47
    for i in range(74):
        bx = cx + rng.uniform(-0.34, 0.34)
        bz = rng.uniform(-0.035, 0.035)
        yaw = math.pi * 0.5 + rng.uniform(-0.56, 0.56)
        # Keep tips safely below top border (cy + 0.46)
        blen = rng.uniform(0.32, 0.80) * (1.0 - 0.22 * abs(bx - cx) / 0.34)
        bwid = rng.uniform(0.038, 0.072)
        curve = rng.uniform(-0.14, 0.14)
        xf = Matrix.Translation((bx, base_y, bz)) @ Euler((rng.uniform(-0.15, 0.15), rng.uniform(-0.08, 0.08), yaw)).to_matrix().to_4x4()
        mb.add_blade(xf, blen, bwid, curve_y=curve, arch=rng.uniform(0.08, 0.16), mi=rng.choice(blade_mis))


def build_fallen_leaf_tile(mb, cx, cy, leaf_mi, twig_mi):
    """Tile 9: single crisp detailed fallen leaf pointing +X."""
    stem_pts = [
        Vector((cx - 0.44, cy, -0.008)),
        Vector((cx - 0.34, cy + 0.005, 0.0)),
    ]
    mb.add_tube(stem_pts, [0.012, 0.009], sides=5, mi=twig_mi)
    xf = Matrix.Translation((cx - 0.35, cy, 0.0)) @ Euler((0.08, -0.06, 0.02)).to_matrix().to_4x4()
    mb.add_leaf(xf, 0.78, 0.42, arch=0.09, vfold=0.22, asym=0.04, tip_sharp=1.35, segs=12, mi=leaf_mi)


def build_blossom_tile(mb, cx, cy, rng, petal_mi, stamen_mi, leaf_mi):
    """Tile 10: rich flowering cluster of 5-petal cupped blossoms."""
    for i in range(13):
        ang = i * 2.39996 + rng.uniform(-0.18, 0.18)
        rad = 0.31 * math.sqrt((i + 0.3) / 13.0)
        bx = cx + math.cos(ang) * rad
        by = cy + math.sin(ang) * rad
        bz = rng.uniform(-0.025, 0.04)
        # Subtle supporting sepal leaves behind blossoms
        if i % 2 == 0:
            xf = Matrix.Translation((bx, by, bz - 0.03)) @ Euler((0.1, -0.1, ang)).to_matrix().to_4x4()
            mb.add_leaf(xf, rng.uniform(0.11, 0.16), rng.uniform(0.06, 0.085), arch=0.08, vfold=0.14, mi=leaf_mi)
        mb.add_blossom(Vector((bx, by, bz)), rng.uniform(0.095, 0.145), rng.uniform(0, 6.28), rng, petal_mi, stamen_mi)


def build_palm_frond_tile(mb, rng, palm_mis, rachis_mi):
    """Tile 12 (full bottom row, X in [-2, +2], Y in [-2, -1]): 3D arched palm frond."""
    cy = -1.5
    # Central tapered rachis
    rachis_pts = []
    rachis_r = []
    n_seg = 24
    for i in range(n_seg + 1):
        t = i / n_seg
        x = -1.94 + t * 3.88
        y = cy + 0.025 * math.sin(t * math.pi)
        z = -0.02 + 0.03 * math.sin(t * math.pi)
        rachis_pts.append(Vector((x, y, z)))
        rachis_r.append(0.034 * (1.0 - 0.72 * t))
    mb.add_tube(rachis_pts, rachis_r, sides=6, mi=rachis_mi)

    # Dense symmetric pairs of V-folded curved pinnae
    n_pairs = 64
    for i in range(n_pairs):
        t = (i + 0.5) / n_pairs
        x = -1.90 + t * 3.78
        env = math.pow(math.sin(t * math.pi), 0.72)
        base_len = 0.43 * env + 0.045
        for side in (-1, 1):
            # Sweep slightly forward toward tip of frond
            sweep = (0.34 + 0.58 * t) * side
            yaw = side * math.pi * 0.5 - sweep
            blen = base_len * rng.uniform(0.92, 1.04)
            # Clamp vertical reach inside bottom tile row [-1.965, -1.035]
            max_dy = 0.455
            if abs(math.sin(yaw)) * blen > max_dy:
                blen = max_dy / max(0.2, abs(math.sin(yaw)))
            bwid = 0.066 * (0.72 + 0.35 * env)
            z = 0.008 + rng.uniform(-0.012, 0.015)
            xf = Matrix.Translation((x, cy, z)) @ Euler((side * rng.uniform(0.10, 0.24), rng.uniform(-0.08, 0.08), yaw)).to_matrix().to_4x4()
            mb.add_blade(xf, blen, bwid, curve_y=-side * 0.06 * env, arch=0.09, mi=rng.choice(palm_mis))


def build_scene():
    clear_scene()
    scene = bpy.context.scene
    make_camera(scene)

    # Uniform bright ambient world for crisp AO without directional shading bias
    world = bpy.data.worlds.new("AtlasWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    bg.inputs["Strength"].default_value = 0.75
    scene.world = world

    # Materials: calibrated mid-bright neutral-sage for vertex-tinted tiles
    # so Cycles AO, midribs, and overlapping leaf shadows stay crisp without clipping white.
    mats = [
        # 0..2: neutral-bright leaf variants (for tiles 0..4, 7, 8, 9, 12)
        make_albedo_material("LeafA", (0.38, 0.44, 0.32, 1.0), (0.76, 0.81, 0.64, 1.0), roughness=0.44, ao_strength=0.58, is_leaf=True),
        make_albedo_material("LeafB", (0.44, 0.49, 0.36, 1.0), (0.82, 0.86, 0.69, 1.0), roughness=0.48, ao_strength=0.55, is_leaf=True),
        make_albedo_material("LeafC", (0.32, 0.38, 0.27, 1.0), (0.68, 0.74, 0.58, 1.0), roughness=0.46, ao_strength=0.60, is_leaf=True),
        # 3: woody twig bark
        make_albedo_material("Twig", (0.20, 0.14, 0.08, 1.0), (0.34, 0.26, 0.16, 1.0), roughness=0.86, ao_strength=0.55),
        # 4..5: real green leaves for pink-blossom tiles (5, 6) & flower bed (11)
        make_albedo_material("GreenA", (0.14, 0.29, 0.09, 1.0), (0.30, 0.52, 0.17, 1.0), roughness=0.44, ao_strength=0.58, is_leaf=True),
        make_albedo_material("GreenB", (0.19, 0.36, 0.11, 1.0), (0.38, 0.60, 0.21, 1.0), roughness=0.48, ao_strength=0.55, is_leaf=True),
        # 6: pink blossom petals (tiles 5, 6) - deeper rose heart -> soft pink tip
        make_albedo_material("PinkPetal", (0.58, 0.14, 0.28, 1.0), (0.94, 0.58, 0.70, 1.0), roughness=0.52, ao_strength=0.45),
        # 7: warm ivory/peach blossom petals (tiles 10, 11) - visible sculptural contrast
        make_albedo_material("IvoryPetal", (0.62, 0.50, 0.44, 1.0), (0.94, 0.87, 0.82, 1.0), roughness=0.54, ao_strength=0.48),
        # 8: rich golden stamens
        make_albedo_material("Stamen", (0.78, 0.38, 0.04, 1.0), (0.98, 0.70, 0.14, 1.0), roughness=0.58, ao_strength=0.25),
        # 9: fallen leaf neutral-warm albedo (multiplied by orange/gold/brown vertex colors)
        make_albedo_material("FallenLeaf", (0.48, 0.44, 0.34, 1.0), (0.86, 0.80, 0.64, 1.0), roughness=0.58, ao_strength=0.45, is_leaf=True),
        # 10: palm rachis
        make_albedo_material("PalmRachis", (0.44, 0.48, 0.22, 1.0), (0.66, 0.70, 0.36, 1.0), roughness=0.62, ao_strength=0.48),
    ]

    mb = MeshBuilder()
    rng = random.Random(20261223)

    # Row 0: broadleaf tiles 0..3
    for i in range(4):
        cx, cy = tile_center(i, 0)
        build_broadleaf_tile(mb, cx, cy, rng, n_branches=22, leaf_mis=[0, 1, 2], twig_mi=3, dense=(i % 2 == 0))

    # Row 1: tile 4 (airier broadleaf), tiles 5..6 (pink blossom), tile 7 (dense shrub)
    cx, cy = tile_center(0, 1)
    build_broadleaf_tile(mb, cx, cy, rng, n_branches=16, leaf_mis=[0, 1, 2], twig_mi=3, dense=False)
    for i in (1, 2):
        cx, cy = tile_center(i, 1)
        build_broadleaf_tile(mb, cx, cy, rng, n_branches=21, leaf_mis=[4, 5], twig_mi=3, dense=True, pink=True, petal_mi=6, stamen_mi=8)
    cx, cy = tile_center(3, 1)
    build_broadleaf_tile(mb, cx, cy, rng, n_branches=26, leaf_mis=[0, 1, 2], twig_mi=3, dense=True)

    # Row 2: tile 8 (grass), tile 9 (fallen leaf), tile 10 (blossom cluster), tile 11 (shrub+white blossoms)
    cx, cy = tile_center(0, 2)
    build_grass_tile(mb, cx, cy, rng, blade_mis=[0, 1, 2])
    cx, cy = tile_center(1, 2)
    build_fallen_leaf_tile(mb, cx, cy, leaf_mi=9, twig_mi=3)
    cx, cy = tile_center(2, 2)
    build_blossom_tile(mb, cx, cy, rng, petal_mi=7, stamen_mi=8, leaf_mi=4)
    cx, cy = tile_center(3, 2)
    build_broadleaf_tile(mb, cx, cy, rng, n_branches=18, leaf_mis=[4, 5], twig_mi=3, dense=True, stamen_mi=8, small_white_mi=7)

    # Row 3: tile 12 (full-width arched palm frond)
    build_palm_frond_tile(mb, rng, palm_mis=[0, 1, 2], rachis_mi=10)

    obj = mb.to_object("FoliageAtlas", mats)
    log(f"Built atlas geometry: {len(mb.verts)} verts, {len(mb.faces)} faces")
    return scene, obj, mats


def main():
    scene, obj, mats = build_scene()

    # Pass 1: Albedo + Self-AO (denoiser off inside Flatpak sandbox where nvoptix.bin is absent)
    setup_cycles(scene, res=2048, samples=32, use_denoise=False)
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.0
    scene.render.filepath = "/tmp/canopy_albedo.png"
    log("Rendering Albedo + AO pass -> /tmp/canopy_albedo.png")
    bpy.ops.render.render(write_still=True)

    # Pass 2: Tangent-space Normal (XY) + Roughness (B), denoiser off, Raw color
    nr_mats = [make_normal_roughness_material(f"NR_{m.name}", m.get("nr_roughness", 0.46), bool(m.get("is_leaf", False))) for m in mats]
    for i, nm in enumerate(nr_mats):
        obj.data.materials[i] = nm
    setup_cycles(scene, res=2048, samples=16, use_denoise=False)
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.exposure = 0.0
    scene.render.filepath = "/tmp/canopy_nr.png"
    log("Rendering Normal + Roughness pass -> /tmp/canopy_nr.png")
    bpy.ops.render.render(write_still=True)
    log("Done!")


if __name__ == "__main__":
    main()
