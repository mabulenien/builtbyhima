// node probe.js file:t,t ...  lowest skin point of hands, forearms, shoes; top of flat props
const fs=require('fs');const {chromium}=require('playwright');
let g=fs.readFileSync('grid.js','utf8');const a=g.indexOf('const src='),b=g.indexOf('const W=');eval(g.slice(a,b).replace('const H','var H').replace('let T','var T').replace('const src','var src'));
(async()=>{const br=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
await Promise.all(process.argv.slice(2).map(async(it,ri)=>{const [f,ts]=it.split(':');const gl=fs.readFileSync('/home/user/builtbyhima/assets/3d/'+f+'.bbh','utf8');const p=await br.newPage({viewport:{width:64,height:64}});const fn='/tmp/h/p'+process.pid+'_'+ri+'.html';
fs.writeFileSync(fn,H+'<script>window.__BBH='+JSON.stringify({model:gl,id:f,char:'data:application/octet-stream;base64,'+fs.readFileSync('out/man.bin').toString('base64'),look:'shaded',views:['','','','']}).replace(/</g,'\\u003c')+';</script>'+T);
await p.goto('file://'+fn);await p.waitForFunction(()=>window.__bbh&&window.__bbh.ready(),null,{timeout:30000,polling:100});
for(const t of ts.split(',')){const r=await p.evaluate(t=>{window.__bbh.seek(+t);window.__draw();const h=window.__h(),P=h.skinned(),o={};const g=h.mesh.geometry.attributes;
 for(let i=0;i<g.bi.count;i++){const n=h.joints[g.bi.getX(i)].replace(/\d/,'');const y=P[i*3+1];if(!(n in o)||y<o[n])o[n]=y;}
 const props={};window.__root().traverse(m=>{if(m.isMesh&&m.visible){const b=new THREE.Box3().setFromObject(m);props[m.name]=[b.min.y,b.max.y].map(x=>+x.toFixed(3))}});
 const k={};Object.keys(o).filter(n=>/Hand$|Middle|Fore0|Foot|Toe/.test(n)).forEach(n=>k[n]=+o[n].toFixed(3));return {k,props}},t);console.log(f,t,JSON.stringify(r));}
await p.close();}));await br.close();})();
