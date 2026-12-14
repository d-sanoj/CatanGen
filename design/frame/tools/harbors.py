import numpy as np, cv2, math, json
fit=json.load(open('/tmp/cgframe/fit.json'))
img=cv2.imread('/mnt/user-data/uploads/c26c80d6-image.png')[:,:,::-1].astype(int)
H,W=img.shape[:2]
R=181.0; CX,CY=fit['cx'],fit['cy']
r_,g_,b_=img[:,:,0],img[:,:,1],img[:,:,2]
brown=(r_>120)&(r_-b_>55)&(r_>g_+15)&(g_>b_)
rows=[3,4,5,4,3]; S3=math.sqrt(3)
# replicate buildCells
cells=[];mid=2
for row,n in enumerate(rows):
    r=row-mid; qs=round(-(n-1)/2-r/2)
    for c in range(n):
        q=qs+c; cells.append(dict(i=len(cells),q=q,r=r,x=S3*(q+r/2),y=1.5*r))
mx=sum(c['x'] for c in cells)/len(cells); my=sum(c['y'] for c in cells)/len(cells)
for c in cells: c['x']-=mx; c['y']-=my
key={(c['q'],c['r']):c['i'] for c in cells}
D=[(1,0),(0,1),(-1,1),(-1,0),(0,-1),(1,-1)]
corner=lambda cx,cy,i:(cx+math.cos(math.radians(60*i-30)),cy+math.sin(math.radians(60*i-30)))
ships={'forest':(910,117),'generic_tr':(1521,117),'hills':(447,394),'fields':(1819,649),'generic_l':(149,915),'mountains':(1819,1181),'generic_ll':(452,1463),'pasture':(910,1734),'generic_br':(1516,1734)}
res=[]
for c in cells:
    for s,(dq,dr) in enumerate(D):
        if (c['q']+dq,c['r']+dr) in key: continue
        a=corner(c['x'],c['y'],s); b=corner(c['x'],c['y'],(s+1)%6)
        mxe,mye=(a[0]+b[0])/2,(a[1]+b[1])/2
        L=math.hypot(mxe-c['x'],mye-c['y']); nx,ny=(mxe-c['x'])/L,(mye-c['y'])/L
        quad=[a,b,(b[0]+nx*.5,b[1]+ny*.5),(a[0]+nx*.5,a[1]+ny*.5)]
        pts=np.array([[CX+R*x,CY+R*y] for x,y in quad])
        m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.round(pts).astype(np.int32)],1)
        dens=brown[m.astype(bool)].mean()
        res.append(dict(cell=c['i'],side=s,dens=round(float(dens),3),mid=(CX+R*mxe,CY+R*mye)))
res.sort(key=lambda e:-e['dens'])
for e in res[:12]:
    near=min(ships,key=lambda k:math.dist(ships[k],e['mid']))
    print(e['cell'],e['side'],e['dens'],[round(v) for v in e['mid']],near,round(math.dist(ships[near],e['mid'])))
print(len(res))
