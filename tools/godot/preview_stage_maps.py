#!/usr/bin/env python3
"""Review generated plates with existing sprites at the live renderer's scale."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "art/stage-maps"
OUT = BASE / "preview"
SIZES = [(1280,720),(844,390),(704,238),(316,240)]
FONT = ROOT / "godot/assets/battle/fonts/Anton-Regular.ttf"


def main():
    OUT.mkdir(exist_ok=True)
    catalog = json.loads((ROOT / "lib/data/battle-maps.json").read_text())
    fighters = json.loads((ROOT / "godot/assets/battle/manifest.json").read_text())["fighters"]
    frames = {}
    for key in ["ugo","cesarini","matteo"]:
        info = fighters[key]
        frame = info["animations"]["idle"]["frames"][0]["region"]
        atlas = Image.open(ROOT / "godot" / info["texture"].removeprefix("res://")).convert("RGBA")
        x,y,w,h = frame
        frames[key] = atlas.crop((x,y,x+w,y+h))
    entries, checks = [], []
    for zone in catalog["zones"]:
        for variant in ["normal","boss"]:
            asset = zone.get(variant)
            if not asset:
                continue
            plate = Image.open(ROOT / "public" / asset["src"].lstrip("/")).convert("RGBA")
            ident = asset["id"]
            entries.append({"id":ident,"title":zone["title"],"variant":variant,"src":"../../../public"+asset["src"]})
            for w,h in SIZES:
                factor = max(w/640,h/360)
                dw,dh = 640*factor,360*factor
                ground = min(h*.90,dh*.87)
                bg = plate.resize((round(dw),round(dh)),Image.Resampling.NEAREST)
                image = Image.new("RGBA",(w,h),(11,20,35,255))
                image.alpha_composite(bg,(round((w-dw)/2),round(ground-dh*.87)))
                scale = min(230,h*.55)/128
                for key,root in [("cesarini",w*.25-36*scale),("ugo",w*.25+36*scale),("matteo",w*.75)]:
                    actor = frames[key].resize((round(200*scale),round(180*scale)),Image.Resampling.NEAREST)
                    x,y = round(root-100*scale),round(ground-170*scale)
                    box = actor.getbbox()
                    visible = [x+box[0],y+box[1],x+box[2],y+box[3]]
                    inside = visible[0]>=0 and visible[1]>=0 and visible[2]<=w and visible[3]<=h
                    checks.append({"map":ident,"viewport":[w,h],"actor":key,"visibleBox":visible,"inside":inside,"foot":[root,ground],"bodyHeight":128*scale})
                    image.alpha_composite(actor,(x,y))
                image.convert("RGB").save(OUT/f"{ident}-{w}x{h}.png")
    # All eleven scenes together; originals remain separate full-resolution files.
    contact = Image.new("RGB",(1000,6*308),(15,23,32))
    draw = ImageDraw.Draw(contact)
    for index,zone in enumerate(catalog["zones"]):
        for col,variant in enumerate(["normal","boss"]):
            asset = zone.get(variant)
            x,y = 12+col*500,8+index*308
            draw.text((x,y),zone["title"]+" · "+("Boss" if variant=="boss" else "Normale"),fill="#efe9db",font=ImageFont.truetype(str(FONT),17))
            if asset:
                thumb=Image.open(ROOT/"public"/asset["src"].lstrip("/")).resize((476,268),Image.Resampling.NEAREST)
                contact.paste(thumb,(x,y+28))
            else:
                draw.text((x+12,y+110),"Nessun boss nell'arena di prova",fill="#aab9c4",font_size=17)
    contact.save(OUT/"all-stages.png")
    for w,h in SIZES:
        row=round(h/w*480)+28
        sheet=Image.new("RGB",(1000,row*6),(13,23,31));pen=ImageDraw.Draw(sheet)
        for n,entry in enumerate(entries):
            x,y=8+(n%2)*500,8+(n//2)*row
            pen.text((x,y),entry["id"],fill="white",font_size=15)
            pic=Image.open(OUT/f"{entry['id']}-{w}x{h}.png").resize((480,round(h/w*480)),Image.Resampling.NEAREST)
            sheet.paste(pic,(x,y+22))
        sheet.save(OUT/f"cast-{w}x{h}.png")
    # Native QA layouts and overlays, grouped without omitting any output image.
    for entry in entries:
        ident=entry["id"]
        qa=BASE/"qa/stages"/ident
        if ident=="citta-boss":qa=BASE/"qa/stages-final"/ident
        files=[qa/"stage-overlay.png"]+sorted(qa.glob("layout-*.png"))
        sheet=Image.new("RGB",(1000,3*334),(15,23,32));pen=ImageDraw.Draw(sheet)
        for n,path in enumerate(files):
            pic=Image.open(path).convert("RGB");pic.thumbnail((484,302),Image.Resampling.NEAREST)
            x,y=8+(n%2)*500,8+(n//2)*334
            pen.text((x,y),path.name,fill="white",font_size=14);sheet.paste(pic,(x,y+22))
        sheet.save(OUT/f"{ident}-skill-review.png")
    write = lambda path,data: path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
    write(OUT/"compositions.json",{"method":"live source-size cover, ground=min(viewH*.90,displayedH*.87), actor=min(230,viewH*.55), duo offsets36; nearest, placement rounded to physical pixels","checks":checks,"allInside":all(c["inside"] for c in checks)})
    cards="".join('<article><h2>'+e["title"]+' · '+('Boss' if e['variant']=='boss' else 'Normale')+'</h2><img class="scene" data-id="'+e['id']+'" src="'+e['id']+'-844x390.png" alt="'+e['title']+' '+e['variant']+' con i tre sprite approvati"><a href="'+e['src']+'">Fondale senza attori</a></article>' for e in entries)
    html='''<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Undici mappe · revisione</title><style>
body{margin:0;background:#0e1721;color:#eee9df;font:16px/1.5 system-ui}header{padding:24px;max-width:1000px;margin:auto}h1{margin:0 0 8px;font-size:30px}h2{font-size:18px;margin:0 0 12px}p{color:#c1cfce}button{font:inherit;padding:9px 16px;background:#243c46;color:#fff;border:1px solid #83afa4;border-radius:6px;cursor:pointer;margin:4px}main{max-width:1280px;margin:auto;padding:16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}article{background:#19252e;padding:16px;border:1px solid #526c70;border-radius:10px;overflow:auto}.scene{display:block;max-width:100%;height:auto;image-rendering:pixelated;background:#101820}a{color:#d9bc77;display:inline-block;margin-top:10px}@media(max-width:800px){main{grid-template-columns:1fr}}</style>
<header><h1>Sei ambientazioni, cinque boss</h1><p>Fondali generati con generate2dmap + image_gen. Cast rappresentativo: Ugo, Cesarini e Matteo. Le altre zone non hanno ancora i nuovi sprite nemici. Questa galleria non legge né scrive salvataggi.</p><p id="format">Formato 844×390 · scala del renderer reale</p>'''+''.join(f'<button onclick="size({w},{h})">{w}×{h}</button>' for w,h in SIZES)+'''<button onclick="actors()">Mostra / nascondi attori</button><p>Stato artistico: needs-visual-review. Nessun video ambientale; il dominio conserva lo scenario casinò esistente.</p></header><main>'''+cards+'''</main><script>
let width=844,height=390,show=true;const entries='''+json.dumps(entries,ensure_ascii=False)+''';function refresh(){for(const im of document.querySelectorAll('.scene'))im.src=show?im.dataset.id+'-'+width+'x'+height+'.png':entries.find(e=>e.id===im.dataset.id).src;document.querySelector('#format').textContent='Formato '+width+'×'+height+' · '+(show?'con attori':'solo fondale')}function size(w,h){width=w;height=h;refresh()}function actors(){show=!show;refresh()}
</script></html>'''
    (OUT/"index.html").write_text(html)
    print(f"Composed {len(entries)} maps × {len(SIZES)} viewports; {len(checks)} actor bounds; allInside={all(c['inside'] for c in checks)}")


if __name__=="__main__":main()
