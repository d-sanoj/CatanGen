import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
img = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
h, w, _ = img.shape
lo = img.min(axis=2)
near_white = lo > 228
labels, _ = ndimage.label(near_white)
edge_labels = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
bg = np.isin(labels, list(edge_labels))
# Band of anti-aliased pixels just outside the outline.
band = ndimage.binary_dilation(bg, iterations=3) & ~bg
fg = ~bg
alpha = np.where(bg, 0.0, 1.0)
ink = 70.0  # the brown outline's darkest channel is around here
a_band = np.clip((255.0 - lo) / (255.0 - ink), 0, 1)
alpha = np.where(band, np.maximum(a_band, 0), alpha)
# Pixels in the band that are clearly art stay solid.
alpha = np.where(band & (lo < 150), 1.0, alpha)
a = alpha[..., None]
rgb = np.where(a > 0.01, (img - (1 - a) * 255.0) / np.maximum(a, 0.01), 0)
rgb = np.clip(rgb, 0, 255)
rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
ys, xs = np.where(alpha > 0.02)
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
pad = 12
side = max(y1 - y0, x1 - x0) + 2 * pad
cy, cx = (y0 + y1) // 2, (x0 + x1) // 2
canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
crop = Image.fromarray(rgba).crop((x0 - pad, y0 - pad, x1 + pad, y1 + pad))
canvas.paste(crop, ((side - crop.width) // 2, (side - crop.height) // 2))
canvas.save(out)
print('bbox', x0, y0, x1, y1, 'side', side)
