"""Targeted retakes after real motion review; keep original sources and receipts."""
from pathlib import Path
import json,shutil
ROOT=Path(__file__).resolve().parents[2];ART=ROOT/'art/ugo-cesarini/higgsfield'
if __name__=='__main__':
    path=ART/'production-requests.json';data=json.loads(path.read_text());requests=data['requests']
    archive=ART/'production-requests-v1.json'
    if not archive.exists():shutil.copyfile(path,archive)
    motions={
    'activate':'One empty-hand activation: rotate the LOWER open palm upward at waist height with a small wrist flick, knowing grin and raised eyebrow, then return to the exact starting guard. Upper fist stays relaxed. No joined-finger gestures or props.',
    'attack':'One sharp straight rear-fist punch toward screen-right:0-.7s hip/shoulder anticipation,.7-1.3s extend the fist,1.3-1.6s clear contact pose,1.6-3s retract,3-4s exact starting guard. Brief fierce clenched-teeth effort, then confident small smile. Both boots planted, no second strike.',
    'hit':'ONE small upper-torso flinch, shoulders recoil for half a second and immediately recover. Boots remain planted and knees NEVER bend below the starting guard. By2seconds return to the EXACT starting pose and hold it until4seconds. Brief pained brow and clenched jaw. No kneeling, crouching, fall, step or travel.',
    'failure':'One disappointed reaction: grin disappears, eyebrows pinch, shoulders sag slightly and LOWER palm turns outward, then regain the exact starting guard. One reaction only, no repeated gestures, no fall or step.',
    'success':'One confident success reaction: grin broadens clearly, chin lifts and the LOWER hand briefly tightens into a fist near the hip, then regain the exact starting guard. Boots planted, no hop or dance.'}
    for r in requests:
        if 109<=r['index']<=115:
            action=r['name'].removeprefix('ugo-')
            if action in motions:
                common=r['params']['prompt'].split('Preserve the exact input identity',1)[1]
                r['params']['prompt']=motions[action]+' Preserve the exact input identity'+common
    registry_path=ART/'jobs.json';registry=json.loads(registry_path.read_text())
    for index,name,motion,reason in [
      (122,'cesarini-attack','ONE OPEN-PALM HEEL STRIKE toward screen-right. Both hands remain OPEN with all fingers naturally extended and separated; NEVER make a fist. Draw the lead palm close to the chest, drive the heel of that OPEN palm horizontally right, hold contact for a brief instant, then retract to EXACT starting low guard by3seconds and hold until4seconds. Focused clenched jaw. No punching, no closed hand, no extra strike, no step or travel.','First result closed the hand instead of a palm-heel strike.'),
      (123,'cesarini-hit','ONE SMALL standing upper-torso flinch, then IMMEDIATELY return to the exact starting low open-palm guard.0-.7s unchanged guard,.7-1.2s shoulders recoil and eyes briefly wince,1.2-2s recover,2-4s HOLD exact starting guard. Both boots stay planted; knees NEVER bend lower than input. No kneeling, crouching, lowering onto a knee, fall, travel, repeated reactions or costume changes.','First result lowered into a sustained kneel instead of recovering guard.')]:
        if not any(r['index']==index for r in requests):
            old=next(r for r in requests if r['name']==name)
            common=old['params']['prompt'].split('Preserve the exact input identity',1)[1]
            params={**old['params'],'prompt':motion+' Preserve the exact input identity'+common}
            new={'index':index,'name':name,'loop':False,'params':params,'retake_reason':reason};requests.append(new)
            (ART/'requests'/(name+'-retake.json')).write_text(json.dumps(new,indent=2)+'\n')
        for job in registry['jobs']:
            if job['name']==name and job.get('status')=='completed' and job['index'] in [103,106]:
                first=name+'-first.mp4';shutil.copyfile(ART/job['file'],ART/first)
                shutil.copyfile(ART/'processed'/name/'qa.json',ART/'processed'/name/'qa-first.json')
                job.update({'name':name+'-first','file':first,'art_review':'rejected: '+reason})
    path.write_text(json.dumps(data,indent=2)+'\n');registry_path.write_text(json.dumps(registry,indent=2)+'\n')
    print('Prepared actor-specific prompts and two targeted Unlimited retakes; originals preserved.')
