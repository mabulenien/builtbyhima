const fs=require('fs');const {chromium}=require('playwright');const d='/tmp/hrw/';const j=JSON.parse(fs.readFileSync(d+'job.json'));
const b64=f=>fs.readFileSync(d+f).toString('base64');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:j.W,height:j.H}});
await p.setContent('<body style="margin:0"></body>');await p.addScriptTag({path:'/home/user/builtbyhima/scripts/vendor/three.min.js'});
const D=[];for(let i=0;i<j.n;i++)D.push(['p','n','c','t'].map(k=>b64(i+k)));
const rows=await p.evaluate(([D,j])=>{const u=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(j.W,j.H);r.outputEncoding=THREE.sRGBEncoding;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;
 return D.map((q,i)=>{const s=new THREE.Scene();s.background=new THREE.Color(0xdcdcdc);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(u(q[0])),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(u(q[1])),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(u(q[2])),3));g.setIndex(new THREE.BufferAttribute(new Uint32Array(u(q[3])),1));
 const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,side:THREE.DoubleSide}));m.castShadow=m.receiveShadow=true;s.add(m);
 s.add(new THREE.HemisphereLight(0xffffff,0x8d8d90,.6));const L=new THREE.DirectionalLight(0xffffff,.85);L.position.set(-1.5,6,3);L.castShadow=true;L.shadow.mapSize.set(2048,2048);Object.assign(L.shadow.camera,{left:-1.3,right:1.3,top:2,bottom:-1.3});L.shadow.bias=-.0006;L.shadow.normalBias=.004;L.shadow.radius=4;s.add(L);
 const h=1.0/j.z[i],c=new THREE.OrthographicCamera(-h*j.W/j.H,h*j.W/j.H,h,-h,.01,20),K=new THREE.DirectionalLight(0xffffff,.3);K.position.set(-2.5,4,3);c.add(K);K.target.position.set(0,0,-6);c.add(K.target);s.add(c);
 return j.cam.map(([a,e])=>{a*=Math.PI/180;e*=Math.PI/180;const l=j.look[i];c.position.set(l[0]+5*Math.sin(a)*Math.cos(e),l[1]+5*Math.sin(e),l[2]+5*Math.cos(a)*Math.cos(e));c.lookAt(l[0],l[1],l[2]);r.render(s,c);return r.domElement.toDataURL('image/jpeg',.92)})})},[D,j]);
await b.close();fs.writeFileSync(d+'rows.json',JSON.stringify(rows));require('child_process').execFileSync('python3',['-I','-c',`
import json,base64,io;from PIL import Image
r=json.load(open('/tmp/hrw/rows.json'));I=[[Image.open(io.BytesIO(base64.b64decode(x.split(',')[1]))) for x in q] for q in r];w,h=I[0][0].size;m=Image.new('RGB',(w*max(map(len,I)),h*len(I)))
for i,q in enumerate(I):
  for k,x in enumerate(q): m.paste(x,(k*w,i*h))
m.save('${j.out}',quality=90)`]);})();
