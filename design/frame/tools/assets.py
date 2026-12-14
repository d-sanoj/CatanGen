import numpy as np, json, math, os
from PIL import Image, ImageDraw
site='/mnt/project-files/CatanGen/assets'
os.makedirs(f'{site}/frame',exist_ok=True); os.makedirs(f'{site}/tiles',exist_ok=True)
# frame
f=Image.open('/tmp/cgframe/frame-full.png').convert('RGBA')
FW=1600; fh=round(f.height*FW/f.width)
fs=f.resize((FW,fh),Image.LANCZOS)
fs.save(f'{site}/frame/frame-standard.webp',quality=86,method=6)
fs.quantize(colors=256,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.FLOYDSTEINBERG).save(f'{site}/frame/frame-standard.png',optimize=True)
print('frame',fs.size)
# tiles: pointy-top crop of the painted area inside each tile's rim
R_OUT=180; SS=4
W=round(math.sqrt(3)*R_OUT); H=2*R_OUT
rims={}
for t in ['forest','hills','pasture','fields','mountains','desert']:
    im=Image.open(f'/mnt/project-files/CatanGen-assets/tiles/{t}.png').convert('RGBA')
    w,h=im.size; cx,cy=w/2,h/2
    r_src=262
    box=(cx-math.sqrt(3)/2*r_src,cy-r_src,cx+math.sqrt(3)/2*r_src,cy+r_src)
    crop=im.resize((W,H),Image.LANCZOS,box=box)
    mask=Image.new('L',(W*SS,H*SS),0); d=ImageDraw.Draw(mask)
    pts=[(W*SS/2+R_OUT*SS*math.cos(math.radians(60*k-30)),H*SS/2+R_OUT*SS*math.sin(math.radians(60*k-30))) for k in range(6)]
    d.polygon(pts,fill=255); mask=mask.resize((W,H),Image.LANCZOS)
    crop.putalpha(mask)
    crop.save(f'{site}/tiles/{t}.webp',quality=84,method=6)
    crop.save(f'{site}/tiles/{t}.png',optimize=True)
    # rim outline colour: top-centre outer line
    px=[im.getpixel((int(cx)+dx,y))[:3] for dx in (-20,0,20) for y in (4,5,6)]
    rims[t]='#%02x%02x%02x'%tuple(int(np.median([p[i] for p in px])) for i in range(3))
print(W,H,rims)
for p in sorted(os.listdir(f'{site}/tiles'))+['../frame/'+x for x in sorted(os.listdir(f'{site}/frame'))]:
    print(p, os.path.getsize(f'{site}/tiles/{p}')//1024,'KB')
