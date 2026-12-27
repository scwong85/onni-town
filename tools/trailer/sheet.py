# sheet.py outdir out.jpg cols ids...: first, middle and last still of each shot
import sys,os
from PIL import Image,ImageDraw
d,o,c,*ids=sys.argv[1:]; c=int(c); W=320; H=180; cells=[]
for i in ids:
    f=sorted(x for x in os.listdir(f'{d}/{i}')) if os.path.isdir(f'{d}/{i}') else []
    if not f: continue
    for j in ([0,len(f)//2,len(f)-1] if len(f)>2 else range(len(f))):
        im=Image.open(f'{d}/{i}/{f[j]}').resize((W,H)); ImageDraw.Draw(im).text((4,4),f'{i} {j}',fill='white',stroke_width=2,stroke_fill='black'); cells.append(im)
S=Image.new('RGB',(W*c,H*-(-len(cells)//c)))
for n,im in enumerate(cells): S.paste(im,(n%c*W,n//c*H))
S.save(o,quality=88)
