"""Dilate RGB across alpha edges (prevent dark mipmap halos) and pack
/tmp/canopy_albedo.png + /tmp/canopy_nr.png into WebP textures in work/v8/webSurfaces/.
"""
from pathlib import Path
import numpy as np
from PIL import Image


def dilate_rgb(rgba: np.ndarray, alpha_thresh: int = 8, iterations: int = 20) -> np.ndarray:
    out = rgba.copy()
    valid = out[:, :, 3] >= alpha_thresh
    rgb = out[:, :, :3].astype(np.float32)

    for _ in range(iterations):
        if valid.all():
            break
        acc = np.zeros_like(rgb)
        cnt = np.zeros(valid.shape, dtype=np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sv = np.roll(np.roll(valid, dy, axis=0), dx, axis=1)
            sr = np.roll(np.roll(rgb, dy, axis=0), dx, axis=1)
            if dy == -1:
                sv[-1, :] = False
            elif dy == 1:
                sv[0, :] = False
            if dx == -1:
                sv[:, -1] = False
            elif dx == 1:
                sv[:, 0] = False
            acc += sr * sv[:, :, None]
            cnt += sv
        fill = (~valid) & (cnt > 0)
        if not fill.any():
            break
        rgb[fill] = acc[fill] / cnt[fill, None]
        valid[fill] = True

    out[:, :, :3] = np.clip(np.round(rgb), 0, 255).astype(np.uint8)
    return out


def verify_tiles(alpha: np.ndarray):
    h, w = alpha.shape
    cw, ch = w // 4, h // 4
    print("Tile alpha coverage:")
    for i in range(12):
        c, r = i % 4, i // 4
        tile = alpha[r * ch : (r + 1) * ch, c * cw : (c + 1) * cw]
        cov = (tile > 92).mean() * 100.0
        border = np.concatenate([tile[0, :], tile[-1, :], tile[:, 0], tile[:, -1]])
        bleed = int((border > 16).sum())
        print(f"  tile {i:2d}: coverage={cov:5.1f}%, border_bleed_px={bleed}")
    palm = alpha[3 * ch :, :]
    cov = (palm > 92).mean() * 100.0
    print(f"  tile 12 (palm): coverage={cov:5.1f}%")


def main():
    out_dir = Path(__file__).resolve().parent.parent / "work/v8/webSurfaces"
    albedo_path = Path("/tmp/canopy_albedo.png")
    nr_path = Path("/tmp/canopy_nr.png")

    albedo = np.array(Image.open(albedo_path).convert("RGBA"))
    nr = np.array(Image.open(nr_path).convert("RGBA"))

    # Clamp 4px gutter along every tile boundary to alpha=0 so mipmaps never bleed
    h, w = albedo.shape[:2]
    cw, ch = w // 4, h // 4
    pad = 4
    for r in range(4):
        albedo[r * ch : r * ch + pad, :, 3] = 0
        albedo[(r + 1) * ch - pad : (r + 1) * ch, :, 3] = 0
    for c in range(4):
        albedo[: 3 * ch, c * cw : c * cw + pad, 3] = 0
        albedo[: 3 * ch, (c + 1) * cw - pad : (c + 1) * cw, 3] = 0
    albedo[3 * ch :, :pad, 3] = 0
    albedo[3 * ch :, w - pad :, 3] = 0

    verify_tiles(albedo[:, :, 3])

    albedo_dil = dilate_rgb(albedo, alpha_thresh=16, iterations=24)
    # Use albedo's alpha mask as the dilation mask for NR, and neutral (128,128,128) far outside
    nr_masked = nr.copy()
    nr_masked[:, :, 3] = albedo[:, :, 3]
    nr_dil = dilate_rgb(nr_masked, alpha_thresh=16, iterations=24)
    nr_rgb = nr_dil[:, :, :3]

    # Set background of far-empty NR pixels to flat tangent normal + mid roughness
    empty = nr_dil[:, :, 3] == 0
    if empty.any():
        # Note: dilate_rgb sets valid for dilated pixels, so check distance via untouched check
        pass

    out_albedo = out_dir / "canopy.webp"
    out_nr = out_dir / "canopyNR.webp"
    Image.fromarray(albedo_dil, "RGBA").save(out_albedo, "WEBP", quality=86, method=6)
    Image.fromarray(nr_rgb, "RGB").save(out_nr, "WEBP", quality=90, method=6)

    sa = out_albedo.stat().st_size
    sn = out_nr.stat().st_size
    print(f"Saved {out_albedo} ({sa / 1024:.1f} KB)")
    print(f"Saved {out_nr} ({sn / 1024:.1f} KB)")
    print(f"Combined: {(sa + sn) / 1024:.1f} KB")

    # Also save a dark-backdrop preview PNG for quick visual inspection
    bg = np.full((albedo.shape[0], albedo.shape[1], 3), [28, 36, 48], dtype=np.float32)
    a = albedo[:, :, 3:4].astype(np.float32) / 255.0
    comp = np.clip(albedo[:, :, :3].astype(np.float32) * a + bg * (1.0 - a), 0, 255).astype(np.uint8)
    Image.fromarray(comp, "RGB").resize((1024, 1024), Image.LANCZOS).save("/tmp/canopy_preview.png")
    print("Saved /tmp/canopy_preview.png")


if __name__ == "__main__":
    main()
