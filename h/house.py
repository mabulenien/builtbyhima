import bpy,bmesh,math,sys,os,json
import numpy as np
from mathutils import Vector,Matrix
R=os.path.dirname(os.path.abspath(__file__))+'/'
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;FPS=24;END=90
S.render.fps=FPS;S.frame_start=0;S.frame_end=END*FPS-1
C=bpy.data.collections
def srgb(h):
    c=[int(h[i:i+2],16)/255 for i in(0,2,4)];return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)+(1,)
LIME='C8F53C';ORG='FF7A1E'
# ---------- keys
def F(t):return t*FPS
def key(o,path,ks,interp='BEZIER',idx=-1):
    """ks: [(t,value)]"""
    for t,v in ks:
        if idx>=0:
            a=getattr(o,path);a[idx]=v;o.keyframe_insert(path,index=idx,frame=F(t))
        else:
            if '["' in path:pass
            setattr(o,path,v);o.keyframe_insert(path,frame=F(t))
    fix(o,interp)
def curves(idb):
    a=idb.animation_data
    if not a or not a.action:return []
    act=a.action
    if hasattr(act,'fcurves') and not hasattr(act,'layers'):return act.fcurves
    return [f for l in act.layers for s in l.strips for b in s.channelbags for f in b.fcurves]
def fix(o,interp):
    for f in curves(o.id_data):
        for k in f.keyframe_points:
            if k.interpolation=='BEZIER' and interp!='BEZIER' and f.data_path.endswith(LAST[0]):k.interpolation=interp
LAST=['']
def K(o,path,ks,interp='BEZIER',idx=-1):
    LAST[0]=path;key(o,path,ks,interp,idx)
def show(o,ranges):
    """visible only inside the ranges"""
    os_=[o]+list(o.children_recursive)
    for q in os_:
        q.hide_render=True;q.keyframe_insert('hide_render',frame=-1)
        for a,b in ranges:
            q.hide_render=False;q.keyframe_insert('hide_render',frame=round(F(a)));q.hide_render=True;q.keyframe_insert('hide_render',frame=round(F(b)))
        for f in curves(q):
            if f.data_path=='hide_render':
                for k in f.keyframe_points:k.interpolation='CONSTANT'
# ---------- materials
MC={}
def mat(name,col='808080',rough=.5,metal=0,emit=0,ecol=None,img=None,trans=0,coat=0,alpha=False,bump=0,bscale=40,ior=1.45,noise=0,nscale=3):
    k=name
    if k in MC:return MC[k]
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=srgb(col);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['IOR'].default_value=ior
    b.inputs['Transmission Weight'].default_value=trans;b.inputs['Coat Weight'].default_value=coat
    if img:
        t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(R+'tex/'+img+'.png',check_existing=True);t.extension='EXTEND'
        if emit:
            l.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Base Color'].default_value=(0,0,0,1)
        else:l.new(t.outputs[0],b.inputs['Base Color'])
        if alpha:l.new(t.outputs[1],b.inputs['Alpha'])
    elif emit:b.inputs['Emission Color'].default_value=srgb(ecol or col)
    b.inputs['Emission Strength'].default_value=emit
    if bump or noise:
        tc=n.new('ShaderNodeTexCoord')
        if bump:
            q=n.new('ShaderNodeTexNoise');q.inputs['Scale'].default_value=bscale;q.inputs['Detail'].default_value=6;l.new(tc.outputs['Object'],q.inputs['Vector']);u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.02;l.new(q.outputs[0],u.inputs['Height']);l.new(u.outputs[0],b.inputs['Normal'])
        if noise:
            q=n.new('ShaderNodeTexNoise');q.inputs['Scale'].default_value=nscale;q.inputs['Detail'].default_value=8;l.new(tc.outputs['Object'],q.inputs['Vector']);r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=.3;r.inputs[2].default_value=.7;r.inputs[3].default_value=1-noise;r.inputs[4].default_value=1+noise;l.new(q.outputs[0],r.inputs[0]);v=n.new('ShaderNodeVectorMath');v.operation='SCALE';v.inputs[0].default_value=srgb(col)[:3];l.new(r.outputs[0],v.inputs['Scale']);l.new(v.outputs[0],b.inputs['Base Color'])
    MC[k]=m;return m
def wood(name,c1,c2,scale=1,axis=0,rough=.42):
    if name in MC:return MC[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];tc=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping')
    s=[9*scale]*3;s[axis]=.7*scale;mp.inputs['Scale'].default_value=s;l.new(tc.outputs['Object'],mp.inputs[0]);q=n.new('ShaderNodeTexNoise');q.inputs['Scale'].default_value=1.2;q.inputs['Detail'].default_value=9;q.inputs['Distortion'].default_value=1.1;l.new(mp.outputs[0],q.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.32;r.color_ramp.elements[1].position=.68;r.color_ramp.elements[0].color=srgb(c1);r.color_ramp.elements[1].color=srgb(c2);l.new(q.outputs[0],r.inputs[0]);l.new(r.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=rough
    u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=.12;u.inputs['Distance'].default_value=.01/scale;l.new(q.outputs[0],u.inputs['Height']);l.new(u.outputs[0],b.inputs['Normal']);MC[name]=m;return m
def eks(m,ks,interp='BEZIER'):
    i=m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
    for t,v in ks:i.default_value=v;i.keyframe_insert('default_value',frame=F(t))
# ---------- shapes
def link(o,p=None):
    S.collection.objects.link(o)
    if p:o.parent=p
    return o
def box(name,c,s,m,bev=.01,p=None,seg=3):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    if bev:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(s)*.45),segments=seg,affect='EDGES',profile=.5)
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);o.location=c;me.materials.append(m)
    if bev:
        for f in me.polygons:f.use_smooth=True
        o.modifiers.new('n','WEIGHTED_NORMAL')
    return link(o,p)
def lathe(name,c,prof,m,p=None,seg=64,smooth=True):
    v=[];f=[]
    for r,z in prof:
        for i in range(seg):a=2*math.pi*i/seg;v.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(seg):f.append((j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i))
    f.append(tuple(range(seg))[::-1]);f.append(tuple((len(prof)-1)*seg+i for i in range(seg)))
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.materials.append(m)
    for q in me.polygons:q.use_smooth=smooth and len(q.vertices)==4
    o=bpy.data.objects.new(name,me);o.location=c;return link(o,p)
def cyl(name,c,r,h,m,p=None,seg=48,b=.01):return lathe(name,c,[(r-b,-h/2),(r,-h/2+b),(r,h/2-b),(r-b,h/2)],m,p,seg)
def tube(name,pts,r,m,p=None,cyc=False,smooth=False):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=5;cu.resolution_u=12;s=cu.splines.new('POLY' if not smooth else 'NURBS');s.points.add(len(pts)-1)
    for q,x in zip(s.points,pts):q.co=(*x,1)
    s.use_cyclic_u=cyc
    if smooth:s.order_u=3;s.use_endpoint_u=True
    cu.materials.append(m);return link(bpy.data.objects.new(name,cu),p)
def ring(name,c,r,w,m,p=None,axis='Y',a0=0,a1=360,seg=128):
    pts=[]
    for i in range(seg+1):
        a=math.radians(a0+(a1-a0)*i/seg);x,z=r*math.sin(a),r*math.cos(a);pts.append((x,0,z) if axis=='Y' else (x,-z,0))
    full=abs(a1-a0)==360;o=tube(name,pts[:-1] if full else pts,w,m,p,full);o.location=c;o.data.use_fill_caps=True;return o
def pic(name,c,w,h,m,p=None,rot=(math.pi/2,0,0),circ=False):
    if circ:
        n=96;v=[(w/2*math.cos(2*math.pi*i/n),h/2*math.sin(2*math.pi*i/n),0) for i in range(n)];f=[tuple(range(n))];uv=[(.5+.5*circ*math.cos(2*math.pi*i/n),.5+.5*circ*math.sin(2*math.pi*i/n)) for i in range(n)]
    else:v=[(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)];f=[(0,1,2,3)];uv=[(0,0),(1,0),(1,1),(0,1)]
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);u=me.uv_layers.new()
    for i,q in enumerate(uv):u.data[i].uv=q
    me.materials.append(m);o=bpy.data.objects.new(name,me);o.location=c;o.rotation_euler=rot;return link(o,p)
FONT={k:bpy.data.fonts.load((R+'fonts/' if os.path.isdir(R+'fonts') else '/root/promo/fonts/')+k+'.ttf') for k in('osw','osw6','inter700')}
def text(name,s,c,size,m,p=None,font='osw6',ext=.01,al='CENTER',rot=(math.pi/2,0,0)):
    cu=bpy.data.curves.new(name,'FONT');cu.body=s;cu.font=FONT[font];cu.size=size;cu.extrude=ext;cu.bevel_depth=.002;cu.align_x=al;cu.align_y='CENTER';cu.materials.append(m);o=bpy.data.objects.new(name,cu);o.location=c;o.rotation_euler=rot;return link(o,p)
def empty(name,c=(0,0,0),p=None):
    o=bpy.data.objects.new(name,None);o.location=c;return link(o,p)
def area(name,c,size,e,col='FFFFFF',tgt=None,rot=None,sy=None,p=None,spread=None):
    d=bpy.data.lights.new(name,'AREA');d.energy=e;d.color=srgb(col)[:3];d.size=size
    if sy:d.shape='RECTANGLE';d.size_y=sy
    if spread:d.spread=spread
    o=bpy.data.objects.new(name,d);o.location=c
    if tgt is not None:o.rotation_euler=(Vector(tgt)-Vector(c)).to_track_quat('-Z','Y').to_euler()
    if rot:o.rotation_euler=rot
    o.visible_camera=False
    return link(o,p)
# ---------- the man
B=np.load(R+'c/body.npz');NV=len(B['col']);BC=B['col']/255.
def bodymats():
    if 'skin' in MC:return [MC['skin'],MC['cloth'],MC['plain']]
    out=[]
    for nm,im in(('skin','shade'),('cloth','clothShade'),('plain',None)):
        m=bpy.data.materials.new(nm);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];b.inputs['Roughness'].default_value=.55 if nm!='cloth' else .8
        a=n.new('ShaderNodeAttribute');a.attribute_name='Col';src=a.outputs[0]
        if im:
            t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(R+'c/'+im+'.jpg');t.image.colorspace_settings.name='Non-Color';x=n.new('ShaderNodeMath');x.operation='POWER';x.inputs[1].default_value=1.6;l.new(t.outputs[0],x.inputs[0]);v=n.new('ShaderNodeVectorMath');v.operation='SCALE';l.new(src,v.inputs[0]);l.new(x.outputs[0],v.inputs['Scale']);src=v.outputs[0]
        l.new(src,b.inputs['Base Color'])
        if nm!='cloth':b.inputs['Subsurface Weight'].default_value=0
        MC[nm]=m;out.append(m)
    return out
def man(name,clip,fig=False,col=None):
    P=np.load(R+f'c/{clip}{"" if fig else "0"}.npy');me=bpy.data.meshes.new(name);t=B['t'];me.vertices.add(NV);me.vertices.foreach_set('co',P.ravel());me.loops.add(t.size);me.loops.foreach_set('vertex_index',t.ravel());me.polygons.add(len(t));me.polygons.foreach_set('loop_start',np.arange(len(t))*3)
    me.update(calc_edges=True);me.validate();uv=B['uv'];u=me.uv_layers.new(name='UV');q=uv[:,:2].copy();q[:,1]=1-q[:,1];u.data.foreach_set('uv',q.ravel().astype('f4'))
    a=me.attributes.new('Col','FLOAT_COLOR','POINT');c=np.ones((NV,4),'f4');c[:,:3]=BC if col is None else col;a.data.foreach_set('color',c.ravel())
    for m in bodymats():me.materials.append(m)
    z=uv[::3,2];me.polygons.foreach_set('material_index',np.where(z>.5,0,np.where(z<-.5,1,2)).astype('i4'));me.polygons.foreach_set('use_smooth',np.ones(len(t),bool));o=bpy.data.objects.new(name,me);link(o)
    if not fig:
        m=o.modifiers.new('mc','MESH_CACHE');m.cache_format='MDD';m.filepath='//c/'+clip+'.mdd' if 0 else R+'c/'+clip+'.mdd';m.time_mode='FRAME';m.play_mode='CUSTOM';m.interpolation='LINEAR';m.forward_axis='POS_Y';m.up_axis='POS_Z'
    return o
def play(o,ks):
    m=o.modifiers['mc']
    for t,v,i in ks:m.eval_frame=v;m.keyframe_insert('eval_frame',frame=F(t))
    d={round(F(t),3):i for t,v,i in ks}
    for f in curves(o):
        if 'eval_frame' in f.data_path:
            for k in f.keyframe_points:k.interpolation=d.get(round(k.co[0],3),'LINEAR')
def equip(clip,scale=1,touch=False):
    E=json.load(open(f'{R}cache/{clip}.json'));out=[]
    def mk(nm,v,i,M=None):
        v=v.reshape(-1,3).astype('f8')
        if M is not None:
            M=np.array(M).reshape(4,4).T;v=v@M[:3,:3].T+M[:3,3]
        v=np.stack([v[:,0],-v[:,2],v[:,1]],1);me=bpy.data.meshes.new(clip+nm);me.from_pydata(v.tolist(),[],i.reshape(-1,3).tolist());n=nm.lower();hv=any(k in n for k in('stack','plate','pad','foot'));tc=any(k in n for k in('barbell','dumbbell','kettle','handle')) or n=='barbell'
        me.materials.append(mat('eq_touch','F2601E',.35) if tc else mat('eq_heavy','2A2D30',.55) if hv else mat('eq_frame','6C7179',.35,.7));o=bpy.data.objects.new(clip+nm,me);link(o);out.append(o);return o
    for k,e in enumerate(E['list']):
        mk(e['name'],np.fromfile(f'{R}cache/{clip}.eq{k}.v','f4'),np.fromfile(f'{R}cache/{clip}.eq{k}.i','u4'),e['mats'][0])
    for k,e in enumerate(E['sk']):
        d=np.fromfile(f'{R}cache/{clip}.sk{k}.f32','f4').reshape(-1,e['v'],3);o=mk(e['name'],d[0],np.fromfile(f'{R}cache/{clip}.sk{k}.i','u4'));o['frames']=len(d)
        if len(d)>1:o['tr']=[[float(x) for x in (d[f].mean(0)-d[0].mean(0))] for f in range(len(d))]
    return out
exec(open(R+'film.py').read())
