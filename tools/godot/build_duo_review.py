"""Review actual packaged frames, source provenance and native renderer captures."""
from pathlib import Path
from fractions import Fraction
import json
import hashlib
import av
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[2]
ART=ROOT/'art/ugo-cesarini/higgsfield'
ASSETS=ROOT/'godot/assets/battle/ugo-cesarini-original'
LABELS={'idle':'Idle','run':'Corsa','attack':'Attacco','hit':'Colpo subito','defeat':'Sconfitta','activate':'Attivazione','success':'Successo','failure':'Delusione'}
def main():
    bundle=json.loads((ASSETS/'manifest.json').read_text())
    if not bundle['complete']:raise ValueError('Final complete bundle required')
    target=ART/'review';target.mkdir(exist_ok=True)
    background=Image.open(ROOT/'godot/design/assets/forest-illustrated.png').convert('RGB').resize((896,504),Image.Resampling.LANCZOS)
    clips=[];qa=[]
    for actor,info in bundle['fighters'].items():
        for action,meta in info['animations'].items():
            if action in ['domain','skill']:continue
            name=actor+'-'+action;atlas=Image.open(ASSETS/(name+'.png')).convert('RGBA')
            with av.open(str(target/(name+'.mp4')),'w') as output:
                stream=output.add_stream('libx264',rate=Fraction(str(meta['fps'])));stream.width=896;stream.height=504;stream.pix_fmt='yuv420p';stream.options={'crf':'18','preset':'fast'}
                for frame in meta['frames']:
                    x,y,w,h=frame['region'];pose=atlas.crop((x,y,x+w,y+h));image=background.convert('RGBA')
                    for center,height in [(320,340),(740,128)]:
                        scale=height/394;body=pose.resize((round(512*scale),round(512*scale)),Image.Resampling.LANCZOS)
                        image.alpha_composite(body,(round(center-256*scale),round(455-465.92*scale)))
                    for packet in stream.encode(av.VideoFrame.from_image(image.convert('RGB'))):output.mux(packet)
                for packet in stream.encode():output.mux(packet)
            clips.append(f'<article><h2>{actor.title()} · {LABELS[action]}</h2><video controls loop muted playsinline preload="metadata" src="{name}.mp4"></video><p><a href="../{name}.mp4">Sorgente Seedance2.5</a> · <a href="../processed/{name}/contact-sheet.jpg">Fotogrammi</a></p></article>')
    effects=[]
    for name,info in bundle['effects'].items():
        atlas=Image.open(ASSETS/(name+'.png')).convert('RGBA')
        with av.open(str(target/(name+'.mp4')),'w') as output:
            stream=output.add_stream('libx264',rate=12);stream.width=512;stream.height=512;stream.pix_fmt='yuv420p';stream.options={'crf':'18','preset':'fast'}
            for frame in info['frames']:
                x,y,w,h=frame['region'];image=Image.new('RGBA',(512,512),'#101b28');image.alpha_composite(atlas.crop((x,y,x+w,y+h)))
                for packet in stream.encode(av.VideoFrame.from_image(image.convert('RGB'))):output.mux(packet)
            for packet in stream.encode():output.mux(packet)
        effects.append(f'<article><h2>{name}</h2><video controls loop muted playsinline preload="metadata" src="{name}.mp4"></video><p><a href="../{name}.mp4">Sorgente Seedance2.5</a></p></article>')
    registry=json.loads((ART/'jobs.json').read_text())
    for name in bundle['required']:
        job=next(j for j in reversed(registry['jobs']) if j['name']==name and j['status']=='completed')
        report=json.loads((ART/'processed'/name/'qa.json').read_text());actual=hashlib.sha256((ART/job['file']).read_bytes()).hexdigest()
        qa.append({'name':name,'source_hash_matches':actual==report['sha256'],'frame_count':report['frame_count'],'edge_touch_frames':report['edge_touch_frames']})
    (target/'final-qa.json').write_text(json.dumps(qa,indent=2)+'\n')
    native=''.join(f'<a href="../live-review/{p.name}"><img loading="lazy" src="../live-review/{p.name}" alt="{p.stem}"></a>' for p in sorted((ART/'live-review').glob('*.png')))
    html='''<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ugo e Cesarini — animazioni originali</title><style>body{background:#101b28;color:#f4ead8;font:17px/1.6 system-ui;max-width:1500px;margin:auto;padding:28px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:22px}article{background:#1b2c3b;padding:16px;border-radius:14px}video,img{width:100%;border-radius:8px}h2{font-size:21px}a{color:#a8dfec}p{max-width:100ch}</style><h1>Ugo e Cesarini · Circuito della Fortuna</h1><p>Design originali illustrati: Ugo con il volto della foto e occhiali neri, Cesarini con guardia distinta. Sedici clip corpo e sei effetti separati Seedance2.5, esclusivamente Unlimited. Riuso esplicito dei movimenti tra le varie passive; nessuna nuova skill selezionabile.</p><h2>Corpi · dettaglio e scala di gioco</h2><div class="grid">'''+''.join(clips)+'''</div><h2>Aura ed effetti delle passive</h2><div class="grid">'''+''.join(effects)+'''</div><h2>Renderer Godot · desktop e mobile</h2><div class="grid">'''+native+'''</div><p><a href="../README.md">Provenienza, verifiche e limiti</a> · <a href="final-qa.json">QA dei sorgenti</a> · <a href="../jobs.json">Registro generazioni</a></p><p>Revisione locale. Regole, probabilità, tempi dei turni e salvataggi invariati. Nessuna pubblicazione online.</p></html>'''
    (target/'index.html').write_text(html,encoding='utf-8')
    print(json.dumps({'body_clips':len(clips),'fx_clips':len(effects),'native_captures':len(list((ART/'live-review').glob('*.png'))),'hashes_match':all(r['source_hash_matches'] for r in qa)}))
if __name__=='__main__':main()
