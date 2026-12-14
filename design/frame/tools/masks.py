import numpy as np, cv2, sys
from scipy import ndimage as ndi
src='/mnt/user-data/uploads/c26c80d6-image.png'
im=cv2.imread(src)[:,:,::-1].astype(np.int16)
H,W=im.shape[:2]
mx=im.max(2); mn=im.min(2)
white=(mn>222)&((mx-mn)<22)
lab,n=ndi.label(white)
hole_lab=lab[H//2,W//2]; print('center label',hole_lab)
hole=lab==hole_lab
# outer: labels touching border
border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
outer=np.isin(lab,list(border))
print('hole px',hole.sum(),'outer px',outer.sum())
ys,xs=np.nonzero(hole); print('hole bbox',xs.min(),xs.max(),ys.min(),ys.max())
np.save('/tmp/cgframe/hole.npy',hole); np.save('/tmp/cgframe/outer.npy',outer)
vis=np.zeros((H,W,3),np.uint8); vis[hole]=(255,0,0); vis[outer]=(0,0,255)
cv2.imwrite('/tmp/cgframe/masks.png',cv2.resize(vis,(W//2,H//2)))
