"""Prepare explicit authorized requests, never submit jobs."""
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[2]
ART=ROOT/'art/ugo-cesarini/higgsfield'
REFS={'ugo':'5e3a98d1-7d1e-4bd8-b55d-cbe6aaafdd24','cesarini':'7e2aa973-b062-49b3-b0c5-90c3f46f0475'}
if __name__=='__main__':
    plan=json.loads((ART/'animation-requests.json').read_text(encoding='utf-8'))
    plan['status']='approved_in_chat_including_all_animations_and_fx'
    plan['base_params']['resolution']='720p'
    plan['preflight']='Actual submission rejected1080p without a job; models_get Unlimited rows cover480p/720p. Only720p/high accepted, no credits fallback.'
    requests=[]
    # Keep the first accepted clip at index100; every following request is stable.
    bodies=sorted(plan['body_requests'],key=lambda r:(r['action']!='idle',r['actor']!='cesarini',r['action']))
    for index,request in enumerate(bodies,100):
        actor=request['actor'];action=request['action']
        params={**plan['base_params'],'prompt':request['prompt']+' '+plan['common_prompt'],'medias':[{'role':'start_image','value':REFS[actor]}]}
        if actor=='ugo':params['prompt']+=' Keep the black rectangular clear-lens prescription eyeglasses, low side-parted brown hair, fine moustache and small chin goatee identical in every frame. Eyes stay visible. No sunglasses, no missing glasses, no tall quiff.'
        if action=='idle':params['medias'].append({'role':'end_image','value':REFS[actor]})
        requests.append({'index':index,'name':request['name'],'loop':request['loop'],'params':params})
    fx={
      'fx-aura-amber':'One seamless gentle cycle of an original amber-gold segmented vertical elliptical arc with4small polygonal gold tokens orbiting along its path. Open clear center for an adult fighter, arc about70percent of canvas height, fine warm rim light. Restrained continuous motion, return to original arrangement.',
      'fx-aura-ice':'One seamless gentle cycle of an original ice-blue thin broken geometric vertical elliptical orbit,6rectangular notches and3small square ice-blue sparks drift along its path. Open clear center for an adult fighter, orbit70percent canvas height. Restrained continuous motion, return to original arrangement.',
      'fx-fortune-link':'One original paired-fortune activation: two thin amber and ice-blue ribbons curl from lower-left and lower-right into an interlocking horizontal double loop,6small square sparks gather, brief central ivory-gold glint, then gently disperse to empty background. Entire compact shape stays inside middle70percent of canvas.',
      'fx-impact':'One crisp original2D game impact: small central ivory star with asymmetric amber and ice-blue chiseled rays rapidly expands, two thin broken rings and few square sparks, quick bright contact glint then fully disperses. Keep it compact in central50percent of canvas, no beam or long tail.',
      'fx-regen':'One original recovery effect: small amber and ice-blue luminous segments rise gently from lower corners, assemble into a broken oval around a clear central void, soft ivory glint at the bottom, segments then settle and fade. Open center never fills, entire effect within middle70percent of canvas.',
      'fx-fracture':'One original failed-fortune effect: a thin segmented amber and ice-blue oval forms briefly, joints separate and small square pieces fall slowly toward the lower center, light fades fully to empty background. Restrained dejection rather than an explosion, all pieces within middle70percent of canvas.'}
    for index,(name,motion) in enumerate(fx.items(),116):
        params={**plan['base_params'],'mode':'t2v','prompt':motion+' Polished hand-drawn2D game VFX, clean flowing outlines and controlled cel shading, cyan/amber/ivory palette. Perfectly uniform flat static saturated magenta #FF00FF background. Locked square camera, fixed scale, generous empty margins on every side; no cropping, no people, hands, bodies, text, numbers, logos, props, photorealism, pixelation,3D, scenery, camera motion, cuts, black background or white background.'}
        requests.append({'index':index,'name':name,'loop':name.startswith('fx-aura'),'params':params})
    folder=ART/'requests';folder.mkdir(exist_ok=True)
    for request in requests:(folder/(request['name']+'.json')).write_text(json.dumps(request,indent=2)+'\n',encoding='utf-8')
    (ART/'production-requests.json').write_text(json.dumps({'approved':True,'requests':requests},indent=2)+'\n',encoding='utf-8')
    plan['body_requests']=[{**r,'start_image_upload':REFS[r['actor']],'status':'authorized_production_queue'} for r in plan['body_requests']]
    plan['fx_status']='Six Seedance2.5/Unlimited FX authorized and prepared separately.'
    (ART/'animation-requests.json').write_text(json.dumps(plan,indent=2)+'\n',encoding='utf-8')
    print(json.dumps([{'index':r['index'],'name':r['name']} for r in requests]))
