"""Append generated Il terzo drawings, preserving the approved base animation rows."""
from pathlib import Path
import hashlib
import json
import shutil
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'art/michele-castaldo/il-terzo'


def write(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')


def preview():
    background = Image.open(ROOT/'godot/assets/battle/maps/citta-normal.png').convert('RGBA').resize((800,450))
    matteo = Image.open(ROOT/'art/matteo-iazzetta/frames24/matteo-idle-pixel/frames/00.png').convert('RGBA')
    images, durations = [], []
    scale = 1.75
    def paste(scene, im, position, factor=(scale,scale)):
        scene.alpha_composite(im.resize((max(1,round(im.width*factor[0])),max(1,round(im.height*factor[1]))),Image.Resampling.NEAREST),(round(position[0]),round(position[1])))
    for slow in [1,3]:
        for form in ['base','ss3']:
            for i in range(24):
                scene = background.copy()
                body = Image.open(ART/f'{form}-runtime/{i:02d}.png').convert('RGBA')
                paste(scene,matteo,(600-100*scale,360-170*scale))
                paste(scene,body,(200-100*scale,360-170*scale))
                if 2 <= i < 21:
                    fx=Image.open(ART/f'beam-pixel/frames/{i:02d}.png').convert('RGBA')
                    release=max(0,min(1,(i-10)/2));release=release*release*(3-2*release)
                    x=200+(-18+56*release)*scale;y=360+(-57-29*release)*scale
                    if i<11:
                        paste(scene,fx,(x-94*scale,y-88*scale))
                    else:
                        cap=fx.crop((0,0,125,180));shaft=fx.crop((125,0,226,180))
                        paste(scene,cap,(x-94*scale,y-88*scale))
                        paste(scene,shaft,(x+31*scale,y-88*scale),((600-x-31*scale)/101,scale))
                label=f'Michele {form} - Il terzo / Kamehameha - '+('rallentato x3' if slow==3 else 'tempo del gioco (350ms)')
                ImageDraw.Draw(scene).text((16,16),label,fill='white',stroke_width=1,stroke_fill='black')
                images.append(scene.convert('RGB'))
                duration=(round((i+1)*35*slow/24)-round(i*35*slow/24))*10
                durations.append(duration+(500 if i==23 else 0))
    swatches=Image.new('RGB',(800,900))
    swatches.paste(images[13],(0,0));swatches.paste(images[37],(0,450))
    palette=swatches.quantize(colors=256)
    indexed=[im.quantize(palette=palette,dither=Image.Dither.NONE) for im in images]
    indexed[0].save(ART/'preview.gif',save_all=True,append_images=indexed[1:],duration=durations,loop=0,disposal=1,optimize=True)


def package():
    path = ROOT / 'godot/assets/battle/manifest.json'
    manifest = json.loads(path.read_text())
    checks = []
    for form, rows in [('base', 6), ('ss3', 5)]:
        info = manifest['fighters'][f'michele_{form}']
        atlas_path = ROOT / info['texture'].replace('res://', 'godot/')
        original = Image.open(atlas_path).convert('RGBA')
        atlas = Image.new('RGBA', (1200, (rows+1)*720))
        atlas.paste(original.crop((0, 0, 1200, rows*720)))
        frames = []
        output = ART / f'{form}-runtime'
        output.mkdir(exist_ok=True)
        finish = json.loads((ART / f'{form}-pixel/finish.json').read_text())
        assert finish['scale'] == 0.8758169934640523
        for i in range(24):
            source = ART / f'{form}-pixel/frames/{i:02d}.png'
            if i in [0, 23]:
                source = ROOT / f'art/michele-castaldo/frames24/{form}-idle-pixel/frames/00.png'
            im = Image.open(source).convert('RGBA')
            assert im.size == (200, 180) and set(im.getchannel('A').tobytes()) <= {0, 255}
            bbox = im.getbbox()
            assert bbox and bbox[0] > 0 and bbox[1] > 0 and bbox[2] < 200 and bbox[3] < 180
            x, y = i % 6 * 200, rows*720 + i // 6 * 180
            atlas.paste(im, (x, y))
            shutil.copyfile(source, output / f'{i:02d}.png')
            frames.append({'region':[x,y,200,180], 'offset':[-100,-170]})
        atlas.save(atlas_path)
        info['animations']['kamehameha'] = {'frames':frames, 'fps':24/0.35, 'loop':False}
        checks.append({'form':form,'frames':24,'scale':finish['scale'],'canvas':[200,180],'root':[100,170],'edgeTouch':False,'binaryAlpha':True,'guardFrames':[0,23],'sha256':hashlib.sha256(atlas_path.read_bytes()).hexdigest()})
        write(output / 'clips-input.json', {'schema':'generate2dsprite.animation_clips.v2','frames':[f'{i:02d}.png' for i in range(24)],'anchor_px':[100,170],'body_height_px':128,'pixel_art':True,'sampling':'nearest','art_source':'host_image','clips':{'kamehameha':{'frames':list(range(24)),'duration_ms':[round((i+1)*350/24)-round(i*350/24) for i in range(24)],'loop_policy':'oneshot','keys':{'wind_start':3,'strike':11,'recover':18}}},'states':{'passive':'kamehameha'}})
    atlas = Image.new('RGBA', (1800,720))
    regions = []
    for i in range(24):
        im = Image.open(ART / f'beam-pixel/frames/{i:02d}.png').convert('RGBA')
        assert im.size == (300,180)
        bbox = im.getbbox()
        assert not bbox or (bbox[0]>0 and bbox[1]>0 and bbox[2]<300 and bbox[3]<180)
        x,y = i%6*300,i//6*180
        atlas.paste(im,(x,y));regions.append({'region':[x,y,300,180]})
    atlas_path = ROOT / 'godot/assets/battle/michele-kamehameha-24f.png'
    atlas.save(atlas_path)
    # Measured beam origin/axis and tip on the finished frame12. Shared throughout playback.
    manifest['effects']['kamehameha'] = {'texture':'res://assets/battle/'+atlas_path.name,'frames':regions,'origin':[94,88],'beam_length':132,'source_route':'host-image_gen','frame_count':24}
    write(path,manifest)
    write(ART/'runtime-qa.json',{'status':'pass','checks':checks,'fxFrames':24,'fxCanvas':[300,180],'note':'Geometry only. Visual approval and numerical art findings are separate.'})
    findings=[]
    for p in sorted(ART.rglob('*.json')):
        if p.name in ['qa-findings.json','provenance.json','doctor.json']:continue
        def collect(node,location=''):
            if isinstance(node,dict):
                if node.get('status') in ['warn','fail'] and ('id' in node or 'check' in node):
                    findings.append({'file':str(p.relative_to(ROOT)),'location':location,'check':node})
                if node.get('severity') in ['warning','error'] and 'code' in node:
                    findings.append({'file':str(p.relative_to(ROOT)),'location':location,'check':node})
                for key,value in node.items():collect(value,location+'/'+key)
            elif isinstance(node,list):
                for i,value in enumerate(node):collect(value,location+'/'+str(i))
        collect(json.loads(p.read_text()))
    write(ART/'qa-findings.json',findings)
    write(ART/'provenance.json',{'art_source':'host_image','route':'host-image_gen','model':None,'estimateUsd':None,'sources':[{'file':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted(ART.glob('*-source.png'))],'acceptedMasters':'../base-master and ../ss3-master (already approved)','boundaries':'Frames0 and23 are byte-identical approved idle guards; no new drawings claimed for these two boundaries.','status':'needs-visual-review'})
    preview()
    print('Il terzo packaged: 48 body positions +24FX; previous animation rows preserved.')


if __name__ == '__main__':
    package()
