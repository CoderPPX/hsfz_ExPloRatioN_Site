"""Bake filtered diffuse visibility and luminaire falloff in Unity world axes."""
from pathlib import Path
import sys,time,json,math
base=Path(__file__).resolve().parent
sys.path.insert(0,str(base/'rtLib'))
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.ndimage import gaussian_filter
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
start=time.time()
def log(*args): print(round(time.time()-start,1),*args,flush=True)
def data():
    doc=json.loads((base/'world.json').read_text(encoding='utf-8'))
    raw=np.memmap(base/'world.bin',mode='r',dtype='u1')
    at=0
    meshes=[]
    for m in doc['meshes']:
        n,k=m['n'],m['k']
        v=np.frombuffer(raw,dtype='f4',offset=at,count=n*3).reshape(-1,3)
        col=np.frombuffer(raw,dtype='u1',offset=at+24*n,count=n*4).reshape(-1,4)
        at+=36*n
        ix=np.frombuffer(raw,dtype='i4',offset=at,count=k).reshape(-1,3)
        at+=4*k
        meshes.append((v,ix,col))
    assert at==raw.size
    xf=[]
    for g in doc['list']:
        tx=np.eye(4,dtype='f4')
        tx[:3,3]=np.array(g['p'])*[1,1,-1]
        tx[:3,:3]=Rotation.from_quat(np.array(g['q'])*[-1,-1,1,1]).as_matrix()*np.array(g['s'])
        if g['parent']>=0:tx=xf[g['parent']]@tx
        xf.append(tx)
        if g['mesh']<0:continue
        mat=doc['record'][g['material']]
        if mat['trans'] or mat['cut']>0 or mat['name'] in ['glass','人物 · 校服','water','silk'] or '棋艺社' in g['name']:continue
        v,ix,c=meshes[g['mesh']]
        p=np.ascontiguousarray(v@tx[:3,:3].T+tx[:3,3],dtype='f4')
        yield mat['name'],p,ix,c

nx,ny,nz=440,52,300
lo=np.array([-120,0,-111],np.float32)
spacing=np.array([.7,.5,.7],np.float32)
scene=EmbreeScene()
geo=[];sources=np.zeros((nz,ny,nx),dtype='f4');lights=0
for name,v,ix,col in data():
    if name=='light':
        bright=col[ix[:,0],1]>134
        t=v[ix[bright]]
        if t.size==0:continue
        cross=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
        area=abs(cross[:,1])*.5
        keep=(area>.001)&(area<.59)&(t.mean(1)[:,1]>1.5)
        t=t[keep];energy=area[keep];lights+=len(t)
        # Distribute each ceiling emitter over several quadrature points.
        for a,b in ((.19,.18),(.59,.2),(.18,.61)):
            p=(t[:,0]*a+t[:,1]*b+t[:,2]*(1-a-b)-lo)/spacing
            q=np.floor(p).astype('i')
            ok=np.all((q>=0)&(q<[nx,ny,nz]),axis=1)
            x,y,z=q[ok].T
            np.add.at(sources,(z,y,x),energy[ok]/3)
        continue
    if not len(ix):continue
    geo.append(TriangleMesh(scene,v.copy(),ix.copy()))
log('objects',len(geo),'luminaire facets',lights)
# One probe per cell centre. Distinguish the occlusion of a nearby wall from
# that of a distant roof, and integrate a separately filtered sky term.
field=np.zeros((nz,ny,nx),np.float32)
def points(a,b):
    g=np.indices((b-a,ny,nx),dtype='f4')
    g[0]+=a
    return np.ascontiguousarray((g[::-1].reshape(3,-1).T+.5)*spacing+lo)
nr=19
for a in range(0,nz,12):
    b=min(a+12,nz)
    p=points(a,b)
    accum=np.zeros(len(p),np.float32)
    ray=np.zeros_like(p)
    for j in range(nr):
        t=j*2.399963;u=(j+.5)/nr*1.4-.4
        h=math.sqrt(1-u*u)
        ray[:]=[h*math.cos(t),u,h*math.sin(t)]
        d=scene.run(p,ray,query='DISTANCE')
        d=np.minimum(80.,d)
        accum+=.48*d/(d+1.6)+.52*np.minimum(1,d*.042)
    field[a:b]=accum.reshape(b-a,ny,nx)/nr
    if not a%60:log('traced slab',a,float(field[a:b].mean()))
sun=gaussian_filter(field,(.69,.52,.69),mode='nearest')
# Downward fixture contribution, plus narrow emission close to the diffuser.
lamps=.75*gaussian_filter(sources,(.93,.68,.93))
for k in range(1,8):
    ds=.77+k*.42
    lamps[:,:-k,:]+=gaussian_filter(sources,(ds,.44,ds))[:,k:,:]*max(.14,1-.103*k)
lamp=1-np.exp(-lamps*12)
out=np.empty((nz,ny,nx,2),dtype='u1')
out[:,:,:,0]=np.rint(np.clip((sun-.09)*1.3,0,1)*255)
out[:,:,:,1]=np.rint(np.clip(lamp,0,1)*255)
dest=base/'ShipaiUnity/Assets/Resources/CampusIrradiance.bytes'
if '--check' not in sys.argv:out.tofile(dest)
log('baked',out.shape,'sky and fixtures',out.max((0,1,2)),out.mean((0,1,2)))
for pt in ([0,1,19],[0,1,0],[43,17,-20],[45,18,-20],[38,18,-20],[-84,14,43],[131,8,3],[111,2,84]):
    x,y,z=np.floor((pt-lo)/spacing).astype(int)
    print(pt,out[z,y,x])

