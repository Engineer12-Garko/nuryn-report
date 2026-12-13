#!/usr/bin/env python3
"""Compare a blank sheet render with the reference PNG.

Metrics are computed on the raw pixels. The saved difference image is
amplified so faint edge mismatches are visible; it is not the metric input.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

PAGE_W = 595.2756
PAGE_H = 841.8898

# Rectangles in PDF points, top-left origin. The decorative frame is the
# outer ring rather than the whole page (that number is "overall").
REGIONS = {
    "decorativeFrame": "ring",
    "logo": (8, 6, 150, 192),
    "header": (125, 45, 560, 132),
    "assessmentTitle": (165, 130, 495, 160),
    "studentPanel": (28, 170, 558, 234),
    "academicTable": (28, 235, 558, 642),
    "watermark": (150, 280, 460, 640),
    "gradingTable": (60, 642, 265, 716),
    "skillsSection": (305, 642, 515, 716),
    "remarksSection": (28, 712, 558, 792),
}


def load_rgb(path: Path, size: tuple[int, int]) -> np.ndarray:
    image = Image.open(path).convert("RGB")
    if image.size != size:
        # Playwright occasionally adds one device pixel of padding.
        image = image.crop((0, 0, size[0], size[1]))
    return np.asarray(image, dtype=np.float64)


def to_px(box, width: int, height: int):
    x0, y0, x1, y1 = box
    return (
        int(round(x0 / PAGE_W * width)),
        int(round(y0 / PAGE_H * height)),
        int(round(x1 / PAGE_W * width)),
        int(round(y1 / PAGE_H * height)),
    )


def gaussian_kernel(size: int = 11, sigma: float = 1.5) -> np.ndarray:
    ax = np.arange(size) - size // 2
    kernel = np.exp(-(ax**2) / (2 * sigma**2))
    kernel /= kernel.sum()
    return kernel


def blur(image: np.ndarray, kernel: np.ndarray) -> np.ndarray:
    pad = len(kernel) // 2
    padded = np.pad(image, ((0, 0), (pad, pad)), mode="reflect")
    windows = np.lib.stride_tricks.sliding_window_view(padded, len(kernel), axis=1)
    horizontal = np.tensordot(windows, kernel, axes=([2], [0]))
    padded = np.pad(horizontal, ((pad, pad), (0, 0)), mode="reflect")
    windows = np.lib.stride_tricks.sliding_window_view(padded, len(kernel), axis=0)
    return np.tensordot(windows, kernel, axes=([2], [0]))


def ssim(a: np.ndarray, b: np.ndarray) -> float:
    """Wang SSIM on the mean of the three channels, 11×11 Gaussian, σ=1.5."""
    kernel = gaussian_kernel()
    gray_a = a.mean(axis=2)
    gray_b = b.mean(axis=2)
    mu_a = blur(gray_a, kernel)
    mu_b = blur(gray_b, kernel)
    mu_a2 = mu_a * mu_a
    mu_b2 = mu_b * mu_b
    mu_ab = mu_a * mu_b
    sigma_a2 = blur(gray_a * gray_a, kernel) - mu_a2
    sigma_b2 = blur(gray_b * gray_b, kernel) - mu_b2
    sigma_ab = blur(gray_a * gray_b, kernel) - mu_ab
    c1 = (0.01 * 255) ** 2
    c2 = (0.03 * 255) ** 2
    num = (2 * mu_ab + c1) * (2 * sigma_ab + c2)
    den = (mu_a2 + mu_b2 + c1) * (sigma_a2 + sigma_b2 + c2)
    return float((num / den).mean())


def gradients(gray: np.ndarray) -> np.ndarray:
    gx = np.zeros_like(gray)
    gy = np.zeros_like(gray)
    gx[:, 1:-1] = (gray[:, 2:] - gray[:, :-2]) * 0.5
    gy[1:-1, :] = (gray[2:, :] - gray[:-2, :]) * 0.5
    return np.hypot(gx, gy)


def edge_mismatch(a: np.ndarray, b: np.ndarray, threshold: float = 28.0) -> float:
    """Share of reference edge pixels with no rendered edge within 1px."""
    ea = gradients(a.mean(axis=2)) > threshold
    eb = gradients(b.mean(axis=2)) > threshold
    dilated = eb.copy()
    dilated[1:, :] |= eb[:-1, :]
    dilated[:-1, :] |= eb[1:, :]
    dilated[:, 1:] |= eb[:, :-1]
    dilated[:, :-1] |= eb[:, 1:]
    ref_count = int(ea.sum())
    if ref_count == 0:
        return 0.0
    return float((ea & ~dilated).sum() / ref_count)


def stats(a: np.ndarray, b: np.ndarray) -> dict:
    diff = np.abs(a - b)
    mae = float(diff.mean())
    rmse = float(np.sqrt((diff**2).mean()))
    # A pixel counts as different when any channel moves by more than 12 levels.
    changed = (diff.max(axis=2) > 12).mean()
    return {
        "mae": round(mae, 4),
        "rmse": round(rmse, 4),
        "ssim": round(ssim(a, b), 6),
        "pixelDifferencePct": round(float(changed * 100), 4),
        "edgeMismatchPct": round(edge_mismatch(a, b) * 100, 4),
    }


def main() -> None:
    reference_path = Path(sys.argv[1])
    rendered_path = Path(sys.argv[2])
    out_dir = Path(sys.argv[3])
    out_dir.mkdir(parents=True, exist_ok=True)

    reference_image = Image.open(reference_path).convert("RGB")
    size = reference_image.size
    reference = np.asarray(reference_image, dtype=np.float64)
    rendered = load_rgb(rendered_path, size)

    overall = stats(reference, rendered)
    regions = {"overall": overall}
    ring_px = int(round(42 / PAGE_W * size[0]))
    # Keep the ring in 2D (white outside it) so the SSIM window stays spatial.
    ref_ring = reference.copy()
    ren_ring = rendered.copy()
    mask = np.zeros(reference.shape[:2], dtype=bool)
    mask[:ring_px, :] = True
    mask[-ring_px:, :] = True
    mask[:, :ring_px] = True
    mask[:, -ring_px:] = True
    ref_ring[~mask] = 255
    ren_ring[~mask] = 255
    ring_stats = stats(ref_ring, ren_ring)
    regions["decorativeFrame"] = ring_stats

    for name, box in REGIONS.items():
        if box == "ring":
            continue
        x0, y0, x1, y1 = to_px(box, size[0], size[1])
        regions[name] = stats(reference[y0:y1, x0:x1], rendered[y0:y1, x0:x1])

    # Visual artifacts. Difference is amplified ×6 for inspection only.
    diff = np.abs(reference - rendered)
    amplified = np.clip(diff * 6, 0, 255).astype(np.uint8)
    Image.fromarray(amplified).save(out_dir / "comparison-diff.png")

    overlay = (0.5 * reference + 0.5 * rendered).astype(np.uint8)
    Image.fromarray(overlay).save(out_dir / "comparison-overlay.png")

    gap = 8
    side = Image.new("RGB", (size[0] * 2 + gap, size[1] + 28), (255, 255, 255))
    draw = ImageDraw.Draw(side)
    draw.text((8, 6), "Reference PDF render", fill=(20, 20, 20))
    draw.text((size[0] + gap + 8, 6), "Blank sheet", fill=(20, 20, 20))
    side.paste(reference_image, (0, 28))
    side.paste(Image.fromarray(rendered.astype(np.uint8)), (size[0] + gap, 28))
    side.save(out_dir / "comparison-side-by-side.png")

    report = {"size": {"width": size[0], "height": size[1]}, "regions": regions}
    (out_dir / "visual-metrics.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
