"""Record tool receipts; never submits or retries remote jobs."""
from pathlib import Path
import argparse
import json

ROOT=Path(__file__).resolve().parents[2]
ART=ROOT/'art/ugo-cesarini/higgsfield'
def record(name,job_id,status,model,index,url=None,file=None):
    path=ART/'jobs.json'
    data=json.loads(path.read_text(encoding='utf-8'))
    job=next((j for j in data['jobs'] if j.get('id')==job_id),None)
    if job is None:
        job={'name':name,'index':index,'model':model,'id':job_id,'use_unlim':True}
        data['jobs'].append(job)
    job['status']=status
    if url:job['result_url']=url
    if file:job['file']=file
    data['approval']={'new_masters':'approved_in_chat_with_glasses_and_new_photo_for_ugo','animations':'authorized_all_including_passive_fx'}
    data['final_master_jobs']={'ugo':'517e257f-2749-40b2-9f7b-4a76972d9324','cesarini':'abbe32fa-59cc-4503-b936-0fbbe87bc29d'}
    data['uploads'].update({'ugo_user_photo':'aa6f2baa-fe3a-46b0-af42-5cfee21fcf1f','ugo_animation_master':'5e3a98d1-7d1e-4bd8-b55d-cbe6aaafdd24','cesarini_animation_master':'7e2aa973-b062-49b3-b0c5-90c3f46f0475'})
    terminal=['completed','failed','canceled','nsfw','ip_detected','submission_failed']
    data['active_jobs']=[j['id'] for j in data['jobs'] if j.get('id') and j['status'] not in terminal]
    data['unlimited_policy']={'model':'seedance_2_5','resolution':'720p','bitrate_mode':'high','use_unlim':True,'no_credit_fallback':True,'note':'1080p price quote0 was not eligibility validation; actual submission rejected without a job. models_get confirms480p/720p only.'}
    path.write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'name':name,'id':job_id,'status':status,'active_jobs':len(data['active_jobs'])}))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('name');p.add_argument('id');p.add_argument('status');p.add_argument('--model',default='seedance_2_5');p.add_argument('--index',type=int,default=0);p.add_argument('--url');p.add_argument('--file');a=p.parse_args()
    record(a.name,a.id,a.status,a.model,a.index,a.url,a.file)
