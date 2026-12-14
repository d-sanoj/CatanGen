import numpy as np, cv2, math, json
from scipy.optimize import minimize
hole=np.load('/tmp/cgframe/hole.npy')
H,W=hole.shape
rows=[3,4,5,4,3]
cells=[]
for r,n in enumerate(rows):
    rr=r-2
    for i in range(n):
        q=i-(n-1)/2
        cells.append((q, rr))  # x offset in hex widths, row index
def poly(cx,cy,rx,ry):
    m=np.zeros((H,W),np.uint8)
    for q,r in cells:
        x=cx+q*math.sqrt(3)*rx; y=cy+r*1.5*ry
        pts=[(x+rx*math.cos(math.radians(60*k-30)), y+ry*math.sin(math.radians(60*k-30))) for k in range(6)]
        cv2.fillPoly(m,[np.round(np.array(pts)*8).astype(np.int32)],1,lineType=cv2.LINE_8,shift=3)
    return m.astype(bool)
def cost(p):
    m=poly(*p); return -( (m&hole).sum()/(m|hole).sum())
p0=[1063.5,927.5,177.6,177.4]
res=minimize(cost,p0,method='Nelder-Mead',options={'xatol':0.05,'fatol':1e-7,'maxiter':400,'initial_simplex':None})
print(res.x, -res.fun)
# line width: sample a vertical edge, the leftmost middle-row edge at y=cy
img=cv2.imread('/mnt/user-data/uploads/c26c80d6-image.png')[:,:,::-1].astype(int)
cx,cy,rx,ry=res.x
y=int(cy)
xl=int(cx-2.5*math.sqrt(3)*rx)
print([tuple(img[y,x]) for x in range(xl-14,xl+4)])
json.dump(dict(cx=cx,cy=cy,rx=rx,ry=ry,iou=-res.fun),open('/tmp/cgframe/fit.json','w'))
