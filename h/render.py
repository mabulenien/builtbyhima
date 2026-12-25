# Blender -b --factory-startup -P render.py -- engine samples start end step percent outdir [skipexisting is automatic]
import bpy,sys,os,time
RD_=os.path.dirname(os.path.abspath(__file__))+'/';ARG=sys.argv[sys.argv.index('--')+1:]
exec(compile(open(RD_+'setup.py').read(),RD_+'setup.py','exec'),{'__file__':RD_+'setup.py'});exec(compile(open(RD_+'house.py').read(),RD_+'house.py','exec'))
eng_,spp_,s_,e_,st_,pc_,out_=ARG[0],int(ARG[1]),int(ARG[2]),int(ARG[3]),int(ARG[4]),int(ARG[5]),RD_+ARG[6]
if eng_=='cycles':
    p_=bpy.context.preferences.addons['cycles'].preferences;p_.compute_device_type='METAL';p_.get_devices()
    for d_ in p_.devices:d_.use=d_.type=='METAL'
    S.render.engine='CYCLES';S.cycles.device='GPU';S.cycles.samples=spp_;S.cycles.denoising_use_gpu=True;S.cycles.adaptive_threshold=.05
else:
    S.render.engine='BLENDER_EEVEE';S.eevee.taa_render_samples=spp_;S.eevee.use_raytracing=True;S.eevee.use_shadows=True
S.render.resolution_percentage=pc_;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=95;os.makedirs(out_,exist_ok=True)
order_=[]
for off_,sk_ in((0,8),(4,8),(2,4),(1,2)):order_+=[f for f in range(s_,e_,st_) if f%sk_==off_%sk_ and f not in order_] if st_==1 else []
if st_!=1:order_=list(range(s_,e_,st_))
import subprocess
def wait_power():
    while True:
        try:q=subprocess.run(['pmset','-g','batt'],capture_output=True,text=True).stdout
        except Exception:return
        import re;m=re.search(r'(\d+)%',q)
        if 'AC Power' in q or not m or int(m.group(1))>=35:return
        print('WAITING FOR CHARGER',m.group(0),flush=True);time.sleep(60)
for k_,fr_ in enumerate(order_):
    fp_=os.path.join(out_,'%05d.jpg'%fr_)
    if os.path.exists(fp_) and os.path.getsize(fp_)>2000:continue
    if k_%20==0:wait_power()
    q0_=time.time();S.frame_set(fr_);S.render.filepath=out_+'/tmp_%05d.jpg'%fr_;bpy.ops.render.render(write_still=True);os.replace(S.render.filepath,fp_);print('FRAME',fr_,round(time.time()-q0_,2),flush=True)
print('DONE',flush=True)
