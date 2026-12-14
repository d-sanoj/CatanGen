import numpy as np, cv2, json
from scipy import ndimage as ndi
src='/mnt/user-data/uploads/c26c80d6-image.png'
img=cv2.imread(src)[:,:,::-1].astype(np.float32)
H,W=img.shape[:2]
mx=img.max(2); mn=img.min(2); sat=mx-mn
hole=np.load('/tmp/cgframe/hole.npy')
# outer background incl. grey drop shadow: unsaturated and fairly light, connected to the border
bgish=(sat<28)&(mn>140)
lab,_=ndi.label(bgish)
border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
outer=np.isin(lab,list(border))
# fill tiny specks inside the masks
hole=ndi.binary_closing(hole,iterations=2)|hole
alpha=np.ones((H,W),np.float32)
alpha[hole|outer]=0
# edge band: pixels within 3px of either mask, unblend from the background
bg=(hole|outer)
band=ndi.binary_dilation(bg,iterations=3)&~bg
# reference opaque colour: nearest pixel further in (3..6px away)
ref_zone=ndi.binary_dilation(bg,iterations=7)&~ndi.binary_dilation(bg,iterations=4)
idx=ndi.distance_transform_edt(~ref_zone,return_distances=False,return_indices=True)
ref=img[idx[0],idx[1]]
# background colour: nearest background pixel
idxb=ndi.distance_transform_edt(~bg,return_distances=False,return_indices=True)
bgc=img[idxb[0],idxb[1]]
den=np.linalg.norm(ref-bgc,axis=2)+1e-3
num=np.linalg.norm(img-bgc,axis=2)
a=np.clip(num/den,0,1)
alpha[band]=a[band]
out=img.copy()
# un-premultiply against background so edges don't carry a white halo
ab=np.maximum(alpha,1e-3)[...,None]
un=(img-(1-ab)*bgc)/ab
m=band&(alpha>0.02)
out[m]=np.clip(un[m],0,255)
rgba=np.dstack([np.clip(out,0,255),alpha*255]).astype(np.uint8)
# crop to the frame's opaque bounds + 4px
ys,xs=np.nonzero(alpha>0.01)
x0,x1,y0,y1=max(xs.min()-4,0),min(xs.max()+5,W),max(ys.min()-4,0),min(ys.max()+5,H)
rgba=rgba[y0:y1,x0:x1]
print('crop',x0,y0,x1,y1)
cv2.imwrite('/tmp/cgframe/frame-full.png',cv2.cvtColor(rgba,cv2.COLOR_RGBA2BGRA))
json.dump(dict(x0=int(x0),y0=int(y0),w=int(x1-x0),h=int(y1-y0)),open('/tmp/cgframe/crop.json','w'))
