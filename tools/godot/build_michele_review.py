"""Local review videos from the actual packaged frames; no generated new poses."""
from pathlib import Path
from fractions import Fraction
import json
import av
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
ART=ROOT/'art/michele-castaldo/higgsfield'
ASSETS=ROOT/'godot/assets/battle/michele-original'
LABELS={'idle':'Idle','attack':'Attacco','hit':'Colpo subito','defeat':'Sconfitta',
        'run':'Corsa','kamehameha':'Il Terzo','founder':'Fondatore','transformation':'Risveglio'}

def main():
    bundle=json.loads((ASSETS/'manifest.json').read_text())
    if not bundle['complete']: raise ValueError('Review requires the complete final set')
    target=ART/'review'; target.mkdir(exist_ok=True)
    background=Image.open(ROOT/'godot/design/assets/forest-illustrated.png').convert('RGB').resize((896,504),Image.Resampling.LANCZOS)
    clips=[]
    actions=dict(bundle['fighters']['base']['animations'])
    actions.pop('skill',None)
    actions['powered-attack']=bundle['fighters']['powered']['animations']['attack']
    for key,action in actions.items():
        atlas=Image.open(ASSETS/Path(action['texture']).name).convert('RGBA')
        file=key+'.mp4'
        with av.open(str(target/file),'w') as output:
            stream=output.add_stream('libx264',rate=Fraction(str(action['fps'])))
            stream.width=896;stream.height=504;stream.pix_fmt='yuv420p'
            stream.options={'crf':'18','preset':'fast'}
            for frame in action['frames']:
                x,y,w,h=frame['region'];pose=atlas.crop((x,y,x+w,y+h))
                image=background.convert('RGBA')
                for center,height in [(320,360),(740,128)]:
                    factor=height/394
                    body=pose.resize((round(512*factor),round(512*factor)),Image.Resampling.LANCZOS)
                    image.alpha_composite(body,(round(center-256*factor),round(455-465.92*factor)))
                video_frame=av.VideoFrame.from_image(image.convert('RGB'))
                for packet in stream.encode(video_frame):output.mux(packet)
            for packet in stream.encode():output.mux(packet)
        label='Attacco a distanza — Risveglio' if key=='powered-attack' else LABELS[key]
        clips.append(f'<article><h2>{label}</h2><video controls loop muted playsinline preload="metadata" src="{file}"></video></article>')
    native=''.join(f'<a href="../native-review/{p.name}"><img loading="lazy" src="../native-review/{p.name}" alt="{p.stem}"></a>' for p in sorted((ART/'native-review').glob('desktop-*.png')))
    live=''.join(f'<a href="../live-review/{p.name}"><img loading="lazy" src="../live-review/{p.name}" alt="{p.stem}"></a>' for p in sorted((ART/'live-review').glob('*.png')))
    html='''<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Michele — animazioni originali</title><style>body{margin:0;padding:32px;background:#101f2c;color:#f6eed6;font:17px system-ui;max-width:1500px;margin:auto}h1{font-size:40px}p{max-width:900px;line-height:1.6;color:#bdd0ce}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:24px}article{background:#172e36;padding:18px;border-radius:16px}video,img{width:100%;border-radius:8px}h2{font-size:22px}a{color:#7ee7df}small{color:#bdd0ce}</style><h1>Michele Castaldo</h1><p>Design originale illustrato. Nove clip del corpo Seedance 2.5, generate con Unlimited, integrate nel renderer Godot. Qui le animazioni pulite alla scala di dettaglio e di gioco; più sotto le catture native con effetti e forma Risveglio.</p><div class="grid">'''+''.join(clips)+'''</div><p>Risveglio riusa idle, corsa, colpo subito, sconfitta e gesti passivi con un materiale luminoso. Trasformazione e attacco a distanza hanno clip dedicate. Gli effetti separati sono tre GIF native già generate prima della conferma di Seedance 2.5 come modello esclusivo futuro.</p><p><a href="../../../../public/audio/michele-risveglio.m4a">Audio originale del Risveglio · 5 secondi</a> · <a href="../README.md">Provenienza e verifiche</a></p><h2>Renderer Godot — dettaglio e scala di gioco</h2><div class="grid">'''+native+'''</div><h2>Combattimento reale — snapshot del gioco</h2><div class="grid">'''+live+'''</div><p>Regole delle passive, timer e salvataggi invariati. Fondatore usa un breve cedimento e recupero del corpo; il gesto generato è volutamente sobrio. Revisione locale: nessuna pubblicazione online.</p></html>'''
    html=html.replace('volutamente sobrio','sobrio')
    html=html.replace('<h2>Combattimento reale — snapshot del gioco</h2>', '<h2>Prova nel browser</h2><p><a href="../web-review/passives-review.jpg">Il Terzo, Fondatore, Risveglio e attacco potenziato</a> · <a href="../web-review/powered-contact-detail.png">Impatto potenziato esatto</a> · <a href="../web-review/mobile-idle.png">Schermo compatto</a></p><h2>Combattimento reale — snapshot del gioco</h2>')
    (target/'index.html').write_text(html,encoding='utf-8')
    print('Review ready: '+str(target/'index.html'))

if __name__=='__main__':main()
