import json,sys,os,base64,numpy as np
n=sys.argv[1]; R=json.load(open(f'/tmp/dump/{n}.json')); d='/home/claude/youtube-agente/stickrider/blender/sets'
arr={};meta=[]
for i,r in enumerate(R):
    P=np.array(r['P'],np.float32).reshape(-1,3)
    # vertices únicos (posición+uv) para achicar
    U=np.array(r['U'],np.float32).reshape(-1,2); a=np.concatenate([P,U],1); u,inv=np.unique(a,axis=0,return_inverse=True)
    arr[f'v{i}']=u.astype(np.float32); arr[f'f{i}']=inv.reshape(-1).astype(np.uint32)
    im=''
    if r['img']:
        im=f'{n}_{r["key"]}.png'; open(f'{d}/{im}','wb').write(base64.b64decode(r['img'].split(',')[1]))
    meta.append({'key':r['key'],'col':r['col'],'img':im})
arr['meta']=np.array(json.dumps(meta)); np.savez_compressed(f'{d}/{n}.npz',**arr)
