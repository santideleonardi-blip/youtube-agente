"""empaca /tmp/dump/<lugar>.json (run.py) en blender/sets/<lugar>.npz; las láminas de las casas van a town_*.jpg (compartidas por la calle y la plaza)"""
import json,sys,os,io,re,base64,numpy as np
from PIL import Image
n=sys.argv[1]; R=json.load(open(f'/tmp/dump/{n}.json')); d=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','blender','sets')
TOWN=n in('street','square'); FOL={'#d2feac','#e3ffba','#ffffba','#ffffe7'}
arr={};meta=[]
for r in R:
    nt=len(r['P'])//9
    if r['key']=='hillReal' or r['col']=='#b8a898' or (TOWN and r['key']=='' and r['col'] in FOL and nt<450): continue   # árboles y lomas: los hace Blender
    i=len(meta); P=np.array(r['P'],np.float32).reshape(-1,3)
    U=np.array(r['U'],np.float32).reshape(-1,2); a=np.concatenate([P,U],1); u,inv=np.unique(a,axis=0,return_inverse=True)
    arr[f'v{i}']=u.astype(np.float32); arr[f'f{i}']=inv.reshape(-1).astype(np.uint32)
    key=r['key'] or ('leafBush' if r['col'] in FOL else 'ironDarkHoop'); im=''
    if r['img'] and 'WinGlass' not in key and key!='chim':
        raw=base64.b64decode(r['img'].split(',')[1])
        if TOWN:
            im='town_'+re.sub(r'[^A-Za-z0-9_]','-',key.replace('99999999999999',''))+'.jpg'; p=f'{d}/{im}'
            if not os.path.exists(p):
                q=Image.open(io.BytesIO(raw)).convert('RGB'); q.save(p,quality=84)
        else: im=f'{n}_{key}.png'; open(f'{d}/{im}','wb').write(raw)
    meta.append({'key':key,'col':r['col'],'img':im})
arr['meta']=np.array(json.dumps(meta)); np.savez_compressed(f'{d}/{n}.npz',**arr)
