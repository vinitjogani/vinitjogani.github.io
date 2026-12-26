# Clean the baked pictures and save them for the web. Each painted island is denoised on its own and its
# colour is then spread into the empty space around it, so neither step leaves a dark seam.
import sys, cv2, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, label, find_objects
here, out = sys.argv[1:3]
def spread(a, known):
    y, x = distance_transform_edt(~known, return_distances=False, return_indices=True)
    return a[y, x]
for n in ('ext', 'projects', 'story', 'coverage', 'follow'):
    a = np.array(Image.open(f'{here}/b_{n}.png').convert('RGB')); painted = a.sum(2) > 0
    ids, _ = label(painted, np.ones((3, 3))); clean = a.copy(); P = 12
    for i, box in enumerate(find_objects(ids), 1):
        me = np.pad(ids[box] == i, P)
        if me.sum() < 6: continue
        crop = spread(np.pad(a[box], ((P, P), (P, P), (0, 0))), me)
        crop = cv2.fastNlMeansDenoisingColored(crop, None, 7, 9, 5, 15)
        clean[box][me[P:-P, P:-P]] = crop[P:-P, P:-P][me[P:-P, P:-P]]
    Image.fromarray(spread(clean, painted)).save(f'{out}/{n}.webp', quality=84, method=6)
