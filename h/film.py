# ================= THE HOUSE INSIDE YOUR PHONE =================
Z=[.30+2.74*i for i in range(5)];CH=2.58;D=4.2;XW=3.15
sin,cos,pi=math.sin,math.cos,math.pi
blk=mat('blk','0A0B0C',.45);dark=mat('dark','15181A',.6);stl=mat('stl','8C9196',.28,1);brass=mat('brass','C49A57',.25,1);lime=mat('lime',LIME,.4,0,9);orgm=mat('orgm',ORG,.35,0,3);wht=mat('wht','ECEAE4',.45);glass=mat('glass','FFFFFF',.02,0,0,None,None,1,ior=1.12)
conc=mat('conc','6E7174',.8,bump=.25,bscale=18,noise=.16,nscale=2.2);rub=mat('rub','1B1D1F',.75,bump=.15,bscale=160);oak=wood('oak','7A4E2B','B07A48',1,0);oakd=wood('oakd','3B2417','6A432A',1,0);marb=mat('marb','E9E5DD',.12,noise=.10,nscale=2.5,coat=.4)
# ---------- phone
bpy.ops.import_scene.gltf(filepath=(R+'iphone17pro.glb') if os.path.exists(R+'iphone17pro.glb') else '/root/promo/assets/iphone17pro.glb')
imp=[o for o in bpy.context.selected_objects];SC=95.3;M0=Matrix.Translation((0,0,7.15))@Matrix.Rotation(pi,4,'Z')@Matrix.Scale(SC,4)@Matrix.Translation((0,-.0037,0))
alu=mat('alu','C9CCD1',.26,1);RX,RZ=.0329,.0717
CR=.0088;CUT=[]
for sx in(1,-1):
    for sz in(1,-1):
        for k in range(7):
            a=k*pi/12;n=Vector((sx*cos(a),0,sz*sin(a)));CUT.append((Vector((sx*(RX-CR),0,sz*(RZ-CR)))+n*CR*cos(pi/24)/1.0,n))
def isin(c):return all((c-p).dot(n)<1e-7 for p,n in CUT)
core=[];rim=[]
for o in imp:
    if o.type!='MESH':continue
    bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);mn=o.data.materials[0].name
    if mn in('Glass','OLED','OLED_off'):bm.free();continue
    for v,n in CUT:bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=v,plane_no=n,dist=1e-7)
    a=[f for f in bm.faces if isin(f.calc_center_median())]
    bm2=bm.copy();bm2.faces.ensure_lookup_table();idx={f.index for f in a}
    bmesh.ops.delete(bm,geom=a,context='FACES');bmesh.ops.delete(bm2,geom=[f for f in bm2.faces if f.index not in idx],context='FACES')
    m=alu if 'Anodized' in mn else blk if mn in('Display_Frame','Glass_tint','Plastic_antena') else o.data.materials[0]
    for b_,L in((bm,rim),(bm2,core)):
        if len(b_.faces):
            b_.transform(M0)
            if L is core:bmesh.ops.delete(b_,geom=[f for f in b_.faces if f.calc_center_median().y<.35],context='FACES')
            me=bpy.data.meshes.new(o.name);b_.to_mesh(me);me.materials.append(m)
            for f in me.polygons:f.use_smooth=True
            q=bpy.data.objects.new('ph_'+o.name,me);link(q);L.append(q)
        b_.free()
for o in imp:bpy.data.objects.remove(o)
OPEN=(6.0,80.6)                     # the house is open between these seconds
for q in core:show(q,[(0,OPEN[0]),(OPEN[1]+1.3,END+1)])
# bezel sheet (black ring around the opening) and doors
sw,sh=2*RX*SC,2*RZ*SC;zc=7.15
bz=[]
for nm,c,s in(('bl',(-3.19,.05,zc),(.12,.08,11.9)),('br',(3.19,.05,zc),(.12,.08,11.9)),('bt',(0,.05,zc+6.88),(4.5,.08,.12)),('bb',(0,.05,zc-6.88),(4.5,.08,.12))):bz.append(box(nm,c,s,blk,0))
def screenmat(n,im,e):
    return mat(n,'000000',.08,0,e,None,im)
scs=[('splash','splash',[(0,END)]),('home','s_home',[]),('homel','s_home_light',[])]
def doorm(n,m,sd,y,h):
    r_=.86;w,t=sw/2,sh/2;P=[(w,-t),(w,t)]+[(r_-r_*sin(a*pi/24),t-r_+r_*cos(a*pi/24)) for a in range(13)]+[(r_-r_*cos(a*pi/24),-t+r_-r_*sin(a*pi/24)) for a in range(13)]
    me=bpy.data.meshes.new(n);me.from_pydata([(-sd*x,y,q) for x,q in P],[],[tuple(range(len(P)))] if sd<0 else [tuple(range(len(P)))[::-1]]);u=me.uv_layers.new()
    for l_ in me.loops:
        x,q=P[l_.vertex_index];u.data[l_.index].uv=(x/sw if sd<0 else 1-x/sw,q/sh+.5)
    me.materials.append(m);o=bpy.data.objects.new(n,me);return link(o,h)
for sd in(-1,1):
    h=empty('hinge%d'%sd,(sd*sw/2,.03,zc))
    K(h,'rotation_euler',[(0,0),(5.9,0),(7.6,-sd*math.radians(118)),(78.6,-sd*math.radians(118)),(80.9,0)],idx=2)
    for n,im,rg in(('spl','splash',[(1.0,20),(85.6,END+1)]),('hom','s_home',[(74,82.55)]),('hol','s_home_light',[(82.55,85.6)])):
        m=screenmat('sc_'+n,im,1.0);o=doorm('door_'+n,m,sd,0,h);show(o,rg)
    g=doorm('doorglass',blk,sd,.02,h);g.modifiers.new('s','SOLIDIFY').thickness=.03;show(g,[(0,20),(74,END+1)])
eks(MC['sc_spl'],[(0,0),(.5,0),(.62,1.6),(.70,.3),(.84,1.5),(3.0,1.5),(84,1.3),(END,1.3)]);eks(MC['sc_hom'],[(74,.9),(82,.9)]);MC['sc_hol'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1.15
isl=box('island',(0,-.0,zc+6.15),(1.55,.03,.42),blk,.2);isl.scale=(1,1,1);show(isl,[(OPEN[1]+.6,85.6)])
HOUSE=[(5.9,81.6)]
# ---------- shell
SH=[]
def H_(o):SH.append(o);return o
wallm=[conc,mat('w_k','C9B79C',.85,bump=.1,bscale=60),mat('w_b','26334F',.9,bump=.1,bscale=60),mat('w_m','C9CBCC',.7),mat('w_o','4A3527',.8,bump=.1,bscale=50)]
flm=[rub,wood('oakf','8A5D37','C1905C',1,1),mat('carp','1E2A44',.98,bump=.6,bscale=220),mat('flm','B9BBBC',.25),oakd]
for i,z in enumerate(Z):
    H_(box('fl%d'%i,(-.68,D/2+.1,z-.08),(4.96,D,.16),flm[i],0));H_(box('ce%d'%i,(-.68,D/2+.1,z+CH-.01),(4.96,D,.02),blk if i in(0,2) else wht,0))
    H_(box('edge%d'%i,(-.68,.11,z-.08),(4.96,.03,.05),mat('edge%d'%i,LIME,.4,0,4),0))
    H_(box('bw%d'%i,(-.68,D+.1,z+CH/2),(4.96,.1,2.74),wallm[i],0));H_(box('lw%d'%i,(-XW-.05,D/2+.1,z+CH/2),(.1,D,2.74),wallm[i],0))
H_(box('sidel',(XW+.05,D/2+.1,zc),(.1,D,13.8),dark,0));H_(box('shaftb',(2.5,2.5,zc),(1.4,.06,13.8),mat('shb','202427',.45,.6),0))
for x in(1.82,3.12):
    H_(box('rail',(x,2.3,zc),(.05,.08,13.7),stl,.01));H_(box('rail2',(x,.55,zc),(.035,.035,13.7),stl,.01))
for k in range(28):H_(box('rung',(2.5,2.44,.6+k*.5),(1.3,.03,.03),stl,0))
H_(box('basef',(0,D/2,.2),(6.3,D,.18),dark,0));H_(box('topf',(0,D/2,14.0),(6.3,D,.1),dark,0))
for o in SH:show(o,HOUSE)
def grp(*os_):
    for o in os_:show(o,HOUSE)
nums=['GYM','KITCHEN','SLEEP','MIRROR','HIMA'];ncol=['C8F53C','FFB45A','6DB6FF','FFFFFF','FF9A3C']
for i,z in enumerate(Z):
    m=mat('sign%d'%i,ncol[i],.4,0,3);a=text('n%d'%i,str(i+1),(-2.72,D-.0,z+2.13),.62,m,ext=.02);b=text('s%d'%i,nums[i],(-2.42,D-.0,z+2.10),.34,m,ext=.02,al='LEFT');grp(a,b)
    t0=[8.0,20.4,42.4,50.4,61.6][i];eks(m,[(0,0),(t0,0),(t0+.12,5),(t0+.2,1),(t0+.32,3.2),(END,3.2)])
def fl(o,ks):K(o.data,'energy',ks)
def on(o,e,a,b=None,back=76.0):fl(o,[(0,0),(a,0),(a+.6,e)]+([(b,e),(b+1,e*.25)] if b else [])+[(back,e*(.25 if b else 1)),(back+1.2,e),(END,e)])
# ================= 1 GYM
z=Z[0];tx,ty=-.7,2.0
gk=area('gk',(-.9,1.0,z+2.12),1.15,150,'FFF4E6',(-.7,2.1,z+.8));gr=area('gr',(-2.7,3.4,z+2.2),.8,120,'DFFF9A',(tx,ty,z+1));gf=area('gf',(1.2,.5,z+1.95),1.0,60,'BFD4FF',(tx,ty,z+1));[on(q,e,6.0,20.2) for q,e in((gk,150),(gr,120),(gf,60))]
tt=empty('tt',(tx,ty,z));a=cyl('disc',(0,0,.05),1.12,.10,mat('disc','23272A',.35,.6),tt,96);b=ring('dr',(0,0,.105),1.05,.012,lime,tt,'Z')
for k in range(36):box('tk',(1.0*sin(k*pi/18)*.93,1.0*cos(k*pi/18)*.93,.103),(.012,.06 if k%9 else .12,.008),wht if k%9 else lime,0,tt).rotation_euler=(0,0,-k*pi/18)
sq=man('mansq','squat');sq.parent=tt;sq.location=(0,0,.10);REP=2.0*1.35
play(sq,[(0,0,'LINEAR')]+[x for k in range(11) for x in((k*REP,0,'LINEAR'),(k*REP+REP-.001,48,'CONSTANT'))][1:])
eq=equip('squat');bb=eq[0];bb.parent=tt
tr=bb['tr'];
for k in range(11):
    for f in range(0,49,2):
        v=tr[min(f,len(tr)-1)];bb.location=(v[0],-v[2],v[1]+.10);bb.keyframe_insert('location',frame=F(k*REP+f/48*REP))
LAST[0]='location';fix(bb,'LINEAR')
K(tt,'rotation_euler',[(0,0),(9.3,math.radians(18)),(13.6,math.radians(-14)),(16.6,math.radians(-14-360)),(20,math.radians(-14-372)),(END,math.radians(-386))],idx=2)
show(tt,HOUSE)
for i in range(10):
    P=empty('fg',(-2.62+.62*(i%5) if i<5 else -2.62+.62*(i%5),3.78,z+(1.02 if i<5 else 1.60)));o=man('fig%d'%i,'fig%d'%i,True);dm=o.modifiers.new('d','DECIMATE');dm.ratio=.12
    q=[o]+equip('fig%d'%i);[setattr(k,'parent',P) for k in q];P.scale=(.235,)*3;P.rotation_euler=(0,0,math.radians([25,70,170,-20,35,65,20,60,75,15][i]));lb=lathe('pd',(0,0,-.06),[(1.0,-.06),(1.05,-.04),(1.05,.04),(1.0,.06)],blk,P,40);show(P,HOUSE)
for zz in(.955,1.535):
    grp(box('shelf',(-1.38,3.82,z+zz-.03),(3.3,.5,.04),oakd,.008),tube('sl',[(-3.0,3.59,z+zz-.055),(.27,3.59,z+zz-.055)],.008,lime))
fr=box('bfr',(1.02,3.98,z+1.42),(1.34,.08,.90),blk,.02);grp(fr)
for im,rg in(('b0',[(5.9,17.35)]),('b1',[(17.35,18.75)]),('b2',[(18.75,81.6)])):show(pic(im,(1.02,3.93,z+1.42),1.28,.823,mat('m_'+im,'000000',.3,0,1.35,None,im)),rg)
for i in range(4):   # dumbbells rack
    for k in(-1,1):grp(cyl('dbh',(.55+i*.30+k*.0,3.65+k*.10,z+.62),.075,.09,mat('eq_heavy'),None,24)) if 0 else None
grp(box('rk',(1.05,3.75,z+.52),(1.3,.36,.05),stl,.01),box('rk2',(1.05,3.75,z+.22),(1.3,.36,.05),stl,.01))
for zz in(.62,.32):
    for i in range(5):
        for k in(-1,1):
            q=cyl('db',(.55+i*.25,3.75+k*.13,z+zz),.07,.10,mat('eq_heavy'),None,20);q.rotation_euler=(pi/2,0,0);grp(q)
        q=cyl('dbg',(.55+i*.25,3.75,z+zz),.018,.2,stl,None,12);q.rotation_euler=(pi/2,0,0);grp(q)
# ================= 2 KITCHEN
z=Z[1];kk=area('kk',(-.4,1.35,z+2.28),1.2,120,'FFE9CF',(-.4,2.0,z+.9));kr=area('kr',(-2.8,3.2,z+2.2),.7,70,'FFC27A',(-.6,2.6,z+1.2));[on(q,e,19.3,31.2) for q,e in((kk,115),(kr,45))]
grp(box('isl',(-.55,1.75,z+.46),(4.3,.95,.92),oakd,.02),box('ctr',(-.55,1.72,z+.945),(4.5,1.1,.06),marb,.02),box('cab',(-.6,3.95,z+.45),(4.7,.55,.9),oak,.01),box('ctr2',(-.6,3.93,z+.92),(4.75,.62,.05),marb,.01))
for i in range(5):grp(box('cd',(-2.5+i*.95,3.665,z+.45),(.9,.02,.8),oakd,.01),tube('hd',[(-2.6+i*.95,3.63,z+.78),(-2.4+i*.95,3.63,z+.78)],.008,brass))
grp(box('sh',(-1.75,3.95,z+1.62),(2.1,.32,.04),oakd,.005))
for i in range(7):grp(lathe('jar',(-2.6+i*.28,3.95,z+1.64),[(.08,0),(.09,.01),(.09,.2),(.07,.22),(.07,.26)],[mat('jr1','C96F3B',.4),mat('jr2','E4D6B4',.4),mat('jr3','6D8B45',.4)][i%3],None,24))
for x in(-1.9,-.55,.8):grp(tube('cord',[(x,1.7,z+CH),(x,1.7,z+2.45)],.006,blk),lathe('shade',(x,1.7,z+2.26),[(.20,0),(.19,.02),(.10,.18),(.03,.23)],brass,None,48),lathe('bulb',(x,1.7,z+2.26),[(.01,0),(.05,.02),(.05,.06),(.02,.1)],mat('bulb','FFD9A0',.3,0,14),None,24))
def food(im,r,P):
    a=np.array(bpy.data.images.load(R+'tex/'+im+'.png',check_existing=True).pixels[:],'f4').reshape(768,768,4)[::6,::6,:3];mx=a.max(2);mn=a.min(2);q=((mx-mn)>.16)|(mx>.62);H=q.astype('f4')
    yy,xx=np.mgrid[-1:1:128j,-1:1:128j];H[(xx**2+yy**2)>.80]=0
    def bl(x,n):
        for _ in range(n):x=(x+np.roll(x,1,0)+np.roll(x,-1,0)+np.roll(x,1,1)+np.roll(x,-1,1))/5
        return x
    H=bl(H,14)**.8*.15+bl(H,2)*.03+(bl(mx,1)-bl(mx,6))*H*.16;H*=r;N=128;v=[];f=[];uv=[]
    for j in range(N):
        for i in range(N):
            u,w=i/(N-1)*2-1,j/(N-1)*2-1;v.append((u*r,w*r,float(H[j,i])+r*.13*max(0,(u*u+w*w)**.5-.72)));uv.append((.5+u*.5,.5+w*.5))
    for j in range(N-1):
        for i in range(N-1):
            u,w=(i+.5)/(N-1)*2-1,(j+.5)/(N-1)*2-1
            if u*u+w*w<.955:f.append((j*N+i,j*N+i+1,(j+1)*N+i+1,(j+1)*N+i))
    me=bpy.data.meshes.new('fd');me.from_pydata(v,[],f);U=me.uv_layers.new()
    for l_ in me.loops:U.data[l_.index].uv=uv[l_.vertex_index]
    me.materials.append(mat('f_'+im,'808080',.42,img=im,coat=.15))
    for q_ in me.polygons:q_.use_smooth=True
    o=bpy.data.objects.new('fd',me);o.location=(0,0,.012);return link(o,P)
def plate(P,im,r=.29):
    lathe('pl',(0,0,0),[(r*.62,0),(r*.7,.002),(r*.985,.012+r*.13*.25),(r*.99,.018+r*.13*.26),(r*.965,.013+r*.13*.25)],mat('pln','3A3C3E',.35),P,96);bpy.data.objects.remove(bpy.data.objects[-1]) if 0 else None;food(im,r,P)
names=['salmon','fattoush',None,'koshari','shakshuka']
pop=lambda o,t,s=1:K(o,'scale',[(0,(.001,)*3),(t,(.001,)*3),(t+.22,(s*1.12,)*3),(t+.38,(s,)*3)])
for i,n in enumerate(names):
    if not n:continue
    P=empty('P'+n,([-2.15,-1.42,0,.32,1.05][i],[1.62,1.86,0,1.86,1.60][i],z+.975));plate(P,n);pop(P,21.6+i*.16);show(P,HOUSE)
    if i==4:K(P,'location',[(26.4,P.location.copy()),(27.0,Vector((1.05,2.6,z+.975)))]);show(P,[(5.9,27.0)])
cx,cy=-.55,1.60
A=empty('Pk',(cx,cy,z+.975));plate(A,'kabsa',.40);pop(A,22.0);show(A,[(5.9,25.75)])
A2=empty('Pg',(cx,cy,z+.975));plate(A2,'grilled-chicken-meal',.40);show(A2,[(25.75,81.6)])
cl=empty('cloche',(cx,cy,z+.99));dome=mat('dome','D9DCE0',.08,1);lathe('dm',(0,0,0),[(.45,0),(.455,.012),(.44,.03),(.435,.10),(.40,.22),(.32,.33),(.20,.40),(.05,.43)],dome,cl,96);lathe('kn',(0,0,.43),[(.015,0),(.015,.03),(.035,.05),(.035,.07),(.01,.085)],dome,cl,32)
K(cl,'location',[(0,(cx,cy,z+2.4)),(24.7,(cx,cy,z+2.4)),(25.35,(cx,cy,z+.985)),(25.85,(cx,cy,z+.985)),(26.4,(cx,cy+.1,z+2.4))]);show(cl,[(24.6,26.6)])
mk=man('mank','kitchen');mk.location=(-.55,2.85,z);play(mk,[(0,0,'LINEAR'),(19.8,0,'LINEAR'),(30.2,83,'LINEAR')]);show(mk,[(19.0,30.35)])
pb=empty('pack',(1.0,1.55,z+.975));box('pk',(0,0,.44),(.62,.22,.88),mat('pkb','F1EFE9',.6),.012,pb);pic('lbl',(0,-.1125,.44),.60,.866,mat('m_label','808080',.6,img='label'),pb)
K(pb,'location',[(0,(1.0,1.55,z+3)),(27.0,(1.0,1.55,z+2.6)),(27.4,(1.0,1.55,z+.975))]);K(pb,'rotation_euler',[(27.0,math.radians(70)),(27.7,math.radians(-9))],idx=2);show(pb,[(27.0,81.6)])
sb=box('scan',(1.0,1.40,z+1.8),(.86,.02,.014),mat('scanm',LIME,.4,0,20),0);K(sb,'location',[(28.4,(1.0,1.40,z+1.83)),(29.25,(1.0,1.40,z+1.0))],'LINEAR');show(sb,[(28.4,29.27)])
for i,(x,zz) in enumerate([(.52,1.72),(1.46,1.68),(.52,1.26),(1.47,1.20)]):
    q=pic('nn%d'%i,(x,1.30,z+zz),.36,.208,mat('m_n%d'%i,'000000',.4,0,1.1,None,'n%d'%i,alpha=True));pop(q,28.75+i*.13);show(q,[(28.7,31.4)])
ca=empty('cal',(-.0,3.97,z+1.62));ring('cg',(0,0,0),.44,.03,mat('cgm','33302B',.5),ca);r_=ring('cr',(0,-.01,0),.44,.034,mat('lime2',LIME,.4,0,4),ca);r_.data.splines[0].use_cyclic_u=False
K(r_.data,'bevel_factor_end',[(0,.0),(21.6,.02),(23.6,.62),(25.8,.62),(26.3,.70),(28.9,.70),(29.4,.78)]);text('ct','1,015',(0,-.02,.03),.26,mat('wtx','FFFFFF',.4,0,2.2),ca,ext=.004);text('ct2','KCAL LEFT',(0,-.02,-.16),.085,mat('wtx'),ca,'osw',ext=.002);show(ca,HOUSE)
# ================= LIFT
cab=empty('cab',(2.47,0,Z[1]));LZ=[(0,Z[1]),(30.7,Z[1]),(31.55,Z[1]+1.32),(31.62,Z[1]+1.24),(41.0,Z[1]+1.24),(42.6,Z[2]),(49.4,Z[2]),(50.9,Z[3]),(60.2,Z[3]),(62.0,Z[4])]
K(cab,'location',LZ,idx=2)
box('cf',(0,1.42,-.04),(1.24,1.6,.08),stl,.02,cab);box('cc',(0,1.42,2.42),(1.24,1.6,.06),stl,.02,cab);box('cg1',(0,.64,.55),(1.24,.02,1.0),glass,0,cab)
for x in(-.6,.6):
    for y in(.64,2.2):box('cp',(x,y,1.2),(.035,.035,2.4),stl,.008,cab)
lt=mat('lift',LIME,.4,0,8);ring('lr',(0,1.42,2.385),.42,.018,lt,cab,'Z');eks(lt,[(0,8),(31.5,8),(31.58,0),(31.7,5),(31.76,0),(40.9,0),(41.05,9),(41.12,2),(41.3,9),(END,9)])
ll=area('ll',(0,1.3,2.3),.7,60,'EFFFC0',rot=(0,0,0),p=cab);fl(ll,[(0,0),(29.5,0),(30.0,75),(31.5,75),(31.58,2),(31.7,40),(31.76,1.5),(40.9,1.5),(41.05,80),(41.12,12),(41.3,75),(END,75)])
red=area('jam',(-.1,-1.0,2.0),1.2,0,'FF8A3C',rot=None,tgt=(0,1.6,1.1),p=cab);fl(red,[(0,0),(31.6,0),(32.4,34),(37.4,34),(38.6,60),(40.9,60),(41.6,0)])
wh=empty('whl',(.10,2.12,1.60),cab);pic('wd',(0,0,0),.94,.94,mat('m_wheel','000000',.35,0,.001,None,'wheel',alpha=True),wh,circ=.5);eks(MC['m_wheel'],[(0,0),(36.4,0),(37.2,.95),(END,.95)])
wr=cyl('wr',(.10,2.16,1.60),.50,.06,stl,cab,96);wr.rotation_euler=(pi/2,0,0);pt=lathe('ptr',(.10,2.05,2.11),[(.001,-.10),(.05,0),(.001,.02)],orgm,cab,24)
wg=ring('wg',(.10,2.09,1.60),.49,.010,mat('wgm',LIME,.4,0,0),cab);eks(MC['wgm'],[(0,0),(36.4,0),(37.2,1.3),(END,1.3)])
K(wh,'rotation_euler',[(0,math.radians(100)),(38.42,math.radians(100)),(40.95,math.radians(1440))],idx=1)
for f in curves(wh):
    if f.data_path=='rotation_euler':
        for k in f.keyframe_points:
            if abs(k.co[0]-F(38.42))<1:k.interpolation='CIRC';k.easing='EASE_OUT'
mw=man('manw','wheel');mw.parent=cab;mw.location=(-.24,1.36,0);mw.rotation_euler=(0,0,pi-.38)
# wheel clip: arm up 5.6-6.3 s, pull at 6.6 s -> film 38.4 s ; clip starts at 31.8
play(mw,[(0,0,'LINEAR'),(31.8,0,'LINEAR'),(31.8+142/12,142,'LINEAR')]);show(mw,[(30.35,43.4)]);show(cab,HOUSE);[show(o,HOUSE) for o in cab.children_recursive if o is not mw]
# ================= 3 SLEEP
z=Z[2];bm_=area('bm',(-1.6,.6,z+2.05),1.2,55,'7FA8FF',(-1.2,2.2,z+.6));bg=area('bg',(-2.7,3.7,z+1.15),.35,16,'FFB765',(-1.8,2.4,z+.6));[on(q,e,41.8,49.8) for q,e in((bm_,80),(bg,20))]
by=2.35;grp(box('bed',(-1.35,by,z+.20),(2.35,1.35,.28),oakd,.03),box('mat',(-1.35,by,z+.44),(2.28,1.28,.24),wht,.09,seg=5),box('hb',(-2.58,by,z+.60),(.12,1.5,1.2),oakd,.04))
def soft(name,c,s,m,seed=0,sub=4,wr=.02):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=14,use_grid_fill=True)
    from mathutils import noise
    for v in bm.verts:
        x,y,q=v.co*2;e=max(0,1-abs(x)**3)*max(0,1-abs(y)**3);v.co.z=v.co.z*(.35+.65*e**.45)
        v.co=Vector((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]));v.co.z+=noise.noise(v.co*4.5/max(s)*1.6+Vector((seed,0,0)))*wr*e
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();me.materials.append(m)
    for f in me.polygons:f.use_smooth=True
    o=bpy.data.objects.new(name,me);o.location=c;o.modifiers.new('s','SUBSURF').render_levels=2;return link(o)
lin=mat('lin','EDEFF4',.95,bump=.25,bscale=300);grp(soft('pil',(-2.16,by,z+.66),(.52,.85,.26),lin,3))
# duvet: drapes over the sleeping body
nx,ny=110,80;dv=[];
from mathutils import noise as N_
for j in range(ny+1):
    for i in range(nx+1):
        x=-1.62+i/nx*1.52;y=-.82+j/ny*1.64;u=(x+1.62)/1.52
        bodyw=.47-.18*min(1,u*1.2);bh=(.36-.14*min(1,u*1.5))*(1-max(0,(u-.84)/.16)**1.5)+.13*math.exp(-((u-.77)/.07)**2);h=max(.02,bh*math.exp(-(abs(y)/bodyw)**4))
        edge=max(0,abs(y)-.64);h-=min(.33,edge*2.6+ (0 if edge==0 else .02));h+=N_.noise(Vector((x*3.1,y*3.1,1.7)))*.028+N_.noise(Vector((x*7,y*9,5)))*.012
        dv.append((x,y*(1 if edge==0 else (.64+edge*.25)/abs(y)),h))
fc=[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)]
me=bpy.data.meshes.new('duv');me.from_pydata(dv,[],fc);me.materials.append(mat('duvm','3E5E9E',.95,bump=.25,bscale=260))
for f in me.polygons:f.use_smooth=True
du=bpy.data.objects.new('duv',me);du.location=(0,by,z+.585);du.modifiers.new('so','SOLIDIFY').thickness=.035;link(du);grp(du)
ms=man('mans','sleep');ms.rotation_euler=(-pi/2,0,pi/2);ms.location=(-.42,by,z+.665);play(ms,[(0,0,'LINEAR'),(41,0,'LINEAR'),(41+16/4*1.0,16,'LINEAR'),(49.0,0,'LINEAR'),(53,16,'LINEAR')]);show(ms,HOUSE)
sf=box('sfr',(-.95,4.19,z+1.55),(1.98,.08,1.23),blk,.02);grp(sf,pic('slp',(-.95,4.14,z+1.55),1.9,1.14,mat('m_sleep','000000',.3,0,1.1,None,'sleep')));eks(MC['m_sleep'],[(0,0),(44.6,.05),(45.2,1.3),(END,1.3)])
nt=box('nst',(-2.62,3.65,z+.28),(.6,.5,.56),oakd,.02);grp(nt,lathe('nl',(-2.68,3.68,z+.56),[(.09,0),(.09,.02),(.015,.04),(.015,.26)],brass,None,32),lathe('nls',(-2.68,3.68,z+.80),[(.15,0),(.10,.2)],mat('nlsm','FFC98A',.6,0,3.0),None,48))
bpy.ops.import_scene.gltf(filepath=(R+'watch-ultra-orange.glb') if os.path.exists(R+'watch-ultra-orange.glb') else '/root/promo/assets/watch-ultra-orange.glb')
wimp=list(bpy.context.selected_objects);WT=empty('watch',(0,0,0));top=[o for o in wimp if o.parent is None]
for o in top:o.parent=WT
for o in wimp:
    if o.type=='MESH':
        if o.name.startswith('wmnqxNpNCdRfDfA'):
            m=mat('m_w','000000',.06,0,1.5,None,'w_body');t=[n for n in m.node_tree.nodes if n.type=='TEX_IMAGE'][0];uvn=m.node_tree.nodes.new('ShaderNodeUVMap');mp=m.node_tree.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1,-1,1);mp.inputs['Location'].default_value=(0,1,0);m.node_tree.links.new(uvn.outputs[0],mp.inputs[0]);m.node_tree.links.new(mp.outputs[0],t.inputs[0]);o.data.materials[0]=m;WS=o
        if o.name.startswith(('yFPJxjHCZaMTTSP','hFurRdLJljkLFkB')):o.data.materials[0]=mat('band','2B2C2F',.85)
bpy.context.view_layer.update();
WT.scale=(17,)*3;WT.location=(1.12,3.45,z+.56+.66);WT.rotation_euler=(0,0,math.radians(-12));grp(box('wst',(1.1,3.4,z+.28),(1.0,.8,.56),oakd,.03));show(WT,HOUSE)
wl=area('wl',(.6,.8,z+2.0),.8,0,'CFE0FF',(1.12,3.4,z+1.2));on(wl,45,46.4,49.8)
# ================= 4 MIRROR
z=Z[3];mm=area('mm',(-.7,.8,z+2.12),1.2,170,'FFFFFF',(-.7,2.0,z+.9));mf=area('mf',(1.4,.3,z+1.9),1.0,60,'FFF1E0',(-.7,2.0,z+1.1));[on(q,e,49.6,60.4) for q,e in((mm,95),(mf,35))]
mm.visible_glossy=False;mf.visible_glossy=False;grp(box('scl',(-.7,1.75,z+.06),(1.1,1.0,.12),mat('sclm','1C1F21',.25,.3),.04),pic('sg',(-.7,1.75,z+.1215),.98,.88,mat('sgl','2A2F31',.08),None,(0,0,0)))
grp(box('dsp',(-.7,1.20,z+.105),(.74,.05,.19),blk,.02))
for s_,rg in(('88.9 kg',[(5.9,53.7)]),('88.4 kg',[(53.7,54.0)]),('88.1 kg',[(54.0,81.6)])):show(text('sct',s_,(-.7,1.17,z+.105),.19,mat('lime3',LIME,.4,0,3),ext=.002),rg)
mir=mat('mir','F2F4F5',.02,1);grp(box('mrf',(-.7,4.05,z+1.18),(1.72,.08,2.24),brass,.03),box('mrg',(-.7,4.0,z+1.18),(1.60,.03,2.12),mir,0))
mm_=man('manm','mirror');mm_.location=(-.7,1.75,z+.125);play(mm_,[(0,0,'LINEAR'),(51.5,0,'LINEAR'),(61.8,83,'LINEAR')]);show(mm_,[(43.4,62.4)])
K(mm_,'rotation_euler',[(0,0),(54.95,0),(55.12,-pi/2),(55.45,-pi/2),(55.62,-pi),(56.3,-pi),(56.9,-2*pi+math.radians(35)),(END,-2*pi+math.radians(35))],idx=2)
fsh=area('fsh',(-.7,.1,z+1.7),1.0,0,'FFFFFF',(-.7,1.9,z+1.1));fl(fsh,[(0,0)]+[x for t in(54.75,55.25,55.75) for x in((t-.05,0),(t,300),(t+.2,0))]+[(END,0)])
for x in(-2.35,.95):grp(box('sbx',(x,.95,z+1.75),(.42,.10,.6),blk,.02),pic('sbp',(x,.89+.12,z+1.75),.36,.54,mat('sbpm','FFFFFF',.5,0,3.5),None,(-pi/2,0,0)),tube('sst',[(x,.98,z+1.45),(x,1.0,z)],.014,stl))
ch=empty('chart',(0,3.55,z));cp=[(-1.85,1.86),(-1.5,1.80),(-1.15,1.62),(-.75,1.52),(-.35,1.26),(0,1.15),(.40,.95),(.80,.74)]
lc=tube('lcv',[(x,0,q) for x,q in cp],.022,mat('lime4',LIME,.4,0,10),ch);L_=[0]
for a_,b_ in zip(cp,cp[1:]):L_.append(L_[-1]+math.dist(a_,b_))
lk=[(57.2+2.0*(l/L_[-1]),l/L_[-1]) for l in L_];K(lc.data,'bevel_factor_end',[(0,0),(57.2,0)]+lk[1:],'LINEAR')
dt=lathe('dot',(0,0,0),[(.075*sin(pi*k/16)+1e-4,-.075*cos(pi*k/16)) for k in range(17)],orgm,ch,32);K(dt,'location',[(t,(x,-.02,q)) for (t,_),(x,q) in zip(lk,cp)],'LINEAR');show(ch,[(57.1,81.6)])
q=text('l1','-3.9 KG',(.62,3.5,z+1.62),.30,mat('lime3'),ext=.01);pop(q,59.25);show(q,[(59.2,81.6)])
for i,(im) in enumerate(['i0','i1']):
    q=pic(im,(1.05,2.6,z+(1.95 if i==0 else 1.60)),.80,.293,mat('m_'+im,'000000',.4,0,1.1,None,im));pop(q,55.95+i*.25);show(q,[(55.9,57.6)])
# ================= 5 HIMA
z=Z[4];ok_=area('ok',(-1.5,1.0,z+2.12),1.1,0,'FFC98F',(-.7,2.3,z+.9));on(ok_,95,64.9);od=area('od',(-1.35,1.9,z+1.40),.22,34,'FFB463',(-.8,2.2,z+.75));fl(od,[(0,0),(61.2,0),(61.4,34),(END,34)]);hk=area('hk',(.2,.9,z+1.9),.5,16,'FFD9A8',(-.7,2.6,z+1.25));on(hk,16,61.6);orim=area('orim',(.9,3.9,z+2.2),.8,45,'9FC3FF',(-.7,2.6,z+1.2));on(orim,45,61.4)
desk=box('dsk',(-.75,1.95,z+.877),(2.2,.95,.06),oak,.015);grp(desk)
for x in(-1.75,.25):grp(box('dl',(x,1.95,z+.43),(.08,.8,.85),oakd,.01))
grp(box('dfr',(-.75,1.55,z+.62),(1.95,.03,.46),oakd,.005))
rest=np.load(R+'c/mirror0.npy');c=BC.copy()
hm=man('hima','hima',col=c);hm.location=(-.7,2.60,z+.02);play(hm,[(0,0,'LINEAR'),(61.5,0,'LINEAR'),(61.5+109/8,109,'LINEAR'),(END,109,'LINEAR')]);show(hm,HOUSE)
ts=man('tee','hima',col=np.tile(np.array([.014,.015,.017]),(NV,1)));ts.data.materials.clear();ts.data.materials.append(mat('teem','0E0F11',.9,bump=.25,bscale=240));ts.data.polygons.foreach_set('material_index',np.zeros(len(ts.data.polygons),'i4'));ts.location=hm.location;play(ts,[(0,0,'LINEAR'),(61.5,0,'LINEAR'),(61.5+109/8,109,'LINEAR'),(END,109,'LINEAR')]);show(ts,HOUSE)
ax,az=np.abs(rest[:,0]),rest[:,2];tee=(az>.90)&((az<1.535-.0*ax)&((ax>.085)|(az<1.47)))&~((ax>.17)&(az<1.17)&(ax>.17+.0*az));tee&=~((ax<.10)&(az>1.49))
g=ts.vertex_groups.new(name='t');g.add([int(i) for i in np.where(tee)[0]],1,'REPLACE');q=ts.modifiers.new('mk','MASK');q.vertex_group='t';q=ts.modifiers.new('sm','SMOOTH');q.factor=.5;q.iterations=14;q=ts.modifiers.new('di','DISPLACE');q.mid_level=0;q.strength=.016;q=ts.modifiers.new('so','SOLIDIFY');q.thickness=.004;q.offset=1
seat=box('cs',(-.7,2.70,z+.44),(.62,.58,.12),mat('lthr','2A1B14',.45),.05);grp(seat,box('cb',(-.7,3.02,z+.98),(.60,.10,.85),mat('lthr'),.05),cyl('cst',(-.7,2.72,z+.22),.04,.36,stl))
grp(lathe('lb',(-1.55,2.05,z+.905),[(.11,0),(.11,.02),(.02,.03)],brass,None,48),tube('la',[(-1.55,2.05,z+.92),(-1.62,2.05,z+1.27),(-1.38,2.0,z+1.52)],.012,brass),lathe('ls',(-1.36,1.99,z+1.42),[(.15,0),(.13,.05),(.05,.12),(.02,.15)],mat('grn','1F4D3A',.3,coat=.5),None,48),lathe('lbu',(-1.36,1.99,z+1.43),[(.01,0),(.045,.01),(.03,.06)],mat('bulb'),None,24))
bk=np.random.default_rng(4);x=-2.95
for sf_ in range(3):
    grp(box('bs',(-2.45,3.95,z+.55+sf_*.52),(1.15,.32,.035),oakd,.004));x=-2.98
    while x<-1.95:
        w=bk.uniform(.03,.07);h=bk.uniform(.26,.42);grp(box('bk',(x+w/2,3.95,z+.57+sf_*.52+h/2),(w*.94,.22,h),mat('bk%d'%bk.integers(6),['7A2E22','27435C','C9B48A','2F4A38','1C1C1E','B5602B'][bk.integers(6)],.7),.004));x+=w
grp(box('pfr',(.75,4.05,z+1.50),(1.45,.08,1.02),blk,.02))
for im,rg in(('p0',[(5.9,69.75)]),('p1',[(69.75,81.6)])):show(pic(im,(.75,4.0,z+1.50),1.38,.955,mat('m_'+im,'000000',.3,0,1.2,None,im)),rg)
for i in range(3):
    q=pic('card%d'%i,(-.70+(i-1)*.44,1.62,z+1.08),.42,.154,mat('m_c%d'%i,'000000',.4,0,1.15,None,'c%d'%i),None,(math.radians(78),0,0));q.location=(-.70,1.6,z+.8)
    K(q,'location',[(67.2+i*.2,Vector((-.7,1.6,z+.80))),(67.7+i*.2,Vector((-.70+(i-1)*.43,1.50,z+1.50))),(69.0+i*.05,Vector((-.70+(i-1)*.43,1.50,z+1.50))),(69.4+i*.05,Vector((.5,3.6,z+1.5)))]);K(q,'scale',[(67.2+i*.2,(.01,)*3),(67.7+i*.2,(1,)*3),(69.0+i*.05,(1,)*3),(69.4+i*.05,(.05,)*3)]);show(q,[(67.2,69.45)])
q=pic('msg',(-.35,1.35,z+1.98),1.42,.606,mat('m_msg','000000',.4,0,1.15,None,'msg',alpha=True));pop(q,71.15);show(q,[(71.1,81.6)])
grp(box('pap',(-.80,2.17,z+.910),(.34,.26,.004),wht,0))
import struct
hB_=open(R+'c/hima.mdd','rb').read();hN_,hV_=struct.unpack('>ii',hB_[:8]);hA_=np.frombuffer(hB_,'>f4',offset=8+4*hN_).reshape(hN_,hV_,3);hH_=(rest[:,0]<-.33)&(rest[:,2]<.92)&(rest[:,2]>.6)
pen=cyl('pen',(0,0,0),.007,.17,orgm,hm,16,.002);pen.rotation_euler=(.55,-.35,0);K(pen,'location',[(61.5+f/8,Vector(hA_[f][hH_].mean(0).tolist())+Vector((.018,-.052,.022))) for f in range(0,hN_,2)],'LINEAR')
show(pen,HOUSE)
# capsule tube on the left wall, from the mirror room to the desk
TX=-2.75;grp(tube('gt',[(TX,2.3,Z[3]+.9),(TX,2.3,Z[4]+1.3)],.10,glass),cyl('gt1',(TX,2.3,Z[3]+.86),.125,.10,brass),cyl('gt2',(TX,2.3,Z[4]+1.33),.125,.10,brass))
cap=cyl('capm',(TX,2.3,Z[3]+1.0),.07,.26,orgm);K(cap,'location',[(0,(TX,2.3,Z[3]+1.05)),(60.3,(TX,2.3,Z[3]+1.05)),(61.6,(TX,2.3,Z[4]+1.12))]);show(cap,HOUSE)
for o in list(S.objects):
    if o.type=='LIGHT':
        show(o,HOUSE)
        if o.name not in('gk','kk','ok'):o.visible_glossy=False
# ================= THE WORLD: a bedside table, 95 times too big
tw=wood('tablew','4A2C18','84532F',.12,0,.32);tb=box('table',(4,-4,-1.0),(100,58,2),tw,.6,seg=5)
box('dock',(0,1.2,-.04),(8.6,4.6,.30),mat('dockm','DADBDD',.3,.0,coat=.5),.14,seg=5)
mug=mat('mug','E9E4DA',.25,coat=.6);lathe('mug',(-15,3,0),[(3.6,0),(4.1,.4),(4.3,1.2),(4.3,9),(4.0,9),(3.9,8.0),(.05,8.0)],mug,None,96);tube('mugh',[(-15-4.2-2.6*sin(k*pi/12),3,4.8+2.7*cos(k*pi/12)) for k in range(13)],.55,mug)
LX,LY=24,14;lathe('lampb',(LX,LY,0),[(6.0,0),(6.2,.4),(5.8,1.0),(1.2,1.6),(.7,3),(.7,26)],mat('ceram','D8CFC0',.35,coat=.5),None,96)
shade=mat('lshade','F3E3C8',.9,0,0);sh_=lathe('lamps',(LX,LY,22),[(12,0),(8.6,17),(8.4,17),(11.8,0)],shade,None,96,);eks(shade,[(0,.0),(82.45,.0),(82.6,2.2),(END,2.2)])
lp=bpy.data.lights.new('lampL','POINT');lp.color=srgb('FFC07A')[:3];lp.shadow_soft_size=3;lpo=link(bpy.data.objects.new('lampL',lp));lpo.location=(LX-9,LY-14,24);K(lp,'energy',[(0,0),(82.45,0),(82.6,60000),(END,60000)])
for i,(w,h,cc) in enumerate([(22,2.2,'7A2E22'),(20,1.8,'D8CDB6')]):
    b_=box('book%d'%i,(-15+i,15,1.1+i*2.0),(w,11,h),mat('bko%d'%i,cc,.7),.2);b_.rotation_euler=(0,0,.12-.2*i)
lin2=mat('lin2','E3E2DE',.95,bump=.2,bscale=6);box('mattress',(0,88,-13),(230,120,20),lin2,6,seg=6);soft('pilB',(-44,62,6),(74,46,22),lin2,2,wr=2.2);soft('pilC',(-40,96,10),(74,46,24),lin2,9,wr=2.2);soft('duvB',(58,82,3),(128,122,17),mat('duvb','5E7DB8',.95,bump=.2,bscale=5),6,wr=10);box('headb',(-96,88,16),(6,130,72),oakd,2)
box('roomw',(0,190,60),(420,3,240),mat('rw','8B8F98',.9),0);box('floorw',(0,60,-55),(420,400,2),mat('fw','5C4634',.7),0)
wn=pic('win',(48,187,66),72,96,mat('winm','FFD2A0',.5,0,0));eks(MC['winm'],[(0,.10),(78,.10),(84,5.0),(END,5.5)])
for dx in(-36,0,36):box('wb',(48+dx,186,66),(2.4,2,98),wht,.3)
for dz in(-48,0,48):box('wbh',(48,186,66+dz),(74,2,2.4),wht,.3)
moon=area('moon',(-26,16,34),12,9000,'8FB0FF',(0,-4,2));fl(moon,[(0,14000),(78,9000),(84,1500),(END,1500)])
dawn=area('dawn',(70,120,80),60,0,'FFC890',(-5,0,5));fl(dawn,[(0,0),(78,0),(84,620000),(END,680000)])
sky=area('fillb',(-40,-60,70),70,0,'BFD2FF',(0,0,5));fl(sky,[(0,2500),(76,2500),(84,95000),(END,95000)])
frl=area('front',(-9,-16,13),6,0,'CFE0FF',(0,0,7));fl(frl,[(0,1500),(6,1500),(9,300),(74,300),(79,1800),(END,2500)])
wd=bpy.data.worlds.new('w');S.world=wd;wd.use_nodes=True;wd.node_tree.nodes['Background'].inputs[0].default_value=(.02,.03,.055,1);wd.node_tree.nodes['Background'].inputs[1].default_value=.35
# the light that pours out when the doors open
pour=area('pour',(0,1.2,4.5),4,0,'FFE9C8',(0,-10,0));fl(pour,[(0,0),(5.9,0),(7.2,1300),(9,0)])
# ================= WALKING UP TO THE HOUSE
w1=man('manwalk','walk');v=1.135;ST=1.1458;w1.rotation_euler=(0,0,pi);TS=4*ST;y0=-6.2-v*TS
q=w1.modifiers.new('mc2','MESH_CACHE');q.cache_format='MDD';q.filepath=R+'c/mirror.mdd';q.time_mode='FRAME';q.play_mode='CUSTOM';q.interpolation='LINEAR';q.forward_axis='POS_Y';q.up_axis='POS_Z'
for t_,x_ in((0,0),(TS-.10,0),(TS+.42,1)):q.factor=x_;q.keyframe_insert('factor',frame=F(t_))
for t_,x_ in((0,0),(TS,0),(TS+6,48)):q.eval_frame=x_;q.keyframe_insert('eval_frame',frame=F(t_))
play(w1,[x for k in range(5) for x in((k*ST,0,'LINEAR'),(k*ST+ST-.002,28,'CONSTANT'))])
for f in curves(w1):
    if 'mc2' in f.data_path and 'eval' in f.data_path:
        for k in f.keyframe_points:k.interpolation='LINEAR'
WX=.62;K(w1,'location',[(0,(WX,y0,0)),(TS-.12,(WX,-6.2-v*.12,0)),(TS+.30,(WX,-6.0,0))],'LINEAR');show(w1,[(0,10.2)])
wk=area('wk',(-2.6,-6,3.2),1.2,0,'DCE8FF',(WX,-7.5,1.0));fl(wk,[(0,55),(6,55),(8,30),(10,0)]);wk.visible_glossy=False
# ================= CAMERA
cd=bpy.data.cameras.new('cam');cd.sensor_fit='VERTICAL';cd.sensor_height=36;cam=link(bpy.data.objects.new('cam',cd));S.camera=cam;cd.dof.use_dof=True
#   t, eye, look, lens, f-stop
CAM=[(0,(-1.5,-19.5,.75),(0,0,5.9),30,.9),(5.4,(-.9,-14.8,1.1),(0,0,5.6),32,.9),(7.8,(-.75,-8.4,1.9),(-.6,1.6,1.75),42,.5),(9.6,(-.55,-4.6,2.0),(-.75,2,1.45),46,.32),(12.8,(-1.1,-3.3,1.75),(-.72,2,1.36),50,.22),(16.4,(-.35,-3.1,1.65),(-.62,2,1.38),50,.22),(17.6,(.0,-2.2,1.75),(.42,3.4,1.58),50,.35),(19.3,(.15,-1.7,1.8),(.72,3.7,1.68),50,.4),
(21.0,(-.45,-3.5,5.5),(-.5,2.1,4.25),48,.35),(23.4,(-.6,-2.5,5.55),(-.52,1.9,4.18),50,.3),(24.9,(-.6,-1.0,5.60),(-.55,1.75,4.12),46,.22),(26.5,(-.45,-.9,5.55),(-.5,1.75,4.12),46,.22),(28.0,(.6,-2.6,4.95),(.96,1.40,4.46),50,.22),(29.7,(.95,-2.4,4.85),(1.0,1.40,4.44),50,.22),
(31.4,(1.9,-3.2,5.45),(2.40,1.6,5.48),46,.3),(34.6,(1.75,-3.0,5.6),(2.42,1.7,5.55),48,.28),(38.2,(1.7,-2.4,5.75),(2.48,1.8,5.72),50,.25),(41.0,(1.85,-2.5,5.8),(2.48,1.8,5.72),50,.25),
(43.0,(.1,-3.6,7.75),(-.8,2.4,6.95),46,.35),(45.2,(-.75,-2.9,7.6),(-1.12,2.6,6.80),48,.35),(46.6,(-.5,-2.7,7.5),(-.75,3.0,6.95),48,.4),(48.0,(.75,-1.2,7.2),(1.08,3.3,7.0),50,.3),(49.3,(.85,-.9,7.2),(1.1,3.3,7.0),50,.3),
(51.2,(-.3,-3.9,9.9),(-.65,1.9,9.72),46,.35),(54.2,(-.55,-3.2,9.75),(-.68,1.9,9.60),48,.3),(56.8,(-.2,-3.4,9.8),(-.45,2.2,9.66),47,.4),(59.8,(-.35,-3.9,9.9),(-.4,2.6,9.78),45,.5),
(62.2,(-.2,-4.2,12.75),(-.65,2.3,12.38),46,.4),(66.0,(-.95,-2.5,12.7),(-.72,2.4,12.28),50,.28),(67.8,(-.7,-2.0,12.75),(-.68,1.56,12.50),46,.30),(69.0,(-.7,-1.9,12.75),(-.68,1.56,12.52),46,.30),(70.4,(.1,-2.4,12.75),(.40,3.4,12.58),48,.4),(71.6,(-.4,-2.9,12.85),(-.42,1.9,12.72),48,.35),(73.4,(-.35,-3.2,12.85),(-.38,1.9,12.70),48,.35),
(77.0,(.2,-17,8.6),(0,.5,7.3),36,1.2),(80.6,(1.2,-31,8.4),(0,0,7.1),38,1.0),(84.2,(10,-66,25),(-2.5,4,10.2),42,.10),(85.6,(9.4,-64,24),(-2,4,9.8),42,.10),(87.6,(0,-14.2,7.15),(0,0,7.15),42,1.0),(END,(0,-13.2,7.15),(0,0,7.15),42,1.0)]
from bisect import bisect_right
Tk=[c[0] for c in CAM];V_=np.array([[*c[1],*c[2],math.log(c[3]),math.log(c[4])] for c in CAM]);n_=len(Tk);h_=np.diff(Tk);d_=np.diff(V_,axis=0)/h_[:,None];m_=np.zeros_like(V_)
for i in range(1,n_-1):   # monotone tangents: no overshoot
    a_,b_=d_[i-1],d_[i];w1_,w2_=2*h_[i]+h_[i-1],h_[i]+2*h_[i-1];ok=a_*b_>0;m_[i][ok]=(w1_+w2_)/(w1_/a_[ok]+w2_/b_[ok])
def cam_at(t):
    i=min(max(bisect_right(Tk,t)-1,0),n_-2);u=(t-Tk[i])/h_[i];u=min(max(u,0),1)
    if h_[i]>99:u=u*u*(3-2*u)
    H=h_[i];return (2*u**3-3*u*u+1)*V_[i]+(u**3-2*u*u+u)*H*m_[i]+(-2*u**3+3*u*u)*V_[i+1]+(u**3-u*u)*H*m_[i+1]
for f in range(END*FPS):
    q=cam_at(f/FPS);t=f/FPS;e=Vector(q[:3]);l_=Vector(q[3:6]);wob=Vector((sin(t*.9)+.5*sin(t*2.1),0,sin(t*1.13+1)+.4*sin(t*2.6)))*.006*(l_-e).length*.25;l_+=wob
    cam.location=e;cam.rotation_euler=(l_-e).to_track_quat('-Z','Y').to_euler();cam.keyframe_insert('location',frame=f);cam.keyframe_insert('rotation_euler',frame=f);cd.lens=math.exp(q[6]);cd.keyframe_insert('lens',frame=f);cd.dof.focus_distance=(l_-e).length;cd.dof.keyframe_insert('focus_distance',frame=f);cd.dof.aperture_fstop=math.exp(q[7]);cd.dof.keyframe_insert('aperture_fstop',frame=f)
for d in(cam,cd):
    for f in curves(d):
        for k in f.keyframe_points:k.interpolation='LINEAR'
# ================= RENDER
S.render.engine='CYCLES';cy=S.cycles;cy.samples=48;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.use_adaptive_sampling=True;cy.adaptive_threshold=.03;cy.max_bounces=7;cy.diffuse_bounces=3;cy.glossy_bounces=4;cy.transmission_bounces=6;cy.caustics_reflective=False;cy.caustics_refractive=False;cy.sample_clamp_indirect=4;S.render.use_persistent_data=True
S.render.resolution_x=1080;S.render.resolution_y=1920;S.view_settings.view_transform='AgX'
try:S.view_settings.look='AgX - Medium High Contrast'
except Exception as e:print(e)
S.view_settings.exposure=0
print('objects',len(S.objects))
