// node grid.js out.jpg "file@dir:az:t1,t2.." ...  one row per item; life off unless L
const fs=require('fs');const {chromium}=require('playwright');
const src=fs.readFileSync('/home/user/builtbyhima/src/data/viewer3d.ts','utf8');
const H=JSON.parse(src.match(/export const VIEWER_HEAD = (".*");\n/)[1]);let T=JSON.parse(src.match(/export const VIEWER_TAIL = (".*");\s*$/m)[1]);
T=T.replace('try { LIFE = makeLife(','window.__mx=mixer;try { LIFE = makeLife(').replace('(function loop() {\n    requestAnimationFrame(loop);','window.__h=function(){return HUMAN};window.__root=function(){return current};window.__at=function(v){CENTER.copy(v);controls.target.copy(v);};window.__draw=function(){draw(0);};window.__az=function(a){window.__a=a;setAzimuth(a,false);};window.__zoom=function(z,dy,dx){camera.zoom=z;if(window.__cy==null)window.__cy=CENTER.y;CENTER.y=window.__cy+dy;controls.target.copy(CENTER);setAzimuth(window.__a==null?currentAz:window.__a,false);camera.updateProjectionMatrix();};if(0)(function loop() {');
const W=+(process.env.W||230),HH=+(process.env.H||260),Z=+(process.env.Z||1.5);
(async()=>{const [out,...items]=process.argv.slice(2);const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const rows=[];await Promise.all(items.map(async(it,ri)=>{const [fd,az,ts]=it.split(':');const [f,d='new']=fd.split('@');const S=d==='old'?'/tmp/orig/':'/home/user/builtbyhima/assets/3d/';const sx=f.startsWith('f/')?'f/':'';
 const gl=fs.readFileSync(S+f+'.bbh','utf8');const cn=JSON.parse(gl).buffers[1].uri.replace('.json','.bin');const cp=d==='man'?(process.env.CHAR||'/home/user/human/out/man.bin'):fs.existsSync(S+sx+cn)?S+sx+cn:S+cn;
 const p=await b.newPage({viewport:{width:W,height:HH}});const fn='/tmp/h/g'+process.pid+'_'+ri+'.html';
 fs.writeFileSync(fn,H+'<style>.play,.hint,.views{display:none!important}</style><script>window.__BBH='+JSON.stringify({model:gl,id:f.replace('f/',''),char:'data:application/octet-stream;base64,'+fs.readFileSync(cp).toString('base64'),look:'shaded',views:['','','','']}).replace(/</g,'\\u003c')+';</script>'+T);
 p.on('console',m=>{if(/rror|WARN/i.test(m.text()))console.log(m.text().slice(0,900))});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,600)));await p.goto('file://'+fn);await p.waitForFunction(()=>window.__bbh&&window.__bbh.ready(),null,{timeout:30000,polling:100});
 rows[ri]=[];for(const a of az.split('+'))for(const t of ts.split(','))rows[ri].push(await p.evaluate(([a,t,Z,life,L0,HAND])=>{window.__az(+a);window.__zoom(Z,+(L0||0));if(life)window.__bbh.seek(+t);else window.__mx.setTime(+t);if(HAND){let b;window.__root().traverse(x=>{if(x.isBone&&x.name===HAND+'HandMiddle2')b=x});window.__draw();window.__at(new THREE.Vector3().setFromMatrixPosition(b.matrixWorld));window.__az(+a)}window.__draw();return document.getElementById('view').toDataURL('image/jpeg',.85)},[a,t,Z,!!process.env.L,process.env.DY||0,process.env.HAND||'']));await p.close();}));
await b.close();fs.writeFileSync('/tmp/h/rows'+process.pid+'.json',JSON.stringify(rows));
require('child_process').execFileSync('python3',['-c',`
import json,base64,io;from PIL import Image
r=json.load(open('/tmp/h/rows${process.pid}.json'));ims=[[Image.open(io.BytesIO(base64.b64decode(x.split(',')[1]))) for x in q] for q in r]
w,h=ims[0][0].size;m=Image.new('RGB',(w*max(map(len,ims)),h*len(ims)))
for i,q in enumerate(ims):
  for j,x in enumerate(q): m.paste(x,(j*w,i*h))
import os;c=os.environ.get('CROP')
if c:
  c=[float(x) for x in c.split(',')];q=Image.new('RGB',(int((c[2]-c[0])*w)*(m.width//w),int((c[3]-c[1])*h)*(m.height//h)))
  for i in range(m.height//h):
    for j in range(m.width//w):q.paste(m.crop((int((j+c[0])*w),int((i+c[1])*h),int((j+c[2])*w),int((i+c[3])*h))),(j*int((c[2]-c[0])*w),i*int((c[3]-c[1])*h)))
  m=q
m.save('${out}',quality=88)`]);})();
