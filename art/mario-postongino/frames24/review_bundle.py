"""Create an animated review and preserve every published numeric warning verbatim."""
from pathlib import Path
import hashlib
import json

from PIL import Image, ImageDraw
import numpy as np

ART = Path(__file__).resolve().parent
ACTIONS = ['idle', 'attack', 'skill', 'hit', 'defeat']
LABELS = ['Guardia - ciclo', 'Attacco - singolo', 'Difesa - singola', 'Reazione - singola', 'Sconfitta - finale']


def load_frames():
    return [[Image.open(ART / f'runtime/frames/{a*24+i:03d}.png').convert('RGBA')
             for i in range(24)] for a in range(5)]


def reviews(frames):
    preview = []
    for tick in range(36):
        canvas = Image.new('RGB', (1200, 850), '#17212d')
        draw = ImageDraw.Draw(canvas)
        for index, action in enumerate(ACTIONS):
            x, y = index % 3 * 400, index // 3 * 410
            light = index % 2 == 1
            bg, fg = ('#e9edf2', '#17212d') if light else ('#17212d', '#eef3f7')
            draw.rectangle((x, y, x+399, y+409), fill=bg)
            draw.text((x+16, y+12), LABELS[index], fill=fg)
            frame = frames[index][tick % 24 if action == 'idle' else min(tick, 23)]
            large = frame.resize((400, 360), Image.Resampling.NEAREST)
            canvas.paste(large, (x, y+30), large)
        draw.text((818, 424), 'Confronto a dimensione di gioco', fill='#eef3f7')
        for pos, frame in [(810, frames[0][0]), (1005, Image.open(ART.parents[2] /
                'art/matteo-iazzetta/frames24/matteo-runtime/frames/000.png').convert('RGBA'))]:
            canvas.paste(frame, (pos, 500), frame)
        draw.text((850, 700), 'Mario                Matteo', fill='#eef3f7')
        draw.text((18, 831), 'Anteprima rallentata; i singoli gesti vengono ripetuti solo per la revisione.', fill='#bcc8d4')
        preview.append(canvas)
    palette = preview[12].quantize(colors=256, dither=Image.Dither.NONE)
    encoded = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in preview]
    encoded[0].save(ART / 'mario-preview.gif', save_all=True, append_images=encoded[1:],
                    duration=80, loop=0, disposal=2, optimize=False)
    phases = Image.new('RGB', (1200, 1050), '#17212d')
    draw = ImageDraw.Draw(phases)
    for a, action in enumerate(ACTIONS):
        draw.text((12, a*210+6), LABELS[a], fill='white')
        for col, index in enumerate([0, 5, 10, 13, 18, 23]):
            x, y = col*200, a*210+25
            bg = '#e9edf2' if col % 2 else '#17212d'
            draw.rectangle((x,y,x+199,y+179),fill=bg)
            frame=frames[a][index]
            phases.paste(frame, (x,y), frame)
    phases.save(ART / 'phases-review.png')


def quality(frames):
    published = []
    def envelopes(node, path, cursor=''):
        if isinstance(node, dict):
            for check in node.get('checks', []):
                if isinstance(check, dict) and check.get('status') in ['warn', 'fail']:
                    published.append({'file': str(path.relative_to(ART)), 'envelope': cursor,
                                      **check})
            for key, value in node.items():
                if key != 'checks':
                    envelopes(value, path, cursor+'/'+key)
        elif isinstance(node, list):
            for index, value in enumerate(node):
                envelopes(value, path, cursor+'/'+str(index))
    for path in sorted(ART.rglob('*.json')):
        if path.name not in ['qa-summary.json', 'warnings.json', 'commands.json']:
            envelopes(json.loads(path.read_text()), path)
    (ART / 'warnings.json').write_text(json.dumps(published, indent=2)+'\n')
    report = ['# Mario — WARN/FAIL quantitativi pubblicati', '',
              'Ogni record è riportato senza ridurre valori, soglie o elenchi di frame. Non equivale ad approvazione artistica.', '']
    for item in published:
        report += ['## '+item['file']+' — '+item['id']+' ('+item['status']+')',
                   '', '```json', json.dumps(item, indent=2), '```', '']
    (ART / 'WARNINGS.md').write_text('\n'.join(report))
    palette=json.loads((ART/'palette/palette.json').read_text())['colors']
    allowed={tuple(bytes.fromhex(c['hex'][1:])) for c in palette}
    checks={}
    for a, action in enumerate(ACTIONS):
        arrays=[np.array(frame) for frame in frames[a]]
        assert all(frame.size==(200,180) and frame.getbbox() for frame in frames[a])
        assert all(set(np.unique(arr[:,:,3])).issubset({0,255}) for arr in arrays)
        assert all(not np.any(arr[[0,-1],:,3]) and not np.any(arr[:,[0,-1],3]) for arr in arrays)
        assert all(set(map(tuple,np.unique(arr[arr[:,:,3]>0,:3],axis=0)))<=allowed for arr in arrays)
        assert np.array_equal(arrays[0], np.array(frames[0][0]))
        if action in ['attack','skill','hit']:
            assert np.array_equal(arrays[-1], arrays[0])
        checks[action]={'frames':24,'unique_images':len({hashlib.sha256(a.tobytes()).hexdigest() for a in arrays}),
                        'first_bbox':frames[a][0].getbbox(), 'last_bbox':frames[a][-1].getbbox(),
                        'alpha_binary':True,'edge_contacts':0,'off_palette_colors':0,
                        'scale':json.loads((ART/f'{action}-pixel/finish.json').read_text())['scale']}
    assert len({v['scale'] for v in checks.values()})==1
    engine=json.loads((ART/'engine/engine-export.json').read_text())
    assert engine['qa']['status']=='pass'
    qa={'status':'needs-user-visual-review','actions':checks,'total_frames':120,
        'anchor':[100,170],'canvas':[200,180],'body_rest_height':128,'palette_colors':len(palette),
        'technical_checks':'pass','engine_roundtrip':engine['qa']['status'],
        'published_warning_count':sum(x['status']=='warn' for x in published),
        'published_failure_count':sum(x['status']=='fail' for x in published),
        'all_published_findings':'warnings.json','game_integration':False,
        'limitations':['no game-runtime or physical-device verification',
                       'pixel reduction is moderate because source poses are already small',
                       'near-duplicate poses, head/torso variation and seam findings require visual review']}
    (ART/'qa-summary.json').write_text(json.dumps(qa,indent=2)+'\n')
    provenance={'approved_master':'../master/master.json','user_approved':'2026-11-06',
        'pipeline':'project SPRITE-STANDARD raster route; no video or external paid API',
        'sources':[{'action':a,'file':f'raw/mario-{a}.png',
            'sha256':hashlib.sha256((ART/f'raw/mario-{a}.png').read_bytes()).hexdigest(),
            'size':Image.open(ART/f'raw/mario-{a}.png').size,'prompt':f'prompts/mario-{a}.txt',
            'route':'host-image_gen','art_source':'host_image','model':None,'estimateUsd':None,
            'references':['../master/master.png','guides/mario.png']} for a in ACTIONS]}
    (ART/'provenance.json').write_text(json.dumps(provenance,indent=2)+'\n')
    print(json.dumps(qa))


if __name__=='__main__':
    frames=load_frames()
    reviews(frames)
    quality(frames)
