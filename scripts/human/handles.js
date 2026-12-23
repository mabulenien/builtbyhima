// node handles.js part n : every prop near a hand, in that hand's own space (metres), 3 moments per exercise -> /tmp/h/hand_<part>.json
const fs=require('fs');const {chromium}=require('playwright');
let g=fs.readFileSync('grid.js','utf8');const a=g.indexOf('const src='),b=g.indexOf('const W=');eval(g.slice(a,b).replace('const H','var H').replace('let T','var T').replace('const src','var src'));
const [part,n]=process.argv.slice(2).map(Number),sx=process.env.SEX==='f'?'f/':'',D='/home/user/builtbyhima/assets/3d/'+sx;
let fl=fs.readdirSync(D).filter(f=>f.endsWith('.bbh')).map(f=>f.slice(0,-4)).filter((f,i)=>i%n===part);if(process.env.ONLY)fl=process.env.ONLY.split(',');
(async()=>{const br=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});const out={};
const ch=fs.readFileSync(sx?'/home/user/builtbyhima/assets/3d/f/char-55f573ec.bin':'out/man.bin').toString('base64');
for(const f of fl){const p=await br.newPage({viewport:{width:64,height:64}});const fn='/tmp/h/n'+process.pid+'.html';
fs.writeFileSync(fn,H+'<script>window.__BBH='+JSON.stringify({model:fs.readFileSync(D+f+'.bbh','utf8'),id:f,char:'data:application/octet-stream;base64,'+ch,look:'shaded',views:['','','','']}).replace(/</g,'\\u003c')+';</script>'+T);
try{await p.goto('file://'+fn);await p.waitForFunction(()=>window.__bbh&&window.__bbh.ready(),null,{timeout:30000,polling:100});
out[f]=await p.evaluate(()=>{const R=[];const clip=window.__mx._actions[0]._clip.duration;for(const q of[.02,.3,.55]){window.__mx.setTime(clip*q);const root=window.__root();root.updateMatrixWorld(true);const o={};
 for(const S of['Left','Right']){let hb;root.traverse(x=>{if(x.isBone&&x.name===S+'Hand')hb=x});const m=new THREE.Matrix4().copy(hb.matrixWorld);const p=new THREE.Vector3(),qq=new THREE.Quaternion(),s=new THREE.Vector3();m.decompose(p,qq,s);const inv=new THREE.Matrix4().compose(p,qq,new THREE.Vector3(1,1,1)).invert();
  const L={};o['H'+S]=[p.toArray(),qq.toArray(),clip*q];root.traverse(x=>{if(!x.isMesh||x.name==='body'||x.name==='human'||x===(window.__h()||{}).mesh||x.geometry.attributes.position.count>30000)return;const P=x.geometry.attributes.position,ix=x.geometry.index;const M=new THREE.Matrix4().multiplyMatrices(inv,x.matrixWorld);const V=[];for(let i=0;i<P.count;i++){const v=new THREE.Vector3().fromBufferAttribute(P,i);if(x.isSkinnedMesh)x.boneTransform(i,v);V.push(v.applyMatrix4(M));}
   const t=[];const nn=ix?ix.count:P.count;const c=new THREE.Vector3(0,.09,0);for(let i=0;i<nn;i+=3){const a=V[ix?ix.getX(i):i],b=V[ix?ix.getX(i+1):i+1],d=V[ix?ix.getX(i+2):i+2];const lo=Math.min(a.y,b.y,d.y),hi=Math.max(a.y,b.y,d.y),lx=Math.min(a.x,b.x,d.x),hx=Math.max(a.x,b.x,d.x),lz=Math.min(a.z,b.z,d.z),hz=Math.max(a.z,b.z,d.z);if(lo>.2||hi<.0||lx>.09||hx<-.09||lz>.1||hz<-.1)continue;t.push([a,b,d].map(v=>[v.x,v.y,v.z].map(k=>+k.toFixed(4))));if(t.length>900)break;}
   if(t.length)L[x.name]=t;});o[S]=L;}R.push(o);}return R;});}catch(e){console.log('fail',f,String(e).slice(0,100));}await p.close();}
fs.writeFileSync('/tmp/h/hand_'+(sx?'f':'')+part+'.json',JSON.stringify(out));await br.close();})();
