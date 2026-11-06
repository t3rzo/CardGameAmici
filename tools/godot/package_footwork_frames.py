"""Animate existing approved raster limbs locally; no artwork is generated or repainted."""
from pathlib import Path
import json, math
import numpy as np
from PIL import ImageChops
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'art/combat-footwork'
META = ROOT / 'godot/assets/battle/manifest.json'
N = 16

def knee(hip, ankle, sign):
    dx,dy=ankle[0]-hip[0],ankle[1]-hip[1];dist=math.hypot(dx,dy)
    length=max(29,dist/2+0.2)
    height=math.sqrt(max(0,length*length-dist*dist/4))
    return ((hip[0]+ankle[0])/2+sign*dy/dist*height,(hip[1]+ankle[1])/2-sign*dx/dist*height)

def point_transform(point, src_a, src_b, dst_a, dst_b):
    p=np.asarray(point);a=np.asarray(src_a);b=np.asarray(src_b);u=np.asarray(dst_a);v=np.asarray(dst_b)
    src=b-a; dst=v-u;den=float(src@src)
    co=float(dst@src)/den;si=float(dst[1]*src[0]-dst[0]*src[1])/den
    return u+np.array([[co,-si],[si,co]])@(p-a)

def mesh_frame(source, phase, facing):
    bob=1.5+1.5*math.cos(4*math.pi*phase)
    bones=[]
    for j,(hip,kne,ank) in enumerate([((91,117),(83,141),(77,162)),((109,117),(117,141),(123,162))]):
        p=(phase+j*.5)%1
        if p<.5:fx=22-88*p;lift=0
        else:
            t=(p-.5)*2;fx=-22+44*t*t*(3-2*t);lift=12*math.sin(math.pi*t)
        h=(hip[0]+facing*2,hip[1]+bob);a=(100+facing*fx,ank[1]-lift);k=knee(h,a,facing)
        bones.append((hip,kne,ank,h,k,a))
    def blend(a,b,t):return a*(1-t)+b*t
    def fade(x):return min(1,max(0,x))
    def warp(x,y):
        point=np.array([x,y],dtype=float);body=point+np.array([facing*2,bob]);legs=[]
        for hip,kne,ank,h,k,a in bones:
            thigh=point_transform(point,hip,kne,h,k);shin=point_transform(point,kne,ank,k,a);foot=point+np.asarray(a)-np.asarray(ank)
            leg=blend(thigh,shin,fade((y-135)/14));leg=blend(leg,foot,fade((y-155)/12));legs.append(leg)
        leg=blend(legs[0],legs[1],fade((x-96)/8))
        return blend(body,leg,fade((y-111)/13))
    xs=list(range(0,201,8));ys=list(range(0,181,6));canvas=Image.new('RGBA',(200,180))
    for y0,y1 in zip(ys,ys[1:]):
        for x0,x1 in zip(xs,xs[1:]):
            for src in [[(x0,y0),(x1,y0),(x1,y1)],[(x0,y0),(x1,y1),(x0,y1)]]:
                dst=np.array([warp(*p) for p in src]);lo=np.floor(dst.min(axis=0)).astype(int);hi=np.ceil(dst.max(axis=0)).astype(int)+1
                w,h=hi-lo
                if w<=0 or h<=0:continue
                matrix=np.column_stack((dst,np.ones(3)))
                if abs(np.linalg.det(matrix))<.01:continue
                coeff=np.linalg.solve(matrix,np.array(src))
                affine=(coeff[0,0],coeff[1,0],coeff[2,0]+lo[0]*coeff[0,0]+lo[1]*coeff[1,0],coeff[0,1],coeff[1,1],coeff[2,1]+lo[0]*coeff[0,1]+lo[1]*coeff[1,1])
                patch=source.transform((int(w),int(h)),Image.Transform.AFFINE,affine,Image.Resampling.NEAREST)
                mask=Image.new('L',patch.size);ImageDraw.Draw(mask).polygon([tuple(p-lo) for p in dst],fill=255)
                patch.putalpha(ImageChops.multiply(patch.getchannel('A'),mask));canvas.alpha_composite(patch,tuple(lo))
    return canvas

def build():
    meta=json.loads(META.read_text());qa={'art_source':'existing','route':'local continuous raster mesh / inverse kinematics','new_art_generation':False,'frames':{},'warnings':[]}
    review=[]
    for name in ['ugo','cesarini','matteo','mario','michele_base']:
        inf=meta['fighters'][name]; f=inf['animations']['idle']['frames'][0]
        x,y,w,h=f['region'];source=Image.open(ROOT/'godot'/inf['texture'].removeprefix('res://')).convert('RGBA').crop((x,y,x+w,y+h))
        facing=-1 if name in ['matteo','mario'] else 1
        frames=[mesh_frame(source,i/N,facing) for i in range(N)]
        atlas=Image.new('RGBA',(800,720))
        for i,im in enumerate(frames):atlas.paste(im,((i%4)*200,(i//4)*180))
        dst=ROOT/'godot/assets/battle'/f'{name}-footwork.png';atlas.save(dst)
        inf['locomotion_texture']='res://assets/battle/'+dst.name
        inf['animations']['run']={'frames':[{'region':[(i%4)*200,(i//4)*180,200,180],'offset':[-100,-170]} for i in range(N)],'fps':20,'loop':True,'stride':88,'texture':inf['locomotion_texture']}
        qa['frames'][name]={'count':N,'canvas':[200,180],'stride':88,'source':inf['texture'],'source_animation':'idle','source_frame':0,'root':[100,170],'alpha_partial_pixels':sum(sum(1 for a in im.getchannel('A').get_flattened_data() if a not in (0,255)) for im in frames),'border_touches':sum(1 for im in frames if im.getbbox() and (im.getbbox()[0]==0 or im.getbbox()[1]==0 or im.getbbox()[2]==200 or im.getbbox()[3]==180))}
        strip=Image.new('RGB',(800,205),'#7c9590');d=ImageDraw.Draw(strip);d.text((10,3),name,fill='white')
        for j,i in enumerate([0,4,8,12]):strip.paste(frames[i],(j*200,20),frames[i])
        review.append(strip)
        frames[0].save(OUT/'review'/f'{name}.gif',save_all=True,append_images=frames[1:],duration=50,loop=0,disposal=2)
    sheet=Image.new('RGB',(800,len(review)*205))
    for i,row in enumerate(review):sheet.paste(row,(0,i*205))
    sheet.save(OUT/'review'/'contact.png');(OUT/'qa.json').write_text(json.dumps(qa,indent=2)+'\n')
    META.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(qa))

if __name__=='__main__':build()
